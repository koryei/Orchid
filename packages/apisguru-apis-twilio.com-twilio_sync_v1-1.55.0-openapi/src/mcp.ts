import { z } from "zod";
import { ApiError, SyncClient, pathParamsOf, type ClientOptions, type ParamValue } from "./client";
import { ENDPOINT_ROWS } from "./endpoints";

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
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Twilio Sync API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodType<unknown> }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_sync_v1-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";
const IDENTIFIER_RE = /^[A-Za-z0-9][A-Za-z0-9._:@-]*$/;

const scalar = z.union([z.string(), z.number(), z.boolean()]);

/** Build a strict Zod schema from an endpoint's `{Placeholder}` path segments. */
export function schemaForPath(path: string): z.ZodType<unknown> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamsOf(path)) {
    shape[name] = z
      .union([
        z.string().min(1).max(512).regex(IDENTIFIER_RE, `${name} must be a plain identifier`),
        z.number(),
      ])
      .describe(`${name} path parameter`);
  }
  return z
    .object({
      query: z.record(scalar).optional(),
      body: z.record(scalar).optional(),
      headers: z.record(z.string()).optional(),
    })
    .extend(shape)
    .strict();
}

/** Convert an operation id such as `ListSyncListItem` into `list_sync_list_item`. */
export function toolNameFor(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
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

function toParams(value: unknown): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  if (value && typeof value === "object") {
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (typeof entry === "string" || typeof entry === "number" || typeof entry === "boolean") {
        out[key] = entry;
      }
    }
  }
  return out;
}

function toHeaders(value: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, entry] of Object.entries(toParams(value))) {
    out[key] = String(entry);
  }
  return out;
}

/** Build one MCP tool from a table row. */
function buildTool(client: SyncClient, method: string, path: string, operationId: string): McpTool {
  const inputSchema = schemaForPath(path);
  const names = pathParamsOf(path);
  return {
    name: toolNameFor(operationId),
    description: `${operationId}: ${method} ${path} on the Twilio Sync API.`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        const detail = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
        return errorResult(new Error(detail.join("; ")));
      }
      const data = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const name of names) {
        const value = data[name];
        if (value === undefined) return errorResult(new Error(`Missing path parameter: ${name}`));
        pathParams[name] = String(value);
      }
      try {
        const result = await client.request(method, path, {
          pathParams,
          query: toParams(data.query),
          body: toParams(data.body),
          headers: toHeaders(data.headers),
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SyncClient): readonly McpTool[] {
  return ENDPOINT_ROWS.map(([method, path, operationId]) => buildTool(client, method, path, operationId));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SyncClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SyncClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SyncClient());

export type { ClientOptions };
