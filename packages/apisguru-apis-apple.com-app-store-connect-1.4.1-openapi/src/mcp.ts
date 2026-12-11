/**
 * Semantic MCP (Model Context Protocol) server surface for the App Store
 * Connect API 1.4.1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link AppStoreConnectClient}.
 *
 * Untrusted tool arguments are validated before they reach the transport:
 * path parameters cannot carry traversal sequences, query keys cannot pollute
 * `Object.prototype`, and bodies are bounded in depth, node count and size so
 * a hostile payload cannot exhaust the process.
 */
import { z } from "zod";
import { AppStoreConnectClient, SDK_ENDPOINTS } from "./client";
import type { RequestOptions, SdkEndpoint } from "./client";

/** A single MCP tool exposing one App Store Connect operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AppStoreConnectClient) => Promise<unknown>;
}

const PATH_PARAM_RE = /\{([^}]+)\}/g;
const PROTO_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const UNSAFE_PATH_CHARS = /[/\\%\u0000-\u001f\u007f]/;
const MAX_BODY_DEPTH = 32;
const MAX_BODY_NODES = 20_000;
const MAX_BODY_CHARS = 1_000_000;

/** Extracts the `{placeholder}` names of a path template, in order. */
export function pathParamNames(pathTemplate: string): string[] {
  const names: string[] = [];
  for (const match of pathTemplate.matchAll(PATH_PARAM_RE)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** `operationId` to a stable, unique MCP tool name. */
export function toolName(operationId: string): string {
  const base = operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").toLowerCase();
  return base.length > 0 ? base : "operation";
}

/**
 * True when `value` is a path segment that stays inside its own segment:
 * no traversal, no separators, no percent-encoding and no control characters.
 */
export function isSafePathParam(value: string): boolean {
  return value.length > 0 && value.length <= 256 && !value.includes("..") && !UNSAFE_PATH_CHARS.test(value);
}

/** True when `key` is safe to use as a query parameter name. */
export function isSafeQueryKey(key: string): boolean {
  return key.length > 0 && key.length <= 512 && !PROTO_KEYS.has(key) && !/[\u0000-\u001f\u007f]/.test(key);
}

/**
 * Bounded structural walk of an untrusted JSON value. Rejects prototype
 * polluting keys, cycles, excessive depth, excessive node count and oversized
 * strings, so Zod never has to traverse an adversarial payload.
 */
export function isSafeJsonValue(value: unknown): boolean {
  const seen = new Set<object>();
  let nodes = 0;
  let chars = 0;
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const frame = stack.pop();
    if (!frame) break;
    const current = frame.value;
    nodes += 1;
    if (nodes > MAX_BODY_NODES || frame.depth > MAX_BODY_DEPTH) return false;
    if (typeof current === "string") {
      chars += current.length;
      if (chars > MAX_BODY_CHARS) return false;
    } else if (current !== null && typeof current === "object") {
      if (seen.has(current)) continue;
      seen.add(current);
      const entries = Array.isArray(current)
        ? current.map((item, index) => [String(index), item] as const)
        : Object.entries(current as Record<string, unknown>);
      for (const [key, child] of entries) {
        if (!Array.isArray(current) && PROTO_KEYS.has(key)) return false;
        stack.push({ value: child, depth: frame.depth + 1 });
      }
    }
  }
  return true;
}

const queryValue = z.union([z.string().max(4096), z.number(), z.boolean(), z.array(z.string().max(4096)).max(256)]);

const pathParamSchema = z
  .string()
  .max(256)
  .refine(isSafePathParam, "Path parameter must not contain traversal, separators or control characters");

const querySchema = z
  .record(
    z.string().refine(isSafeQueryKey, "Query key must not be a prototype key or contain control characters"),
    queryValue
  )
  .refine((record) => Object.keys(record).length <= 64, "Too many query parameters");

const bodySchema = z.custom<unknown>((value) => value === undefined || isSafeJsonValue(value), {
  message: "Body must be bounded JSON without prototype keys",
});

function buildTool(endpoint: SdkEndpoint): McpTool {
  const params = pathParamNames(endpoint.path);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of params) {
    shape[param] = pathParamSchema.describe(`Path parameter \`${param}\``);
  }
  shape.query = querySchema
    .optional()
    .describe("Query parameters, e.g. `{ \"limit\": 200 }` or `{ \"filter[platforms]\": [\"IOS\"] }`");
  shape.body = bodySchema.optional().describe("JSON request body, when the operation accepts one");

  const inputSchema = z.object(shape).strict();

  return {
    name: toolName(endpoint.operationId),
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: async (args: unknown, client: AppStoreConnectClient): Promise<unknown> => {
      const parsed = inputSchema.safeParse(args);
      if (!parsed.success) {
        throw new Error(`Invalid arguments for MCP tool ${toolName(endpoint.operationId)}`);
      }
      const input = parsed.data as {
        query?: Record<string, string | number | boolean | string[]>;
        body?: unknown;
        [key: string]: unknown;
      };
      const pathParams: Record<string, string> = Object.create(null) as Record<string, string>;
      for (const param of params) {
        const raw = String(input[param]);
        if (!isSafePathParam(raw)) {
          throw new Error(`Unsafe path parameter: ${param}`);
        }
        pathParams[param] = raw;
      }
      const opts: RequestOptions = { pathParams };
      if (input.query !== undefined) {
        opts.query = input.query;
      }
      if (input.body !== undefined) {
        opts.body = input.body;
      }
      return client.call<unknown>(endpoint.operationId, opts);
    },
  };
}

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map(buildTool);

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: AppStoreConnectClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
