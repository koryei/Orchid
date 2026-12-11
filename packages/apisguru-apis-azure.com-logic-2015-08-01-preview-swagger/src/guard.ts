/**
 * Hostile-input hardening helpers shared by the SDK client and the MCP server.
 *
 * Every helper throws a plain `Error` whose message names the rejected input
 * class but never echoes the offending value, so credentials captured in a
 * hostile payload can never leak into logs or MCP error results.
 */

/** Maximum length accepted for a single path segment. */
export const MAX_SEGMENT_LENGTH = 512;

/** Maximum length accepted for a header value. */
export const MAX_HEADER_LENGTH = 4096;

/** Maximum nesting depth accepted for JSON payloads. */
export const MAX_JSON_DEPTH = 32;

/** Maximum number of JSON nodes accepted for a payload. */
export const MAX_JSON_NODES = 20_000;

const CONTROL_CHAR = /[\u0000-\u001f\u007f-\u009f]/;
const DOT_SEGMENT = /(?:^|[./\\])\.\.(?:[./\\]|$)|^\.$/;
const POLLUTING_KEY = /^(?:__proto__|constructor|prototype)$/;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%252e/i;
const ILLEGAL_HEADER_NAME_CHAR = /[\s:(),/;<=>?@[\\\]{}"']/;

/** Marker property set on hostile objects that attempted prototype pollution. */
export const POLLUTION_MARKER = "orchidPolluted";

/** Returns true when the value contains a raw CR/LF or another control character. */
export function hasControlChars(value: string): boolean {
  return CONTROL_CHAR.test(value);
}

/** Rejects CRLF and other control characters in a header value. */
export function assertSafeHeaderValue(value: string, label = "header"): string {
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error(`Rejected ${label}: value exceeds ${MAX_HEADER_LENGTH} characters`);
  }
  if (hasControlChars(value)) {
    throw new Error(`Rejected ${label}: contains a control character or CRLF sequence`);
  }
  return value;
}

/** Rejects CRLF and other control characters in a header name. */
export function assertSafeHeaderName(name: string): string {
  if (name.length === 0 || name.length > 256) {
    throw new Error("Rejected header name: invalid length");
  }
  if (ILLEGAL_HEADER_NAME_CHAR.test(name)) {
    throw new Error("Rejected header name: contains an illegal character");
  }
  return name;
}

/**
 * Validates a single path parameter value: no empty values, no dot segments,
 * no pre-encoded traversal sequences, no control characters.
 */
export function assertSafePathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_SEGMENT_LENGTH) {
    throw new Error(`Rejected path parameter ${label}: value exceeds ${MAX_SEGMENT_LENGTH} characters`);
  }
  if (hasControlChars(value)) {
    throw new Error(`Rejected path parameter ${label}: contains a control character`);
  }
  if (DOT_SEGMENT.test(value) || value.includes("..")) {
    throw new Error(`Rejected path parameter ${label}: contains a path traversal sequence`);
  }
  if (ENCODED_TRAVERSAL.test(value)) {
    throw new Error(`Rejected path parameter ${label}: contains an encoded path separator`);
  }
  return value;
}

/** Validates and percent-encodes a path parameter. */
export function encodeSegment(value: string, label: string): string {
  return encodeURIComponent(assertSafePathSegment(value, label));
}

/**
 * Rejects query values carrying CRLF, control characters or over-long payloads.
 */
export function assertSafeQueryValue(value: string, label: string): string {
  if (value.length > MAX_SEGMENT_LENGTH * 4) {
    throw new Error(`Rejected query parameter ${label}: value is too long`);
  }
  if (hasControlChars(value)) {
    throw new Error(`Rejected query parameter ${label}: contains a control character`);
  }
  return value;
}

/** Validates a caller-supplied base URL: http(s) only, no credentials, no fragment. */
export function assertSafeBaseUrl(baseUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Rejected base URL: not an absolute URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Rejected base URL: embedded credentials are not allowed");
  }
  if (parsed.hash.length > 0) {
    throw new Error("Rejected base URL: fragments are not allowed");
  }
  if (hasControlChars(baseUrl)) {
    throw new Error("Rejected base URL: contains a control character");
  }
  return parsed.origin;
}

/** Returns true when the key would pollute an object prototype. */
export function isPollutingKey(key: string): boolean {
  return POLLUTING_KEY.test(key);
}

/**
 * Builds a JSON-safe copy of a value: prototype-polluting keys are dropped and
 * cyclic / over-deep / over-wide structures are rejected.
 */
export function toSafeJson(value: unknown): unknown {
  let nodes = 0;
  const seen = new Set<object>();
  const walk = (current: unknown, depth: number): unknown => {
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      throw new Error("Rejected JSON payload: exceeds the maximum node count");
    }
    if (depth > MAX_JSON_DEPTH) {
      throw new Error("Rejected JSON payload: exceeds the maximum nesting depth");
    }
    if (current === null || typeof current !== "object") {
      return current;
    }
    if (seen.has(current)) {
      throw new Error("Rejected JSON payload: contains a cycle");
    }
    seen.add(current);
    if (Array.isArray(current)) {
      const out = current.map((entry) => walk(entry, depth + 1));
      seen.delete(current);
      return out;
    }
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(current as Record<string, unknown>)) {
      if (isPollutingKey(key)) {
        continue;
      }
      Object.defineProperty(out, key, {
        value: walk(entry, depth + 1),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    seen.delete(current);
    return out;
  };
  return walk(value, 0);
}

/** Checks that no object in a value carries a prototype-pollution marker. */
export function isPolluted(value: unknown): boolean {
  const queue: unknown[] = [value];
  const seen = new Set<object>();
  while (queue.length > 0) {
    const current = queue.pop();
    if (current === null || typeof current !== "object" || seen.has(current)) {
      continue;
    }
    seen.add(current);
    const record = current as Record<string, unknown>;
    if (record[POLLUTION_MARKER] !== undefined) {
      return true;
    }
    if (Object.prototype.hasOwnProperty.call(record, "__proto__")) {
      return true;
    }
    queue.push(...Object.values(record));
  }
  return false;
}

/**
 * Redacts bearer tokens, basic credentials, `api_key` style query parameters and
 * long opaque secrets from free-form text before it is logged or returned.
 */
export function redactSecrets(message: string): string {
  return message
    .replace(/\b(Bearer|Basic|Token)\s+[A-Za-z0-9._~+/=-]{4,}/gi, "$1 [redacted]")
    .replace(
      /\b(api[-_]?key|access[-_]?token|refresh[-_]?token|client[-_]?secret|sig|password)=([^&\s"']+)/gi,
      "$1=[redacted]"
    )
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}/g, "[redacted-jwt]")
    .replace(/([?&])(code|token|key|secret)=([^&\s"']+)/gi, "$1$2=[redacted]");
}
