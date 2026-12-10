/**
 * Zero-dependency TypeScript SDK for the Billingo API v3
 * (`apisguru-apis-billingo.hu-3.0.7-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Billingo OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/bank-accounts", operationId: "ListBankAccount" },
  { method: "POST", path: "/bank-accounts", operationId: "CreateBankAccount" },
  { method: "DELETE", path: "/bank-accounts/{id}", operationId: "DeleteBankAccount" },
  { method: "GET", path: "/bank-accounts/{id}", operationId: "GetBankAccount" },
  { method: "PUT", path: "/bank-accounts/{id}", operationId: "UpdateBankAccount" },
  { method: "GET", path: "/currencies", operationId: "GetConversionRate" },
  { method: "GET", path: "/document-blocks", operationId: "ListDocumentBlock" },
  { method: "GET", path: "/documents", operationId: "ListDocument" },
  { method: "POST", path: "/documents", operationId: "CreateDocument" },
  { method: "GET", path: "/documents/{id}", operationId: "GetDocument" },
  { method: "POST", path: "/documents/{id}/cancel", operationId: "CancelDocument" },
  { method: "POST", path: "/documents/{id}/create-from-proforma", operationId: "CreateDocumentFromProforma" },
  { method: "GET", path: "/documents/{id}/download", operationId: "DownloadDocument" },
  { method: "GET", path: "/documents/{id}/online-szamla", operationId: "GetOnlineSzamlaStatus" },
  { method: "DELETE", path: "/documents/{id}/payments", operationId: "DeletePayment" },
  { method: "GET", path: "/documents/{id}/payments", operationId: "GetPayment" },
  { method: "PUT", path: "/documents/{id}/payments", operationId: "UpdatePayment" },
  { method: "GET", path: "/documents/{id}/public-url", operationId: "GetPublicUrl" },
  { method: "POST", path: "/documents/{id}/send", operationId: "SendDocument" },
  { method: "GET", path: "/organization", operationId: "GetOrganizationData" },
  { method: "GET", path: "/partners", operationId: "ListPartner" },
  { method: "POST", path: "/partners", operationId: "CreatePartner" },
  { method: "DELETE", path: "/partners/{id}", operationId: "DeletePartner" },
  { method: "GET", path: "/partners/{id}", operationId: "GetPartner" },
  { method: "PUT", path: "/partners/{id}", operationId: "UpdatePartner" },
  { method: "GET", path: "/products", operationId: "ListProduct" },
  { method: "POST", path: "/products", operationId: "CreateProduct" },
  { method: "DELETE", path: "/products/{id}", operationId: "DeleteProduct" },
  { method: "GET", path: "/products/{id}", operationId: "GetProduct" },
  { method: "PUT", path: "/products/{id}", operationId: "UpdateProduct" },
  { method: "GET", path: "/utils/convert-legacy-id/{id}", operationId: "GetId" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter substitution map. */
export type PathParams = Readonly<Record<string, string | number>>;

/** ISO 4217 currency code restricted by the API to its supported set. */
export type Currency = string;

/** Payment method accepted by the API. */
export type PaymentMethod = string;

/** VAT rate code accepted by the API. */
export type Vat = string;

/** Payment status of a document. */
export type PaymentStatus = "expired" | "none" | "outstanding" | "paid" | "partially_paid";

/** Type of an existing document. */
export type DocumentType = "advance" | "canceled" | "cancellation" | "draft" | "invoice" | "proforma";

/** Type of a document being created. */
export type DocumentInsertType = "advance" | "draft" | "invoice" | "proforma";

/** Language of a document. */
export type DocumentLanguage = "de" | "en" | "fr" | "hr" | "hu" | "it" | "ro" | "sk";

/** Whether a unit price is gross or net. */
export type UnitPriceType = "gross" | "net";

/** Rounding mode of a document. */
export type Round = "five" | "none" | "one" | "ten";

/** Online payment provider of a document. */
export type OnlinePayment = "" | "Barion" | "SimplePay" | "no";

/** Postal address of a partner or organization. */
export interface Address {
  country_code: string;
  post_code: string;
  city: string;
  address: string;
}

