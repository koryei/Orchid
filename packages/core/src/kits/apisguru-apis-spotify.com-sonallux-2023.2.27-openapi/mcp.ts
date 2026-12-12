/**
 * Semantic MCP server over the Spotify SDK.
 *
 * One tool per OpenAPI operation: the strict Zod input schema is generated from the
 * path template (path parameters plus an optional query bag and JSON body), so the
 * catalogue stays in sync with the route table without being typed out by hand.
 */
import { z } from "zod";
import { ApiError, type Json, type JsonValue, type QueryValue } from "./guards";
import { OrchidClient } from "./client";
import { SDK_ENDPOINTS, type EndpointSpec } from "./routes";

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

/** Semantic MCP server exposing every operation of the Spotify Web API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-spotify.com-sonallux-2023.2.27-openapi";
const SERVER_VERSION = "0.0.1";

const MAX_PATH_PARAM_LENGTH = 256;
const MAX_QUERY_ENTRIES = 100;
const MAX_QUERY_KEY_LENGTH = 256;
const MAX_QUERY_STRING_LENGTH = 4_096;
const MAX_QUERY_ARRAY_LENGTH = 100;
const MAX_JSON_DEPTH = 64;
const MAX_JSON_NODES = 200_000;
const MAX_JSON_STRING_LENGTH = 1_048_576;
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function fullyDecode(value: string): string {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

function unsafePathValue(value: string): boolean {
  const decoded = fullyDecode(value);
  return (
    decoded.includes("/") ||
    decoded.includes("\\") ||
    decoded.includes("..") ||
    decoded === "." ||
    decoded.includes(":") ||
    CONTROL_CHARS.test(decoded)
  );
}

/** Iterative JSON guard: bounded depth, bounded node count, no prototype-polluting keys. */
function jsonProblem(root: unknown): string | null {
  const stack: { node: unknown; depth: number }[] = [{ node: root, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const { node, depth } = entry;
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      return "JSON payload has too many values";
    }
    if (depth > MAX_JSON_DEPTH) {
      return "JSON payload is nested too deeply";
    }
    if (typeof node === "string") {
      if (node.length > MAX_JSON_STRING_LENGTH) {
        return "JSON string value is too long";
      }
    } else if (typeof node === "number") {
      if (!Number.isFinite(node)) {
        return "JSON number must be finite";
      }
    } else if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (UNSAFE_KEYS.has(key)) {
          return `Unsafe JSON key "${key}"`;
        }
        stack.push({ node: record[key], depth: depth + 1 });
      }
    } else if (typeof node !== "boolean" && node !== null) {
      return "JSON value must be a string, number, boolean, null, array or object";
    }
  }
  return null;
}

const jsonSchema: z.ZodType<JsonValue, z.ZodTypeDef, unknown> = z
  .unknown()
  .superRefine((value, ctx) => {
    const problem = jsonProblem(value);
    if (problem !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
    }
  })
  .transform((value) => value as JsonValue);

const pathParamSchema = z
  .string()
  .min(1)
  .max(MAX_PATH_PARAM_LENGTH)
  .refine((value) => !unsafePathValue(value), { message: "Unsafe path parameter value" });

const queryScalarSchema = z.union([
  z.string().max(MAX_QUERY_STRING_LENGTH),
  z.number().finite(),
  z.boolean(),
  z.array(z.string().max(MAX_QUERY_STRING_LENGTH)).max(MAX_QUERY_ARRAY_LENGTH),
]);

/**
 * Key safety runs on the raw input: `z.record` would otherwise swallow a `__proto__` key while
 * assigning it, hiding the attack from any post-parse refinement.
 */
const rawQueryGuard = z.unknown().superRefine((value, ctx) => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Query must be an object" });
    return;
  }
  const keys = Object.keys(value as Record<string, unknown>);
  if (keys.length > MAX_QUERY_ENTRIES) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Too many query parameters" });
  }
  for (const key of keys) {
    if (UNSAFE_KEYS.has(key)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Unsafe query key "${key}"` });
    }
    if (CONTROL_CHARS.test(key)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Unsafe query key "${key}"` });
    }
  }
});

const querySchema = rawQueryGuard.pipe(z.record(z.string().max(MAX_QUERY_KEY_LENGTH), queryScalarSchema));

function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

function schemaFor(path: string, hasBody: boolean): z.ZodObject<z.ZodRawShape, "strict"> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(path)) {
    shape[name] = pathParamSchema.describe(`Path parameter ${name}`);
  }
  shape.query = querySchema.optional().describe("Query string parameters (arrays are sent comma-separated)");
  if (hasBody) {
    shape.body = jsonSchema.optional().describe("JSON request body");
  }
  return z.object(shape).strict();
}

function titleCase(operationId: string): string {
  return operationId
    .split("-")
    .filter((part) => part.length > 0)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function toolName(operationId: string): string {
  return operationId.replace(/-/g, "_");
}

function textResult(data: Json): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

function buildTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const hasBody = endpoint.method !== "GET";
  const schema = schemaFor(endpoint.path, hasBody);
  return {
    name: toolName(endpoint.operationId),
    description: `${titleCase(endpoint.operationId)} — ${endpoint.method} ${endpoint.path} on the Spotify Web API.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const value = parsed.data;
      const params: Record<string, QueryValue> = {};
      for (const [key, entry] of Object.entries(value)) {
        if (key === "query" || key === "body") {
          continue;
        }
        params[key] = entry as QueryValue;
      }
      const query = value.query as Record<string, QueryValue> | undefined;
      if (query !== undefined) {
        for (const [key, entry] of Object.entries(query)) {
          params[key] = entry;
        }
      }
      const body = "body" in value ? (value.body as JsonValue) : undefined;
      try {
        return textResult(await client.send({ method: endpoint.method, path: endpoint.path, params, body }));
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
