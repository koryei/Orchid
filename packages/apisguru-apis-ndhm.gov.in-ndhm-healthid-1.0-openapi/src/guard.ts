/**
 * Hostile-input guards shared by the SDK transport and the MCP tool schemas.
 *
 * Every helper either returns a neutralised value or throws; none of them ever
 * echoes the offending input back verbatim, so credentials can never leak into
 * an error message, a log line or an MCP tool result.
 */

/** Headers whose values must never be reflected in an error message. */
const SECRET_HEADERS: readonly string[] = ["x-token", "authorization", "health-id", "cookie", "proxy-authorization"];

const REDACTED = "[redacted]";

/** Maximum length accepted for a single header value. */
export const MAX_HEADER_LENGTH = 4_096;

/** Maximum decoded length accepted for a single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 256;

/** Maximum number of keys/items accepted in a tool input or JSON body. */
export const MAX_STRUCTURE_ITEMS = 512;

/** Maximum nesting depth accepted in a JSON body. */
export const MAX_STRUCTURE_DEPTH = 8;

/** Maximum serialised size of a JSON body, in bytes. */
export const MAX_BODY_BYTES = 262_144;

const UNSAFE_PATH_CHARS = /[/\\?#@%]/;
const DOT_SEGMENT = /^\.{1,2}$/i;
const ENCODED_SEPARATOR = /%2f|%5c|%25|%2e/i;

/** True when the request names a header that carries a credential. */
export function isSecretHeader(name: string): boolean {
  return SECRET_HEADERS.includes(name.toLowerCase());
}

/** Redact a header value unless the header is safe to display. */
export function redactHeader(name: string, value: string): string {
  return isSecretHeader(name) ? REDACTED : value;
}

/**
 * Validate a header value: no CR/LF or other control characters, bounded size.
 *
 * The error message names the header only, never its value.
 */
export function safeHeaderValue(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header "${name}"`);
  }
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code < 0x20 || code === 0x7f) {
      throw new Error(`Invalid control character in header "${name}"`);
    }
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error(`Header "${name}" exceeds ${MAX_HEADER_LENGTH} characters`);
  }
  return value;
}

/** Validate a query-string value (same rules as a header value). */
export function safeQueryValue(name: string, value: string): string {
  return safeHeaderValue(`query:${name}`, value);
}

/**
 * Validate one path parameter: bounded, no traversal, no encoded separators.
 *
 * Rejects `..`, `.`, encoded dots/slashes/backslashes and any raw separator so
 * a parameter can never escape its segment or climb to a sibling endpoint.
 */
export function safePathParam(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Path parameter "${name}" must not be empty`);
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    throw new Error(`Path parameter "${name}" has invalid percent-encoding`);
  }
  if (decoded.length > MAX_PATH_PARAM_LENGTH || value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter "${name}" exceeds ${MAX_PATH_PARAM_LENGTH} characters`);
  }
  if (
    DOT_SEGMENT.test(decoded.trim()) ||
    UNSAFE_PATH_CHARS.test(decoded) ||
    ENCODED_SEPARATOR.test(value) ||
    /[\u0000-\u001f\u007f]/.test(decoded)
  ) {
    throw new Error(`Path parameter "${name}" contains an unsafe segment`);
  }
  return encodeURIComponent(decoded);
}

/** Substitute `{name}` placeholders with validated, encoded path parameters. */
export function fillPath(path: string, params: Readonly<Record<string, string>>): string {
  return path.replace(/\{([^}]+)\}/g, (_match, rawName: string) => {
    const value = params[rawName];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${rawName}"`);
    }
    return safePathParam(rawName, value);
  });
}

const FORBIDDEN_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

/**
 * Walk a JSON-like value and reject prototype-polluting keys, oversized
 * payloads and pathologically deep nesting.
 *
 * The walk is iterative, so a deeply nested payload cannot blow the stack, and
 * each container is visited once, so shared references cannot cause a loop.
 */
export function assertSafeJson(value: unknown): unknown {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  const seen = new Set<unknown>();
  let items = 0;

  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const { node, depth } = entry;
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (seen.has(node)) {
      continue;
    }
    seen.add(node);
    if (depth >= MAX_STRUCTURE_DEPTH) {
      throw new Error(`JSON payload exceeds maximum depth ${MAX_STRUCTURE_DEPTH}`);
    }
    const keys = Array.isArray(node) ? node.map((_item, index) => String(index)) : Object.keys(node);
    items += keys.length;
    if (items > MAX_STRUCTURE_ITEMS) {
      throw new Error(`JSON payload exceeds ${MAX_STRUCTURE_ITEMS} items`);
    }
    for (const key of keys) {
      if (FORBIDDEN_KEYS.includes(key)) {
        throw new Error(`JSON payload contains a forbidden key: ${key}`);
      }
      stack.push({ node: (node as Record<string, unknown>)[key], depth: depth + 1 });
    }
  }
  return value;
}

/** Serialise a JSON body after validating it and its size. */
export function safeJsonBody(body: unknown): string {
  assertSafeJson(body);
  const text = JSON.stringify(body);
  if (text !== undefined && text.length > MAX_BODY_BYTES) {
    throw new Error(`JSON body exceeds ${MAX_BODY_BYTES} bytes`);
  }
  return text ?? "";
}

/**
 * Validate and sanitise a URL.
 *
 * Only `http:`/`https:` are accepted, credentials in the authority are
 * dropped, and the result must stay on `baseUrl`'s origin (SSRF guard).
 */
export function safeUrl(baseUrl: string, path: string): URL {
  const base = baseUrl.replace(/\/$/, "");
  let url: URL;
  try {
    url = new URL(base + (path.startsWith("/") ? path : `/${path}`));
  } catch {
    throw new Error("Invalid request URL");
  }
  if (!/^https?:$/.test(url.protocol)) {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== new URL(base).origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  url.username = "";
  url.password = "";
  return url;
}