/** Bank account stored on the organization. */
export interface BankAccount {
  id?: number;
  name: string;
  account_number: string;
  account_number_iban?: string;
  swift?: string;
  currency: Currency;
  need_qr?: boolean;
}

/** Payload for creating or updating a bank account. */
export type BankAccountInput = Omit<BankAccount, "id">;

/** Bank account embedded in a document. */
export interface DocumentBankAccount {
  id?: number;
  name: string;
  account_number: string;
  account_number_iban?: string;
  swift?: string;
}

/** Paginated list envelope shared by every collection endpoint. */
export interface Paged<T> {
  current_page?: number;
  data?: T[];
  last_page?: number;
  next_page_url?: string;
  per_page?: number;
  prev_page_url?: string;
  total?: number;
}

/** Exchange rate between two currencies. */
export interface ConversationRate {
  conversation_rate?: number;
  from_currency?: Currency;
  to_currency?: Currency;
}

/** Document block (invoice pad). */
export interface DocumentBlock {
  id?: number;
  name?: string;
  prefix?: string;
  custom_field1?: string;
  custom_field2?: string;
}

/** Line item of a stored document. */
export interface DocumentItem {
  product_id?: number;
  quantity?: number;
  name?: string;
  net_amount?: number;
  net_unit_amount?: number;
  vat?: Vat;
  vat_amount?: number;
  gross_amount?: number;
}

/** Line item referring to a stored product. */
export interface DocumentItemData {
  product_id: number;
  quantity: number;
}

/** Free-form line item. */
export interface DocumentProductData {
  name: string;
  unit_price: number;
  unit_price_type: UnitPriceType;
  quantity: number;
  unit: string;
  vat: Vat;
  comment?: string;
}

/** Settings of a document. */
export interface DocumentSettings {
  mediated_service?: boolean;
  online_payment?: OnlinePayment;
  place_id?: number;
  round?: Round;
  without_financial_fulfillment?: boolean;
}

/** Organization details embedded in a document. */
export interface DocumentOrganization {
  name?: string;
  tax_number?: string;
  eu_tax_number?: string;
  ev_number?: string;
  address?: Address;
  bank_account?: DocumentBankAccount;
  small_taxpayer?: boolean;
  cash_settled?: boolean;
}

/** VAT rate summary of a document. */
export interface DocumentVatRateSummary {
  vat_name?: string;
  vat_percentage?: number;
  vat_rate_gross_amount?: number;
  vat_rate_net_amount?: number;
  vat_rate_vat_amount?: number;
  vat_rate_vat_amount_local?: number;
}

/** Monetary summary of a document. */
export interface DocumentSummary {
  net_amount?: number;
  net_amount_local?: number;
  gross_amount_local?: number;
  vat_amount?: number;
  vat_amount_local?: number;
  vat_rate_summary?: DocumentVatRateSummary[];
}

/** Notification status of a document. */
export type DocumentNotificationStatus = "closed" | "downloaded" | "failed" | "none" | "opened" | "readed";

/** A stored invoice. */
export interface Document {
  id?: number;
  block_id?: number;
  cancelled?: boolean;
  comment?: string;
  conversion_rate?: number;
  currency?: Currency;
  due_date?: string;
  electronic?: boolean;
  fulfillment_date?: string;
  gross_total?: number;
  invoice_date?: string;
  invoice_number?: string;
  items?: DocumentItem[];
  language?: DocumentLanguage;
  notification_status?: DocumentNotificationStatus;
  organization?: DocumentOrganization;
  paid_date?: string;
  partner?: Partner;
  payment_method?: PaymentMethod;
  payment_status?: PaymentStatus;
  settings?: DocumentSettings;
  summary?: DocumentSummary;
  tags?: string[];
  type?: DocumentType;
}

/** Payload for creating a document. */
export interface DocumentInsert {
  partner_id: number;
  block_id: number;
  type: DocumentInsertType;
  fulfillment_date: string;
  due_date: string;
  payment_method: PaymentMethod;
  language: DocumentLanguage;
  currency: Currency;
  conversion_rate?: number;
  electronic?: boolean;
  paid?: boolean;
  items?: (DocumentItemData | DocumentProductData)[];
  comment?: string;
  settings?: DocumentSettings;
  bank_account_id?: number;
  vendor_id?: string;
}

