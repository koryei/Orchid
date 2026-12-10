/**
 * Zero-dependency TypeScript SDK for the Payments Reseller Subscription API
 * (`apisguru-apis-googleapis.com-paymentsresellersubscription-v1-openapi`).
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
  { method: "GET", path: "/v1/{name}", operationId: "paymentsresellersubscription.partners.subscriptions.get" },
  {
    method: "POST",
    path: "/v1/{name}:cancel",
    operationId: "paymentsresellersubscription.partners.subscriptions.cancel",
  },
  {
    method: "POST",
    path: "/v1/{name}:entitle",
    operationId: "paymentsresellersubscription.partners.subscriptions.entitle",
  },
  {
    method: "POST",
    path: "/v1/{name}:extend",
    operationId: "paymentsresellersubscription.partners.subscriptions.extend",
  },
  {
    method: "POST",
    path: "/v1/{name}:undoCancel",
    operationId: "paymentsresellersubscription.partners.subscriptions.undoCancel",
  },
  {
    method: "GET",
    path: "/v1/{parent}/products",
    operationId: "paymentsresellersubscription.partners.products.list",
  },
  {
    method: "GET",
    path: "/v1/{parent}/promotions",
    operationId: "paymentsresellersubscription.partners.promotions.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/promotions:findEligible",
    operationId: "paymentsresellersubscription.partners.promotions.findEligible",
  },
  {
    method: "POST",
    path: "/v1/{parent}/subscriptions",
    operationId: "paymentsresellersubscription.partners.subscriptions.create",
  },
  {
    method: "POST",
    path: "/v1/{parent}/subscriptions:provision",
    operationId: "paymentsresellersubscription.partners.subscriptions.provision",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/**
 * Query parameters shared by every Google API endpoint
 * (`$.xgafv`, `access_token`, `alt`, `callback`, `fields`, `key`, `oauth_token`,
 * `prettyPrint`, `quotaUser`, `upload_protocol`, `uploadType`).
 */
