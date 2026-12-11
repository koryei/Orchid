/**
 * Hostile-input guards shared by the SDK client and the MCP server.
 *
 * Every helper here refuses or neutralises an attack instead of trusting the
 * caller: path parameters cannot escape their segment, headers cannot inject a
 * new line, JSON payloads cannot reach `Object.prototype`, and deeply nested
 * documents are rejected before they can exhaust the stack.
 */

/** Maximum nesting depth accepted in a JSON document (prototype/DoS guard). */
export const MAX_JSON_DEPTH = 64;

/** Maximum length accepted in one JSON string value. */
export const MAX_JSON_STRING = 1_000_000;

/** Maximum number of decoded characters accepted in a single path parameter. */
const MAX_PATH_PARAM_LENGTH = 512;

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Validate a header value so it cannot inject a new header line.
 *
 * @param value Raw header value.
 * @returns The value unchanged when it is safe.
 * @throws Error when the value contains CR, LF, NUL or another control byte.
 */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/**
 * Validate and encode one path parameter.
 *
 * Rejects traversal (`..`), separators (`/`, `\`), relative reference prefixes
 * and control bytes, then percent-encodes the value. Because `%` is encoded
 * too, an already encoded payload such as `%2e%2e%2f` is double encoded and
 * can never be decoded back into a traversal by the server.
 *
 * @param value Path parameter supplied by the caller.
 * @returns The percent-encoded, single-segment value.
 */
export function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter too long");
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error("Control character in path parameter");
  }
  if (raw.startsWith(".") || raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

/**
 * Reject query values that carry control bytes.
 *
 * @param value Query parameter value.
 * @returns The value unchanged when it is safe.
 */
export function sanitizeQueryValue(value: string): string {
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new Error("Control character in query value");
  }
  return value;
}

/**
 * Reject JSON documents that nest deeper than {@link MAX_JSON_DEPTH} levels or
 * that carry oversized strings.
 *
 * The walk is iterative, so a hostile document cannot exhaust the call stack.
 *
 * @param value Candidate payload.
 * @param maxDepth Maximum accepted depth.
 * @throws Error when the document is too deep or too large.
 */
export function assertJsonDepth(value: unknown, maxDepth: number = MAX_JSON_DEPTH): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    const { node, depth } = entry;
    if (typeof node === "string") {
      if (node.length > MAX_JSON_STRING) {
        throw new Error("JSON string value too large");
      }
      continue;
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (depth >= maxDepth) {
      throw new Error("JSON payload nesting too deep");
    }
    const children = Array.isArray(node) ? node : Object.values(node as Record<string, unknown>);
    for (const child of children) {
      stack.push({ node: child, depth: depth + 1 });
    }
  }
}

/**
 * Deep copy that keeps every key as inert data.
 *
 * Each copied object has a null prototype, so a `__proto__` or `constructor`
 * key becomes an ordinary own property instead of a link to a prototype. A
 * later merge, `Object.assign` or naive `for..in` copy therefore cannot reach
 * `Object.prototype`.
 */
function copyAsInertData(value: unknown, depth: number): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => copyAsInertData(entry, depth + 1));
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of Object.keys(source)) {
    out[key] = copyAsInertData(source[key], depth + 1);
  }
  return out;
}

/**
 * Neutralise a JSON payload before it is serialised into a request.
 *
 * Refuses documents that are too deep or too large and returns a deep copy in
 * which every object has a null prototype, so prototype-polluting keys travel
 * as plain data and can never mutate `Object.prototype`.
 *
 * @param value Payload supplied by the caller.
 * @returns A sanitised deep copy with null-prototype objects.
 * @throws Error when the payload is too deep or too large.
 */
export function sanitizeJsonPayload(value: unknown): unknown {
  assertJsonDepth(value);
  return copyAsInertData(value, 0);
}

/**
 * Drop entries whose key could pollute a prototype from a key/value map.
 *
 * Used for query strings and header maps, where the key itself is a sink.
 *
 * @param source Untrusted record.
 * @returns A null-prototype copy without dangerous keys.
 */
export function sanitizeRecord(source: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, value] of Object.entries(source)) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    out[key] = value;
  }
  return out;
}

/**
 * Remove secrets from a message before it is surfaced to a caller or a log.
 *
 * @param message Arbitrary error text.
 * @param secrets Known secret values (tokens, passwords).
 * @returns The message with every secret replaced by `[redacted]`.
 */
export function redactSecrets(message: string, secrets: readonly (string | null | undefined)[]): string {
  let out = message.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]");
  for (const secret of secrets) {
    if (secret && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}

/** Names of the placeholders of a path template. */
export function templateNames(template: string): readonly string[] {
  return Array.from(template.matchAll(/\{([^}]+)\}/g), (match) => String(match[1]));
}

/** True when the template is a plain absolute path without an origin or traversal. */
export function isSafePathTemplate(template: string): boolean {
  if (!template.startsWith("/") || template.startsWith("//")) {
    return false;
  }
  if (template.includes("\\") || template.includes("://") || template.includes("\u0000")) {
    return false;
  }
  return !template.split("/").includes("..");
}
