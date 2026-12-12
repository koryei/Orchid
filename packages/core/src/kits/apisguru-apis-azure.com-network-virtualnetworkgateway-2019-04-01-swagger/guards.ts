/**
 * Hostile-input guards of the Azure Network Management SDK.
 *
 * Every helper treats its argument as untrusted: a path parameter may not
 * climb out of its segment, a header may not smuggle a second line, a JSON
 * payload may not rewrite a prototype or nest without bound, and credentials
 * are scrubbed from anything that can reach an error message.
 */

/** Longest accepted path parameter value. */
export const MAX_PATH_PARAM_LENGTH = 256;
/** Largest request body (in bytes) the client serializes. */
export const MAX_REQUEST_BODY_BYTES = 1_048_576;
/** Largest response body (in bytes) the client buffers. */
export const MAX_RESPONSE_BODY_BYTES = 8_388_608;
/** Deepest nesting accepted in a request payload. */
export const MAX_PAYLOAD_DEPTH = 32;

const FORBIDDEN_PAYLOAD_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const SECRET_KEY_PATTERN = /token|secret|password|credential|authoriz|shared_?key|api[-_]?key|sas/i;
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/;
const REDACTED = "[REDACTED]";

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Rejects CRLF or NUL in a header value, which would split the request. */
export function sanitizeHeaderValue(name: string, value: string): string {
  if (CONTROL_CHAR_PATTERN.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value: ${name}`);
  }
  return value;
}

/** Rejects malformed header names. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  return name;
}

/** Encodes one path parameter after rejecting traversal, separators and CRLF. */
export function sanitizePathParam(name: string, value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHAR_PATTERN.test(raw) || /[/\\?#@:]/.test(raw) || raw.includes("..") || /%(?:2e|2f|5c|40)/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(raw);
}

/** Rejects control characters and oversized query values. */
export function sanitizeQueryValue(name: string, value: string | number | boolean | null | undefined): string {
  const raw = String(value);
  if (CONTROL_CHAR_PATTERN.test(raw)) {
    throw new Error(`Invalid control character in query parameter: ${name}`);
  }
  if (raw.length > 2_048) {
    throw new Error(`Query parameter too long: ${name}`);
  }
  return raw;
}

/** True only for plain JSON objects (or null-prototype objects). */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Rebuild a JSON-compatible payload with a null prototype, rejecting
 * `__proto__` / `constructor` / `prototype` keys and pathological nesting.
 */
export function sanitizePayload(value: unknown, depth = 0): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizePayload(entry, depth + 1));
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = Object.create(null);
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_PAYLOAD_KEYS.has(key)) {
        throw new Error(`Forbidden payload key: ${key}`);
      }
      out[key] = sanitizePayload(value[key], depth + 1);
    }
    return out;
  }
  if (typeof value === "function" || typeof value === "symbol" || typeof value === "bigint") {
    throw new Error(`Unsupported payload value type: ${typeof value}`);
  }
  return value;
}

/** Replace credential-bearing fields with `[REDACTED]`. */
export function redactSecrets(value: unknown, seen: WeakSet<object> = new WeakSet<object>()): unknown {
  if (Array.isArray(value)) {
    return value.map((entry) => redactSecrets(entry, seen));
  }
  if (isPlainObject(value)) {
    if (seen.has(value)) {
      return REDACTED;
    }
    seen.add(value);
    const out: Record<string, unknown> = Object.create(null);
    for (const key of Object.keys(value)) {
      const entry = value[key];
      out[key] =
        SECRET_KEY_PATTERN.test(key) && entry !== undefined && entry !== null ? REDACTED : redactSecrets(entry, seen);
    }
    return out;
  }
  return value;
}

/** Strip bearer tokens from free-form text before it reaches a log or error. */
export function redactText(text: string): string {
  return text.replace(/Bearer\s+[^\s"']+/gi, `Bearer ${REDACTED}`);
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Decodes a response body, rejecting malformed JSON on a successful status. */
export function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, undefined);
    }
    return text;
  }
}
