/**
 * URL assembly: base-URL validation (SSRF guard), precompiled path templates
 * and parameter validation.
 *
 * Two structures keep the hot path allocation-free:
 * - each path template is compiled once into literal chunks and parameter
 *   names, so building a path never runs a regular expression on the template;
 * - each origin keeps a small memo of already-validated URLs keyed by the exact
 *   template, path values and query values, so a repeated call is one string
 *   join and one map lookup instead of a full revalidation and URL parse.
 */
import type { PathValue, QueryValue } from "./types";

const CTRL = /[\u0000-\u001f\u007f]/;
const DOTS = /[.\u2024\u3002\uff0e]{2,}/;
const SEGMENT = /^[\w. -]{1,256}$/;
const NUMERIC = /^\d{1,9}$/;
const NEEDS_ESCAPE = /[^A-Za-z0-9\-_.!~*'()]/;
const FORMATS: Readonly<Record<string, RegExp>> = {
  subscriptionId: /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/,
  resourceGroupName: /^[0-9a-zA-Z._()-]{1,90}$/,
  serviceName: /^[a-zA-Z](?:[a-zA-Z0-9-]{0,48}[a-zA-Z0-9])?$/,
  operationId: /^[\w.:/*+-]{1,256}$/,
};
const BAD_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const SEP = "\u0000";
const SEP_QUERY = "\u0001";
const SEP_VALUE = "\u0002";
const MISSING = "\u0003";
const MAX_MEMO = 256;

/** A path template compiled into literal chunks and parameter names. */
export interface PathPlan {
  readonly keys: readonly string[];
  readonly prefixes: readonly string[];
  readonly suffix: string;
}

const PLANS = new Map<string, PathPlan>();

/** Compile (once per template) `.../{param}/...` into prefix/key chunks. */
export function compileTemplate(template: string): PathPlan {
  const cached = PLANS.get(template);
  if (cached) {
    return cached;
  }
  const keys: string[] = [];
  const prefixes: string[] = [];
  let cursor = 0;
  let literal = "";
  while (cursor < template.length) {
    const open = template.indexOf("{", cursor);
    if (open < 0) {
      literal += template.slice(cursor);
      break;
    }
    const close = template.indexOf("}", open + 1);
    if (close < 0) {
      literal += template.slice(cursor);
      break;
    }
    literal += template.slice(cursor, open);
    prefixes.push(literal);
    keys.push(template.slice(open + 1, close));
    literal = "";
    cursor = close + 1;
  }
  const plan: PathPlan = { keys, prefixes, suffix: literal };
  PLANS.set(template, plan);
  return plan;
}

function encode(value: string): string {
  return NEEDS_ESCAPE.test(value) ? encodeURIComponent(value) : value;
}

function hasOwn(params: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(params, key);
}

/** Validate and percent-encode one path parameter. */
export function segment(key: string, value: PathValue): string {
  const raw = typeof value === "string" ? value : String(value);
  if (CTRL.test(raw) || raw.indexOf("\\") >= 0) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  let decoded = raw;
  if (raw.indexOf("%") >= 0) {
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      decoded = raw;
    }
  }
  if (decoded !== raw || decoded.indexOf("/") >= 0 || (decoded.length > 1 && DOTS.test(decoded))) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  const format = FORMATS[key];
  if (!(format ?? SEGMENT).test(decoded)) {
    throw new Error(`Invalid path parameter format: ${key}`);
  }
  return encode(decoded);
}

/** Validate one query-string value. */
export function queryValue(key: string, value: QueryValue): string {
  const text = String(value);
  if (text.length > 4096 || CTRL.test(text)) {
    throw new Error(`Unsafe query parameter: ${key}`);
  }
  if ((key === "$top" || key === "$skip") && !NUMERIC.test(text)) {
    throw new Error(`Invalid query parameter format: ${key}`);
  }
  return text;
}

/** Interpolate a compiled template with validated path parameters. */
function interpolate(plan: PathPlan, params: Record<string, PathValue>): string {
  const { keys, prefixes, suffix } = plan;
  let out = prefixes[0] ?? "";
  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index] ?? "";
    const value = hasOwn(params, key) ? params[key] : undefined;
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    out += segment(key, value) + (prefixes[index + 1] ?? "");
  }
  return out + suffix;
}

