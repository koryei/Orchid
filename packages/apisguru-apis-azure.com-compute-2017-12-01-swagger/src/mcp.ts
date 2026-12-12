import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  pathParameterNames,
  type ClientOptions,
  type EndpointSpec,
  type OperationId,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Compute API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-2017-12-01-swagger";
const SERVER_VERSION = "2017-12-01";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

function schemaFor(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {
    query: z
      .record(z.string(), queryValueSchema)
      .optional()
      .describe("Query-string parameters such as $filter, $top or $expand"),
  };
  const names = pathParameterNames(endpoint.path);
  for (const name of names) {
    const param =
      name === "subscriptionId"
        ? z.string().min(1).optional().describe("Azure subscription id; defaults to the client subscription")
        : z.string().min(1).describe(`Path parameter {${name}}`);
    shape[name] = param;
  }
  if (endpoint.method === "PUT" || endpoint.method === "POST" || endpoint.method === "PATCH") {
    shape.body = z
      .record(z.string(), z.unknown())
      .optional()
      .describe("JSON request body for the operation");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function buildTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const inputSchema = schemaFor(endpoint);
  return {
    name: toolName(endpoint.operationId),
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const values = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string | number> = {};
      for (const name of pathParameterNames(endpoint.path)) {
        const value = values[name];
        if (typeof value === "string" || typeof value === "number") {
          pathParams[name] = value;
        }
      }
      const query: Record<string, string | number | boolean> = {};
      const rawQuery = values.query;
      if (rawQuery && typeof rawQuery === "object") {
        for (const [key, value] of Object.entries(rawQuery as Record<string, string | number | boolean>)) {
          query[key] = value;
        }
      }
      try {
        const data = await client.invoke(endpoint, {
          path: pathParams,
          query,
          body: values.body,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions, OperationId };
