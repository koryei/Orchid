/**
 * Zero-dependency TypeScript SDK for the GitHub Enterprise Server REST API
 * (`apisguru-apis-github.com-ghes-3.8-1.1.4-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { parseBody } from "./body";
import { ENDPOINT_MANIFEST } from "./manifest";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function parseManifest(manifest: string): EndpointSpec[] {
  const endpoints: EndpointSpec[] = [];
  for (const line of manifest.split("\n")) {
    const space = line.indexOf(" ");
    const bar = line.indexOf("|", space + 1);
    if (space < 1 || bar < 0) continue;
    endpoints.push({
      method: line.slice(0, space),
      path: line.slice(space + 1, bar),
      operationId: line.slice(bar + 1),
    });
  }
  return endpoints;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = parseManifest(ENDPOINT_MANIFEST);

/** Endpoint lookup keyed by `operationId`. */
export const ENDPOINTS_BY_OPERATION: Readonly<Record<string, EndpointSpec>> = Object.fromEntries(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Parameters shared by every endpoint method. */
export interface RequestParams {
  /** Values substituted into `{placeholders}` of the endpoint path. */
  pathParams?: Record<string, string | number>;
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** JSON body, or a raw string for plain-text endpoints. */
  body?: unknown;
  /** Extra headers merged into this request only. */
  headers?: Record<string, string>;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** A generated method bound to one endpoint. */
export type EndpointMethod = (params?: RequestParams) => Promise<unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root. Defaults to `https://api.github.com`; GHES uses `https://HOSTNAME/api/v3`. */
  baseUrl?: string;
  /** Token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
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

const DEFAULT_BASE_URL = "https://api.github.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

/**
 * Typed client for the GitHub Enterprise Server REST API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.GITHUB_TOKEN });
 * const repo = await client.call("repos/get", { pathParams: { owner: "octocat", repo: "hello" } });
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
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Resolve `{placeholders}` in an endpoint path. */
  resolvePath(path: string, pathParams: Record<string, string | number> = {}): string {
    return path.replace(/\{([^{}]+)\}/g, (_match: string, name: string): string => {
      const value = pathParams[name];
      if (value === undefined || value === null) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
  }

  /** Low-level request used by every endpoint method. */
  async request<T = unknown>(method: string, path: string, params: RequestParams = {}): Promise<T> {
    const upperMethod = method.toUpperCase();
    const url = this.buildUrl(this.resolvePath(path, params.pathParams), params.query);
    const hasBody = params.body !== undefined && upperMethod !== "GET" && upperMethod !== "HEAD";

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(params.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.token !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${this.token}`);
        }
        if (!headers.has("Accept")) {
          headers.set("Accept", "application/vnd.github+json");
        }
        if (hasBody && !headers.has("Content-Type")) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method: upperMethod, headers, signal: controller.signal };
        if (hasBody) {
          init.body = typeof params.body === "string" ? params.body : JSON.stringify(params.body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text());

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${upperMethod} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /** Invoke an endpoint by its `operationId`. */
  call<T = unknown>(operationId: string, params: RequestParams = {}): Promise<T> {
    const endpoint = ENDPOINTS_BY_OPERATION[operationId];
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, params);
  }

  /** Every endpoint exposed as a bound method, keyed by `operationId`. */
  operations(): Record<string, EndpointMethod> {
    const methods: Record<string, EndpointMethod> = {};
    for (const endpoint of SDK_ENDPOINTS) {
      methods[endpoint.operationId] = (params: RequestParams = {}) =>
        this.request(endpoint.method, endpoint.path, params);
    }
    return methods;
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
