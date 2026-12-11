import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { ENDPOINTS, type EndpointRow, pathParameterNames } from "./endpoints";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Kubernetes Engine API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-container-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

/** Tool name derived from an operationId: `a.b-c` becomes `a_b_c`. */
export function toolName(operationId: string): string {
  return operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

/** Short human description derived from an operationId. */
export function toolDescription(row: EndpointRow): string {
  return `${row[0]} ${row[1]} (${row[2]}) on the Kubernetes Engine API v1beta1.`;
}

/** Zod schema generated from the path template of a row. */
function schemaFor(row: EndpointRow): z.ZodTypeAny {
  const names = pathParameterNames(row[1]);
  const pathShape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    pathShape[name] = z.string().min(1).describe(`Path parameter {${name}}`);
  }
  const pathParams = names.length === 0 ? z.object({}).strict().optional() : z.object(pathShape).strict();
  const hasBody = row[0] !== "GET" && row[0] !== "DELETE";
  return z
    .object({
      pathParams,
      query: z.record(z.string()).optional().describe("Query-string parameters"),
      body: hasBody ? z.unknown().optional().describe("JSON request body") : z.never().optional(),
    })
    .strict();
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINTS.map((row: EndpointRow): McpTool => {
    const schema = schemaFor(row);
    const operationId = row[2];
    return {
      name: toolName(operationId),
      description: toolDescription(row),
      method: row[0],
      path: row[1],
      operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(`Invalid input for ${operationId}: ${parsed.error.message}`));
        }
        const value = parsed.data as {
          pathParams?: Record<string, string>;
          query?: Record<string, string>;
          body?: unknown;
        };
        try {
          const result = await client.call(operationId, {
            pathParams: value.pathParams,
            query: value.query,
            body: value.body,
          });
          return textResult(result);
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
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name: string, input: unknown): Promise<McpToolResult> => {
      const tool = tools.find((entry) => entry.name === name);
      if (tool === undefined) {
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
