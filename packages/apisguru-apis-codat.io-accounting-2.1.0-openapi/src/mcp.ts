import { z } from "zod";
import {
  ApiError,
  OPERATIONS,
  OrchidClient,
  redact,
  type CallArgs,
  type JsonObject,
  type OperationId,
  type OperationSpec,
  type QueryParamSpec,
  type UploadPayload,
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

/** Semantic MCP server exposing every operation of the Codat Accounting API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-codat.io-accounting-2.1.0-openapi";
const SERVER_VERSION = "2.1.0";

/** Longest accepted single string input. */
const MAX_STRING = 2048;

/** Longest accepted file upload. */
const MAX_UPLOAD = 5_000_000;

/** Deepest accepted JSON payload. */
const MAX_DEPTH = 32;

/** Keys that would rewrite an object prototype. */
const POLLUTION_KEYS = new Set(["__proto__", "prototype", "constructor"]);

/**
 * Reject nested objects that are too deep for a bounded parse. Runs before any
 * recursive walk so a deeply nested payload cannot exhaust the stack.
 */
function depthGuard(value: unknown, depth = 0): boolean {
  if (depth > MAX_DEPTH) {
    return false;
  }
  if (value === null || typeof value !== "object") {
    return true;
  }
  const children = Array.isArray(value) ? value : Object.values(value as Record<string, unknown>);
  for (const child of children) {
    if (!depthGuard(child, depth + 1)) {
      return false;
    }
  }
  return true;
}

/** True when any key of a nested value is a prototype pollution key. */
function hasPollutionKey(value: unknown, depth = 0): boolean {
  if (depth > MAX_DEPTH || value === null || typeof value !== "object") {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some((entry) => hasPollutionKey(entry, depth + 1));
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (POLLUTION_KEYS.has(key) || hasPollutionKey(child, depth + 1)) {
      return true;
    }
  }
  return false;
}

/** Path/query values may not carry dot segments, control chars or a scheme. */
function unsafeText(text: string): boolean {
  return (
    /[\\\0\r\n]/.test(text) ||
    text.split("/").some((segment) => segment === "." || segment === "..") ||
    /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(text) ||
    text.startsWith("//")
  );
}

function safeText(description: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(MAX_STRING)
    .refine((text) => !unsafeText(text), { message: "Unsafe characters in value" })
    .describe(description);
}

const jsonScalar = z.union([z.string().max(MAX_STRING), z.number(), z.boolean(), z.null()]);

const jsonValue: z.ZodTypeAny = z.lazy(() =>
  z.union([jsonScalar, z.array(jsonValue).max(1000), z.record(z.string().max(256), jsonValue)])
);

const jsonBody = z
  .record(z.string().max(256), jsonValue)
  .refine((value) => depthGuard(value), { message: "Payload nested too deeply" })
  .refine((value) => !hasPollutionKey(value), { message: "Prototype pollution key rejected" })
  .describe("JSON request body documented by the operation");

const uploadBody = z
  .object({
    content: z.string().max(MAX_UPLOAD).describe("Raw file content to upload"),
    fileName: z
      .string()
      .min(1)
      .max(256)
      .refine((name) => !/[\\/\0\r\n]/.test(name) && name !== "." && name !== "..", {
        message: "Unsafe file name",
      })
      .optional()
      .describe("File name reported to Codat"),
    contentType: z
      .string()
      .min(1)
      .max(128)
      .regex(/^[A-Za-z0-9!#$&^_.+-]+\/[A-Za-z0-9!#$&^_.+-]+$/, "Invalid MIME type")
      .optional()
      .describe("MIME type of the uploaded file"),
  })
  .strict()
  .describe("Attachment uploaded as multipart/form-data");

function queryField(spec: QueryParamSpec): z.ZodTypeAny {
  const [name, type, required] = spec;
  const base =
    type === "integer"
      ? z.number().int()
      : type === "boolean"
        ? z.boolean()
        : safeText("Free-text filter");
  const described = base.describe(
    `${name} (${type}${required ? ", required by the OpenAPI document" : ""})`
  );
  return required ? described : described.optional();
}

function pathField(name: string): z.ZodTypeAny {
  return z
    .union([safeText(`Path parameter ${name}`), z.number().finite()])
    .describe(`Path parameter ${name}`);
}

function buildInputSchema(spec: OperationSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  const pathShape: z.ZodRawShape = {};
  for (const name of spec.pathParams) {
    pathShape[name] = pathField(name);
  }
  if (spec.pathParams.length > 0) {
    shape.path = z.object(pathShape).strict().describe("Values for the path template");
  }
  const queryShape: z.ZodRawShape = {};
  for (const query of spec.queryParams) {
    queryShape[query[0]] = queryField(query);
  }
  if (spec.queryParams.length > 0) {
    shape.query = z
      .object(queryShape)
      .strict()
      .describe("Documented query parameters")
      .optional();
  }
  if (spec.body === "J") {
    shape.body = jsonBody.optional();
  }
  if (spec.body === "M") {
    shape.file = uploadBody;
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, secrets: readonly string[] = []): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redact(raw, secrets);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

interface ParsedInput {
  path?: Record<string, string | number>;
  query?: Record<string, string | number | boolean>;
  body?: JsonObject;
  file?: UploadPayload;
  signal?: AbortSignal;
}

function toCallArgs(parsed: ParsedInput, signal: AbortSignal | undefined): CallArgs {
  const args: {
    path?: Record<string, string | number>;
    query?: Record<string, string | number | boolean>;
    body?: JsonObject;
    file?: UploadPayload;
    signal?: AbortSignal;
  } = {};
  if (parsed.path !== undefined) {
    args.path = parsed.path;
  }
  if (parsed.query !== undefined) {
    args.query = parsed.query;
  }
  if (parsed.body !== undefined) {
    args.body = parsed.body;
  }
  if (parsed.file !== undefined) {
    args.file = parsed.file;
  }
  if (signal !== undefined) {
    args.signal = signal;
  }
  return args;
}

function describeSpec(spec: OperationSpec): string {
  const notes: string[] = [];
  if (spec.pathParams.length > 0) {
    notes.push(`path: ${spec.pathParams.join(", ")}`);
  }
  if (spec.queryParams.length > 0) {
    notes.push(`query: ${spec.queryParams.map((param) => param[0]).join(", ")}`);
  }
  if (spec.body === "J") {
    notes.push("body: JSON");
  }
  if (spec.body === "M") {
    notes.push("file: multipart");
  }
  return notes.length > 0 ? ` [${notes.join("; ")}]` : "";
}

/**
 * Cheap structural screen that runs before Zod: it rejects payloads that are
 * too deep or that carry a prototype pollution key, so neither a recursive
 * schema walk nor a recursive value copy ever sees them.
 */
function preflight(input: unknown): string | null {
  if (input === null || typeof input !== "object") {
    return null;
  }
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const { value, depth } = entry;
    if (value === null || typeof value !== "object") {
      continue;
    }
    if (depth > MAX_DEPTH) {
      return "Payload nested too deeply";
    }
    const pairs: readonly (readonly [string, unknown])[] = Array.isArray(value)
      ? value.map((child) => ["", child] as const)
      : Object.entries(value as Record<string, unknown>);
    for (const [key, child] of pairs) {
      if (POLLUTION_KEYS.has(key)) {
        return "Prototype pollution key rejected";
      }
      stack.push({ value: child, depth: depth + 1 });
    }
  }
  return null;
}

function buildTool(client: OrchidClient, spec: OperationSpec): McpTool {
  const schema = buildInputSchema(spec);
  const handle = client.ops[spec.key as keyof typeof client.ops];
  const secrets = client.apiKey === undefined ? [] : [client.apiKey];
  return {
    name: spec.key,
    description: `${spec.operationId.replace(/[-_]/g, " ")} (${spec.method} ${spec.path})${describeSpec(spec)}.`,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: schema,
    handler: async (input: unknown) => {
      const rejected = preflight(input);
      if (rejected !== null) {
        return { content: [{ type: "text", text: rejected }], isError: true };
      }
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error, secrets);
      }
      try {
        const data = await handle.call(toCallArgs(parsed.data as ParsedInput, parsed.data.signal));
        return textResult(data);
      } catch (error) {
        return errorResult(error, secrets);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return Object.values(OPERATIONS).map((spec) => buildTool(client, spec));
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

export type { OperationId };
