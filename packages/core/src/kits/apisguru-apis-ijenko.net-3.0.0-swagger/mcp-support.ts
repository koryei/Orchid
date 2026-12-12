/**
 * MCP plumbing of the IoE² package: tool/result interfaces, the bounded-input
 * guard, the generic operation builder and the server wrapper.
 */
import { z } from "zod";
import { ApiError, OrchidClient } from "./transport";
import type { QueryValue } from "./types";
import { MAX_INPUT_CHARS, MAX_INPUT_DEPTH } from "./mcp-schemas";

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

/** Semantic MCP server exposing every operation of the IoE² IoT API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** MCP server name of this package. */
export const SERVER_NAME = "apisguru-apis-ijenko.net-3.0.0-swagger";

/** MCP server version of this package. */
export const SERVER_VERSION = "0.0.1";

const PATH_PARAM = /\{([^}]+)\}/g;

/** Keys that could pollute an object prototype. */
const UNSAFE_KEYS = ["__proto__", "constructor", "prototype"];

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
 * Measure the nesting depth of a JSON value iteratively (no recursion, so a
 * hostile input can never blow the stack).
 */
function depthOf(value: unknown): number {
  let deepest = 0;
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 1 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    deepest = Math.max(deepest, entry.depth);
    const current = entry.value;
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
    } else if (current !== null && typeof current === "object") {
      for (const item of Object.values(current as Record<string, unknown>)) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
    }
  }
  return deepest;
}

/** Collect every object key of a JSON value iteratively. */
function allKeys(value: unknown): string[] {
  const found: string[] = [];
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const current = stack.pop();
    if (Array.isArray(current)) {
      stack.push(...current);
    } else if (current !== null && typeof current === "object") {
      for (const [key, item] of Object.entries(current as Record<string, unknown>)) {
        found.push(key);
        stack.push(item);
      }
    }
  }
  return found;
}

/**
 * Validate a tool input before any schema runs: bounded size, bounded depth
 * and no prototype-polluting keys. Linear in the size of the input.
 */
export function assertSafeInput(input: unknown): void {
  if (depthOf(input) > MAX_INPUT_DEPTH) {
    throw new Error("Invalid input: nesting too deep");
  }
  if (allKeys(input).some((key) => UNSAFE_KEYS.includes(key))) {
    throw new Error("Invalid input: unsafe key");
  }
  if (JSON.stringify(input ?? null).length > MAX_INPUT_CHARS) {
    throw new Error("Invalid input: too large");
  }
}

/** Path parameters must stay a single, non-traversing URL segment. */
export function assertSafePathValue(key: string, value: string): string {
  if (value === "." || value === ".." || /[/\\\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  return value;
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: unknown) => Promise<unknown>
): Promise<McpToolResult> {
  try {
    assertSafeInput(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(`Invalid input: ${detail}`));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function pathKeys(path: string): readonly string[] {
  return [...path.matchAll(PATH_PARAM)].map((match) => match[1] ?? "");
}

function asPath(value: unknown, keys: readonly string[]): Record<string, string> {
  const source = value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const out: Record<string, string> = {};
  for (const key of keys) {
    const raw = source[key];
    if (typeof raw !== "string" || raw.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    out[key] = assertSafePathValue(key, raw);
  }
  return out;
}

function asQuery(value: unknown, rename: Record<string, string>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  if (value === null || typeof value !== "object") {
    return out;
  }
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (UNSAFE_KEYS.includes(key)) {
      continue;
    }
    const wireName = rename[key] ?? key;
    if (typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean") {
      out[wireName] = raw;
    } else if (Array.isArray(raw)) {
      out[wireName] = raw.map((entry) => String(entry));
    }
  }
  return out;
}

/** Description of one MCP operation. */
export interface OperationSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly pathShape?: z.ZodRawShape;
  readonly queryShape?: z.ZodRawShape;
  readonly queryRename?: Record<string, string>;
  readonly body?: z.ZodTypeAny;
}

/** Build one strict MCP tool (schema + handler) for an operation. */
export function operation(client: OrchidClient, spec: OperationSpec): McpTool {
  const shape: z.ZodRawShape = {};
  if (spec.pathShape) {
    shape.path = z.object(spec.pathShape).strict();
  }
  if (spec.queryShape) {
    shape.query = z.object(spec.queryShape).strict();
  }
  if (spec.body) {
    shape.body = spec.body;
  }
  const schema = z.object(shape).strict();
  const keys = pathKeys(spec.path);
  const rename = spec.queryRename ?? {};

  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed) => {
        const record = parsed !== null && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
        return client.request(spec.method, spec.path, {
          path: asPath(record.path, keys),
          query: asQuery(record.query, rename),
          body: record.body,
        });
      }),
  };
}

/** Wrap a tool catalogue into a semantic MCP server. */
export function createMcpServer(client: OrchidClient, tools: readonly McpTool[]): McpServer {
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
