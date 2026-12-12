/**
 * Generic, table-driven request engine for the Azure Resource Management SDK.
 *
 * One `RpRequest` row per OpenAPI operation drives both the SDK method table
 * and the MCP tool catalogue: the engine fills the path template, forwards the
 * OData query fields, adds bearer auth, and retries throttled or transient
 * responses with `Retry-After`-aware backoff.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  fillPath,
  headerName,
  headerValue,
  linkAbort,
  pathNames,
  redact,
  safePayload,
  safeQuery,
  sleep,
  type QueryValue,
} from "./guards";

export type { QueryValue } from "./guards";
export { fillPath, linkAbort, pathNames, safePath } from "./guards";

/** Minimal fetch signature the engine depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options accepted by {@link RpRequest}. */
export interface TransportOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default OAuth2 bearer token. */
  token?: string;
  /** Single-flight OAuth token source, shared across concurrent requests. */
  tokenProvider?: () => Promise<string>;
  /** Default `api-version` query value. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds. */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures. */
  maxRetries?: number;
  /** Base backoff delay in milliseconds. */
  baseDelayMs?: number;
  /** Injectable fetch implementation. */
  fetch?: FetchLike;
}

/** Per-call options accepted by {@link RpRequest#request}. */
export interface RequestSettings {
  path?: Record<string, unknown>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
  apiVersion?: string;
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
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;

/** One generic, retrying, origin-locked request engine. */
export class RpRequest {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private pendingToken: Promise<string> | null = null;

  constructor(options: TransportOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = (options as { subscriptionId?: string }).subscriptionId;
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.apiVersion = options.apiVersion ?? "2019-03-01";
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Credentials in base URL are not allowed");
    }
    const url = new URL(`${base}/${path.replace(/^\/+/, "")}`);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        safeQuery(key, String(value));
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Resolve the bearer token, sharing one in-flight refresh across callers. */
  resolveToken(): Promise<string | undefined> {
    if (this.token !== undefined) {
      return Promise.resolve(this.token);
    }
    if (this.tokenProvider === undefined) {
      return Promise.resolve(undefined);
    }
    if (this.pendingToken === null) {
      this.pendingToken = this.tokenProvider().then(
        (fresh) => {
          this.pendingToken = null;
          return fresh;
        },
        (error: unknown) => {
          this.pendingToken = null;
          throw error;
        }
      );
    }
    return this.pendingToken;
  }

  /** Default subscription id used when an operation omits it. */
  defaultSubscription(): string | undefined {
    return this.subscriptionId;
  }

  /** One generic request: path filling, query, auth, retries and timeouts. */
  async request<T>(method: string, template: string, options: RequestSettings = {}): Promise<T> {
    const path = fillPath(template, options.path ?? {});
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...(options.query ?? {}) });
    const hasBody = options.body !== undefined;
    if (hasBody) {
      safePayload(options.body, 0);
    }
    const token = await this.resolveToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const detach = linkAbort(options.signal, controller);
      try {
        const headers: Record<string, string> = {};
        for (const [key, value] of Object.entries(this.headers)) {
          headers[headerName(key)] = headerValue(value);
        }
        headers["Accept"] = "application/json";
        if (token !== undefined) {
          headers["Authorization"] = `Bearer ${headerValue(token)}`;
        }
        if (hasBody) {
          headers["Content-Type"] = "application/json";
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) {
          init.body = JSON.stringify(options.body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown;
        try {
          parsed = text.length === 0 ? undefined : JSON.parse(text);
        } catch {
          if (response.ok) {
            throw new ApiError("Malformed JSON response", 200, text);
          }
          parsed = text;
        }

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS)
              : this.baseDelayMs * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(redact(`HTTP ${response.status} for ${method} ${path}`, token), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error && token !== undefined) {
          throw new Error(redact(error.message, token));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        detach();
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}
