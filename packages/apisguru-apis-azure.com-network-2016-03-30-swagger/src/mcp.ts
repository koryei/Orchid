import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type JsonBody,
  type ParamValue,
  type RequestOptions,
} from "./client";
import { DEFAULT_JSON_BOUNDS, isBlockedKey, isBoundedJson, redactSecrets, safeEntries } from "./security";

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

/** Semantic MCP server exposing every operation of the Azure Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-2016-03-30-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_PARAM_COUNT = 64;
const MAX_KEY_LENGTH = 128;
const MAX_PARAM_LENGTH = 2048;
const CONTROL_CHARS = /[\r\n\0]/;

/** Keys of a raw (pre-parse) record, or an empty list when it is not an object. */
function rawKeys(value: unknown): string[] {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return [];
  return Object.keys(value);
}

function isRecord(value: unknown): boolean {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

type ParamRecord = Record<string, string | number | boolean>;

/**
 * Guard applied to the RAW value before Zod rebuilds a record: a polluting key
 * such as `__proto__` would otherwise be swallowed by the assignment that
 * builds the parsed output, so it must be rejected on the way in.
 */
function guardedRecord(maxEntries: number, maxValueLength: number): z.ZodType<ParamRecord, z.ZodTypeDef, unknown> {
  return z
    .unknown()
    .refine(isRecord, "must be an object")
    .refine((value) => rawKeys(value).every((key) => !isBlockedKey(key)), "forbidden parameter name")
    .refine((value) => rawKeys(value).every((key) => key.length <= MAX_KEY_LENGTH), "parameter name too long")
    .refine((value) => rawKeys(value).length <= maxEntries, "too many parameters")
    .refine(
      (value) => rawKeys(value).every((key) => !CONTROL_CHARS.test(key)),
      "invalid control character in parameter name"
    )
    .pipe(z.record(z.union([z.string().max(maxValueLength), z.number(), z.boolean()])));
}

/** Bounded scalar record accepted as path or query parameters. */
const paramRecordSchema = guardedRecord(MAX_PARAM_COUNT, MAX_PARAM_LENGTH);

/** Bounded JSON body: depth, node count and string length are all capped. */
const bodySchema = z
  .unknown()
  .refine((value) => isBoundedJson(value, DEFAULT_JSON_BOUNDS), "body exceeds JSON size or depth limits")
  .refine(
    (value) => value === undefined || (typeof value === "object" && value !== null),
    "body must be a JSON object or array"
  );

/** Header record with CRLF injection and polluting names refused up front. */
const headerRecordSchema = guardedRecord(MAX_PARAM_COUNT, MAX_PARAM_LENGTH).refine(
  (record) => Object.values(record).every((value) => typeof value !== "string" || !CONTROL_CHARS.test(value)),
  "invalid CRLF sequence in header value"
);

/** Strict, shared input schema for every generated operation tool. */
export const TOOL_INPUT_SCHEMA = z
  .object({
    pathParams: paramRecordSchema.optional().describe("Values for {placeholder} segments of the operation path"),
    query: paramRecordSchema.optional().describe("Query-string parameters such as $expand, domainNameLabel or api-version"),
    body: bodySchema.optional().describe("JSON request body for PUT, POST and PATCH operations"),
    headers: headerRecordSchema.optional().describe("Extra HTTP headers for this call"),
  })
  .strict();

/** Parsed input shared by every tool handler. */
export type ToolInput = z.infer<typeof TOOL_INPUT_SCHEMA>;

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, secrets: readonly (string | undefined)[] = []): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw, secrets);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function sanitizeName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function toParams(input: Record<string, string | number | boolean> | undefined): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {};
  for (const [key, value] of safeEntries(input ?? {})) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

function toHeaders(input: Record<string, string | number | boolean> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of safeEntries(input ?? {})) {
    out[key] = String(value);
  }
  return out;
}

function asJsonBody(value: unknown): JsonBody | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value === "object") return value as JsonBody;
  return undefined;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((operation) => ({
    name: sanitizeName(operation.operationId),
    description: `${operation.operationId} (${operation.method} ${operation.path})`,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema: TOOL_INPUT_SCHEMA,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = TOOL_INPUT_SCHEMA.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const options: RequestOptions = {
        query: toParams(parsed.data.query),
        headers: toHeaders(parsed.data.headers),
      };
      const body = asJsonBody(parsed.data.body);
      if (body !== undefined) {
        options.body = body;
      }
      try {
        const data = await client.call(operation.method, operation.path, toParams(parsed.data.pathParams), options);
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  }));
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
