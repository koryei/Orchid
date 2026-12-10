/**
 * Zero-dependency TypeScript SDK for the Codat Accounting API
 * (`apisguru-apis-codat.io-accounting-2.1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A path parameter value, keyed by the OpenAPI template name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** A query parameter value. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters keyed by their wire name. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** JSON object shape shared by the loosely typed Codat payloads. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.codat.io`. */
  baseUrl?: string;
  /** Codat API key sent as `Authorization: Basic <apiKey>`. */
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

/** Attachment upload payload (`multipart/form-data`). */
export interface UploadPayload {
  /** Raw file content, sent as a blob. */
  readonly content: string;
  /** File name reported to Codat. */
  readonly fileName?: string;
  /** MIME type of the uploaded file. */
  readonly contentType?: string;
}

/** Arguments accepted by every operation handle. */
export interface CallArgs {
  /** Values for the `{placeholders}` of the operation path. */
  readonly path?: PathParams;
  /** Query string parameters documented by the operation. */
  readonly query?: QueryParams;
  /** JSON request body for push operations. */
  readonly body?: JsonObject;
  /** Attachment payload for `multipart/form-data` operations. */
  readonly file?: UploadPayload;
  /** Caller supplied abort signal. */
  readonly signal?: AbortSignal;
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

/** HTTP verbs used by the Accounting API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

/** Parameter shape family of an operation. */
export type ParamShape = "N" | "P" | "R" | "G" | "C" | "B" | "U" | "T" | "Q";

/** Request body kind of an operation. */
export type BodyKind = "J" | "M";

/** Documented query parameter: `[wire name, JSON type, required]`. */
export type QueryParamSpec = readonly [string, "string" | "integer" | "boolean", boolean];

/** Documented query parameters per shape family. */
export const OPERATION_SHAPES: Readonly<Record<ParamShape, readonly QueryParamSpec[]>> = {
  N: [],
  P: [
    ["page", "integer", true],
    ["pageSize", "integer", false],
    ["query", "string", false],
    ["orderBy", "string", false],
  ],
  R: [
    ["periodLength", "integer", true],
    ["periodsToCompare", "integer", true],
    ["startMonth", "string", false],
  ],
  G: [
    ["reportDate", "string", false],
    ["numberOfPeriods", "integer", false],
    ["periodLengthDays", "integer", false],
  ],
  C: [["timeoutInMinutes", "integer", false]],
  B: [
    ["allowSyncOnPushComplete", "boolean", false],
    ["timeoutInMinutes", "integer", false],
  ],
  U: [
    ["timeoutInMinutes", "integer", false],
    ["forceUpdate", "boolean", false],
  ],
  T: [["timeoutInMinutes", "integer", false]],
  Q: [["query", "string", false]],
};

type OpRow = readonly [string, HttpMethod, string, ParamShape?, BodyKind?];

const OPS = [
  ["list-account-transactions", "GET", "/companies/{companyId}/connections/{connectionId}/data/accountTransactions", "P"],
  ["get-account-transaction", "GET", "/companies/{companyId}/connections/{connectionId}/data/accountTransactions/{accountTransactionId}"],
  ["list-bank-accounts", "GET", "/companies/{companyId}/connections/{connectionId}/data/bankAccounts", "P"],
  ["get-bank-account", "GET", "/companies/{companyId}/connections/{connectionId}/data/bankAccounts/{accountId}"],
  ["list-bank-account-transactions", "GET", "/companies/{companyId}/connections/{connectionId}/data/bankAccounts/{accountId}/bankTransactions", "P"],
  ["get-bill-attachments", "GET", "/companies/{companyId}/connections/{connectionId}/data/bills/{billId}/attachments"],
  ["get-bill-attachment", "GET", "/companies/{companyId}/connections/{connectionId}/data/bills/{billId}/attachments/{attachmentId}"],
  ["download-bill-attachment", "GET", "/companies/{companyId}/connections/{connectionId}/data/bills/{billId}/attachments/{attachmentId}/download"],
  ["get-customer-attachments", "GET", "/companies/{companyId}/connections/{connectionId}/data/customers/{customerId}/attachments"],
  ["get-customer-attachment", "GET", "/companies/{companyId}/connections/{connectionId}/data/customers/{customerId}/attachments/{attachmentId}"],
  ["download-customer-attachment", "GET", "/companies/{companyId}/connections/{connectionId}/data/customers/{customerId}/attachments/{attachmentId}/download"],
  ["get-direct-costs", "GET", "/companies/{companyId}/connections/{connectionId}/data/directCosts", "P"],
  ["get-direct-cost", "GET", "/companies/{companyId}/connections/{connectionId}/data/directCosts/{directCostId}"],
  ["list-direct-cost-attachments", "GET", "/companies/{companyId}/connections/{connectionId}/data/directCosts/{directCostId}/attachments"],
  ["get-direct-cost-attachment", "GET", "/companies/{companyId}/connections/{connectionId}/data/directCosts/{directCostId}/attachments/{attachmentId}"],
  ["download-direct-cost-attachment", "GET", "/companies/{companyId}/connections/{connectionId}/data/directCosts/{directCostId}/attachments/{attachmentId}/download"],
  ["get-direct-incomes", "GET", "/companies/{companyId}/connections/{connectionId}/data/directIncomes", "P"],
  ["get-direct-income", "GET", "/companies/{companyId}/connections/{connectionId}/data/directIncomes/{directIncomeId}"],
  ["list-direct-income-attachments", "GET", "/companies/{companyId}/connections/{connectionId}/data/directIncomes/{directIncomeId}/attachments"],
  ["get-direct-income-attachment", "GET", "/companies/{companyId}/connections/{connectionId}/data/directIncomes/{directIncomeId}/attachments/{attachmentId}", "T"],
  ["download-direct-income-attachment", "GET", "/companies/{companyId}/connections/{connectionId}/data/directIncomes/{directIncomeId}/attachments/{attachmentId}/download"],
  ["get-invoice-attachments", "GET", "/companies/{companyId}/connections/{connectionId}/data/invoices/{invoiceId}/attachments"],
  ["get-invoice-attachment", "GET", "/companies/{companyId}/connections/{connectionId}/data/invoices/{invoiceId}/attachments/{attachmentId}"],
  ["download-invoice-attachment", "GET", "/companies/{companyId}/connections/{connectionId}/data/invoices/{invoiceId}/attachments/{attachmentId}/download"],
  ["list-supplier-attachments", "GET", "/companies/{companyId}/connections/{connectionId}/data/suppliers/{supplierId}/attachments"],
  ["get-supplier-attachment", "GET", "/companies/{companyId}/connections/{connectionId}/data/suppliers/{supplierId}/attachments/{attachmentId}"],
  ["download-supplier-attachment", "GET", "/companies/{companyId}/connections/{connectionId}/data/suppliers/{supplierId}/attachments/{attachmentId}/download"],
  ["list-transfers", "GET", "/companies/{companyId}/connections/{connectionId}/data/transfers", "P"],
  ["get-transfer", "GET", "/companies/{companyId}/connections/{connectionId}/data/transfers/{transferId}"],
  ["get-create-update-bankAccounts-model", "GET", "/companies/{companyId}/connections/{connectionId}/options/bankAccounts"],
  ["get-create-bank-account-model", "GET", "/companies/{companyId}/connections/{connectionId}/options/bankAccounts/{accountId}/bankTransactions"],
  ["get-create-update-billCreditNotes-model", "GET", "/companies/{companyId}/connections/{connectionId}/options/billCreditNotes"],
  ["get-create-billPayments-model", "GET", "/companies/{companyId}/connections/{connectionId}/options/billPayments"],
  ["get-create-update-bills-model", "GET", "/companies/{companyId}/connections/{connectionId}/options/bills"],
  ["get-create-chartOfAccounts-model", "GET", "/companies/{companyId}/connections/{connectionId}/options/chartOfAccounts"],
  ["get-create-update-creditNotes-model", "GET", "/companies/{companyId}/connections/{connectionId}/options/creditNotes"],
  ["get-create-update-customers-model", "GET", "/companies/{companyId}/connections/{connectionId}/options/customers"],
  ["get-create-directCosts-model", "GET", "/companies/{companyId}/connections/{connectionId}/options/directCosts"],
  ["get-create-directIncomes-model", "GET", "/companies/{companyId}/connections/{connectionId}/options/directIncomes"],
  ["get-create-update-invoices-model", "GET", "/companies/{companyId}/connections/{connectionId}/options/invoices"],
  ["get-create-items-model", "GET", "/companies/{companyId}/connections/{connectionId}/options/items"],
  ["get-create-journalEntries-model", "GET", "/companies/{companyId}/connections/{connectionId}/options/journalEntries"],
  ["get-create-journals-model", "GET", "/companies/{companyId}/connections/{connectionId}/options/journals"],
  ["get-create-payments-model", "GET", "/companies/{companyId}/connections/{connectionId}/options/payments"],
  ["get-create-update-purchaseOrders-model", "GET", "/companies/{companyId}/connections/{connectionId}/options/purchaseOrders"],
  ["get-create-update-suppliers-model", "GET", "/companies/{companyId}/connections/{connectionId}/options/suppliers"],
  ["get-create-transfers-model", "GET", "/companies/{companyId}/connections/{connectionId}/options/transfers"],
  ["create-account", "POST", "/companies/{companyId}/connections/{connectionId}/push/accounts", "C", "J"],
  ["create-bank-account", "POST", "/companies/{companyId}/connections/{connectionId}/push/bankAccounts", "B", "J"],
  ["create-bank-transactions", "POST", "/companies/{companyId}/connections/{connectionId}/push/bankAccounts/{accountId}/bankTransactions", "B", "J"],
  ["update-bank-account", "PUT", "/companies/{companyId}/connections/{connectionId}/push/bankAccounts/{bankAccountId}", "U", "J"],
  ["create-bill-credit-note", "POST", "/companies/{companyId}/connections/{connectionId}/push/billCreditNotes", "C", "J"],
  ["update-bill-credit-note", "PUT", "/companies/{companyId}/connections/{connectionId}/push/billCreditNotes/{billCreditNoteId}", "U", "J"],
  ["create-bill-payment", "POST", "/companies/{companyId}/connections/{connectionId}/push/billPayments", "C", "J"],
  ["delete-billPayment", "DELETE", "/companies/{companyId}/connections/{connectionId}/push/billPayments/{billPaymentId}"],
  ["create-bill", "POST", "/companies/{companyId}/connections/{connectionId}/push/bills", "C", "J"],
  ["update-bill", "PUT", "/companies/{companyId}/connections/{connectionId}/push/bills/{billId}", "U", "J"],
  ["delete-bill", "DELETE", "/companies/{companyId}/connections/{connectionId}/push/bills/{billId}"],
  ["upload-bill-attachments", "POST", "/companies/{companyId}/connections/{connectionId}/push/bills/{billId}/attachments", "N", "M"],
  ["create-credit-note", "POST", "/companies/{companyId}/connections/{connectionId}/push/creditNotes", "C", "J"],
  ["update-credit-note", "PUT", "/companies/{companyId}/connections/{connectionId}/push/creditNotes/{creditNoteId}", "U", "J"],
  ["create-customer", "POST", "/companies/{companyId}/connections/{connectionId}/push/customers", "C", "J"],
  ["update-customer", "PUT", "/companies/{companyId}/connections/{connectionId}/push/customers/{customerId}", "U", "J"],
  ["create-direct-cost", "POST", "/companies/{companyId}/connections/{connectionId}/push/directCosts", "C", "J"],
  ["upload-direct-cost-attachment", "POST", "/companies/{companyId}/connections/{connectionId}/push/directCosts/{directCostId}/attachment", "N", "M"],
  ["create-direct-income", "POST", "/companies/{companyId}/connections/{connectionId}/push/directIncomes", "C", "J"],
  ["upload-direct-income-attachment", "POST", "/companies/{companyId}/connections/{connectionId}/push/directIncomes/{directIncomeId}/attachment", "N", "M"],
  ["create-invoice", "POST", "/companies/{companyId}/connections/{connectionId}/push/invoices", "C", "J"],
  ["update-invoice", "PUT", "/companies/{companyId}/connections/{connectionId}/push/invoices/{invoiceId}", "U", "J"],
  ["delete-invoice", "DELETE", "/companies/{companyId}/connections/{connectionId}/push/invoices/{invoiceId}"],
  ["upload-invoice-attachment", "POST", "/companies/{companyId}/connections/{connectionId}/push/invoices/{invoiceId}/attachment", "N", "M"],
  ["create-item", "POST", "/companies/{companyId}/connections/{connectionId}/push/items", "C", "J"],
  ["create-journal-entry", "POST", "/companies/{companyId}/connections/{connectionId}/push/journalEntries", "C", "J"],
  ["delete-journal-entry", "DELETE", "/companies/{companyId}/connections/{connectionId}/push/journalEntries/{journalEntryId}"],
  ["push-journal", "POST", "/companies/{companyId}/connections/{connectionId}/push/journals", "C", "J"],
  ["create-payment", "POST", "/companies/{companyId}/connections/{connectionId}/push/payments", "C", "J"],
  ["create-purchase-order", "POST", "/companies/{companyId}/connections/{connectionId}/push/purchaseOrders", "C", "J"],
  ["update-purchase-order", "PUT", "/companies/{companyId}/connections/{connectionId}/push/purchaseOrders/{purchaseOrderId}", "U", "J"],
  ["create-supplier", "POST", "/companies/{companyId}/connections/{connectionId}/push/suppliers", "C", "J"],
  ["put-supplier", "PUT", "/companies/{companyId}/connections/{connectionId}/push/suppliers/{supplierId}", "U", "J"],
  ["create-transfer", "POST", "/companies/{companyId}/connections/{connectionId}/push/transfers", "N", "J"],
  ["list-accounts", "GET", "/companies/{companyId}/data/accounts", "P"],
  ["get-account", "GET", "/companies/{companyId}/data/accounts/{accountId}"],
  ["get-all-bank-account", "GET", "/companies/{companyId}/data/bankAccounts/{accountId}", "Q"],
  ["list-bank-transactions", "GET", "/companies/{companyId}/data/bankAccounts/{accountId}/transactions", "P"],
  ["list-bill-credit-notes", "GET", "/companies/{companyId}/data/billCreditNotes", "P"],
  ["get-bill-credit-note", "GET", "/companies/{companyId}/data/billCreditNotes/{billCreditNoteId}"],
  ["list-bill-payments", "GET", "/companies/{companyId}/data/billPayments", "P"],
  ["get-bill-payments", "GET", "/companies/{companyId}/data/billPayments/{billPaymentId}"],
  ["list-bills", "GET", "/companies/{companyId}/data/bills", "P"],
  ["get-bill", "GET", "/companies/{companyId}/data/bills/{billId}"],
  ["list-credit-notes", "GET", "/companies/{companyId}/data/creditNotes", "P"],
  ["get-credit-note", "GET", "/companies/{companyId}/data/creditNotes/{creditNoteId}"],
  ["get-customers", "GET", "/companies/{companyId}/data/customers", "P"],
  ["get-customer", "GET", "/companies/{companyId}/data/customers/{customerId}"],
  ["get-balance-sheet", "GET", "/companies/{companyId}/data/financials/balanceSheet", "R"],
  ["get-cash-flow-statement", "GET", "/companies/{companyId}/data/financials/cashFlowStatement", "R"],
  ["get-profit-and-loss", "GET", "/companies/{companyId}/data/financials/profitAndLoss", "R"],
  ["get-company-info", "GET", "/companies/{companyId}/data/info"],
  ["post-sync-info", "POST", "/companies/{companyId}/data/info"],
  ["list-invoices", "GET", "/companies/{companyId}/data/invoices", "P"],
  ["get-invoice", "GET", "/companies/{companyId}/data/invoices/{invoiceId}"],
  ["Download-invoice-pdf", "GET", "/companies/{companyId}/data/invoices/{invoiceId}/pdf"],
  ["list-items", "GET", "/companies/{companyId}/data/items", "P"],
  ["get-item", "GET", "/companies/{companyId}/data/items/{itemId}"],
  ["list-journal-entries", "GET", "/companies/{companyId}/data/journalEntries", "P"],
  ["get-journal-entry", "GET", "/companies/{companyId}/data/journalEntries/{journalEntryId}"],
  ["list-journals", "GET", "/companies/{companyId}/data/journals", "P"],
  ["get-journal", "GET", "/companies/{companyId}/data/journals/{journalId}"],
  ["list-payment-methods", "GET", "/companies/{companyId}/data/paymentMethods", "P"],
  ["get-payment-method", "GET", "/companies/{companyId}/data/paymentMethods/{paymentMethodId}"],
  ["list-payments", "GET", "/companies/{companyId}/data/payments", "P"],
  ["get-payment", "GET", "/companies/{companyId}/data/payments/{paymentId}"],
  ["list-purchase-orders", "GET", "/companies/{companyId}/data/purchaseOrders", "P"],
  ["get-purchase-order", "GET", "/companies/{companyId}/data/purchaseOrders/{purchaseOrderId}"],
  ["list-sales-orders", "GET", "/companies/{companyId}/data/salesOrders", "P"],
  ["get-sales-order", "GET", "/companies/{companyId}/data/salesOrders/{salesOrderId}"],
  ["list-suppliers", "GET", "/companies/{companyId}/data/suppliers", "P"],
  ["get-supplier", "GET", "/companies/{companyId}/data/suppliers/{supplierId}"],
  ["list-tax-rates", "GET", "/companies/{companyId}/data/taxRates", "P"],
  ["get-tax-rate", "GET", "/companies/{companyId}/data/taxRates/{taxRateId}"],
  ["list-tracking-categories", "GET", "/companies/{companyId}/data/trackingCategories", "P"],
  ["get-tracking-category", "GET", "/companies/{companyId}/data/trackingCategories/{trackingCategoryId}"],
  ["get-aged-creditors-report", "GET", "/companies/{companyId}/reports/agedCreditor", "G"],
  ["is-aged-creditors-report-available", "GET", "/companies/{companyId}/reports/agedCreditor/available"],
  ["get-aged-debtors-report", "GET", "/companies/{companyId}/reports/agedDebtor", "G"],
  ["is-aged-debtor-report-available", "GET", "/companies/{companyId}/reports/agedDebtor/available"],
] as const satisfies readonly OpRow[];

/** OpenAPI operation id of one operation. */
export type OperationId = (typeof OPS)[number][0];

/** JavaScript-friendly operation key (`list-bills` becomes `list_bills`). */
export type OperationKey<K extends string = OperationId> = K extends `${infer Head}-${infer Tail}`
  ? `${OperationKey<Head>}_${OperationKey<Tail>}`
  : Lowercase<K>;

/** Full metadata of one operation. */
export interface OperationSpec extends EndpointSpec {
  readonly method: HttpMethod;
  /** JavaScript-friendly operation key. */
  readonly key: string;
  readonly shape: ParamShape;
  readonly body: BodyKind | undefined;
  /** Path template parameter names, in template order. */
  readonly pathParams: readonly string[];
  /** Documented query parameters. */
  readonly queryParams: readonly QueryParamSpec[];
  /** True when the operation responds with binary content. */
  readonly binary: boolean;
}

const TEXT_SUFFIXES = ["/download", "/pdf"] as const;

/** Convert an OpenAPI operation id into a snake_case identifier. */
export function operationKey(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function pathParamsOf(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function buildOperations(): Record<OperationId, OperationSpec> {
  const out: Record<string, OperationSpec> = {};
  for (const row of OPS) {
    const [operationId, method, path, shape = "N", body] = row;
    out[operationId] = {
      operationId,
      method,
      path,
      key: operationKey(operationId),
      shape,
      body,
      pathParams: pathParamsOf(path),
      queryParams: OPERATION_SHAPES[shape],
      binary: TEXT_SUFFIXES.some((suffix) => path.endsWith(suffix)),
    };
  }
  return out as Record<OperationId, OperationSpec>;
}

/** Every operation, keyed by OpenAPI operation id. */
export const OPERATIONS: Readonly<Record<OperationId, OperationSpec>> = buildOperations();

/** 100% of the operations defined in the Codat Accounting OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.values(OPERATIONS).map((op) => ({
  method: op.method,
  path: op.path,
  operationId: op.operationId,
}));

/** Handle bound to one operation of the Accounting API. */
export interface OperationHandle {
  /** Operation metadata (method, path, operation id, parameters). */
  readonly spec: OperationSpec;
  /** Execute the operation and parse the JSON response. */
  call<T = JsonObject>(args?: CallArgs): Promise<T>;
  /** Execute the operation and return the raw text response. */
  text(args?: CallArgs): Promise<string>;
}

/** One handle per operation, keyed by snake_case operation key. */
export type OperationHandles = { readonly [K in OperationId as OperationKey<K>]: OperationHandle };

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://api.codat.io";

interface SendOptions {
  readonly method: string;
  readonly url: URL;
  readonly body: unknown;
  readonly multipart: FormData | undefined;
  readonly signal: AbortSignal | undefined;
  readonly accept: string;
}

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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function fillPath(template: string, params: PathParams | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

function appendQuery(url: URL, query: QueryParams | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

function toFormData(file: UploadPayload): FormData {
  const form = new FormData();
  const type = file.contentType ?? "application/octet-stream";
  const name = file.fileName ?? "upload";
  form.append("file", new Blob([file.content], { type }), name);
  return form;
}

/**
 * Zero-dependency client for the Codat Accounting API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.CODAT_API_KEY });
 * const bills = await client.ops.list_bills.call({
 *   path: { companyId: "c1" },
 *   query: { page: 1 },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiKey: string | undefined;
  readonly ops: OperationHandles;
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

    const handles: Record<string, OperationHandle> = {};
    for (const spec of Object.values(OPERATIONS)) {
      handles[spec.key] = {
        spec,
        call: <T>(args: CallArgs = {}) =>
          spec.binary
            ? (this.requestText(spec, args) as Promise<T>)
            : this.request<T>(spec, args),
        text: (args: CallArgs = {}) => this.requestText(spec, args),
      };
    }
    this.ops = handles as OperationHandles;
  }

  /** Metadata of one operation. */
  operation(operationId: OperationId): OperationSpec {
    return OPERATIONS[operationId];
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: PathParams, query?: QueryParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = fillPath(path.startsWith("/") ? path : `/${path}`, pathParams);
    const url = new URL(`${base}${filled}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** Execute an arbitrary operation and parse its JSON payload. */
  async request<T>(spec: OperationSpec, args: CallArgs = {}): Promise<T> {
    const url = this.buildUrl(spec.path, args.path, args.query);
    const text = await this.send({
      method: spec.method,
      url,
      body: args.body,
      multipart: args.file === undefined ? undefined : toFormData(args.file),
      signal: args.signal,
      accept: "application/json",
    });
    if (text.length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", 200, text);
    }
  }

  /** Execute an operation and return the raw text payload. */
  async requestText(spec: OperationSpec, args: CallArgs = {}): Promise<string> {
    const url = this.buildUrl(spec.path, args.path, args.query);
    return this.send({
      method: spec.method,
      url,
      body: args.body,
      multipart: args.file === undefined ? undefined : toFormData(args.file),
      signal: args.signal,
      accept: spec.binary ? "application/octet-stream" : "application/json",
    });
  }

  private buildHeaders(options: SendOptions): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.apiKey !== undefined) {
      headers.set("Authorization", sanitizeHeaderValue(`Basic ${this.apiKey}`));
    }
    headers.set("Accept", options.accept);
    if (options.body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async send(options: SendOptions): Promise<string> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = {
          method: options.method,
          headers: this.buildHeaders(options),
          signal: controller.signal,
        };
        if (options.multipart !== undefined) {
          init.body = options.multipart;
        } else if (options.body !== undefined) {
          init.body = JSON.stringify(options.body);
        }
        const response = await this.fetchFn(options.url, init);
        const text = await response.text();
        if (response.ok) {
          return text;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${options.method} ${options.url.pathname}`,
          response.status,
          parseBody(text)
        );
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
    throw new Error(`Request failed: ${options.method} ${options.url.pathname}`);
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
