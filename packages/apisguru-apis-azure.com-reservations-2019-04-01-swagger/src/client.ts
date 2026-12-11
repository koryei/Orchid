/**
 * Zero-dependency TypeScript SDK for the Azure Reservation API
 * (`apisguru-apis-azure.com-reservations-2019-04-01-swagger`).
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
    method: "POST",
    path: "/providers/Microsoft.Capacity/calculatePrice",
    operationId: "ReservationOrder_Calculate",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Capacity/operations",
    operationId: "Operation_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Capacity/reservationOrders",
    operationId: "ReservationOrder_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}",
    operationId: "ReservationOrder_Get",
  },
  {
    method: "PUT",
    path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}",
    operationId: "ReservationOrder_Purchase",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/merge",
    operationId: "Reservation_Merge",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations",
    operationId: "Reservation_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}",
    operationId: "Reservation_Get",
  },
  {
    method: "PATCH",
    path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}",
    operationId: "Reservation_Update",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}/availableScopes",
    operationId: "Reservation_AvailableScopes",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}/revisions",
    operationId: "Reservation_ListRevisions",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/split",
    operationId: "Reservation_Split",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/appliedReservations",
    operationId: "GetAppliedReservationList",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/catalogs",
    operationId: "GetCatalog",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Currency amount used by reservation pricing payloads. */
export interface Price {
  readonly amount?: number;
  readonly currencyCode?: string;
}

/** Billing plan of a reservation. */
export type ReservationBillingPlan = "Upfront" | "Monthly";

/** Term of a reservation. */
export type ReservationTerm = "P1Y" | "P3Y";

/** Type of the reserved resource. */
export type ReservedResourceType =
  | "VirtualMachines"
  | "SqlDatabases"
  | "SuseLinux"
  | "CosmosDb"
  | "RedHat"
  | "SqlDataWarehouse"
  | "VMwareCloudSimple"
  | "RedHatOsa";

/** How the reservation discount is applied. */
export type AppliedScopeType = "Single" | "Shared";

/** Instance size flexibility switch. */
export type InstanceFlexibility = "On" | "Off";

/** Status of a payment transaction. */
export type PaymentStatus = "Succeeded" | "Failed" | "Scheduled" | "Cancelled";

/** Error codes returned by the Reservation resource provider. */
export type ErrorResponseCode =
  | "NotSpecified"
  | "InternalServerError"
  | "ServerTimeout"
  | "AuthorizationFailed"
  | "BadRequest"
  | "ClientCertificateThumbprintNotSet"
  | "InvalidRequestContent"
  | "OperationFailed"
  | "HttpMethodNotSupported"
  | "InvalidRequestUri"
  | "MissingTenantId"
  | "InvalidTenantId"
  | "InvalidReservationOrderId"
  | "InvalidReservationId"
  | "ReservationIdNotInReservationOrder"
  | "ReservationOrderNotFound"
  | "InvalidSubscriptionId"
  | "InvalidAccessToken"
  | "InvalidLocationId"
  | "UnauthenticatedRequestsThrottled"
  | "InvalidHealthCheckType"
  | "Forbidden"
  | "BillingScopeIdCannotBeChanged"
  | "AppliedScopesNotAssociatedWithCommerceAccount"
  | "PatchValuesSameAsExisting"
  | "RoleAssignmentCreationFailed"
  | "ReservationOrderCreationFailed"
  | "ReservationOrderNotEnabled"
  | "CapacityUpdateScopesFailed"
  | "UnsupportedReservationTerm"
  | "ReservationOrderIdAlreadyExists"
  | "RiskCheckFailed"
  | "CreateQuoteFailed"
  | "ActivateQuoteFailed"
  | "NonsupportedAccountId"
  | "PaymentInstrumentNotFound"
  | "MissingAppliedScopesForSingle"
  | "NoValidReservationsToReRate"
  | "ReRateOnlyAllowedForEA"
  | "OperationCannotBePerformedInCurrentState"
  | "InvalidSingleAppliedScopesCount"
  | "InvalidFulfillmentRequestParameters"
  | "NotSupportedCountry"
  | "InvalidRefundQuantity"
  | "PurchaseError"
  | "BillingCustomerInputError"
  | "BillingPaymentInstrumentSoftError"
  | "BillingPaymentInstrumentHardError"
  | "BillingTransientError"
  | "BillingError"
  | "FulfillmentConfigurationError"
  | "FulfillmentOutOfStockError"
  | "FulfillmentTransientError"
  | "FulfillmentError"
  | "CalculatePriceFailed";

