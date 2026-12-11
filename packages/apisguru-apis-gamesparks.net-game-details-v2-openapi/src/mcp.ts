import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type QueryValue } from "./client";
import { ENDPOINT_TABLE, pathParamNames, type EndpointRow } from "./endpoints/index";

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

/** Semantic MCP server exposing every operation of the Game Details API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-gamesparks.net-game-details-v2-openapi";
const SERVER_VERSION = "0.1.0";
const INTEGER_PARAMS = new Set<string>(["page", "id"]);

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Build the strict Zod schema for a row from its path parameters. */
export function buildInputSchema(row: EndpointRow): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(row.path)) {
    shape[name] = INTEGER_PARAMS.has(name)
      ? z.union([z.number().int(), z.string().min(1)]).describe(`path parameter ${name}`)
      : z.string().min(1).describe(`path parameter ${name}`);
  }
  shape.query = z.record(queryValueSchema).optional().describe("query-string parameters");
  if (row.method === "POST" || row.method === "PUT" || row.method === "PATCH") {
    shape.body = z.unknown().optional().describe("JSON request body");
  }
  return z.object(shape).strict();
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

function toPathParams(parsed: Record<string, unknown>, row: EndpointRow): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const name of pathParamNames(row.path)) {
    const value = parsed[name];
    if (typeof value === "string" || typeof value === "number") {
      out[name] = value;
    }
  }
  return out;
}

function toQuery(parsed: Record<string, unknown>): Record<string, QueryValue> {
  const raw = parsed.query;
  const out: Record<string, QueryValue> = {};
  if (raw && typeof raw === "object") {
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        out[key] = value;
      }
    }
  }
  return out;
}

/** Turn one endpoint row into a fully executable MCP tool. */
export function buildTool(row: EndpointRow, client: OrchidClient): McpTool {
  const inputSchema = buildInputSchema(row);
  return {
    name: row.operationId,
    description: `${row.method} ${row.path} (${row.operationId})`,
    method: row.method,
    path: row.path,
    operationId: row.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const data = parsed.data as Record<string, unknown>;
      try {
        const result = await client.callEndpoint(row.method, row.path, {
          pathParams: toPathParams(data, row),
          query: toQuery(data),
          body: data.body,
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((row) => buildTool(row, client));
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

export type { ClientOptions };
