/**
 * Zero-dependency TypeScript SDK for the Azure Deleted Web Apps API
 * (`apisguru-apis-azure.com-web-deletedwebapps-2018-02-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PATH_LIST_SITES = "/subscriptions/{subscriptionId}/providers/Microsoft.Web/deletedSites";
const PATH_LIST_BY_LOCATION = "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/deletedSites";
const PATH_GET_BY_LOCATION =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/deletedSites/{deletedSiteId}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PATH_LIST_SITES, operationId: "DeletedWebApps_List" },
  { method: "GET", path: PATH_LIST_BY_LOCATION, operationId: "DeletedWebApps_ListByLocation" },
  { method: "GET", path: PATH_GET_BY_LOCATION, operationId: "DeletedWebApps_GetDeletedWebAppByLocation" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ARM envelope shared by every Azure proxy-only resource. */
export interface ProxyResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly kind?: string;
}

/** Deleted site specific properties. */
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

/** A deleted app. */
export interface DeletedWebApp extends ProxyResource {
  readonly properties?: DeletedSiteProperties;
}

/** Collection of deleted apps. */
export interface DeletedWebAppCollection {
  readonly value: readonly DeletedWebApp[];
  readonly nextLink?: string;
}

/** Node of the nested App Service error tree. */
export interface ErrorEntity {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly ErrorEntity[];
  readonly innererror?: string;
}

/** App Service error response envelope. */
export interface ErrorResponse {
  readonly error?: ErrorEntity;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value (default `2018-02-01`). */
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
  signal?: AbortSignal;
}

/** Parameters shared by every operation of this API. */
export interface SubscriptionParams {
  /** Your Azure subscription ID (GUID-formatted string). */
  subscriptionId: string;
  /** Overrides the client level `api-version`. */
  apiVersion?: string;
}

/** Parameters of `DeletedWebApps_ListByLocation`. */
export interface LocationParams extends SubscriptionParams {
  /** Azure location name, e.g. `West US 2`. */
  location: string;
}

/** Parameters of `DeletedWebApps_GetDeletedWebAppByLocation`. */
export interface DeletedSiteParams extends LocationParams {
  /** The numeric ID of the deleted app, e.g. `12345`. */
  deletedSiteId: string;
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
const DEFAULT_API_VERSION = "2018-02-01";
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

/** Replace every `{name}` placeholder with its URL-encoded value. */
export function fillPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = values[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Deleted Web Apps API.
 *
 * @example
 * const client = new OrchidClient();
 * const sites = await client.listDeletedSites({ subscriptionId: "0000" });
 */
export class OrchidClient {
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
    this.timeoutMs = options.timeoutMs ?? 15_000;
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
  async listDeletedSites(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<DeletedWebAppCollection> {
    const path = fillPath(PATH_LIST_SITES, { subscriptionId: params.subscriptionId });
    return this.request<DeletedWebAppCollection>(path, params.apiVersion, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/deletedSites` */
  async listDeletedSitesByLocation(
    params: LocationParams,
    options: RequestOptions = {}
  ): Promise<DeletedWebAppCollection> {
    const path = fillPath(PATH_LIST_BY_LOCATION, {
      subscriptionId: params.subscriptionId,
      location: params.location,
    });
    return this.request<DeletedWebAppCollection>(path, params.apiVersion, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/deletedSites/{deletedSiteId}` */
  async getDeletedWebAppByLocation(
    params: DeletedSiteParams,
    options: RequestOptions = {}
  ): Promise<DeletedWebApp> {
    const path = fillPath(PATH_GET_BY_LOCATION, {
      subscriptionId: params.subscriptionId,
      location: params.location,
      deletedSiteId: params.deletedSiteId,
    });
    return this.request<DeletedWebApp>(path, params.apiVersion, options);
  }

  private async request<T>(
    path: string,
    apiVersion: string | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": apiVersion ?? this.apiVersion });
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

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: GET ${path}`);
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
