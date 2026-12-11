/**
 * Hostile-input defence helpers shared by the SDK client and the MCP server.
 *
 * Every helper is pure, throws on hostile input and never echoes a secret
 * (auth token, password or client secret) back in an error message.
 */

/** Maximum length accepted for a single path parameter or query value. */
export const MAX_PARAM_LENGTH = 512;

/** Maximum accepted nesting depth for JSON payloads and Zod schemas. */
export const MAX_JSON_DEPTH = 24;

/** Maximum accepted JSON payload size in characters. */
export const MAX_JSON_LENGTH = 1_000_000;

/** Maximum number of object entries accepted in a JSON payload. */
export const MAX_JSON_ENTRIES = 5_000;

const DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);

const TRAVERSAL_SEGMENTS = new Set([".", ".."]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;

const TEMPLATE_SYNTAX = /[{}]/;

/**
 * Redact anything that looks like a secret from an untrusted message.
 * Applied to every error string the package produces.
 */
export function redactSecrets(value: string): string {
  return value
    .replace(/Bearer\s+[^\s,;]+/gi, "Bearer [redacted]")
    .replace(/\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\b/g, "[redacted]")
    .replace(
      /("?(?:accessToken|access_token|refresh_token|id_token|secret|adminPassword|serverAppSecret|password|token|clientSecret)"?\s*[:=]\s*)("?)[^"\s,;&}]+/gi,
      "$1$2[redacted]"
    );
}

/**
 * Validate a value used as a single URL path segment.
 *
 * Rejects traversal sequences (literal, percent-encoded, double-encoded or
 * slash-encoded), control characters, CRLF, template syntax and oversized
 * values before the value is ever encoded into a URL.
 */
export function assertSafePathSegment(value: string, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Control characters are not allowed in path parameter: ${label}`);
  }
  if (TEMPLATE_SYNTAX.test(value)) {
    throw new Error(`Template syntax is not allowed in path parameter: ${label}`);
  }
  let probe = value;
  for (let round = 0; round < 3; round += 1) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(probe);
    } catch {
      throw new Error(`Malformed percent-encoding in path parameter: ${label}`);
    }
    if (decoded === probe) {
      break;
    }
    probe = decoded;
  }
  for (const segment of probe.split(/[\\/]+/)) {
    if (TRAVERSAL_SEGMENTS.has(segment)) {
      throw new Error(`Path traversal is not allowed in path parameter: ${label}`);
    }
  }
  if (probe.includes("/") || probe.includes("\\") || probe.includes("%2f") || probe.includes("%5c")) {
    throw new Error(`Path separators are not allowed in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Validate a header name against the RFC 7230 token grammar. */
export function assertSafeHeaderName(name: string): string {
  if (!/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Validate a header value: no CR/LF, no other control characters and a
 * bounded length, so response splitting and header injection cannot occur.
 */
export function assertSafeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > 8_192) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Guard a JSON payload against prototype pollution keys and deep nesting. */
function assertNoPollutionKeys(value: unknown, depth: number): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nesting too deep");
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_JSON_ENTRIES) {
      throw new Error("JSON payload has too many entries");
    }
    for (const entry of value) {
      assertNoPollutionKeys(entry, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > MAX_JSON_ENTRIES) {
      throw new Error("JSON payload has too many entries");
    }
    for (const [key, entry] of entries) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error("Prototype pollution key rejected");
      }
      assertNoPollutionKeys(entry, depth + 1);
    }
  }
}

/**
 * Validate an outgoing JSON body.
 *
 * Rejects payloads that are too large or deeply nested (ReDoS / DoS guard)
 * and payloads carrying `__proto__`, `constructor` or `prototype` keys that
 * would mutate an object prototype. Returns the pollution-free value.
 */
export function sanitizeJsonPayload<T>(value: T): T {
  if (value === undefined || value === null || typeof value !== "object") {
    return value;
  }
  assertNoPollutionKeys(value, 0);
  const serialized = JSON.stringify(value);
  if (serialized === undefined) {
    return value;
  }
  if (serialized.length > MAX_JSON_LENGTH) {
    throw new Error("JSON payload too large");
  }
  return value;
}

/** Assert that a JSON text payload is bounded and safe to parse. */
export function assertSafeJsonText(text: string): void {
  if (text.length > MAX_JSON_LENGTH) {
    throw new Error("JSON payload too large");
  }
}

/** Return the nesting depth of a parsed JSON value. */
export function jsonDepth(value: unknown): number {
  if (Array.isArray(value)) {
    let max = 0;
    for (const entry of value) {
      max = Math.max(max, jsonDepth(entry));
    }
    return max + 1;
  }
  if (value !== null && typeof value === "object") {
    let max = 0;
    for (const entry of Object.values(value as Record<string, unknown>)) {
      max = Math.max(max, jsonDepth(entry));
    }
    return max + 1;
  }
  return 0;
}