/** Status code of a reservation in its lifecycle. */
export type ReservationStatusCode =
  | "None"
  | "Pending"
  | "Active"
  | "PurchaseError"
  | "PaymentInstrumentError"
  | "Split"
  | "Merged"
  | "Expired"
  | "Succeeded";

/** Detailed error information returned by the service. */
export interface ExtendedErrorInfo {
  readonly code?: ErrorResponseCode;
  readonly message?: string;
}

/** Top-level error envelope. */
export interface ErrorResponse {
  readonly error?: ExtendedErrorInfo;
}

/** Status information of a reservation operation. */
export interface ExtendedStatusInfo {
  readonly message?: string;
  readonly statusCode?: ReservationStatusCode;
}

/** One payment of a reservation order billing plan. */
export interface PaymentDetail {
  readonly billingAccount?: string;
  readonly billingCurrencyTotal?: Price;
  readonly dueDate?: string;
  readonly extendedStatusInfo?: ExtendedStatusInfo;
  readonly paymentDate?: string;
  readonly pricingCurrencyTotal?: Price;
  readonly status?: PaymentStatus;
}

/** Billing plan information of a reservation order. */
export interface ReservationOrderBillingPlanInformation {
  readonly nextPaymentDueDate?: string;
  readonly pricingCurrencyTotal?: Price;
  readonly startDate?: string;
  readonly transactions?: readonly PaymentDetail[];
}

/** SKU name of a reservation. */
export interface SkuName {
  readonly name?: string;
}

/** Merge properties of a reservation. */
export interface ReservationMergeProperties {
  readonly mergeDestination?: string;
  readonly mergeSources?: readonly string[];
}

/** Split properties of a reservation. */
export interface ReservationSplitProperties {
  readonly splitDestinations?: readonly string[];
  readonly splitSource?: string;
}

/** Renewal purchase properties returned by the service. */
export interface RenewPropertiesResponse {
  readonly billingCurrencyTotal?: Price;
  readonly pricingCurrencyTotal?: Price;
  readonly purchaseProperties?: PurchaseRequest;
}

/** Properties of a reservation resource. */
export interface ReservationProperties {
  readonly appliedScopeType?: AppliedScopeType;
  readonly appliedScopes?: readonly string[];
  readonly billingPlan?: ReservationBillingPlan;
  readonly billingScopeId?: string;
  readonly displayName?: string;
  readonly effectiveDateTime?: string;
  readonly expiryDate?: string;
  readonly extendedStatusInfo?: ExtendedStatusInfo;
  readonly instanceFlexibility?: InstanceFlexibility;
  readonly lastUpdatedDateTime?: string;
  readonly mergeProperties?: ReservationMergeProperties;
  readonly provisioningState?: string;
  readonly quantity?: number;
  readonly renew?: boolean;
  readonly renewDestination?: string;
  readonly renewProperties?: RenewPropertiesResponse;
  readonly renewSource?: string;
  readonly reservedResourceType?: ReservedResourceType;
  readonly skuDescription?: string;
  readonly splitProperties?: ReservationSplitProperties;
  readonly term?: ReservationTerm;
}

/** A reservation resource as returned by the service. */
export interface ReservationResponse {
  readonly etag?: number;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: ReservationProperties;
  readonly sku?: SkuName;
  readonly type?: string;
}

/** Properties of a reservation order. */
export interface ReservationOrderProperties {
  readonly billingPlan?: ReservationBillingPlan;
  readonly createdDateTime?: string;
  readonly displayName?: string;
  readonly expiryDate?: string;
  readonly originalQuantity?: number;
  readonly planInformation?: ReservationOrderBillingPlanInformation;
  readonly provisioningState?: string;
  readonly requestDateTime?: string;
  readonly reservations?: readonly ReservationResponse[];
  readonly term?: ReservationTerm;
}

/** A reservation order resource as returned by the service. */
export interface ReservationOrderResponse {
  readonly etag?: number;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ReservationOrderProperties;
  readonly type?: string;
}

/** Paged list of reservation orders. */
export interface ReservationOrderList {
  readonly nextLink?: string;
  readonly value?: readonly ReservationOrderResponse[];
}

/** Paged list of reservations. */
export interface ReservationList {
  readonly nextLink?: string;
  readonly value?: readonly ReservationResponse[];
}

/** Display metadata of a reservation provider operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One operation of the reservation provider. */
export interface OperationResponse {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
}

/** Paged list of provider operations. */
export interface OperationList {
  readonly nextLink?: string;
  readonly value?: readonly OperationResponse[];
}

