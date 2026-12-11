/*
 * Defensive input validation shared by the Proton SDK client and the MCP
 * server: SSRF-safe paths, traversal rejection, prototype-pollution guards,
 * header/CRLF validation, payload depth limits, secret redaction and a
 * single-flight (mutex) helper for concurrent auth refresh.
 */

/** Maximum nesting depth accepted inside a JSON request body. */
export const MAX_DEPTH = 16;
/** Maximum number of object keys / array items accepted in one payload. */
export const MAX_KEYS = 512;
/** Maximum length of a single string inside a payload or query value. */
export const MAX_STRING = 8192;
/** Maximum length of a request path. */
export const MAX_PATH = 2048;
/** Maximum length of a pagination token accepted by MCP schemas. */
export const MAX_TOKEN = 4096;

/** Keys that can rewrite a JavaScript object prototype. */
const FORBIDDEN_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const TRAVERSAL = /(?:^|[/\\])\.\.?(?:[/\\]|$)/;
const ABSOLUTE_URL = /^[A-Za-z][A-Za-z0-9+.-]*:/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const HEADER_VALUE = /^[\t\u0020-\u007e\u0080-\u00ff]*$/;
const TARGET_VALUE = /^[A-Za-z0-9_.]+$/;
const HTTP_METHOD = /^[A-Z]+$/;

/** Reject keys that could pollute a prototype chain. */
export function assertSafeKey(key: string): string {
  if (FORBIDDEN_KEYS.includes(key)) {
    throw new Error(`Prototype pollution key rejected: ${key}`);
  }
  return key;
}

/** Reject control characters and header-name injection. */
export function safeHeaderName(name: string): string {
  assertSafeKey(name);
  if (!HEADER_NAME.test(name)) throw new Error("Invalid header name");
  return name;
}

/** Reject CRLF, NUL and other control characters in a header value. */
export function safeHeaderValue(value: string): string {
  if (!HEADER_VALUE.test(value)) throw new Error("Invalid CRLF sequence in header value");
  return value;
}

/** Validate the X-Amz-Target action name taken from a path fragment. */
export function assertSafeTarget(target: string): string {
  if (!TARGET_VALUE.test(target)) throw new Error("Invalid X-Amz-Target value");
  return target;
}

/** Validate an HTTP method token. */
export function assertSafeMethod(method: string): string {
  const upper = method.toUpperCase();
  if (!HTTP_METHOD.test(upper)) throw new Error("Invalid HTTP method");
  return upper;
}

/**
 * Reject path traversal (`..`, `%2e%2e`, encoded slashes, backslashes) and
 * control characters, including double-encoded variants.
 */
export function assertSafePath(path: string): string {
  if (path.length > MAX_PATH) throw new Error("Path too long");
  let probe = path;
  for (let pass = 0; pass < 3; pass += 1) {
    if (CONTROL_CHARS.test(probe) || probe.includes("\\")) {
      throw new Error("Path traversal sequence rejected");
    }
    if (TRAVERSAL.test(probe)) throw new Error("Path traversal sequence rejected");
    let decoded: string;
    try {
      decoded = decodeURIComponent(probe);
    } catch {
      throw new Error("Malformed percent-encoding in path");
    }
    if (decoded === probe) break;
    probe = decoded;
  }
  return path;
}

/** Encode one path parameter, refusing traversal and separator characters. */
export function safePathSegment(value: string): string {
  if (
    value === "." ||
    value === ".." ||
    CONTROL_CHARS.test(value) ||
    value.includes("/") ||
    value.includes("\\")
  ) {
    throw new Error("Unsafe path parameter rejected");
  }
  return encodeURIComponent(value);
}

/**
 * Reject anything that could escape the configured origin before URL
 * resolution: absolute URLs with a scheme, protocol-relative paths, and
 * backslash-separated paths.
 */
export function assertPathShape(pathname: string): string {
  if (ABSOLUTE_URL.test(pathname)) throw new Error("Absolute URL in path rejected (SSRF blocked)");
  if (pathname.startsWith("//")) throw new Error("Protocol-relative path rejected");
  if (pathname.includes("\\")) throw new Error("Backslash path rejected");
  return pathname;
}

interface Budget {
  keys: number;
}

/**
 * Deep-copy a JSON payload while enforcing a depth limit, a key budget, a
 * string length limit and rejecting prototype-pollution keys. Throws on any
 * violation, so nothing dangerous ever reaches `JSON.stringify`.
 */
export function sanitizeJson(value: unknown, depth = 0, budget: Budget = { keys: 0 }): unknown {
  if (depth > MAX_DEPTH) throw new Error("Payload nesting too deep");
  if (value === null || typeof value === "boolean" || typeof value === "number") return value;
  if (typeof value === "string") {
    if (value.length > MAX_STRING) throw new Error("Payload string too long");
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_KEYS) throw new Error("Payload array too large");
    return value.map((item) => sanitizeJson(item, depth + 1, budget));
  }
  if (typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      assertSafeKey(key);
      budget.keys += 1;
      if (budget.keys > MAX_KEYS) throw new Error("Payload has too many keys");
      Object.defineProperty(out, key, {
        value: sanitizeJson(source[key], depth + 1, budget),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    return out;
  }
  throw new Error("Unsupported payload type");
}

/** Non-throwing variant used by Zod refinements: returns a problem or null. */
export function inspectPayload(value: unknown): string | null {
  try {
    sanitizeJson(value);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "Invalid payload";
  }
}

const SECRET_PATTERNS: readonly (readonly [RegExp, string])[] = [
  [/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{4,}/gi, "$1 [REDACTED]"],
  [/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g, "[REDACTED]"],
  [
    /((?:token|secret|password|passwd|authorization|api[-_]?key)["']?\s*[:=]\s*["']?)[^"'&\s,;}]+/gi,
    "$1[REDACTED]",
  ],
];

/** Mask credentials so they never appear in error messages or logs. */
export function redact(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) out = out.replace(pattern, replacement);
  return out;
}

/** Collapse concurrent calls of `task` into one in-flight promise (mutex). */
export function singleFlight<T>(task: () => Promise<T>): () => Promise<T> {
  let inFlight: Promise<T> | null = null;
  return (): Promise<T> => {
    if (inFlight !== null) return inFlight;
    const started: Promise<T> = task().then(
      (value: T) => {
        inFlight = null;
        return value;
      },
      (error: unknown) => {
        inFlight = null;
        throw error;
      }
    );
    inFlight = started;
    return started;
  };
}
