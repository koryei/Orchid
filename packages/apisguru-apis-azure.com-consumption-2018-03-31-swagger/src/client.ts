/**
 * Zero-dependency TypeScript SDK for the Azure Consumption Management API
 * (`apisguru-apis-azure.com-consumption-2018-03-31-swagger`).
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
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances",
    operationId: "GetBalancesByBillingAccount_ByBillingPeriod",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces",
    operationId: "MarketplacesByBillingAccount_ListByBillingPeriod",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
    operationId: "UsageDetailsByBillingAccount_ListByBillingPeriod",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances",
    operationId: "GetBalancesByBillingAccount",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/costTags",
    operationId: "CostTags_Get",
  },
  {
    method: "PUT",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/costTags",
    operationId: "CostTags_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/marketplaces",
    operationId: "MarketplacesByBillingAccount_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/usageDetails",
    operationId: "UsageDetailsByBillingAccount_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces",
    operationId: "MarketplacesByDepartment_ListByBillingPeriod",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
    operationId: "UsageDetailsByDepartment_ListByBillingPeriod",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/marketplaces",
    operationId: "MarketplacesByDepartment_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/usageDetails",
    operationId: "UsageDetailsByDepartment_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces",
    operationId: "MarketplacesByEnrollmentAccounts_ListByBillingPeriod",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
    operationId: "UsageDetailsByEnrollmentAccount_ListByBillingPeriod",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/marketplaces",
    operationId: "MarketplacesByEnrollmentAccounts_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/usageDetails",
    operationId: "UsageDetailsByEnrollmentAccount_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails",
    operationId: "ReservationsDetails_ListByReservationOrder",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries",
    operationId: "ReservationsSummaries_ListByReservationOrder",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails",
    operationId: "ReservationsDetails_ListByReservationOrderAndReservation",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries",
    operationId: "ReservationsSummaries_ListByReservationOrderAndReservation",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Consumption/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.CostManagement/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/tags",
    operationId: "Tags_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces",
    operationId: "Marketplaces_ListByBillingPeriod",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default",
    operationId: "PriceSheet_GetByBillingPeriod",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails",
    operationId: "UsageDetails_ListByBillingPeriod",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets",
    operationId: "Budgets_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}",
    operationId: "Budgets_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}",
    operationId: "Budgets_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}",
    operationId: "Budgets_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/marketplaces",
    operationId: "Marketplaces_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default",
    operationId: "PriceSheet_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations",
    operationId: "ReservationRecommendations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/usageDetails",
    operationId: "UsageDetails_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets",
    operationId: "Budgets_ListByResourceGroupName",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}",
    operationId: "Budgets_DeleteByResourceGroupName",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}",
    operationId: "Budgets_GetByResourceGroupName",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}",
    operationId: "Budgets_CreateOrUpdateByResourceGroupName",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Granularity of reservation summary data. */
export type Grain = "daily" | "monthly";

/** The error details of a failed Consumption operation. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error response returned for a failed operation. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** Properties of the balance. */
export interface BalanceProperties {
  readonly adjustmentDetails?: readonly { readonly name?: string; readonly value?: number }[];
  readonly adjustments?: number;
  readonly azureMarketplaceServiceCharges?: number;
  readonly beginningBalance?: number;
  readonly billingFrequency?: "Month" | "Quarter" | "Year";
  readonly chargesBilledSeparately?: number;
  readonly currency?: string;
  readonly endingBalance?: number;
  readonly newPurchases?: number;
  readonly newPurchasesDetails?: readonly { readonly name?: string; readonly value?: number }[];
  readonly priceHidden?: boolean;
  readonly serviceOverage?: number;
  readonly totalOverage?: number;
  readonly totalUsage?: number;
  readonly utilized?: number;
}

/** A balance resource. */
export interface Balance {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: BalanceProperties;
}

/** A marketplace usage detail. */
export interface Marketplace {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: Record<string, string | number | boolean | undefined>;
}

