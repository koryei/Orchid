/**
 * Hostile-input guards shared by the SDK client and the MCP server.
 *
 * Every helper here refuses an attack instead of repairing it: base URLs that
 * could redirect traffic (credentials, whitespace, non-HTTP schemes), paths
 * that could escape the configured origin, query keys that could reach an
 * object prototype, and JSON payloads that are too deep or too large to be
 * parsed safely.
 */
import { isForbiddenKey } from "./endpoints";
import type { QueryValue } from "./http";

/** Maximum nesting depth accepted from an untrusted JSON payload. */
export const MAX_JSON_DEPTH = 32;

/** Maximum number of values accepted from an untrusted JSON payload. */
export const MAX_JSON_NODES = 20_000;

/** Longest accepted path parameter or free-text query value. */
export const MAX_PARAM_LENGTH = 1024;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const WHITESPACE_OR_BACKSLASH = /[\s\\]/;
const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:/i;

/**
 * Parse and validate a base URL.
 *
 * Credentials (`https://user:pass@host`), embedded whitespace, backslashes and
 * non-HTTP schemes are rejected so a hostile configuration can never point the
 * client at a different origin than the one it claims.
 */
export function normalizeBaseUrl(baseUrl: string): URL {
  const trimmed = baseUrl.trim();
  if (!trimmed) {
    throw new Error("Base URL must not be empty");
  }
  if (WHITESPACE_OR_BACKSLASH.test(trimmed)) {
    throw new Error("Base URL must not contain whitespace or backslashes");
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username || parsed.password) {
    throw new Error("Base URL must not contain credentials (SSRF blocked)");
  }
  if (!parsed.hostname) {
    throw new Error("Base URL must not be empty");
  }
  return parsed;
}

/**
 * Reject a request path that is not a plain relative path.
 *
 * Absolute URLs (`https://evil.test`), scheme-relative paths (`//evil.test`)
 * and backslashes (normalised to slashes by several URL parsers) would all
 * override the configured origin.
 */
export function assertSafePath(path: string): void {
  if (!path) {
    throw new Error("Path must not be empty");
  }
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Path must not contain control characters");
  }
  if (path.includes("\\")) {
    throw new Error("Path must not contain backslashes");
  }
  if (ABSOLUTE_URL.test(path)) {
    throw new Error("Path must be relative to the base URL");
  }
  if (path.startsWith("//")) {
    throw new Error("Path must not override the origin (SSRF blocked)");
  }
}

/** Validate one query value, refusing prototype keys and header smuggling. */
export function assertSafeQueryEntry(key: string, value: QueryValue): string {
  if (isForbiddenKey(key)) {
    throw new Error(`Forbidden query parameter: ${key}`);
  }
  const text = String(value);
  if (CONTROL_CHARS.test(text)) {
    throw new Error(`Invalid control characters in query parameter: ${key}`);
  }
  if (text.length > MAX_PARAM_LENGTH) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  return text;
}

/**
 * Build a same-origin request URL for a known endpoint path.
 *
 * The origin of the final URL must equal the origin of the validated base URL;
 * anything else is an SSRF attempt and is refused.
 */
export function buildRequestUrl(
  baseUrl: string,
  path: string,
  apiVersion: string,
  query: Record<string, QueryValue>
): URL {
  const base = normalizeBaseUrl(baseUrl);
  assertSafePath(path);
  const root = `${base.origin}${base.pathname.replace(/\/+$/, "")}`;
  const url = new URL(`${root}${path.startsWith("/") ? path : `/${path}`}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (url.username || url.password) {
    throw new Error("URL must not contain credentials (SSRF blocked)");
  }
  url.searchParams.set("api-version", apiVersion);
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    url.searchParams.set(key, assertSafeQueryEntry(key, value));
  }
  return url;
}

/**
 * Check that an untrusted value is small enough and shallow enough to parse.
 *
 * Iterative (no recursion) and cycle-aware, so it can never overflow the stack
 * itself on the payload it is meant to defend against.
 */
export function isWithinJsonLimits(value: unknown): boolean {
  const seen = new WeakSet<object>();
  const stack: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      return false;
    }
    if (item.depth > MAX_JSON_DEPTH) {
      return false;
    }
    const current = item.value;
    if (typeof current !== "object" || current === null) {
      continue;
    }
    if (seen.has(current)) {
      return false;
    }
    seen.add(current);
    const children: unknown[] = Array.isArray(current)
      ? current
      : Object.values(current as Record<string, unknown>);
    for (const child of children) {
      stack.push({ value: child, depth: item.depth + 1 });
    }
  }
  return true;
}
