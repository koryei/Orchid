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

const RETRYABLE = [408, 429, 502, 503, 504];

const reports = "/companies/{companyId}/reports";
const data = "/data/companies/{companyId}/assess";
const integrity = `${data}/dataTypes/{dataType}/dataIntegrity`;
const excel = `${data}/excel`;
const assess = `/data/companies/{companyId}/connections/{connectionId}/assess`;

/** Every path template of the API, declared exactly once. */
const R = [
  `${reports}/enhancedBalanceSheet/accounts`,
  `${reports}/enhancedCashFlow/transactions`,
  `${reports}/enhancedInvoices`,
  `${reports}/enhancedProfitAndLoss/accounts`,
  "/data/assess/accounts/categories",
  `${integrity}/details`,
  `${integrity}/status`,
  `${integrity}/summaries`,
  excel,
  `${excel}/download`,
  `${assess}/accountingMetrics/marketing`,
  `${assess}/accounts/categories`,
  `${assess}/accounts/{accountId}/categories`,
  `${assess}/commerceMetrics/customerRetention`,
  `${assess}/commerceMetrics/lifetimeValue`,
  `${assess}/commerceMetrics/orders`,
  `${assess}/commerceMetrics/refunds`,
  `${assess}/commerceMetrics/revenue`,
  `${assess}/enhancedBalanceSheet`,
  `${assess}/enhancedProfitAndLoss`,
  `${assess}/financialMetrics`,
  `${assess}/subscriptions/mrr`,
  `${assess}/subscriptions/process`,
];

/**
 * `[HTTP method, path index, SDK method]` for every operation of the document.
 * The OpenAPI `operationId` is the kebab-case form of the SDK method name.
 */