/** Result of listing marketplaces. */
export interface MarketplacesListResult {
  readonly nextLink?: string;
  readonly value?: readonly Marketplace[];
}

/** The meter details of a usage record. */
export interface MeterDetails {
  readonly meterCategory?: string;
  readonly meterLocation?: string;
  readonly meterName?: string;
  readonly meterSubCategory?: string;
  readonly pretaxStandardRate?: number;
  readonly totalIncludedQuantity?: number;
  readonly unit?: string;
}

/** A usage detail. */
export interface UsageDetail {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: Record<string, string | number | boolean | MeterDetails | undefined>;
}

/** Result of listing usage details. */
export interface UsageDetailsListResult {
  readonly nextLink?: string;
  readonly value?: readonly UsageDetail[];
}

/** A cost tag. */
export interface CostTag {
  readonly key?: string;
}

/** The properties of a cost tag resource. */
export interface CostTagProperties {
  readonly costTags?: readonly CostTag[];
}

/** A cost tag resource. */
export interface CostTags {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: CostTagProperties;
}

/** A tag. */
export interface Tag {
  readonly key?: string;
}

/** The properties of a tag resource. */
export interface TagProperties {
  readonly tags?: readonly Tag[];
}

/** A resource listing all tags. */
export interface Tags {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: TagProperties;
}

/** A reservation detail. */
export interface ReservationDetails {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: Record<string, string | number | undefined>;
}

/** Result of listing reservation details. */
export interface ReservationDetailsListResult {
  readonly nextLink?: string;
  readonly value?: readonly ReservationDetails[];
}

/** A reservation summary. */
export interface ReservationSummaries {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: Record<string, string | number | undefined>;
}

/** Result of listing reservation summaries. */
export interface ReservationSummariesListResult {
  readonly nextLink?: string;
  readonly value?: readonly ReservationSummaries[];
}

/** A Consumption REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
  };
}

/** Result of listing consumption operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The properties of a price sheet. */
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

/** The price sheet model. */
export interface PriceSheetModel {
  readonly nextLink?: string;
  readonly pricesheets?: readonly PriceSheetProperties[];
}

/** A price sheet resource. */
export interface PriceSheetResult {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: PriceSheetModel;
}

/** A reservation recommendation. */
export interface ReservationRecommendations {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly sku?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: Record<string, string | number | undefined>;
}

/** Result of listing reservation recommendations. */
export interface ReservationRecommendationsListResult {
  readonly nextLink?: string;
  readonly value?: readonly ReservationRecommendations[];
}

/** The current amount of cost tracked for a budget. */
export interface CurrentSpend {
  readonly amount?: number;
  readonly unit?: string;
}

/** Filters applied to a budget. */
export interface Filters {
  readonly meters?: readonly string[];
  readonly resourceGroups?: readonly string[];
  readonly resources?: readonly string[];
  readonly tags?: Record<string, readonly string[]>;
}

/** A budget notification. */
export interface Notification {
  readonly contactEmails: readonly string[];
  readonly contactGroups?: readonly string[];
  readonly contactRoles?: readonly string[];
  readonly enabled: boolean;
  readonly operator: "EqualTo" | "GreaterThan" | "GreaterThanOrEqualTo";
  readonly threshold: number;
}

/** The start and end date for a budget. */
export interface BudgetTimePeriod {
  readonly startDate: string;
  readonly endDate?: string;
}

/** The properties of a budget. */
export interface BudgetProperties {
  readonly amount: number;
  readonly category: "Cost" | "Usage";
  readonly currentSpend?: CurrentSpend;
  readonly filters?: Filters;
  readonly notifications?: Record<string, Notification>;
  readonly timeGrain: "Monthly" | "Quarterly" | "Annually";
  readonly timePeriod: BudgetTimePeriod;
}

/** A budget resource. */
export interface Budget {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: BudgetProperties;
}

/** Result of listing budgets. */
export interface BudgetsListResult {
  readonly nextLink?: string;
  readonly value?: readonly Budget[];
}

