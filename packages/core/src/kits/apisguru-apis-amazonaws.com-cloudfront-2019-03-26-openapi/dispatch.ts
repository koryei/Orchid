/**
 * Table-driven request planning for the CloudFront SDK and MCP server.
 *
 * A row of the endpoint table plus a flat input object is all it takes to
 * build the request: path placeholders are expanded, documented query fields
 * are appended, and the conditional `If-Match` header is validated.
 */
import { assertSafeHeader } from "./hardening";
import type { OperationSpec } from "./table";
import type { JsonObject } from "./types";
import { appendQuery, expandPath } from "./url";

/** Values a documented path fragment may pin into the query string. */
const FLAG_QUERY: Readonly<Record<string, string>> = { WithTags: "true" };

/** Paging fields every fragment-less list operation accepts. */
const PAGING_FIELDS: readonly string[] = ["Marker", "MaxItems"];

/** Version suffix shared by every operation id of this API. */
const VERSION_SUFFIX = "2019_03_26";

/** Query fields of one operation, split by where their value comes from. */
export interface QueryPlan {
  readonly fromInput: readonly string[];
  readonly fixed: Readonly<Record<string, string>>;
}

/** The `#...` suffix some documented paths use to name their parameters. */
function fragmentOf(path: string): string {
  const at = path.indexOf("#");
  return at < 0 ? "" : path.slice(at + 1);
}

/** Names of the `{Placeholder}` segments of a documented path. */
export function pathParamNames(path: string): readonly string[] {
  const head = path.split("#")[0] ?? path;
  const names: string[] = [];
  for (const match of head.matchAll(/\{([A-Za-z0-9_]+)\}/g)) {
    names.push(match[1] ?? "");
  }
  return names;
}

/** Query fields of `path`, derived from its fragment and paging convention. */
export function queryPlan(operationId: string, path: string): QueryPlan {
  const fromInput: string[] = [];
  const fixed: Record<string, string> = {};
  const fragment = fragmentOf(path);
  for (const token of fragment.split("&")) {
    if (token.length === 0) continue;
    const eq = token.indexOf("=");
    if (eq >= 0) {
      fixed[token.slice(0, eq)] = token.slice(eq + 1);
      continue;
    }
    const flag = FLAG_QUERY[token];
    if (flag === undefined) {
      fromInput.push(token);
    } else {
      fixed[token] = flag;
    }
  }
  if (fragment.length === 0 && operationId.startsWith("List")) {
    fromInput.push(...PAGING_FIELDS);
  }
  return { fromInput, fixed };
}

/** True when the HTTP method carries a JSON request body. */
export function hasBody(method: string): boolean {
  return method === "POST" || method === "PUT" || method === "PATCH";
}

/** True when the operation takes the `If-Match` precondition. */
export function takesIfMatch(method: string): boolean {
  return method === "PUT" || method === "DELETE";
}

/** One request fully described by its table row and input. */
export interface PlannedRequest {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly body: JsonObject | undefined;
  readonly headers: Record<string, string>;
}

/**
 * Resolves one operation call.
 *
 * `input` is flat: path parameters, query parameters, the optional `If-Match`
 * precondition and the JSON `body` all live on the same object, which is the
 * shape both the SDK methods and the MCP tool handlers receive.
 */
export function planRequest(spec: OperationSpec, input: Readonly<Record<string, unknown>>): PlannedRequest {
  const pathValues: Record<string, string> = {};
  for (const name of pathParamNames(spec.path)) {
    const value = input[name];
    if (typeof value === "string") {
      pathValues[name] = value;
    }
  }
  const plan = queryPlan(spec.operationId, spec.path);
  const query: Record<string, string | undefined> = {};
  for (const name of plan.fromInput) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "number") {
      query[name] = String(value);
    }
  }
  for (const [name, value] of Object.entries(plan.fixed)) {
    query[name] = value;
  }
  const headers: Record<string, string> = {};
  const etag = input["If-Match"];
  if (typeof etag === "string" && etag.length > 0 && takesIfMatch(spec.method)) {
    assertSafeHeader("If-Match", etag);
    headers["If-Match"] = etag;
  }
  const raw = input.body;
  const body = hasBody(spec.method) && raw !== undefined ? (raw as JsonObject) : undefined;
  return {
    operationId: spec.operationId,
    method: spec.method,
    path: appendQuery(expandPath(spec.path, pathValues), query),
    body,
    headers,
  };
}

/** `GetDistribution2019_03_26` becomes `getDistribution`. */
export function methodName(operationId: string): string {
  const base = operationId.endsWith(VERSION_SUFFIX)
    ? operationId.slice(0, -VERSION_SUFFIX.length)
    : operationId;
  return base.charAt(0).toLowerCase() + base.slice(1);
}
