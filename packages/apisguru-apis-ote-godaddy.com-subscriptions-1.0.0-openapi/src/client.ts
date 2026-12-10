/**
 * Zero-dependency TypeScript SDK for the GoDaddy Subscriptions API
 * (`apisguru-apis-ote-godaddy.com-subscriptions-1.0.0-openapi`).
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
  { method: "GET", path: "/v1/subscriptions", operationId: "list" },
  { method: "GET", path: "/v1/subscriptions/productGroups", operationId: "productGroups" },
  { method: "GET", path: "/v1/subscriptions/{subscriptionId}", operationId: "get" },
  { method: "DELETE", path: "/v1/subscriptions/{subscriptionId}", operationId: "cancel" },
  { method: "PATCH", path: "/v1/subscriptions/{subscriptionId}", operationId: "update" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Header/query/server values accepted by every operation. */
export type ShortCommitment = "PAID" | "FREE" | "TRIAL";
export type SubscriptionStatus = "ACTIVE" | "PENDING" | "CANCELED";
export type BillingStatus = "CURRENT" | "PAST_DUE";
export type PastDueType = "ADDON" | "BURST" | "SUBSCRIPTION";
export type RenewalPeriodUnit = "MONTH" | "QUARTER" | "SEMI_ANNUAL" | "YEAR";

/** Field-level validation error. */
export interface ErrorField {
  readonly code: string;
  readonly path: string;
  readonly message?: string;
  readonly pathRelated?: string;
}

/** Standard API error body. */
export interface ApiErrorBody {
  readonly code: string;
  readonly message?: string;
  readonly fields?: readonly ErrorField[];
}

/** Rate-limit error body returned with HTTP 429. */
export interface ApiErrorLimitBody extends ApiErrorBody {
  readonly retryAfterSec: number;
}

/** Paging links of a collection response. */
export interface Pagination {
  readonly first?: string;
  readonly last?: string;
  readonly next?: string;
  readonly previous?: string;
  readonly total?: number;
}

/** Additional product purchased to augment a subscription. */
export interface SubscriptionAddon {
  readonly pfid: number;
  readonly commitment: ShortCommitment;
  readonly quantity: number;
}

/** Billing state of a subscription. */
export interface SubscriptionBilling {
  readonly commitment: ShortCommitment;
  readonly renewAt: string;
  readonly status: BillingStatus;
  readonly pastDueTypes?: readonly PastDueType[];
}

/** Product a subscription is for. */
export interface SubscriptionProduct {
  readonly pfid: number;
  readonly label: string;
  readonly renewalPfid: number;
  readonly renewalPeriod: number;
  readonly renewalPeriodUnit: RenewalPeriodUnit;
  readonly productGroupKey: string;
  readonly supportBillOn: boolean;
  readonly namespace: string;
}

/** Relations of a subscription to other subscriptions. */
export interface SubscriptionRelations {
  readonly children?: readonly string[];
  readonly parent?: string;
}

/** A shopper subscription. */
export interface Subscription {
  readonly subscriptionId: string;
  readonly status: SubscriptionStatus;
  readonly product: SubscriptionProduct;
  readonly createdAt: string;
  readonly billing: SubscriptionBilling;
  readonly renewable: boolean;
  readonly upgradeable: boolean;
  readonly priceLocked: boolean;
  readonly renewAuto: boolean;
  readonly addons?: readonly SubscriptionAddon[];
  readonly cancelable?: boolean;
  readonly expiresAt?: string;
  readonly label?: string;
  readonly launchUrl?: string;
  readonly paymentProfileId?: number;
  readonly relations?: SubscriptionRelations;
}

/** Paged subscription collection. */
export interface SubscriptionList {
  readonly subscriptions: readonly Subscription[];
  readonly pagination: Pagination;
}

/** Grouping of related subscriptions with an owned count. */
export interface ProductGroup {
  readonly productGroupKey: string;
  readonly subscriptionCount: number;
}

/** Mutable subscription properties. */
export interface SubscriptionUpdate {
  readonly paymentProfileId?: number;
  readonly renewAuto?: boolean;
}