/** Constructor options for {@link ConsumptionClient}. */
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

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Paging and filtering parameters shared by list operations. */
export interface ListParams extends CommonParams {
  /** OData filter expression. */
  filter?: string;
  /** Maximum number of results to return. */
  top?: number;
  /** Continuation token from a previous page. */
  skiptoken?: string;
}

/** Parameters of the usage-details list operations. */
export interface UsageDetailsParams extends ListParams {
  /** Expands additional properties or meter details. */
  expand?: string;
  /** OData apply expression used to aggregate usage details. */
  apply?: string;
}

/** Parameters of the marketplace list operations. */
export type MarketplacesParams = ListParams;

/** Parameters of the balance operations. */
export interface BillingAccountParams extends CommonParams {
  /** BillingAccount ID. */
  billingAccountId: string;
}

/** Parameters of the billing-period scoped operations. */
export interface BillingPeriodParams extends BillingAccountParams {
  /** Billing Period Name. */
  billingPeriodName: string;
}

/** Parameters of the department scoped operations. */
export interface DepartmentParams extends CommonParams {
  /** Department ID. */
  departmentId: string;
}

/** Parameters of the billing-period scoped department operations. */
export interface DepartmentBillingPeriodParams extends DepartmentParams {
  /** Billing Period Name. */
  billingPeriodName: string;
}

/** Parameters of the enrollment-account scoped operations. */
export interface EnrollmentAccountParams extends CommonParams {
  /** EnrollmentAccount ID. */
  enrollmentAccountId: string;
}

/** Parameters of the billing-period scoped enrollment-account operations. */
export interface EnrollmentAccountBillingPeriodParams extends EnrollmentAccountParams {
  /** Billing Period Name. */
  billingPeriodName: string;
}

/** Parameters of the subscription scoped operations. */
export interface SubscriptionParams extends CommonParams {
  /** Azure Subscription ID. */
  subscriptionId: string;
}

/** Parameters of the billing-period scoped subscription operations. */
export interface SubscriptionBillingPeriodParams extends SubscriptionParams {
  /** Billing Period Name. */
  billingPeriodName: string;
}

/** Parameters of the price sheet operations. */
export interface PriceSheetParams extends CommonParams {
  /** Expands meter details within the price sheet. */
  expand?: string;
  /** Continuation token from a previous page. */
  skiptoken?: string;
  /** Maximum number of results to return. */
  top?: number;
}

/** Parameters of the reservation detail list operations. */
export interface ReservationDetailsParams extends CommonParams {
  /** Order Id of the reservation. */
  reservationOrderId: string;
  /** Id of the reservation. */
  reservationId?: string;
  /** Filter by usage date range (`ge` / `le`). */
  filter: string;
}

/** Parameters of the reservation summary list operations. */
export interface ReservationSummariesParams extends CommonParams {
  /** Order Id of the reservation. */
  reservationOrderId: string;
  /** Id of the reservation. */
  reservationId?: string;
  /** Can be daily or monthly. */
  grain: Grain;
  /** Filter by usage date range for daily grain. */
  filter?: string;
}

/** Parameters of the reservation recommendations operations. */
export interface ReservationRecommendationsParams extends SubscriptionParams {
  /** Filters by properties/scope and properties/lookBackPeriod. */
  filter?: string;
}

/** Parameters of the tags operation. */
export interface CostTagsParams extends BillingAccountParams {
  /** The cost tags payload to create or update. */
  body?: CostTags;
}

/** Parameters of the budgets list operations. */
export interface BudgetsListParams extends SubscriptionParams {
  /** Azure Resource Group Name. */
  resourceGroupName?: string;
}

