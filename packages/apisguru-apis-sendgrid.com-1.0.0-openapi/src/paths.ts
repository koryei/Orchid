import type { ParamValue, QueryValue } from "./types";

/** Header values must never smuggle CR/LF sequences. */
export function sanitizeHeaderValue(value: string): string {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code === 13 || code === 10) {
      throw new Error("Invalid CRLF sequence in header value");
    }
  }
  return value;
}

const isUnreserved = (code: number): boolean =>
  (code >= 48 && code <= 57) ||
  (code >= 65 && code <= 90) ||
  (code >= 97 && code <= 122) ||
  code === 45 ||
  code === 46 ||
  code === 95 ||
  code === 126;

/** `encodeURIComponent`, but returning the input untouched when nothing needs encoding. */
export function encodeValue(value: string): string {
  for (let i = 0; i < value.length; i += 1) {
    if (!isUnreserved(value.charCodeAt(i))) {
      return encodeURIComponent(value);
    }
  }
  return value;
}

interface PathPlan {
  readonly literals: readonly string[];
  readonly keys: readonly string[];
}

const PATH_PLANS = new Map<string, PathPlan>();
const PLACEHOLDER = /\{([^}]+)\}/g;

function compilePath(template: string): PathPlan {
  const cached = PATH_PLANS.get(template);
  if (cached !== undefined) {
    return cached;
  }
  const literals: string[] = [];
  const keys: string[] = [];
  let cursor = 0;
  PLACEHOLDER.lastIndex = 0;
  let match = PLACEHOLDER.exec(template);
  while (match !== null) {
    literals.push(template.slice(cursor, match.index));
    keys.push(match[1] ?? "");
    cursor = match.index + match[0].length;
    match = PLACEHOLDER.exec(template);
  }
  literals.push(template.slice(cursor));
  const plan: PathPlan = { literals, keys };
  PATH_PLANS.set(template, plan);
  return plan;
}

/** Substitute `{name}` segments and percent-encode every provided value. */
export function fillPath(template: string, params: Record<string, ParamValue> = {}): string {
  const plan = compilePath(template);
  const keys = plan.keys;
  if (keys.length === 0) {
    return template;
  }
  const literals = plan.literals;
  let out = literals[0] ?? "";
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i] ?? "";
    const value = Object.hasOwn(params, key) ? params[key] : undefined;
    if (value === undefined || value === null) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    out += encodeValue(String(value)) + (literals[i + 1] ?? "");
  }
  return out;
}

/** Append query parameters to an href without constructing a `URL`. */
export function appendQuery(href: string, query: Record<string, QueryValue> | undefined): string {
  if (query === undefined) {
    return href;
  }
  let out = href;
  let separator = out.indexOf("?") >= 0 ? "&" : "?";
  for (const key in query) {
    if (!Object.hasOwn(query, key)) {
      continue;
    }
    const value = query[key];
    if (value === undefined || value === null || value === "") {
      continue;
    }
    out += `${separator}${encodeValue(key)}=${encodeValue(String(value))}`;
    separator = "&";
  }
  return out;
}
