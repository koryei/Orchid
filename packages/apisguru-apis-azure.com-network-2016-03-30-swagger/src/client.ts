/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (`apisguru-apis-azure.com-network-2016-03-30-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every untrusted input (base URL, path parameter, query key, header, body) is
 * validated or neutralised before it can reach a request.
 */
import {
  DEFAULT_JSON_BOUNDS,
  SingleFlight,
  encodeSegmentValue,
  isBlockedKey,
  isBoundedJson,
  parseBaseUrl,
  redactSecrets,
  sanitizeHeader,
} from "./security";
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";

export { SDK_ENDPOINTS, type EndpointSpec };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path or query parameter. */
export type ParamValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload sent as a request body. */
export type JsonBody = Record<string, unknown> | readonly unknown[];

/** Refreshes an expired OAuth access token; concurrent callers share one call. */
export type TokenRefresher = () => Promise<string>;

/** Per-call options shared by every generated method. */
export interface RequestOptions {
  /** Query-string parameters (`api-version`, `$expand`, `domainNameLabel`, ...). */
  query?: Record<string, ParamValue>;
  /** JSON request body for `PUT`, `POST` and `PATCH` operations. */
  body?: JsonBody;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller abort signal forwarded to the request. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription id substituted into `{subscriptionId}` path parameters. */
  subscriptionId?: string;
  /** Default `api-version` query parameter (default `2016-03-30`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Single-flight OAuth refresher invoked once per 401 burst. */
  refreshAccessToken?: TokenRefresher;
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

/** Error thrown when an attempt runs past `timeoutMs` or the caller aborts. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;
  readonly abortedByCaller: boolean;

  constructor(timeoutMs: number, abortedByCaller: boolean) {
    super(abortedByCaller ? "Request aborted" : `Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
    this.abortedByCaller = abortedByCaller;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2016-03-30";
const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_BASE_DELAY_MS = 50;
const MAX_RETRY_DELAY_MS = 2_000;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PLACEHOLDER = /\{([^{}]+)\}/g;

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
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function toParamString(value: ParamValue): string {
  if (value === null || value === undefined) return "";
  return String(value);
}

/**
 * Fill `{name}` placeholders from `params`, percent-encoding every value.
 * Hostile values (traversal, CRLF, NUL) are refused by
 * {@link encodeSegmentValue} before they reach the URL.
 */
function fillPath(template: string, params: Record<string, ParamValue>): string {
  return template.replace(PLACEHOLDER, (_match, rawName: string) => {
    const name = rawName.trim();
    if (isBlockedKey(name)) {
      throw new Error("Invalid path parameter name");
    }
    const value = params[name];
    if (value === null || value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeSegmentValue(toParamString(value));
  });
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
}

/**
 * Typed client for the Azure Network Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const networks = await client.call("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string | undefined;
  readonly apiVersion: string;
  private accessToken: string | undefined;
  private readonly refreshAccessToken: TokenRefresher | undefined;
  private readonly refreshFlight: SingleFlight<string> | null;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const origin = parseBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = origin.toString().replace(/\/$/, "");
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.refreshAccessToken = options.refreshAccessToken;
    this.refreshFlight =
      options.refreshAccessToken === undefined ? null : new SingleFlight(options.refreshAccessToken);
    this.headers = { ...(options.headers ?? {}) };
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.baseDelayMs = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Current bearer token (updated in place after a refresh). */
  get token(): string | undefined {
    return this.accessToken;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, ParamValue>): URL {
    if (/[\r\n\0]/.test(path)) {
      throw new Error("Invalid control character in request path");
    }
    const base = parseBaseUrl(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.toString().replace(/\/$/, "")}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isBlockedKey(key)) continue;
      const text = toParamString(value);
      if (value !== undefined && value !== null && value !== "" && !/[\r\n\0]/.test(text)) {
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Escape a single path segment (empty or hostile input is rejected). */
  segment(value: string): string {
    return encodeSegmentValue(value);
  }

  /** True when `method` and `path` are one of the 90 SDK operations. */
  isKnownEndpoint(method: string, path: string): boolean {
    const upper = method.toUpperCase();
    return SDK_ENDPOINTS.some((entry) => entry.method === upper && entry.path === path);
  }

  /**
   * Invoke any operation by method and OpenAPI path template.
   * `{param}` placeholders are filled from `pathParams` (or the constructor
   * `subscriptionId` for `{subscriptionId}`) and strictly percent-encoded.
   */
  async call(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, ParamValue> = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    if (options.signal?.aborted === true) {
      throw new TimeoutError(this.timeoutMs, true);
    }
    const merged: Record<string, ParamValue> = { subscriptionId: this.subscriptionId, ...pathParams };
    const path = fillPath(pathTemplate, merged);
    const query: Record<string, ParamValue> = { "api-version": this.apiVersion, ...options.query };
    return this.request(method.toUpperCase(), path, query, options);
  }

  private redact(text: string): string {
    return redactSecrets(text, [this.accessToken]);
  }

  /** Single-flight refresh; every concurrent 401 caller waits on one promise. */
  private refreshToken(): Promise<void> {
    if (this.refreshFlight === null) return Promise.resolve();
    return this.refreshFlight.run().then((token) => {
      if (typeof token === "string" && token.length > 0) {
        this.accessToken = token;
      }
    });
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, ParamValue>,
    options: RequestOptions
  ): Promise<unknown> {
    if (options.body !== undefined && !isBoundedJson(options.body, DEFAULT_JSON_BOUNDS)) {
      throw new Error("Request body rejected: exceeds JSON depth, node or size limits");
    }
    const url = this.buildUrl(path, query);
    let retries = 0;
    let refreshed = false;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeader(key, value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeader(key, value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeader("authorization", this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (controller.signal.aborted || options.signal?.aborted === true) {
          throw new TimeoutError(this.timeoutMs, options.signal?.aborted === true);
        }
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (response.status === 401 && !refreshed && this.refreshFlight !== null) {
          refreshed = true;
          await this.refreshToken();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && retries < this.maxRetries) {
          retries += 1;
          await sleep(this.retryDelay(response, retries - 1));
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        const aborted = controller.signal.aborted || options.signal?.aborted === true;
        if (aborted || error instanceof TimeoutError || isAbortError(error)) {
          if (options.signal?.aborted === true) {
            throw new TimeoutError(this.timeoutMs, true);
          }
          if (retries < this.maxRetries) {
            retries += 1;
            await sleep(this.baseDelayMs * retries);
            continue;
          }
          if (aborted || error instanceof TimeoutError) {
            throw new TimeoutError(this.timeoutMs, false);
          }
          throw error;
        }
        if (retries < this.maxRetries) {
          retries += 1;
          await sleep(this.baseDelayMs * retries);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const raw = response.headers.get("Retry-After");
    const seconds = raw === null ? Number.NaN : Number(raw.trim());
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
