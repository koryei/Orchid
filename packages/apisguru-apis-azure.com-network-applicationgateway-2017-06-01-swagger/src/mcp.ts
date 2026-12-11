import { z } from "zod";
import { ApiError, ApplicationGatewayClient, SDK_ENDPOINTS, pathParams, type QueryValue } from "./client";
import { MAX_PATH_PARAM_LENGTH, redactSecrets } from "./security";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Application Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2017-06-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Bounded path parameter string: no unbounded input reaches the URL builder. */
const pathParamSchema = z.string().min(1).max(MAX_PATH_PARAM_LENGTH);

const subResourceSchema = z
  .object({ id: z.string().max(2048).optional().describe("Resource ID.") })
  .strict()
  .describe("Reference to another subresource.");

const paramSchemas: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: pathParamSchema.regex(/^[A-Za-z0-9-]{1,64}$/).describe("The ID of the target Microsoft Azure subscription."),
  resourceGroupName: pathParamSchema.describe("The name of the resource group."),
  applicationGatewayName: pathParamSchema.describe("The name of the application gateway."),
  predefinedPolicyName: pathParamSchema.describe("Name of the Ssl predefined policy."),
};

const gatewayPayloadSchema = z
  .object({
    location: z.string().max(128).optional(),
    tags: z.record(z.string().max(256)).optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .passthrough()
  .describe("Application gateway payload: location, tags and properties such as sku, sslPolicy and listeners.");

function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, secret?: string): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw, secret);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function inputSchemaFor(method: string, template: string): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(template)) {
    shape[name] = paramSchemas[name] ?? pathParamSchema.describe(`Path parameter ${name}.`);
  }
  if (method === "PUT") {
    shape.body = gatewayPayloadSchema;
  }
  if (template.endsWith("/backendhealth")) {
    shape.expand = z
      .string()
      .max(128)
      .optional()
      .describe("Expands BackendAddressPool and BackendHttpSettings referenced in the backend health response.");
  }
  return z.object(shape).strict();
}

function buildTool(client: ApplicationGatewayClient, row: { method: string; path: string; operationId: string }): McpTool {
  const { method, path, operationId } = row;
  const params = pathParams(path);
  const schema = inputSchemaFor(method, path);
  return {
    name: toolName(operationId),
    description: `${operationId}: ${method} ${path}`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const data = parsed.data as Record<string, unknown>;
      const pathValues: Record<string, string> = {};
      for (const name of params) {
        const value = data[name];
        if (typeof value === "string") {
          pathValues[name] = value;
        }
      }
      const query: Record<string, QueryValue> = {};
      if (typeof data.expand === "string") {
        query["$expand"] = data.expand;
      }
      try {
        const result = await client.call<unknown>(method, path, { path: pathValues, query, body: data.body });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApplicationGatewayClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((row) => buildTool(client, row));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApplicationGatewayClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApplicationGatewayClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApplicationGatewayClient());

/** Reusable Zod schemas for callers that assemble gateway payloads. */
export const schemas = {
  applicationGateway: gatewayPayloadSchema,
  subResource: subResourceSchema,
} as const;
