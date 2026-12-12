/**
 * Web-Standards HTTP core of the Authorized Buyers Marketplace SDK: input
 * guards, credential redaction, path encoding and error types.
 *
 * Every guard has a cheap fast path so the hot request loop allocates nothing
 * it does not need: regular expressions only run when the input could match,
 * and the shared `TextEncoder` is created once.
 */

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** HTTP statuses the client retries. */
export const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Maximum serialized request body accepted by the client. */
export const MAX_PAYLOAD_BYTES = 1_000_000;
/** Maximum length of a single query-string value. */
export const MAX_QUERY_VALUE_LENGTH = 8_192;
/** Maximum response body size before the request is rejected. */
export const MAX_RESPONSE_BYTES = 8_000_000;
/** Maximum accepted JSON nesting depth for request bodies. */
export const MAX_NESTING_DEPTH = 32;

export const REDACTED = "[REDACTED]";
const SECRET_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME_RE = /^[A-Za-z0-9!#$%&'*+\-.^_`|~]+$/;
const CRLF_RE = /[\r\n\u0000]/;
const SECRET_PATTERN =
  /(access_token|oauth_token|id_token|refresh_token|api_key|apikey|client_secret|password|authorization|token|key)(\s*[=:]\s*|\s+)(Bearer\s+)?[^\s&,;"']+/gi;
const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;
/**
 * Cheap pre-filter: every match of `SECRET_PATTERN` or `BEARER_PATTERN`
 * contains one of these words, so text without them is already clean.
 */
const SECRET_HINT = /token|key|secret|password|authorization|bearer/i;
const TRAVERSAL_RE = /(^|[/\\])\.\.?([/\\]|$)/;
const SCHEME_RE = /^[a-z][a-z0-9+.-]*:\/\//i;
const DOUBLE_SLASH_RE = /^[/\\]{2}/;

/**
 * Remove credentials from any text that may surface in errors, logs or MCP
 * tool results.
 */
export function redactSecrets(text: string): string {
  if (!SECRET_HINT.test(text)) {
    return text;
  }
  return text
    .replace(SECRET_PATTERN, (_match, name: string) => `${name}=${REDACTED}`)
    .replace(BEARER_PATTERN, `Bearer ${REDACTED}`);
}

/** Validate header names/values against CRLF and control-character injection. */
export function sanitizeHeader(name: string, value: string): { name: string; value: string } {
  if (!HEADER_NAME_RE.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  if (CRLF_RE.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value for ${name}`);
  }
  return { name, value };
}

/** Reject `__proto__` / `constructor.prototype` keys and oversized nesting. */
export function assertSafePayload(value: unknown, depth = 0): void {
  if (depth > MAX_NESTING_DEPTH) {
    throw new Error("Payload nesting limit exceeded");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_KEYS.has(key)) {
        throw new Error(`Blocked prototype-polluting key: ${key}`);
      }
      assertSafePayload(entry, depth + 1);
    }
  }
}

/**
 * Detect a `..` or `.` path segment after fully decoding the value, so
 * `../x`, `%2e%2e/x`, `..%2fx` and `%252e%252e/x` are all caught.
 */
function hasTraversalSegment(value: string): boolean {
  let probe = value;
  for (let round = 0; round < 4; round += 1) {
    if (TRAVERSAL_RE.test(probe)) {
      return true;
    }
    let decoded: string;
    try {
      decoded = decodeURIComponent(probe);
    } catch {
      return false;
    }
    if (decoded === probe) {
      return false;
    }
    probe = decoded;
  }
  return TRAVERSAL_RE.test(probe);
}

/** Encode one path parameter, rejecting traversal, absolute URLs and CRLF. */
export function encodePathParam(key: string, value: string): string {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) {
      throw new Error(`Invalid control character in path parameter: ${key}`);
    }
  }
  if ((value.indexOf(".") >= 0 || value.indexOf("%") >= 0) && hasTraversalSegment(value)) {
    throw new Error(`Path traversal blocked in path parameter: ${key}`);
  }
  const first = value.charCodeAt(0);
  if (
    (value.indexOf("://") >= 0 && SCHEME_RE.test(value)) ||
    ((first === 0x2f || first === 0x5c) && DOUBLE_SLASH_RE.test(value))
  ) {
    throw new Error(`Absolute URL blocked in path parameter: ${key}`);
  }
  return encodeURIComponent(value);
}

/** UTF-8 byte length of a string, without allocating an intermediate buffer. */
export function byteLength(text: string): number {
  let bytes = 0;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    if (code < 0x80) {
      bytes += 1;
    } else if (code < 0x800) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff && index + 1 < text.length) {
      bytes += 4;
      index += 1;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

/** Resolve after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Build an `AbortError` mirroring the DOMException raised by `fetch`. */
export function abortError(): Error {
  const error = new Error("The operation was aborted.");
  error.name = "AbortError";
  return error;
}

/** Parse a response body, rejecting malformed JSON on successful statuses. */
export function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0 || status === 204 || status === 205) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text.slice(0, 512));
    }
    return text;
  }
}
