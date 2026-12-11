import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { OPS } from "./mcp-ops";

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

/** Semantic MCP server exposing every operation of the OpenChannel Market API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-openchannel.io-market-2.0.24-openapi";
const SERVER_VERSION = "2.0.24";

/** Maximum characters accepted in a single MCP string field. */
export const MAX_INPUT_LENGTH = 4096;
/** Maximum nesting depth accepted in an MCP payload. */
export const MAX_INPUT_DEPTH = 8;

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Walk a payload rejecting dangerous keys, excessive depth and cyclic structures. */
function assertSafePayload(value: unknown, depth = 0, seen: Set<object> = new Set()): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    if (typeof value === "string" && value.length > MAX_INPUT_LENGTH) {
      throw new Error("Payload value too long");
    }
    return;
  }
  if (seen.has(value)) {
    throw new Error("Cyclic payload rejected");
  }
  seen.add(value);
  for (const key of Object.keys(value)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Unsafe key rejected: ${key}`);
    }
    assertSafePayload((value as Record<string, unknown>)[key], depth + 1, seen);
  }
  seen.delete(value);
}

/** Bounded string schema: rejects oversized input before any regex or parsing work. */
const bounded = z.string().max(MAX_INPUT_LENGTH);

/** One declared parameter: `[scope:name, kind, description, ...enum values]`. */
export type ParamRow = readonly [string, string, string, ...string[]];

/**
 * Describe a single parameter as a bounded Zod schema.
 *
 * Kind letters: `s` string, `i` integer, `n` number, `b` boolean, `e` enum
 * (enum values follow the description). A trailing `?` on the kind, or at the
 * end of the description, marks the parameter optional.
 */
function param([key, kind, description, ...values]: ParamRow): z.ZodTypeAny {
  const optional = kind.endsWith("?") || description.endsWith("?");
  const text = description.endsWith("?") ? description.slice(0, -1) : description;
  const letter = kind.charAt(0);
  if (letter === "e") {
    const schema = z.enum(values as [string, ...string[]]).describe(text);
    return optional ? schema.optional() : schema;
  }
  const base =
    letter === "i" ? z.number().int() : letter === "n" ? z.number() : letter === "b" ? z.boolean() : bounded.min(1);
  const schema = base.describe(text);
  return optional ? schema.optional() : schema;
}

/** Parse one `scope:name,kind,description[,value...]` entry into a parameter row. */
function parseEntry(entry: string): ParamRow {
  const first = entry.indexOf(",");
  const second = entry.indexOf(",", first + 1);
  const third = entry.indexOf(",", second + 1);
  const [scope = "q", name = ""] = entry.slice(0, first).split(":");
  const kind = entry.slice(first + 1, second);
  const description = entry.slice(second + 1, third < 0 ? entry.length : third);
  const values = third < 0 ? [] : entry.slice(third + 1).split(",");
  return [`${scope}:${name}`, kind, description, ...values] as const;
}

/** Parse a compact parameter string into parameter rows. */
export function parseParams(spec: string): readonly ParamRow[] {
  return spec
    .split("|")
    .filter((entry) => entry.length > 0)
    .map(parseEntry);
}

/** One OpenAPI operation: name, description and its compact parameter spec. */
export interface OpRow {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  /** `scope:name,kind,description` entries separated by `|` (`p:` path, `q:` query). */
  readonly spec?: string;
}

/** Build the strict input schema of one operation from its parameter rows. */
function schemaFor(row: OpRow): z.ZodObject<{ path: z.ZodTypeAny; query: z.ZodTypeAny }> {
  const pathShape: z.ZodRawShape = {};
  const queryShape: z.ZodRawShape = {};
  for (const entry of parseParams(row.spec ?? "")) {
    const key = entry[0];
    const name = key.slice(2);
    if (key.startsWith("p:")) {
      pathShape[name] = param(entry);
    } else {
      queryShape[name] = param(entry);
    }
  }
  const hasPath = Object.keys(pathShape).length > 0;
  return z
    .object({
      path: hasPath ? z.object(pathShape).strict() : z.object({}).strict().default({}),
      query: z.object(queryShape).strict().default({}),
    })
    .strict();
}

/** Strip credentials that a hostile server could echo back into a tool result. */
function redact(text: string): string {
  return text
    .replace(/(https?:\/\/)[^\s/@]+@/gi, "$1[REDACTED]@")
    .replace(/\b(Basic|Bearer)\s+[A-Za-z0-9+/=._~-]+/gi, "$1 [REDACTED]");
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text: redact(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: redact(status > 0 ? `${status}: ${message}` : message) }],
    isError: true,
  };
}

/** Plain record view of a validated tool input. */
interface ParsedInput {
  path?: Record<string, string | number>;
  query?: Record<string, string | number | boolean>;
}

/** Validate input, run the operation and wrap the outcome as a tool result. */
async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: ParsedInput) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: unknown;
  try {
    assertSafePayload(input);
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed as ParsedInput));
  } catch (error) {
    return errorResult(error);
  }
}

/** Turn one operation row into a semantic MCP tool bound to a client. */
export function buildTool(client: OrchidClient, row: OpRow): McpTool {
  const schema = schemaFor(row);
  return {
    name: row.name,
    description: row.description,
    method: row.method,
    path: row.path,
    operationId: row.name,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed) =>
        client.call(row.method, row.path, parsed.path ?? {}, parsed.query ?? {})
      ),
  };
}

/** Schema of the multipart upload tool (text content instead of a binary body). */
export const UPLOAD_SCHEMA = z
  .object({
    fileContent: bounded.min(1).describe("Text content of the file to upload"),
    fileName: bounded.min(1).optional().describe("Name of the uploaded file"),
    isPrivate: z.boolean().optional().describe("Protect this file behind signed URLs"),
    hash: bounded.optional().describe("Comma separated list of hashes to return"),
  })
  .strict();

/** Parsed multipart upload input. */
interface UploadInput {
  fileContent: string;
  fileName?: string;
  isPrivate?: boolean;
  hash?: string;
}

/** The multipart upload tool, which cannot be expressed as query parameters. */
export function buildUploadTool(client: OrchidClient): McpTool {
  return {
    name: "upload_file",
    description: "Uploads a file as multipart form data and returns its file record.",
    method: "POST",
    path: "/files",
    operationId: "upload_file",
    inputSchema: UPLOAD_SCHEMA,
    handler: (input) =>
      run(UPLOAD_SCHEMA, input, async (parsed) => {
        const { fileContent, fileName, isPrivate, hash } = parsed as unknown as UploadInput;
        return client.uploadFile(new Blob([fileContent]), { fileName, isPrivate, hash });
      }),
  };
}

/** Assemble a tool catalogue from operation rows plus the upload tool. */
export function assemble(client: OrchidClient, rows: readonly OpRow[]): readonly McpTool[] {
  return [...rows.map((row) => buildTool(client, row)), buildUploadTool(client)];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return assemble(client, OPS);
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

export type { ClientOptions };
