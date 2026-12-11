/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every helper is pure, allocation-light and dependency-free so the SDK keeps
 * its zero-runtime-dependency contract and its sub-15 KB gzipped budget.
 */

/** Maximum accepted length of a single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 512;

/** Maximum accepted nesting depth of a JSON payload. */
export const MAX_JSON_DEPTH = 12;

/** Maximum accepted number of nodes in a JSON payload. */
export const MAX_JSON_NODES = 5000;

/** Keys that may never appear in a payload (`Object.prototype` members). */
const POLLUTING_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Percent-encoded traversal / separator sequences, decoded iteratively. */
const ENCODED_PATTERNS: readonly (readonly [RegExp, string])[] = [
  [/%2e/gi, "."],
  [/%2f/gi, "/"],
  [/%5c/gi, "\\"],
  [/%25/gi, "%"],
];

/** Encoded dot or separator tokens that must never appear in a path parameter. */
const ENCODED_SEPARATOR = /%2e|%2f|%5c/i;

/** Control characters (C0, DEL) that must never reach a path or header. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/**
 * Throw unless `value` is a safe path parameter.
 *
 * Rejects traversal (`..`, `%2e%2e`), encoded separators (`%2f`, `%5c`),
 * backslashes, drive letters, control characters (CRLF) and oversized input.
 * A literal forward slash is allowed because it is URI-encoded by the caller.
 */
export function assertSafePathParam(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Invalid path parameter "${name}": value must be a non-empty string`);
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Invalid path parameter "${name}": exceeds ${MAX_PATH_PARAM_LENGTH} characters`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid path parameter "${name}": control characters are not allowed`);
  }
  let decoded = value;
  for (let pass = 0; pass < 3; pass += 1) {
    const next = ENCODED_PATTERNS.reduce((acc, [pattern, replacement]) => acc.replace(pattern, replacement), decoded);
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (decoded.includes("..") || decoded.includes("\\") || ENCODED_SEPARATOR.test(value.replace(/%25/gi, ""))) {
    throw new Error(`Invalid path parameter "${name}": path traversal or separator injection blocked`);
  }
  if (/^[a-zA-Z]:/.test(decoded)) {
    throw new Error(`Invalid path parameter "${name}": drive-letter prefix blocked`);
  }
  return value;
}

/**
 * Throw unless `value` is a safe HTTP header value.
 *
 * Rejects CR/LF (response splitting), NUL and other control characters.
 */
export function assertSafeHeaderValue(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value for "${name}"`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in header value for "${name}"`);
  }
  if (value.length > 4096) {
    throw new Error(`Invalid header "${name}": value too long`);
  }
  return value;
}

/** Throw when `name` is a header name that could smuggle a second header. */
export function assertSafeHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+\-.^_`|~]+$/.test(name)) {
    throw new Error(`Invalid header name: ${JSON.stringify(name.slice(0, 32))}`);
  }
  return name;
}

/** True when any key of the value is a prototype-polluting key. */
function hasPollutingKey(value: unknown, seen: Set<object>): boolean {
  if (value === null || typeof value !== "object") {
    return false;
  }
  if (seen.has(value)) {
    return true;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    return value.some((item) => hasPollutingKey(item, seen));
  }
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (POLLUTING_KEYS.has(key)) {
      return true;
    }
    if (hasPollutingKey((value as Record<string, unknown>)[key], seen)) {
      return true;
    }
  }
  return false;
}

/**
 * Throw unless `value` is a bounded, pollution-free JSON-compatible value.
 *
 * Blocks `__proto__` / `constructor` / `prototype` keys, cyclic references,
 * excessive depth and node counts (ReDoS / denial-of-service hardening).
 */
export function assertSafeJson(value: unknown, label = "payload"): unknown {
  let nodes = 0;
  const seen = new Set<object>();

  const walk = (current: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      throw new Error(`Invalid ${label}: exceeds ${MAX_JSON_NODES} nodes`);
    }
    if (depth > MAX_JSON_DEPTH) {
      throw new Error(`Invalid ${label}: exceeds nesting depth ${MAX_JSON_DEPTH}`);
    }
    if (current === null || typeof current !== "object") {
      return;
    }
    if (seen.has(current)) {
      throw new Error(`Invalid ${label}: cyclic reference detected`);
    }
    seen.add(current);
    if (Array.isArray(current)) {
      for (const item of current) {
        walk(item, depth + 1);
      }
    } else {
      const record = current as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (POLLUTING_KEYS.has(key)) {
          throw new Error(`Invalid ${label}: prototype pollution key "${key}" rejected`);
        }
        walk(record[key], depth + 1);
      }
    }
    seen.delete(current);
  };

  walk(value, 0);
  if (hasPollutingKey(value, new Set<object>())) {
    throw new Error(`Invalid ${label}: prototype pollution key rejected`);
  }
  return value;
}

/** Credential-shaped material that must never be echoed back to a caller. */
const SECRET_PATTERNS: readonly RegExp[] = [
  /\bBearer\s+[^\s,;]+/gi,
  /\bBasic\s+[^\s,;]+/gi,
  /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}/g,
  /\b(?:sk|pk|api|key|token|secret)[-_][A-Za-z0-9]{12,}\b/gi,
  /(?:[?&](?:api[-_]?key|access[-_]?token|token|sig|signature|code|password|secret)=)[^&\s"']+/gi,
  /\b[A-Za-z0-9._~+/=-]{32,}\b/g,
  /\b[A-Za-z0-9_-]{32,}\b/g,
];

/** Replace every credential-shaped substring with a fixed placeholder. */
export function redactSecrets(message: string): string {
  return SECRET_PATTERNS.reduce((acc, pattern) => acc.replace(pattern, "[redacted]"), message);
}

/** Build a redacted, bounded error message from an arbitrary thrown value. */
export function safeErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : typeof error === "string" ? error : "Unknown error";
  const redacted = redactSecrets(raw);
  return redacted.length > 300 ? `${redacted.slice(0, 300)}[truncated]` : redacted;
}
