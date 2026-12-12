/**
 * Zero-dependency TypeScript SDK for the Azure Consumption Management API
 * (`apisguru-apis-azure.com-consumption-2018-03-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Caller-controlled values are validated and encoded before they reach a URL,
 * a header, or a JSON body, so hostile input cannot escape its slot.
 *
 * Every operation is one row of a table: the typed surface lives on an
 * interface (erased at compile time) and the runtime methods are built once
 * from the table, so each path template and wrapper exists exactly once.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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
  /** Upper bound for a single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}
