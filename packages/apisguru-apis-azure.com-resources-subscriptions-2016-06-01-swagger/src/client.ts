/**
 * Zero-dependency TypeScript SDK for the Azure Resource Manager subscription
 * API (`apisguru-apis-azure.com-resources-subscriptions-2016-06-01-swagger`).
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Subscription state values defined by the OpenAPI document. */
export type SubscriptionState = "Enabled" | "Warned" | "PastDue" | "Disabled" | "Deleted";

/** Spending limit values defined by the OpenAPI document. */
export type SpendingLimit = "On" | "Off" | "CurrentPeriodOff";

/** Subscription policies. */
export interface SubscriptionPolicies {
  readonly locationPlacementId?: string;
  readonly quotaId?: string;
  readonly spendingLimit?: SpendingLimit;
}

/** Subscription information. */
export interface Subscription {
  readonly authorizationSource?: string;
  readonly displayName?: string;
  readonly id?: string;
  readonly state?: SubscriptionState;
  readonly subscriptionId?: string;
  readonly subscriptionPolicies?: SubscriptionPolicies;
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

/** Microsoft.Resources operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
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
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API version query value, defaults to `2016-06-01`. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  token?: string;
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

/** Parameters shared by every operation (the OpenAPI `api-version` query). */
export interface RequestParams {
  apiVersion?: string;
}

/** Path parameters for operations on a single subscription. */
export interface SubscriptionParams extends RequestParams {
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
const DEFAULT_API_VERSION = "2016-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Resource Manager subscription API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const tenants = await client.listTenants();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /providers/Microsoft.Resources/operations` — list available REST API operations. */
  async listOperations(params: RequestParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "/providers/Microsoft.Resources/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions` — get all subscriptions for a tenant. */
  async listSubscriptions(params: RequestParams = {}, options: RequestOptions = {}): Promise<SubscriptionListResult> {
    return this.request<SubscriptionListResult>(
      "/subscriptions",
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}` — get details about a subscription. */
  async getSubscription(params: SubscriptionParams, options: RequestOptions = {}): Promise<Subscription> {
    return this.request<Subscription>(
      `/subscriptions/${encodeSegment(params.subscriptionId)}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/locations` — list geo-locations available to a subscription. */
  async listLocations(params: SubscriptionParams, options: RequestOptions = {}): Promise<LocationListResult> {
    return this.request<LocationListResult>(
      `/subscriptions/${encodeSegment(params.subscriptionId)}/locations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** `GET /tenants` — get the tenants for your account. */
  async listTenants(params: RequestParams = {}, options: RequestOptions = {}): Promise<TenantListResult> {
    return this.request<TenantListResult>("/tenants", { "api-version": params.apiVersion ?? this.apiVersion }, options);
  }

  private async request<T>(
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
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
