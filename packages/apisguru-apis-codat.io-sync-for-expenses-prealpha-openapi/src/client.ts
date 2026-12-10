/**
 * Zero-dependency TypeScript SDK for the Codat Expense API (Sync for Expenses).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`,
 * `FormData` and `Blob`.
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
    path: "/companies/{companyId}/sync/expenses/config",
    operationId: "get-company-configuration",
  },
  {
    method: "POST",
    path: "/companies/{companyId}/sync/expenses/config",
    operationId: "save-company-configuration",
  },
  {
    method: "POST",
    path: "/companies/{companyId}/sync/expenses/connections/partnerExpense",
    operationId: "create-partner-expense-connection",
  },
  {
    method: "POST",
    path: "/companies/{companyId}/sync/expenses/data/expense-transactions",
    operationId: "create-expense-dataset",
  },
  {
    method: "GET",
    path: "/companies/{companyId}/sync/expenses/mappingOptions",
    operationId: "get-mapping-options",
  },
  {
    method: "POST",
    path: "/companies/{companyId}/sync/expenses/syncs",
    operationId: "intiate-sync",
  },
  {
    method: "GET",
    path: "/companies/{companyId}/sync/expenses/syncs/lastSuccessful/status",
    operationId: "get-last-successful-sync",
  },
  {
    method: "GET",
    path: "/companies/{companyId}/sync/expenses/syncs/latest/status",
    operationId: "get-latest-sync",
  },
  {
    method: "GET",
    path: "/companies/{companyId}/sync/expenses/syncs/list/status",
    operationId: "list-syncs",
  },
  {
    method: "GET",
    path: "/companies/{companyId}/sync/expenses/syncs/{syncId}/status",
    operationId: "get-sync-by-id",
  },
  {
    method: "GET",
    path: "/companies/{companyId}/sync/expenses/syncs/{syncId}/transactions",
    operationId: "list-sync-transactions",
  },
  {
    method: "GET",
    path: "/companies/{companyId}/sync/expenses/syncs/{syncId}/transactions/{transactionId}",
    operationId: "get-sync-transaction",
  },
  {
    method: "POST",
    path: "/companies/{companyId}/sync/expenses/syncs/{syncId}/transactions/{transactionId}/attachments",
    operationId: "upload-attachment",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Hypertext reference used by Codat paging envelopes. */
export interface HalLink {
  readonly href?: string;
}

/** Paging metadata returned alongside list results. */
export interface PagingInfo {
  readonly pageNumber: number;
  readonly pageSize: number;
  readonly totalResults: number;
  readonly _links: {
    readonly self?: HalLink;
    readonly current?: HalLink;
    readonly next?: HalLink;
    readonly previous?: HalLink;
  };
}

/** Reference to a mapped record in the accounting platform. */
export interface RecordRef {
  readonly id?: string;
}

/** A connection between a company and a source of data. */
export interface DataConnection {
  readonly id: string;
  readonly integrationId: string;
  readonly integrationKey: string;
  readonly sourceId: string;
  readonly platformName: string;
  readonly linkUrl: string;
  readonly status: "PendingAuth" | "Linked" | "Unlinked" | "Deauthorized";
  readonly created: string;
  readonly sourceType: "Accounting" | "Banking" | "Commerce" | "Other" | "Unknown";
  readonly lastSync?: string;
  readonly connectionInfo?: Record<string, string>;
}

/** Bank account used to pay expense transactions. */
export interface BankAccount {
  readonly id?: string;
}

/** Customer record all income activity is associated to. */
export interface Customer {
  readonly id?: string;
}

/** Supplier record all purchases are associated to. */
export interface Supplier {
  readonly id?: string;
}

/** Company-level expense sync configuration. */
export interface CompanyConfiguration {
  readonly bankAccount?: BankAccount;
  readonly customer?: Customer;
  readonly supplier?: Supplier;
}

/** Narrative status of a sync run. */
export interface CompanySyncStatus {
  readonly companyId?: string | null;
  readonly dataPushed?: boolean;
  readonly errorMessage?: string | null;
  readonly syncExceptionMessage?: string | null;
  readonly syncId?: string | null;
  readonly syncStatus?: string | null;
  readonly syncStatusCode?: number;
  readonly syncUtc?: string | null;
}

/** One line of an expense transaction. */
export interface ExpenseTransactionLine {
  readonly accountRef: RecordRef;
  readonly netAmount: number;
  readonly taxAmount: number;
  readonly taxRateRef?: RecordRef;
  readonly trackingRefs?: readonly RecordRef[];
}

/** Transaction types understood by Sync for Expenses. */
export type ExpenseTransactionType =
  | "Payment"
  | "Refund"
  | "Reward"
  | "Chargeback"
  | "TransferIn"
  | "TransferOut"
  | "AdjustmentIn"
  | "AdjustmentOut";

