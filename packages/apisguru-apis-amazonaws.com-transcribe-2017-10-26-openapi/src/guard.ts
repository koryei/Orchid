/**
 * Hostile-input guards shared by the SDK, the MCP server and the test suites:
 * origin pinning, path sanitising, header sanitising, bounded JSON and secret
 * redaction.
 */

/** Deepest JSON nesting accepted in one request payload. */
export const MAX_JSON_DEPTH = 24;
/** Largest number of values accepted in one request payload. */
export const MAX_JSON_NODES = 5000;
/** Longest single string accepted in one request payload. */
export const MAX_JSON_STRING = 65536;

/** Keys that rewrite an object prototype when merged blindly. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Control characters that terminate a header line or a URL. */
const CONTROL_CHARS = /[\u0000-\u0008\u000a-\u001f\u007f]/;

/** Percent-encoded traversal, separator or control sequences. */
const ENCODED_ESCAPES = /%(?:2e|2f|5c|00|0a|0d)/i;

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Query parameter names accepted by the SDK. */
const QUERY_KEY = /^[A-Za-z0-9_.-]+$/;

/** Parses `raw` as an HTTP(S) origin, refusing other schemes and userinfo. */
export function assertHttpUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`Refusing malformed base URL: ${raw.slice(0, 64)}`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`Refusing non-HTTP base URL scheme: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Refusing base URL with embedded credentials");
  }
  return url;
}

/**
 * Refuses a path that could escape the pinned origin or smuggle a header.
 *
 * Rejects backslashes, NUL/CR/LF, percent-encoded dots, slashes and control
 * sequences (which a proxy may decode after the SDK has validated the path) and
 * any `.`/`..` segment.
 */
export function assertSafePath(path: string): void {
  if (path.includes("\\") || CONTROL_CHARS.test(path)) {
    throw new Error("Refusing path with forbidden characters");
  }
  if (ENCODED_ESCAPES.test(path)) {
    throw new Error("Refusing path with encoded traversal characters");
  }
  const head = path.split(/[?#]/)[0] ?? "";
  for (const segment of head.split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error("Refusing path with traversal segments");
    }
  }
}

/** Validates one header name/value pair and returns the trimmed value. */
export function sanitizeHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name) || UNSAFE_KEYS.has(name)) {
    throw new Error(`Refusing invalid header name: ${name.slice(0, 32)}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Refusing header ${name} containing control characters`);
  }
  return value.trim();
}

/** Copies `input` into a fresh record, validating every header pair. */
export function sanitizeHeaders(
  input: Record<string, string> | undefined
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(input ?? {})) {
    const safe = sanitizeHeader(key, value);
    Object.defineProperty(out, key, {
      value: safe,
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return out;
}

/** Validates one query parameter name/value pair. */
export function assertQueryPair(key: string, value: string): void {
  if (UNSAFE_KEYS.has(key) || !QUERY_KEY.test(key)) {
    throw new Error(`Refusing invalid query parameter name: ${key.slice(0, 32)}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Refusing query parameter ${key} containing control characters`);
  }
}

interface Budget {
  nodes: number;
}

function unsafeJsonAt(value: unknown, depth: number, budget: Budget): string | null {
  budget.nodes -= 1;
  if (budget.nodes < 0) {
    return `payload holds more than ${MAX_JSON_NODES} values`;
  }
  if (depth > MAX_JSON_DEPTH) {
    return `payload nests deeper than ${MAX_JSON_DEPTH} levels`;
  }
  if (typeof value === "string") {
    return value.length > MAX_JSON_STRING
      ? `string longer than ${MAX_JSON_STRING} characters`
      : null;
  }
  if (value === null || typeof value !== "object") {
    return null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const problem = unsafeJsonAt(item, depth + 1, budget);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (UNSAFE_KEYS.has(key)) {
      return `forbidden key ${JSON.stringify(key.slice(0, 32))}`;
    }
    const problem = unsafeJsonAt(record[key], depth + 1, budget);
    if (problem !== null) {
      return problem;
    }
  }
  return null;
}

/**
 * Describes the first unsafe trait of `value` (prototype-polluting key,
 * excessive depth, excessive size or an oversized string), or `null`.
 */
export function unsafeJsonReason(value: unknown): string | null {
  return unsafeJsonAt(value, 0, { nodes: MAX_JSON_NODES });
}

/** Throws when `value` could pollute a prototype or exhaust a parser. */
export function assertSafeJson(value: unknown, label = "payload"): void {
  const reason = unsafeJsonReason(value);
  if (reason !== null) {
    throw new Error(`Refusing unsafe ${label}: ${reason}`);
  }
}

/** Replaces every occurrence of the given secrets in `text`. */
export function redactSecrets(text: string, secrets: ReadonlyArray<string>): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}