/** Parameters accepted by {@link OrchidClient.list}. */
export interface ListParams {
  /** Shopper ID to return subscriptions for when not using JWT. */
  shopperId?: string;
  /** Market the response should be formatted for. */
  marketId?: string;
  /** Only return subscriptions with the specified product groups. */
  productGroupKeys?: readonly string[];
  /** Optional details to be included in the response. */
  includes?: readonly ("addons" | "relations")[];
  /** Number of subscriptions to skip (must be a multiple of the limit). */
  offset?: number;
  /** Number of subscriptions to retrieve in this page. */
  limit?: number;
  /** Property used to sort results, "-" indicates descending. */
  sort?: "expiresAt" | "-expiresAt";
}

/** Parameters accepted by {@link OrchidClient.productGroups}. */
export interface ProductGroupsParams {
  shopperId?: string;
  marketId?: string;
}

/** Per-call options shared by every operation. */
export interface RequestOptions {
  /** Shopper ID override for this call. */
  shopperId?: string;
  /** Market ID override for this call. */
  marketId?: string;
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Shopper ID header sent with every request. */
  shopperId?: string;
  /** Market ID header sent with every request (default `en-US`). */
  marketId?: string;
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

const DEFAULT_BASE_URL = "https://api.ote-godaddy.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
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

function listValue(values: readonly string[] | undefined): string | undefined {
  if (values === undefined || values.length === 0) {
    return undefined;
  }
  return values.join(",");
}

/**
 * Typed client for the GoDaddy Subscriptions API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.JWT });
 * const page = await client.list({ limit: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly shopperId: string | undefined;
  private readonly marketId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.shopperId = options.shopperId;
    this.marketId = options.marketId;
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

  /** `GET /v1/subscriptions` — list subscriptions for the shopper. */
  async list(params: ListParams = {}, options: RequestOptions = {}): Promise<SubscriptionList> {
    return this.request<SubscriptionList>(
      "GET",
      "/v1/subscriptions",
      {
        productGroupKeys: listValue(params.productGroupKeys),
        includes: listValue(params.includes),
        offset: params.offset,
        limit: params.limit,
        sort: params.sort,
      },
      { ...options, shopperId: options.shopperId ?? params.shopperId, marketId: options.marketId ?? params.marketId }
    );
  }

  /** `GET /v1/subscriptions/productGroups` — list product groups for the shopper. */
  async productGroups(
    params: ProductGroupsParams = {},
    options: RequestOptions = {}
  ): Promise<ProductGroup[]> {
    return this.request<ProductGroup[]>(
      "GET",
      "/v1/subscriptions/productGroups",
      {},
      { ...options, shopperId: options.shopperId ?? params.shopperId, marketId: options.marketId ?? params.marketId }
    );
  }

  /** `GET /v1/subscriptions/{subscriptionId}` — details of one subscription. */
  async get(subscriptionId: string, options: RequestOptions = {}): Promise<Subscription> {
    return this.request<Subscription>(
      "GET",
      `/v1/subscriptions/${encodeSegment(subscriptionId)}`,
      {},
      options
    );
  }

  /** `DELETE /v1/subscriptions/{subscriptionId}` — cancel a subscription. */
  async cancel(subscriptionId: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      `/v1/subscriptions/${encodeSegment(subscriptionId)}`,
      {},
      options
    );
  }

  /** `PATCH /v1/subscriptions/{subscriptionId}` — update a subscription. */
  async update(
    subscriptionId: string,
    body: SubscriptionUpdate,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "PATCH",
      `/v1/subscriptions/${encodeSegment(subscriptionId)}`,
      {},
      options,
      body
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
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
        const shopperId = options.shopperId ?? this.shopperId;
        if (shopperId !== undefined) {
          headers.set("X-Shopper-Id", sanitizeHeaderValue(shopperId));
        }
        const marketId = options.marketId ?? this.marketId;
        if (marketId !== undefined) {
          headers.set("X-Market-Id", sanitizeHeaderValue(marketId));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          ...(payload === undefined ? {} : { body: payload }),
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
