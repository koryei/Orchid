/**
 * Zero-dependency TypeScript SDK for the Azure Consumption Management client
 * (`apisguru-apis-azure.com-consumption-2018-01-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  assertNoPrototypePollution,
  redactMessage,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathSegment,
  sanitizeQueryValue,
  ValidationError,
} from "./sanitize";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const RESERVATION_ORDER = "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}";
const RESERVATION = `${RESERVATION_ORDER}/reservations/{reservationId}`;
const CONSUMPTION = "/providers/Microsoft.Consumption";
const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const BILLING_PERIOD = `${SUBSCRIPTION}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}`;
const SUBSCRIPTION_BUDGETS = `${SUBSCRIPTION}/providers/Microsoft.Consumption/budgets`;
const RESOURCE_GROUP_BUDGETS =
  `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${RESERVATION_ORDER}${CONSUMPTION}/reservationDetails`,
    operationId: "ReservationsDetails_ListByReservationOrder",
  },
  {
    method: "GET",
    path: `${RESERVATION_ORDER}${CONSUMPTION}/reservationSummaries`,
    operationId: "ReservationsSummaries_ListByReservationOrder",
  },
  {
    method: "GET",
    path: `${RESERVATION}${CONSUMPTION}/reservationDetails`,
    operationId: "ReservationsDetails_ListByReservationOrderAndReservation",
  },
  {
    method: "GET",
    path: `${RESERVATION}${CONSUMPTION}/reservationSummaries`,
    operationId: "ReservationsSummaries_ListByReservationOrderAndReservation",
  },
  { method: "GET", path: `${CONSUMPTION}/operations`, operationId: "Operations_List" },
  {
    method: "GET",
    path: `${BILLING_PERIOD}${CONSUMPTION}/marketplaces`,
    operationId: "Marketplaces_ListByBillingPeriod",
  },
  {
    method: "GET",
    path: `${BILLING_PERIOD}${CONSUMPTION}/pricesheets/default`,
    operationId: "PriceSheet_GetByBillingPeriod",
  },
  {
    method: "GET",
    path: `${BILLING_PERIOD}${CONSUMPTION}/usageDetails`,
    operationId: "UsageDetails_ListByBillingPeriod",
  },
  { method: "GET", path: SUBSCRIPTION_BUDGETS, operationId: "Budgets_List" },
  { method: "DELETE", path: `${SUBSCRIPTION_BUDGETS}/{budgetName}`, operationId: "Budgets_Delete" },
  { method: "GET", path: `${SUBSCRIPTION_BUDGETS}/{budgetName}`, operationId: "Budgets_Get" },
  { method: "PUT", path: `${SUBSCRIPTION_BUDGETS}/{budgetName}`, operationId: "Budgets_CreateOrUpdate" },
  {
    method: "GET",
    path: `${SUBSCRIPTION}${CONSUMPTION}/marketplaces`,
    operationId: "Marketplaces_List",
  },
  {
    method: "GET",
    path: `${SUBSCRIPTION}${CONSUMPTION}/pricesheets/default`,
    operationId: "PriceSheet_Get",
  },
  {
    method: "GET",
    path: `${SUBSCRIPTION}${CONSUMPTION}/usageDetails`,
    operationId: "UsageDetails_List",
  },
  {
    method: "GET",
    path: RESOURCE_GROUP_BUDGETS,
    operationId: "Budgets_ListByResourceGroupName",
  },
  {
    method: "DELETE",
    path: `${RESOURCE_GROUP_BUDGETS}/{budgetName}`,
    operationId: "Budgets_DeleteByResourceGroupName",
  },
  {
    method: "GET",
    path: `${RESOURCE_GROUP_BUDGETS}/{budgetName}`,
    operationId: "Budgets_GetByResourceGroupName",
  },
  {
    method: "PUT",
    path: `${RESOURCE_GROUP_BUDGETS}/{budgetName}`,
    operationId: "Budgets_CreateOrUpdateByResourceGroupName",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Grain of the reservation summary aggregation. */
export type Datagrain = "daily" | "monthly";

/** Category of what a budget tracks. */
export type CategoryType = "Cost" | "Usage";

/** Time grain covered by a budget. */
export type TimeGrainType = "Monthly" | "Quarterly" | "Annually";

/** Comparison operator of a budget notification. */
export type OperatorType = "EqualTo" | "GreaterThan" | "GreaterThanOrEqualTo";

