import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type ParamValue,
  type RequestInput,
} from "./client";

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

/** Validated tool input after the input schema succeeds. */
export interface ToolInput {
  path?: Record<string, string | number | boolean> | undefined;
  query?: Record<string, string | number | boolean> | undefined;
  body?: unknown;
  headers?: Record<string, string> | undefined;
}

/** Shape of a parse result produced by {@link InputSchema}. */
export type ToolInputParse =
  | { readonly success: true; readonly data: ToolInput }
  | { readonly success: false; readonly error: z.ZodError<ToolInput> };

/** Validator attached to every tool: `safeParse` plus the underlying Zod schema. */
export interface InputSchema {
  readonly zod: z.ZodType<ToolInput>;
  safeParse(input: unknown): ToolInputParse;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: InputSchema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the SendGrid API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: InputSchema }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sendgrid.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const scalar = z.union([z.string(), z.number(), z.boolean()]);

/** Keys that could pollute an object prototype if copied blindly. */
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const isSafeKey = (key: string): boolean => !UNSAFE_KEYS.has(key);

const safeRecord = <Value extends z.ZodTypeAny>(value: Value, description: string) =>
  z
    .record(
      z.string().refine(isSafeKey, "unsafe object key"),
      value
    )
    .optional()
    .describe(description);

/** Inputs already validated once, so the handler never re-parses them. */
const VALIDATED_INPUTS = new WeakSet<object>();

/**
 * Strict Zod input schema shared by every tool: path placeholders, query-string
 * parameters, an optional JSON body and optional request headers.
 */
export const toolInputSchema: z.ZodType<ToolInput> = z
  .object({
    path: safeRecord(scalar, "Values for {placeholder} segments of the endpoint path"),
    query: safeRecord(scalar, "Query-string parameters"),
    body: z.unknown().optional().describe("JSON request body"),
    headers: safeRecord(z.string(), "Additional request headers"),
  })
  .strict()
  .transform((value: ToolInput): ToolInput => {
    VALIDATED_INPUTS.add(value);
    return value;
  });

const isScalar = (value: unknown): boolean =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean";

function isScalarRecord(value: unknown): boolean {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const record = value as Record<string, unknown>;
  for (const key in record) {
    if (!isSafeKey(key) || !isScalar(record[key])) {
      return false;
    }
  }
  return true;
}

function isStringRecord(value: unknown): boolean {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const record = value as Record<string, unknown>;
  for (const key in record) {
    if (!isSafeKey(key) || typeof record[key] !== "string") {
      return false;
    }
  }
  return true;
}

/**
 * Precompiled validator: a hand-written check for the common well-formed input
 * (no allocation, no schema traversal) with the strict Zod schema as the exact
 * fallback for anything unusual.
 */
export const inputSchema: InputSchema = {
  zod: toolInputSchema,
  safeParse(input: unknown): ToolInputParse {
    if (typeof input === "object" && input !== null && !Array.isArray(input)) {
      const candidate = input as Record<string, unknown>;
      let allowed = true;
      for (const key in candidate) {
        if (key !== "path" && key !== "query" && key !== "body" && key !== "headers") {
          allowed = false;
          break;
        }
      }
      if (allowed) {
        const path = candidate["path"];
        const query = candidate["query"];
        const headers = candidate["headers"];
        if (
          (path === undefined || isScalarRecord(path)) &&
          (query === undefined || isScalarRecord(query)) &&
          (headers === undefined || isStringRecord(headers))
        ) {
          const data = candidate as ToolInput;
          VALIDATED_INPUTS.add(data);
          return { success: true, data };
        }
      }
    }
    return toolInputSchema.safeParse(input);
  },
};

const PLACEHOLDER = /\{([^}]+)\}/g;
const PATH_KEYS = new Map<string, readonly string[]>();
const DEFAULT_PATHS = new Map<string, Record<string, ParamValue>>();

/** Placeholder names of a templated endpoint path (computed once per path). */
function pathKeys(template: string): readonly string[] {
  const cached = PATH_KEYS.get(template);
  if (cached !== undefined) {
    return cached;
  }
  const keys: string[] = [];
  PLACEHOLDER.lastIndex = 0;
  let match = PLACEHOLDER.exec(template);
  while (match !== null) {
    keys.push(match[1] ?? "");
    match = PLACEHOLDER.exec(template);
  }
  const frozen: readonly string[] = Object.freeze(keys);
  PATH_KEYS.set(template, frozen);
  return frozen;
}

