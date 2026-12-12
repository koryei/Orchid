/**
 * Request hardening and error plumbing for the GoDaddy Certificates SDK.
 *
 * Everything here operates on untrusted input: path parameters, query strings,
 * header names and values, and JSON payloads. Each helper either returns a safe
 * value or throws, so the client never has to re-check the result.
 */
import type { QueryValue } from "./types";

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** OpenAPI server root of the GoDaddy Certificates API. */
export const DEFAULT_BASE_URL = "https://api.ote-godaddy.com";
/** Status codes worth retrying: rate limits and transient gateway failures. */
export const RETRYABLE = [429, 502, 503, 504];
/** Largest response body accepted, in bytes. */
export const MAX_BODY_BYTES = 1_048_576;
const MAX_DEPTH = 12;
export const MAX_PATH_PARAM_LENGTH = 512;
const MAX_QUERY_VALUE_LENGTH = 8_192;
const DANGEROUS_KEYS = ["__proto__", "constructor", "prototype"];
export const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const UNSAFE_SEGMENT = /(\.\.|%2e|%2f|%5c|\\|[\0\r\n])/i;
export const CONTROL_CHARS = /[\0\r\n]/;
const REDACTED = "[REDACTED]";

/** True for non-null objects, the only shape treated as a JSON object. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function unsafe(key: string): boolean {
  return DANGEROUS_KEYS.includes(key);
}

/** Validate a header name and reject CRLF/NUL so values cannot inject headers. */
export function sanitizeHeader(name: string, value: string): [string, string] {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("CRLF in header value");
  }
  return [name, value];
}

/** Remove credentials from any text that may be surfaced to a caller or log. */
export function redact(text: string, secret?: string): string {
  let out = text
    .replace(/sso-key\s+\S+/gi, `sso-key ${REDACTED}`)
    .replace(/\b(bearer|basic)\s+\S+/gi, `$1 ${REDACTED}`);
  if (secret !== undefined && secret.length >= 4) {
    out = out.split(secret).join(REDACTED);
  }
  return out;
}

/**
 * Walk an untrusted tree: drop prototype-polluting keys, bound the depth, and
 * (when `secret` is given) redact every string before it is stored or logged.
 */
export function clean(value: unknown, secret?: string, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    if (secret === undefined) {
      throw new Error("Body nesting too deep");
    }
    return REDACTED;
  }
  if (typeof value === "string") {
    return secret === undefined ? value : redact(value, secret);
  }
  if (Array.isArray(value)) {
    return value.map((item) => clean(item, secret, depth + 1));
  }
  if (isRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (!unsafe(key)) {
        out[key] = clean(item, secret, depth + 1);
      }
    }
    return out;
  }
  return value;
}

/** Serialize a request body after sanitizing it and enforcing the size ceiling. */
export function serializeBody(body: unknown): string {
  const text = JSON.stringify(clean(body));
  if (text === undefined) {
    throw new Error("Bad body");
  }
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    throw new Error("Request body over the 1 MiB limit");
  }
  return text;
}

/** Validate and encode one path parameter, blocking traversal and separator tricks. */
export function sanitizePathParam(name: string, value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (UNSAFE_SEGMENT.test(raw)) {
    throw new Error(`Path traversal blocked: ${name}`);
  }
  return encodeURIComponent(raw);
}

/** Apply validated query parameters, rejecting polluted keys and header injection. */
export function applyQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (unsafe(key)) {
      throw new Error(`Polluted query key: ${key}`);
    }
    if (!HEADER_NAME.test(key)) {
      throw new Error(`Bad query name: ${key}`);
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    const text = String(value);
    if (CONTROL_CHARS.test(text)) {
      throw new Error(`CRLF in query: ${key}`);
    }
    if (text.length > MAX_QUERY_VALUE_LENGTH) {
      throw new Error(`Query too long: ${key}`);
    }
    url.searchParams.set(key, text);
  }
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Substitutes sanitized `{placeholder}` values into an endpoint path template. */
export function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing param: ${key}`);
    }
    return sanitizePathParam(key, value);
  });
}

/** Decode a response body, keeping non-JSON error payloads as raw text. */
export function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Build a redacted {@link ApiError} from an upstream error payload. */
export function toApiError(
  status: number,
  method: string,
  path: string,
  body: unknown,
  secret?: string
): ApiError {
  const code = isRecord(body) && typeof body.code === "string" ? body.code : undefined;
  const message = isRecord(body) && typeof body.message === "string" ? body.message : `HTTP ${status}`;
  return new ApiError(redact(message, secret), status, clean(body, secret), code);
}
