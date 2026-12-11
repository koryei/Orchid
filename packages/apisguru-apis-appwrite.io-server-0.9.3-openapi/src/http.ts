/**
 * Minimal Web-Standards HTTP core shared by the SDK client.
 *
 * Zero runtime dependencies: only `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** A single OpenAPI operation exposed by the SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Retry policy for idempotency-safe transport retries. */
export interface RetryPolicy {
  /** Maximum retries after the first attempt. */
  maxRetries: number;
  /** Base backoff in milliseconds, multiplied by the attempt number. */
  baseDelayMs: number;
  /** Upper bound for a single backoff or `Retry-After` wait. */
  maxDelayMs: number;
}

/** Default retry policy used by the SDK client. */
export const DEFAULT_RETRY: RetryPolicy = { maxRetries: 2, baseDelayMs: 50, maxDelayMs: 2_000 };

/** HTTP statuses that are worth retrying. */
const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

/** Error thrown for any non-2xx response or transport failure. */
export class AppwriteApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AppwriteApiError";
    this.status = status;
    this.body = body;
  }
}

/** Rejects header values that could inject an extra CRLF-delimited header. */
export function safeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/** Encodes one path parameter, rejecting traversal and absolute values. */
export function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** One path parameter value. */
export type PathValue = string | number | boolean;

/** Path parameters accepted by {@link buildUrl}. */
export type PathParams = Readonly<Record<string, PathValue>>;

/** Query values accepted by {@link buildUrl}. */
export type QueryValue = PathValue | readonly PathValue[] | undefined;

/** Query parameters accepted by {@link buildUrl}. */
export type Query = Readonly<Record<string, QueryValue>>;

/**
 * Resolves a templated path against a base URL and appends query parameters.
 * Rejects anything that would escape the configured origin (SSRF guard).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams: PathParams = {},
  query: Query = {}
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, String(item));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

/** Parses a response body as JSON, falling back to raw text. */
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

/** Returns true when a failure is worth retrying. */
export function isRetryable(err: unknown): boolean {
  if (err instanceof AppwriteApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

/** Waits for the given number of milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Returns the backoff delay for a failed attempt, honouring `Retry-After`. */
export function backoffDelay(err: unknown, attempt: number, policy: RetryPolicy): number {
  const hinted =
    err instanceof AppwriteApiError && err.retryAfterMs !== undefined
      ? err.retryAfterMs
      : policy.baseDelayMs * (attempt + 1);
  return Math.min(hinted, policy.maxDelayMs);
}

/** Parses the `Retry-After` header of a retryable response, if present. */
export function retryAfterMs(headers: Headers, maxDelayMs: number): number | undefined {
  const raw = Number(headers.get("Retry-After") ?? "");
  if (Number.isFinite(raw) && raw > 0) {
    return Math.min(raw * 1000, maxDelayMs);
  }
  return undefined;
}
