/**
 * Zero-dependency TypeScript SDK for the Azure Consumption Management API
 * (2019-04-01-preview). Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | undefined;

export interface Resource {
  id?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export interface ProxyResource {
  eTag?: string;
  id?: string;
  name?: string;
  type?: string;
}

export interface ErrorDetails {
  code?: string;
  message?: string;
}

export interface ErrorResponse {
  error?: ErrorDetails;
}

export interface AdjustmentDetail {
  name?: string;
  value?: number;
}

export interface BalanceProperties {
  adjustmentDetails?: AdjustmentDetail[];
  adjustments?: number;
  azureMarketplaceServiceCharges?: number;
  beginningBalance?: number;
  billingFrequency?: "Month" | "Quarter" | "Year";
  chargesBilledSeparately?: number;
  currency?: string;
  endingBalance?: number;
  newPurchases?: number;
  newPurchasesDetails?: AdjustmentDetail[];
  priceHidden?: boolean;
  serviceOverage?: number;
  totalOverage?: number;
  totalUsage?: number;
  utilized?: number;
}

export interface Balance extends Resource {
  properties?: BalanceProperties;
}

export interface ReservationDetailProperties {
  instanceId?: string;
  reservationId?: string;
  reservationOrderId?: string;
  reservedHours?: number;
  skuName?: string;
  totalReservedQuantity?: number;
  usageDate?: string;
  usedHours?: number;
}

export interface ReservationDetail extends Resource {
  properties?: ReservationDetailProperties;
}

export interface ReservationDetailsListResult {
  nextLink?: string;
  value?: ReservationDetail[];
}

export interface ReservationSummaryProperties {
  avgUtilizationPercentage?: number;
  maxUtilizationPercentage?: number;
  minUtilizationPercentage?: number;
  reservationId?: string;
  reservationOrderId?: string;
  reservedHours?: number;
  skuName?: string;
  usageDate?: string;
  usedHours?: number;
}

export interface ReservationSummary extends Resource {
  properties?: ReservationSummaryProperties;
}

export interface ReservationSummariesListResult {
  nextLink?: string;
  value?: ReservationSummary[];
}

export interface OperationDisplay {
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface Operation {
  display?: OperationDisplay;
  name?: string;
}

export interface OperationListResult {
  nextLink?: string;
  value?: Operation[];
}

export interface ManagementGroupAggregatedCostProperties {
  azureCharges?: number;
  billingPeriodId?: string;
  chargesBilledSeparately?: number;
  children?: ManagementGroupAggregatedCostResult[];
  currency?: string;
  excludedSubscriptions?: string[];
  includedSubscriptions?: string[];
  marketplaceCharges?: number;
  usageEnd?: string;
  usageStart?: string;
}

export interface ManagementGroupAggregatedCostResult extends Resource {
  properties?: ManagementGroupAggregatedCostProperties;
}

export interface MeterDetails {
  meterCategory?: string;
  meterLocation?: string;
  meterName?: string;
  meterSubCategory?: string;
  pretaxStandardRate?: number;
  serviceName?: string;
  serviceTier?: string;
  totalIncludedQuantity?: number;
  unit?: string;
}

export interface MeterDetailsResponse {
  meterCategory?: string;
  meterName?: string;
  meterSubCategory?: string;
  serviceFamily?: string;
  unitOfMeasure?: string;
}

export interface PriceSheetProperties {
  billingPeriodId?: string;
  currencyCode?: string;
  includedQuantity?: number;
  meterDetails?: MeterDetails;
  meterId?: string;
  offerId?: string;
  partNumber?: string;
  unitOfMeasure?: string;
  unitPrice?: number;
}

export interface PriceSheetModel {
  nextLink?: string;
  pricesheets?: PriceSheetProperties[];
}

export interface PriceSheetResult extends Resource {
  properties?: PriceSheetModel;
}

export interface ForecastConfidenceLevel {
  bound?: "Upper" | "Lower";
  percentage?: number;
  value?: number;
}

export interface ForecastProperties {
  charge?: number;
  chargeType?: "Actual" | "Forecast";
  confidenceLevels?: ForecastConfidenceLevel[];
  currency?: string;
  grain?: "Daily" | "Monthly" | "Yearly";
  usageDate?: string;
}

export interface Forecast extends Resource {
  properties?: ForecastProperties;
}

export interface ForecastsListResult {
  value?: Forecast[];
}

export interface ReservationRecommendationProperties {
  costWithNoReservedInstances?: number;
  firstUsageDate?: string;
  lookBackPeriod?: string;
  meterId?: string;
  netSavings?: number;
  recommendedQuantity?: number;
  scope?: string;
  term?: string;
  totalCostWithReservedInstances?: number;
}

export interface ReservationRecommendation extends Resource {
  location?: string;
  sku?: string;
  properties?: ReservationRecommendationProperties;
}

export interface ReservationRecommendationsListResult {
  nextLink?: string;
  value?: ReservationRecommendation[];
}

export interface BudgetTimePeriod {
  endDate?: string;
  startDate: string;
}

export interface CurrentSpend {
  amount?: number;
  unit?: string;
}

export interface Filters {
  meters?: string[];
  resourceGroups?: string[];
  resources?: string[];
  tags?: Record<string, string[]>;
}

export interface Notification {
  contactEmails: string[];
  contactGroups?: string[];
  contactRoles?: string[];
  enabled: boolean;
  operator: "EqualTo" | "GreaterThan" | "GreaterThanOrEqualTo";
  threshold: number;
}

export interface BudgetProperties {
  amount: number;
  category: "Cost" | "Usage";
  currentSpend?: CurrentSpend;
  filters?: Filters;
  notifications?: Record<string, Notification>;
  timeGrain: "Monthly" | "Quarterly" | "Annually";
  timePeriod: BudgetTimePeriod;
}

export interface Budget extends ProxyResource {
  properties?: BudgetProperties;
}

export interface BudgetsListResult {
  nextLink?: string;
  value?: Budget[];
}

export interface ChargeSummaryProperties {
  azureCharges?: number;
  billingPeriodId?: string;
  chargesBilledSeparately?: number;
  currency?: string;
  marketplaceCharges?: number;
  usageEnd?: string;
  usageStart?: string;
}

export interface ChargeSummary extends Resource {
  properties?: ChargeSummaryProperties;
}

export interface MarketplaceProperties {
  accountName?: string;
  additionalProperties?: string;
  billingPeriodId?: string;
  consumedQuantity?: number;
  consumedService?: string;
  costCenter?: string;
  currency?: string;
  departmentName?: string;
  instanceId?: string;
  instanceName?: string;
  isEstimated?: boolean;
  isRecurringCharge?: boolean;
  meterId?: string;
  offerName?: string;
  orderNumber?: string;
  planName?: string;
  pretaxCost?: number;
  publisherName?: string;
  resourceGroup?: string;
  resourceRate?: number;
  subscriptionGuid?: string;
  subscriptionName?: string;
  unitOfMeasure?: string;
  usageEnd?: string;
  usageStart?: string;
}

export interface Marketplace extends Resource {
  properties?: MarketplaceProperties;
}

export interface MarketplacesListResult {
  nextLink?: string;
  value?: Marketplace[];
}

export interface Tag {
  key?: string;
}

export interface TagProperties {
  tags?: Tag[];
}

export interface TagsResult extends ProxyResource {
  properties?: TagProperties;
}

export interface UsageDetailProperties {
  accountName?: string;
  accountOwnerId?: string;
  additionalInfo?: string;
  billingAccountId?: string;
  billingAccountName?: string;
  billingCurrency?: string;
  billingPeriodEndDate?: string;
  billingPeriodStartDate?: string;
  billingProfileId?: string;
  billingProfileName?: string;
  chargeType?: string;
  consumedService?: string;
  cost?: number;
  costCenter?: string;
  date?: string;
  effectivePrice?: number;
  frequency?: string;
  invoiceSection?: string;
  isAzureCreditEligible?: boolean;
  meterDetails?: MeterDetailsResponse;
  meterId?: string;
  offerId?: string;
  partNumber?: string;
  planName?: string;
  product?: string;
  productOrderId?: string;
  productOrderName?: string;
  publisherName?: string;
  publisherType?: string;
  quantity?: number;
  reservationId?: string;
  reservationName?: string;
  resourceGroup?: string;
  resourceId?: string;
  resourceLocation?: string;
  resourceName?: string;
  serviceInfo1?: string;
  serviceInfo2?: string;
  subscriptionId?: string;
  subscriptionName?: string;
  term?: string;
  unitPrice?: number;
}

export interface UsageDetail extends Resource {
  properties?: UsageDetailProperties;
}

export interface UsageDetailsListResult {
  nextLink?: string;
  value?: UsageDetail[];
}

export interface DownloadUrl {
  downloadUrl?: string;
  validTill?: string;
}

export interface UsageDetailsDownloadResponse extends Resource {
  properties?: DownloadUrl;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface BillingAccountScope {
  billingAccountId: string;
}

export interface BillingPeriodScope extends BillingAccountScope {
  billingPeriodName: string;
}

export interface ReservationOrderScope {
  reservationOrderId: string;
}

export interface ReservationScope extends ReservationOrderScope {
  reservationId: string;
}

export interface ManagementGroupScope {
  managementGroupId: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ScopeParams {
  scope: string;
}

export interface BudgetScope extends ScopeParams {
  budgetName: string;
}

export interface CreateBudgetParams extends BudgetScope {
  body: Budget;
}

export interface ListReservationDetailsParams extends ReservationOrderScope {
  filter: string;
}

export interface ListReservationSummariesParams extends ReservationOrderScope {
  grain: "daily" | "monthly";
  filter?: string;
}

export interface ListReservationDetailsByReservationParams extends ReservationScope {
  filter: string;
}

export interface ListReservationSummariesByReservationParams extends ReservationScope {
  grain: "daily" | "monthly";
  filter?: string;
}

export interface PriceSheetParams extends SubscriptionScope {
  expand?: string;
  skipToken?: string;
  top?: number;
}

export interface PriceSheetByBillingPeriodParams extends PriceSheetParams {
  billingPeriodName: string;
}

export interface ListForecastsParams extends SubscriptionScope {
  filter?: string;
}

export interface ListReservationRecommendationsParams extends SubscriptionScope {
  filter?: string;
}

export interface ListMarketplacesParams extends ScopeParams {
  filter?: string;
  top?: number;
  skipToken?: string;
}

export interface ListChargesParams extends ScopeParams {
  filter?: string;
}

export interface ListUsageDetailsParams extends ScopeParams {
  expand?: string;
  filter?: string;
  skipToken?: string;
  top?: number;
  metric?: MetricType;
}

export interface DownloadUsageDetailsParams extends ScopeParams {
  metric?: MetricType;
}

export interface AggregatedCostParams extends ManagementGroupScope {
  filter?: string;
}

export interface AggregatedCostByBillingPeriodParams extends ManagementGroupScope {
  billingPeriodName: string;
}

export type MetricType = "actualcost" | "amortizedcost" | "usage";

export type DataGrain = "daily" | "monthly";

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances",
    operationId: "Balances_GetForBillingPeriodByBillingAccount",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances",
    operationId: "Balances_GetByBillingAccount",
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
    path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost",
    operationId: "AggregatedCost_GetForBillingPeriodByManagementGroup",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost",
    operationId: "AggregatedCost_GetByManagementGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default",
    operationId: "PriceSheet_GetByBillingPeriod",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts",
    operationId: "Forecasts_List",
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
    path: "/{scope}/providers/Microsoft.Consumption/budgets",
    operationId: "Budgets_List",
  },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}",
    operationId: "Budgets_Delete",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}",
    operationId: "Budgets_Get",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}",
    operationId: "Budgets_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Consumption/charges",
    operationId: "Charges_ListByScope",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Consumption/marketplaces",
    operationId: "Marketplaces_List",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Consumption/tags",
    operationId: "Tags_Get",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Consumption/usageDetails",
    operationId: "UsageDetails_List",
  },
  {
    method: "POST",
    path: "/{scope}/providers/Microsoft.Consumption/usageDetails/download",
    operationId: "UsageDetails_Download",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-04-01-preview";

/** Rejects traversal, control characters and encoded dots, then encodes each path segment. */
export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Substitutes every `{param}` placeholder of a path template. */
export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ConsumptionClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, QueryValue>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Gets the balances for a scope by billing period and billingAccountId. */
  async getBalanceForBillingPeriodByBillingAccount(
    params: BillingPeriodScope
  ): Promise<Balance | undefined> {
    const billingAccountId = requireValue("billingAccountId", params.billingAccountId);
    const billingPeriodName = requireValue("billingPeriodName", params.billingPeriodName);
    return this.request<Balance | undefined>(
      "GET",
      buildPath(
        "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances",
        { billingAccountId, billingPeriodName }
      ),
      {}
    );
  }

  /** Gets the balances for a scope by billingAccountId. */
  async getBalanceByBillingAccount(params: BillingAccountScope): Promise<Balance | undefined> {
    const billingAccountId = requireValue("billingAccountId", params.billingAccountId);
    return this.request<Balance | undefined>(
      "GET",
      buildPath(
        "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances",
        { billingAccountId }
      ),
      {}
    );
  }

  /** Lists the reservations details for a provided date range. */
  async listReservationDetailsByReservationOrder(
    params: ListReservationDetailsParams
  ): Promise<ReservationDetailsListResult | undefined> {
    const reservationOrderId = requireValue("reservationOrderId", params.reservationOrderId);
    const filter = requireValue("filter", params.filter);
    return this.request<ReservationDetailsListResult | undefined>(
      "GET",
      buildPath(
        "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails",
        { reservationOrderId }
      ),
      { $filter: filter }
    );
  }

  /** Lists the reservations summaries for daily or monthly grain. */
  async listReservationSummariesByReservationOrder(
    params: ListReservationSummariesParams
  ): Promise<ReservationSummariesListResult | undefined> {
    const reservationOrderId = requireValue("reservationOrderId", params.reservationOrderId);
    const grain = requireValue("grain", params.grain);
    return this.request<ReservationSummariesListResult | undefined>(
      "GET",
      buildPath(
        "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries",
        { reservationOrderId }
      ),
      { grain, $filter: params.filter }
    );
  }

  /** Lists the reservations details for a reservation inside a reservation order. */
  async listReservationDetailsByReservationOrderAndReservation(
    params: ListReservationDetailsByReservationParams
  ): Promise<ReservationDetailsListResult | undefined> {
    const reservationOrderId = requireValue("reservationOrderId", params.reservationOrderId);
    const reservationId = requireValue("reservationId", params.reservationId);
    const filter = requireValue("filter", params.filter);
    return this.request<ReservationDetailsListResult | undefined>(
      "GET",
      buildPath(
        "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails",
        { reservationOrderId, reservationId }
      ),
      { $filter: filter }
    );
  }

  /** Lists the reservations summaries for a reservation inside a reservation order. */
  async listReservationSummariesByReservationOrderAndReservation(
    params: ListReservationSummariesByReservationParams
  ): Promise<ReservationSummariesListResult | undefined> {
    const reservationOrderId = requireValue("reservationOrderId", params.reservationOrderId);
    const reservationId = requireValue("reservationId", params.reservationId);
    const grain = requireValue("grain", params.grain);
    return this.request<ReservationSummariesListResult | undefined>(
      "GET",
      buildPath(
        "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries",
        { reservationOrderId, reservationId }
      ),
      { grain, $filter: params.filter }
    );
  }

  /** Lists all of the available consumption REST API operations. */
  async listOperations(): Promise<OperationListResult | undefined> {
    return this.request<OperationListResult | undefined>(
      "GET",
      "/providers/Microsoft.Consumption/operations",
      {}
    );
  }

  /** Provides the aggregate cost of a management group by specified billing period. */
  async getAggregatedCostForBillingPeriodByManagementGroup(
    params: AggregatedCostByBillingPeriodParams
  ): Promise<ManagementGroupAggregatedCostResult | undefined> {
    const managementGroupId = requireValue("managementGroupId", params.managementGroupId);
    const billingPeriodName = requireValue("billingPeriodName", params.billingPeriodName);
    return this.request<ManagementGroupAggregatedCostResult | undefined>(
      "GET",
      buildPath(
        "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost",
        { managementGroupId, billingPeriodName }
      ),
      {}
    );
  }

  /** Provides the aggregate cost of a management group for the current billing period. */
  async getAggregatedCostByManagementGroup(
    params: AggregatedCostParams
  ): Promise<ManagementGroupAggregatedCostResult | undefined> {
    const managementGroupId = requireValue("managementGroupId", params.managementGroupId);
    return this.request<ManagementGroupAggregatedCostResult | undefined>(
      "GET",
      buildPath(
        "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost",
        { managementGroupId }
      ),
      { $filter: params.filter }
    );
  }

  /** Gets the price sheet for a scope by subscriptionId and billing period. */
  async getPriceSheetByBillingPeriod(
    params: PriceSheetByBillingPeriodParams
  ): Promise<PriceSheetResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const billingPeriodName = requireValue("billingPeriodName", params.billingPeriodName);
    return this.request<PriceSheetResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default",
        { subscriptionId, billingPeriodName }
      ),
      { $expand: params.expand, $skiptoken: params.skipToken, $top: params.top }
    );
  }

  /** Lists the forecast charges by subscriptionId. */
  async listForecasts(params: ListForecastsParams): Promise<ForecastsListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<ForecastsListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts", { subscriptionId }),
      { $filter: params.filter }
    );
  }

  /** Gets the price sheet for a scope by subscriptionId. */
  async getPriceSheet(params: PriceSheetParams): Promise<PriceSheetResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<PriceSheetResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default", {
        subscriptionId,
      }),
      { $expand: params.expand, $skiptoken: params.skipToken, $top: params.top }
    );
  }

  /** List of recommendations for purchasing reserved instances. */
  async listReservationRecommendations(
    params: ListReservationRecommendationsParams
  ): Promise<ReservationRecommendationsListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<ReservationRecommendationsListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations", {
        subscriptionId,
      }),
      { $filter: params.filter }
    );
  }

  /** Lists all budgets for the defined scope. */
  async listBudgets(params: ScopeParams): Promise<BudgetsListResult | undefined> {
    const scope = requireValue("scope", params.scope);
    return this.request<BudgetsListResult | undefined>(
      "GET",
      buildPath("/{scope}/providers/Microsoft.Consumption/budgets", { scope }),
      {}
    );
  }

  /** The operation to delete a budget. */
  async deleteBudget(params: BudgetScope): Promise<void> {
    const scope = requireValue("scope", params.scope);
    const budgetName = requireValue("budgetName", params.budgetName);
    await this.request<undefined>(
      "DELETE",
      buildPath("/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}", { scope, budgetName }),
      {}
    );
  }

  /** Gets the budget for the scope by budget name. */
  async getBudget(params: BudgetScope): Promise<Budget | undefined> {
    const scope = requireValue("scope", params.scope);
    const budgetName = requireValue("budgetName", params.budgetName);
    return this.request<Budget | undefined>(
      "GET",
      buildPath("/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}", { scope, budgetName }),
      {}
    );
  }

  /** The operation to create or update a budget. */
  async createOrUpdateBudget(params: CreateBudgetParams): Promise<Budget | undefined> {
    const scope = requireValue("scope", params.scope);
    const budgetName = requireValue("budgetName", params.budgetName);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Budget | undefined>(
      "PUT",
      buildPath("/{scope}/providers/Microsoft.Consumption/budgets/{budgetName}", { scope, budgetName }),
      {},
      params.body
    );
  }

  /** Lists the charges for the defined scope. */
  async listCharges(params: ListChargesParams): Promise<ChargeSummary | undefined> {
    const scope = requireValue("scope", params.scope);
    return this.request<ChargeSummary | undefined>(
      "GET",
      buildPath("/{scope}/providers/Microsoft.Consumption/charges", { scope }),
      { $filter: params.filter }
    );
  }

  /** Lists the marketplaces for a scope at the defined scope. */
  async listMarketplaces(params: ListMarketplacesParams): Promise<MarketplacesListResult | undefined> {
    const scope = requireValue("scope", params.scope);
    return this.request<MarketplacesListResult | undefined>(
      "GET",
      buildPath("/{scope}/providers/Microsoft.Consumption/marketplaces", { scope }),
      { $filter: params.filter, $top: params.top, $skiptoken: params.skipToken }
    );
  }

  /** Get all available tag keys for the defined scope. */
  async getTags(params: ScopeParams): Promise<TagsResult | undefined> {
    const scope = requireValue("scope", params.scope);
    return this.request<TagsResult | undefined>(
      "GET",
      buildPath("/{scope}/providers/Microsoft.Consumption/tags", { scope }),
      {}
    );
  }

  /** Lists the usage details for the defined scope. */
  async listUsageDetails(params: ListUsageDetailsParams): Promise<UsageDetailsListResult | undefined> {
    const scope = requireValue("scope", params.scope);
    return this.request<UsageDetailsListResult | undefined>(
      "GET",
      buildPath("/{scope}/providers/Microsoft.Consumption/usageDetails", { scope }),
      {
        $expand: params.expand,
        $filter: params.filter,
        $skiptoken: params.skipToken,
        $top: params.top,
        metric: params.metric,
      }
    );
  }

  /** Download usage details data. */
  async downloadUsageDetails(
    params: DownloadUsageDetailsParams
  ): Promise<UsageDetailsDownloadResponse | undefined> {
    const scope = requireValue("scope", params.scope);
    return this.request<UsageDetailsDownloadResponse | undefined>(
      "POST",
      buildPath("/{scope}/providers/Microsoft.Consumption/usageDetails/download", { scope }),
      { metric: params.metric }
    );
  }
}

export function createClient(options: ClientOptions = {}): ConsumptionClient {
  return new ConsumptionClient(options);
}
