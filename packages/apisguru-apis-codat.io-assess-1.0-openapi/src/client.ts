/**
 * Zero-dependency TypeScript SDK for the Codat Assess API
 * (`apisguru-apis-codat.io-assess-1.0-openapi`).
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
  { method: "GET", path: "/companies/{companyId}/reports/enhancedBalanceSheet/accounts", operationId: "get-accounts-for-enhanced-balance-sheet" },
  { method: "GET", path: "/companies/{companyId}/reports/enhancedCashFlow/transactions", operationId: "get-enhanced-cash-flow-transactions" },
  { method: "GET", path: "/companies/{companyId}/reports/enhancedInvoices", operationId: "get-enhanced-invoices-report" },
  { method: "GET", path: "/companies/{companyId}/reports/enhancedProfitAndLoss/accounts", operationId: "get-accounts-for-enhanced-profit-and-loss" },
  { method: "GET", path: "/data/assess/accounts/categories", operationId: "list-available-account-categories" },
  { method: "GET", path: "/data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/details", operationId: "get-data-integrity-details" },
  { method: "GET", path: "/data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/status", operationId: "get-data-integrity-status" },
  { method: "GET", path: "/data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/summaries", operationId: "get-data-integrity-summaries" },
  { method: "GET", path: "/data/companies/{companyId}/assess/excel", operationId: "get-excel-report-generation-status" },
  { method: "POST", path: "/data/companies/{companyId}/assess/excel", operationId: "generate-excel-report" },
  { method: "GET", path: "/data/companies/{companyId}/assess/excel/download", operationId: "get-excel-report" },
  { method: "POST", path: "/data/companies/{companyId}/assess/excel/download", operationId: "download-excel-report" },
  { method: "GET", path: "/data/companies/{companyId}/connections/{connectionId}/assess/accountingMetrics/marketing", operationId: "get-accounting-marketing-metrics" },
  { method: "GET", path: "/data/companies/{companyId}/connections/{connectionId}/assess/accounts/categories", operationId: "list-accounts-categories" },
  { method: "PATCH", path: "/data/companies/{companyId}/connections/{connectionId}/assess/accounts/categories", operationId: "update-accounts-categories" },
  { method: "GET", path: "/data/companies/{companyId}/connections/{connectionId}/assess/accounts/{accountId}/categories", operationId: "get-account-category" },
  { method: "PATCH", path: "/data/companies/{companyId}/connections/{connectionId}/assess/accounts/{accountId}/categories", operationId: "update-account-category" },
  { method: "GET", path: "/data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/customerRetention", operationId: "get-commerce-customer-retention-metrics" },
  { method: "GET", path: "/data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/lifetimeValue", operationId: "get-commerce-lifetime-value-metrics" },
  { method: "GET", path: "/data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/orders", operationId: "get-commerce-orders-metrics" },
  { method: "GET", path: "/data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/refunds", operationId: "get-commerce-refunds-metrics" },
  { method: "GET", path: "/data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/revenue", operationId: "get-commerce-revenue-metrics" },
  { method: "GET", path: "/data/companies/{companyId}/connections/{connectionId}/assess/enhancedBalanceSheet", operationId: "get-enhanced-balance-sheet" },
  { method: "GET", path: "/data/companies/{companyId}/connections/{connectionId}/assess/enhancedProfitAndLoss", operationId: "get-enhanced-profit-and-loss" },
  { method: "GET", path: "/data/companies/{companyId}/connections/{connectionId}/assess/financialMetrics", operationId: "get-enhanced-financial-metrics" },
  { method: "GET", path: "/data/companies/{companyId}/connections/{connectionId}/assess/subscriptions/mrr", operationId: "get-recurring-revenue-metrics" },
  { method: "GET", path: "/data/companies/{companyId}/connections/{connectionId}/assess/subscriptions/process", operationId: "request-recurring-revenue-metrics" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON document returned by the API. */
export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
export interface JsonObject {
  [key: string]: JsonValue | undefined;
}

