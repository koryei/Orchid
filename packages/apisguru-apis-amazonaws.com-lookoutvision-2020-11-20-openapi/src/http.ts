/**
 * Low-level HTTP primitives shared by the SDK client: URL/path hardening,
 * header sanitisation, secret redaction, single-flight token refresh, retry
 * classification and response decoding.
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

/** Control characters that must never reach a header or a request target. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** RFC 7230 token characters accepted in a header field name. */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Reject CR/LF and other control characters so headers cannot be injected. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Validate a header field name against the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Encode one path parameter.
 *
 * Separators are percent-encoded by {@link encodeURIComponent}, so a value can
 * never introduce a new path segment. Traversal sequences, backslashes, NUL
 * bytes, control characters, pre-encoded separators and double-encoded
 * separators are rejected outright.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  const lower = raw.toLowerCase();
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    raw.includes("\0") ||
    CONTROL_CHARS.test(raw) ||
    lower.includes("%2e") ||
    lower.includes("%2f") ||
    lower.includes("%5c") ||
    lower.includes("%00") ||
    lower.includes("%25")
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /(authorization\s*[:=]\s*(?:bearer|basic|digest)?\s*)([^\s,;]+)/gi,
  /(x-amzn-client-token\s*[:=]\s*)([^\s,;]+)/gi,
  /(x-amz-security-token\s*[:=]\s*)([^\s,;]+)/gi,
  /(aws_secret_access_key\s*[:=]\s*)([^\s,;]+)/gi,
  /(bearer\s+)([A-Za-z0-9._~+/=-]+)/gi,
  /([?&](?:token|access_token|api_key|client_token)=)([^&\s]+)/gi,
];

/** Remove credential material from a message before it is surfaced or logged. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, "$1[REDACTED]");
  }
  return out;
}

/**
 * Single-flight credential cache.
 *
 * Concurrent callers share one in-flight refresh promise, so a burst of
 * requests can never race several OAuth refreshes (and never leaks a stale
 * token). {@link TokenSource.invalidate} forces the next caller to refresh.
 */
export class TokenSource {
  private readonly provider: () => Promise<string>;
  private cached: string | null = null;
  private inFlight: Promise<string> | null = null;

  constructor(provider: () => Promise<string>) {
    this.provider = provider;
  }

  async get(): Promise<string> {
    if (this.cached !== null) {
      return this.cached;
    }
    if (this.inFlight === null) {
      this.inFlight = this.provider().then(
        (token) => {
          this.cached = token;
          this.inFlight = null;
          return token;
        },
        (error: unknown) => {
          this.inFlight = null;
          throw error;
        }
      );
    }
    return this.inFlight;
  }

  invalidate(): void {
    this.cached = null;
  }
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
