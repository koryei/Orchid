/**
 * Hardened zero-dependency HTTP core for the Azure Batch Management SDK.
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`) and
 * treats every caller-supplied value as hostile: path segments, query names,
 * header values, JSON bodies and bearer tokens are all validated, neutralised
 * or redacted before they can reach the network or an error message.
 */
import {
  assertSafeValue,
  hasControlChars,
  isForbiddenKey,
  isUnsafePathSegment,
  redact,
  redactValue,
} from "./security";
import type { ClientOptions, FetchLike, QueryValue, RequestOptions, SendRequest } from "./types";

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

/** HTTP methods this SDK is willing to send. */
const ALLOWED_METHODS: ReadonlySet<string> = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
/** Status codes worth retrying. */
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);
/** Response header carrying the server-requested backoff. */
const RETRY_AFTER = "Retry-After";
/** Default ARM origin. */
export const DEFAULT_BASE_URL = "https://management.azure.com";
/** Default Batch management API version. */
export const DEFAULT_API_VERSION = "2018-12-01";
/** Hard ceiling for a server-provided Retry-After delay. */
const MAX_RETRY_DELAY_MS = 2_000;
/** Longest accepted query parameter name. */
const MAX_QUERY_KEY = 128;

/** Options accepted by a single low-level call. */
export interface CallOptions {
  apiVersion?: string;
  query?: Record<string, QueryValue>;
  headers?: Record<string, string>;
  body?: unknown;
  signal?: AbortSignal;
}

/** Reject control characters so a header can never be split. */
export function safeHeader(value: string): string {
  if (hasControlChars(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject a hostile query parameter name. */
export function safeQueryKey(key: string): string {
  if (isForbiddenKey(key) || hasControlChars(key) || key.length > MAX_QUERY_KEY) {
    throw new Error(`Unsafe query parameter name: ${redact(key)}`);
  }
  return key;
}

/** Validate and percent-encode one path segment. */
export function safePathSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (isUnsafePathSegment(raw)) {
    throw new Error(`Unsafe path parameter: ${redact(raw)}`);
  }
  return encodeURIComponent(raw);
}

/** Drop empty query values so URLs stay canonical. */
function compact(query: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      out[safeQueryKey(key)] = value;
    }
  }
  return out;
}

/** Build `If-Match` / `If-None-Match` headers from optional ETags. */
export function etags(ifMatch?: string, ifNoneMatch?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (ifMatch !== undefined) {
    out["If-Match"] = ifMatch;
  }
  if (ifNoneMatch !== undefined) {
    out["If-None-Match"] = ifNoneMatch;
  }
  return out;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Parse a response body, scrubbing credentials from anything that is kept.
 *
 * A body that is empty or only whitespace (a `204`, a `304`, or a `200` with a
 * blank payload) is treated as "no content" rather than as malformed JSON.
 */
function parseBody(text: string, ok: boolean, secrets: readonly string[]): unknown {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  try {
    return redactValue(JSON.parse(trimmed), secrets);
  } catch {
    const clean = redact(text, secrets);
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, clean);
    }
    return clean;
  }
}

/**
 * Resolve a token supplier exactly once for concurrent callers.
 *
 * Sharing the in-flight promise collapses an N-way refresh race into a single
 * refresh; a rejected refresh is dropped from the cache so the next caller can
 * retry instead of inheriting a permanently rejected promise.
 */
function resolveToken(supplier: () => Promise<string | undefined> | string | undefined): Promise<string | undefined> {
  return Promise.resolve(supplier()).then((value) => (value === undefined ? undefined : value));
}

/** Delay requested by a `Retry-After` header, in milliseconds (0 when absent). */
function retryAfterMs(value: string | null, now: number): number {
  if (value === null || value.trim().length === 0) {
    return 0;
  }
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1_000;
  }
  const date = Date.parse(value);
  if (Number.isNaN(date)) {
    return 0;
  }
  return Math.max(0, date - now);
}

/**
 * Run one attempt, racing the transport against a timeout and the caller's
 * abort signal.
 *
 * The race is what makes the timeout real: even a `fetch` implementation that
 * ignores its `AbortSignal` (or a mock that never settles) can no longer hang
 * the caller, and the timer is always cleared.
 */
async function attempt(
  fetchFn: FetchLike,
  url: URL,
  init: RequestInit,
  controller: AbortController,
  timeoutMs: number,
  signal: AbortSignal | undefined
): Promise<Response> {
  if (signal?.aborted === true) {
    throw new Error("Request aborted by caller");
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;
  const guards: Promise<never>[] = [
    new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error(`Request timed out after ${timeoutMs}ms`));
      }, timeoutMs);
    }),
  ];
  if (signal !== undefined) {
    guards.push(
      new Promise<never>((_resolve, reject) => {
        onAbort = () => {
          controller.abort();
          reject(new Error("Request aborted by caller"));
        };
        signal.addEventListener("abort", onAbort, { once: true });
      })
    );
  }
  try {
    return await Promise.race([fetchFn(url, init), ...guards]);
  } finally {
    clearTimeout(timer);
    if (onAbort !== undefined) {
      signal?.removeEventListener("abort", onAbort);
    }
  }
}

