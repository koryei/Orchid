import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type EndpointSpec } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Network gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetworkgateway-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

const querySchema = z
  .record(queryValueSchema)
  .optional()
  .describe("Extra query parameters, for example peer or gatewayVip");

const bodySchema = z
  .record(z.unknown())
  .optional()
  .describe("JSON request body accepted by the operation, if any");

function paramSchema(name: string): z.ZodString {
  if (name === "subscriptionId") {
    return z.string().min(1).describe("The subscription credentials which uniquely identify the Azure subscription");
  }
  if (name === "resourceGroupName") {
    return z.string().min(1).describe("The name of the resource group");
  }
  return z.string().min(1).describe(`Path parameter ${name}`);
}

/** Shape describing one operation: every path placeholder plus optional query and body. */
export function inputShape(endpoint: EndpointSpec): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of endpoint.path.matchAll(/\{(\w+)\}/g)) {
    const name = match[1] ?? "";
    shape[name] = paramSchema(name);
  }
  shape.query = querySchema;
  shape.body = bodySchema;
  return shape;
}

/** Strict Zod schema generated from an operation's path parameters. */
export function inputSchemaFor(endpoint: EndpointSpec): z.ZodObject<Record<string, z.ZodTypeAny>> {
  return z.object(inputShape(endpoint)).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/** snake_case tool name derived from an operationId. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function makeTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const schema = inputSchemaFor(endpoint);
  return {
    name: toolName(endpoint.operationId),
    description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path}`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const values = parsed.data as Record<string, unknown>;
      const params: Record<string, string> = {};
      for (const key of Object.keys(inputShape(endpoint))) {
        if (key !== "query" && key !== "body" && typeof values[key] === "string") {
          params[key] = values[key] as string;
        }
      }
      try {
        return textResult(
          await client.call(endpoint.operationId, {
            params,
            query: values.query as Record<string, string> | undefined,
            body: values.body,
          })
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => makeTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      return tool ? tool.handler(input) : { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
