/**
 * Shared MCP tool scaffolding for the Content Moderator server: bounded Zod
 * primitives, the pre-parse guard, result envelopes and tool assembly.
 */
import { z } from "zod";
import { ApiError } from "./transport";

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

/** Metadata of one tool, mirroring the OpenAPI operation it wraps. */
export interface ToolMeta {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Upper bound of any string accepted by a tool schema (oversized payload guard). */
export const MAX_INPUT_STRING = 8192;
/** Upper bound of any array accepted by a tool schema (oversized payload guard). */
export const MAX_INPUT_ARRAY = 256;
/** Upper bound of the nesting depth accepted by a tool schema (deep nesting guard). */
export const MAX_INPUT_DEPTH = 24;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** NUL, vertical tab, form feed, escape and the remaining C0 controls (LF/TAB stay legal for transcripts). */
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
/** Any C0 control, used for path segments and header-bound values. */
const ALL_CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
/** Linear-time complement of the forbidden control characters (no backtracking). */
const SAFE_TEXT_PATTERN = /^[^\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]*$/;

/** Bounded text: rejects control characters and oversized payloads. */
export const safeText = z
  .string()
  .max(MAX_INPUT_STRING)
  .regex(SAFE_TEXT_PATTERN, "control characters are not allowed");

/** Bounded object key: rejects prototype polluting names. */
export const safeKey = z
  .string()
  .max(256)
  .refine((value) => !FORBIDDEN_KEYS.has(value), "prototype polluting keys are not allowed");

/** Path segment: no separators, no traversal sequences, no control characters. */
export const safeSegment = safeText
  .min(1)
  .refine((value) => !value.includes("/") && !value.includes("\\"), "path separators are not allowed")
  .refine((value) => !value.includes(".."), "path traversal sequences are not allowed")
  .refine((value) => !ALL_CONTROL_CHARS.test(value), "control characters are not allowed");

/** Optional correlation id header accepted by every tool. */
export const correlationId = safeSegment.optional().describe("Optional correlation id header");

/** Binary source accepted by the file based tools. */
export const bytesSource = z
  .object({
    data: z.union([safeText, z.instanceof(ArrayBuffer)]).describe("Raw bytes or text of the file"),
    type: z.string().max(256).optional().describe("MIME type of the file"),
    encoding: z.enum(["base64", "utf8"]).optional().describe("How string data is encoded"),
  })
  .strict();

/** Metadata / reviewer tag pair. */
export const tagPair = z.object({ Key: safeKey, Value: safeText }).strict();

/** Content type accepted by the text moderation tools. */
export const contentTypeSchema = z
  .enum(["text/plain", "text/html", "text/xml", "text/markdown"])
  .optional()
  .describe("The content type header");

/**
 * Pre-parse guard: rejects prototype polluting keys, excessive nesting and
 * oversized payloads before any Zod schema work happens.
 */
export function assertSafeInput(input: unknown, depth = 0): string | null {
  if (depth > MAX_INPUT_DEPTH) {
    return "Input exceeds the maximum nesting depth";
  }
  if (typeof input === "string") {
    return input.length > MAX_INPUT_STRING ? "Input string is too long" : null;
  }
  if (input === null || typeof input !== "object") {
    return null;
  }
  if (Array.isArray(input)) {
    if (input.length > MAX_INPUT_ARRAY) {
      return "Input array is too long";
    }
    for (const item of input) {
      const problem = assertSafeInput(item, depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  }
  const prototype = Object.getPrototypeOf(input);
  if (prototype !== Object.prototype && prototype !== null) {
    return "Input contains an unexpected prototype";
  }
  const entries = Object.entries(input as Record<string, unknown>);
  if (entries.length > MAX_INPUT_ARRAY) {
    return "Input object has too many keys";
  }
  for (const [key, value] of entries) {
    if (FORBIDDEN_KEYS.has(key)) {
      return `Forbidden input key: ${key}`;
    }
    if (key.length > 256) {
      return "Input key is too long";
    }
    const problem = assertSafeInput(value, depth + 1);
    if (problem !== null) {
      return problem;
    }
  }
  return null;
}

/** Redacts bearer tokens and subscription keys from any message. */
export function redactMessage(message: string): string {
  const tokens: string[] = [];
  for (const match of message.matchAll(/Bearer\s+([^\s,;]+)/gi)) {
    if (match[1] !== undefined) {
      tokens.push(match[1]);
    }
  }
  for (const match of message.matchAll(/Ocp-Apim-Subscription-Key["':=\s]+([^\s,;"]+)/gi)) {
    if (match[1] !== undefined) {
      tokens.push(match[1]);
    }
  }
  let redacted = message;
  for (const token of tokens) {
    if (token.length >= 4) {
      redacted = redacted.split(token).join("[redacted]");
    }
  }
  return redacted.replace(/Bearer\s+[^\s,;]+/gi, "Bearer [redacted]");
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: redactMessage(`Invalid input: ${detail.join("; ")}`) }],
      isError: true,
    };
  }
  const message = redactMessage(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const problem = assertSafeInput(input);
  if (problem !== null) {
    return { content: [{ type: "text", text: `Invalid input: ${problem}` }], isError: true };
  }
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Converts the schema-validated binary source into a BlobLike input. */
export function toBlobLike(source: z.infer<typeof bytesSource>): {
  data: string | ArrayBuffer;
  type?: string;
  encoding?: "base64" | "utf8";
} {
  if (source.encoding === "base64" && typeof source.data === "string") {
    return { data: source.data, type: source.type, encoding: "base64" };
  }
  return { data: source.data, type: source.type };
}

/** Assembles one tool from its metadata, schema and executor. */
export function makeTool<Schema extends z.ZodTypeAny, Out>(
  meta: ToolMeta,
  schema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): McpTool<Schema> {
  return {
    ...meta,
    inputSchema: schema,
    handler: (input) => run(schema, input, execute),
  };
}
