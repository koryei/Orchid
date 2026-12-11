/**
 * Shared transport primitives for the ClickSend SDK: sanitizers, redaction,
 * retry sleeping and error types. Web Standards only, zero dependencies.
 */

/** HTTP verbs used by the ClickSend API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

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

/** Error thrown when a request exceeds the configured AbortController timeout. */
export class RequestTimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request aborted: timed out after ${timeoutMs}ms`);
    this.name = "AbortError";
    this.timeoutMs = timeoutMs;
  }
}

/** Default production origin of the ClickSend REST API. */
export const BASE_URL = "https://rest.clicksend.com/v3";

/** Status codes that are safe to retry after a backoff. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

const REDACTED = "[REDACTED]";
const MAX_SEGMENT_LENGTH = 1024;
const UNSAFE_SEGMENT = /[/\\%\u0000-\u001f\u007f]/;
const CONTROL_CHARS = /[\r\n\u0000]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Keys that could rewrite a prototype when copied into a plain object. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

/** Reject object keys that could pollute a prototype chain. */
export function assertSafeKey(key: string, where = "input"): string {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Unsafe key "${key}" rejected in ${where}`);
  }
  return key;
}

/** Reject CRLF / NUL characters that could split a header or status line. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validate an HTTP header name (RFC 7230 `token`). */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Percent-encode one path segment, refusing traversal and origin overrides. */
export function safePathSegment(value: string, name = "value"): string {
  if (value.length > MAX_SEGMENT_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (UNSAFE_SEGMENT.test(value) || value.includes("..")) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Serialize one query value, refusing control characters. */
export function safeQueryValue(value: QueryValue, key: string): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  const text = String(value);
  if (CONTROL_CHARS.test(text)) {
    throw new Error(`Invalid control character in query parameter: ${key}`);
  }
  return text;
}

/** Strip credentials (`Basic`/`Bearer` schemes and known secrets) from text. */
export function redactSecrets(
  text: string,
  secrets: readonly (string | undefined)[] = []
): string {
  let out = text.replace(
    /\b(Basic|Bearer)\s+[A-Za-z0-9._~+/=-]+/gi,
    (_match, scheme: string) => `${scheme} ${REDACTED}`
  );
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 3) {
      out = out.split(secret).join(REDACTED);
    }
  }
  return out;
}

/** A standard abort error, matching what fetch rejects with. */
export function abortError(): Error {
  return new DOMException("The operation was aborted.", "AbortError");
}

/** Sleep for `ms`, rejecting early (with an AbortError) when `signal` fires. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Parse a response body, tolerating empty (204) payloads and bad JSON. */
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

/** Encode HTTP Basic credentials without Buffer (Web Standards only). */
export function basicAuth(username: string, apiKey: string): string {
  const bytes = new TextEncoder().encode(`${username}:${apiKey}`);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

/** Parse a `Retry-After` header (delta-seconds or HTTP-date) into milliseconds. */
export function parseRetryAfter(header: string | null, cap: number): number | undefined {
  if (header === null || header.trim().length === 0) {
    return undefined;
  }
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, cap);
  }
  const date = Date.parse(header);
  if (Number.isFinite(date)) {
    return Math.min(Math.max(date - Date.now(), 0), cap);
  }
  return undefined;
}
