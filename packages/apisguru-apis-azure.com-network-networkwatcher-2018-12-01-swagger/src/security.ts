/**
 * Hostile-input hardening helpers shared by the SDK client and the MCP server.
 *
 * Every helper either neutralises the payload or throws an {@link Error} whose
 * message never echoes the offending value (so tokens cannot leak into logs).
 */

/** Maximum length accepted for a single path parameter value. */
export const MAX_SEGMENT_LENGTH = 256;

/** Maximum serialised JSON body size accepted by the client (1 MiB). */
export const MAX_BODY_BYTES = 1_048_576;

/** Maximum nesting depth accepted inside a JSON body. */
export const MAX_BODY_DEPTH = 32;

/** Maximum number of nodes accepted inside a JSON body. */
export const MAX_BODY_NODES = 20_000;

/** Maximum length accepted for a query parameter value. */
export const MAX_QUERY_VALUE_LENGTH = 2_048;

const FORBIDDEN_PATH_CHARS = /[\\\u0000-\u001f\u007f]/;

function decodeLayers(value: string): string {
  let current = value;
  for (let index = 0; index < 4; index += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      break;
    }
    if (next === current) {
      break;
    }
    current = next;
  }
  return current;
}

function containsTraversal(value: string): boolean {
  const decoded = decodeLayers(value);
  if (decoded.includes("..")) {
    return true;
  }
  return decoded.includes("/") && /^[a-z][a-z0-9+.-]*:/i.test(decoded);
}

/**
 * Validate and percent-encode one path parameter.
 *
 * Rejects empty values, oversized values, control characters, backslashes,
 * any `..` sequence (`../`, `%2e%2e`, `%252e%252e`) and absolute URLs
 * (`https://host`, `/host`) that could override the request origin.
 */
export function safeSegment(value: string, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_SEGMENT_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (FORBIDDEN_PATH_CHARS.test(value)) {
    throw new Error(`Illegal character in path parameter: ${label}`);
  }
  if (containsTraversal(value) || value.startsWith("/")) {
    throw new Error(`Path traversal rejected in path parameter: ${label}`);
  }
  const encoded = encodeURIComponent(value);
  if (encoded.includes("..") || encoded.includes("%2f")) {
    throw new Error(`Path traversal rejected in path parameter: ${label}`);
  }
  return encoded;
}

/** Validate a query parameter value (no CRLF, no control characters, bounded). */
export function safeQueryValue(value: string, label: string): string {
  if (/[\r\n\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Illegal character in query parameter: ${label}`);
  }
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error(`Query parameter too long: ${label}`);
  }
  return value;
}

/** Validate a header value: no CRLF and no control characters (header injection). */
export function safeHeaderValue(value: string, label: string): string {
  if (/[\r\n\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value: ${label}`);
  }
  return value;
}

/**
 * Normalise a base URL: only `http:`/`https:`, no credentials, no query or
 * fragment. Anything else is refused before a request can be built.
 */
export function safeBaseUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return url;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Deep-copy a JSON payload into null-prototype objects, refusing
 * `__proto__` / `constructor` / `prototype` keys (prototype pollution).
 */
export function sanitizeJson(value: unknown, depth = 0, counter = { nodes: 0 }): unknown {
  counter.nodes += 1;
  if (counter.nodes > MAX_BODY_NODES) {
    throw new Error("JSON payload rejected: too many nodes");
  }
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("JSON payload rejected: nesting too deep");
  }
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("JSON payload rejected: non-finite number");
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1, counter));
  }
  if (!isPlainObject(value)) {
    throw new Error("JSON payload rejected: unsupported value type");
  }
  const copy: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of Object.keys(value)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") {
      throw new Error(`JSON payload rejected: forbidden key ${key}`);
    }
    copy[key] = sanitizeJson(value[key], depth + 1, counter);
  }
  return copy;
}

/** Serialise a payload after sanitising it and enforcing a size ceiling. */
export function safeJsonBody(body: unknown): string {
  const text = JSON.stringify(sanitizeJson(body));
  if (text.length > MAX_BODY_BYTES) {
    throw new Error("JSON payload rejected: too large");
  }
  return text;
}

/**
 * Redact anything that looks like an `Authorization` header value, a bearer
 * token or a `token`-style assignment from a message before it is logged.
 */
export function redactSecrets(message: string): string {
  return message
    .replace(/(authorization\s*[:=]\s*)[^\r\n,;]+/gi, "$1[redacted]")
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]")
    .replace(/((?:access|refresh|id)?[_-]?token\s*[:=]\s*)[^\s,;]+/gi, "$1[redacted]");
}

/**
 * Serialise untrusted text for an MCP result, escaping HTML-significant
 * characters and stripping control characters.
 */
export function safeText(text: string): string {
  return redactSecrets(text)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e");
}
