/**
 * Zero-dependency TypeScript SDK for the Azure DeletedWebApps API
 * (`apisguru-apis-azure.com-web-deletedwebapps-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/deletedSites",
    operationId: "DeletedWebApps_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/deletedSites",
    operationId: "DeletedWebApps_ListByLocation",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/deletedSites/{deletedSiteId}",
    operationId: "DeletedWebApps_GetDeletedWebAppByLocation",
  },
];

/** Default API version pinned by the OpenAPI document (2019-08-01). */
export const API_VERSION = "2019-08-01";

/** Default service root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure proxy-only resource envelope shared by every deleted app. */
export interface AzureResource {
  readonly id?: string;
  readonly kind?: string;
  readonly name?: string;
  readonly type?: string;
}

/** DeletedSite specific properties of a deleted web app. */
export interface DeletedSiteProperties {
  readonly deletedSiteId?: number;
  readonly deletedSiteName?: string;
  readonly deletedTimestamp?: string;
  readonly geoRegionName?: string;
  readonly kind?: string;
  readonly resourceGroup?: string;
  readonly slot?: string;
  readonly subscription?: string;
}

/** A deleted app as returned by the DeletedWebApps operations. */
export interface DeletedWebApp extends AzureResource {
  readonly properties?: DeletedSiteProperties;
}

/** Pageable collection of deleted apps. */
export interface DeletedWebAppCollection {
  readonly value: readonly DeletedWebApp[];
  readonly nextLink?: string;
}

/** Standard App Service error payload. */
export interface AppServiceErrorDetail {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error model returned on non-2xx responses. */
export interface AppServiceErrorModel {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly innererror?: string;
  readonly details?: readonly AppServiceErrorDetail[];
}

/** App Service error response body. */
export interface AppServiceErrorResponse {
  readonly error?: AppServiceErrorModel;
}

/** Parameters accepted by {@link OrchidClient.listDeletedWebApps}. */
export interface ListDeletedWebAppsParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.listDeletedWebAppsByLocation}. */
export interface ListDeletedWebAppsByLocationParams {
  subscriptionId: string;
  location: string;
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.getDeletedWebAppByLocation}. */
export interface GetDeletedWebAppByLocationParams {
  subscriptionId: string;
  location: string;
  deletedSiteId: string;
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (defaults to 2019-08-01). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>` when provided. */
  accessToken?: string;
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

/** Per-call options. */
export interface RequestOptions {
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, label: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error(`${label} must not be empty`);
  }
  if (trimmed.includes("/") || trimmed.includes("..")) {
    throw new Error(`${label} contains an unsafe path sequence`);
  }
  return encodeURIComponent(trimmed);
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
 * Typed client for the Azure DeletedWebApps API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const apps = await client.listDeletedWebApps({ subscriptionId: "00000000-0000-0000-0000-000000000000" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/deletedSites` */
  async listDeletedWebApps(
    params: ListDeletedWebAppsParams,
    options: RequestOptions = {}
  ): Promise<DeletedWebAppCollection> {
    const sub = segment(params.subscriptionId, "subscriptionId");
    return this.request<DeletedWebAppCollection>(
      "GET",
      `/subscriptions/${sub}/providers/Microsoft.Web/deletedSites`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/deletedSites` */
  async listDeletedWebAppsByLocation(
    params: ListDeletedWebAppsByLocationParams,
    options: RequestOptions = {}
  ): Promise<DeletedWebAppCollection> {
    const sub = segment(params.subscriptionId, "subscriptionId");
    const location = segment(params.location, "location");
    return this.request<DeletedWebAppCollection>(
      "GET",
      `/subscriptions/${sub}/providers/Microsoft.Web/locations/${location}/deletedSites`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/deletedSites/{deletedSiteId}` */
  async getDeletedWebAppByLocation(
    params: GetDeletedWebAppByLocationParams,
    options: RequestOptions = {}
  ): Promise<DeletedWebApp> {
    const sub = segment(params.subscriptionId, "subscriptionId");
    const location = segment(params.location, "location");
    const siteId = segment(params.deletedSiteId, "deletedSiteId");
    return this.request<DeletedWebApp>(
      "GET",
      `/subscriptions/${sub}/providers/Microsoft.Web/locations/${location}/deletedSites/${siteId}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
