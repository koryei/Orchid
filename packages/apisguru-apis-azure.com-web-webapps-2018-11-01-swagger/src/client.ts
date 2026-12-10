/**
 * Zero-dependency TypeScript SDK for the Azure App Service WebApps API
 * (`2018-11-01`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Every operation of the OpenAPI document is reachable
 * through {@link OrchidClient.call} and is listed in {@link SDK_ENDPOINTS}.
 */
import { ENDPOINTS } from "./endpoints.generated";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Union of every operation id supported by this SDK. */
export type OperationId = (typeof ENDPOINTS)[number][2];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Scalar accepted as a path parameter. */
export type PathValue = string | number;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Azure Resource Manager endpoint. */
  baseUrl?: string;
  /** Default subscription id substituted for `{subscriptionId}` path parameters. */
  subscriptionId?: string;
  /** `api-version` query value (default `2018-11-01`). */
  apiVersion?: string;
  /** OAuth bearer token sent in the `Authorization` header. */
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

/** Parameters accepted by a single operation call. */
export interface CallParams {
  /** Values substituted into `{placeholder}` path segments. */
  path?: Record<string, PathValue | undefined>;
  /** Query-string parameters (undefined/null/empty values are dropped). */
  query?: Record<string, QueryValue>;
  /** JSON request body, serialized when defined. */
  body?: unknown;
  /** Per-call headers. */
  headers?: Record<string, string>;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2018-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function rejectUnsafeHeader(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function rejectUnsafeSegment(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in path parameter");
  }
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isJsonContentType(contentType: string): boolean {
  return contentType.includes("json");
}

/** Typed client for the Azure WebApps API. */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build an absolute, same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue | undefined> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams[name] ?? (name === "subscriptionId" ? this.subscriptionId : undefined);
      if (value === undefined || value === null || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(rejectUnsafeSegment(String(value)));
    });
    const url = new URL(`${this.baseUrl}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Look up the manifest entry for an operation id. */
  endpoint(operationId: OperationId): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${String(operationId)}`);
    }
    return found;
  }

  /** Invoke any OpenAPI operation by id. */
  async call<T = unknown>(operationId: OperationId, params: CallParams = {}): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(endpoint.method, endpoint.path, params);
  }

  /** Invoke an operation described by an explicit method and path template. */
  async request<T = unknown>(method: string, path: string, params: CallParams = {}): Promise<T> {
    const url = this.buildUrl(path, params.path, params.query);
    const body = params.body === undefined ? undefined : JSON.stringify(params.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers({ Accept: "application/json" });
        if (this.token) {
          headers.set("Authorization", `Bearer ${rejectUnsafeHeader(this.token)}`);
        }
        for (const [key, value] of Object.entries({ ...this.headers, ...params.headers })) {
          headers.set(key, rejectUnsafeHeader(value));
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const contentType = response.headers.get("Content-Type") ?? "";
        const parsed = this.decode(text, contentType, response.ok);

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
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /**
   * Iterate every page of a pageable operation, following the `nextLink`
   * property the service returns until it is exhausted.
   */
  async *paginate<T = unknown>(operationId: OperationId, params: CallParams = {}): AsyncGenerator<T> {
    let page = await this.call<{ value?: T[]; nextLink?: string }>(operationId, params);
    for (const item of page.value ?? []) {
      yield item;
    }
    let guard = 0;
    while (page.nextLink && guard < 1000) {
      guard += 1;
      const next = this.trustedLink(page.nextLink);
      page = await this.request<{ value?: T[]; nextLink?: string }>("GET", next.pathname + next.search);
      for (const item of page.value ?? []) {
        yield item;
      }
    }
  }

  /** Validate a service-provided `nextLink` against the configured origin. */
  private trustedLink(link: string): URL {
    const url = new URL(link, this.baseUrl);
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("Untrusted nextLink origin (SSRF blocked)");
    }
    return url;
  }

  private decode(text: string, contentType: string, ok: boolean): unknown {
    if (text.length === 0) {
      return undefined;
    }
    if (!isJsonContentType(contentType)) {
      return text;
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
