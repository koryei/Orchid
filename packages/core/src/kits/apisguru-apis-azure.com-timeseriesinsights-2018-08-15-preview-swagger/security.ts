/**
 * Hostile-input hardening helpers shared by the SDK client and MCP server.
 *
 * Every helper is fail-closed: unsafe input throws instead of being silently
 * rewritten, so an attacker cannot smuggle a second origin, a traversal
 * segment, a CRLF header or a prototype-polluting key past the caller.
 */

/** Characters that make up a safe, single path segment. */
const SAFE_SEGMENT = /^[A-Za-z0-9._~()-]+$/;

/** Keys that can mutate an object prototype when merged or assigned. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum encoded length of one path segment. */
const MAX_SEGMENT_LENGTH = 512;

/** Maximum depth walked when sanitising a nested payload. */
const MAX_DEPTH = 16;

/** Maximum number of nodes walked when sanitising a nested payload. */
const MAX_NODES = 20_000;

/** True when the segment contains an encoded or literal traversal sequence. */
function looksTraversal(raw: string): boolean {
  const decoded = raw
    .replace(/%2e/gi, ".")
    .replace(/%2f/gi, "/")
    .replace(/%5c/gi, "\\")
    .replace(/%00/gi, "\u0000");
  return (
    raw.includes("..") ||
    decoded.includes("..") ||
    decoded.includes("/") ||
    decoded.includes("\\") ||
    decoded.includes("\u0000") ||
    raw.includes("\u0000")
  );
}

/**
 * Encode one URL path parameter, refusing traversal sequences, encoded
 * slashes, NUL bytes and anything outside a single opaque segment.
 */
export function sanitizePathParam(value: string | number | boolean): string {
  const raw = `${value}`;
  if (raw.length === 0) {
    throw new Error("Missing required path parameter");
  }
  if (raw.length > MAX_SEGMENT_LENGTH) {
    throw new Error("Path parameter too long");
  }
  if (looksTraversal(raw) || !SAFE_SEGMENT.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw.slice(0, 64)}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Reject header values containing CR, LF, NUL or any other control character
 * (the classic response-splitting / header-injection vector).
 */
export function sanitizeHeaderValue(value: string): string {
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0;
    const control = code === 0x7f || (code < 0x20 && code !== 0x09);
    if (control) {
      throw new Error("Invalid CRLF or control character in header value");
    }
  }
  return value;
}

/** True when the key is a prototype-pollution gadget. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Deep-copy a parsed JSON value into null-prototype containers, rejecting
 * `__proto__`, `constructor` and `prototype` keys, cycles, excessive depth and
 * oversized payloads. Throws instead of returning a partially sanitised value.
 */
export function sanitizeJsonValue(value: unknown): unknown {
  let nodes = 0;
  const seen = new Set<object>();
  const walk = (current: unknown, depth: number): unknown => {
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error("Payload too large");
    }
    if (depth > MAX_DEPTH) {
      throw new Error("Payload nested too deeply");
    }
    if (current === null || typeof current === "string" || typeof current === "number" || typeof current === "boolean") {
      return current;
    }
    if (typeof current !== "object") {
      throw new Error("Unsupported payload value");
    }
    if (seen.has(current)) {
      throw new Error("Cyclic payload rejected");
    }
    seen.add(current);
    if (Array.isArray(current)) {
      const out = current.map((entry) => walk(entry, depth + 1));
      seen.delete(current);
      return out;
    }
    const out: Record<string, unknown> = Object.create(null);
    for (const [key, entry] of Object.entries(current)) {
      if (isForbiddenKey(key)) {
        throw new Error(`Forbidden property name: ${key}`);
      }
      out[key] = walk(entry, depth + 1);
    }
    seen.delete(current);
    return out;
  };
  return walk(value, 0);
}

/**
 * Parse a JSON request body defensively: malformed JSON, pollution gadgets and
 * oversized/deep payloads are all rejected before anything is serialised.
 */
export function sanitizeJsonBody(body: unknown): string {
  const text = JSON.stringify(body);
  if (text === undefined) {
    throw new Error("Unserialisable request body");
  }
  const parsed: unknown = JSON.parse(text);
  return JSON.stringify(sanitizeJsonValue(parsed));
}

/** Redact bearer tokens, SAS keys and management keys from a message. */
export function redactSecrets(message: string): string {
  return message
    .replace(/(Bearer\s+)[^\s,;]+/gi, "$1[REDACTED]")
    .replace(/("(?:sharedAccessKey|managementKey|accessToken)"\s*:\s*")[^"]*"/gi, '$1[REDACTED]"')
    .replace(/((?:SharedAccessKey|AccountKey|sig)=)[^&\s;]+/gi, "$1[REDACTED]");
}