/** Parameters of the single budget operations. */
export interface BudgetParams extends SubscriptionParams {
  /** Azure Resource Group Name. */
  resourceGroupName?: string;
  /** Budget Name. */
  budgetName: string;
  /** The budget payload to create or update. */
  body?: Budget;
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
const DEFAULT_API_VERSION = "2018-03-31";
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

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure Consumption Management API.
 *
 * @example
 * const client = new ConsumptionClient({ accessToken: token });
 * const balances = await client.getBalancesByBillingAccount({ billingAccountId: "123456" });
 */
export class ConsumptionClient {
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

  /** `GET` balances for a billing account and billing period. */
  async getBalancesByBillingAccountByBillingPeriod(
    params: BillingPeriodParams
  ): Promise<Balance> {
    return this.json<Balance>({
      method: "GET",
      path: `/providers/Microsoft.Billing/billingAccounts/${encodeSegment(params.billingAccountId, "billingAccountId")}/providers/Microsoft.Billing/billingPeriods/${encodeSegment(params.billingPeriodName, "billingPeriodName")}/providers/Microsoft.Consumption/balances`,
      params,
      query: {},
    });
  }

  /** `GET` marketplaces for a billing account and billing period. */
  async marketplacesByBillingAccountListByBillingPeriod(
    params: BillingPeriodParams & MarketplacesParams
  ): Promise<MarketplacesListResult> {
    return this.json<MarketplacesListResult>({
      method: "GET",
      path: `/providers/Microsoft.Billing/billingAccounts/${encodeSegment(params.billingAccountId, "billingAccountId")}/providers/Microsoft.Billing/billingPeriods/${encodeSegment(params.billingPeriodName, "billingPeriodName")}/providers/Microsoft.Consumption/marketplaces`,
      params,
      query: this.listQuery(params),
    });
  }

  /** `GET` usage details for a billing account and billing period. */
  async usageDetailsByBillingAccountListByBillingPeriod(
    params: BillingPeriodParams & UsageDetailsParams
  ): Promise<UsageDetailsListResult> {
    return this.json<UsageDetailsListResult>({
      method: "GET",
      path: `/providers/Microsoft.Billing/billingAccounts/${encodeSegment(params.billingAccountId, "billingAccountId")}/providers/Microsoft.Billing/billingPeriods/${encodeSegment(params.billingPeriodName, "billingPeriodName")}/providers/Microsoft.Consumption/usageDetails`,
      params,
      query: this.usageQuery(params),
    });
  }

  /** `GET` balances for a billing account. */
  async getBalancesByBillingAccount(params: BillingAccountParams): Promise<Balance> {
    return this.json<Balance>({
      method: "GET",
      path: `/providers/Microsoft.Billing/billingAccounts/${encodeSegment(params.billingAccountId, "billingAccountId")}/providers/Microsoft.Consumption/balances`,
      params,
      query: {},
    });
  }

  /** `GET` cost tags for a billing account. */
  async costTagsGet(params: BillingAccountParams): Promise<CostTags> {
    return this.json<CostTags>({
      method: "GET",
      path: `/providers/Microsoft.Billing/billingAccounts/${encodeSegment(params.billingAccountId, "billingAccountId")}/providers/Microsoft.Consumption/costTags`,
      params,
      query: {},
    });
  }

  /** `PUT` create or update the cost tags of a billing account. */
  async costTagsCreateOrUpdate(params: CostTagsParams): Promise<CostTags> {
    return this.json<CostTags>({
      method: "PUT",
      path: `/providers/Microsoft.Billing/billingAccounts/${encodeSegment(params.billingAccountId, "billingAccountId")}/providers/Microsoft.Consumption/costTags`,
      params,
      query: {},
      body: params.body,
    });
  }

  /** `GET` marketplaces for a billing account. */
  async marketplacesByBillingAccountList(
    params: BillingAccountParams & MarketplacesParams
  ): Promise<MarketplacesListResult> {
    return this.json<MarketplacesListResult>({
      method: "GET",
      path: `/providers/Microsoft.Billing/billingAccounts/${encodeSegment(params.billingAccountId, "billingAccountId")}/providers/Microsoft.Consumption/marketplaces`,
      params,
      query: this.listQuery(params),
    });
  }

