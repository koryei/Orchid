/**
 * Semantic MCP server for the DocSpring API v1.
 *
 * Every OpenAPI operation is one row of `TOOL_ROWS`: the tool's strict Zod
 * input schema and its handler are derived from that row, so the tool surface
 * stays in lockstep with the SDK endpoint table.
 */
import { z } from "zod";
import { assertSafePayload } from "./security";
import { ApiError, DocspringClient } from "./transport";
import { asRequestBody } from "./request-body";
import { TOOL_ROWS, type ToolRow } from "./tool-rows";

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
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  /** Executes the tool against the bound SDK client. */
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the DocSpring API v1. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-formapi.io-v1-openapi";
const SERVER_VERSION = "v1";

/** `{name}` placeholders of a path template (query string excluded). */
function paramNames(path: string): readonly string[] {
  const matches = (path.split("?")[0] ?? "").matchAll(/\{([^}]+)\}/g);
  return [...matches].map((match) => match[1] ?? "");
}

/** Copy the entries of `keys` that are present in `source`, values untouched. */
function collect(
  source: Readonly<Record<string, unknown>>,
  keys: readonly string[]
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

/** Execute one tool row against the SDK client. */
function invoke(
  client: DocspringClient,
  row: ToolRow,
  parsed: Readonly<Record<string, unknown>>
): Promise<unknown> {
  const pathKeys = paramNames(row.path);
  const queryKeys = row.query ?? [];
  const restKeys = Object.keys(parsed).filter(
    (key) => !pathKeys.includes(key) && !queryKeys.includes(key)
  );
  const params: Record<string, string> = {};
  for (const [key, value] of Object.entries(collect(parsed, pathKeys))) {
    params[key] = String(value);
  }
  const query = collect(parsed, queryKeys) as Record<string, string | number | boolean>;
  const rest = collect(parsed, restKeys);
  if (row.form) {
    const form = new URLSearchParams();
    for (const [key, value] of Object.entries(rest)) {
      form.set(key, String(value));
    }
    return client.send(
      row.method,
      row.path,
      params,
      query,
      undefined,
      form.toString(),
      "application/x-www-form-urlencoded"
    );
  }
  const body = row.body === "rest" ? asRequestBody(rest) : asRequestBody(parsed[row.body as string]);
  return client.send(row.method, row.path, params, query, body);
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
 * Guard raw tool input before Zod parses it: Zod object parsing silently drops
 * `__proto__` keys, so a pollution attempt must be refused up front instead of
 * being quietly discarded.
 */
export function guardToolInput(input: unknown): McpToolResult | null {
  try {
    assertSafePayload(input);
    return null;
  } catch (error) {
    return errorResult(error);
  }
}

/** Tool catalogue bound to a specific SDK client (100% of OpenAPI operations). */
export function createMcpTools(client: DocspringClient): readonly McpTool[] {
  return TOOL_ROWS.map((row) => ({
    name: row.name,
    description: `${row.operationId}: ${row.method} ${row.path}`,
    method: row.method,
    path: row.path,
    operationId: row.operationId,
    inputSchema: row.schema,
    handler: async (input) => {
      const guarded = guardToolInput(input);
      if (guarded !== null) {
        return guarded;
      }
      const parsed = row.schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await invoke(client, row, parsed.data as Record<string, unknown>));
      } catch (error) {
        return errorResult(error);
      }
    },
  }));
}

/** Build a semantic MCP server over an SDK client (raw inputs are guarded). */
export function createMcpServer(client: DocspringClient): McpServer {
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
      const guarded = guardToolInput(input);
      if (guarded !== null) {
        return guarded;
      }
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