/** Properties returned when calculating a purchase price. */
export interface CalculatePriceResponseProperties {
  readonly billingCurrencyTotal?: { readonly amount?: number; readonly currencyCode?: string };
  readonly isBillingPartnerManaged?: boolean;
  readonly paymentSchedule?: readonly PaymentDetail[];
  readonly pricingCurrencyTotal?: { readonly amount?: number; readonly currencyCode?: string };
  readonly reservationOrderId?: string;
  readonly skuDescription?: string;
  readonly skuTitle?: string;
}

/** Price calculation result for a prospective reservation order. */
export interface CalculatePriceResponse {
  readonly properties?: CalculatePriceResponseProperties;
}

/** Properties specific to each reserved resource type. */
export interface ReservedResourceProperties {
  readonly instanceFlexibility?: InstanceFlexibility;
}

/** Properties of a purchase request. */
export interface PurchaseRequestProperties {
  readonly appliedScopeType?: AppliedScopeType;
  readonly appliedScopes?: readonly string[];
  readonly billingPlan?: ReservationBillingPlan;
  readonly billingScopeId?: string;
  readonly displayName?: string;
  readonly quantity?: number;
  readonly renew?: boolean;
  readonly reservedResourceProperties?: ReservedResourceProperties;
  readonly reservedResourceType?: ReservedResourceType;
  readonly term?: ReservationTerm;
}

/** Body sent when calculating or purchasing a reservation order. */
export interface PurchaseRequest {
  readonly location?: string;
  readonly properties?: PurchaseRequestProperties;
  readonly sku?: SkuName;
}

/** Merge sources of a merge request. */
export interface MergeProperties {
  readonly sources?: readonly string[];
}

/** Body of a merge request. */
export interface MergeRequest {
  readonly properties?: MergeProperties;
}

/** Properties of a patch request. */
export interface PatchProperties {
  readonly appliedScopeType?: AppliedScopeType;
  readonly appliedScopes?: readonly string[];
  readonly instanceFlexibility?: InstanceFlexibility;
  readonly name?: string;
  readonly renew?: boolean;
  readonly renewProperties?: { readonly purchaseProperties?: PurchaseRequest };
}

/** Body of a reservation patch request. */
export interface Patch {
  readonly properties?: PatchProperties;
}

/** Quantities and source reservation of a split request. */
export interface SplitProperties {
  readonly quantities?: readonly number[];
  readonly reservationId?: string;
}

/** Body of a split request. */
export interface SplitRequest {
  readonly properties?: SplitProperties;
}

/** One scope a reservation can be applied to. */
export interface ScopeProperties {
  readonly scope?: string;
  readonly valid?: boolean;
}

/** Scope list of a subscription. */
export interface SubscriptionScopeProperties {
  readonly scopes?: readonly ScopeProperties[];
}

/** Envelope returned by the available scopes operation. */
export interface Properties {
  readonly properties?: SubscriptionScopeProperties;
}

/** Paged list of reservation order ids applied to a subscription. */
export interface AppliedReservationList {
  readonly nextLink?: string;
  readonly value?: readonly string[];
}

/** Properties of the applied reservations resource. */
export interface AppliedReservationsProperties {
  readonly reservationOrderIds?: AppliedReservationList;
}

/** Applicable reservations of a subscription. */
export interface AppliedReservations {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AppliedReservationsProperties;
  readonly type?: string;
}

/** One sku restriction of the catalog. */
export interface SkuRestriction {
  readonly reasonCode?: string;
  readonly type?: string;
  readonly values?: readonly string[];
}

/** One sku property of the catalog. */
export interface SkuProperty {
  readonly name?: string;
  readonly value?: string;
}

