/**
 * Semantic MCP server of the Azure Migrate V2 API.
 *
 * One strict Zod input schema and one handler are generated per operation of
 * the endpoint table, so the tool catalogue always matches the SDK surface.
 */
import { z } from "zod";
import { ApiError, redactSecrets, stripUnsafeKeys } from "./security";
import { OrchidClient } from "./client";
import { SDK_ENDPOINTS } from "./table";
import { OPTIONAL_PARAMS, PATH_PARAMS, TOOL_ROWS } from "./schemas";
import type { RequestOptions } from "./options";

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

/** Semantic MCP server exposing every operation of the Azure Migrate V2 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-migrate-2019-10-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Maximum serialized size of one tool input, in characters. */
export const MAX_TOOL_INPUT_CHARS = 1_000_000;
/** Maximum object nesting accepted from a tool input. */
export const MAX_TOOL_INPUT_DEPTH = 32;

function requestOptions(input: { apiVersion?: string; acceptLanguage?: string }): RequestOptions {
  return { apiVersion: input.apiVersion, acceptLanguage: input.acceptLanguage };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Depth of the deepest value reachable from `value`. */
function measureDepth(value: unknown, depth = 0): number {
  if (depth > MAX_TOOL_INPUT_DEPTH) {
    return depth;
  }
  if (value === null || typeof value !== "object") {
    return depth;
  }
  if (Array.isArray(value)) {
    let deepest = depth;
    for (const entry of value) {
      deepest = Math.max(deepest, measureDepth(entry, depth + 1));
    }
    return deepest;
  }
  let deepest = depth;
  for (const key of Object.keys(value)) {
    deepest = Math.max(deepest, measureDepth((value as Record<string, unknown>)[key], depth + 1));
  }
  return deepest;
}

/**
 * Reject oversized or deeply nested payloads, then drop prototype-pollution
 * keys before the strict Zod schemas ever inspect the value.
 */
function sanitizeInput(input: unknown): unknown {
  const cleaned = stripUnsafeKeys(input);
  if (measureDepth(cleaned) > MAX_TOOL_INPUT_DEPTH) {
    throw new Error("Tool input exceeds maximum nesting depth");
  }
  const serialized = JSON.stringify(cleaned ?? null);
  if (serialized !== undefined && serialized.length > MAX_TOOL_INPUT_CHARS) {
    throw new Error("Tool input exceeds maximum size");
  }
  return cleaned;
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: Record<string, unknown>;
  try {
    parsed = schema.parse(sanitizeInput(input)) as Record<string, unknown>;
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Collect every `{name}` placeholder of a path template, in order. */
function pathParamNames(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Build a strict Zod object schema from a row's path parameters and body. */
function scopeSchema(path: string, body: z.ZodTypeAny | null, bodyField: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of pathParamNames(path)) {
    shape[param] = PATH_PARAMS[param] ?? z.string().min(1).max(260);
  }
  for (const [key, schema] of Object.entries(OPTIONAL_PARAMS)) {
    shape[key] = schema;
  }
  if (body) {
    shape[bodyField] = body;
  }
  return z.object(shape).strict();
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const [toolName, description, body, bodyField] = TOOL_ROWS[endpoint.operationId] ?? [
      endpoint.operationId.toLowerCase(),
      endpoint.operationId,
      null,
      "",
    ];
    const inputSchema = scopeSchema(endpoint.path, body, bodyField);
    return {
      name: toolName,
      description,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: (input: unknown): Promise<McpToolResult> =>
        run(inputSchema, input, (parsed) => {
          const params: Record<string, string> = {};
          for (const param of pathParamNames(endpoint.path)) {
            params[param] = String(parsed[param] ?? "");
          }
          const options = requestOptions(parsed as { apiVersion?: string; acceptLanguage?: string });
          return client.call(endpoint.operationId, params, bodyField ? parsed[bodyField] : undefined, options);
        }),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions } from "./options";
