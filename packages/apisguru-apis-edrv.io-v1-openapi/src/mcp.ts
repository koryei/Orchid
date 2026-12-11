/**
 * Semantic MCP server for the eDRV API v1.
 *
 * One tool per OpenAPI operation, generated from the SDK route table so the
 * tool surface can never drift from `SDK_ENDPOINTS`. Every tool carries a
 * strict Zod input schema and a real handler wired to the SDK client.
 *
 * Hardening model for untrusted MCP arguments:
 * - Schemas are strict: unknown keys, oversized identifiers and oversized
 *   query values are rejected before any network call.
 * - JSON bodies are bounded in node count, string length and nesting depth,
 *   which neutralises deep-nesting and oversized-payload denial of service.
 * - Prototype-mutating keys (`__proto__`, `constructor`, `prototype`) are never
 *   forwarded, neither in the body nor in the query string.
 * - Path identifiers still pass through the SDK segment guard, so traversal
 *   and encoded separators are refused before the request is built.
 */
import { z } from "zod";
import { ROUTES } from "./client";
import type { EdrvClient, JsonValue, Query, Route } from "./client";

/** Object keys that must never be materialised from untrusted input. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted for a JSON body. */
const MAX_DEPTH = 8;

/** Maximum number of nodes accepted for a JSON body. */
const MAX_NODES = 2000;

/** Maximum length of a single string inside a JSON body. */
const MAX_STRING = 20_000;

/** Maximum length of a path identifier. */
const MAX_ID = 256;

/** Maximum length of a query value. */
const MAX_QUERY = 512;

/**
 * Ordered allowlist of query parameters understood by the eDRV API.
 * Declaration order is also the order used when encoding the query string.
 */
const QUERY_KEYS: readonly string[] = [
  "paginate_limit",
  "paginate_page",
  "paginate_enabled",
  "sort_by",
  "sort_order",
  "createdAt[$gte]",
  "createdAt[$lte]",
  "updatedAt[$gte]",
  "updatedAt[$lte]",
  "include_organization",
  "include_location",
  "include_locations",
  "include_evses",
  "include_evse",
  "include_rate",
  "include_chargestation",
  "include_driver",
  "include_transaction",
  "include_tokens",
  "include_group",
  "include_connector",
  "include_reservation",
  "include_token",
  "organization",
  "location",
  "online",
  "active",
  "public",
  "status",
];

const QUERY_VALUE = z.union([z.string().max(MAX_QUERY), z.number(), z.boolean()]);

const ID_VALUE = z.string().min(1).max(MAX_ID);

/**
 * Bounded walk over an arbitrary JSON value: rejects payloads that are too
 * large, too long or too deeply nested. Iterative, so a hostile payload can
 * never exhaust the call stack.
 */
function withinLimits(value: unknown): boolean {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_NODES || item.depth > MAX_DEPTH) {
      return false;
    }
    const current = item.value;
    if (typeof current === "string") {
      if (current.length > MAX_STRING) {
        return false;
      }
    } else if (Array.isArray(current)) {
      for (const child of current) {
        stack.push({ value: child, depth: item.depth + 1 });
      }
    } else if (current !== null && typeof current === "object") {
      for (const child of Object.values(current)) {
        stack.push({ value: child, depth: item.depth + 1 });
      }
    }
  }
  return true;
}

const BODY = z
  .record(z.string(), z.unknown())
  .superRefine((value, ctx) => {
    if (!withinLimits(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Payload exceeds the allowed size or nesting depth" });
    }
  });

/** Recursively copies a body while dropping prototype-mutating keys. */
function sanitize(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting exceeds the allowed depth");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitize(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitize(item, depth + 1);
    }
    return out;
  }
  return value;
}

/** Placeholder names of a templated path, in order. */
function pathParamNames(route: Route): string[] {
  return [...route.path.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");
}

/** True for the websocket endpoint, which authenticates through a header. */
function isHeaderRoute(route: Route): boolean {
  return route.method === "GET" && pathParamNames(route).length === 0 && route.path.endsWith("/realtime");
}

/** Builds the strict Zod input schema for one route. */
function buildSchema(route: Route): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  if (isHeaderRoute(route)) {
    shape["sec_websocket_protocol"] = z.string().min(1).max(MAX_QUERY);
  }
  for (const name of pathParamNames(route)) {
    shape[name] = ID_VALUE;
  }
  if (route.method === "GET") {
    if (!isHeaderRoute(route)) {
      for (const key of QUERY_KEYS) {
        shape[key] = QUERY_VALUE.optional();
      }
    }
  } else if (route.method === "POST" || route.method === "PATCH" || route.method === "PUT") {
    shape["body"] = BODY;
  }
  return z.object(shape).strict() as unknown as z.ZodType<Record<string, unknown>>;
}

/** Builds the handler that maps validated MCP arguments onto the SDK transport. */
function buildHandler(route: Route): McpTool["handler"] {
  const names = pathParamNames(route);
  return async (args, client) => {
    const pathParams: Record<string, string> = {};
    for (const name of names) {
      const value = args[name];
      if (value !== undefined) {
        pathParams[name] = String(value);
      }
    }
    const query: Query = {};
    if (route.method === "GET") {
      for (const key of QUERY_KEYS) {
        const value = args[key];
        if (FORBIDDEN_KEYS.has(key)) {
          continue;
        }
        if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
          query[key] = value;
        }
      }
    }
    const headers: Record<string, string> = {};
    const protocol = args["sec_websocket_protocol"];
    if (typeof protocol === "string") {
      headers["sec-websocket-protocol"] = protocol;
    }
    const body = route.method === "GET" ? undefined : sanitize(args["body"]);
    return client.request<JsonValue>(route.method, route.path, { pathParams, query, body, headers });
  };
}

/** A semantic MCP tool backed by one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<Record<string, unknown>>;
  readonly handler: (args: Record<string, unknown>, client: EdrvClient) => Promise<JsonValue>;
}

/** snake_case tool name, disambiguated when two operations share a name. */
function toolName(route: Route, used: Set<string>): string {
  const base = route.operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
  let name = base;
  let suffix = 1;
  while (used.has(name)) {
    suffix += 1;
    name = `${base}_${suffix}`;
  }
  used.add(name);
  return name;
}

const usedNames = new Set<string>();

/** Every MCP tool exposed by this server, one per SDK endpoint. */
export const MCP_TOOLS: readonly McpTool[] = ROUTES.map((route) => ({
  name: toolName(route, usedNames),
  description: `${route.operationId}: ${route.method} ${route.path} on the eDRV API v1.`,
  method: route.method,
  path: route.path,
  inputSchema: buildSchema(route),
  handler: buildHandler(route),
}));

/** Tool lookup by name. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Validates arguments against a tool's strict schema and dispatches it.
 * Unknown tools and invalid arguments are refused before any network call.
 */
export async function callMcpTool(name: string, args: unknown, client: EdrvClient): Promise<JsonValue> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  const parsed = tool.inputSchema.safeParse(args ?? {});
  if (!parsed.success) {
    throw new Error(`Invalid arguments for MCP tool ${name}`);
  }
  return tool.handler(parsed.data, client);
}