  /** `GET` usage details for a billing account. */
  async usageDetailsByBillingAccountList(
    params: BillingAccountParams & UsageDetailsParams
  ): Promise<UsageDetailsListResult> {
    return this.json<UsageDetailsListResult>({
      method: "GET",
      path: `/providers/Microsoft.Billing/billingAccounts/${encodeSegment(params.billingAccountId, "billingAccountId")}/providers/Microsoft.Consumption/usageDetails`,
      params,
      query: this.usageQuery(params),
    });
  }

  /** `GET` marketplaces for a department and billing period. */
  async marketplacesByDepartmentListByBillingPeriod(
    params: DepartmentBillingPeriodParams & MarketplacesParams
  ): Promise<MarketplacesListResult> {
    return this.json<MarketplacesListResult>({
      method: "GET",
      path: `/providers/Microsoft.Billing/departments/${encodeSegment(params.departmentId, "departmentId")}/providers/Microsoft.Billing/billingPeriods/${encodeSegment(params.billingPeriodName, "billingPeriodName")}/providers/Microsoft.Consumption/marketplaces`,
      params,
      query: this.listQuery(params),
    });
  }

  /** `GET` usage details for a department and billing period. */
  async usageDetailsByDepartmentListByBillingPeriod(
    params: DepartmentBillingPeriodParams & UsageDetailsParams
  ): Promise<UsageDetailsListResult> {
    return this.json<UsageDetailsListResult>({
      method: "GET",
      path: `/providers/Microsoft.Billing/departments/${encodeSegment(params.departmentId, "departmentId")}/providers/Microsoft.Billing/billingPeriods/${encodeSegment(params.billingPeriodName, "billingPeriodName")}/providers/Microsoft.Consumption/usageDetails`,
      params,
      query: this.usageQuery(params),
    });
  }

  /** `GET` marketplaces for a department. */
  async marketplacesByDepartmentList(
    params: DepartmentParams & MarketplacesParams
  ): Promise<MarketplacesListResult> {
    return this.json<MarketplacesListResult>({
      method: "GET",
      path: `/providers/Microsoft.Billing/departments/${encodeSegment(params.departmentId, "departmentId")}/providers/Microsoft.Consumption/marketplaces`,
      params,
      query: this.listQuery(params),
    });
  }

  /** `GET` usage details for a department. */
  async usageDetailsByDepartmentList(
    params: DepartmentParams & UsageDetailsParams
  ): Promise<UsageDetailsListResult> {
    return this.json<UsageDetailsListResult>({
      method: "GET",
      path: `/providers/Microsoft.Billing/departments/${encodeSegment(params.departmentId, "departmentId")}/providers/Microsoft.Consumption/usageDetails`,
      params,
      query: this.usageQuery(params),
    });
  }

  /** `GET` marketplaces for an enrollment account and billing period. */
  async marketplacesByEnrollmentAccountsListByBillingPeriod(
    params: EnrollmentAccountBillingPeriodParams & MarketplacesParams
  ): Promise<MarketplacesListResult> {
    return this.json<MarketplacesListResult>({
      method: "GET",
      path: `/providers/Microsoft.Billing/enrollmentAccounts/${encodeSegment(params.enrollmentAccountId, "enrollmentAccountId")}/providers/Microsoft.Billing/billingPeriods/${encodeSegment(params.billingPeriodName, "billingPeriodName")}/providers/Microsoft.Consumption/marketplaces`,
      params,
      query: this.listQuery(params),
    });
  }

  /** `GET` usage details for an enrollment account and billing period. */
  async usageDetailsByEnrollmentAccountListByBillingPeriod(
    params: EnrollmentAccountBillingPeriodParams & UsageDetailsParams
  ): Promise<UsageDetailsListResult> {
    return this.json<UsageDetailsListResult>({
      method: "GET",
      path: `/providers/Microsoft.Billing/enrollmentAccounts/${encodeSegment(params.enrollmentAccountId, "enrollmentAccountId")}/providers/Microsoft.Billing/billingPeriods/${encodeSegment(params.billingPeriodName, "billingPeriodName")}/providers/Microsoft.Consumption/usageDetails`,
      params,
      query: this.usageQuery(params),
    });
  }

