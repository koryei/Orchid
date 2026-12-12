/**
 * Generic MCP server machinery for a table-driven SDK: one tool per endpoint,
 * a strict Zod schema generated from the path template, and a handler wired to
 * the {@link TableClient}.
 */
import { z } from "zod";
import { assertSafeJson } from "./guards";
import { TableClient } from "./client";
import { type ClientConfig, type EndpointSpec, type QueryParams } from "./types";

/** Longest path parameter accepted, keeping hostile inputs bounded. */
const MAX_PATH_LENGTH = 1024;

/** Keys that would pollute a prototype if copied into a plain object. */
const UNSAFE_KEY = ["__proto__", "constructor", "prototype"];

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: TableClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

/** Per-API schema material used to generate the tool registry. */
export interface McpSchemaOptions {
  /** Operation id prefix shared by every operation of the API. */
  readonly prefix: string;
  /** Operation-specific query parameters. */
  readonly query: Record<string, z.ZodTypeAny>;
  /** Query parameters shared by every operation. */
  readonly standard: Record<string, z.ZodTypeAny>;
  /** Tool name prefix, e.g. `healthcare`. */
  readonly toolPrefix: string;
}

/** Path parameter names of a path template, in order of appearance. */
export function pathKeys(pathTemplate: string): string[] {
  return [...pathTemplate.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] as string);
}

/** Stable tool name built from the last two operation id segments. */
export function toolName(operationId: string, prefix = ""): string {
  const segments = operationId.split(".").slice(-2);
  const head = (segments[0] ?? "").replace(/[^A-Za-z0-9]/g, "");
  const tail = (segments[1] ?? "").replace(/[^A-Za-z0-9]/g, "");
  const sep = prefix ? `${prefix}_` : "";
  return `${sep}${head}${tail.charAt(0).toUpperCase()}${tail.slice(1)}`;
}

/**
 * Rejects CRLF, NUL, backslashes, dot-segments and encoded separators in a path
 * parameter without backtracking-prone patterns.
 */
export function isSafePathValue(value: string): boolean {
  if (value.length === 0 || value.length > MAX_PATH_LENGTH) return false;
  for (const char of value) {
    if (char === "\r" || char === "\n" || char === "\0" || char === "\\") return false;
  }
  const lower = value.toLowerCase();
  if (lower.includes("%2e") || lower.includes("%2f") || lower.includes("%5c")) return false;
  for (const segment of value.split("/")) {
    if (segment === "." || segment === "..") return false;
  }
  return true;
}

/**
 * Bounded, prototype-free record used by every JSON body field. `z.custom`
 * keeps the caller's object identity so `__proto__` keys stay visible to the
 * safety scan instead of being folded into the prototype by a copy.
 */
export const BODY_SCHEMA = z
  .custom<Record<string, unknown>>(
    (value) => typeof value === "object" && value !== null && !Array.isArray(value),
    "Body must be a JSON object"
  )
  .refine((value) => {
    try {
      assertSafeJson(value);
      return true;
    } catch {
      return false;
    }
  }, "JSON body is cyclic, too deeply nested or contains unsafe keys")
  .optional();

/** Generates the strict input schema of one endpoint. */
export function schemaFor(endpoint: EndpointSpec, options: McpSchemaOptions): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const key of pathKeys(endpoint.path)) {
    shape[key] = z
      .string()
      .min(1)
      .max(MAX_PATH_LENGTH)
      .refine(isSafePathValue, "Path parameter contains traversal or control characters")
      .describe(`Path parameter {${key}} of ${endpoint.operationId}.`);
  }
  shape.body = BODY_SCHEMA.describe("JSON request body for the operation.");
  return z.object({ ...shape, ...options.query, ...options.standard }).strict();
}

function assertSafeQueryKey(key: string): void {
  if (UNSAFE_KEY.includes(key)) throw new Error(`Unsafe query parameter: ${key}`);
}

async function runTool(endpoint: EndpointSpec, input: unknown, context: McpToolContext): Promise<unknown> {
  const parsed = input as Record<string, unknown>;
  const keys = pathKeys(endpoint.path);
  const path: Record<string, string> = Object.create(null) as Record<string, string>;
  const query: Record<string, QueryParams[string]> = Object.create(null) as Record<string, QueryParams[string]>;
  for (const [key, value] of Object.entries(parsed)) {
    if (value === undefined || key === "body") continue;
    if (keys.includes(key)) {
      path[key] = String(value);
    } else {
      assertSafeQueryKey(key);
      query[key] = value as QueryParams[string];
    }
  }
  const body = parsed.body;
  return context.client.call(endpoint.operationId, path, body === undefined ? { query } : { body, query });
}

/** Builds the MCP tool registry from an endpoint table. */
export function buildTools(endpoints: readonly EndpointSpec[], options: McpSchemaOptions): McpTool[] {
  return endpoints.map((endpoint) => {
    const inputSchema = schemaFor(endpoint, options);
    return {
      name: toolName(endpoint.operationId, options.toolPrefix),
      description: `Calls ${endpoint.method} ${endpoint.path} (${endpoint.operationId}).`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown, context: McpToolContext) => runTool(endpoint, inputSchema.parse(input), context),
    };
  });
}

/** Creates the client used by tool handlers. */
export function createToolContext(
  endpoints: readonly EndpointSpec[],
  baseUrl: string,
  config: ClientConfig = {}
): McpToolContext {
  return { client: new TableClient(endpoints, config, baseUrl) };
}

/** Invokes one tool by name. */
export async function callTool(
  tools: readonly McpTool[],
  tool: string,
  input: unknown,
  context: McpToolContext
): Promise<unknown> {
  const found = tools.find((candidate) => candidate.name === tool);
  if (!found) throw new Error(`Unknown MCP tool: ${tool}`);
  return found.handler(input, context);
}

/** Public, serialisable view of the registry. */
export function listTools(
  tools: readonly McpTool[]
): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
