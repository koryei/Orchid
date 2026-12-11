/**
 * Hardening helpers shared by the SDK client and the MCP server.
 *
 * Every helper either refuses hostile input (by throwing) or returns a
 * neutralised copy of it. Nothing here performs I/O, so the helpers stay
 * tree-shakeable and cheap inside the minified bundle.
 */

/** Object keys that must never be copied out of untrusted input. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

/** A scalar accepted on the query string. */
export type QueryScalar = string | number | boolean | null | undefined;

/** A scalar accepted in a URL path. */
export type PathScalar = string | number | boolean;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CRLF = /[\r\n]/;
const UNSAFE_PATH_CHARS = /[/\\\u0000-\u001f\u007f]/;
const ENCODED_SEPARATOR = /%2e|%2f|%5c/i;
const LOOPBACK_V4 = /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/;

const MAX_KEY_LENGTH = 256;
const MAX_VALUE_LENGTH = 8_192;
const MAX_BODY_DEPTH = 16;
const REDACT_FLOOR = 4;

const BLOCKED_HOSTNAMES: ReadonlySet<string> = new Set([
  "localhost",
  "0.0.0.0",
  "169.254.169.254",
  "metadata.google.internal",
  "[::1]",
  "::1",
]);

/** Validate a custom header name (no CRLF, no separators). */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate a header value, refusing CRLF and every other control character. */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Encode one path parameter, refusing traversal and separator smuggling. */
export function encodePathValue(name: string, value: PathScalar): string {
  const text = String(value);
  if (text === "." || text === ".." || UNSAFE_PATH_CHARS.test(text) || ENCODED_SEPARATOR.test(text)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(text);
}

/** True when a host points at loopback, link-local metadata or a private zone. */
export function isBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    BLOCKED_HOSTNAMES.has(host) ||
    LOOPBACK_V4.test(host) ||
    host.endsWith(".localhost") ||
    host.endsWith(".internal") ||
    host.endsWith(".local")
  );
}

/** Drop empty values and refuse polluted or oversized query parameters. */
export function sanitizeQueryEntries(query: Record<string, QueryScalar>): [string, string][] {
  const entries: [string, string][] = [];
  for (const [key, value] of Object.entries(query)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error("Forbidden query parameter");
    }
    if (key.length === 0 || key.length > MAX_KEY_LENGTH || CONTROL_CHARS.test(key)) {
      throw new Error("Invalid query parameter name");
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    const text = String(value);
    if (text.length > MAX_VALUE_LENGTH || CONTROL_CHARS.test(text)) {
      throw new Error("Invalid query parameter value");
    }
    entries.push([key, text]);
  }
  return entries;
}

/** Deep-copy a JSON body while refusing prototype keys and absurd nesting. */
export function sanitizeBody(value: unknown, depth = 0): unknown {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Request body nesting too deep");
  }
  if (Array.isArray(value)) {
    const items = value as unknown[];
    return items.map((item) => sanitizeBody(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const entries: [string, unknown][] = [];
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Forbidden key in request body: ${key}`);
      }
      entries.push([key, sanitizeBody(item, depth + 1)]);
    }
    return Object.fromEntries(entries);
  }
  return value;
}

/** Replace every known secret inside a message so it can never reach a log. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= REDACT_FLOOR && out.includes(secret)) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}