/** A single expense transaction pushed to the accounting software. */
export interface ExpenseTransaction {
  readonly id: string;
  readonly type: ExpenseTransactionType;
  readonly issueDate: string;
  readonly currency: string;
  readonly currencyRate?: number | null;
  readonly lines?: readonly ExpenseTransactionLine[];
  readonly merchantName?: string;
  readonly notes?: string;
}

/** Request body for `POST .../data/expense-transactions`. */
export interface CreateExpenseRequest {
  readonly items?: readonly ExpenseTransaction[];
}

/** Response of `POST .../data/expense-transactions`. */
export interface CreateExpenseResponse {
  readonly datasetId?: string;
}

/** Request body for `POST .../syncs`. */
export interface PostSync {
  readonly datasetIds?: readonly string[] | null;
}

/** Response of `POST .../syncs`. */
export interface SyncInitiated {
  readonly syncId?: string;
}

/** Account available for mapping. */
export interface AccountMappingInfo {
  readonly accountType?: "Asset" | "Liability" | "Income" | "Expense" | "Equity" | null;
  readonly currency?: string | null;
  readonly id?: string | null;
  readonly name?: string | null;
  readonly validTransactionTypes?: readonly ExpenseTransactionType[] | null;
}

/** Tax rate available for mapping. */
export interface TaxRateMappingInfo {
  readonly code?: string | null;
  readonly effectiveTaxRate?: number;
  readonly id?: string | null;
  readonly name?: string | null;
  readonly totalTaxRate?: number;
  readonly validTransactionTypes?: readonly ExpenseTransactionType[] | null;
}

/** Tracking category available for mapping. */
export interface TrackingCategoryMappingInfo {
  readonly hasChildren?: boolean;
  readonly id?: string | null;
  readonly modifiedDate?: string | null;
  readonly name?: string | null;
  readonly parentId?: string | null;
}

/** Mapping options of a company's accounting software. */
export interface MappingOptions {
  readonly accounts?: readonly AccountMappingInfo[] | null;
  readonly expenseProvider?: string | null;
  readonly taxRates?: readonly TaxRateMappingInfo[] | null;
  readonly trackingCategories?: readonly TrackingCategoryMappingInfo[] | null;
}

/** Status of an individual transaction inside a sync. */
export interface TransactionMetadata {
  readonly integrationType?: "expenses" | "bankfeeds" | null;
  readonly message?: string | null;
  readonly status?: "Unknown" | "Pending" | "ValidationError" | "Completed" | "PushError" | null;
  readonly transactionId?: string | null;
}

/** Paged transaction statuses of a sync. */
export interface TransactionMetadataList extends PagingInfo {
  readonly results?: readonly TransactionMetadata[];
}

/** Uploaded attachment record. */
export interface Attachment {
  readonly companyId?: string;
  readonly id?: string;
  readonly transactionId?: string;
}

/** Validation detail of a Codat error response. */
export interface CodatValidationError {
  readonly itemId?: string;
  readonly message?: string;
  readonly ruleId?: string;
  readonly validatorName?: string;
}

