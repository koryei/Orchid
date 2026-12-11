/**
 * Zero-dependency TypeScript SDK for the Azure API Management REST API
 * (api-version 2021-01-01-preview).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described once in `./endpoints` and dispatched through a
 * single generic request function.
 */
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";

export { SDK_ENDPOINTS };
export type { EndpointSpec };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path template parameters, keyed by the `{name}` placeholders of a path. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Per-call options accepted by {@link ApiManagementClient.request}. */
export interface CallOptions {
  /** Values for the `{placeholder}` segments of the path. */
  pathParams?: PathParams;
  /** Query-string parameters (e.g. `$filter`, `$top`, `api-version`). */
  query?: Readonly<Record<string, QueryValue>>;
  /** Request body, serialized as JSON when defined. */
  body?: unknown;
  /** Extra request headers (e.g. `If-Match`, `If-None-Match`). */
  headers?: Readonly<Record<string, string>>;
  /** Caller aborts the request. */
  signal?: AbortSignal;
}

/** Constructor options for {@link ApiManagementClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Value sent as `api-version` unless the call provides one. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Readonly<Record<string, string>>;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2021-01-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PLACEHOLDER = /\{([^}]+)\}/g;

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

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (!contentType.includes("json")) {
    return text;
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

/**
 * Typed client for the Azure API Management REST API.
 *
 * @example
 * const client = new ApiManagementClient();
 * const apis = await client.call("Api_ListByService", {
 *   pathParams: { subscriptionId: "s", resourceGroupName: "rg", serviceName: "svc" },
 * });
 */
export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: PathParams = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const [template, inlineQuery] = path.split("?");
    const resolved = (template ?? "").replace(PATH_PLACEHOLDER, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined || value === null || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    if (PATH_PLACEHOLDER.test(resolved)) {
      PATH_PLACEHOLDER.lastIndex = 0;
      throw new Error(`Unresolved path parameter in ${path}`);
    }
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (inlineQuery) {
      for (const [key, value] of new URLSearchParams(inlineQuery)) {
        url.searchParams.set(key, value);
      }
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (!url.searchParams.has("api-version")) {
      url.searchParams.set("api-version", this.apiVersion);
    }
    return url;
  }

  /** Look up an operation by its OpenAPI `operationId`. */
  endpoint(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return found;
  }

  /** Dispatch the operation identified by its OpenAPI `operationId`. */
  async call<T = unknown>(operationId: string, options: CallOptions = {}): Promise<T> {
    const spec = this.endpoint(operationId);
    return this.request<T>(spec.method, spec.path, options);
  }

  /** Generic request against an arbitrary path of this service. */
  async request<T = unknown>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.pathParams, options.query);
    const verb = method.toUpperCase();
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
        const init: RequestInit = { method: verb, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.headers.get("content-type") ?? "", response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${verb} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${verb} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ApiManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