/** The Resource model definition shared by consumption resources. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The Resource model definition without tags. */
export interface ProxyResource {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The details of an error. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error response indicating that the service could not process the request. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** One page of a paged collection. */
export interface Page<T> {
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** The properties of the reservation details. */
export interface ReservationDetailsProperties {
  readonly instanceId?: string;
  readonly reservationId?: string;
  readonly reservationOrderId?: string;
  readonly reservedHours?: number;
  readonly skuName?: string;
  readonly totalReservedQuantity?: number;
  readonly usageDate?: string;
  readonly usedHours?: number;
}

/** Reservation details resource. */
export interface ReservationDetails extends Resource {
  readonly properties?: ReservationDetailsProperties;
}

/** Result of listing reservation details. */
export type ReservationDetailsListResult = Page<ReservationDetails>;

/** The properties of the reservation summaries. */
export interface ReservationSummariesProperties {
  readonly avgUtilizationPercentage?: number;
  readonly maxUtilizationPercentage?: number;
  readonly minUtilizationPercentage?: number;
  readonly reservationId?: string;
  readonly reservationOrderId?: string;
  readonly reservedHours?: number;
  readonly skuName?: string;
  readonly usageDate?: string;
  readonly usedHours?: number;
}

/** Reservation summaries resource. */
export interface ReservationSummaries extends Resource {
  readonly properties?: ReservationSummariesProperties;
}

/** Result of listing reservation summaries. */
export type ReservationSummariesListResult = Page<ReservationSummaries>;

/** A Consumption REST API operation. */
export interface Operation {
  readonly display?: {
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** Result of listing consumption operations. */
export type OperationListResult = Page<Operation>;

/** The properties of a marketplace usage detail. */
export interface MarketplaceProperties {
  readonly accountName?: string;
  readonly additionalProperties?: string;
  readonly billingPeriodId?: string;
  readonly consumedQuantity?: number;
  readonly consumedService?: string;
  readonly costCenter?: string;
  readonly currency?: string;
  readonly departmentName?: string;
  readonly instanceId?: string;
  readonly instanceName?: string;
  readonly isEstimated?: boolean;
  readonly meterId?: string;
  readonly offerName?: string;
  readonly orderNumber?: string;
  readonly planName?: string;
  readonly pretaxCost?: number;
  readonly publisherName?: string;
  readonly resourceGroup?: string;
  readonly resourceRate?: number;
  readonly subscriptionGuid?: string;
  readonly subscriptionName?: string;
  readonly unitOfMeasure?: string;
  readonly usageEnd?: string;
  readonly usageStart?: string;
}

/** A marketplace resource. */
export interface Marketplace extends Resource {
  readonly properties?: MarketplaceProperties;
}

/** Result of listing marketplaces. */
export interface MarketplacesListResult extends Page<Marketplace> {
  readonly value?: readonly Marketplace[];
}

/** The properties of the meter detail. */
export interface MeterDetails {
  readonly meterCategory?: string;
  readonly meterLocation?: string;
  readonly meterName?: string;
  readonly meterSubCategory?: string;
  readonly pretaxStandardRate?: number;
  readonly totalIncludedQuantity?: number;
  readonly unit?: string;
}

/** The properties of the price sheet. */
export interface PriceSheetProperties {
  readonly billingPeriodId?: string;
  readonly currencyCode?: string;
  readonly includedQuantity?: number;
  readonly meterDetails?: MeterDetails;
  readonly meterId?: string;
  readonly partNumber?: string;
  readonly unitOfMeasure?: string;
  readonly unitPrice?: number;
}

/** Price sheet model holding the price sheet entries. */
export interface PriceSheetModel {
  readonly nextLink?: string;
  readonly pricesheets?: readonly PriceSheetProperties[];
}

/** A price sheet resource. */
export interface PriceSheetResult extends Resource {
  readonly properties?: PriceSheetModel;
}

/** The properties of the usage detail. */
export interface UsageDetailProperties {
  readonly accountName?: string;
  readonly additionalProperties?: string;
  readonly billableQuantity?: number;
  readonly billingPeriodId?: string;
  readonly consumedService?: string;
  readonly costCenter?: string;
  readonly currency?: string;
  readonly departmentName?: string;
  readonly instanceId?: string;
  readonly instanceLocation?: string;
  readonly instanceName?: string;
  readonly invoiceId?: string;
  readonly isEstimated?: boolean;
  readonly meterDetails?: MeterDetails;
  readonly meterId?: string;
  readonly pretaxCost?: number;
  readonly product?: string;
  readonly subscriptionGuid?: string;
  readonly subscriptionName?: string;
  readonly usageEnd?: string;
  readonly usageQuantity?: number;
  readonly usageStart?: string;
}

/** A usage detail resource. */
export interface UsageDetail extends Resource {
  readonly properties?: UsageDetailProperties;
}

/** Result of listing usage details. */
export interface UsageDetailsListResult extends Page<UsageDetail> {
  readonly value?: readonly UsageDetail[];
}

/** The current amount of cost tracked for a budget. */
export interface CurrentSpend {
  readonly amount?: number;
  readonly unit?: string;
}

/** Filters that may be applied to a budget. */
export interface Filters {
  readonly meters?: readonly string[];
  readonly resourceGroups?: readonly string[];
  readonly resources?: readonly string[];
}

/** The notification associated with a budget. */
export interface Notification {
  readonly contactEmails?: readonly string[];
  readonly contactGroups?: readonly string[];
  readonly contactRoles?: readonly string[];
  readonly enabled?: boolean;
  readonly operator?: OperatorType;
  readonly threshold?: number;
}

/** The start and end date for a budget. */
export interface BudgetTimePeriod {
  readonly endDate?: string;
  readonly startDate?: string;
}

/** The properties of the budget. */
export interface BudgetProperties {
  readonly amount?: number;
  readonly category?: CategoryType;
  readonly currentSpend?: CurrentSpend;
  readonly filters?: Filters;
  readonly notifications?: Record<string, Notification>;
  readonly timeGrain?: TimeGrainType;
  readonly timePeriod?: BudgetTimePeriod;
}

/** A budget resource. */
export interface Budget extends ProxyResource {
  readonly properties?: BudgetProperties;
}

/** Result of listing budgets. */
export interface BudgetsListResult extends Page<Budget> {
  readonly value?: readonly Budget[];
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

/** Common query parameters accepted by paged list operations. */
export interface ListOptions {
  apiVersion?: string;
  filter?: string;
  expand?: string;
  top?: number;
  skiptoken?: string;
}

/** Options accepted by the reservation details list operations. */
export interface ReservationDetailsParams extends ListOptions {
  reservationOrderId: string;
  reservationId?: string;
  filter: string;
}

/** Options accepted by the reservation summaries list operations. */
export interface ReservationSummariesParams extends ListOptions {
  reservationOrderId: string;
  reservationId?: string;
  grain: Datagrain;
}

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by the billing-period and subscription list operations. */
export interface SubscriptionListParams extends ListOptions {
  subscriptionId: string;
  billingPeriodName?: string;
}

/** Options accepted by the per-budget operations. */
export interface BudgetParams {
  subscriptionId: string;
  resourceGroupName?: string;
  budgetName: string;
  apiVersion?: string;
}

/** Options accepted by `Budgets_CreateOrUpdate*`. */
export interface BudgetCreateOrUpdateParams extends BudgetParams {
  body: Budget;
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
const DEFAULT_API_VERSION = "2018-01-31";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;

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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Consumption Management API.
 *
 * All path parameters, query values, headers and request bodies are validated
 * before they reach `fetch`: path traversal, CRLF injection, SSRF origin
 * overrides and prototype-polluting payloads are refused with a
 * {@link ValidationError}.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const budgets = await client.budgetsList({ subscriptionId: "sub" });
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

  /** Redact the access token from any message before it leaves the client. */
  redact(message: string): string {
    return redactMessage(message, [this.accessToken]);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/[\r\n\u0000]/.test(path)) {
      throw new ValidationError("Invalid control character in request path");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new ValidationError(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin || url.username !== "" || url.password !== "") {
      throw new ValidationError("URL origin mismatch (SSRF blocked)");
    }
    if (url.pathname.split("/").some((segment) => segment === ".." || segment === ".")) {
      throw new ValidationError("Path traversal blocked in request path");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeQueryValue(String(value), key));
      }
    }
    return url;
  }

  /** `GET .../reservationDetails` for a reservation order. */
  async reservationsDetailsListByReservationOrder(
    params: ReservationDetailsParams,
    options: RequestOptions = {}
  ): Promise<ReservationDetailsListResult> {
    const path = `${this.reservationOrderPath(params.reservationOrderId)}/providers/Microsoft.Consumption/reservationDetails`;
    return this.request<ReservationDetailsListResult>(
      "GET",
      path,
      this.listQuery(params, params.filter),
      undefined,
      options
    );
  }

  /** `GET .../reservationSummaries` for a reservation order. */
  async reservationsSummariesListByReservationOrder(
    params: ReservationSummariesParams,
    options: RequestOptions = {}
  ): Promise<ReservationSummariesListResult> {
    const path = `${this.reservationOrderPath(params.reservationOrderId)}/providers/Microsoft.Consumption/reservationSummaries`;
    const query = this.listQuery(params);
    query.grain = params.grain;
    return this.request<ReservationSummariesListResult>("GET", path, query, undefined, options);
  }

  /** `GET .../reservationDetails` for a single reservation. */
  async reservationsDetailsListByReservationOrderAndReservation(
    params: ReservationDetailsParams,
    options: RequestOptions = {}
  ): Promise<ReservationDetailsListResult> {
    const path = `${this.reservationPath(params)}/providers/Microsoft.Consumption/reservationDetails`;
    return this.request<ReservationDetailsListResult>(
      "GET",
      path,
      this.listQuery(params, params.filter),
      undefined,
      options
    );
  }

  /** `GET .../reservationSummaries` for a single reservation. */
  async reservationsSummariesListByReservationOrderAndReservation(
    params: ReservationSummariesParams,
    options: RequestOptions = {}
  ): Promise<ReservationSummariesListResult> {
    const path = `${this.reservationPath(params)}/providers/Microsoft.Consumption/reservationSummaries`;
    const query = this.listQuery(params);
    query.grain = params.grain;
    return this.request<ReservationSummariesListResult>("GET", path, query, undefined, options);
  }

  /** `GET /providers/Microsoft.Consumption/operations` — list Consumption RP operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Consumption/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../marketplaces` scoped to a billing period and subscription. */
  async marketplacesListByBillingPeriod(
    params: SubscriptionListParams,
    options: RequestOptions = {}
  ): Promise<MarketplacesListResult> {
    return this.request<MarketplacesListResult>(
      "GET",
      `${this.billingPeriodPath(params)}/providers/Microsoft.Consumption/marketplaces`,
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../pricesheets/default` scoped to a billing period and subscription. */
  async priceSheetGetByBillingPeriod(
    params: SubscriptionListParams,
    options: RequestOptions = {}
  ): Promise<PriceSheetResult> {
    return this.request<PriceSheetResult>(
      "GET",
      `${this.billingPeriodPath(params)}/providers/Microsoft.Consumption/pricesheets/default`,
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../usageDetails` scoped to a billing period and subscription. */
  async usageDetailsListByBillingPeriod(
    params: SubscriptionListParams,
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    return this.request<UsageDetailsListResult>(
      "GET",
      `${this.billingPeriodPath(params)}/providers/Microsoft.Consumption/usageDetails`,
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets`. */
  async budgetsList(
    params: SubscriptionListParams,
    options: RequestOptions = {}
  ): Promise<BudgetsListResult> {
    return this.request<BudgetsListResult>(
      "GET",
      this.subscriptionBudgetPath(params),
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}`. */
  async budgetsDelete(params: BudgetParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.budgetPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}`. */
  async budgetsGet(params: BudgetParams, options: RequestOptions = {}): Promise<Budget> {
    return this.request<Budget>(
      "GET",
      this.budgetPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}`. */
  async budgetsCreateOrUpdate(
    params: BudgetCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<Budget> {
    return this.request<Budget>(
      "PUT",
      this.budgetPath(params),
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/marketplaces`. */
  async marketplacesList(
    params: SubscriptionListParams,
    options: RequestOptions = {}
  ): Promise<MarketplacesListResult> {
    return this.request<MarketplacesListResult>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Consumption/marketplaces`,
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default`. */
  async priceSheetGet(
    params: SubscriptionListParams,
    options: RequestOptions = {}
  ): Promise<PriceSheetResult> {
    return this.request<PriceSheetResult>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Consumption/pricesheets/default`,
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Consumption/usageDetails`. */
  async usageDetailsList(
    params: SubscriptionListParams,
    options: RequestOptions = {}
  ): Promise<UsageDetailsListResult> {
    return this.request<UsageDetailsListResult>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Consumption/usageDetails`,
      this.listQuery(params),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets`. */
  async budgetsListByResourceGroupName(
    params: BudgetParams,
    options: RequestOptions = {}
  ): Promise<BudgetsListResult> {
    return this.request<BudgetsListResult>(
      "GET",
      this.resourceGroupBudgetPath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `DELETE` a budget inside a resource group. */
  async budgetsDeleteByResourceGroupName(params: BudgetParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.resourceGroupBudgetPath(params, params.budgetName),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET` a budget inside a resource group. */
  async budgetsGetByResourceGroupName(params: BudgetParams, options: RequestOptions = {}): Promise<Budget> {
    return this.request<Budget>(
      "GET",
      this.resourceGroupBudgetPath(params, params.budgetName),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT` a budget inside a resource group. */
  async budgetsCreateOrUpdateByResourceGroupName(
    params: BudgetCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<Budget> {
    return this.request<Budget>(
      "PUT",
      this.resourceGroupBudgetPath(params, params.budgetName),
      this.versionQuery(params.apiVersion),
      params.body,
      options
    );
  }

  private versionQuery(apiVersion: string | undefined): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? this.apiVersion };
  }

  private listQuery(params: ListOptions, filter?: string): Record<string, QueryValue> {
    return {
      "api-version": params.apiVersion ?? this.apiVersion,
      $filter: filter ?? params.filter,
      $expand: params.expand,
      $top: params.top,
      $skiptoken: params.skiptoken,
    };
  }

  private subscriptionPath(subscriptionId: string): string {
    return `/subscriptions/${sanitizePathSegment(subscriptionId, "subscriptionId")}`;
  }

  private reservationOrderPath(reservationOrderId: string): string {
    return (
      "/providers/Microsoft.Capacity/reservationorders/" +
      sanitizePathSegment(reservationOrderId, "reservationOrderId")
    );
  }

  private reservationPath(params: ReservationDetailsParams | ReservationSummariesParams): string {
    const reservationId = params.reservationId;
    if (reservationId === undefined) {
      throw new ValidationError("Missing required path parameter: reservationId");
    }
    return `${this.reservationOrderPath(params.reservationOrderId)}/reservations/${sanitizePathSegment(
      reservationId,
      "reservationId"
    )}`;
  }

  private billingPeriodPath(params: SubscriptionListParams): string {
    const billingPeriodName = params.billingPeriodName;
    if (billingPeriodName === undefined) {
      throw new ValidationError("Missing required path parameter: billingPeriodName");
    }
    return `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Billing/billingPeriods/${sanitizePathSegment(
      billingPeriodName,
      "billingPeriodName"
    )}`;
  }

  private subscriptionBudgetPath(params: SubscriptionListParams): string {
    return `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Consumption/budgets`;
  }

  private budgetPath(params: BudgetParams): string {
    return `${this.subscriptionBudgetPath({
      subscriptionId: params.subscriptionId,
    })}/${sanitizePathSegment(params.budgetName, "budgetName")}`;
  }

  private resourceGroupBudgetPath(params: BudgetParams, budgetName?: string): string {
    const resourceGroupName = params.resourceGroupName;
    if (resourceGroupName === undefined) {
      throw new ValidationError("Missing required path parameter: resourceGroupName");
    }
    const base =
      `${this.subscriptionPath(params.subscriptionId)}/resourceGroups/` +
      `${sanitizePathSegment(resourceGroupName, "resourceGroupName")}/providers/Microsoft.Consumption/budgets`;
    return budgetName === undefined ? base : `${base}/${sanitizePathSegment(budgetName, "budgetName")}`;
  }

  private buildHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      const name = sanitizeHeaderName(key);
      if (name.toLowerCase() === "authorization" || name.toLowerCase() === "host") {
        throw new ValidationError(`Header not allowed: ${name}`);
      }
      headers.set(name, sanitizeHeaderValue(value, name));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      if (/[\r\n]/.test(this.accessToken)) {
        throw new ValidationError("Invalid CRLF sequence in header value: Authorization");
      }
      headers.set("Authorization", `Bearer ${this.accessToken}`);
    }
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    if (body !== undefined) {
      assertNoPrototypePollution(body);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders();
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (text.length > MAX_RESPONSE_BYTES) {
          throw new ApiError("Response body too large", response.status, undefined);
        }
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
        if (error instanceof ApiError || error instanceof ValidationError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(this.redact(`Request failed for ${method} ${path}: ${message}`));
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
