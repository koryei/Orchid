/**
 * Zero-dependency TypeScript SDK for the Azure Subscription Client API
 * (`apisguru-apis-azure.com-resources-subscriptions-2019-06-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Resources/operations", operationId: "Operations_List" },
  { method: "GET", path: "/subscriptions", operationId: "Subscriptions_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}", operationId: "Subscriptions_Get" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/locations", operationId: "Subscriptions_ListLocations" },
  { method: "GET", path: "/tenants", operationId: "Tenants_List" },
];

/** API version defined by the OpenAPI document. */
export const API_VERSION = "2019-06-01";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Information about a tenant managing the subscription. */
export interface ManagedByTenant {
  readonly tenantId?: string;
}

/** Subscription policies. */
export interface SubscriptionPolicies {
  readonly locationPlacementId?: string;
  readonly quotaId?: string;
  readonly spendingLimit?: "On" | "Off" | "CurrentPeriodOff";
}

/** Subscription information. */
export interface Subscription {
  readonly authorizationSource?: string;
  readonly displayName?: string;
  readonly id?: string;
  readonly managedByTenants?: readonly ManagedByTenant[];
  readonly state?: "Enabled" | "Warned" | "PastDue" | "Disabled" | "Deleted";
  readonly subscriptionId?: string;
  readonly subscriptionPolicies?: SubscriptionPolicies;
  readonly tenantId?: string;
}

/** Subscription list operation response. */
export interface SubscriptionListResult {
  readonly nextLink: string;
  readonly value?: readonly Subscription[];
}

/** Location information. */
export interface Location {
  readonly displayName?: string;
  readonly id?: string;
  readonly latitude?: string;
  readonly longitude?: string;
  readonly name?: string;
  readonly subscriptionId?: string;
}

/** Location list operation response. */
export interface LocationListResult {
  readonly value?: readonly Location[];
}

/** Microsoft.Resources operation display metadata. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Microsoft.Resources operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result of the request to list Microsoft.Resources operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Tenant Id information. */
export interface TenantIdDescription {
  readonly id?: string;
  readonly tenantId?: string;
}

/** Tenant Ids information. */
export interface TenantListResult {
  readonly nextLink: string;
  readonly value?: readonly TenantIdDescription[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer access token sent as the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query value (default `2019-06-01`). */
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

/** Options shared by every paged list call. */
export interface ListOptions extends RequestOptions {
  /** Override the `api-version` query parameter for this call. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.subscriptionsGet}. */
export interface SubscriptionIdParams {
  subscriptionId: string;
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathSegment(segment: string): string {
  if (segment.length === 0) {
    throw new Error("Path segment must not be empty");
  }
  if (/[/\\?#\s]/.test(segment) || segment === "." || segment === "..") {
    throw new Error(`Invalid path segment: ${segment}`);
  }
  return encodeURIComponent(segment);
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
 * Typed client for the Azure Subscription Client API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const tenants = await client.tenantsList();
 */
export class OrchidClient {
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Resources/operations` — list available operations. */
  async operationsList(options: ListOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Resources/operations",
      { "api-version": options.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions` — get all subscriptions for a tenant. */
  async subscriptionsList(options: ListOptions = {}): Promise<SubscriptionListResult> {
    return this.request<SubscriptionListResult>(
      "GET",
      "/subscriptions",
      { "api-version": options.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}` — details about a specified subscription. */
  async subscriptionsGet(params: SubscriptionIdParams, options: ListOptions = {}): Promise<Subscription> {
    const id = sanitizePathSegment(params.subscriptionId);
    return this.request<Subscription>(
      "GET",
      `/subscriptions/${id}`,
      { "api-version": options.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/locations` — available geo-locations. */
  async subscriptionsListLocations(
    params: SubscriptionIdParams,
    options: ListOptions = {}
  ): Promise<LocationListResult> {
    const id = sanitizePathSegment(params.subscriptionId);
    return this.request<LocationListResult>(
      "GET",
      `/subscriptions/${id}/locations`,
      { "api-version": options.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /tenants` — tenants for your account. */
  async tenantsList(options: ListOptions = {}): Promise<TenantListResult> {
    return this.request<TenantListResult>("GET", "/tenants", { "api-version": options.apiVersion ?? this.apiVersion }, options);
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
        if (this.accessToken !== undefined) {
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
