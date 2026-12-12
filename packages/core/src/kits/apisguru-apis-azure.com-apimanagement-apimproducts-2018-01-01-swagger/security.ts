/**
 * Hardening helpers shared by the SDK and the MCP server of the Azure API
 * Management "Products" package: secret redaction, path/query/header
 * validation and payload depth/size guards.
 */
import { ApiError, ValidationError, type QueryValue } from "./models";

const REDACTED = "[REDACTED]";
const HOSTILE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const UNSAFE_PATH_CHARS = /[/\\?#\s]/;
const TRAVERSAL_SEQUENCE = /(?:^|[./\\])(?:\.\.|%2e|%252e)/i;
const CRLF_SEQUENCE = /[\r\n\u0000-\u001f\u007f]/;
const HEADER_NAME_PATTERN = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const BEARER_PATTERN = /(bearer\s+)[^\s,;]+/gi;
const PEM_PATTERN = /-----BEGIN [A-Z ]+-----[\s\S]*?-----END [A-Z ]+-----/g;
const TOKEN_QUERY_PATTERN = /((?:sig|token|code|key|secret|password)=)[^&\s"']+/gi;
const JWT_PATTERN = /eyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}/g;
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const ENTITY_ID_PATTERN = /^(?:[\w]+|[\w][\w-]+[\w])$/;

/** Throws a {@link ValidationError} for rejected input. */
export function reject(message: string): never {
  throw new ValidationError(message);
}

/** Remove bearer tokens, PEM blocks, JWTs and secret query values from text. */
export function redactSecrets(text: string, secrets: readonly string[] = []): string {
  let output = text;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      output = output.split(secret).join(REDACTED);
    }
  }
  return output
    .replace(PEM_PATTERN, REDACTED)
    .replace(BEARER_PATTERN, `$1${REDACTED}`)
    .replace(TOKEN_QUERY_PATTERN, `$1${REDACTED}`)
    .replace(JWT_PATTERN, REDACTED);
}

/** Recursively redact secrets from parsed JSON values. */
export function redactValue(value: unknown, secrets: readonly string[]): unknown {
  if (typeof value === "string") {
    return redactSecrets(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, secrets));
  }
  if (value !== null && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      output[key] = redactValue(item, secrets);
    }
    return output;
  }
  return value;
}

/** Validate one untrusted string used in a path or query position. */
export function checkString(value: string, label: string, maxLength: number): string {
  if (typeof value !== "string") {
    return reject(`Invalid ${label}: expected a string of 1..${maxLength} characters`);
  }
  if (value.length === 0 || value.length > maxLength) {
    return reject(`Invalid ${label}: length must be 1..${maxLength}`);
  }
  if (CRLF_SEQUENCE.test(value)) {
    return reject(`Invalid ${label}: control characters are not allowed`);
  }
  if (UNSAFE_PATH_CHARS.test(value) || TRAVERSAL_SEQUENCE.test(value)) {
    return reject(
      `Invalid ${label}: path separators, traversal sequences and query delimiters are not allowed`
    );
  }
  return value;
}

/** Validate and URL-encode a plain path segment. */
export function segment(value: string, label: string, maxLength: number): string {
  return encodeURIComponent(checkString(value, label, maxLength));
}

/** Validate and encode the API Management service name. */
export function serviceSegment(raw: string): string {
  const value = checkString(raw, "serviceName", 50);
  if (!SERVICE_NAME_PATTERN.test(value)) {
    return reject("Invalid serviceName: must match the OpenAPI pattern");
  }
  return encodeURIComponent(value);
}

/** Validate and encode a product or group identifier. */
export function entityIdSegment(raw: string, label: string): string {
  const value = checkString(raw, label, 80);
  if (!ENTITY_ID_PATTERN.test(value)) {
    return reject(`Invalid ${label}: must match the OpenAPI pattern`);
  }
  return encodeURIComponent(value);
}

/** Validate and encode an API identifier. */
export function apiIdSegment(raw: string): string {
  const value = checkString(raw, "apiId", 256);
  if (/[*#&+:<>?]/.test(value)) {
    return reject("Invalid apiId: must match the OpenAPI pattern");
  }
  return encodeURIComponent(value);
}

/** Bounded integer guard for numeric query values. */
export function safeInteger(value: number, label: string, min: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isInteger(value)) {
    return reject(`Invalid ${label}: must be a finite integer`);
  }
  if (value < min || value > max) {
    return reject(`Invalid ${label}: must be between ${min} and ${max}`);
  }
  return value;
}

/** Serialize one query value, rejecting control characters and oversize text. */
export function queryValue(key: string, value: QueryValue, maxLength: number): string | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }
  if (typeof value === "number") {
    return String(safeInteger(value, key, 0, Number.MAX_SAFE_INTEGER));
  }
  if (typeof value !== "string") {
    return reject(`Invalid ${key}: unsupported query value type`);
  }
  if (value.length > maxLength) {
    return reject(`Invalid ${key}: value exceeds ${maxLength} characters`);
  }
  if (/[\r\n\u0000]/.test(value)) {
    return reject(`Invalid ${key}: control characters are not allowed`);
  }
  return value;
}

/** Validate a header name/value pair against injection. */
export function sanitizeHeader(name: string, value: string): [string, string] {
  if (!HEADER_NAME_PATTERN.test(name)) {
    return reject(`Invalid header name: ${redactSecrets(name).slice(0, 64)}`);
  }
  if (typeof value !== "string") {
    return reject(`Invalid header value for ${name}`);
  }
  if (CRLF_SEQUENCE.test(value)) {
    return reject(`Invalid CRLF sequence in header value for ${name}`);
  }
  return [name, value];
}

/** Reject prototype-polluting keys and over-deep payloads. */
export function checkDepth(value: unknown, depth: number, maxDepth: number): void {
  if (depth > maxDepth) {
    return reject(`Payload nesting exceeds the maximum depth of ${maxDepth}`);
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      checkDepth(item, depth + 1, maxDepth);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (HOSTILE_KEYS.has(key)) {
        return reject(`Prototype pollution attempt rejected: key "${key}" is not allowed`);
      }
      checkDepth((value as Record<string, unknown>)[key], depth + 1, maxDepth);
    }
  }
}

/** Serialize a JSON body after depth and byte-size validation. */
export function serializeBody(body: unknown, maxBytes: number, maxDepth: number): string {
  checkDepth(body, 1, maxDepth);
  const serialized = JSON.stringify(body);
  if (serialized === undefined) {
    return reject("Invalid body: value is not JSON serializable");
  }
  if (Buffer.byteLength(serialized, "utf8") > maxBytes) {
    return reject(`Payload exceeds the maximum size of ${maxBytes} bytes`);
  }
  return serialized;
}

/** Parse a response body, redacting secrets and flagging malformed JSON. */
export function parseBody(text: string, ok: boolean, secrets: readonly string[]): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return redactValue(JSON.parse(text), secrets);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, redactSecrets(text.slice(0, 256), secrets));
    }
    return redactSecrets(text, secrets);
  }
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