/** The period unit of time returned. */
export type PeriodUnit = "Day" | "Week" | "Month" | "Year";

/** The type of Excel report to generate or download. */
export type ExcelReportType = "audit" | "enhancedFinancials";

/** A Codat data type usable with the data integrity endpoints. */
export type DataIntegrityDataType =
  | "banking-accounts"
  | "banking-transactions"
  | "bankAccounts"
  | "accountTransactions";

/** The current status of the most recently run matching algorithm. */
export type IntegrityStatus = "Unknown" | "DoesNotExist" | "Error" | "Complete";

/** Hypertext reference. */
export interface HalRef {
  href?: string;
}

/** HAL links of a paged response. */
export interface Links {
  self?: HalRef;
  current?: HalRef;
  next?: HalRef;
  previous?: HalRef;
}

/** Paging metadata shared by list responses. */
export interface PagingInfo {
  pageNumber?: number;
  pageSize?: number;
  totalResults?: number;
  _links?: Links;
}

/** Additional information about a report. */
export interface ReportInfo {
  companyName?: string;
  currency?: string;
  generatedDate?: string;
  pageNumber?: number;
  pageSize?: number;
  reportName?: string;
  totalResults?: number;
}

/** A measure of an Assess report. */
export interface Measure {
  displayName?: string;
  index?: number;
  type?: string;
  units?: string;
}

/** One item of an Assess report dimension. */
export interface DimensionItem {
  dataType?: string;
  displayName?: string;
  end?: string;
  id?: string;
  index?: number;
  name?: string;
  start?: string;
  value?: string;
}

/** A dimension of an Assess report. */
export interface Dimension {
  displayName?: string;
  index?: number;
  items?: DimensionItem[];
  type?: string;
}

/** A measure value inside a report component. */
export interface ComponentMeasure {
  index?: number;
  measureDisplayName?: string;
  value?: number;
}

/** A node of the Assess report data tree. */
export interface ReportComponent {
  components?: ReportComponent[];
  dimension?: number;
  dimensionDisplayName?: string;
  item?: number;
  itemDisplayName?: string;
  measures?: ComponentMeasure[];
}

/** An error reported alongside an Assess report. */
export interface ReportError {
  details?: Record<string, string[]>;
  message?: string;
  type?: string;
}

/** The common Assess report envelope. */
export interface Report {
  dimensions?: Dimension[];
  errors?: ReportError[];
  measures?: Measure[];
  reportData?: ReportComponent[];
  reportInfo?: Record<string, string>;
}

/** Enhanced balance sheet / profit and loss accounts report. */
export interface EnhancedReport {
  reportInfo?: ReportInfo;
  reportItems?: JsonObject[];
}

/** Enhanced cash flow transactions report. */
export interface EnhancedCashFlowTransactions {
  dataSources?: JsonObject[];
  reportInfo?: ReportInfo;
  reportItems?: JsonObject[];
}

/** Enhanced invoices report. */
export interface EnhancedInvoicesReport {
  reportInfo?: ReportInfo;
  reportItems?: JsonObject[];
}

/** A chart of accounts category. */
export interface AccountCategory {
  detailType?: string;
  subtype?: string;
  type?: string;
}

/** A fully described account category. */
export interface CategoryDetail extends AccountCategory {
  detailTypeDescription?: string;
  detailTypeDisplayName?: string;
  subtypeDisplayName?: string;
}

/** The list of available account categories. */
export type Categories = CategoryDetail[];

/** Reference to an account of the accounting platform. */
export interface AccountRef {
  id?: string;
  name?: string;
}

/** An account category carrying its last modification date. */
export interface AccountCategoryDeprecated extends AccountCategory {
  modifiedDate?: string;
}

/** Suggested and confirmed categories of a single account. */
export interface CategorisedAccount {
  accountRef?: AccountRef;
  confirmed?: AccountCategoryDeprecated;
  suggested?: AccountCategoryDeprecated;
}

/** A page of categorised accounts. */
export interface CategorisedAccounts extends PagingInfo {
  results?: CategorisedAccount[];
}