export interface CommonParams {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Partner-facing subscription states returned by the API. */
export type SubscriptionState =
  | "STATE_UNSPECIFIED"
  | "STATE_CREATED"
  | "STATE_ACTIVE"
  | "STATE_CANCELLED"
  | "STATE_IN_GRACE_PERIOD"
  | "STATE_CANCEL_AT_END_OF_CYCLE"
  | "STATE_SUSPENDED";

/** Processing states of a subscription. */
export type ProcessingState =
  | "PROCESSING_STATE_UNSPECIFIED"
  | "PROCESSING_STATE_CANCELLING"
  | "PROCESSING_STATE_RECURRING";

/** Reasons a subscription may be cancelled. */
export type CancellationReason =
  | "CANCELLATION_REASON_UNSPECIFIED"
  | "CANCELLATION_REASON_FRAUD"
  | "CANCELLATION_REASON_REMORSE"
  | "CANCELLATION_REASON_ACCIDENTAL_PURCHASE"
  | "CANCELLATION_REASON_PAST_DUE"
  | "CANCELLATION_REASON_ACCOUNT_CLOSED"
  | "CANCELLATION_REASON_UPGRADE_DOWNGRADE"
  | "CANCELLATION_REASON_USER_DELINQUENCY"
  | "CANCELLATION_REASON_SYSTEM_ERROR"
  | "CANCELLATION_REASON_SYSTEM_CANCEL"
  | "CANCELLATION_REASON_OTHER";

/** Promotion kinds. */
export type PromotionType =
  | "PROMOTION_TYPE_UNSPECIFIED"
  | "PROMOTION_TYPE_FREE_TRIAL"
  | "PROMOTION_TYPE_INTRODUCTORY_PRICING";

/** Length of a period of time. */
export interface Duration {
  readonly count?: number;
  readonly unit?: "UNIT_UNSPECIFIED" | "MONTH" | "DAY" | "HOUR";
}

/** Amount including the currency code. */
export interface Amount {
  readonly amountMicros?: string;
  readonly currencyCode?: string;
}

/** Details for a subscription line item with finite billing cycles. */
export interface FiniteBillingCycleDetails {
  readonly billingCycleCountLimit?: string;
}

/** Localized text in a particular language. */
export interface LocalizedText {
  readonly languageCode?: string;
  readonly text?: string;
}

/** Location of an end user. */
export interface Location {
  readonly postalCode?: string;
  readonly regionCode?: string;
}

/** Service period of a one-time line item. */
export interface ServicePeriod {
  readonly endTime?: string;
  readonly startTime?: string;
}

/** One promotion applied to a subscription or line item. */
export interface SubscriptionPromotionSpec {
  readonly freeTrialDuration?: Duration;
  readonly promotion?: string;
  readonly type?: PromotionType;
}

/** Details of a hard-bundle element on a line item. */
export interface BundleElementDetails {
  readonly product?: string;
  readonly userAccountLinkedTime?: string;
}

/** Bundle details of a line item. */
export interface SubscriptionLineItemBundleDetails {
  readonly bundleElementDetails?: readonly BundleElementDetails[];
}

/** One-time recurrence details of a line item. */
export interface OneTimeRecurrenceDetails {
  readonly servicePeriod?: ServicePeriod;
}

/** Individual line item of a subscription. */
export interface SubscriptionLineItem {
  readonly amount?: Amount;
  readonly bundleDetails?: SubscriptionLineItemBundleDetails;
  readonly description?: string;
  readonly finiteBillingCycleDetails?: FiniteBillingCycleDetails;
  readonly lineItemFreeTrialEndTime?: string;
  readonly lineItemIndex?: number;
  readonly lineItemPromotionSpecs?: readonly SubscriptionPromotionSpec[];
  readonly oneTimeRecurrenceDetails?: OneTimeRecurrenceDetails;
  readonly product?: string;
  readonly productPayload?: ProductPayload;
  readonly recurrenceType?: string;
  readonly state?: string;
}

/** Cancellation details of a subscription. */
export interface SubscriptionCancellationDetails {
  readonly reason?: CancellationReason;
}

/** Details about the previous subscription replaced by this one. */
export interface UpgradeDowngradeDetails {
  readonly billingCycleSpec?: string;
  readonly previousSubscriptionId?: string;
}

/** A subscription: the central billing entity between partner and Google. */
export interface Subscription {
  readonly cancellationDetails?: SubscriptionCancellationDetails;
  readonly createTime?: string;
  readonly cycleEndTime?: string;
  readonly endUserEntitled?: boolean;
  readonly freeTrialEndTime?: string;
  readonly lineItems?: readonly SubscriptionLineItem[];
  readonly name?: string;
  readonly partnerUserToken?: string;
  readonly processingState?: ProcessingState;
  readonly products?: readonly string[];
  readonly promotionSpecs?: readonly SubscriptionPromotionSpec[];
  readonly promotions?: readonly string[];
  readonly redirectUri?: string;
  readonly renewalTime?: string;
  readonly serviceLocation?: Location;
  readonly state?: SubscriptionState;
  readonly updateTime?: string;
  readonly upgradeDowngradeDetails?: UpgradeDowngradeDetails;
}

/** Product-specific payload of a line item. */
export interface ProductPayload {
  readonly googleOnePayload?: Record<string, unknown>;
  readonly youtubePayload?: Record<string, unknown>;
}

/** A resellable product. */
export interface Product {
  readonly name?: string;
  readonly productType?: string;
  readonly regionCodes?: readonly string[];
  readonly titles?: readonly LocalizedText[];
  readonly [key: string]: unknown;
}

/** A resellable promotion. */
export interface Promotion {
  readonly applicableProducts?: readonly string[];
  readonly endTime?: string;
  readonly name?: string;
  readonly promotionType?: PromotionType;
  readonly regionCodes?: readonly string[];
  readonly startTime?: string;
  readonly titles?: readonly LocalizedText[];
  readonly [key: string]: unknown;
}

/** Response of `products.list`. */
export interface ListProductsResponse {
  readonly nextPageToken?: string;
  readonly products?: readonly Product[];
}

/** Response of `promotions.list`. */
export interface ListPromotionsResponse {
  readonly nextPageToken?: string;
  readonly promotions?: readonly Promotion[];
}

/** Response of `promotions.findEligible`. */
export interface FindEligiblePromotionsResponse {
  readonly nextPageToken?: string;
  readonly promotions?: readonly Promotion[];
}

/** Response of `subscriptions.cancel`. */
export interface CancelSubscriptionResponse {
  readonly subscription?: Subscription;
}

/** Response of `subscriptions.entitle`. */
export interface EntitleSubscriptionResponse {
  readonly subscription?: Subscription;
}

/** Response of `subscriptions.undoCancel`. */
export interface UndoCancelSubscriptionResponse {
  readonly subscription?: Subscription;
}

/** Response of `subscriptions.extend`. */
export interface ExtendSubscriptionResponse {
  readonly cycleEndTime?: string;
  readonly freeTrialEndTime?: string;
  readonly renewalTime?: string;
}

/** Request body of `subscriptions.cancel`. */
export interface CancelSubscriptionRequest {
  cancelImmediately?: boolean;
  cancellationReason?: CancellationReason;
}

/** Line item to entitle. */
export interface EntitlementLineItemDetails {
  lineItemIndex?: number;
  products?: string[];
}

/** Request body of `subscriptions.entitle`. */
export interface EntitleSubscriptionRequest {
  lineItemEntitlementDetails?: EntitlementLineItemDetails[];
}

/** Details of an extension request. */
export interface Extension {
  duration?: Duration;
  partnerUserToken?: string;
}

/** Request body of `subscriptions.extend`. */
export interface ExtendSubscriptionRequest {
  extension?: Extension;
  requestId?: string;
}

/** Request body of `subscriptions.undoCancel` (empty object). */
export type UndoCancelSubscriptionRequest = Record<string, never>;

/** Request body of `promotions.findEligible`. */
export interface FindEligiblePromotionsRequest {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as a bearer `Authorization` header. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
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

/** Options accepted by `subscriptions.get`. */
export interface SubscriptionGetParams extends CommonParams {}

/** Options accepted by `products.list`. */
export interface ProductsListParams extends CommonParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Options accepted by `promotions.list`. */
export interface PromotionsListParams extends CommonParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Options accepted by `subscriptions.create` and `subscriptions.provision`. */
export interface SubscriptionWriteParams extends CommonParams {
  subscriptionId?: string;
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

const DEFAULT_BASE_URL = "https://paymentsresellersubscription.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeResourceName(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment.length === 0) {
        throw new Error(`Invalid empty segment in path parameter: ${label}`);
      }
      if (segment === "." || segment === "..") {
        throw new Error(`Unsafe path segment in ${label}: ${segment}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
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

function commonQuery(params: CommonParams, apiKey: string | undefined): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key ?? apiKey,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Payments Reseller Subscription API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const subscription = await client.getSubscription("partners/p1/subscriptions/s1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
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

  /** `GET /v1/{name}` — get a subscription by resource name. */
  async getSubscription(
    name: string,
    params: SubscriptionGetParams = {},
    options: RequestOptions = {}
  ): Promise<Subscription> {
    return this.request<Subscription>(
      "GET",
      `/v1/${encodeResourceName(name, "name")}`,
      commonQuery(params, this.apiKey),
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` — cancel a subscription immediately or at cycle end. */
  async cancelSubscription(
    name: string,
    body: CancelSubscriptionRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<CancelSubscriptionResponse> {
    return this.request<CancelSubscriptionResponse>(
      "POST",
      `/v1/${encodeResourceName(name, "name")}:cancel`,
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  /** `POST /v1/{name}:entitle` — entitle a provisioned subscription to the current end user. */
  async entitleSubscription(
    name: string,
    body: EntitleSubscriptionRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<EntitleSubscriptionResponse> {
    return this.request<EntitleSubscriptionResponse>(
      "POST",
      `/v1/${encodeResourceName(name, "name")}:entitle`,
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  /** `POST /v1/{name}:extend` — extend a subscription by one billing cycle. */
  async extendSubscription(
    name: string,
    body: ExtendSubscriptionRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<ExtendSubscriptionResponse> {
    return this.request<ExtendSubscriptionResponse>(
      "POST",
      `/v1/${encodeResourceName(name, "name")}:extend`,
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  /** `POST /v1/{name}:undoCancel` — revoke a pending cancellation. */
  async undoCancelSubscription(
    name: string,
    body: UndoCancelSubscriptionRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<UndoCancelSubscriptionResponse> {
    return this.request<UndoCancelSubscriptionResponse>(
      "POST",
      `/v1/${encodeResourceName(name, "name")}:undoCancel`,
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  /** `GET /v1/{parent}/products` — list resellable products for a partner. */
  async listProducts(
    parent: string,
    params: ProductsListParams = {},
    options: RequestOptions = {}
  ): Promise<ListProductsResponse> {
    return this.request<ListProductsResponse>(
      "GET",
      `/v1/${encodeResourceName(parent, "parent")}/products`,
      { ...commonQuery(params, this.apiKey), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1/{parent}/promotions` — list promotions usable by a partner. */
  async listPromotions(
    parent: string,
    params: PromotionsListParams = {},
    options: RequestOptions = {}
  ): Promise<ListPromotionsResponse> {
    return this.request<ListPromotionsResponse>(
      "GET",
      `/v1/${encodeResourceName(parent, "parent")}/promotions`,
      { ...commonQuery(params, this.apiKey), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/promotions:findEligible` — find promotions eligible for the user. */
  async findEligiblePromotions(
    parent: string,
    body: FindEligiblePromotionsRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<FindEligiblePromotionsResponse> {
    return this.request<FindEligiblePromotionsResponse>(
      "POST",
      `/v1/${encodeResourceName(parent, "parent")}/promotions:findEligible`,
      commonQuery(params, this.apiKey),
      body,
      options
    );
  }

  /** `POST /v1/{parent}/subscriptions` — create an end-user authorized subscription. */
  async createSubscription(
    parent: string,
    body: Subscription,
    params: SubscriptionWriteParams = {},
    options: RequestOptions = {}
  ): Promise<Subscription> {
    return this.request<Subscription>(
      "POST",
      `/v1/${encodeResourceName(parent, "parent")}/subscriptions`,
      { ...commonQuery(params, this.apiKey), subscriptionId: params.subscriptionId },
      body,
      options
    );
  }

  /** `POST /v1/{parent}/subscriptions:provision` — provision a subscription without an end user. */
  async provisionSubscription(
    parent: string,
    body: Subscription,
    params: SubscriptionWriteParams = {},
    options: RequestOptions = {}
  ): Promise<Subscription> {
    return this.request<Subscription>(
      "POST",
      `/v1/${encodeResourceName(parent, "parent")}/subscriptions:provision`,
      { ...commonQuery(params, this.apiKey), subscriptionId: params.subscriptionId },
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
