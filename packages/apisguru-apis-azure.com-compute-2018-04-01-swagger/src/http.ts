/**
 * Shared HTTP primitives for the SDK client and MCP server: request types,
 * retry classification, body parsing, path interpolation and backoff.
 */

/** JSON value returned by the Azure Compute API. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-operation input: path parameters, query parameters and JSON body. */
export interface OperationInput {
  path?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  baseUrl?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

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

/** HTTP status codes that are retried. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Resolve after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Parse a response body, rejecting malformed JSON on successful responses. */
export function parseBody(text: string, ok: boolean): unknown {
  try {
    return text ? JSON.parse(text) : undefined;
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, text);
    return text;
  }
}

/** Interpolate and percent-encode `{name}` path parameters. */
export function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/** Reject header values containing CR, LF or NUL (header injection). */
export function assertHeaderValue(value: string): void {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
}

/**
 * Delay before the next attempt: a valid `Retry-After` header wins over the
 * linear backoff derived from `baseDelayMs`.
 */
export function retryDelay(response: Response | null, attempt: number, baseDelayMs: number): number {
  const header = response?.headers.get("Retry-After") ?? "";
  const seconds = Number(header);
  if (header !== "" && Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000;
  }
  return baseDelayMs * (attempt + 1);
}

/** Combine a caller signal with a fresh per-attempt timeout signal. */
export function attemptSignal(timeoutMs: number, caller?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  return caller ? AbortSignal.any([caller, timeout]) : timeout;
}