/** Payload confirming categories for a batch of accounts. */
export interface ConfirmCategories {
  categories?: { accountRef?: { id: string }; confirmed?: AccountCategory }[];
}

/** Payload confirming the category of one account. */
export interface ConfirmCategory {
  confirmed: AccountCategory;
}

/** A detailed data integrity record. */
export interface DataIntegrityDetails {
  amount?: number;
  connectionId?: string;
  currency?: string;
  date?: string;
  description?: string;
  id?: string;
  matches?: JsonObject[];
  type?: string;
}

/** A page of data integrity details. */
export interface Details extends PagingInfo {
  results?: DataIntegrityDetails[];
}

/** Status of the matching algorithm for a company data type. */
export interface DataIntegrityStatus {
  amounts?: { currency?: string; max?: number; min?: number };
  connectionIds?: { source?: string[]; target?: string[] };
  dates?: {
    maxDate?: string;
    maxOverlappingDate?: string;
    minDate?: string;
    minOverlappingDate?: string;
  };
  statusInfo?: { currentStatus?: IntegrityStatus; lastMatched?: string; statusMessage?: string };
  type?: string;
}

/** Envelope of the data integrity status endpoint. */
export interface Status {
  metadata?: DataIntegrityStatus[];
}

/** Summary of matched versus unmatched records. */
export interface DataIntegritySummary {
  byAmount?: {
    currency?: string;
    matchPercentage?: number;
    matched?: number;
    total?: number;
    unmatched?: number;
  };
  byCount?: {
    matchPercentage?: number;
    matched?: number;
    total?: number;
    unmatched?: number;
  };
  type?: string;
}

/** Envelope of the data integrity summaries endpoint. */
export interface Summaries {
  summaries?: DataIntegritySummary[];
}

/** Status of an Excel report generation. */
export interface ExcelStatus {
  errorMessage?: string;
  fileSize?: number;
  inProgress?: boolean;
  lastGenerated?: string;
  lastInvocationId?: string;
  queued?: string;
  reportType?: string;
  success?: boolean;
}

/** An error attached to a financial metric. */
export interface FinancialMetricError {
  message?: string;
  type?: "DataNotSynced" | "DataNotSupported" | "DataSyncFailed" | "DataTypeNotEnabled";
}

/** One financial metric with its per-period values. */
export interface FinancialMetric {
  errors?: { details?: Record<string, string[]>; message?: string; type?: string }[];
  key?: string;
  metricUnit?: "Ratio" | "Money";
  name?: string;
  periods?: {
    errors?: { details?: Record<string, string[]>; massage?: string; type?: string }[];
    fromDate?: string;
    inputs?: { name?: string; value?: number }[];
    toDate?: string;
    value?: number;
  }[];
}

/** All available financial metrics for a company. */
export interface FinancialMetrics {
  currency?: string;
  errors?: FinancialMetricError[];
  metrics?: FinancialMetric[];
  periodUnit?: "Month" | "Week" | "Day";
}

/** Parameters accepted by the paged report endpoints. */
export type PagingQuery = { page: number; pageSize?: number; query?: string };

/** Parameters accepted by the ordered paged report endpoints. */
export type OrderedPagingQuery = { page: number; pageSize?: number; query?: string; orderBy?: string };

/** Parameters accepted by the account statement endpoints. */
export type DateRangeQuery = { reportDate: string; numberOfPeriods: number };

/** Parameters accepted by the period based report endpoints. */
export type DisplayRangeQuery = {
  reportDate: string;
  numberOfPeriods: number;
  periodLength: number;
  includeDisplayNames?: boolean;
};

/** Parameters accepted by the period unit based report endpoints. */
export type PeriodQuery = {
  reportDate: string;
  numberOfPeriods: number;
  periodLength: number;
  periodUnit: PeriodUnit;
  includeDisplayNames?: boolean;
};

/** Parameters accepted by the marketing metrics endpoint. */
export type MarketingQuery = {
  reportDate: string;
  numberOfPeriods: number;
  periodLength: number;
  periodUnit: PeriodUnit;
  includeDisplayNames?: boolean;
  showInputValues?: boolean;
};

