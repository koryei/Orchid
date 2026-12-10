/**
 * Low-level HTTP primitives shared by the SDK client: URL/path hardening,
 * header sanitisation, retry classification and response decoding.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Error thrown for non-2xx responses. */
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

/** Status codes worth retrying after a backoff. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 500, 502, 503, 504]);

/** Reject CR/LF sequences so header values cannot be injected. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode one path parameter.
 *
 * Separators are percent-encoded by {@link encodeURIComponent}, so a value can
 * never introduce a new path segment. Traversal sequences, backslashes, NUL
 * bytes and pre-encoded separators are rejected outright.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  const lower = raw.toLowerCase();
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    raw.includes("\0") ||
    lower.includes("%2e") ||
    lower.includes("%2f") ||
    lower.includes("%5c") ||
    lower.includes("%00")
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Promise-based delay used by the retry loop. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parse a response body, falling back to the raw text when it is not JSON. */
export function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Narrow a decoded response body to the shape declared for an operation. */
export function asResponse<T>(raw: unknown): T {
  const value: unknown = raw === undefined || raw === null ? {} : raw;
  return value as T;
}
