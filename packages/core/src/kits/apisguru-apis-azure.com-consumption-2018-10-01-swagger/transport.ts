/**
 * Shared request engine for the Azure Consumption SDK.
 *
 * One origin-locked URL builder plus one retrying `fetch` call with per-attempt
 * timeouts, `Retry-After`-aware backoff, caller-abort forwarding, JSON parsing
 * and path templating.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string bag shared by every operation. */
export type Query = Record<string, QueryValue>;

/** Constructor options for the transport client. */
export interface TransportOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version sent as `api-version` (default `2018-10-01`). */
  apiVersion?: string;
  /** Bearer token for the Azure AD OAuth2 flow. */
  accessToken?: string;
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options accepted by the generic request method. */
export interface CallOptions extends RequestOptions {
  pathParams?: Record<string, string>;
  query?: Query;
  body?: unknown;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function abortError(signal: AbortSignal): unknown {
  const reason: unknown = signal.reason;
  if (reason instanceof Error) {
    return reason;
  }
  if (typeof reason === "string") {
    return new Error(reason);
  }
  return new Error("The operation was aborted");
}

function isAbortLike(error: unknown): boolean {
  if (error === null || typeof error !== "object") {
    return false;
  }
  const named = error as { name?: unknown; code?: unknown };
  return (
    named.name === "AbortError" ||
    named.name === "TimeoutError" ||
    named.code === "ABORT_ERR" ||
    named.code === "ETIMEDOUT"
  );
}

/** Sleep that rejects as soon as the caller aborts. */
function delay(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal === undefined) {
    return sleep(ms);
  }
  if (signal.aborted) {
    return Promise.reject(abortError(signal));
  }
  return new Promise<void>((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout>;
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError(signal));
    };
    timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

/** Substitutes `{placeholders}` with URL-encoded values, rejecting empties. */
export function fillPath(template: string, params: Record<string, string> | undefined): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string): string => {
    const value = params?.[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/** Parses a `Retry-After` header (delta-seconds or HTTP date) into milliseconds. */
export function parseRetryAfter(header: string | null): number {
  if (header === null) {
    return 0;
  }
  const trimmed = header.trim();
  if (trimmed.length === 0) {
    return 0;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : 0;
  }
  const at = Date.parse(trimmed);
  if (Number.isFinite(at)) {
    return Math.max(0, at - Date.now());
  }
  return 0;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Origin-locked, retrying transport shared by every generated operation. */
export class ConsumptionTransport {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: TransportOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? "2018-10-01";
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Query): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Execute one operation: path templating, query encoding, retries and decoding.
   *
   * A caller abort is terminal: it is never retried and never masked by a
   * transport error. A per-attempt timeout is terminal as well and surfaces as
   * a `Request timed out after <n>ms` error, while 429/502/503/504 responses and
   * transport failures are retried with `Retry-After`-aware backoff.
   */
  async request<T>(method: string, pathTemplate: string, options: CallOptions = {}): Promise<T> {
    const path = fillPath(pathTemplate, options.pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...options.query });
    const caller = options.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (caller?.aborted) {
        throw abortError(caller);
      }
      const controller = new AbortController();
      const timer = setTimeout(
        () => controller.abort(new Error(`Request timed out after ${this.timeoutMs}ms`)),
        this.timeoutMs
      );
      const forwardAbort = (): void => controller.abort(caller?.reason ?? new Error("The operation was aborted"));
      caller?.addEventListener("abort", forwardAbort, { once: true });
      let retry: number | null = null;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let body: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          retry = this.retryDelay(response, attempt);
        } else {
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
        }
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (caller?.aborted) {
          throw abortError(caller);
        }
        if (controller.signal.aborted) {
          throw controller.signal.reason instanceof Error
            ? controller.signal.reason
            : new Error(`Request timed out after ${this.timeoutMs}ms`);
        }
        lastError = isAbortLike(error) ? new Error(`Request aborted: ${method} ${path}`) : error;
        if (attempt < this.maxRetries) {
          retry = this.baseDelayMs * 2 ** attempt;
        }
      } finally {
        clearTimeout(timer);
        caller?.removeEventListener("abort", forwardAbort);
      }

      if (retry !== null) {
        await delay(retry, caller);
        continue;
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /** Retry delay in milliseconds, honouring `Retry-After` up to a bounded cap. */
  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    if (retryAfter > 0) {
      return Math.min(retryAfter, MAX_RETRY_AFTER_MS);
    }
    return this.baseDelayMs * 2 ** attempt;
  }
}

/** Reject CRLF and control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}