/** Parameters accepted by the financial metrics endpoint. */
export type FinancialMetricsQuery = {
  reportDate: string;
  numberOfPeriods: number;
  periodLength: number;
  showMetricInputs?: boolean;
};

/** Parameters accepted by the Excel report endpoints. */
export type ExcelQuery = { reportType: ExcelReportType };

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `Authorization` header when no header is given. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://api.codat.io";
const RETRYABLE_STATUS = new Set<number>([408, 429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Codat Assess API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.CODAT_API_KEY });
 * const report = await client.getEnhancedBalanceSheet("company-id", "connection-id", {
 *   reportDate: "2023-01-31",
 *   periodLength: 1,
 *   numberOfPeriods: 3,
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? (options.apiKey ? { Authorization: options.apiKey } : {});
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

  /** `GET /companies/{companyId}/reports/enhancedBalanceSheet/accounts` */
  getAccountsForEnhancedBalanceSheet(
    companyId: string,
    params: DateRangeQuery,
    options: RequestOptions = {}
  ): Promise<EnhancedReport> {
    const path = fillPath("/companies/{companyId}/reports/enhancedBalanceSheet/accounts", { companyId });
    return this.request<EnhancedReport>("GET", path, params, options);
  }

  /** `GET /companies/{companyId}/reports/enhancedCashFlow/transactions` */
  getEnhancedCashFlowTransactions(
    companyId: string,
    params: PagingQuery,
    options: RequestOptions = {}
  ): Promise<EnhancedCashFlowTransactions> {
    const path = fillPath("/companies/{companyId}/reports/enhancedCashFlow/transactions", { companyId });
    return this.request<EnhancedCashFlowTransactions>("GET", path, params, options);
  }

  /** `GET /companies/{companyId}/reports/enhancedInvoices` */
  getEnhancedInvoicesReport(
    companyId: string,
    params: PagingQuery,
    options: RequestOptions = {}
  ): Promise<EnhancedInvoicesReport> {
    const path = fillPath("/companies/{companyId}/reports/enhancedInvoices", { companyId });
    return this.request<EnhancedInvoicesReport>("GET", path, params, options);
  }

  /** `GET /companies/{companyId}/reports/enhancedProfitAndLoss/accounts` */
  getAccountsForEnhancedProfitAndLoss(
    companyId: string,
    params: DateRangeQuery,
    options: RequestOptions = {}
  ): Promise<EnhancedReport> {
    const path = fillPath("/companies/{companyId}/reports/enhancedProfitAndLoss/accounts", { companyId });
    return this.request<EnhancedReport>("GET", path, params, options);
  }

  /** `GET /data/assess/accounts/categories` */
  listAvailableAccountCategories(options: RequestOptions = {}): Promise<Categories> {
    return this.request<Categories>("GET", "/data/assess/accounts/categories", {}, options);
  }

  /** `GET /data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/details` */
  getDataIntegrityDetails(
    companyId: string,
    dataType: DataIntegrityDataType,
    params: OrderedPagingQuery,
    options: RequestOptions = {}
  ): Promise<Details> {
    const path = fillPath(
      "/data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/details",
      { companyId, dataType }
    );
    return this.request<Details>("GET", path, params, options);
  }

  /** `GET /data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/status` */
  getDataIntegrityStatus(
    companyId: string,
    dataType: DataIntegrityDataType,
    options: RequestOptions = {}
  ): Promise<Status> {
    const path = fillPath(
      "/data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/status",
      { companyId, dataType }
    );
    return this.request<Status>("GET", path, {}, options);
  }

  /** `GET /data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/summaries` */
  getDataIntegritySummaries(
    companyId: string,
    dataType: DataIntegrityDataType,
    params: { query?: string } = {},
    options: RequestOptions = {}
  ): Promise<Summaries> {
    const path = fillPath(
      "/data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/summaries",
      { companyId, dataType }
    );
    return this.request<Summaries>("GET", path, params, options);
  }

  /** `GET /data/companies/{companyId}/assess/excel` */
  getExcelReportGenerationStatus(
    companyId: string,
    params: ExcelQuery,
    options: RequestOptions = {}
  ): Promise<ExcelStatus> {
    const path = fillPath("/data/companies/{companyId}/assess/excel", { companyId });
    return this.request<ExcelStatus>("GET", path, params, options);
  }

  /** `POST /data/companies/{companyId}/assess/excel` */
  generateExcelReport(
    companyId: string,
    params: ExcelQuery,
    options: RequestOptions = {}
  ): Promise<ExcelStatus> {
    const path = fillPath("/data/companies/{companyId}/assess/excel", { companyId });
    return this.request<ExcelStatus>("POST", path, params, options);
  }

  /** `GET /data/companies/{companyId}/assess/excel/download` */
  getExcelReport(companyId: string, params: ExcelQuery, options: RequestOptions = {}): Promise<Uint8Array> {
    const path = fillPath("/data/companies/{companyId}/assess/excel/download", { companyId });
    return this.requestBinary("GET", path, params, options);
  }

  /** `POST /data/companies/{companyId}/assess/excel/download` */
  downloadExcelReport(companyId: string, params: ExcelQuery, options: RequestOptions = {}): Promise<Uint8Array> {
    const path = fillPath("/data/companies/{companyId}/assess/excel/download", { companyId });
    return this.requestBinary("POST", path, params, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/accountingMetrics/marketing` */
  getAccountingMarketingMetrics(
    companyId: string,
    connectionId: string,
    params: MarketingQuery,
    options: RequestOptions = {}
  ): Promise<Report[]> {
    const path = fillPath(
      "/data/companies/{companyId}/connections/{connectionId}/assess/accountingMetrics/marketing",
      { companyId, connectionId }
    );
    return this.request<Report[]>("GET", path, params, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/accounts/categories` */
  listAccountsCategories(
    companyId: string,
    connectionId: string,
    params: OrderedPagingQuery,
    options: RequestOptions = {}
  ): Promise<CategorisedAccounts> {
    const path = fillPath(
      "/data/companies/{companyId}/connections/{connectionId}/assess/accounts/categories",
      { companyId, connectionId }
    );
    return this.request<CategorisedAccounts>("GET", path, params, options);
  }

  /** `PATCH /data/companies/{companyId}/connections/{connectionId}/assess/accounts/categories` */
  updateAccountsCategories(
    companyId: string,
    connectionId: string,
    body: ConfirmCategories,
    options: RequestOptions = {}
  ): Promise<CategorisedAccount[]> {
    const path = fillPath(
      "/data/companies/{companyId}/connections/{connectionId}/assess/accounts/categories",
      { companyId, connectionId }
    );
    return this.request<CategorisedAccount[]>("PATCH", path, {}, options, body);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/accounts/{accountId}/categories` */
  getAccountCategory(
    companyId: string,
    connectionId: string,
    accountId: string,
    options: RequestOptions = {}
  ): Promise<CategorisedAccount> {
    const path = fillPath(
      "/data/companies/{companyId}/connections/{connectionId}/assess/accounts/{accountId}/categories",
      { companyId, connectionId, accountId }
    );
    return this.request<CategorisedAccount>("GET", path, {}, options);
  }

  /** `PATCH /data/companies/{companyId}/connections/{connectionId}/assess/accounts/{accountId}/categories` */
  updateAccountCategory(
    companyId: string,
    connectionId: string,
    accountId: string,
    body: ConfirmCategory,
    options: RequestOptions = {}
  ): Promise<CategorisedAccount> {
    const path = fillPath(
      "/data/companies/{companyId}/connections/{connectionId}/assess/accounts/{accountId}/categories",
      { companyId, connectionId, accountId }
    );
    return this.request<CategorisedAccount>("PATCH", path, {}, options, body);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/customerRetention` */
  getCommerceCustomerRetentionMetrics(
    companyId: string,
    connectionId: string,
    params: PeriodQuery,
    options: RequestOptions = {}
  ): Promise<Report[]> {
    const path = fillPath(
      "/data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/customerRetention",
      { companyId, connectionId }
    );
    return this.request<Report[]>("GET", path, params, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/lifetimeValue` */
  getCommerceLifetimeValueMetrics(
    companyId: string,
    connectionId: string,
    params: PeriodQuery,
    options: RequestOptions = {}
  ): Promise<Report[]> {
    const path = fillPath(
      "/data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/lifetimeValue",
      { companyId, connectionId }
    );
    return this.request<Report[]>("GET", path, params, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/orders` */
  getCommerceOrdersMetrics(
    companyId: string,
    connectionId: string,
    params: PeriodQuery,
    options: RequestOptions = {}
  ): Promise<Report[]> {
    const path = fillPath(
      "/data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/orders",
      { companyId, connectionId }
    );
    return this.request<Report[]>("GET", path, params, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/refunds` */
  getCommerceRefundsMetrics(
    companyId: string,
    connectionId: string,
    params: PeriodQuery,
    options: RequestOptions = {}
  ): Promise<Report[]> {
    const path = fillPath(
      "/data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/refunds",
      { companyId, connectionId }
    );
    return this.request<Report[]>("GET", path, params, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/revenue` */
  getCommerceRevenueMetrics(
    companyId: string,
    connectionId: string,
    params: PeriodQuery,
    options: RequestOptions = {}
  ): Promise<Report[]> {
    const path = fillPath(
      "/data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/revenue",
      { companyId, connectionId }
    );
    return this.request<Report[]>("GET", path, params, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/enhancedBalanceSheet` */
  getEnhancedBalanceSheet(
    companyId: string,
    connectionId: string,
    params: DisplayRangeQuery,
    options: RequestOptions = {}
  ): Promise<Report> {
    const path = fillPath(
      "/data/companies/{companyId}/connections/{connectionId}/assess/enhancedBalanceSheet",
      { companyId, connectionId }
    );
    return this.request<Report>("GET", path, params, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/enhancedProfitAndLoss` */
  getEnhancedProfitAndLoss(
    companyId: string,
    connectionId: string,
    params: DisplayRangeQuery,
    options: RequestOptions = {}
  ): Promise<Report> {
    const path = fillPath(
      "/data/companies/{companyId}/connections/{connectionId}/assess/enhancedProfitAndLoss",
      { companyId, connectionId }
    );
    return this.request<Report>("GET", path, params, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/financialMetrics` */
  getEnhancedFinancialMetrics(
    companyId: string,
    connectionId: string,
    params: FinancialMetricsQuery,
    options: RequestOptions = {}
  ): Promise<FinancialMetrics> {
    const path = fillPath(
      "/data/companies/{companyId}/connections/{connectionId}/assess/financialMetrics",
      { companyId, connectionId }
    );
    return this.request<FinancialMetrics>("GET", path, params, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/subscriptions/mrr` */
  getRecurringRevenueMetrics(
    companyId: string,
    connectionId: string,
    options: RequestOptions = {}
  ): Promise<Report> {
    const path = fillPath(
      "/data/companies/{companyId}/connections/{connectionId}/assess/subscriptions/mrr",
      { companyId, connectionId }
    );
    return this.request<Report>("GET", path, {}, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/subscriptions/process` */
  requestRecurringRevenueMetrics(
    companyId: string,
    connectionId: string,
    options: RequestOptions = {}
  ): Promise<Report> {
    const path = fillPath(
      "/data/companies/{companyId}/connections/{connectionId}/assess/subscriptions/process",
      { companyId, connectionId }
    );
    return this.request<Report>("GET", path, {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const response = await this.send(method, path, query, options, body);
    const text = await response.text();
    if (text.length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", response.status, text);
    }
  }

  private async requestBinary(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<Uint8Array> {
    const response = await this.send(method, path, query, options);
    return new Uint8Array(await response.arrayBuffer());
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<Response> {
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        try {
          parsed = text.length === 0 ? undefined : JSON.parse(text);
        } catch {
          parsed = text;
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
