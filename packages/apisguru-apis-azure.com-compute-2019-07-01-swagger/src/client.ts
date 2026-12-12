/**
 * Zero-dependency TypeScript SDK for the Azure Compute Management API
 * (`apisguru-apis-azure.com-compute-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";
import {
  SecurityError,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePathParam,
  assertSafeQueryEntry,
  createSingleFlight,
  redactSecrets,
  serializeJsonBody,
} from "./security";

export { SDK_ENDPOINTS };
export type { EndpointSpec };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Readonly<Record<string, string>>;

/** A generic Azure Compute resource payload. */
export interface ComputeResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: Record<string, unknown>;
  readonly [key: string]: unknown;
}

/** A paginated Azure list response (`{ value: [...], nextLink? }`). */
export interface ListResult<T = ComputeResource> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription id substituted into `{subscriptionId}` path parameters. */
  subscriptionId?: string;
  /** Azure AD bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** `api-version` query parameter (default `2019-07-01`). */
  apiVersion?: string;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Inject fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /**
   * Refresh callback for an expiring bearer token. Concurrent calls share one
   * in-flight refresh, so a refresh race cannot mint duplicate tokens.
   */
  refreshToken?: () => Promise<string>;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options shared by every generated operation method. */
export interface OperationOptions {
  /** Values for `{placeholder}` segments of the endpoint path. */
  path?: PathParams;
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Additional per-call headers. */
  headers?: Record<string, string>;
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
const DEFAULT_API_VERSION = "2019-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS = new Set<string>(["https:", "http:"]);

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
 * Typed client for the Azure Compute Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "0000", accessToken: "..." });
 * const vms = await client.virtualMachinesList({ path: { resourceGroupName: "rg" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly apiVersion: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refresh: (() => Promise<string>) | null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.refresh = options.refreshToken === undefined ? null : createSingleFlight(options.refreshToken);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    let url: URL;
    try {
      url = new URL(`${base}${relative}`);
    } catch {
      throw new SecurityError("Invalid request URL");
    }
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
      throw new SecurityError(`Unsupported protocol: ${url.protocol}`);
    }
    const baseUrl = new URL(base);
    if (url.origin !== baseUrl.origin || url.username !== "" || url.password !== "") {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        assertSafeQueryEntry(key, value);
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Expand `{placeholder}` segments, falling back to configured defaults. */
  expandPath(template: string, params: PathParams = {}): string {
    const merged: Record<string, string | undefined> = {
      subscriptionId: this.subscriptionId,
      ...params,
    };
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = merged[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter "${name}" for ${template}`);
      }
      assertSafePathParam(name, value);
      return encodeURIComponent(value);
    });
  }

  /** Resolve the bearer token, refreshing at most once across concurrent calls. */
  private async currentToken(): Promise<string | undefined> {
    if (this.refresh === null) {
      return this.accessToken;
    }
    this.accessToken = await this.refresh();
    return this.accessToken;
  }

  /** Execute one endpoint of the OpenAPI document. */
  async request<T = unknown>(
    method: string,
    template: string,
    options: OperationOptions = {}
  ): Promise<T> {
    const path = this.expandPath(template, options.path);
    const query: Record<string, QueryValue> = { "api-version": this.apiVersion, ...options.query };
    const url = this.buildUrl(path, query);
    const upper = method.toUpperCase();
    const body =
      options.body === undefined || upper === "GET" || upper === "HEAD"
        ? undefined
        : serializeJsonBody(options.body);
    const token = await this.currentToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(key, value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(key, value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${assertSafeHeaderValue("Authorization", token)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method: upper, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(redactSecrets(`HTTP ${response.status} for ${upper} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof SecurityError) {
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
    throw new Error(`Request failed: ${upper} ${path}`);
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

/** Look up the endpoint spec for an operation id. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
}
