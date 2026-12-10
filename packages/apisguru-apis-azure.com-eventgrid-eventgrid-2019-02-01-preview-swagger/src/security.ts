/**
 * Hostile-input hardening primitives shared by the SDK client and the MCP server.
 *
 * Every helper fails closed: it throws (or returns a rejection) instead of
 * silently passing a suspicious value further down the request pipeline.
 */

/** Maximum length accepted for a single path segment. */
export const MAX_SEGMENT_LENGTH = 512;

/** Maximum accepted JSON nesting depth for parsed payloads. */
export const MAX_JSON_DEPTH = 24;

/** Maximum accepted serialized payload length for parsed payloads. */
export const MAX_PAYLOAD_LENGTH = 262_144;

/** Keys that would mutate the prototype chain when merged into an object. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Percent-encoded forms of traversal separators and dots. */
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;

/** Raw traversal separators and control characters. */
const RAW_TRAVERSAL = /\.\.|[\\/]|[\u0000-\u001f\u007f]/;

/** Characters that terminate or split an HTTP header. */
const HEADER_BREAK = /[\r\n\u0000]/;

/** Redaction marker used when a secret is scrubbed from a message. */
export const REDACTED = "[redacted]";

/** Error raised when a hostile input is rejected. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

function reject(message: string): never {
  throw new SecurityError(message);
}

/**
 * Validate and percent-encode one path template parameter.
 *
 * Rejects empty values, traversal sequences (raw or percent-encoded),
 * embedded separators, control characters, and oversized segments.
 */
export function safeSegment(value: string | undefined, label: string): string {
  const part = value ?? "";
  if (!part) {
    reject(`Missing required path parameter: ${label}`);
  }
  if (part.length > MAX_SEGMENT_LENGTH) {
    reject(`Oversized path parameter: ${label}`);
  }
  if (RAW_TRAVERSAL.test(part) || ENCODED_TRAVERSAL.test(part)) {
    reject(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(part);
}

/**
 * Validate and encode a multi-segment ARM scope.
 *
 * Leading/trailing slashes are trimmed, then every segment is validated
 * individually so a single hostile segment cannot escape the scope.
 */
export function safeScope(value: string | undefined): string {
  const scope = (value ?? "").replace(/^\/+|\/+$/g, "");
  if (!scope) {
    reject("Missing required path parameter: scope");
  }
  if (/\\|[\u0000-\u001f\u007f]/.test(scope) || ENCODED_TRAVERSAL.test(scope)) {
    reject("Unsafe path parameter: scope");
  }
  const segments = scope.split("/");
  if (segments.length > 32) {
    reject("Oversized path parameter: scope");
  }
  return segments
    .map((part) => {
      if (!part || part === "." || part === "..") {
        reject("Unsafe path parameter: scope");
      }
      if (part.length > MAX_SEGMENT_LENGTH) {
        reject("Oversized path parameter: scope");
      }
      return encodeURIComponent(part);
    })
    .join("/");
}

/** Validate a header value: no CRLF, no NUL, bounded length. */
export function safeHeaderValue(name: string, value: string): string {
  if (HEADER_BREAK.test(value)) {
    reject(`Invalid CRLF sequence in header value: ${name}`);
  }
  if (value.length > 8_192) {
    reject(`Oversized header value: ${name}`);
  }
  return value;
}

/** Validate a header name against the RFC 7230 token grammar. */
export function safeHeaderName(name: string): string {
  if (!/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name)) {
    reject(`Invalid header name: ${name}`);
  }
  return name;
}

/**
 * Validate an API root so an origin override cannot smuggle credentials,
 * a query string, or a fragment into every request.
 */
export function safeBaseUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    reject(`Invalid base URL: ${value}`);
  }
  if (url.username || url.password) {
    reject("Base URL must not embed credentials");
  }
  if (url.search || url.hash) {
    reject("Base URL must not embed a query string or fragment");
  }
  return url;
}

/** Recursively reject prototype-polluting keys in a parsed payload. */
export function assertNoPrototypePollution(value: unknown, path = "$", depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    reject(`Payload nesting exceeds ${MAX_JSON_DEPTH} levels at ${path}`);
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) => assertNoPrototypePollution(entry, `${path}[${index}]`, depth + 1));
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) {
      reject(`Prototype pollution attempt at ${path}.${key}`);
    }
    assertNoPrototypePollution(entry, `${path}.${key}`, depth + 1);
  }
}

/** Reject oversized payloads before parsing or serializing them. */
export function assertPayloadSize(text: string, label = "payload"): void {
  if (text.length > MAX_PAYLOAD_LENGTH) {
    reject(`Oversized ${label}: ${text.length} characters`);
  }
}

/**
 * Parse JSON defensively: bounded size, bounded depth, and no
 * prototype-polluting keys.
 */
export function safeJsonParse<T = unknown>(text: string, label = "payload"): T {
  assertPayloadSize(text, label);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text, (key, value: unknown) => {
      if (FORBIDDEN_KEYS.has(key)) {
        reject(`Prototype pollution attempt in ${label}: ${key}`);
      }
      return value;
    });
  } catch (error) {
    if (error instanceof SecurityError) {
      throw error;
    }
    reject(`Malformed JSON ${label}`);
  }
  assertNoPrototypePollution(parsed);
  return parsed as T;
}

/** Replace every known secret (and anything bearer-shaped) in a message. */
export function scrubSecrets(message: string, secrets: readonly (string | undefined)[] = []): string {
  let scrubbed = message;
  for (const secret of secrets) {
    if (secret && secret.length >= 4) {
      scrubbed = scrubbed.split(secret).join(REDACTED);
    }
  }
  return scrubbed
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, `Bearer ${REDACTED}`)
    .replace(/\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}/g, REDACTED);
}

/**
 * Serialize a request body while rejecting prototype-polluting keys and
 * payloads that would blow past the size ceiling.
 */
export function safeJsonStringify(value: unknown): string {
  assertNoPrototypePollution(value);
  const text = JSON.stringify(value);
  assertPayloadSize(text, "request body");
  return text;
}
