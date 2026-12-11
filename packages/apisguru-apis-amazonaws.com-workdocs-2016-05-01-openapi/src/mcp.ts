import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type QueryParams } from "./client";
import { ENDPOINT_ROWS, pathParamNames, type HttpMethod } from "./endpoints";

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

/** Parsed arguments accepted by every generated tool. */
export interface McpToolInput {
  readonly pathParams?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, string | number | boolean>>;
  readonly body?: unknown;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Amazon WorkDocs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-workdocs-2016-05-01-openapi";
const SERVER_VERSION = "2016-05-01";

/** Convert an operationId such as `CreateComment` to `create_comment`. */
export function toToolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .toLowerCase();
}

/**
 * Derive a strict Zod schema for one endpoint from its templated path:
 * every `{Placeholder}` becomes a required path parameter, plus optional
 * query and body fields.
 */
export function toolInputSchema(path: string): z.ZodTypeAny {
  const names = pathParamNames(path);
  const pathShape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    pathShape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  const pathParams =
    names.length > 0 ? z.object(pathShape).strict() : z.object(pathShape).strict().optional();
  return z
    .object({
      pathParams,
      query: z
        .record(z.union([z.string(), z.number(), z.boolean()]))
        .optional()
        .describe("Query string parameters for this operation"),
      body: z.unknown().optional().describe("JSON request body for this operation"),
    })
    .strict();
}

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const used = new Set<string>();
  const tools: McpTool[] = [];
  for (const [method, path, operationId] of ENDPOINT_ROWS) {
    let name = toToolName(operationId);
    let suffix = 2;
    while (used.has(name)) {
      name = `${toToolName(operationId)}_${suffix}`;
      suffix += 1;
    }
    used.add(name);
    const inputSchema = toolInputSchema(path);
    tools.push({
      name,
      description: `${operationId}: ${method} ${path}`,
      method,
      path,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) return errorResult(parsed.error);
        const value: McpToolInput = parsed.data;
        try {
          const response = await client.request(method, path, {
            pathParams: value.pathParams,
            query: value.query as QueryParams | undefined,
            body: value.body,
          });
          return textResult(response.data);
        } catch (error) {
          return errorResult(error);
        }
      },
    });
  }
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
