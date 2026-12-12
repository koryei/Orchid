/**
 * Zero-dependency Wisdom SDK transport shared by the package entry points.
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * Retry, timeout, single-flight auth and origin locking live here so the
 * package keeps only its endpoint table and its domain vocabulary.
 */
import {
  UnsafeInputError,
  redactSecrets,
  safeHeaderName,
  safeHeaderValue,
  safeJsonPayload,
  safeOrigin,
  safePathParam,
} from "./wisdom-hardening";

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Value accepted inside a URL path template. */
export type PathParam = string | number;

/** Constructor options for the Wisdom client. */
export interface ClientOptions {
  /** API root, defaults to `https://wisdom.{region}.amazonaws.com`. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request (for example cached SigV4 headers). */
  readonly headers?: Readonly<Record<string, string>>;
  /**
   * Optional hook returning a fresh `Authorization` header.
   * Concurrent callers share a single in-flight refresh (single-flight auth),
   * so a token rotation never stampedes the identity provider.
   */
  readonly getAuthHeader?: () => string | undefined | Promise<string | undefined>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 401/429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Upper bound applied to a server-provided `Retry-After` delay (default 2000). */
  readonly maxRetryAfterMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options shared by every SDK method. */
export interface WisdomRequestOptions {
  /** Per-call headers, typically the `X-Amz-*` SigV4 values. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Caller-owned abort signal. */
  readonly signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class WisdomApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string;

  constructor(message: string, status: number, body: unknown, code = "") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** Error thrown when a request exceeds its per-attempt timeout. */
export class WisdomTimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

/** Error thrown when the caller aborts a request. */
export class WisdomAbortError extends Error {
  constructor() {
    super("Request aborted by caller");
    this.name = "AbortError";
  }
}

/** Arguments understood by {@link WisdomTransport.send}. */
export interface WisdomSendOptions {
  readonly pathParams?: Readonly<Record<string, PathParam>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/** Default AWS region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";

const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** `https://wisdom.{region}.amazonaws.com`, refusing a malformed region. */
export function defaultBaseUrl(region: string): string {
  if (!/^[a-z]{2}(?:-[a-z]+)*-\d$/.test(region)) {
    throw new UnsafeInputError(`Invalid region: ${region}`);
  }
  return `https://wisdom.${region}.amazonaws.com`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new WisdomApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function errorCode(body: unknown): string {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    for (const key of ["__type", "code", "Code"]) {
      const value = record[key];
      if (typeof value === "string" && value.length > 0) {
        return value;
      }
    }
  }
  return "";
}

/** Normalise a query value and refuse hostile characters. */
function sanitizeQueryValue(value: string | number | boolean): string {
  const text = String(value);
  if (/[\r\n\u0000]/.test(text)) {
    throw new UnsafeInputError("Invalid control character in query value");
  }
  if (text.length > 4096) {
    throw new UnsafeInputError("Query value too long");
  }
  return text;
}

/** Parse a `Retry-After` header expressed as seconds or an HTTP date. */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number {
  if (value === null) {
    return 0;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return 0;
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return Math.max(0, Math.round(Number(trimmed) * 1000));
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return 0;
  }
  return Math.max(0, date - now);
}

/**
 * Typed transport for Amazon Connect Wisdom.
 *
 * Subclasses (or the package client) expose one method per operation on top of
 * {@link WisdomTransport.send}; this class owns URL construction, retries,
 * timeouts and auth refresh.
 */
export class WisdomTransport {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly getAuthHeader:
    | (() => string | undefined | Promise<string | undefined>)
    | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly fetchFn: FetchLike;
  private authInFlight: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.getAuthHeader = options.getAuthHeader;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryAfterMs = options.maxRetryAfterMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Readonly<Record<string, PathParam>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const origin = safeOrigin(this.baseUrl);
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new UnsafeInputError(`Missing required path parameter: ${key}`);
      }
      return safePathParam(value, key);
    });
    const hashIndex = resolved.indexOf("#");
    const pathPart = hashIndex >= 0 ? resolved.slice(0, hashIndex) : resolved;
    const hashPart = hashIndex >= 0 ? resolved.slice(hashIndex + 1) : "";
    const basePath = origin.pathname.replace(/\/+$/, "");
    const url = new URL(origin.origin);
    url.pathname = `${basePath}${pathPart.startsWith("/") ? pathPart : `/${pathPart}`}`;
    if (hashPart.length > 0) {
      url.hash = hashPart;
    }
    if (url.origin !== origin.origin) {
      throw new UnsafeInputError("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value as readonly string[]) {
          url.searchParams.append(key, sanitizeQueryValue(item));
        }
      } else if (
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean"
      ) {
        url.searchParams.set(key, sanitizeQueryValue(value));
      }
    }
    return url;
  }

  /**
   * Resolve the `Authorization` header with single-flight semantics.
   *
   * Concurrent callers (including callers reacting to a `401`) share exactly one
   * in-flight invocation of `getAuthHeader`, so an OAuth token rotation never
   * stampedes the identity provider with parallel refreshes.
   */
  refreshAuthHeader(): Promise<string | undefined> {
    if (!this.getAuthHeader) {
      return Promise.resolve(undefined);
    }
    const existing = this.authInFlight;
    if (existing) {
      return existing;
    }
    const pending = (async () => this.getAuthHeader?.())();
    this.authInFlight = pending;
    const clear = (): void => {
      if (this.authInFlight === pending) {
        this.authInFlight = null;
      }
    };
    pending.then(clear, clear);
    return pending;
  }

  /** Executes one HTTP call with retries, timeouts and auth refresh. */
  async send<T>(method: string, path: string, init: WisdomSendOptions = {}): Promise<T> {
    const url = this.buildUrl(path, init.pathParams, init.query);
    if (init.body !== undefined) {
      safeJsonPayload(init.body);
    }
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    let authorization: string | undefined;
    let authAttempted = false;
    let authRefreshed = false;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (init.signal?.aborted) {
        throw new WisdomAbortError();
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        const merged = { ...this.headers, ...(init.headers ?? {}) };
        for (const key of Object.keys(merged)) {
          safeHeaderName(key);
          headers.set(key, safeHeaderValue(merged[key] ?? ""));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.getAuthHeader) {
          if (!authAttempted || authRefreshed) {
            try {
              authorization = await this.refreshAuthHeader();
            } catch (error) {
              const reason = redactSecrets(
                error instanceof Error ? error.message : String(error)
              );
              throw new WisdomApiError(
                `Authorization refresh failed: ${reason}`,
                401,
                reason,
                "AuthRefreshFailed"
              );
            }
            authAttempted = true;
            authRefreshed = false;
          }
          if (authorization) {
            headers.set("Authorization", safeHeaderValue(authorization));
          }
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && !authRefreshed && attempt < this.maxRetries) {
          authRefreshed = true;
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const code = errorCode(parsed);
        throw new WisdomApiError(
          `${method} ${path} failed with HTTP ${response.status}${code ? ` (${code})` : ""}`,
          response.status,
          parsed,
          code
        );
      } catch (error) {
        if (error instanceof WisdomApiError || error instanceof UnsafeInputError) {
          throw error;
        }
        if (init.signal?.aborted && !timedOut) {
          throw new WisdomAbortError();
        }
        const reason = error instanceof Error ? redactSecrets(error.message) : "request failed";
        lastError = timedOut ? new WisdomTimeoutError(this.timeoutMs) : new Error(reason);
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw lastError;
      } finally {
        clearTimeout(timer);
        init.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    if (retryAfter > 0) {
      return Math.min(retryAfter, this.maxRetryAfterMs);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}
