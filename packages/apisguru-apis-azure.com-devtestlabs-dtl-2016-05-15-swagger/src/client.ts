/**
 * Zero-dependency TypeScript SDK for Microsoft Azure DevTest Labs
 * (`apisguru-apis-azure.com-devtestlabs-dtl-2016-05-15-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ENDPOINT_TABLE } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.map(
  ([method, path, operationId]): EndpointSpec => ({ method, path, operationId })
);

const OPERATIONS: ReadonlyMap<string, { method: string; path: string }> = new Map(
  ENDPOINT_TABLE.map(([method, path, operationId]) => [operationId, { method, path }])
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call arguments shared by every operation. */
export interface CallOptions {
  /** Values substituted into `{name}` path segments. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Extra headers for this call. */
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Constructor options for {@link DtlClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Value of the `api-version` query parameter (default `2016-05-15`). */
  apiVersion?: string;
  /** Extra headers merged into every request (for example an Authorization header). */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2016-05-15";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;
const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:/i;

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

/** Names of the `{placeholder}` segments of a path template. */
export function pathParamNames(path: string): string[] {
  return [...path.matchAll(PATH_PARAM)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

/**
 * Typed client for the Azure DevTest Labs REST API.
 *
 * @example
 * const client = new DtlClient({ headers: { Authorization: `Bearer ${token}` } });
 * const lab = await client.call("Labs_Get", {
 *   pathParams: { subscriptionId: "sub", resourceGroupName: "rg", name: "lab" },
 * });
 */
export class DtlClient {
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
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (path.startsWith("//") || ABSOLUTE_URL.test(path)) {
      throw new Error("Only same-origin relative paths are allowed");
    }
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

  /** Expand `{name}` segments of a path template, rejecting missing values. */
  expandPath(path: string, params: Record<string, string | number | boolean> = {}): string {
    return path.replace(PATH_PARAM, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
  }

  /** Invoke an operation by its OpenAPI `operationId`. */
  async call<T = unknown>(operationId: string, options: CallOptions = {}): Promise<T> {
    const operation = OPERATIONS.get(operationId);
    if (!operation) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(operation.method, operation.path, options);
  }

  /** Invoke any `(method, path template)` pair, for example `request("GET", "/providers/...")`. */
  async request<T = unknown>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const resolvedPath = this.expandPath(path, options.pathParams);
    const query: Record<string, QueryValue> = { ...options.query };
    if (this.apiVersion.length > 0 && query["api-version"] === undefined) {
      query["api-version"] = this.apiVersion;
    }
    const url = this.buildUrl(resolvedPath, query);
    const upperMethod = method.toUpperCase();
    const init: RequestInit = { method: upperMethod };
    if (options.body !== undefined) {
      init.body = JSON.stringify(options.body);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { ...init, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${resolvedPath}`, response.status, parsed);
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
    throw new Error(`Request failed: ${upperMethod} ${resolvedPath}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new DtlClient(options)`. */
export function createClient(options: ClientOptions = {}): DtlClient {
  return new DtlClient(options);
}
