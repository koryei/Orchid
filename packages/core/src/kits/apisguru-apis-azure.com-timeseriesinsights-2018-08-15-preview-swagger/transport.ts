/**
 * Request plumbing of the Azure Time Series Insights management SDK:
 * origin-pinned URL building, defensive JSON bodies, per-attempt timeouts with
 * abort forwarding, retry with `Retry-After` backoff, single-flighted OAuth
 * refresh and bearer-token redaction.
 */
import { redactSecrets, sanitizeHeaderValue, sanitizeJsonBody, sanitizePathParam } from "./security";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Constructor options for the generated client. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token, or a callback that resolves (and refreshes) it. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for any single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Constructor options plus the subscription the path templates expand. */
export type OrchidClientOptions = ClientOptions & { subscriptionId?: string };

/** Defaults of the OpenAPI document this client was generated from. */
export interface ClientDefaults {
  readonly baseUrl: string;
  readonly apiVersion: string;
}

/** Status codes that are retried with exponential backoff. */
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

/** Reject path templates that could escape the configured origin. */
function assertSafeTemplate(pathTemplate: string): void {
  if (!pathTemplate.startsWith("/")) {
    throw new Error("Unsafe endpoint path template");
  }
  if (pathTemplate.startsWith("//") || pathTemplate.includes("://")) {
    throw new Error("Unsafe endpoint path template");
  }
  if (pathTemplate.includes("..") || /[\\\u0000]/.test(pathTemplate)) {
    throw new Error("Unsafe endpoint path template");
  }
}

/** Redact a caught error while preserving its identity when nothing is secret. */
function redactError(error: unknown): unknown {
  if (!(error instanceof Error)) {
    return new Error("Request failed");
  }
  const redacted = redactSecrets(error.message);
  return redacted === error.message ? error : new Error(redacted);
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new ApiError("Request aborted", 0, undefined));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    if (signal?.aborted) {
      onAbort();
      return;
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Parse a `Retry-After` header expressed either as delta-seconds or as an HTTP
 * date into a bounded millisecond delay. Returns `undefined` when unusable.
 */
export function parseRetryAfter(header: string | null, maxDelayMs: number, now = Date.now()): number | undefined {
  const raw = header?.trim() ?? "";
  if (raw === "") {
    return undefined;
  }
  if (/^-?\d+(?:\.\d+)?$/.test(raw)) {
    const seconds = Number(raw);
    return seconds >= 0 ? Math.min(Math.round(seconds * 1000), maxDelayMs) : undefined;
  }
  const date = Date.parse(raw);
  if (Number.isNaN(date)) {
    return undefined;
  }
  return Math.min(Math.max(date - now, 0), maxDelayMs);
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/** Error thrown for non-2xx responses, timeouts, aborts or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Transport shared by every operation of one Azure management API. */
export class ManagementClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;
  private tokenFlight: Promise<string> | null = null;
  private tokenGeneration = 0;

  constructor(options: OrchidClientOptions = {}, defaults: ClientDefaults) {
    this.baseUrl = options.baseUrl ?? defaults.baseUrl;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? defaults.apiVersion;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (!/^https?:$/.test(base.protocol)) {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw new Error("Base URL must not contain credentials");
    }
    assertSafeTemplate(pathTemplate);
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const prefix = `${base.origin}${base.pathname.replace(/\/+$/, "")}`;
    const url = new URL(`${prefix}${resolved}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, `${value}`);
      }
    }
    return url;
  }

  /**
   * Resolve the bearer token, single-flighting concurrent OAuth refreshes so a
   * burst of parallel requests performs at most one refresh per generation.
   */
  private resolveToken(): Promise<string> | undefined {
    const source = this.accessToken;
    if (source === undefined) {
      return undefined;
    }
    if (typeof source === "string") {
      return Promise.resolve(source);
    }
    if (this.tokenFlight === null) {
      const flight: Promise<string> = Promise.resolve()
        .then(() => source())
        .then((token) => token)
        .catch((error: unknown) => {
          if (this.tokenFlight === flight) {
            this.tokenFlight = null;
          }
          throw error;
        });
      this.tokenFlight = flight;
    }
    return this.tokenFlight;
  }

  /** Drop the cached token so the next request triggers a fresh OAuth refresh. */
  private invalidateToken(): void {
    this.tokenFlight = null;
    this.tokenGeneration += 1;
  }

  private retryDelay(retryAfter: string | null, attempt: number): number {
    const parsed = parseRetryAfter(retryAfter, this.maxDelayMs);
    if (parsed !== undefined) {
      return parsed;
    }
    return Math.min(this.baseDelayMs * attempt, this.maxDelayMs);
  }

  /** Issue one operation with timeout, abort forwarding and bounded retries. */
  async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    o: RequestOptions,
    query: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, { ...query, "api-version": o.apiVersion ?? this.apiVersion });
    const payload = body === undefined ? undefined : sanitizeJsonBody(body);
    let attempt = 0;
    let refreshed = false;
    for (;;) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forward = (): void => controller.abort();
      o.signal?.addEventListener("abort", forward, { once: true });
      try {
        if (o.signal?.aborted) {
          throw new ApiError("Request aborted", 0, undefined);
        }
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const generation = this.tokenGeneration;
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.status);
        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && !refreshed && typeof this.accessToken === "function") {
          refreshed = true;
          if (generation === this.tokenGeneration) {
            this.invalidateToken();
          }
          continue;
        }
        const retryable = RETRYABLE_STATUS.has(response.status) || response.status >= 500;
        if (!retryable || attempt >= this.maxRetries) {
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
        }
        attempt += 1;
        await sleep(this.retryDelay(response.headers.get("Retry-After"), attempt), o.signal);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (timedOut) {
          throw new ApiError(`Request timed out after ${this.timeoutMs}ms`, 408, undefined);
        }
        if (o.signal?.aborted) {
          throw new ApiError("Request aborted", 0, undefined);
        }
        if (attempt >= this.maxRetries) {
          throw redactError(error);
        }
        attempt += 1;
        await sleep(Math.min(this.baseDelayMs * attempt, this.maxDelayMs), o.signal);
      } finally {
        clearTimeout(timer);
        o.signal?.removeEventListener("abort", forward);
      }
    }
  }
}