const OPS: readonly (readonly [string, number, string])[] = [
  ["GET", 0, "getAccountsForEnhancedBalanceSheet"],
  ["GET", 1, "getEnhancedCashFlowTransactions"],
  ["GET", 2, "getEnhancedInvoicesReport"],
  ["GET", 3, "getAccountsForEnhancedProfitAndLoss"],
  ["GET", 4, "listAvailableAccountCategories"],
  ["GET", 5, "getDataIntegrityDetails"],
  ["GET", 6, "getDataIntegrityStatus"],
  ["GET", 7, "getDataIntegritySummaries"],
  ["GET", 8, "getExcelReportGenerationStatus"],
  ["POST", 8, "generateExcelReport"],
  ["GET", 9, "getExcelReport"],
  ["POST", 9, "downloadExcelReport"],
  ["GET", 10, "getAccountingMarketingMetrics"],
  ["GET", 11, "listAccountsCategories"],
  ["PATCH", 11, "updateAccountsCategories"],
  ["GET", 12, "getAccountCategory"],
  ["PATCH", 12, "updateAccountCategory"],
  ["GET", 13, "getCommerceCustomerRetentionMetrics"],
  ["GET", 14, "getCommerceLifetimeValueMetrics"],
  ["GET", 15, "getCommerceOrdersMetrics"],
  ["GET", 16, "getCommerceRefundsMetrics"],
  ["GET", 17, "getCommerceRevenueMetrics"],
  ["GET", 18, "getEnhancedBalanceSheet"],
  ["GET", 19, "getEnhancedProfitAndLoss"],
  ["GET", 20, "getEnhancedFinancialMetrics"],
  ["GET", 21, "getRecurringRevenueMetrics"],
  ["GET", 22, "requestRecurringRevenueMetrics"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, route, name]) => ({
  method,
  path: R[route] ?? "",
  operationId: name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`),
}));

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

const NONE: Record<string, never> = {};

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
  private readonly H: Readonly<Record<string, string>>;
  private readonly T: number;
  private readonly N: number;
  private readonly D: number;
  private readonly F: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://api.codat.io";
    this.H = options.headers ?? (options.apiKey ? { Authorization: options.apiKey } : {});
    this.T = options.timeoutMs ?? 15_000;
    this.N = options.maxRetries ?? 2;
    this.D = options.baseDelayMs ?? 50;
    this.F = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, params?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(params ?? {})) {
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
    return this.call<EnhancedReport>(0, { companyId }, params, options);
  }

  /** `GET /companies/{companyId}/reports/enhancedCashFlow/transactions` */
  getEnhancedCashFlowTransactions(
    companyId: string,
    params: PagingQuery,
    options: RequestOptions = {}
  ): Promise<EnhancedCashFlowTransactions> {
    return this.call<EnhancedCashFlowTransactions>(1, { companyId }, params, options);
  }

  /** `GET /companies/{companyId}/reports/enhancedInvoices` */
  getEnhancedInvoicesReport(
    companyId: string,
    params: PagingQuery,
    options: RequestOptions = {}
  ): Promise<EnhancedInvoicesReport> {
    return this.call<EnhancedInvoicesReport>(2, { companyId }, params, options);
  }

  /** `GET /companies/{companyId}/reports/enhancedProfitAndLoss/accounts` */
  getAccountsForEnhancedProfitAndLoss(
    companyId: string,
    params: DateRangeQuery,
    options: RequestOptions = {}
  ): Promise<EnhancedReport> {
    return this.call<EnhancedReport>(3, { companyId }, params, options);
  }

  /** `GET /data/assess/accounts/categories` */
  listAvailableAccountCategories(options: RequestOptions = {}): Promise<Categories> {
    return this.call<Categories>(4, NONE, NONE, options);
  }

  /** `GET /data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/details` */
  getDataIntegrityDetails(
    companyId: string,
    dataType: DataIntegrityDataType,
    params: OrderedPagingQuery,
    options: RequestOptions = {}
  ): Promise<Details> {
    return this.call<Details>(5, { companyId, dataType }, params, options);
  }

  /** `GET /data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/status` */
  getDataIntegrityStatus(
    companyId: string,
    dataType: DataIntegrityDataType,
    options: RequestOptions = {}
  ): Promise<Status> {
    return this.call<Status>(6, { companyId, dataType }, NONE, options);
  }

  /** `GET /data/companies/{companyId}/assess/dataTypes/{dataType}/dataIntegrity/summaries` */
  getDataIntegritySummaries(
    companyId: string,
    dataType: DataIntegrityDataType,
    params: { query?: string } = {},
    options: RequestOptions = {}
  ): Promise<Summaries> {
    return this.call<Summaries>(7, { companyId, dataType }, params, options);
  }

  /** `GET /data/companies/{companyId}/assess/excel` */
  getExcelReportGenerationStatus(
    companyId: string,
    params: ExcelQuery,
    options: RequestOptions = {}
  ): Promise<ExcelStatus> {
    return this.call<ExcelStatus>(8, { companyId }, params, options);
  }

  /** `POST /data/companies/{companyId}/assess/excel` */
  generateExcelReport(
    companyId: string,
    params: ExcelQuery,
    options: RequestOptions = {}
  ): Promise<ExcelStatus> {
    return this.call<ExcelStatus>(8, { companyId }, params, options, undefined, "POST");
  }

  /** `GET /data/companies/{companyId}/assess/excel/download` */
  getExcelReport(
    companyId: string,
    params: ExcelQuery,
    options: RequestOptions = {}
  ): Promise<Uint8Array> {
    return this.bin(9, { companyId }, params, options);
  }

  /** `POST /data/companies/{companyId}/assess/excel/download` */
  downloadExcelReport(
    companyId: string,
    params: ExcelQuery,
    options: RequestOptions = {}
  ): Promise<Uint8Array> {
    return this.bin(9, { companyId }, params, options, "POST");
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/accountingMetrics/marketing` */
  getAccountingMarketingMetrics(
    companyId: string,
    connectionId: string,
    params: MarketingQuery,
    options: RequestOptions = {}
  ): Promise<Report[]> {
    return this.call<Report[]>(10, { companyId, connectionId }, params, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/accounts/categories` */
  listAccountsCategories(
    companyId: string,
    connectionId: string,
    params: OrderedPagingQuery,
    options: RequestOptions = {}
  ): Promise<CategorisedAccounts> {
    return this.call<CategorisedAccounts>(11, { companyId, connectionId }, params, options);
  }

  /** `PATCH /data/companies/{companyId}/connections/{connectionId}/assess/accounts/categories` */
  updateAccountsCategories(
    companyId: string,
    connectionId: string,
    body: ConfirmCategories,
    options: RequestOptions = {}
  ): Promise<CategorisedAccount[]> {
    return this.call<CategorisedAccount[]>(
      11,
      { companyId, connectionId },
      NONE,
      options,
      body,
      "PATCH"
    );
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/accounts/{accountId}/categories` */
  getAccountCategory(
    companyId: string,
    connectionId: string,
    accountId: string,
    options: RequestOptions = {}
  ): Promise<CategorisedAccount> {
    return this.call<CategorisedAccount>(12, { companyId, connectionId, accountId }, NONE, options);
  }

  /** `PATCH /data/companies/{companyId}/connections/{connectionId}/assess/accounts/{accountId}/categories` */
  updateAccountCategory(
    companyId: string,
    connectionId: string,
    accountId: string,
    body: ConfirmCategory,
    options: RequestOptions = {}
  ): Promise<CategorisedAccount> {
    return this.call<CategorisedAccount>(
      12,
      { companyId, connectionId, accountId },
      NONE,
      options,
      body,
      "PATCH"
    );
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/customerRetention` */
  getCommerceCustomerRetentionMetrics(
    companyId: string,
    connectionId: string,
    params: PeriodQuery,
    options: RequestOptions = {}
  ): Promise<Report[]> {
    return this.call<Report[]>(13, { companyId, connectionId }, params, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/lifetimeValue` */
  getCommerceLifetimeValueMetrics(
    companyId: string,
    connectionId: string,
    params: PeriodQuery,
    options: RequestOptions = {}
  ): Promise<Report[]> {
    return this.call<Report[]>(14, { companyId, connectionId }, params, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/orders` */
  getCommerceOrdersMetrics(
    companyId: string,
    connectionId: string,
    params: PeriodQuery,
    options: RequestOptions = {}
  ): Promise<Report[]> {
    return this.call<Report[]>(15, { companyId, connectionId }, params, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/refunds` */
  getCommerceRefundsMetrics(
    companyId: string,
    connectionId: string,
    params: PeriodQuery,
    options: RequestOptions = {}
  ): Promise<Report[]> {
    return this.call<Report[]>(16, { companyId, connectionId }, params, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/commerceMetrics/revenue` */
  getCommerceRevenueMetrics(
    companyId: string,
    connectionId: string,
    params: PeriodQuery,
    options: RequestOptions = {}
  ): Promise<Report[]> {
    return this.call<Report[]>(17, { companyId, connectionId }, params, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/enhancedBalanceSheet` */
  getEnhancedBalanceSheet(
    companyId: string,
    connectionId: string,
    params: DisplayRangeQuery,
    options: RequestOptions = {}
  ): Promise<Report> {
    return this.call<Report>(18, { companyId, connectionId }, params, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/enhancedProfitAndLoss` */
  getEnhancedProfitAndLoss(
    companyId: string,
    connectionId: string,
    params: DisplayRangeQuery,
    options: RequestOptions = {}
  ): Promise<Report> {
    return this.call<Report>(19, { companyId, connectionId }, params, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/financialMetrics` */
  getEnhancedFinancialMetrics(
    companyId: string,
    connectionId: string,
    params: FinancialMetricsQuery,
    options: RequestOptions = {}
  ): Promise<FinancialMetrics> {
    return this.call<FinancialMetrics>(20, { companyId, connectionId }, params, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/subscriptions/mrr` */
  getRecurringRevenueMetrics(
    companyId: string,
    connectionId: string,
    options: RequestOptions = {}
  ): Promise<Report> {
    return this.call<Report>(21, { companyId, connectionId }, NONE, options);
  }

  /** `GET /data/companies/{companyId}/connections/{connectionId}/assess/subscriptions/process` */
  requestRecurringRevenueMetrics(
    companyId: string,
    connectionId: string,
    options: RequestOptions = {}
  ): Promise<Report> {
    return this.call<Report>(22, { companyId, connectionId }, NONE, options);
  }

  private call<T>(
    route: number,
    path: Record<string, string>,
    params: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    method = "GET"
  ): Promise<T> {
    const resolved = fillPath(R[route] ?? "", path);
    return this.send(method, resolved, params, options, body).then(async (response) => {
      const text = await response.text();
      if (text.length === 0) {
        return undefined as T;
      }
      try {
        return JSON.parse(text) as T;
      } catch {
        throw new ApiError("Malformed JSON response", response.status, text);
      }
    });
  }

  private bin(
    route: number,
    path: Record<string, string>,
    params: Record<string, QueryValue>,
    options: RequestOptions,
    method = "GET"
  ): Promise<Uint8Array> {
    const resolved = fillPath(R[route] ?? "", path);
    return this.send(method, resolved, params, options).then(
      async (response): Promise<Uint8Array> => new Uint8Array(await response.arrayBuffer())
    );
  }

  private async send(
    method: string,
    resolved: string,
    params: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<Response> {
    const url = this.buildUrl(resolved, params);
    for (let attempt = 0; ; attempt += 1) {
      const headers: Record<string, string> = { Accept: "application/json", ...this.H };
      try {
        for (const value of Object.values(headers)) {
          if (/[\r\n]/.test(value)) {
            throw new Error("Invalid CRLF sequence in header value");
          }
        }
        const init: RequestInit = {
          method,
          headers,
          signal: options.signal
            ? AbortSignal.any([options.signal, AbortSignal.timeout(this.T)])
            : AbortSignal.timeout(this.T),
        };
        if (body !== undefined) {
          headers["Content-Type"] = "application/json";
          init.body = JSON.stringify(body);
        }
        const response = await this.F(url, init);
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
        const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
        if (RETRYABLE.includes(response.status) && attempt < this.N) {
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.D * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${resolved}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.N) {
          await sleep(this.D * (attempt + 1));
          continue;
        }
        throw error;
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
