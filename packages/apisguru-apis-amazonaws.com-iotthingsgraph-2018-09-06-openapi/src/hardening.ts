/**
 * Input hardening shared by the SDK client, the MCP server and the OAuth layer.
 *
 * Every helper either returns a neutralised value or throws, so hostile input
 * (origin overrides, path traversal, prototype pollution, header injection,
 * deeply nested payloads, leaked credentials) is refused before it reaches the
 * network or a log line.
 */

/** Maximum nesting depth accepted for JSON payloads and MCP input. */
export const MAX_JSON_DEPTH = 32;

/** Keys that would pollute `Object.prototype` when assigned. */
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const ENCODED_PATH_TRICK = /%(?:2e|2f|5c|00)/i;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

function decodeStrict(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    throw new Error("Refusing malformed percent-encoding");
  }
}

/** Rejects a header name or value carrying CRLF or other control characters. */
export function assertHeaderSafe(name: string, value: string): void {
  if (!HEADER_NAME.test(name) || DANGEROUS_KEYS.has(name)) {
    throw new Error("Refusing unsafe header name");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Refusing header ${name} with control characters`);
  }
}

/** Validates every header of a user supplied record and returns a clean copy. */
export function sanitizeHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    assertHeaderSafe(name, value);
    Object.defineProperty(out, name, {
      value,
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return out;
}

/**
 * Validates a value that is about to be placed in the query string: control
 * characters, backslashes, encoded separators and `..` segments are refused,
 * while ordinary opaque pagination tokens (including base64 with `/`) pass.
 */
export function assertSafeQueryValue(name: string, value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Refusing control characters in query parameter ${name}`);
  }
  if (value.includes("\\")) {
    throw new Error(`Refusing backslashes in query parameter ${name}`);
  }
  if (ENCODED_PATH_TRICK.test(value)) {
    throw new Error(`Refusing encoded path separators in query parameter ${name}`);
  }
  const decoded = decodeStrict(value);
  if (decoded.split("/").includes("..")) {
    throw new Error(`Refusing path traversal in query parameter ${name}`);
  }
  if (DANGEROUS_KEYS.has(decoded)) {
    throw new Error(`Refusing unsafe key in query parameter ${name}`);
  }
  return value;
}

/**
 * Validates a single path segment: separators (literal or encoded), `..`,
 * backslashes, control characters and malformed escaping are all refused.
 */
export function assertSafePathParam(name: string, value: string): string {
  if (CONTROL_CHARS.test(value) || value.includes("\\")) {
    throw new Error(`Refusing unsafe characters in path parameter ${name}`);
  }
  if (ENCODED_PATH_TRICK.test(value) || value.includes("/")) {
    throw new Error(`Refusing path separators in path parameter ${name}`);
  }
  const decoded = decodeStrict(value);
  if (decoded === "." || decoded === ".." || decoded.includes("/") || decoded.includes("\\")) {
    throw new Error(`Refusing path traversal in path parameter ${name}`);
  }
  if (DANGEROUS_KEYS.has(decoded)) {
    throw new Error(`Refusing unsafe key in path parameter ${name}`);
  }
  return value;
}

/**
 * Refuses paths that could escape the configured origin once percent-decoded:
 * protocol-relative paths, absolute URLs, backslashes and control characters.
 */
export function assertSafeRelativePath(path: string): void {
  const foreign = "Refusing to send a request to a foreign origin";
  if (CONTROL_CHARS.test(path)) {
    throw new Error(foreign);
  }
  const decoded = decodeStrict(path);
  if (
    path.includes("\\") ||
    decoded.includes("\\") ||
    decoded.startsWith("//") ||
    SCHEME.test(decoded)
  ) {
    throw new Error(foreign);
  }
}

/**
 * Normalises a base URL, refusing non-HTTP schemes, embedded credentials and
 * control characters so a hostile configuration cannot redirect traffic.
 */
export function normalizeBaseUrl(raw: string): string {
  if (CONTROL_CHARS.test(raw)) {
    throw new Error("Refusing base URL with control characters");
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Refusing invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Refusing non-HTTP base URL");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Refusing base URL with embedded credentials");
  }
  const path = url.pathname.replace(/\/+$/, "");
  return `${url.origin}${path}`;
}

/**
 * Deep-copies a JSON value while refusing prototype-polluting keys and
 * excessive nesting. Arrays, primitives and `null` are preserved.
 */
export function sanitizeJsonValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Refusing deeply nested payload");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJsonValue(item, depth + 1));
  }
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error(`Refusing unsafe object key: ${key}`);
    }
    Object.defineProperty(out, key, {
      value: sanitizeJsonValue(source[key], depth + 1),
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return out;
}

/** Limits applied by {@link assertInputBudget}. */
export interface InputBudget {
  maxNodes?: number;
  maxDepth?: number;
  maxStringLength?: number;
}

/**
 * Bounds the work a schema will do on hostile input: node count, nesting depth
 * and total string length are all capped before Zod ever sees the value, which
 * keeps regexes and recursive shapes from being used as a denial-of-service.
 */
export function assertInputBudget(input: unknown, budget: InputBudget = {}): void {
  const maxNodes = budget.maxNodes ?? 5000;
  const maxDepth = budget.maxDepth ?? MAX_JSON_DEPTH;
  const maxStringLength = budget.maxStringLength ?? 4_000_000;
  let nodes = 0;
  let stringLength = 0;
  const walk = (value: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("Refusing oversized input");
    }
    if (depth > maxDepth) {
      throw new Error("Refusing deeply nested input");
    }
    if (typeof value === "string") {
      stringLength += value.length;
      if (stringLength > maxStringLength) {
        throw new Error("Refusing oversized string input");
      }
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        walk(item, depth + 1);
      }
      return;
    }
    if (value !== null && typeof value === "object") {
      const record = value as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        walk(record[key], depth + 1);
      }
    }
  };
  walk(input, 0);
}

/** Replaces every occurrence of a secret in `message` with a fixed marker. */
export function redactSecrets(message: string, secrets: readonly string[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret.length < 4) {
      continue;
    }
    out = out.split(secret).join("[REDACTED]");
  }
  return out;
}

/** Returns `error` with secret material stripped from its message. */
export function redactedError(error: unknown, secrets: readonly string[]): unknown {
  if (!(error instanceof Error)) {
    return error;
  }
  const message = redactSecrets(error.message, secrets);
  if (message === error.message) {
    return error;
  }
  const replacement = new Error(message);
  replacement.name = error.name;
  return replacement;
}
