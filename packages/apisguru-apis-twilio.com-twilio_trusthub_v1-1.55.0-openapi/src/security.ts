/**
 * Shared input hardening for the Trusthub SDK, MCP server and OAuth provider.
 *
 * Every untrusted value that can reach a URL, a header, a form body or a Zod
 * schema is funnelled through one of these guards, so SSRF, path traversal,
 * header injection, prototype pollution and unbounded JSON payloads are
 * rejected at exactly one place.
 */

/**
 * Characters that must never appear in a URL, header or path: C0 controls,
 * DEL and the Unicode line/paragraph separators that some parsers treat as a
 * line break (a CRLF injection vector that `\r\n` filtering alone misses).
 */
export const UNSAFE_CHARS = /[\u0000-\u001f\u007f\u2028\u2029]/;

/** RFC 7230 token grammar for HTTP header names. */
export const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Object keys that could rewrite a prototype when copied into a plain object. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Replacement written instead of a secret value. */
export const REDACTED = "[REDACTED]";

/** Maximum nesting depth accepted for a free-form JSON payload. */
export const MAX_JSON_DEPTH = 24;
/** Maximum number of nodes accepted for a free-form JSON payload. */
export const MAX_JSON_NODES = 2048;
/** Maximum length accepted for a single JSON string. */
export const MAX_JSON_STRING = 100_000;
/** Maximum length accepted for a single JSON object key. */
export const MAX_JSON_KEY = 256;
/** Maximum length accepted for a single HTTP header value. */
export const MAX_HEADER_VALUE = 8_192;

/** Percent-encoded separators and dot segments that could re-open traversal. */
const ENCODED_TRAVERSAL = /%(?:2e|2f|5c|00)/i;

/** Validate an HTTP header name against the token grammar. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) throw new Error("Unsafe header name");
  return name;
}

/**
 * Validate an HTTP header value, rejecting CRLF, other control characters,
 * Unicode line separators and unbounded values.
 */
export function assertHeaderValue(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  if (value.length > MAX_HEADER_VALUE) throw new Error(`Header value too long for ${name}`);
  return value;
}

/** Reject keys that would pollute a prototype when copied into an object. */
export function assertSafeKey(key: string): string {
  if (FORBIDDEN_KEYS.has(key)) throw new Error(`Unsafe parameter name: ${key}`);
  return key;
}

/**
 * Percent-encode one path segment, refusing dot segments, separators and any
 * percent-encoded form of them (`%2e`, `%2f`, `%5c`, `%00`), so a value can
 * never be re-decoded into a traversal by the server or an intermediary.
 */
export function encodeSegment(value: string): string {
  if (
    value.length === 0 ||
    value === "." ||
    value === ".." ||
    /[/\\]/.test(value) ||
    UNSAFE_CHARS.test(value) ||
    ENCODED_TRAVERSAL.test(value)
  ) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(value);
}

/** Parse a base URL, refusing schemes, credentials, queries and fragments. */
export function assertBaseUrl(raw: string): URL {
  if (UNSAFE_CHARS.test(raw)) throw new Error("Unsafe characters in base URL");
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.search !== "" || url.hash !== "") {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return url;
}

/**
 * Every textual form a secret can take on the wire: the raw value, its
 * URL-encoded form (a token echoed back inside a query string) and its JSON
 * escaped form (a token echoed back inside a JSON error body).
 */
function secretVariants(secret: string): string[] {
  const variants = new Set<string>([secret]);
  const encoded = encodeURIComponent(secret);
  if (encoded !== secret) variants.add(encoded);
  const jsonEscaped = JSON.stringify(secret).slice(1, -1);
  if (jsonEscaped !== secret) variants.add(jsonEscaped);
  return [...variants];
}

/** Replace every known secret value inside a message or payload. */
export function redact(text: string, secrets: Iterable<string>): string {
  let output = text;
  for (const secret of secrets) {
    if (secret.length < 4) continue;
    for (const variant of secretVariants(secret)) {
      output = output.split(variant).join(REDACTED);
    }
  }
  return output;
}

/**
 * Validate a free-form JSON value iteratively (no recursion, so a hostile
 * deeply nested payload cannot overflow the stack) and return the first
 * problem found, or `undefined` when the value is safe.
 *
 * Cycles are detected with a seen set, so a self-referencing document is
 * reported immediately instead of being walked until the node budget runs out.
 */
export function inspectJson(value: unknown): string | undefined {
  const stack: Array<{ readonly value: unknown; readonly depth: number }> = [{ value, depth: 0 }];
  const seen = new WeakSet<object>();
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) break;
    nodes += 1;
    if (nodes > MAX_JSON_NODES) return "JSON payload has too many nodes";
    if (item.depth > MAX_JSON_DEPTH) return "JSON payload is nested too deeply";
    const current = item.value;
    if (current === null || typeof current === "boolean") continue;
    if (typeof current === "string") {
      if (current.length > MAX_JSON_STRING) return "JSON string value is too long";
      continue;
    }
    if (typeof current === "number") {
      if (!Number.isFinite(current)) return "JSON numbers must be finite";
      continue;
    }
    if (Array.isArray(current)) {
      if (seen.has(current)) return "JSON payload contains a cycle";
      seen.add(current);
      for (const child of current) stack.push({ value: child, depth: item.depth + 1 });
      continue;
    }
    if (typeof current === "object") {
      const prototype = Object.getPrototypeOf(current);
      if (prototype !== Object.prototype && prototype !== null) return "JSON payload must contain plain objects";
      if (seen.has(current)) return "JSON payload contains a cycle";
      seen.add(current);
      const record = current as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (FORBIDDEN_KEYS.has(key)) return `Unsafe JSON key: ${key}`;
        if (key.length > MAX_JSON_KEY) return "JSON object key is too long";
        if (UNSAFE_CHARS.test(key)) return "JSON object key contains control characters";
        stack.push({ value: record[key], depth: item.depth + 1 });
      }
      continue;
    }
    return "JSON payload contains a non JSON value";
  }
  return undefined;
}