/** Query parameters of `GET /documents`. */
export interface DocumentQuery {
  page?: number;
  per_page?: number;
  block_id?: number;
  partner_id?: number;
  payment_method?: PaymentMethod;
  payment_status?: PaymentStatus;
  start_date?: string;
  end_date?: string;
  start_number?: number;
  end_number?: number;
  start_year?: number;
  end_year?: number;
}

/** Public download URL of a document. */
export interface DocumentPublicUrl {
  public_url?: string;
}

/** Online Számla status of a document. */
export interface OnlineSzamlaStatusMessage {
  human_readable_message?: string;
  validation_error_code?: string;
  validation_result_code?: string;
}

/** Online Számla status payload. */
export interface OnlineSzamlaStatus {
  status?: string;
  transaction_id?: string;
  messages?: OnlineSzamlaStatusMessage[];
}

/** Payment history entry of a document. */
export interface PaymentHistory {
  date: string;
  price: number;
  payment_method: PaymentMethod;
  voucher_number?: string;
  conversion_rate?: number;
}

/** Recipients of a document. */
export interface SendDocument {
  emails?: string[];
}

/** Organization data. */
export interface OrganizationData {
  tax_code?: string;
}

/** Partner (client) as returned by the API. */
export interface Partner extends PartnerUpsert {
  id?: number;
}

/** Payload for creating or updating a partner. */
export interface PartnerUpsert {
  name: string;
  address: Address;
  emails?: string[];
  account_number?: string;
  iban?: string;
  swift?: string;
  phone?: string;
  taxcode?: string;
  general_ledger_number?: string;
}

/** Product as returned by the API. */
export interface Product {
  id?: number;
  name: string;
  currency: Currency;
  vat: Vat;
  unit: string;
  net_unit_price?: number;
  general_ledger_number?: string;
  general_ledger_taxcode?: string;
  comment?: string;
}

/** Payload for creating or updating a product. */
export type ProductInput = Omit<Product, "id">;

/** Legacy/v3 identifier pair. */
export interface Id {
  id?: number;
  legacy_id?: number;
}

/** Client error payload returned for 4xx responses. */
export interface ClientError {
  message?: string;
}

/** Client error envelope. */
export interface ClientErrorResponse {
  error?: ClientError;
}

/** Server error payload returned for 5xx responses. */
export interface ServerError {
  message?: string;
  trace_id?: string;
}

/** Server error envelope. */
export interface ServerErrorResponse {
  error?: ServerError;
}

/** Field-level validation error. */
export interface ValidationError {
  field?: string;
  message?: string;
}