  /** `GET` marketplaces for an enrollment account. */
  async marketplacesByEnrollmentAccountsList(
    params: EnrollmentAccountParams & MarketplacesParams
  ): Promise<MarketplacesListResult> {
    return this.json<MarketplacesListResult>({
      method: "GET",
      path: `/providers/Microsoft.Billing/enrollmentAccounts/${encodeSegment(params.enrollmentAccountId, "enrollmentAccountId")}/providers/Microsoft.Consumption/marketplaces`,
      params,
      query: this.listQuery(params),
    });
  }

  /** `GET` usage details for an enrollment account. */
  async usageDetailsByEnrollmentAccountList(
    params: EnrollmentAccountParams & UsageDetailsParams
  ): Promise<UsageDetailsListResult> {
    return this.json<UsageDetailsListResult>({
      method: "GET",
      path: `/providers/Microsoft.Billing/enrollmentAccounts/${encodeSegment(params.enrollmentAccountId, "enrollmentAccountId")}/providers/Microsoft.Consumption/usageDetails`,
      params,
      query: this.usageQuery(params),
    });
  }

  /** `GET` reservation details by reservation order. */
  async reservationsDetailsListByReservationOrder(
    params: ReservationDetailsParams
  ): Promise<ReservationDetailsListResult> {
    return this.json<ReservationDetailsListResult>({
      method: "GET",
      path: `/providers/Microsoft.Capacity/reservationorders/${encodeSegment(params.reservationOrderId, "reservationOrderId")}/providers/Microsoft.Consumption/reservationDetails`,
      params,
      query: { $filter: params.filter },
    });
  }

  /** `GET` reservation summaries by reservation order. */
  async reservationsSummariesListByReservationOrder(
    params: ReservationSummariesParams
  ): Promise<ReservationSummariesListResult> {
    return this.json<ReservationSummariesListResult>({
      method: "GET",
      path: `/providers/Microsoft.Capacity/reservationorders/${encodeSegment(params.reservationOrderId, "reservationOrderId")}/providers/Microsoft.Consumption/reservationSummaries`,
      params,
      query: { grain: params.grain, $filter: params.filter },
    });
  }

  /** `GET` reservation details by reservation order and reservation. */
  async reservationsDetailsListByReservationOrderAndReservation(
    params: ReservationDetailsParams & { reservationId: string }
  ): Promise<ReservationDetailsListResult> {
    return this.json<ReservationDetailsListResult>({
      method: "GET",
      path: `/providers/Microsoft.Capacity/reservationorders/${encodeSegment(params.reservationOrderId, "reservationOrderId")}/reservations/${encodeSegment(params.reservationId, "reservationId")}/providers/Microsoft.Consumption/reservationDetails`,
      params,
      query: { $filter: params.filter },
    });
  }

  /** `GET` reservation summaries by reservation order and reservation. */
  async reservationsSummariesListByReservationOrderAndReservation(
    params: ReservationSummariesParams & { reservationId: string }
  ): Promise<ReservationSummariesListResult> {
    return this.json<ReservationSummariesListResult>({
      method: "GET",
      path: `/providers/Microsoft.Capacity/reservationorders/${encodeSegment(params.reservationOrderId, "reservationOrderId")}/reservations/${encodeSegment(params.reservationId, "reservationId")}/providers/Microsoft.Consumption/reservationSummaries`,
      params,
      query: { grain: params.grain, $filter: params.filter },
    });
  }

  /** `GET` all available consumption operations. */
  async operationsList(params: CommonParams = {}): Promise<OperationListResult> {
    return this.json<OperationListResult>({
      method: "GET",
      path: "/providers/Microsoft.Consumption/operations",
      params,
      query: {},
    });
  }

