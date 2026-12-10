/**
 * Zero-dependency TypeScript SDK for the GitHub Enterprise Server 3.4 REST API
 * (`apisguru-apis-github.com-ghes-3.4-1.1.4-openapi`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  ENDPOINT_TABLE,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  findEndpoint,
  operationIdFor,
  type EndpointSpec,
} from "./endpoints";

export {
  ENDPOINT_TABLE,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  findEndpoint,
  operationIdFor,
  type EndpointSpec,
};

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path template values, keyed by the placeholder name without braces. */
export type PathParams = Record<string, string | number>;

/** Per-call options shared by every endpoint wrapper. */
export interface RequestParams {
  /** Values substituted into `{placeholders}` of the endpoint path. */
  path?: PathParams;
  /** Query-string parameters; `undefined` and empty strings are dropped. */
  query?: Record<string, QueryValue>;
  /** JSON request body (serialised with `JSON.stringify`). */
  body?: unknown;
  /** Raw request body; takes precedence over {@link RequestParams.body}. */
  rawBody?: string;
  /** Media type of the request body (default `application/json`). */
  contentType?: string;
  /** Extra headers merged into the request. */
  headers?: Record<string, string>;
  /** Caller abort signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.github.com`. */
  baseUrl?: string;
  /** Personal access token or installation token sent as a bearer token. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/** Default API root of github.com; GitHub Enterprise Server uses `<host>/api/v3`. */
export const DEFAULT_BASE_URL = "https://api.github.com";

/** API version header recommended by the GitHub REST API. */
export const API_VERSION = "2022-11-28";

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PLACEHOLDER = /\{([^}]+)\}/g;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the GitHub REST API covering every operation of the
 * OpenAPI document through {@link SDK_ENDPOINTS}.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.GITHUB_TOKEN });
 * const repos = await client.call("getUserRepos", { path: { username: "octocat" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Builds a same-origin URL for an endpoint path template. */
  buildUrl(
    path: string,
    pathParams?: PathParams,
    query?: Record<string, QueryValue>
  ): URL {
    const filled = path.replace(PLACEHOLDER, (_match, name: string) => {
      const value = pathParams?.[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const relative = filled.startsWith("/") ? filled.slice(1) : filled;
    const url = new URL(relative, `${base.origin}${base.pathname.replace(/\/$/, "")}/`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Looks up an endpoint by its derived operation id. */
  endpoint(operationId: string): EndpointSpec | undefined {
    return findEndpoint(operationId);
  }

  /** Invokes an operation by id, e.g. `client.call("getRepos", { path: { owner, repo } })`. */
  call<T = unknown>(operationId: string, params: RequestParams = {}): Promise<T> {
    const endpoint = findEndpoint(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, params);
  }

  /** Low-level transport for any (method, path template) pair. */
  async request<T = unknown>(
    method: string,
    path: string,
    params: RequestParams = {}
  ): Promise<T> {
    const url = this.buildUrl(path, params.path, params.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (params.signal?.aborted === true) {
        controller.abort();
      }
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/vnd.github+json");
        headers.set("X-GitHub-Api-Version", API_VERSION);
        if (this.token !== undefined && this.token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        for (const [key, value] of Object.entries(params.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }

        let body: string | undefined;
        if (params.rawBody !== undefined) {
          body = params.rawBody;
        } else if (params.body !== undefined) {
          body = JSON.stringify(params.body);
          headers.set("Content-Type", params.contentType ?? "application/json");
        } else if (params.contentType !== undefined) {
          headers.set("Content-Type", params.contentType);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /**
   * Walks a paginated list endpoint, following the `Link: rel="next"` header.
   *
   * @param operationId A list operation, e.g. `listRepos`.
   * @param params Query parameters of the first page.
   * @param maxPages Safety bound (default 10).
   */
  async *paginate<T = unknown>(
    operationId: string,
    params: RequestParams = {},
    maxPages = 10
  ): AsyncGenerator<T> {
    const endpoint = findEndpoint(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    let url: URL | null = this.buildUrl(endpoint.path, params.path, params.query);
    let page = 0;
    while (url !== null && page < maxPages) {
      const response = await this.fetchFn(url, {
        method: endpoint.method,
        headers: this.requestHeaders(params.headers),
      });
      const text = await response.text();
      const parsed = parseBody(text, response.ok);
      if (!response.ok) {
        throw new ApiError(
          `HTTP ${response.status} for ${endpoint.method} ${endpoint.path}`,
          response.status,
          parsed
        );
      }
      yield parsed as T;
      page += 1;
      const next = /<([^>]+)>;\s*rel="next"/.exec(response.headers.get("Link") ?? "");
      url = next?.[1] === undefined ? null : new URL(next[1]);
    }
  }

  private requestHeaders(extra?: Record<string, string>): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/vnd.github+json");
    if (this.token !== undefined && this.token.length > 0) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
    }
    for (const [key, value] of Object.entries(extra ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
