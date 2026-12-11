import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type JsonObject,
  type JsonValue,
} from "./client";
import {
  FORBIDDEN_KEYS,
  MAX_BODY_BYTES,
  MAX_DEPTH,
  assertSafeJson,
  cloneJsonSafe,
  redactSecrets,
} from "./security";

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

/** Semantic MCP server exposing every operation of The Plaid API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-plaid.com-2020-09-14_1.345.1-openapi";
const SERVER_VERSION = "0.0.1";

/** Longest accepted single path-parameter value. */
const MAX_PARAM_LENGTH = 512;

/** A path parameter value may not carry traversal, separators or control bytes. */
function isSafeParamValue(value: string): boolean {
  if (value.length === 0 || value.length > MAX_PARAM_LENGTH) {
    return false;
  }
  if (/[\u0000-\u001f\u007f]/.test(value) || value.includes("\\")) {
    return false;
  }
  const lower = value.toLowerCase();
  if (lower.includes("..") || lower.includes("%2e") || lower.includes("%2f") || lower.includes("%5c")) {
    return false;
  }
  return !lower.includes("://");
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Bounded JSON body schema.
 *
 * Uses `z.unknown()` (never `z.record`) so a hostile `__proto__` key can never
 * be assigned onto a parsed object, then refuses forbidden keys, deep nesting,
 * oversized documents, cycles and non-object values in `superRefine`.
 */
export const SafeBodySchema = z
  .unknown()
  .default({})
  .superRefine((value, ctx) => {
    if (!isPlainObject(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "body must be a JSON object" });
      return;
    }
    try {
      assertSafeJson(value, MAX_DEPTH);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "unsafe JSON payload",
      });
      return;
    }
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `forbidden key: ${key}` });
      }
    }
    const encoded = JSON.stringify(value);
    if (typeof encoded === "string" && encoded.length > MAX_BODY_BYTES) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "body exceeds the size limit" });
    }
  })
  .describe("JSON request body forwarded verbatim to the Plaid endpoint");

/** Strict input schema shared by every generated tool: a single JSON `body`. */
export const ToolInputSchema = z.object({ body: SafeBodySchema }).strict();

/** Parsed input of {@link ToolInputSchema}. */
export type ToolInput = { body: Record<string, unknown> };

/** Path parameter names of an OpenAPI path template, in document order. */
export function pathParams(path: string): readonly string[] {
  const names: string[] = [];
  const pattern = /\{([^{}]+)\}/g;
  let match = pattern.exec(path);
  while (match !== null) {
    const name = match[1];
    if (typeof name === "string" && !names.includes(name)) {
      names.push(name);
    }
    match = pattern.exec(path);
  }
  return names;
}

/**
 * Generate the input schema for one endpoint row: the body plus one validated
 * string field per path parameter declared in the OpenAPI path template.
 */
export function buildInputSchema(path: string): z.ZodTypeAny {
  const names = pathParams(path);
  if (names.length === 0) {
    return ToolInputSchema;
  }
  const params: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    params[name] = z
      .string()
      .min(1)
      .max(MAX_PARAM_LENGTH)
      .refine(isSafeParamValue, { message: "unsafe path parameter value" });
  }
  return z.object({ body: SafeBodySchema, params: z.object(params).strict() }).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, secret?: string): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw, [secret]);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Turn an OpenAPI path into a stable MCP tool name. */
export function toolName(endpoint: EndpointSpec): string {
  const slug = endpoint.path.replace(/^\//, "").replace(/[^a-zA-Z0-9]+/g, "_");
  return `${endpoint.method.toLowerCase()}_${slug.replace(/_$/, "")}`;
}

function buildTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const name = toolName(endpoint);
  const inputSchema = buildInputSchema(endpoint.path);
  return {
    name,
    description: `Call ${endpoint.method} ${endpoint.path} (Plaid operation ${endpoint.operationId}).`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      if (!isPlainObject(input)) {
        return errorResult(new Error("tool input must be an object"));
      }
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error("invalid tool input"));
      }
      const data = parsed.data as { body: unknown; params?: Record<string, string> };
      try {
        const body = cloneJsonSafe(data.body) as unknown as JsonObject;
        const result: JsonValue = await client.callPath<JsonValue>(
          endpoint.method,
          endpoint.path,
          body,
          {},
          data.params ?? {}
        );
        return textResult(result);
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
  const byName = new Map(tools.map((tool) => [tool.name, tool] as const));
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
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