/** Build the query string once, validating every name and value. */
function queryString(query: Record<string, QueryValue>): string {
  const names = Object.getOwnPropertyNames(query);
  let out = "";
  for (let index = 0; index < names.length; index += 1) {
    const key = names[index] ?? "";
    if (BAD_KEYS.has(key)) {
      throw new Error(`Unsafe query parameter name: ${key}`);
    }
    const value = query[key];
    if (value === undefined || value === null || value === "") {
      continue;
    }
    const text = queryValue(key, value);
    if (out.length > 0) {
      out += "&";
    }
    out += `${encode(key)}=${encode(text)}`;
  }
  return out;
}

/** The memo key: the exact template, path values and query values. */
function memoKey(
  template: string,
  plan: PathPlan,
  params: Record<string, PathValue>,
  query: Record<string, QueryValue>
): string {
  let key = template;
  const keys = plan.keys;
  for (let index = 0; index < keys.length; index += 1) {
    const name = keys[index] ?? "";
    key += SEP + (hasOwn(params, name) ? String(params[name]) : MISSING);
  }
  const names = Object.getOwnPropertyNames(query);
  for (let index = 0; index < names.length; index += 1) {
    const name = names[index] ?? "";
    const value = query[name];
    key += SEP_QUERY + name + SEP_VALUE + (value === undefined ? MISSING : String(value));
  }
  return key;
}

function isIpLiteral(hostname: string): boolean {
  const bare = hostname.replace(/^\[/, "").replace(/\]$/, "");
  if (bare.includes(":")) {
    return true;
  }
  const parts = bare.split(".");
  return parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

/** Both outcomes of base-URL validation, so the check runs once per client. */
export interface ResolvedBase {
  readonly base: URL | null;
  readonly error: Error | null;
  readonly origin: string;
  readonly prefix: string;
  readonly memo: Map<string, URL>;
}

/** Validate a base URL exactly once (protocol, credentials, query, SSRF host). */
export function resolveBase(raw: string): ResolvedBase {
  const empty = (error: Error): ResolvedBase => ({
    base: null,
    error,
    origin: "",
    prefix: "",
    memo: new Map<string, URL>(),
  });
  let base: URL;
  try {
    base = new URL(raw);
  } catch {
    return empty(new Error("Invalid base URL"));
  }
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    return empty(new Error(`Unsupported protocol: ${base.protocol}`));
  }
  if (base.username !== "" || base.password !== "") {
    return empty(new Error("Credentials are not allowed in the base URL"));
  }
  if (base.search !== "" || base.hash !== "") {
    return empty(new Error("Query strings and fragments are not allowed in the base URL"));
  }
  const host = base.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || isIpLiteral(host) || host.startsWith("0x")) {
    return empty(new Error("Blocked base URL host (SSRF)"));
  }
  return {
    base,
    error: null,
    origin: base.origin,
    prefix: base.pathname.replace(/\/+$/, ""),
    memo: new Map<string, URL>(),
  };
}

/**
 * Build a same-origin URL for a known endpoint path template.
 *
 * The returned URL is a memoized snapshot: every value in it has already been
 * validated, and callers treat it as read-only (copy it before mutating).
 */
export function buildUrl(
  resolved: ResolvedBase,
  template: string,
  params: Record<string, PathValue>,
  query: Record<string, QueryValue>
): URL {
  if (resolved.base === null) {
    throw resolved.error ?? new Error("Invalid base URL");
  }
  const plan = compileTemplate(template);
  const key = memoKey(template, plan, params, query);
  const hit = resolved.memo.get(key);
  if (hit !== undefined) {
    return hit;
  }
  const path = interpolate(plan, params);
  if (path.indexOf("..") >= 0 || path.indexOf("\\") >= 0 || CTRL.test(path)) {
    throw new Error("Unsafe path template");
  }
  const suffix = path.charCodeAt(0) === 47 ? path : `/${path}`;
  const search = queryString(query);
  const head = `${resolved.origin}${resolved.prefix}${suffix}`;
  const url = new URL(search.length > 0 ? `${head}?${search}` : head);
  if (url.origin !== resolved.origin || url.username !== "" || url.password !== "") {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (resolved.memo.size >= MAX_MEMO) {
    resolved.memo.clear();
  }
  resolved.memo.set(key, url);
  return url;
}

/** Validate a header value (no control characters, no CRLF injection). */
export function header(value: string): string {
  if (CTRL.test(value)) {
    throw new Error("Invalid control or CRLF sequence in header value");
  }
  return value;
}
