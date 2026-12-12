/** Small shared primitives of the Blogger SDK: error type, limits and parsing. */
import { redactError, sanitizeHeaderValue, truncate } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Provider of a short-lived OAuth access token. */
export type AccessTokenProvider = () => Promise<string>;

/** Constructor options for the Blogger client. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth bearer token sent as `Authorization`. */
  accessToken?: string;
  /** Short-lived OAuth token provider, single-flight across concurrent calls. */
  getAccessToken?: AccessTokenProvider;
  /** API key sent as `X-Goog-Api-Key`. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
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

/** Server of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://blogger.googleapis.com";
/** Statuses worth retrying: throttling plus transient gateway failures. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
/** Upper bound for a server supplied `Retry-After`. */
export const MAX_RETRY_AFTER_MS = 2_000;
/** Legal HTTP header name. */
export const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parse a response body, keeping raw text for non-JSON errors. */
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

/** Validate a header name and value pair before it reaches `Headers`. */
export function safeHeader(name: string, value: string): [string, string] {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${truncate(name, 80)}`);
  }
  return [name, sanitizeHeaderValue(value)];
}

/** Delay before the next attempt, honouring a bounded `Retry-After`. */
export function retryDelay(
  retryAfter: string | null,
  attempt: number,
  baseDelayMs: number
): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  }
  return baseDelayMs * (attempt + 1);
}

/** Redacted copy of an error, safe to log or return to a caller. */
export function safeError(error: unknown): Error {
  return redactError(error);
}