  /** `GET` all available tag keys for a billing account. */
  async tagsGet(params: BillingAccountParams): Promise<Tags> {
    return this.json<Tags>({
      method: "GET",
      path: `/providers/Microsoft.CostManagement/billingAccounts/${encodeSegment(params.billingAccountId, "billingAccountId")}/providers/Microsoft.Consumption/tags`,
      params,
      query: {},
    });
  }

  /** `GET` marketplaces for a subscription and billing period. */
  async marketplacesListByBillingPeriod(
    params: SubscriptionBillingPeriodParams & MarketplacesParams
  ): Promise<MarketplacesListResult> {
    return this.json<MarketplacesListResult>({
      method: "GET",
      path: `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Billing/billingPeriods/${encodeSegment(params.billingPeriodName, "billingPeriodName")}/providers/Microsoft.Consumption/marketplaces`,
      params,
      query: this.listQuery(params),
    });
  }

  /** `GET` the price sheet for a subscription and billing period. */
  async priceSheetGetByBillingPeriod(
    params: SubscriptionBillingPeriodParams & PriceSheetParams
  ): Promise<PriceSheetResult> {
    return this.json<PriceSheetResult>({
      method: "GET",
      path: `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Billing/billingPeriods/${encodeSegment(params.billingPeriodName, "billingPeriodName")}/providers/Microsoft.Consumption/pricesheets/default`,
      params,
      query: { $expand: params.expand, $skiptoken: params.skiptoken, $top: params.top },
    });
  }

  /** `GET` usage details for a subscription and billing period. */
  async usageDetailsListByBillingPeriod(
    params: SubscriptionBillingPeriodParams & UsageDetailsParams
  ): Promise<UsageDetailsListResult> {
    return this.json<UsageDetailsListResult>({
      method: "GET",
      path: `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Billing/billingPeriods/${encodeSegment(params.billingPeriodName, "billingPeriodName")}/providers/Microsoft.Consumption/usageDetails`,
      params,
      query: this.usageQuery(params),
    });
  }

  /** `GET` all budgets for a subscription. */
  async budgetsList(params: SubscriptionParams): Promise<BudgetsListResult> {
    return this.json<BudgetsListResult>({
      method: "GET",
      path: `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Consumption/budgets`,
      params,
      query: {},
    });
  }

  /** `DELETE` a budget. */
  async budgetsDelete(params: BudgetParams): Promise<void> {
    await this.send({
      method: "DELETE",
      path: this.budgetPath(params.subscriptionId, params.budgetName, params.resourceGroupName),
      params,
      query: {},
    });
  }

  /** `GET` a budget by name. */
  async budgetsGet(params: BudgetParams): Promise<Budget> {
    return this.json<Budget>({
      method: "GET",
      path: this.budgetPath(params.subscriptionId, params.budgetName, params.resourceGroupName),
      params,
      query: {},
    });
  }

  /** `PUT` create or update a budget. */
  async budgetsCreateOrUpdate(params: BudgetParams): Promise<Budget> {
    return this.json<Budget>({
      method: "PUT",
      path: this.budgetPath(params.subscriptionId, params.budgetName, params.resourceGroupName),
      params,
      query: {},
      body: params.body,
    });
  }

  /** `GET` marketplaces for a subscription. */
  async marketplacesList(params: SubscriptionParams & MarketplacesParams): Promise<MarketplacesListResult> {
    return this.json<MarketplacesListResult>({
      method: "GET",
      path: `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Consumption/marketplaces`,
      params,
      query: this.listQuery(params),
    });
  }

  /** `GET` the price sheet for a subscription. */
  async priceSheetGet(params: SubscriptionParams & PriceSheetParams): Promise<PriceSheetResult> {
    return this.json<PriceSheetResult>({
      method: "GET",
      path: `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Consumption/pricesheets/default`,
      params,
      query: { $expand: params.expand, $skiptoken: params.skiptoken, $top: params.top },
    });
  }