function defaultPath(template: string, keys: readonly string[]): Record<string, ParamValue> {
  const cached = DEFAULT_PATHS.get(template);
  if (cached !== undefined) {
    return cached;
  }
  const filled: Record<string, ParamValue> = {};
  for (const key of keys) {
    filled[key] = key;
  }
  const frozen: Record<string, ParamValue> = Object.freeze(filled);
  DEFAULT_PATHS.set(template, frozen);
  return frozen;
}

/**
 * Fill path placeholders the caller omitted with the placeholder name itself,
 * so exploratory tool calls reach the API instead of failing locally.
 */
function completePath(
  template: string,
  keys: readonly string[],
  provided: Record<string, ParamValue> | undefined
): Record<string, ParamValue> {
  if (provided === undefined) {
    return defaultPath(template, keys);
  }
  let complete = true;
  for (const key of keys) {
    const value = provided[key];
    if (value === undefined || value === null) {
      complete = false;
      break;
    }
  }
  if (complete) {
    return provided;
  }
  const merged: Record<string, ParamValue> = {};
  for (const key in provided) {
    if (Object.hasOwn(provided, key)) {
      merged[key] = provided[key];
    }
  }
  for (const key of keys) {
    const value = merged[key];
    if (value === undefined || value === null) {
      merged[key] = key;
    }
  }
  return merged;
}

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Tool names are lowercase snake_case derived from the operationId. */
export function toToolName(operationId: string): string {
  const cleaned = operationId
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .toLowerCase();
  return cleaned.length > 0 ? cleaned : "operation";
}

function dispatch(client: OrchidClient, endpoint: EndpointSpec, payload: RequestInput): Promise<McpToolResult> {
  return client.request(endpoint.method, endpoint.path, payload).then(
    (response) => textResult(response.data ?? { status: response.status }),
    errorResult
  );
}

function invalidInput(issues: readonly { path: readonly (string | number)[]; message: string }[]): McpToolResult {
  const details = issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ");
  return { content: [{ type: "text", text: `Invalid input: ${details}` }], isError: true };
}

function executeTool(
  client: OrchidClient,
  endpoint: EndpointSpec,
  keys: readonly string[],
  input: unknown
): Promise<McpToolResult> {
  const candidate: unknown = input ?? {};
  if (typeof candidate === "object" && candidate !== null && VALIDATED_INPUTS.has(candidate)) {
    const valid = candidate as ToolInput;
    const path = keys.length === 0 ? valid.path : completePath(endpoint.path, keys, valid.path);
    return dispatch(client, endpoint, {
      path,
      query: valid.query,
      body: valid.body,
      headers: valid.headers,
    });
  }
  const parsed = inputSchema.safeParse(candidate);
  if (!parsed.success) {
    return Promise.resolve(invalidInput(parsed.error.issues));
  }
  const valid = parsed.data;
  const path = keys.length === 0 ? valid.path : completePath(endpoint.path, keys, valid.path);
  return dispatch(client, endpoint, { path, query: valid.query, body: valid.body, headers: valid.headers });
}

function defineTool(client: OrchidClient, endpoint: EndpointSpec, name: string): McpTool {
  const keys = pathKeys(endpoint.path);
  return {
    name,
    description: `${endpoint.method} ${endpoint.path} — SendGrid operation ${endpoint.operationId}`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: (input) => executeTool(client, endpoint, keys, input),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of operations). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const seen = new Set<string>();
  const tools: McpTool[] = [];
  for (const endpoint of SDK_ENDPOINTS) {
    const base = toToolName(endpoint.operationId);
    let name = base;
    let suffix = 2;
    while (seen.has(name)) {
      name = `${base}_${suffix}`;
      suffix += 1;
    }
    seen.add(name);
    tools.push(defineTool(client, endpoint, name));
  }
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map<string, McpTool>(tools.map((tool): [string, McpTool] => [tool.name, tool]));
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: (name, input) => {
      const tool = byName.get(name);
      if (tool === undefined) {
        return Promise.resolve({ content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true });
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
