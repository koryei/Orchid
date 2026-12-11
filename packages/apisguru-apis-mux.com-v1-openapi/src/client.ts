/**
 * Zero-dependency TypeScript SDK for the Mux API v1 (Mux Video + Mux Data).
 *
 * The endpoint surface lives in {@link SDK_ENDPOINTS} (src/endpoints.ts) and all
 * URL/header/body hardening lives in src/http.ts, so this file only owns the
 * transport: retries with `Retry-After`, per-attempt timeouts, coalesced OAuth
 * credential refresh and error mapping.
 *
 * Only Web Standards are used: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 */
import { buildUrl, guardHeader, guardHeaderName, serializeBody } from "./http";
import { SDK_ENDPOINTS, type SdkEndpoint } from "./endpoints";

export { SDK_ENDPOINTS };
export type { SdkEndpoint };
export { buildUrl, serializeBody, MAX_BODY_BYTES, MAX_QUERY_PARAMS } from "./http";
export { assertSafeBody, isPollutingKey, MAX_DEPTH } from "./guard";

/** The default API root for the Mux API. */
export const DEFAULT_BASE_URL = "https://api.mux.com";

/** A primitive query parameter value. */
export type QueryValue = string | number | boolean | undefined | null | ReadonlyArray<string | number>;

type Query = Record<string, QueryValue>;

/** Resolved API credentials. */
export interface MuxCredentials {
  tokenId: string;
  tokenSecret: string;
}

/** Configuration for {@link MuxClient}. */
export interface MuxClientOptions {
  /** API root, defaults to `https://api.mux.com`. */
  baseUrl?: string;
  /** Access token ID (HTTP basic auth username). */
  tokenId?: string;
  /** Access token secret (HTTP basic auth password). */
  tokenSecret?: string;
  /** Async credentials supplier, invoked before every request. */
  getCredentials?: () => Promise<MuxCredentials | undefined> | MuxCredentials | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Query;
  body?: unknown;
  headers?: Record<string, string>;
}

/**
 * Error thrown for any non-2xx response or transport failure. The message never
 * contains credentials: only the status, method and sanitized URL are echoed.
 */
export class MuxApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MuxApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE: readonly number[] = [429, 502, 503, 504];

/** Longest backoff honoured from a `Retry-After` header, in milliseconds. */
export const MAX_RETRY_AFTER_MS = 5000;

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  return err instanceof MuxApiError ? RETRYABLE.includes(err.status) : err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Base64 of the UTF-8 bytes of `input`, encoded in bounded chunks so that a very
 * long token cannot overflow the argument list of `String.fromCharCode`.
 */
function toBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const chunk = 0x2000;
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk));
  }
  return btoa(binary);
}

/** Typed client for the Mux API v1. */
export class MuxClient {
  readonly baseUrl: string;
  private readonly opts: MuxClientOptions;
  private refresh: Promise<MuxCredentials | undefined> | null = null;

  constructor(options: MuxClientOptions = {}) {
    this.opts = options;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    const credentials = await this.credentials();
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts, credentials);
      } catch (err) {
        if (attempt >= (this.opts.maxRetries ?? 2) || !isRetryable(err)) throw err;
        const delay =
          err instanceof MuxApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : (this.opts.baseDelayMs ?? 50) * (attempt + 1);
        await sleep(delay);
      }
    }
  }

  /**
   * Resolves credentials, coalescing concurrent refreshes so that a burst of
   * parallel requests performs exactly one `getCredentials` call: no refresh
   * race and no token handed to the wrong caller. A failed refresh clears the
   * pending promise so the next caller can retry instead of inheriting it.
   */
  private async credentials(): Promise<MuxCredentials | undefined> {
    const { tokenId, tokenSecret, getCredentials } = this.opts;
    if (tokenId !== undefined && tokenSecret !== undefined) return { tokenId, tokenSecret };
    if (!getCredentials) return undefined;
    if (this.refresh) return this.refresh;
    const pending = Promise.resolve()
      .then(() => getCredentials())
      .then((creds) => (creds === undefined ? undefined : { tokenId: creds.tokenId, tokenSecret: creds.tokenSecret }))
      .finally(() => {
        this.refresh = null;
      });
    this.refresh = pending;
    return pending;
  }

  private async attempt<T>(
    method: string,
    url: string,
    opts: RequestOptions,
    credentials: MuxCredentials | undefined
  ): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.opts.headers ?? {})) headers.set(guardHeaderName(key), guardHeader(value));
    for (const [key, value] of Object.entries(opts.headers ?? {})) headers.set(guardHeaderName(key), guardHeader(value));
    if (credentials) {
      headers.set("Authorization", guardHeader(`Basic ${toBase64(`${credentials.tokenId}:${credentials.tokenSecret}`)}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = serializeBody(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.opts.timeoutMs ?? 15_000);
    try {
      const response = await (this.opts.fetch ?? globalThis.fetch)(url, {
        method,
        headers,
        body: payload,
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        if (typeof parsed === "string" && text.trim().length > 0) {
          throw new MuxApiError(`Malformed JSON response for ${method} ${url}`, response.status, text);
        }
        return parsed as T;
      }
      const error = new MuxApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE.includes(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}

/** Builds an operation helper bound to one route of {@link SDK_ENDPOINTS}. */
export const operation =
  (method: string, path: string) =>
  (client: MuxClient, opts: RequestOptions = {}): Promise<unknown> =>
    client.request(method, path, opts);

/** `GET /video/v1/assets` - list every Mux asset. */
export const listAssets = operation("GET", "/video/v1/assets");

/** `GET /video/v1/assets/{ASSET_ID}` - retrieve one asset. */
export const getAsset = operation("GET", "/video/v1/assets/{ASSET_ID}");