  /** `GET` reservation purchase recommendations. */
  async reservationRecommendationsList(
    params: ReservationRecommendationsParams
  ): Promise<ReservationRecommendationsListResult> {
    return this.json<ReservationRecommendationsListResult>({
      method: "GET",
      path: `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Consumption/reservationRecommendations`,
      params,
      query: { $filter: params.filter },
    });
  }

  /** `GET` usage details for a subscription. */
  async usageDetailsList(params: SubscriptionParams & UsageDetailsParams): Promise<UsageDetailsListResult> {
    return this.json<UsageDetailsListResult>({
      method: "GET",
      path: `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Consumption/usageDetails`,
      params,
      query: this.usageQuery(params),
    });
  }

  /** `GET` all budgets for a resource group. */
  async budgetsListByResourceGroupName(
    params: SubscriptionParams & { resourceGroupName: string }
  ): Promise<BudgetsListResult> {
    return this.json<BudgetsListResult>({
      method: "GET",
      path: `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}/providers/Microsoft.Consumption/budgets`,
      params,
      query: {},
    });
  }

  /** `DELETE` a budget in a resource group. */
  async budgetsDeleteByResourceGroupName(params: BudgetParams & { resourceGroupName: string }): Promise<void> {
    await this.send({
      method: "DELETE",
      path: this.budgetPath(params.subscriptionId, params.budgetName, params.resourceGroupName),
      params,
      query: {},
    });
  }

  /** `GET` a budget in a resource group by name. */
  async budgetsGetByResourceGroupName(params: BudgetParams & { resourceGroupName: string }): Promise<Budget> {
    return this.json<Budget>({
      method: "GET",
      path: this.budgetPath(params.subscriptionId, params.budgetName, params.resourceGroupName),
      params,
      query: {},
    });
  }

  /** `PUT` create or update a budget in a resource group. */
  async budgetsCreateOrUpdateByResourceGroupName(
    params: BudgetParams & { resourceGroupName: string }
  ): Promise<Budget> {
    return this.json<Budget>({
      method: "PUT",
      path: this.budgetPath(params.subscriptionId, params.budgetName, params.resourceGroupName),
      params,
      query: {},
      body: params.body,
    });
  }

  private budgetPath(subscriptionId: string, budgetName: string, resourceGroupName?: string): string {
    const scope =
      resourceGroupName === undefined
        ? ""
        : `/resourceGroups/${encodeSegment(resourceGroupName, "resourceGroupName")}`;
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}${scope}/providers/Microsoft.Consumption/budgets/${encodeSegment(budgetName, "budgetName")}`;
  }

  private listQuery(params: MarketplacesParams): Record<string, QueryValue> {
    return { $filter: params.filter, $top: params.top, $skiptoken: params.skiptoken };
  }

  private usageQuery(params: UsageDetailsParams): Record<string, QueryValue> {
    return {
      $expand: params.expand,
      $filter: params.filter,
      $apply: params.apply,
      $skiptoken: params.skiptoken,
      $top: params.top,
    };
  }

  private async json<T>(request: {
    method: string;
    path: string;
    params: CommonParams;
    query: Record<string, QueryValue>;
    body?: unknown;
  }): Promise<T> {
    const response = await this.send(request);
    return decode<T>(await response.text());
  }

  private async send(request: {
    method: string;
    path: string;
    params: CommonParams;
    query: Record<string, QueryValue>;
    body?: unknown;
  }): Promise<Response> {
    const url = this.buildUrl(request.path, {
      "api-version": request.params.apiVersion ?? this.apiVersion,
      ...request.query,
    });

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      request.params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method: request.method, headers, signal: controller.signal };
        if (request.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(request.body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${request.method} ${request.path}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        request.params.signal?.removeEventListener("abort", forwardAbort);
      }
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

/** Convenience factory mirroring `new ConsumptionClient(options)`. */
export function createClient(options: ClientOptions = {}): ConsumptionClient {
  return new ConsumptionClient(options);
}
