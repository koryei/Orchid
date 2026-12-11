/**
 * Hardening primitives shared by the SDK client and the MCP server.
 *
 * Every helper here treats its input as hostile: paths, header names and values,
 * JSON payloads and Zod input all cross a trust boundary before they are used,
 * so each one is validated, bounded and rejected (or normalized) on violation.
 */

/** Case-insensitive header names that may never be supplied by a caller. */
const RESERVED_HEADERS = new Set([
  "connection",
  "content-length",
  "expect",
  "host",
  "keep-alive",
  "proto",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

/** Key names that would mutate an object prototype when assigned. */
const POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** RFC 7230 token: the only characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Latin-1 printable range plus horizontal tab: the only characters allowed in a value. */
const HEADER_VALUE_FORBIDDEN = /[^\t\x20-\x7e\x80-\xff]/;

/** A path segment made only of dots, plain or percent-encoded. */
const DOT_SEGMENT = /^(?:\.|%2e)+$/i;

/** One path segment: conservative allowlist, no separators, no controls. */
const SEGMENT_ALLOWED = /^[A-Za-z0-9._~%!$&'()*+,;=:@-]+$/;

/** Maximum number of characters accepted in one resolved path. */
export const MAX_PATH_LENGTH = 256;

/** Maximum number of JSON values accepted in one payload. */
export const MAX_JSON_VALUES = 10000;

/** Maximum nesting depth accepted in one JSON payload. */
export const MAX_JSON_DEPTH = 32;

/** Failed a security check. The message never echoes a secret. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/**
 * Rejects CRLF, NUL and any other control character in a header name or value,
 * so header injection through user supplied auth or custom headers stops here.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (
    !HEADER_NAME.test(name) ||
    POLLUTION_KEYS.has(name) ||
    RESERVED_HEADERS.has(name.toLowerCase())
  ) {
    throw new SecurityError(`Unsafe header name: ${name.slice(0, 64)}`);
  }
  if (HEADER_VALUE_FORBIDDEN.test(value)) {
    throw new SecurityError(`Unsafe header value for: ${name.slice(0, 64)}`);
  }
}

/**
 * Validates every own entry of a header record, returning a normalized copy.
 * Only own enumerable keys are read, so an inherited or polluted property can
 * never smuggle an extra header into the request.
 */
export function sanitizeHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
    out[name] = value;
  }
  return out;
}

/** Rejects base URLs that are not plain http(s) origins without credentials. */
export function assertSafeBaseUrl(baseUrl: string): URL {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new SecurityError("Base URL is not an absolute URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new SecurityError("Base URL must be http(s)");
  }
  if (url.username !== "" || url.password !== "") {
    throw new SecurityError("Credentials in the base URL are not allowed");
  }
  if (url.search !== "" || url.hash !== "") {
    throw new SecurityError("Query and fragment are not allowed in the base URL");
  }
  return url;
}

/**
 * Normalizes one path segment.
 *
 * Dot segments are dropped (canonicalization), encoded separators are rejected,
 * and everything else must stay inside a conservative allowlist so a path
 * parameter can never become a new path or a new origin.
 */
function sanitizeSegment(segment: string): string | null {
  if (DOT_SEGMENT.test(segment)) {
    return null;
  }
  if (/%(?:2f|5c|00)/i.test(segment)) {
    throw new SecurityError("Encoded separator or NUL rejected");
  }
  if (!SEGMENT_ALLOWED.test(segment)) {
    throw new SecurityError("Disallowed character in path segment");
  }
  return segment;
}

/**
 * Validates and normalizes an endpoint path.
 *
 * The result always starts with exactly one `/` and never contains `..`, `//`
 * or a scheme, so resolving it against a fixed origin cannot be redirected.
 */
export function sanitizePath(path: string): string {
  if (path.length === 0 || path.length > MAX_PATH_LENGTH) {
    throw new SecurityError("Path length out of bounds");
  }
  if (/[?#]/.test(path)) {
    throw new SecurityError("Query and fragment are not allowed in a path");
  }
  const segments: string[] = [];
  for (const raw of path.split("/")) {
    if (raw.length === 0) {
      continue;
    }
    const safe = sanitizeSegment(raw);
    if (safe !== null) {
      segments.push(safe);
    }
  }
  if (segments.length === 0) {
    throw new SecurityError("Path must contain at least one segment");
  }
  return `/${segments.join("/")}`;
}

/**
 * Resolves a relative path against a base URL, keeping the base origin, the
 * base path prefix and the host fixed. Used for every request the SDK issues.
 */
export function resolveUrl(baseUrl: string, path: string): string {
  const base = assertSafeBaseUrl(baseUrl);
  const url = new URL(`${base.pathname.replace(/\/+$/, "")}${sanitizePath(path)}`, base);
  if (url.origin !== base.origin) {
    throw new SecurityError("Foreign origin");
  }
  return url.toString();
}

/**
 * Deeply copies a JSON-like value, rejecting prototype pollution keys and
 * bounding both the total number of values and the nesting depth. Cyclic input
 * is rejected too, so a hostile payload cannot exhaust the stack.
 */
export function sanitizeJson<T>(value: T, maxDepth: number = MAX_JSON_DEPTH): T {
  let count = 0;
  const seen = new Set<unknown>();

  const walk = (node: unknown, depth: number): unknown => {
    count += 1;
    if (count > MAX_JSON_VALUES) {
      throw new SecurityError("Too many values");
    }
    if (depth > maxDepth) {
      throw new SecurityError("Nesting too deep");
    }
    if (node === null || typeof node !== "object") {
      return node;
    }
    if (seen.has(node)) {
      throw new SecurityError("Cyclic payload rejected");
    }
    seen.add(node);
    try {
      if (Array.isArray(node)) {
        return node.map((item) => walk(item, depth + 1));
      }
      const source = node as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const key of Object.keys(source)) {
        if (POLLUTION_KEYS.has(key)) {
          throw new SecurityError("Prototype pollution key rejected");
        }
        out[key] = walk(source[key], depth + 1);
      }
      return out;
    } finally {
      seen.delete(node);
    }
  };

  return walk(value, 0) as T;
}

/** Returns a deep copy of `record` with every prototype pollution key removed. */
export function stripPollutionKeys<T extends Record<string, unknown>>(record: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (POLLUTION_KEYS.has(key)) {
      continue;
    }
    out[key] =
      value !== null && typeof value === "object"
        ? Array.isArray(value)
          ? value.map((item) =>
              item !== null && typeof item === "object" && !Array.isArray(item)
                ? stripPollutionKeys(item as Record<string, unknown>)
                : item
            )
          : stripPollutionKeys(value as Record<string, unknown>)
        : value;
  }
  return out as T;
}

/** Replaces secrets inside free-form text so they can never reach a log or error. */
export function redact(text: string): string {
  return text
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [REDACTED]")
    .replace(
      /\b(api[-_]?key|authorization|token|secret|password|passwd|pwd|session[-_]?id)\b\s*[:=]\s*"?[^"\s,;&}]+/gi,
      "$1=[REDACTED]"
    )
    .replace(/[A-Za-z0-9+/_-]{32,}={0,2}/g, "[REDACTED]");
}

/** Builds a redacted, single-line summary of a response body for an error message. */
export function summarizeBody(body: unknown, maxLength = 200): string {
  let text = "";
  if (typeof body === "string") {
    text = body;
  } else if (body !== undefined) {
    try {
      text = JSON.stringify(body) ?? "";
    } catch {
      text = "";
    }
  }
  const clean = redact(text)
    .replace(/[\r\n\t]+/g, " ")
    .trim();
  return clean.length > maxLength ? `${clean.slice(0, maxLength)} [truncated]` : clean;
}
