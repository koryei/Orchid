/**
 * HTTP hardening primitives shared by the SoundCloud SDK: credential
 * redaction, prototype-pollution and CRLF guards, bounded body parsing and the
 * retry loop.
 */
import type { QueryValue, TrackUploadPayload } from "./types";

/** Statuses worth retrying: throttling plus transient gateway failures. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

/** Largest response body the SDK will read before refusing it. */
export const MAX_RESPONSE_BYTES = 2_000_000;

/** Deepest JSON nesting the SDK will decode (denial-of-service guard). */
export const MAX_JSON_DEPTH = 32;

/** Object keys that would poison a prototype if merged anywhere. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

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

/**
 * Replace every credential-like fragment of `value` with `[redacted]`.
 *
 * Used for all error text so tokens, secrets and passwords can never reach a
 * log sink, an MCP tool result or an exception message.
 */
export function redact(value: string): string {
  return value
    .replace(/\bBearer\s+[^\s,;"']+/gi, "Bearer [redacted]")
    .replace(/\bOAuth\s+[^\s,;"']+/gi, "OAuth [redacted]")
    .replace(/((?:access|refresh|secret|id)_token=)[^&\s]+/gi, "$1[redacted]")
    .replace(/((?:client_secret|password)=)[^&\s]+/gi, "$1[redacted]");
}

/** True when `key` is a prototype-pollution vector. */
export function isDangerousKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** Reject header values that could smuggle a second header or response. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Validate a path template substitution.
 *
 * Rejects traversal segments (raw or percent-encoded, including double
 * encoding and encoded slashes), NUL bytes, absolute URLs and scheme-relative
 * hosts so a hostile path parameter can never escape its segment.
 */
export function assertSafePathValue(name: string, value: string): string {
  const decoded = (() => {
    let current = value;
    for (let round = 0; round < 3; round += 1) {
      let next: string;
      try {
        next = decodeURIComponent(current);
      } catch {
        throw new Error(`Malformed encoding in path parameter: ${name}`);
      }
      if (next === current) return current;
      current = next;
    }
    return current;
  })();
  const hostile =
    /[\\/]/.test(decoded) ||
    decoded.includes("..") ||
    /[\0\r\n]/.test(decoded) ||
    /^[a-z][a-z0-9+.-]*:/i.test(decoded) ||
    decoded.startsWith("//");
  if (hostile) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Reject deeply nested JSON before it can blow the stack. */
export function assertDepth(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new ApiError("Response JSON nested too deeply", 200, undefined);
  }
  if (Array.isArray(value)) {
    for (const entry of value) assertDepth(entry, depth + 1);
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const entry of Object.values(value)) assertDepth(entry, depth + 1);
  }
}

/** Parse a bounded response body, rejecting malformed JSON on success only. */
export function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (text.length > MAX_RESPONSE_BYTES) {
    throw new ApiError("Response body too large", ok ? 200 : 0, undefined);
  }
  try {
    const parsed: unknown = JSON.parse(text);
    assertDepth(parsed);
    return parsed;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Serialise query parameters, refusing prototype-polluting keys. */
export function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (isDangerousKey(key)) {
      throw new Error(`Unsafe query parameter: ${key}`);
    }
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      if (value.length > 0) url.searchParams.set(key, value.map(String).join(","));
      continue;
    }
    if (typeof value === "object") {
      for (const [sub, subValue] of Object.entries(value)) {
        if (isDangerousKey(sub)) {
          throw new Error(`Unsafe query parameter: ${key}[${sub}]`);
        }
        if (subValue !== undefined && subValue !== null) {
          url.searchParams.set(`${key}[${sub}]`, String(subValue));
        }
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

/** Build multipart form data from an upload payload, refusing hostile keys. */
export function formDataOf(payload: TrackUploadPayload): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(payload)) {
    if (isDangerousKey(key)) {
      throw new Error(`Unsafe form field: ${key}`);
    }
    if (value === undefined || value === null) continue;
    if (value instanceof Blob) {
      form.append(key, value, key);
      continue;
    }
    form.append(key, String(value));
  }
  return form;
}

/** Delay before the next attempt, honouring a bounded `Retry-After` header. */
export function retryDelay(retryAfter: string | null, attempt: number, baseDelayMs: number): number {
  const seconds = Number(retryAfter ?? "0");
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}