/** Error envelope returned by Codat for 4xx/5xx responses. */
export interface CodatErrorMessage {
  readonly canBeRetried?: string;
  readonly correlationId?: string;
  readonly detailedErrorCode?: number;
  readonly error?: string;
  readonly inner?: string;
  readonly service?: string;
  readonly statusCode?: number;
  readonly validation?: {
    readonly errors?: readonly CodatValidationError[];
    readonly hasErrors?: boolean;
    readonly hasInternals?: boolean;
    readonly hasWarnings?: boolean;
    readonly internals?: readonly CodatValidationError[];
    readonly warnings?: readonly CodatValidationError[];
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Codat API server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as `Authorization: Basic <base64>` when provided. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 408/429/5xx and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Paging parameters of the transaction listing endpoint. */
export interface PageParams {
  /** Page number, required by the OpenAPI document. */
  readonly page: number;
  /** Records per page, defaults to 100 on the server. */
  readonly pageSize?: number;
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
const RETRYABLE_STATUS = new Set<number>([408, 429, 500, 502, 503, 504]);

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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

interface CallInit {
  readonly pathParams?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly json?: unknown;
  readonly form?: FormData;
  readonly options?: RequestOptions;
}

/**
 * Typed client for the Codat Expense API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.CODAT_API_KEY });
 * const status = await client.getLatestSync("8a210b68-6988-11ed-a1eb-0242ac120002");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Readonly<Record<string, string>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = fillPath(path.startsWith("/") ? path : `/${path}`, pathParams);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /companies/{companyId}/sync/expenses/config` */
  getCompanyConfiguration(companyId: string, options: RequestOptions = {}): Promise<CompanyConfiguration> {
    return this.call<CompanyConfiguration>("GET", SDK_ENDPOINTS[0]!, { pathParams: { companyId }, options });
  }

  /** `POST /companies/{companyId}/sync/expenses/config` */
  saveCompanyConfiguration(
    companyId: string,
    body: CompanyConfiguration,
    options: RequestOptions = {}
  ): Promise<CompanyConfiguration> {
    return this.call<CompanyConfiguration>("POST", SDK_ENDPOINTS[1]!, {
      pathParams: { companyId },
      json: body,
      options,
    });
  }

  /** `POST /companies/{companyId}/sync/expenses/connections/partnerExpense` */
  createPartnerExpenseConnection(companyId: string, options: RequestOptions = {}): Promise<DataConnection> {
    return this.call<DataConnection>("POST", SDK_ENDPOINTS[2]!, { pathParams: { companyId }, options });
  }

  /** `POST /companies/{companyId}/sync/expenses/data/expense-transactions` */
  createExpenseDataset(
    companyId: string,
    body: CreateExpenseRequest,
    options: RequestOptions = {}
  ): Promise<CreateExpenseResponse> {
    return this.call<CreateExpenseResponse>("POST", SDK_ENDPOINTS[3]!, {
      pathParams: { companyId },
      json: body,
      options,
    });
  }

  /** `GET /companies/{companyId}/sync/expenses/mappingOptions` */
  getMappingOptions(companyId: string, options: RequestOptions = {}): Promise<MappingOptions> {
    return this.call<MappingOptions>("GET", SDK_ENDPOINTS[4]!, { pathParams: { companyId }, options });
  }

  /** `POST /companies/{companyId}/sync/expenses/syncs` */
  initiateSync(companyId: string, body: PostSync = {}, options: RequestOptions = {}): Promise<SyncInitiated> {
    return this.call<SyncInitiated>("POST", SDK_ENDPOINTS[5]!, {
      pathParams: { companyId },
      json: body,
      options,
    });
  }

  /** `GET /companies/{companyId}/sync/expenses/syncs/lastSuccessful/status` */
  getLastSuccessfulSync(companyId: string, options: RequestOptions = {}): Promise<CompanySyncStatus> {
    return this.call<CompanySyncStatus>("GET", SDK_ENDPOINTS[6]!, { pathParams: { companyId }, options });
  }

  /** `GET /companies/{companyId}/sync/expenses/syncs/latest/status` */
  getLatestSync(companyId: string, options: RequestOptions = {}): Promise<CompanySyncStatus> {
    return this.call<CompanySyncStatus>("GET", SDK_ENDPOINTS[7]!, { pathParams: { companyId }, options });
  }

  /** `GET /companies/{companyId}/sync/expenses/syncs/list/status` */
  listSyncs(companyId: string, options: RequestOptions = {}): Promise<CompanySyncStatus[]> {
    return this.call<CompanySyncStatus[]>("GET", SDK_ENDPOINTS[8]!, { pathParams: { companyId }, options });
  }

  /** `GET /companies/{companyId}/sync/expenses/syncs/{syncId}/status` */
  getSyncById(companyId: string, syncId: string, options: RequestOptions = {}): Promise<CompanySyncStatus> {
    return this.call<CompanySyncStatus>("GET", SDK_ENDPOINTS[9]!, {
      pathParams: { companyId, syncId },
      options,
    });
  }

  /** `GET /companies/{companyId}/sync/expenses/syncs/{syncId}/transactions` */
  listSyncTransactions(
    companyId: string,
    syncId: string,
    params: PageParams,
    options: RequestOptions = {}
  ): Promise<TransactionMetadataList> {
    return this.call<TransactionMetadataList>("GET", SDK_ENDPOINTS[10]!, {
      pathParams: { companyId, syncId },
      query: { page: params.page, pageSize: params.pageSize },
      options,
    });
  }

  /** `GET /companies/{companyId}/sync/expenses/syncs/{syncId}/transactions/{transactionId}` */
  getSyncTransaction(
    companyId: string,
    syncId: string,
    transactionId: string,
    options: RequestOptions = {}
  ): Promise<TransactionMetadata[]> {
    return this.call<TransactionMetadata[]>("GET", SDK_ENDPOINTS[11]!, {
      pathParams: { companyId, syncId, transactionId },
      options,
    });
  }

  /** `POST /companies/{companyId}/sync/expenses/syncs/{syncId}/transactions/{transactionId}/attachments` */
  uploadAttachment(
    companyId: string,
    syncId: string,
    transactionId: string,
    file: Blob | string,
    options: RequestOptions = {}
  ): Promise<Attachment> {
    const form = new FormData();
    form.append("file", file);
    return this.call<Attachment>("POST", SDK_ENDPOINTS[12]!, {
      pathParams: { companyId, syncId, transactionId },
      form,
      options,
    });
  }

  private async call<T>(method: string, endpoint: EndpointSpec, init: CallInit): Promise<T> {
    const url = this.buildUrl(endpoint.path, init.pathParams, init.query);
    const options = init.options ?? {};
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
        if (this.apiKey !== undefined) {
          headers.set("Authorization", `Basic ${btoa(this.apiKey)}`);
        }
        let body: BodyInit | undefined;
        if (init.form !== undefined) {
          body = init.form;
        } else if (init.json !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(init.json);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${endpoint.path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${endpoint.path}`);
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