/** One purchasable sku of the catalog. */
export interface Catalog {
  readonly billingPlans?: Readonly<Record<string, readonly ReservationBillingPlan[]>>;
  readonly locations?: readonly string[];
  readonly name?: string;
  readonly resourceType?: string;
  readonly restrictions?: readonly SkuRestriction[];
  readonly skuProperties?: readonly SkuProperty[];
  readonly terms?: readonly ReservationTerm[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Options accepted by operations without path parameters. */
export interface NoParams {
  apiVersion?: string;
}

/** Options accepted by `ReservationOrder_Get`. */
export interface ReservationOrderGetParams {
  reservationOrderId: string;
  expand?: string;
  apiVersion?: string;
}

/** Options accepted by `ReservationOrder_Purchase` and `Reservation_Merge`. */
export interface ReservationOrderIdParams {
  reservationOrderId: string;
  apiVersion?: string;
}

/** Options accepted by the reservation list operations. */
export interface ReservationOrderReservationsParams {
  reservationOrderId: string;
  apiVersion?: string;
}

/** Options accepted by `Reservation_Get`. */
export interface ReservationGetParams {
  reservationOrderId: string;
  reservationId: string;
  expand?: string;
  apiVersion?: string;
}

/** Options accepted by `Reservation_Update`, `Reservation_ListRevisions` and `Reservation_AvailableScopes`. */
export interface ReservationIdParams {
  reservationOrderId: string;
  reservationId: string;
  apiVersion?: string;
}

/** Options accepted by `GetAppliedReservationList`. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `GetCatalog`. */
export interface CatalogParams {
  subscriptionId: string;
  reservedResourceType: string;
  location?: string;
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2019-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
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
 * Typed client for the Azure Reservation resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const orders = await client.reservationOrderList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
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

  /** `POST /providers/Microsoft.Capacity/calculatePrice` — calculate the price of a reservation order. */
  async reservationOrderCalculate(
    body: PurchaseRequest,
    params: NoParams = {},
    options: RequestOptions = {}
  ): Promise<CalculatePriceResponse> {
    return this.request<CalculatePriceResponse>(
      "POST",
      "/providers/Microsoft.Capacity/calculatePrice",
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET /providers/Microsoft.Capacity/operations` — list all reservation provider operations. */
  async operationList(params: NoParams = {}, options: RequestOptions = {}): Promise<OperationList> {
    return this.request<OperationList>(
      "GET",
      "/providers/Microsoft.Capacity/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Capacity/reservationOrders` — list reservation orders of the tenant. */
  async reservationOrderList(
    params: NoParams = {},
    options: RequestOptions = {}
  ): Promise<ReservationOrderList> {
    return this.request<ReservationOrderList>(
      "GET",
      "/providers/Microsoft.Capacity/reservationOrders",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}` — get one reservation order. */
  async reservationOrderGet(
    params: ReservationOrderGetParams,
    options: RequestOptions = {}
  ): Promise<ReservationOrderResponse> {
    return this.request<ReservationOrderResponse>(
      "GET",
      `/providers/Microsoft.Capacity/reservationOrders/${encodeSegment(params.reservationOrderId, "reservationOrderId")}`,
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}` — purchase a reservation order. */
  async reservationOrderPurchase(
    body: PurchaseRequest,
    params: ReservationOrderIdParams,
    options: RequestOptions = {}
  ): Promise<ReservationOrderResponse> {
    return this.request<ReservationOrderResponse>(
      "PUT",
      `/providers/Microsoft.Capacity/reservationOrders/${encodeSegment(params.reservationOrderId, "reservationOrderId")}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/merge` — merge reservations. */
  async reservationMerge(
    body: MergeRequest,
    params: ReservationOrderIdParams,
    options: RequestOptions = {}
  ): Promise<readonly ReservationResponse[]> {
    return this.request<readonly ReservationResponse[]>(
      "POST",
      `/providers/Microsoft.Capacity/reservationOrders/${encodeSegment(params.reservationOrderId, "reservationOrderId")}/merge`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations` — list reservations. */
  async reservationList(
    params: ReservationOrderReservationsParams,
    options: RequestOptions = {}
  ): Promise<ReservationList> {
    return this.request<ReservationList>(
      "GET",
      `/providers/Microsoft.Capacity/reservationOrders/${encodeSegment(params.reservationOrderId, "reservationOrderId")}/reservations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../reservations/{reservationId}` — get reservation details. */
  async reservationGet(
    params: ReservationGetParams,
    options: RequestOptions = {}
  ): Promise<ReservationResponse> {
    return this.request<ReservationResponse>(
      "GET",
      this.reservationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, expand: params.expand },
      undefined,
      options
    );
  }

  /** `PATCH .../reservations/{reservationId}` — update the applied scopes of a reservation. */
  async reservationUpdate(
    body: Patch,
    params: ReservationIdParams,
    options: RequestOptions = {}
  ): Promise<ReservationResponse> {
    return this.request<ReservationResponse>(
      "PATCH",
      this.reservationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../reservations/{reservationId}/availableScopes` — list available scopes of a reservation. */
  async reservationAvailableScopes(
    body: readonly string[],
    params: ReservationIdParams,
    options: RequestOptions = {}
  ): Promise<Properties> {
    return this.request<Properties>(
      "POST",
      `${this.reservationPath(params)}/availableScopes`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../reservations/{reservationId}/revisions` — list reservation revisions. */
  async reservationListRevisions(
    params: ReservationIdParams,
    options: RequestOptions = {}
  ): Promise<ReservationList> {
    return this.request<ReservationList>(
      "GET",
      `${this.reservationPath(params)}/revisions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/split` — split a reservation. */
  async reservationSplit(
    body: SplitRequest,
    params: ReservationOrderIdParams,
    options: RequestOptions = {}
  ): Promise<readonly ReservationResponse[]> {
    return this.request<readonly ReservationResponse[]>(
      "POST",
      `/providers/Microsoft.Capacity/reservationOrders/${encodeSegment(params.reservationOrderId, "reservationOrderId")}/split`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/appliedReservations` — applicable reservations. */
  async getAppliedReservationList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<AppliedReservations> {
    return this.request<AppliedReservations>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Capacity/appliedReservations`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/catalogs` — purchasable skus. */
  async getCatalog(params: CatalogParams, options: RequestOptions = {}): Promise<readonly Catalog[]> {
    return this.request<readonly Catalog[]>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Capacity/catalogs`,
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        reservedResourceType: params.reservedResourceType,
        location: params.location,
      },
      undefined,
      options
    );
  }

  private reservationPath(params: ReservationIdParams): string {
    return (
      `/providers/Microsoft.Capacity/reservationOrders/${encodeSegment(params.reservationOrderId, "reservationOrderId")}` +
      `/reservations/${encodeSegment(params.reservationId, "reservationId")}`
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

/** Resolves the current OAuth bearer token, refreshing it when it expires. */
export type TokenProvider = () => Promise<string>;

/** Options of {@link createAuthenticatedFetch}. */
export interface AuthFetchOptions {
  /** Transport used for the real calls (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Token source shared by every concurrent call. */
  tokenProvider: TokenProvider;
  /** Extra attempts after a `401` (default 1). */
  maxAuthRetries?: number;
}

/** Fetch implementation that injects a bearer token and refreshes it on `401`. */
export type AuthenticatedFetch = FetchLike & {
  /** Number of token refreshes started so far. */
  refreshes(): number;
  /** Drop the cached token so the next call refreshes it. */
  invalidate(): void;
};

/**
 * Wraps a fetch transport with single-flight OAuth token handling.
 *
 * Concurrent callers share one in-flight refresh, so a burst of requests that
 * all observe the same expired token triggers exactly one token request
 * instead of a refresh stampede.
 */
export function createAuthenticatedFetch(options: AuthFetchOptions): AuthenticatedFetch {
  const transport: FetchLike = options.fetch ?? globalThis.fetch;
  const maxAuthRetries = options.maxAuthRetries ?? 1;
  let cached: string | null = null;
  let pending: Promise<string> | null = null;
  let refreshCount = 0;

  const refresh = (stale: string | null): Promise<string> => {
    if (stale !== null && cached !== null && cached !== stale) {
      return Promise.resolve(cached);
    }
    if (pending === null) {
      refreshCount += 1;
      const started = Promise.resolve()
        .then(() => options.tokenProvider())
        .then((token) => {
          cached = token;
          return token;
        });
      pending = started.finally(() => {
        pending = null;
      });
    }
    return pending;
  };

  const withAuth = (init: RequestInit | undefined, token: string): RequestInit => {
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
    return { ...init, headers };
  };

  const fetchImpl: FetchLike = async (input, init) => {
    let token = await refresh(null);
    let response = await transport(input, withAuth(init, token));
    let attempts = 0;
    while (response.status === 401 && attempts < maxAuthRetries) {
      attempts += 1;
      token = await refresh(token);
      response = await transport(input, withAuth(init, token));
    }
    return response;
  };

  return Object.assign(fetchImpl, {
    refreshes: (): number => refreshCount,
    invalidate: (): void => {
      cached = null;
    },
  });
}

/** Exponential backoff delay in milliseconds for one retry attempt. */
export function backoffDelay(attempt: number, baseDelayMs = 50, maxDelayMs = 2_000): number {
  const exponential = baseDelayMs * 2 ** Math.max(0, attempt - 1);
  return Math.min(exponential, maxDelayMs);
}

/**
 * Parse a `Retry-After` header (delta seconds or HTTP date) into milliseconds.
 * Returns `null` when the header is absent or unparseable.
 */
export function parseRetryAfter(value: string | null, now = Date.now()): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return Math.max(0, seconds * 1000);
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return null;
  }
  return Math.max(0, date - now);
}
