import { z } from "zod";
import { ApiError, CosmosDbClient, type CallOptions, type ClientOptions } from "./client";
import { ENDPOINT_TABLE, pathParamNames, type EndpointSpec } from "./endpoints/index";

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

/** Semantic MCP server exposing every operation of the Cosmos DB provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cosmos-db-2015-11-06-swagger";
const SERVER_VERSION = "2015.11.6";

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build a strict Zod schema for one row: its path params plus optional query and body. */
export function buildInputSchema(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(endpoint.path)) {
    shape[name] = z
      .string()
      .min(1)
      .describe(`Path parameter \`${name}\` of ${endpoint.method} ${endpoint.path}`);
  }
  if (endpoint.path.includes("metrics") || endpoint.path.includes("usages")) {
    shape.filter = z
      .string()
      .min(1)
      .optional()
      .describe("OData filter expression sent as the $filter query parameter");
  }
  if (endpoint.method === "PUT" || endpoint.method === "POST" || endpoint.method === "PATCH") {
    shape.body = z
      .record(z.unknown())
      .optional()
      .describe("JSON request body forwarded to the Azure Resource Manager endpoint");
  }
  return z.object(shape).strict();
}

function toCallOptions(input: Record<string, unknown>, endpoint: EndpointSpec): CallOptions {
  const pathParams: Record<string, string> = {};
  for (const name of pathParamNames(endpoint.path)) {
    const value = input[name];
    pathParams[name] = String(value);
  }
  const query: Record<string, string> = {};
  if (typeof input.filter === "string") {
    query["$filter"] = input.filter;
  }
  const options: CallOptions = { pathParams, query };
  if (input.body !== undefined) {
    return { ...options, body: input.body };
  }
  return options;
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CosmosDbClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((endpoint): McpTool => {
    const inputSchema = buildInputSchema(endpoint);
    return {
      name: toolName(endpoint.operationId),
      description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path}`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.message));
        }
        try {
          const data = await client.invoke<unknown>(
            endpoint,
            toCallOptions(parsed.data as Record<string, unknown>, endpoint)
          );
          return textResult(data ?? { ok: true });
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CosmosDbClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CosmosDbClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CosmosDbClient());

export type { ClientOptions };
