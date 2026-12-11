/**
 * Zero-dependency TypeScript SDK for the Azure Consumption Management API
 * (`apisguru-apis-azure.com-consumption-2018-03-31-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Caller-controlled values are validated and encoded before they reach a URL,
 * a header, or a JSON body, so hostile input cannot escape its slot.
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

/** Supplies a bearer token, possibly refreshing it when it has expired. */
export type TokenProvider = () => string | Promise<string> | null | undefined;

/** Options accepted by the OAuth token helpers. */
export interface TokenRefreshOptions {
  /** Fetches a fresh bearer token (one network call per single-flight refresh). */
  refresh: () => Promise<string>;
  /** Milliseconds subtracted from the expiry to refresh early (default 60000). */
  expirySkewMs?: number;
  /** Clock injection used by tests (default `Date.now`). */
  now?: () => number;
}

/** Extra client wiring for OAuth-managed access tokens. */
export interface TokenClientOptions {
  /** Single-flight token manager; when present its token replaces `accessToken`. */
  tokenManager?: OAuthTokenManager;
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
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Error raised when a refreshed OAuth token cannot be obtained. */
export class TokenRefreshError extends Error {
  readonly cause: unknown;

  constructor(message: string, cause: unknown) {
    super(redactSecrets(message));
    this.name = "TokenRefreshError";
    this.cause = cause;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-03-31";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const DIAGNOSTIC_HEADERS = new Set(["x-ms-retry-after-ms", "x-ms-error-occurred", "retry-after-ms"]);

/** Longest accepted single request parameter value. */
const MAX_PARAM_LENGTH = 4096;
/** Longest accepted response body (10 MiB) before parsing is refused. */
const MAX_BODY_LENGTH = 10 * 1024 * 1024;
/** Deepest accepted nesting inside a JSON request body. */
const MAX_BODY_DEPTH = 32;
/** Longest accepted header value. */
const MAX_HEADER_LENGTH = 8192;

const ALLOWED_PROTOCOLS = new Set(["https:", "http:"]);

// Shared path fragments: every endpoint is composed from these once, keeping the
// bundle small while still producing the exact OpenAPI path strings.
const BA = "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}";
const BP = "/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}";
const CU = "/providers/Microsoft.Consumption";
const DE = "/providers/Microsoft.Billing/departments/{departmentId}";
const EA = "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}";
const RO = "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}";
const RS = "/reservations/{reservationId}";
const SU = "/subscriptions/{subscriptionId}";
const RG = "/resourceGroups/{resourceGroupName}";
const CM = "/providers/Microsoft.CostManagement/billingAccounts/{billingAccountId}";
const BN = "/{budgetName}";

function ep(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path, operationId };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  ep("GET", `${BA}${BP}${CU}/balances`, "GetBalancesByBillingAccount_ByBillingPeriod"),
  ep("GET", `${BA}${BP}${CU}/marketplaces`, "MarketplacesByBillingAccount_ListByBillingPeriod"),
  ep("GET", `${BA}${BP}${CU}/usageDetails`, "UsageDetailsByBillingAccount_ListByBillingPeriod"),
  ep("GET", `${BA}${CU}/balances`, "GetBalancesByBillingAccount"),
  ep("GET", `${BA}${CU}/costTags`, "CostTags_Get"),
  ep("PUT", `${BA}${CU}/costTags`, "CostTags_CreateOrUpdate"),
  ep("GET", `${BA}${CU}/marketplaces`, "MarketplacesByBillingAccount_List"),
  ep("GET", `${BA}${CU}/usageDetails`, "UsageDetailsByBillingAccount_List"),
  ep("GET", `${DE}${BP}${CU}/marketplaces`, "MarketplacesByDepartment_ListByBillingPeriod"),
  ep("GET", `${DE}${BP}${CU}/usageDetails`, "UsageDetailsByDepartment_ListByBillingPeriod"),
  ep("GET", `${DE}${CU}/marketplaces`, "MarketplacesByDepartment_List"),
  ep("GET", `${DE}${CU}/usageDetails`, "UsageDetailsByDepartment_List"),
  ep("GET", `${EA}${BP}${CU}/marketplaces`, "MarketplacesByEnrollmentAccounts_ListByBillingPeriod"),
  ep("GET", `${EA}${BP}${CU}/usageDetails`, "UsageDetailsByEnrollmentAccount_ListByBillingPeriod"),
  ep("GET", `${EA}${CU}/marketplaces`, "MarketplacesByEnrollmentAccounts_List"),
  ep("GET", `${EA}${CU}/usageDetails`, "UsageDetailsByEnrollmentAccount_List"),
  ep("GET", `${RO}${CU}/reservationDetails`, "ReservationsDetails_ListByReservationOrder"),
  ep("GET", `${RO}${CU}/reservationSummaries`, "ReservationsSummaries_ListByReservationOrder"),
  ep(
    "GET",
    `${RO}${RS}${CU}/reservationDetails`,
    "ReservationsDetails_ListByReservationOrderAndReservation"
  ),
  ep(
    "GET",
    `${RO}${RS}${CU}/reservationSummaries`,
    "ReservationsSummaries_ListByReservationOrderAndReservation"
  ),
  ep("GET", `${CU}/operations`, "Operations_List"),
  ep("GET", `${CM}${CU}/tags`, "Tags_Get"),
  ep("GET", `${SU}${BP}${CU}/marketplaces`, "Marketplaces_ListByBillingPeriod"),
  ep("GET", `${SU}${BP}${CU}/pricesheets/default`, "PriceSheet_GetByBillingPeriod"),
  ep("GET", `${SU}${BP}${CU}/usageDetails`, "UsageDetails_ListByBillingPeriod"),
  ep("GET", `${SU}${CU}/budgets`, "Budgets_List"),
  ep("DELETE", `${SU}${CU}/budgets${BN}`, "Budgets_Delete"),
  ep("GET", `${SU}${CU}/budgets${BN}`, "Budgets_Get"),
  ep("PUT", `${SU}${CU}/budgets${BN}`, "Budgets_CreateOrUpdate"),
  ep("GET", `${SU}${CU}/marketplaces`, "Marketplaces_List"),
  ep("GET", `${SU}${CU}/pricesheets/default`, "PriceSheet_Get"),
  ep("GET", `${SU}${CU}/reservationRecommendations`, "ReservationRecommendations_List"),
  ep("GET", `${SU}${CU}/usageDetails`, "UsageDetails_List"),
  ep("GET", `${SU}${RG}${CU}/budgets`, "Budgets_ListByResourceGroupName"),
  ep("DELETE", `${SU}${RG}${CU}/budgets${BN}`, "Budgets_DeleteByResourceGroupName"),
  ep("GET", `${SU}${RG}${CU}/budgets${BN}`, "Budgets_GetByResourceGroupName"),
  ep("PUT", `${SU}${RG}${CU}/budgets${BN}`, "Budgets_CreateOrUpdateByResourceGroupName"),
];

/** Object keys that can rewrite a prototype when merged into a plain object. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** True when a key name is a prototype-pollution vector. */
export function isUnsafeKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** Mask anything that looks like a credential before it reaches a message. */
export function redactSecrets(text: string): string {
  return text
    .replace(/\beyJ[\w-]{5,}\.[\w-]{5,}\.[\w-]{5,}/g, "[redacted-token]")
    .replace(/\bBearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/\b(access_token|refresh_token|id_token|client_secret|sig)\s*[=:]\s*[^\s&,;"']+/gi, "$1=[redacted]");
}

/**
 * Deep-copy a value while dropping prototype-pollution keys and refusing
 * hostile shapes (excessive depth or node counts).
 */
export function sanitizeValue(value: unknown, depth = 0, budget = { nodes: 0 }): unknown {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Payload nested too deeply");
  }
  budget.nodes += 1;
  if (budget.nodes > 100_000) {
    throw new Error("Payload too large");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeValue(entry, depth + 1, budget));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const target: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (isUnsafeKey(key)) {
        continue;
      }
      target[key] = sanitizeValue(source[key], depth + 1, budget);
    }
    return target;
  }
  return value;
}

/** Reject a path parameter that is oversized or carries control bytes. */
function checkPathValue(key: string, value: string): void {
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Control character in path parameter: ${key}`);
  }
}

/** Substitute `{name}` placeholders with required, percent-encoded path values. */
function fill(template: string, params: CommonParams): string {
  const bag: Record<string, unknown> = { ...params };
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = bag[key];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    checkPathValue(key, value);
    return encodeURIComponent(value);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Read the aborted flag through a call so TypeScript cannot narrow it. */
export function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Parse a `Retry-After` header given in seconds, milliseconds or HTTP-date form. */
function parseRetryAfter(response: Response, now: number = Date.now()): number | undefined {
  const raw = response.headers.get("Retry-After") ?? response.headers.get("retry-after");
  if (raw !== null && raw.trim().length > 0) {
    const trimmed = raw.trim();
    const seconds = Number(trimmed);
    if (Number.isFinite(seconds)) {
      return seconds > 0 ? seconds * 1000 : 0;
    }
    const date = Date.parse(trimmed);
    if (!Number.isNaN(date)) {
      return Math.max(0, date - now);
    }
  }
  const millis = Number(response.headers.get("x-ms-retry-after-ms") ?? "");
  if (Number.isFinite(millis) && millis > 0) {
    return millis;
  }
  return undefined;
}

/** Cap exponent-based backoff so a long outage never sleeps for minutes. */
export function backoffDelay(baseDelayMs: number, attempt: number, maxDelayMs = 2_000): number {
  const exponential = baseDelayMs * 2 ** Math.min(Math.max(attempt, 0), 16);
  return Math.min(Math.max(exponential, 0), maxDelayMs);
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

/** Read a response body, refusing oversized payloads before they are parsed. */
async function readBody(response: Response): Promise<string> {
  const text = await response.text();
  if (text.length > MAX_BODY_LENGTH) {
    throw new ApiError("Response body too large", response.status, undefined);
  }
  return text;
}

/** Strip CRLF and control characters so a header value can never inject headers. */
function scrubHeaderValue(value: string): string {
  return value.replace(/[\r\n\u0000]+/g, " ").trim();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error("Header value too long");
  }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Validate a header name so it cannot smuggle separators or CRLF. */
function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Single-flight cache around a token refresh callback.
 *
 * Concurrent callers that observe an expired token share one in-flight
 * refresh promise, so a burst of parallel requests performs exactly one
 * refresh call. A rejected refresh is not cached: the next caller retries.
 * Tokens are scrubbed of CRLF before they are ever stored or reused.
 */
export class OAuthTokenManager {
  private token: string | undefined;
  private expiresAt = 0;
  private pending: Promise<string> | undefined;
  private refreshCount = 0;
  private readonly refreshFn: () => Promise<string>;
  private readonly expirySkewMs: number;
  private readonly ttlMs: number;
  private readonly now: () => number;

  constructor(options: TokenRefreshOptions & { ttlMs?: number }) {
    this.refreshFn = options.refresh;
    this.expirySkewMs = options.expirySkewMs ?? 60_000;
    this.ttlMs = options.ttlMs ?? 600_000;
    this.now = options.now ?? Date.now;
  }

  /** Number of refresh calls actually performed (one per single-flight burst). */
  get refreshCalls(): number {
    return this.refreshCount;
  }

  /** Seed a token without calling the refresh callback. */
  seed(token: string, expiresInMs: number): void {
    this.token = scrubHeaderValue(token);
    this.expiresAt = this.now() + expiresInMs;
  }

  /** True when the cached token is missing or inside the expiry skew window. */
  get expired(): boolean {
    return this.token === undefined || this.expiresAt - this.expirySkewMs <= this.now();
  }

  /** Returns a valid token, sharing one refresh across concurrent callers. */
  async getToken(): Promise<string> {
    const cached = this.token;
    if (!this.expired && cached !== undefined) {
      return cached;
    }
    if (this.pending === undefined) {
      this.pending = this.refresh();
    }
    return this.pending;
  }

  private refresh(): Promise<string> {
    this.refreshCount += 1;
    return this.refreshFn().then(
      (token) => {
        const clean = scrubHeaderValue(token);
        if (clean.length === 0) {
          this.pending = undefined;
          throw new TokenRefreshError("OAuth token refresh returned an empty token", undefined);
        }
        this.token = clean;
        this.expiresAt = this.now() + this.ttlMs;
        this.pending = undefined;
        return clean;
      },
      (error: unknown) => {
        this.pending = undefined;
        throw new TokenRefreshError("OAuth token refresh failed", error);
      }
    );
  }
}

/** Full constructor configuration of {@link ConsumptionClient}. */
export type ClientConfig = ClientOptions & TokenClientOptions;

/** Adapt a sync or async token supplier into the async refresher OAuth needs. */
export function tokenRefresher(provider: TokenProvider): () => Promise<string> {
  return async () => {
    const token = await provider();
    if (token === undefined || token === null || token.length === 0) {
      throw new Error("Token provider returned an empty token");
    }
    return token;
  };
}

const listQuery = (p: ListParams): Record<string, QueryValue> => ({
  $filter: p.filter,
  $top: p.top,
  $skiptoken: p.skiptoken,
});

const usageQuery = (p: UsageDetailsParams): Record<string, QueryValue> => ({
  $expand: p.expand,
  $filter: p.filter,
  $apply: p.apply,
  $skiptoken: p.skiptoken,
  $top: p.top,
});

const priceQuery = (p: PriceSheetParams): Record<string, QueryValue> => ({
  $expand: p.expand,
  $skiptoken: p.skiptoken,
  $top: p.top,
});

const filterQuery = (p: { filter?: string }): Record<string, QueryValue> => ({ $filter: p.filter });

const grainQuery = (p: { grain: Grain; filter?: string }): Record<string, QueryValue> => ({
  grain: p.grain,
  $filter: p.filter,
});

const NO_QUERY: Record<string, QueryValue> = {};

/**
 * Typed client for the Azure Consumption Management API.
 *
 * @example
 * const client = new ConsumptionClient({ accessToken: token });
 * const balances = await client.getBalancesByBillingAccount({ billingAccountId: "123456" });
 */
export class ConsumptionClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenManager: OAuthTokenManager | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientConfig = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.origin = new URL(this.baseUrl).origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenManager = options.tokenManager;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (/[\u0000-\u001f\u007f]/.test(relative)) {
      throw new Error("Control character in request path");
    }
    let url: URL;
    try {
      url = new URL(`${base}${relative}`);
    } catch {
      throw new Error("Invalid request path");
    }
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("Credentials in URL are not allowed");
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (!url.pathname.startsWith(new URL(base).pathname)) {
      throw new Error("URL path escaped the base path");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isUnsafeKey(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (text.length > MAX_PARAM_LENGTH) {
          throw new Error(`Query parameter too long: ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** `GET` balances for a billing account and billing period. */
  getBalancesByBillingAccountByBillingPeriod(params: BillingPeriodParams): Promise<Balance> {
    return this.req<Balance>("GET", `${BA}${BP}${CU}/balances`, params, NO_QUERY);
  }

  /** `GET` marketplaces for a billing account and billing period. */
  marketplacesByBillingAccountListByBillingPeriod(
    params: BillingPeriodParams & MarketplacesParams
  ): Promise<MarketplacesListResult> {
    return this.req<MarketplacesListResult>("GET", `${BA}${BP}${CU}/marketplaces`, params, listQuery(params));
  }

  /** `GET` usage details for a billing account and billing period. */
  usageDetailsByBillingAccountListByBillingPeriod(
    params: BillingPeriodParams & UsageDetailsParams
  ): Promise<UsageDetailsListResult> {
    return this.req<UsageDetailsListResult>("GET", `${BA}${BP}${CU}/usageDetails`, params, usageQuery(params));
  }

  /** `GET` balances for a billing account. */
  getBalancesByBillingAccount(params: BillingAccountParams): Promise<Balance> {
    return this.req<Balance>("GET", `${BA}${CU}/balances`, params, NO_QUERY);
  }

  /** `GET` cost tags for a billing account. */
  costTagsGet(params: BillingAccountParams): Promise<CostTags> {
    return this.req<CostTags>("GET", `${BA}${CU}/costTags`, params, NO_QUERY);
  }

  /** `PUT` create or update the cost tags of a billing account. */
  costTagsCreateOrUpdate(params: CostTagsParams): Promise<CostTags> {
    return this.req<CostTags>("PUT", `${BA}${CU}/costTags`, params, NO_QUERY, params.body);
  }

  /** `GET` marketplaces for a billing account. */
  marketplacesByBillingAccountList(
    params: BillingAccountParams & MarketplacesParams
  ): Promise<MarketplacesListResult> {
    return this.req<MarketplacesListResult>("GET", `${BA}${CU}/marketplaces`, params, listQuery(params));
  }

  /** `GET` usage details for a billing account. */
  usageDetailsByBillingAccountList(
    params: BillingAccountParams & UsageDetailsParams
  ): Promise<UsageDetailsListResult> {
    return this.req<UsageDetailsListResult>("GET", `${BA}${CU}/usageDetails`, params, usageQuery(params));
  }

  /** `GET` marketplaces for a department and billing period. */
  marketplacesByDepartmentListByBillingPeriod(
    params: DepartmentBillingPeriodParams & MarketplacesParams
  ): Promise<MarketplacesListResult> {
    return this.req<MarketplacesListResult>("GET", `${DE}${BP}${CU}/marketplaces`, params, listQuery(params));
  }

  /** `GET` usage details for a department and billing period. */
  usageDetailsByDepartmentListByBillingPeriod(
    params: DepartmentBillingPeriodParams & UsageDetailsParams
  ): Promise<UsageDetailsListResult> {
    return this.req<UsageDetailsListResult>("GET", `${DE}${BP}${CU}/usageDetails`, params, usageQuery(params));
  }

  /** `GET` marketplaces for a department. */
  marketplacesByDepartmentList(params: DepartmentParams & MarketplacesParams): Promise<MarketplacesListResult> {
    return this.req<MarketplacesListResult>("GET", `${DE}${CU}/marketplaces`, params, listQuery(params));
  }

  /** `GET` usage details for a department. */
  usageDetailsByDepartmentList(params: DepartmentParams & UsageDetailsParams): Promise<UsageDetailsListResult> {
    return this.req<UsageDetailsListResult>("GET", `${DE}${CU}/usageDetails`, params, usageQuery(params));
  }

  /** `GET` marketplaces for an enrollment account and billing period. */
  marketplacesByEnrollmentAccountsListByBillingPeriod(
    params: EnrollmentAccountBillingPeriodParams & MarketplacesParams
  ): Promise<MarketplacesListResult> {
    return this.req<MarketplacesListResult>("GET", `${EA}${BP}${CU}/marketplaces`, params, listQuery(params));
  }

  /** `GET` usage details for an enrollment account and billing period. */
  usageDetailsByEnrollmentAccountListByBillingPeriod(
    params: EnrollmentAccountBillingPeriodParams & UsageDetailsParams
  ): Promise<UsageDetailsListResult> {
    return this.req<UsageDetailsListResult>("GET", `${EA}${BP}${CU}/usageDetails`, params, usageQuery(params));
  }

  /** `GET` marketplaces for an enrollment account. */
  marketplacesByEnrollmentAccountsList(
    params: EnrollmentAccountParams & MarketplacesParams
  ): Promise<MarketplacesListResult> {
    return this.req<MarketplacesListResult>("GET", `${EA}${CU}/marketplaces`, params, listQuery(params));
  }

  /** `GET` usage details for an enrollment account. */
  usageDetailsByEnrollmentAccountList(
    params: EnrollmentAccountParams & UsageDetailsParams
  ): Promise<UsageDetailsListResult> {
    return this.req<UsageDetailsListResult>("GET", `${EA}${CU}/usageDetails`, params, usageQuery(params));
  }

  /** `GET` reservation details by reservation order. */
  reservationsDetailsListByReservationOrder(
    params: ReservationDetailsParams
  ): Promise<ReservationDetailsListResult> {
    return this.req<ReservationDetailsListResult>("GET", `${RO}${CU}/reservationDetails`, params, filterQuery(params));
  }

  /** `GET` reservation summaries by reservation order. */
  reservationsSummariesListByReservationOrder(
    params: ReservationSummariesParams
  ): Promise<ReservationSummariesListResult> {
    return this.req<ReservationSummariesListResult>("GET", `${RO}${CU}/reservationSummaries`, params, grainQuery(params));
  }

  /** `GET` reservation details by reservation order and reservation. */
  reservationsDetailsListByReservationOrderAndReservation(
    params: ReservationDetailsParams & { reservationId: string }
  ): Promise<ReservationDetailsListResult> {
    return this.req<ReservationDetailsListResult>(
      "GET",
      `${RO}${RS}${CU}/reservationDetails`,
      params,
      filterQuery(params)
    );
  }

  /** `GET` reservation summaries by reservation order and reservation. */
  reservationsSummariesListByReservationOrderAndReservation(
    params: ReservationSummariesParams & { reservationId: string }
  ): Promise<ReservationSummariesListResult> {
    return this.req<ReservationSummariesListResult>(
      "GET",
      `${RO}${RS}${CU}/reservationSummaries`,
      params,
      grainQuery(params)
    );
  }

  /** `GET` all available consumption operations. */
  operationsList(params: CommonParams = {}): Promise<OperationListResult> {
    return this.req<OperationListResult>("GET", `${CU}/operations`, params, NO_QUERY);
  }

  /** `GET` all available tag keys for a billing account. */
  tagsGet(params: BillingAccountParams): Promise<Tags> {
    return this.req<Tags>("GET", `${CM}${CU}/tags`, params, NO_QUERY);
  }

  /** `GET` marketplaces for a subscription and billing period. */
  marketplacesListByBillingPeriod(
    params: SubscriptionBillingPeriodParams & MarketplacesParams
  ): Promise<MarketplacesListResult> {
    return this.req<MarketplacesListResult>("GET", `${SU}${BP}${CU}/marketplaces`, params, listQuery(params));
  }

  /** `GET` the price sheet for a subscription and billing period. */
  priceSheetGetByBillingPeriod(
    params: SubscriptionBillingPeriodParams & PriceSheetParams
  ): Promise<PriceSheetResult> {
    return this.req<PriceSheetResult>("GET", `${SU}${BP}${CU}/pricesheets/default`, params, priceQuery(params));
  }

  /** `GET` usage details for a subscription and billing period. */
  usageDetailsListByBillingPeriod(
    params: SubscriptionBillingPeriodParams & UsageDetailsParams
  ): Promise<UsageDetailsListResult> {
    return this.req<UsageDetailsListResult>("GET", `${SU}${BP}${CU}/usageDetails`, params, usageQuery(params));
  }

  /** `GET` all budgets for a subscription. */
  budgetsList(params: SubscriptionParams): Promise<BudgetsListResult> {
    return this.req<BudgetsListResult>("GET", `${SU}${CU}/budgets`, params, NO_QUERY);
  }

  /** `DELETE` a budget. */
  budgetsDelete(params: BudgetParams): Promise<void> {
    return this.none("DELETE", `${SU}${CU}/budgets${BN}`, params, NO_QUERY);
  }

  /** `GET` a budget by name. */
  budgetsGet(params: BudgetParams): Promise<Budget> {
    return this.req<Budget>("GET", `${SU}${CU}/budgets${BN}`, params, NO_QUERY);
  }

  /** `PUT` create or update a budget. */
  budgetsCreateOrUpdate(params: BudgetParams): Promise<Budget> {
    return this.req<Budget>("PUT", `${SU}${CU}/budgets${BN}`, params, NO_QUERY, params.body);
  }

  /** `GET` marketplaces for a subscription. */
  marketplacesList(params: SubscriptionParams & MarketplacesParams): Promise<MarketplacesListResult> {
    return this.req<MarketplacesListResult>("GET", `${SU}${CU}/marketplaces`, params, listQuery(params));
  }

  /** `GET` the price sheet for a subscription. */
  priceSheetGet(params: SubscriptionParams & PriceSheetParams): Promise<PriceSheetResult> {
    return this.req<PriceSheetResult>("GET", `${SU}${CU}/pricesheets/default`, params, priceQuery(params));
  }

  /** `GET` reservation purchase recommendations. */
  reservationRecommendationsList(
    params: ReservationRecommendationsParams
  ): Promise<ReservationRecommendationsListResult> {
    return this.req<ReservationRecommendationsListResult>(
      "GET",
      `${SU}${CU}/reservationRecommendations`,
      params,
      filterQuery(params)
    );
  }

  /** `GET` usage details for a subscription. */
  usageDetailsList(params: SubscriptionParams & UsageDetailsParams): Promise<UsageDetailsListResult> {
    return this.req<UsageDetailsListResult>("GET", `${SU}${CU}/usageDetails`, params, usageQuery(params));
  }

  /** `GET` all budgets for a resource group. */
  budgetsListByResourceGroupName(
    params: SubscriptionParams & { resourceGroupName: string }
  ): Promise<BudgetsListResult> {
    return this.req<BudgetsListResult>("GET", `${SU}${RG}${CU}/budgets`, params, NO_QUERY);
  }

  /** `DELETE` a budget in a resource group. */
  budgetsDeleteByResourceGroupName(params: BudgetParams & { resourceGroupName: string }): Promise<void> {
    return this.none("DELETE", `${SU}${RG}${CU}/budgets${BN}`, params, NO_QUERY);
  }

  /** `GET` a budget in a resource group by name. */
  budgetsGetByResourceGroupName(params: BudgetParams & { resourceGroupName: string }): Promise<Budget> {
    return this.req<Budget>("GET", `${SU}${RG}${CU}/budgets${BN}`, params, NO_QUERY);
  }

  /** `PUT` create or update a budget in a resource group. */
  budgetsCreateOrUpdateByResourceGroupName(
    params: BudgetParams & { resourceGroupName: string }
  ): Promise<Budget> {
    return this.req<Budget>("PUT", `${SU}${RG}${CU}/budgets${BN}`, params, NO_QUERY, params.body);
  }

  private async req<T>(
    method: string,
    path: string,
    params: CommonParams,
    query: Record<string, QueryValue>,
    body?: unknown
  ): Promise<T> {
    const response = await this.send(method, path, params, query, body);
    if (response.status === 204) {
      return undefined as T;
    }
    return decode<T>(await readBody(response));
  }

  private async none(
    method: string,
    path: string,
    params: CommonParams,
    query: Record<string, QueryValue>
  ): Promise<void> {
    await this.send(method, path, params, query);
  }

  private async send(
    method: string,
    path: string,
    params: CommonParams,
    query: Record<string, QueryValue>,
    body?: unknown
  ): Promise<Response> {
    const url = this.buildUrl(fill(path, params), {
      "api-version": params.apiVersion ?? this.apiVersion,
      ...query,
    });
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeValue(body));
    const callerSignal = params.signal;

    for (let attempt = 0; ; attempt += 1) {
      if (isAborted(callerSignal)) {
        throw new ApiError(`Request aborted by caller for ${method} ${path}`, 0, undefined);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const token = await this.authorization();
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await readBody(response);
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(this.httpMessage(method, path, response), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof TokenRefreshError) {
          throw error;
        }
        if (isAborted(callerSignal)) {
          throw new ApiError(`Request aborted by caller for ${method} ${path}`, 0, error);
        }
        if (controller.signal.aborted) {
          throw new ApiError(`Request timed out after ${this.timeoutMs}ms for ${method} ${path}`, 0, error);
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffDelay(this.baseDelayMs, attempt, this.maxDelayMs));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private async authorization(): Promise<string | undefined> {
    const token = this.tokenManager === undefined ? this.accessToken : await this.tokenManager.getToken();
    return token === undefined ? undefined : scrubHeaderValue(token);
  }

  private httpMessage(method: string, path: string, response: Response): string {
    const suffix: string[] = [];
    response.headers.forEach((value, key) => {
      if (DIAGNOSTIC_HEADERS.has(key.toLowerCase())) {
        suffix.push(`${key.toLowerCase()}=${scrubHeaderValue(value)}`);
      }
    });
    const base = `HTTP ${response.status} for ${method} ${path}`;
    return redactSecrets(suffix.length > 0 ? `${base} (${suffix.join(", ")})` : base);
  }

  private retryDelay(response: Response, attempt: number): number {
    const hinted = parseRetryAfter(response);
    return hinted === undefined
      ? backoffDelay(this.baseDelayMs, attempt, this.maxDelayMs)
      : Math.min(hinted, this.maxDelayMs);
  }
}

/** Convenience factory mirroring `new ConsumptionClient(options)`. */
export function createClient(options: ClientConfig = {}): ConsumptionClient {
  return new ConsumptionClient(options);
}
