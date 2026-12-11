/**
 * Zero-dependency TypeScript SDK for the Azure Cosmos DB Resource Provider REST API
 * (`apisguru-apis-azure.com-cosmos-db-2015-11-06-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every OpenAPI operation is described once as a row of {@link ENDPOINT_TABLE}
 * and driven through a single generic request function.
 */
import { ENDPOINT_TABLE, pathParamNames, type EndpointSpec } from "./endpoints/index";

export type { EndpointSpec } from "./endpoints/index";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE;

/** The API version sent as the required `api-version` query parameter. */
export const API_VERSION = "2015-11-06";

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter values, keyed by OpenAPI placeholder name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Constructor options for {@link CosmosDbClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** API version override, defaults to {@link API_VERSION}. */
  apiVersion?: string;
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
  /** Query-string parameters such as `$filter`. */
  query?: Readonly<Record<string, QueryValue>>;
  /** JSON request body. */
  body?: unknown;
  /** Extra headers for this call only. */
  headers?: Readonly<Record<string, string>>;
  /** Abort signal forwarded to the underlying fetch. */
  signal?: AbortSignal;
}

/** Parameters accepted by {@link CosmosDbClient.request}. */
export interface CallOptions extends RequestOptions {
  /** Values substituted into `{placeholder}` segments of the path. */
  pathParams?: PathParams;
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure Cosmos DB Resource Provider REST API.
 *
 * @example
 * const client = new CosmosDbClient({ accessToken: process.env.AZURE_TOKEN });
 * const account = await client.call("GET", "/subscriptions/{subscriptionId}/.../{accountName}", {
 *   pathParams: { subscriptionId: "subid", resourceGroupName: "rg1", accountName: "ddb1" },
 * });
 */
export class CosmosDbClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Substitute `{placeholder}` segments, rejecting unknown or unsafe values. */
  resolvePath(path: string, pathParams: PathParams = {}): string {
    const names = pathParamNames(path);
    let resolved = path;
    for (const name of names) {
      const value = pathParams[name];
      if (value === undefined || value === null || `${value}`.length === 0) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      const raw = String(value);
      if (/[/\\?#\u0000-\u001f]/.test(raw) || raw === "." || raw === "..") {
        throw new Error(`Invalid path parameter value for ${name}`);
      }
      resolved = resolved.split(`{${name}}`).join(encodeURIComponent(raw));
    }
    return resolved;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke one operation by method and (templated) path. */
  async call<T = unknown>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const resolved = this.resolvePath(path, options.pathParams);
    return this.request<T>(method, resolved, options);
  }

  /** Invoke an operation described by an {@link EndpointSpec} row. */
  async invoke<T = unknown>(endpoint: EndpointSpec, options: CallOptions = {}): Promise<T> {
    return this.call<T>(endpoint.method, endpoint.path, options);
  }

  private async request<T>(method: string, path: string, options: CallOptions): Promise<T> {
    const url = this.buildUrl(path, options.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (options.body !== undefined) {
          payload = JSON.stringify(options.body);
          headers.set("Content-Type", "application/json");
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new CosmosDbClient(options)`. */
export function createClient(options: ClientOptions = {}): CosmosDbClient {
  return new CosmosDbClient(options);
}

/** Look up an endpoint row by its OpenAPI operationId. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return ENDPOINT_TABLE.find((endpoint) => endpoint.operationId === operationId);
}
