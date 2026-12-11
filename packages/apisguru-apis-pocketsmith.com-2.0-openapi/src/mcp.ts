/**
 * Semantic MCP server for the PocketSmith API v2.
 *
 * Every OpenAPI operation is exposed as one MCP tool. The registry is generated
 * from the endpoint table: each tool's Zod input schema is built from the row's
 * path parameters plus the shared query/payload field sets, and its handler
 * dispatches through the SDK's generic request function.
 *
 * Schemas are deliberately bounded: every string is length-capped and free of
 * control characters, path parameters may not contain separators or dot-dot
 * segments, and payloads are screened for prototype-polluting keys, excessive
 * nesting and excessive size before they reach the network. No regular
 * expression used here can backtrack catastrophically.
 */
import { z } from "zod";
import { PocketSmithClient } from "./client.js";
import { MAX_JSON_NODES, assertSafeJson } from "./core.js";
import { ENDPOINT_TABLE, pathParams, toolName } from "./endpoints/index.js";
import type { ClientConfig, HttpMethod, PathParams, QueryParams } from "./types.js";

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: PocketSmithClient;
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

/** Longest accepted string input; keeps a hostile payload from growing unbounded. */
const MAX_TEXT = 256;
/** Maximum number of keys accepted in one payload object. */
const MAX_KEYS = 64;

/** A path segment: no separators, no dot-dot segment, no control characters. */
const pathSegment = z
  .string()
  .min(1)
  .max(MAX_TEXT)
  .refine((value) => !/[/\\\u0000-\u001f\u007f]/.test(value), "Path parameter contains a forbidden character")
  .refine((value) => !value.includes(".."), "Path parameter contains a traversal sequence");

const numericId = z.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const textId = pathSegment;

/**
 * A payload value, screened before it is ever used. The value is inspected as
 * received (never rebuilt), so an own `__proto__`, `constructor` or `prototype`
 * key is still visible to the check, and nesting depth as well as total size are
 * bounded so a hostile payload cannot exhaust the stack or the heap.
 */
const payloadValue = z.unknown().superRefine((value, ctx) => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Payload must be an object" });
    return;
  }
  if (Object.keys(value).length > MAX_KEYS) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Payload has too many keys" });
    return;
  }
  try {
    assertSafeJson(value, 0, { nodes: MAX_JSON_NODES });
  } catch (error) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: (error as Error).message });
  }
});

/** Query fields understood by the API, keyed by name. */
const QUERY_FIELDS: Readonly<Record<string, z.ZodTypeAny>> = {
  start_date: z.string().max(MAX_TEXT).describe("Return entries from and including this date (YYYY-MM-DD)."),
  end_date: z.string().max(MAX_TEXT).describe("Return entries until and including this date (YYYY-MM-DD)."),
  updated_since: z.string().max(MAX_TEXT).describe("Limit to entries updated since an ISO 8601 timestamp."),
  uncategorised: z.number().int().describe("Limit to uncategorised transactions."),
  type: z.enum(["debit", "credit"]).describe("Limit to transactions of this type."),
  needs_review: z.number().int().describe("Limit to transactions that need to be reviewed."),
  search: z.string().max(MAX_TEXT).describe("Limit to entries matching a keyword search string."),
  page: z.number().int().positive().describe("Choose a particular page of the results."),
  roll_up: z.boolean().describe("Whether parent categories should roll their children up."),
  period: z.enum(["weeks", "months", "years", "event"]).describe("The period to analyse in."),
  interval: z.number().int().positive().describe("The period interval."),
  categories: z.string().min(1).max(MAX_TEXT).describe("A comma-separated list of category IDs to analyse."),
  scenarios: z.string().min(1).max(MAX_TEXT).describe("A comma-separated list of scenario IDs to analyse."),
  behaviour: z
    .enum(["one", "forward", "all"])
    .describe("Whether the delete applies only to this event, forward from it, or to the whole series."),
  unassigned: z.number().int().describe("Return unassigned attachments available for assigning."),
  merge_into_account_id: numericId.describe("Merge the deleted account into this account."),
  merge_into_institution_id: numericId.describe("Merge the deleted institution into this institution."),
};

/** Payload keys accepted by mutating tools. */
const PAYLOAD_KEYS: readonly string[] = [
  "body",
  "event",
  "transaction",
  "account",
  "attachment",
  "category",
  "institution",
  "user",
  "rule",
  "accounts",
];

const EMPTY_PATHS = new Set(["/currencies", "/me", "/time_zones"]);

function isNumericPathParam(path: string, name: string): boolean {
  if (path.startsWith("/currencies/") || path.startsWith("/events/")) return false;
  return name === "id" || name.endsWith("_id");
}

function buildSchema(method: HttpMethod, path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(path)) {
    shape[name] = (isNumericPathParam(path, name) ? numericId : textId).describe(
      `The "${name}" path parameter of ${method} ${path}.`
    );
  }
  if (EMPTY_PATHS.has(path)) return z.object({}).strict();
  const reads = method === "GET" || method === "DELETE";
  if (reads) {
    for (const [name, schema] of Object.entries(QUERY_FIELDS)) shape[name] = schema.optional();
  } else {
    for (const name of PAYLOAD_KEYS) shape[name] = payloadValue.optional();
  }
  return z.object(shape).strict();
}

function describe(method: HttpMethod, path: string): string {
  return `PocketSmith ${method} ${path}: calls the documented API operation and returns its JSON response.`;
}

interface Collected {
  readonly params: PathParams;
  readonly query: QueryParams;
  readonly body: unknown;
}

function collect(input: unknown, method: HttpMethod, path: string): Collected {
  const values = input as Record<string, unknown>;
  const params: { [key: string]: string | number } = {};
  const names = pathParams(path);
  for (const name of names) {
    const value = values[name];
    if (typeof value === "string" || typeof value === "number") params[name] = value;
  }
  const query: { [key: string]: string | number | boolean } = {};
  let body: unknown;
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || names.includes(key)) continue;
    if (PAYLOAD_KEYS.includes(key)) {
      if (body === undefined) body = value;
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") query[key] = value;
  }
  const isRead = method === "GET" || method === "DELETE";
  return { params, query, body: isRead ? undefined : body };
}

function buildTool([method, path, operationId]: readonly [HttpMethod, string, string]): McpTool {
  const inputSchema = buildSchema(method, path);
  return {
    name: toolName(operationId),
    description: describe(method, path),
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input, context) => {
      const parsed = inputSchema.parse(input);
      const { params, query, body } = collect(parsed, method, path);
      if (body !== undefined) assertSafeJson(body);
      const hasQuery = Object.keys(query).length > 0;
      return context.client.request(method, path, params, { query: hasQuery ? query : undefined, body });
    },
  };
}

/** One MCP tool per OpenAPI operation, in endpoint-table order. */
export const MCP_TOOLS: readonly McpTool[] = ENDPOINT_TABLE.map(buildTool);

/** Prototype-safe lookup table, so a hostile tool name can never resolve an inherited key. */
const TOOL_INDEX: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new PocketSmithClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = TOOL_INDEX.get(name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name.slice(0, 64)}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
