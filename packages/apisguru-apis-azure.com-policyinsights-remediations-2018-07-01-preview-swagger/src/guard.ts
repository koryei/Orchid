/**
 * Hostile-input hardening helpers shared by the SDK client and the MCP server.
 *
 * Every helper either returns a neutralised value or throws a short, token-free
 * error. Nothing here ever echoes a credential back to the caller.
 */

/** Longest accepted single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 512;
/** Longest accepted single query value. */
export const MAX_QUERY_VALUE_LENGTH = 2048;
/** Deepest accepted JSON payload. */
export const MAX_JSON_DEPTH = 32;
/** Largest accepted JSON payload node count. */
export const MAX_JSON_NODES = 20_000;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00|%0d|%0a/i;
const TRAVERSAL_SEGMENT = /^(?:\.|\.\.)$/;
const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** True when the value contains a raw or percent-encoded path traversal/control sequence. */
export function isHostilePathValue(value: string): boolean {
  if (CONTROL_CHARS.test(value) || value.includes("\\")) {
    return true;
  }
  if (ENCODED_TRAVERSAL.test(value)) {
    return true;
  }
  return value.split("/").some((part) => TRAVERSAL_SEGMENT.test(part));
}

/**
 * Validate one path parameter.
 *
 * @param key   parameter name, used only in the error message.
 * @param value raw caller supplied value.
 * @returns the unchanged value when it is safe.
 */
export function assertSafePathParam(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  if (isHostilePathValue(value)) {
    throw new Error(`Path traversal segment rejected: ${key}`);
  }
  return value;
}

/** Validate one request path template result before URL construction. */
export function assertSafePath(path: string): string {
  if (CONTROL_CHARS.test(path) || path.includes("\\") || path.startsWith("//")) {
    throw new Error("Unsafe request path rejected");
  }
  return path;
}

/** Validate one query-string value. */
export function assertSafeQueryValue(key: string, value: string): string {
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error(`Query value too long: ${key}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Unsafe query value rejected: ${key}`);
  }
  return value;
}

/** Validate a header value (CRLF / NUL injection). */
export function assertSafeHeaderValue(name: string, value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid header value for ${name}`);
  }
  return value;
}

/** Validate a base URL: http(s) only, no embedded credentials, no control characters. */
export function assertSafeBaseUrl(raw: string): string {
  if (CONTROL_CHARS.test(raw) || raw.includes("\\")) {
    throw new Error("Unsafe base URL rejected");
  }
  const parsed = new URL(raw);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Credentials in base URL rejected");
  }
  return raw;
}

interface Budget {
  nodes: number;
}

/**
 * Walk a JSON-like value and reject prototype pollution payloads, excessive
 * depth and oversized node counts.
 */
export function assertPlainJson(value: unknown, depth = 0, budget: Budget = { nodes: 0 }): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_JSON_NODES) {
    throw new Error("Payload too large");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      assertPlainJson(entry, depth + 1, budget);
    }
    return value;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (POLLUTION_KEYS.has(key)) {
      throw new Error(`Prototype pollution key rejected: ${key}`);
    }
    assertPlainJson(record[key], depth + 1, budget);
  }
  return value;
}

/** Remove every known secret from a message before it leaves the process. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let output = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      output = output.split(secret).join("[redacted]");
    }
  }
  return output;
}