/**
 * Shared HTTP core: URL construction, auth, retries and sanitised errors.
 */
export class HttpCore {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly token: ClientOptions["token"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private pendingToken: Promise<string | undefined> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path template.
   *
   * A path parameter containing a traversal sequence (raw, percent-encoded or
   * double-encoded), a slash, a backslash, a scheme separator or a control
   * character is rejected outright, and the resolved URL is re-checked so it
   * can never leave the configured origin or base path.
   */
  buildUrl(
    template: string,
    pathParams: Record<string, string | number | boolean> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (!template.startsWith("/") || template.includes("\\") || template.includes("..") || hasControlChars(template)) {
      throw new Error("Unsafe path template");
    }
    const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const raw = pathParams[key] ?? (key === "subscriptionId" ? this.subscriptionId : undefined);
      if (raw === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return safePathSegment(raw);
    });
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${resolved}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (prefix !== "" && !url.pathname.startsWith(`${prefix}/`)) {
      throw new Error("URL path escaped the base prefix (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(compact(query))) {
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /**
   * Resolve the bearer token.
   *
   * Concurrent callers share one in-flight promise, so N parallel requests
   * trigger exactly one credential refresh instead of an N-way refresh race.
   * A rejected refresh is never cached, so the next caller retries cleanly.
   */
  async authHeader(): Promise<string | undefined> {
    const token = this.token;
    if (token === undefined) {
      return undefined;
    }
    if (typeof token === "string") {
      return `Bearer ${token}`;
    }
    if (this.pendingToken === undefined) {
      this.pendingToken = resolveToken(token).finally(() => {
        this.pendingToken = undefined;
      });
    }
    const value = await this.pendingToken;
    return value === undefined ? undefined : `Bearer ${value}`;
  }

  /** Execute any operation by method/path template. */
  async send<T = unknown>(request: SendRequest): Promise<T> {
    const query: Record<string, QueryValue> = { ...request.query };
    if (query["api-version"] === undefined) {
      query["api-version"] = this.apiVersion;
    }
    return this.request<T>(
      request.method,
      request.path,
      request.pathParams ?? {},
      query,
      request.body,
      request.headers,
      request.signal
    );
  }

  /** Execute one operation with a query object. */
  call<T>(method: string, path: string, pathParams: Record<string, string>, options: CallOptions): Promise<T> {
    const query: Record<string, QueryValue> = { ...options.query, "api-version": options.apiVersion ?? this.apiVersion };
    return this.request<T>(method, path, pathParams, query, options.body, options.headers, options.signal);
  }

  /** Execute one operation with retries, timeouts and sanitised errors. */
  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string | number | boolean>,
    query: Record<string, QueryValue>,
    body: unknown,
    headers: Record<string, string> | undefined,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const verb = method.toUpperCase();
    if (!ALLOWED_METHODS.has(verb)) {
      throw new Error(`Unsupported HTTP method: ${redact(verb)}`);
    }
    if (body !== undefined) {
      assertSafeValue(body, "request body");
    }
    const url = this.buildUrl(path, pathParams, query);
    const merged = new Map<string, string>();
    for (const [key, value] of Object.entries({ ...this.headers, ...headers })) {
      merged.set(safeHeader(key), safeHeader(value));
    }
    const authorization = await this.authHeader();
    const secrets: readonly string[] = authorization === undefined ? [] : [authorization.replace(/^Bearer\s+/i, "")];

    for (let attemptIndex = 0; ; attemptIndex += 1) {
      const controller = new AbortController();
      try {
        const requestHeaders = new Headers();
        for (const [key, value] of merged) {
          requestHeaders.set(key, value);
        }
        if (authorization) {
          requestHeaders.set("Authorization", safeHeader(authorization));
        }
        requestHeaders.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          requestHeaders.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }
        const init: RequestInit = { method: verb, headers: requestHeaders, body: payload, signal: controller.signal };
        const response = await attempt(this.fetchFn, url, init, controller, this.timeoutMs, signal);
        const parsed = parseBody(await response.text(), response.ok, secrets);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attemptIndex < this.maxRetries) {
          await sleep(this.retryDelay(response, attemptIndex));
          continue;
        }
        throw new ApiError(redact(`HTTP ${response.status} for ${verb} ${path}`, secrets), response.status, parsed);
      } catch (error) {
        const aborted = signal?.aborted === true || controller.signal.aborted;
        if (error instanceof ApiError || aborted || attemptIndex >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attemptIndex + 1));
      }
    }
  }

  /** Honour a server-provided Retry-After, bounded by {@link MAX_RETRY_DELAY_MS}. */
  private retryDelay(response: Response, attemptIndex: number): number {
    const requested = retryAfterMs(response.headers.get(RETRY_AFTER), Date.now());
    if (requested > 0) {
      return Math.min(requested, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attemptIndex + 1);
  }
}

/** Re-exported for callers that only need the per-call options type. */
export type { RequestOptions };
