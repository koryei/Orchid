import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  pathParamNames,
  type ClientOptions,
  type PathParams,
  type QueryValue,
} from "./client";
import { ENDPOINT_TABLE, type EndpointRow } from "./endpoints/index";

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

/** Semantic MCP server exposing every operation of the YouTube Data API v3. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-youtube-v3-openapi";
const SERVER_VERSION = "0.0.1";

/** Deterministic tool name for an operation id, e.g. `youtube.videos.list` -> `youtube_videos_list`. */
export function toolName(operationId: string): string {
  return operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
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

/**
 * Build the strict Zod input schema for one endpoint row.
 *
 * Each `{name}` path parameter becomes a required non-empty string field, plus
 * optional `query` and `body` passthrough fields for the operation payload.
 */
export function schemaForRow(row: EndpointRow): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(row[1])) {
    shape[name] = z
      .union([z.string().min(1), z.number()])
      .describe(`Path parameter \`${name}\` of ${row[0]} ${row[1]}`);
  }
  shape["query"] = z
    .record(z.union([z.string(), z.number(), z.boolean(), z.null()]))
    .optional()
    .describe("Query string parameters, e.g. {\"part\":\"snippet\",\"maxResults\":5}");
  if (row[0] !== "GET" && row[0] !== "DELETE" && row[0] !== "HEAD") {
    shape["body"] = z.unknown().optional().describe("JSON request body for the operation");
  }
  return z.object(shape).strict();
}

function splitInput(
  row: EndpointRow,
  input: Readonly<Record<string, unknown>>
): { pathParams: PathParams; query: Readonly<Record<string, QueryValue>>; body: unknown } {
  const pathParams: Record<string, string | number> = {};
  for (const name of pathParamNames(row[1])) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "number") {
      pathParams[name] = value;
    }
  }
  const rawQuery = input["query"];
  const query: Record<string, QueryValue> = {};
  if (rawQuery && typeof rawQuery === "object") {
    for (const [key, value] of Object.entries(rawQuery as Record<string, unknown>)) {
      if (
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean" ||
        value === null
      ) {
        query[key] = value;
      }
    }
  }
  return { pathParams, query, body: input["body"] };
}

/** Build one MCP tool for an endpoint row, bound to an SDK client. */
export function toolForRow(row: EndpointRow, client: OrchidClient): McpTool {
  const schema = schemaForRow(row);
  const [method, path, operationId] = row;
  return {
    name: toolName(operationId),
    description: `${method} ${path} — YouTube Data API v3 operation \`${operationId}\`.`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const fields = parsed.data as Record<string, unknown>;
      const { pathParams, query, body } = splitInput(row, fields);
      try {
        const data = await client.call(method, path, { pathParams, query, body });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue for every endpoint, bound to a client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((row) => toolForRow(row, client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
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