/** Validation error envelope returned for 422 responses. */
export interface ValidationErrorResponse {
  message?: string;
  errors?: ValidationError[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.billingo.hu/v3`. */
  baseUrl?: string;
  /** API key sent in the `X-API-KEY` header. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

const DEFAULT_BASE_URL = "https://api.billingo.hu/v3";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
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
 * Typed, zero-dependency client for the Billingo API v3.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.BILLINGO_API_KEY });
 * const partners = await client.listPartner();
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** `GET /bank-accounts` — list all bank accounts. */
  listBankAccount(query: { page?: number; per_page?: number } = {}, options: RequestOptions = {}): Promise<Paged<BankAccount>> {
    return this.request<Paged<BankAccount>>("GET", "/bank-accounts", {}, { page: query.page, per_page: query.per_page }, undefined, options);
  }

  /** `POST /bank-accounts` — create a bank account. */
  createBankAccount(body: BankAccountInput, options: RequestOptions = {}): Promise<BankAccount> {
    return this.request<BankAccount>("POST", "/bank-accounts", {}, {}, body, options);
  }

  /** `GET /bank-accounts/{id}` — retrieve a bank account. */
  getBankAccount(id: number, options: RequestOptions = {}): Promise<BankAccount> {
    return this.request<BankAccount>("GET", "/bank-accounts/{id}", { id }, {}, undefined, options);
  }

  /** `PUT /bank-accounts/{id}` — update a bank account. */
  updateBankAccount(id: number, body: BankAccountInput, options: RequestOptions = {}): Promise<BankAccount> {
    return this.request<BankAccount>("PUT", "/bank-accounts/{id}", { id }, {}, body, options);
  }

  /** `DELETE /bank-accounts/{id}` — delete a bank account. */
  deleteBankAccount(id: number, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/bank-accounts/{id}", { id }, {}, undefined, options);
  }

  /** `GET /currencies` — exchange rate between two currencies. */
  getConversionRate(from: Currency, to: Currency, options: RequestOptions = {}): Promise<ConversationRate> {
    return this.request<ConversationRate>("GET", "/currencies", {}, { from, to }, undefined, options);
  }

  /** `GET /document-blocks` — list all document blocks. */
  listDocumentBlock(query: { page?: number; per_page?: number } = {}, options: RequestOptions = {}): Promise<Paged<DocumentBlock>> {
    return this.request<Paged<DocumentBlock>>("GET", "/document-blocks", {}, { page: query.page, per_page: query.per_page }, undefined, options);
  }

  /** `GET /documents` — list documents with optional filters. */
  listDocument(query: DocumentQuery = {}, options: RequestOptions = {}): Promise<Paged<Document>> {
    return this.request<Paged<Document>>("GET", "/documents", {}, { ...query }, undefined, options);
  }

  /** `POST /documents` — create a document. */
  createDocument(body: DocumentInsert, options: RequestOptions = {}): Promise<Document> {
    return this.request<Document>("POST", "/documents", {}, {}, body, options);
  }

  /** `GET /documents/{id}` — retrieve a document. */
  getDocument(id: number, options: RequestOptions = {}): Promise<Document> {
    return this.request<Document>("GET", "/documents/{id}", { id }, {}, undefined, options);
  }

  /** `POST /documents/{id}/cancel` — cancel a document. */
  cancelDocument(id: number, options: RequestOptions = {}): Promise<Document> {
    return this.request<Document>("POST", "/documents/{id}/cancel", { id }, {}, undefined, options);
  }

  /** `POST /documents/{id}/create-from-proforma` — create a document from a proforma. */
  createDocumentFromProforma(id: number, options: RequestOptions = {}): Promise<Document> {
    return this.request<Document>("POST", "/documents/{id}/create-from-proforma", { id }, {}, undefined, options);
  }

  /** `GET /documents/{id}/download` — download the document PDF. */
  async downloadDocument(id: number, options: RequestOptions = {}): Promise<Uint8Array> {
    const response = await this.send("GET", "/documents/{id}/download", { id }, {}, undefined, options, true);
    if (response.status === 202) {
      const text = await response.text();
      throw new ApiError("Document PDF has not been generated yet", 202, parseBody(text, true));
    }
    if (!response.ok) {
      const text = await response.text();
      throw new ApiError(`HTTP ${response.status} for GET /documents/{id}/download`, response.status, parseBody(text, false));
    }
    return new Uint8Array(await response.arrayBuffer());
  }

  /** `GET /documents/{id}/online-szamla` — Online Számla status of a document. */
  getOnlineSzamlaStatus(id: number, options: RequestOptions = {}): Promise<OnlineSzamlaStatus> {
    return this.request<OnlineSzamlaStatus>("GET", "/documents/{id}/online-szamla", { id }, {}, undefined, options);
  }

  /** `GET /documents/{id}/payments` — payment history of a document. */
  getPayment(id: number, options: RequestOptions = {}): Promise<PaymentHistory[]> {
    return this.request<PaymentHistory[]>("GET", "/documents/{id}/payments", { id }, {}, undefined, options);
  }

  /** `PUT /documents/{id}/payments` — update payment history. */
  updatePayment(id: number, body: PaymentHistory[], options: RequestOptions = {}): Promise<PaymentHistory[]> {
    return this.request<PaymentHistory[]>("PUT", "/documents/{id}/payments", { id }, {}, body, options);
  }

  /** `DELETE /documents/{id}/payments` — delete all payment history. */
  deletePayment(id: number, options: RequestOptions = {}): Promise<PaymentHistory[]> {
    return this.request<PaymentHistory[]>("DELETE", "/documents/{id}/payments", { id }, {}, undefined, options);
  }

  /** `GET /documents/{id}/public-url` — public download URL of a document. */
  getPublicUrl(id: number, options: RequestOptions = {}): Promise<DocumentPublicUrl> {
    return this.request<DocumentPublicUrl>("GET", "/documents/{id}/public-url", { id }, {}, undefined, options);
  }

  /** `POST /documents/{id}/send` — send the invoice to the given e-mail addresses. */
  sendDocument(id: number, body: SendDocument = {}, options: RequestOptions = {}): Promise<SendDocument> {
    return this.request<SendDocument>("POST", "/documents/{id}/send", { id }, {}, body, options);
  }

  /** `GET /organization` — retrieve organization data. */
  getOrganizationData(options: RequestOptions = {}): Promise<OrganizationData> {
    return this.request<OrganizationData>("GET", "/organization", {}, {}, undefined, options);
  }

  /** `GET /partners` — list all partners. */
  listPartner(query: { page?: number; per_page?: number } = {}, options: RequestOptions = {}): Promise<Paged<Partner>> {
    return this.request<Paged<Partner>>("GET", "/partners", {}, { page: query.page, per_page: query.per_page }, undefined, options);
  }

  /** `POST /partners` — create a partner. */
  createPartner(body: PartnerUpsert, options: RequestOptions = {}): Promise<Partner> {
    return this.request<Partner>("POST", "/partners", {}, {}, body, options);
  }

  /** `GET /partners/{id}` — retrieve a partner. */
  getPartner(id: number, options: RequestOptions = {}): Promise<Partner> {
    return this.request<Partner>("GET", "/partners/{id}", { id }, {}, undefined, options);
  }

  /** `PUT /partners/{id}` — update a partner. */
  updatePartner(id: number, body: PartnerUpsert, options: RequestOptions = {}): Promise<Partner> {
    return this.request<Partner>("PUT", "/partners/{id}", { id }, {}, body, options);
  }

  /** `DELETE /partners/{id}` — delete a partner. */
  deletePartner(id: number, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/partners/{id}", { id }, {}, undefined, options);
  }

  /** `GET /products` — list all products. */
  listProduct(query: { page?: number; per_page?: number } = {}, options: RequestOptions = {}): Promise<Paged<Product>> {
    return this.request<Paged<Product>>("GET", "/products", {}, { page: query.page, per_page: query.per_page }, undefined, options);
  }

  /** `POST /products` — create a product. */
  createProduct(body: ProductInput, options: RequestOptions = {}): Promise<Product> {
    return this.request<Product>("POST", "/products", {}, {}, body, options);
  }

  /** `GET /products/{id}` — retrieve a product. */
  getProduct(id: number, options: RequestOptions = {}): Promise<Product> {
    return this.request<Product>("GET", "/products/{id}", { id }, {}, undefined, options);
  }

  /** `PUT /products/{id}` — update a product. */
  updateProduct(id: number, body: ProductInput, options: RequestOptions = {}): Promise<Product> {
    return this.request<Product>("PUT", "/products/{id}", { id }, {}, body, options);
  }

  /** `DELETE /products/{id}` — delete a product. */
  deleteProduct(id: number, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/products/{id}", { id }, {}, undefined, options);
  }

  /** `GET /utils/convert-legacy-id/{id}` — convert a legacy ID to a v3 ID. */
  getId(id: number, options: RequestOptions = {}): Promise<Id> {
    return this.request<Id>("GET", "/utils/convert-legacy-id/{id}", { id }, {}, undefined, options);
  }

  private async request<T>(
    method: string,
    template: string,
    params: PathParams,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, template, params, query, body, options, false);
    const text = await response.text();
    const parsed = parseBody(text, response.ok);
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
    }
    return parsed as T;
  }

  private async send(
    method: string,
    template: string,
    params: PathParams,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    raw: boolean
  ): Promise<Response> {
    const path = fillPath(template, params);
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
        if (this.apiKey) {
          headers.set("X-API-KEY", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", raw ? "application/pdf, application/json" : "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        return response;
      } catch (error) {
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
    throw new Error(`Request failed: ${method} ${template}`);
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
