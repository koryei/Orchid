/**
 * Defensive helpers of the Service Fabric Mesh SDK: path and header
 * validation, payload de-pollution, response parsing, secret redaction and
 * abort-aware retry timing.
 */
import type { QueryValue } from "./types";

/** Upper bound on any single backoff sleep, in milliseconds. */
export const MAX_BACKOFF_MS = 2_000;

/** Maximum accepted path-parameter length (defensive DoS bound). */
export const MAX_PATH = 512;
/** Maximum accepted request payload depth. */
export const MAX_DEPTH = 24;
/** Maximum accepted request payload size in bytes. */
export const MAX_BYTES = 1_048_576;

/** Keys that could pollute an object prototype when merged blindly. */
export function unsafe(key: string): boolean {
  return key === "__proto__" || key === "constructor" || key === "prototype";
}

/** Reject control characters and CRLF sequences inside any header value. */
export function safeHeader(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Replace every occurrence of a secret with a redaction marker. */
export function redact(message: string, secrets: readonly (string | undefined)[]): string {
  let output = message;
  for (const secret of secrets) {
    if (secret) {
      output = output.split(secret).join("[REDACTED]");
    }
  }
  return output;
}

/** Ordered `{placeholder}` names of a path template. */
export function paramNames(template: string): readonly string[] {
  return (template.match(/\{[^}]+\}/g) ?? []).map((name) => name.slice(1, -1));
}

/**
 * Reject traversal, encoded separators, control characters and oversized
 * values in a path parameter. The value is decoded up to three times so that
 * `%252e%252e` style double encoding cannot slip through.
 */
export function assertSafePath(key: string, value: string): void {
  if (value.length > MAX_PATH) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  let decoded = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (
    decoded === "." ||
    decoded === ".." ||
    /[\/\\]/.test(decoded) ||
    /[\u0000-\u001f\u007f]/.test(decoded)
  ) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
}

/** Substitute and validate every placeholder of a path template. */
export function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  let path = template;
  for (const key of paramNames(template)) {
    const value = params[key];
    if (!value) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    assertSafePath(key, value);
    path = path.replace(`{${key}}`, encodeURIComponent(value));
  }
  return path;
}

/**
 * Deep-copy a payload while dropping prototype-polluting keys and enforcing a
 * maximum nesting depth, so a hostile body cannot poison `Object.prototype`
 * or exhaust the stack.
 */
export function sanitize(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitize(item, depth + 1));
  }
  const output: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(value)) {
    if (!unsafe(key)) {
      output[key] = sanitize(inner, depth + 1);
    }
  }
  return output;
}

/** Parse a response body, dropping polluting keys and keeping raw text on failure. */
export function parseBody(text: string, ok: boolean, ApiErrorClass: new (m: string, s: number, b: unknown) => Error): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text, (key: string, value: unknown) => (unsafe(key) ? undefined : value));
  } catch {
    if (ok) {
      throw new ApiErrorClass("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Serialize a request body after de-pollution and size checks. */
export function encodePayload(body: unknown): string | undefined {
  if (body === undefined) {
    return undefined;
  }
  const text = JSON.stringify(sanitize(body));
  if (text === undefined) {
    return undefined;
  }
  if (new TextEncoder().encode(text).length > MAX_BYTES) {
    throw new Error("Payload too large");
  }
  return text;
}

/** Append a query string to a URL, skipping polluting keys and empty values. */
export function applyQuery(url: URL, query: Readonly<Record<string, QueryValue>> | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (!unsafe(key) && value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
}

/**
 * Sleep for `ms` milliseconds, rejecting immediately when `signal` aborts so a
 * caller is never held hostage by a long `Retry-After` after giving up.
 */
export function pause(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(new Error("Request aborted"));
      return;
    }
    const onAbort = (): void => {
      cleanup();
      reject(new Error("Request aborted"));
    };
    const cleanup = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    };
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Compute the backoff before the next attempt: honour `Retry-After` (seconds
 * or HTTP-date), otherwise fall back to linear backoff on `baseDelayMs`.
 */
export function retryDelay(header: string | null, baseDelayMs: number, attempt: number): number {
  if (header !== null && header.trim().length > 0) {
    const seconds = Number(header);
    if (Number.isFinite(seconds)) {
      return Math.min(Math.max(seconds, 0) * 1000, MAX_BACKOFF_MS);
    }
    const date = Date.parse(header);
    if (!Number.isNaN(date)) {
      return Math.min(Math.max(date - Date.now(), 0), MAX_BACKOFF_MS);
    }
  }
  return baseDelayMs * (attempt + 1);
}
