import { z } from "zod";
import { SDK_ENDPOINTS, OrchidClient, type ClientOptions, type RequestOptions } from "./client";
import { pathParams } from "./endpoints/common";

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

/** Semantic MCP server exposing every operation of the Batch Service API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Server identity of this MCP endpoint. */
export const MCP_SERVER_NAME = "apisguru-apis-windows.net-batch-batchservice-2017-09-01.6.0-swagger";
/** Server version of this MCP endpoint. */
export const MCP_SERVER_VERSION = "0.0.1";

const queryValue = z.union([z.string(), z.number(), z.boolean()]);

/** Schema factory: path parameters are required, everything else optional. */
function buildSchema(template: string, operationId: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(template)) {
    shape[name] = z.string().min(1).describe(`Path parameter "${name}" of ${operationId}`);
  }
  shape.query = z
    .record(queryValue)
    .optional()
    .describe("Query-string parameters such as api-version, $filter, $select, timeout or maxresults");
  shape.body = z.unknown().optional().describe("Request body for operations that accept one");
  shape.headers = z.record(z.string()).optional().describe("Additional request headers");
  return z.object(shape).strict();
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: message }], isError: true };
}

/** Build the MCP tool catalogue (one tool per OpenAPI operation) for a client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = buildSchema(endpoint.path, endpoint.operationId);
    return {
      name: toolName(endpoint.operationId),
      description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const args = parsed.data as {
          query?: Record<string, string | number | boolean>;
          body?: unknown;
          headers?: Record<string, string>;
        } & Record<string, unknown>;
        const pathValues: Record<string, string> = {};
        for (const name of pathParams(endpoint.path)) {
          const value = args[name];
          if (typeof value === "string") {
            pathValues[name] = value;
          }
        }
        const options: RequestOptions = { path: pathValues };
        if (args.query !== undefined) options.query = args.query;
        if (args.body !== undefined) options.body = args.body;
        if (args.headers !== undefined) options.headers = args.headers;
        try {
          return textResult(await client.call(endpoint.operationId, options));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: MCP_SERVER_NAME,
    version: MCP_SERVER_VERSION,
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

export type { ClientOptions };
