/**
 * Zero-dependency TypeScript SDK for the VTEX Payments Gateway API
 * (`apisguru-apis-vtex.local-payments-gateway-api-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { fillPath } from "./fill-path.js";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/api/pub/transactions/{transactionId}/payments", operationId: "2.SendPaymentsPublic" },
  { method: "GET", path: "/api/pvt/affiliations", operationId: "Affiliations" },
  { method: "POST", path: "/api/pvt/affiliations", operationId: "InsertAffiliation" },
  { method: "GET", path: "/api/pvt/affiliations/{affiliationId}", operationId: "AffiliationById" },
  { method: "PUT", path: "/api/pvt/affiliations/{affiliationId}", operationId: "UpdateAffiliation" },
  { method: "GET", path: "/api/pvt/installments", operationId: "Installmentsoptions" },
  { method: "GET", path: "/api/pvt/merchants/payment-systems", operationId: "AvailablePaymentMethods" },
  { method: "GET", path: "/api/pvt/rules", operationId: "Rules" },
  { method: "POST", path: "/api/pvt/rules", operationId: "InsertRule" },
  { method: "DELETE", path: "/api/pvt/rules/{ruleId}", operationId: "Rule" },
  { method: "GET", path: "/api/pvt/rules/{ruleId}", operationId: "RuleById" },
  { method: "PUT", path: "/api/pvt/rules/{ruleId}", operationId: "PutRuleById" },
  { method: "POST", path: "/api/pvt/transactions", operationId: "1.Createanewtransaction" },
  { method: "GET", path: "/api/pvt/transactions/{transactionId}", operationId: "TransactionDetails" },
  { method: "POST", path: "/api/pvt/transactions/{transactionId}/additional-data", operationId: "3.SendAdditionalData" },
  { method: "POST", path: "/api/pvt/transactions/{transactionId}/authorization-request", operationId: "4.Doauthorization" },
  { method: "POST", path: "/api/pvt/transactions/{transactionId}/cancellation-request", operationId: "Cancelthetransaction" },
  { method: "POST", path: "/api/pvt/transactions/{transactionId}/payments", operationId: "2.SendPaymentsWithSavedCreditCard" },
  { method: "GET", path: "/api/pvt/transactions/{transactionId}/payments/{paymentId}", operationId: "PaymentDetails" },
  { method: "POST", path: "/api/pvt/transactions/{transactionId}/refunding-request", operationId: "Refundthetransaction" },
  { method: "POST", path: "/api/pvt/transactions/{transactionId}/settlement-request", operationId: "Settlethetransaction" },
  { method: "GET", path: "/api/pvt/transactions/{transactionId}/settlements", operationId: "TransactionSettlementDetails" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON-compatible value, used for request bodies and unmodelled responses. */
export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

/** Extra headers merged into a single request. */
export type HeaderMap = Record<string, string>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Merchant application key sent as `X-PROVIDER-API-AppKey`. */
  appKey?: string;
  /** Merchant application token sent as `X-PROVIDER-API-AppToken`. */
  appToken?: string;
  /** Extra headers merged into every request. */
  headers?: HeaderMap;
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
  headers?: HeaderMap;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: JsonValue | undefined;

  constructor(message: string, status: number, body: JsonValue | undefined) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Response shape shared by every transaction endpoint. */
export interface TransactionSummary {
  id?: string;
  transactionId?: string;
  referenceKey?: string;
  status?: string;
  value?: number;
  channel?: string;
  salesChannel?: string;
  timeoutStatus?: number;
  totalRefunds?: number;
  startDate?: string;
  owner?: string;
  [key: string]: unknown;
}

/** Payment entry returned by the payment endpoints. */
export interface PaymentSummary {
  id?: string;
  paymentSystem?: number;
  paymentSystemName?: string;
  group?: string;
  connector?: string;
  status?: string;
  value?: number;
  installments?: number;
  installmentsValue?: number;
  isAvailable?: boolean;
  isCustom?: boolean;
  [key: string]: unknown;
}

/** Enabled payment method returned by `GET /api/pvt/merchants/payment-systems`. */
export interface PaymentSystemSummary {
  id?: number;
  name?: string;
  groupName?: string;
  implementation?: string;
  connectorImplementation?: string;
  isAvailable?: boolean;
  isCustom?: boolean;
  requiresDocument?: boolean;
  [key: string]: unknown;
}

/** One installment option for a payment method. */
export interface InstallmentOption {
  interestRate?: number;
  quantity?: number;
  value?: number;
  [key: string]: unknown;
}

/** Installment options grouped per payment method. */
export interface InstallmentEntry {
  payment?: PaymentSystemSummary;
  options?: InstallmentOption[];
  [key: string]: unknown;
}

/** Response of `GET /api/pvt/installments`. */
export interface InstallmentsResponse {
  value?: number;
  installments?: InstallmentEntry[];
  [key: string]: unknown;
}

/** Response of `POST /api/pvt/transactions/{transactionId}/settlement-request`. */
export interface SettleResponse {
  token?: string;
  status?: number;
  statusDetail?: string;
  processingDate?: string;
  refundedValue?: number;
  cancelledValue?: number;
  connectorRefundedValue?: number;
  message?: string | null;
  [key: string]: unknown;
}

/** Settlement action entry. */
export interface SettlementAction {
  paymentId?: string;
  type?: string;
  value?: number;
  date?: string;
  [key: string]: unknown;
}

/** Settlement request entry. */
export interface SettlementRequestEntry {
  id?: string;
  value?: number;
  date?: string;
  [key: string]: unknown;
}

/** Response of `GET /api/pvt/transactions/{transactionId}/settlements`. */
export interface TransactionSettlementDetails {
  requests?: SettlementRequestEntry[];
  actions?: SettlementAction[];
  [key: string]: unknown;
}

/** Path parameters identifying a transaction. */
export interface TransactionPath {
  transactionId: string;
}

/** Path parameters identifying an affiliation. */
export interface AffiliationPath {
  affiliationId: string;
}

/** Path parameters identifying a rule. */
export interface RulePath {
  ruleId: string;
}

/** Path parameters identifying a payment. */
export interface PaymentPath extends TransactionPath {
  paymentId: string;
}

/** Query parameters of `GET /api/pvt/installments`. */
export interface InstallmentsParams {
  value: number;
  salesChannel?: number;
  paymentId?: number;
  paymentValue?: number;
  bin?: number;
}

/** Query parameters of `POST /api/pub/transactions/{transactionId}/payments`. */
export interface PublicPaymentsParams extends TransactionPath {
  orderId: string;
}

const DEFAULT_BASE_URL = "https://vtex.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function parseBody(text: string, ok: boolean): JsonValue | undefined {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the VTEX Payments Gateway API.
 *
 * @example
 * const client = new OrchidClient({ appKey: "key", appToken: "token" });
 * const transaction = await client.startTransaction({ value: 100, referenceId: "1", channel: "store", salesChannel: "1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly appKey: string | undefined;
  private readonly appToken: string | undefined;
  private readonly headers: Readonly<HeaderMap>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appKey = options.appKey;
    this.appToken = options.appToken;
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

  /** Low-level JSON request helper shared by every typed method. */
  async request<T>(
    method: string,
    path: string,
    options: RequestOptions & { query?: Record<string, QueryValue>; body?: JsonValue } = {}
  ): Promise<T> {
    const url = this.buildUrl(path, options.query);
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.appKey !== undefined && !headers.has("X-PROVIDER-API-AppKey")) {
          headers.set("X-PROVIDER-API-AppKey", sanitizeHeaderValue(this.appKey));
        }
        if (this.appToken !== undefined && !headers.has("X-PROVIDER-API-AppToken")) {
          headers.set("X-PROVIDER-API-AppToken", sanitizeHeaderValue(this.appToken));
        }
        headers.set("Accept", headers.get("Accept") ?? "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", headers.get("Content-Type") ?? "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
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

  /** `POST /api/pub/transactions/{transactionId}/payments` — send payments publicly. */
  async sendPaymentsPublic(
    params: PublicPaymentsParams,
    body: JsonValue,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>(
      "POST",
      fillPath("/api/pub/transactions/{transactionId}/payments", params),
      { query: { orderId: params.orderId }, body, ...options }
    );
  }

  /** `GET /api/pvt/affiliations` — list affiliations handled by the provider. */
  async getAffiliations(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/api/pvt/affiliations", options);
  }

  /** `POST /api/pvt/affiliations` — create a new affiliation. */
  async insertAffiliation(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/api/pvt/affiliations", { body, ...options });
  }

  /** `GET /api/pvt/affiliations/{affiliationId}` — read one affiliation. */
  async getAffiliation(params: AffiliationPath, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", fillPath("/api/pvt/affiliations/{affiliationId}", params), options);
  }

  /** `PUT /api/pvt/affiliations/{affiliationId}` — update one affiliation. */
  async updateAffiliation(
    params: AffiliationPath,
    body: JsonValue,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", fillPath("/api/pvt/affiliations/{affiliationId}", params), {
      body,
      ...options,
    });
  }

  /** `GET /api/pvt/installments` — best installment options for the informed params. */
  async getInstallments(
    params: InstallmentsParams,
    options: RequestOptions = {}
  ): Promise<InstallmentsResponse> {
    return this.request<InstallmentsResponse>("GET", "/api/pvt/installments", {
      query: {
        "request.value": params.value,
        "request.salesChannel": params.salesChannel,
        "request.paymentDetails[0].id": params.paymentId,
        "request.paymentDetails[0].value": params.paymentValue,
        "request.paymentDetails[0].bin": params.bin,
      },
      ...options,
    });
  }

  /** `GET /api/pvt/merchants/payment-systems` — enabled payment methods. */
  async getAvailablePaymentMethods(options: RequestOptions = {}): Promise<PaymentSystemSummary[]> {
    const result = await this.request<PaymentSystemSummary[]>(
      "GET",
      "/api/pvt/merchants/payment-systems",
      options
    );
    return result ?? [];
  }

  /** `GET /api/pvt/rules` — list every rule condition handled by the provider. */
  async getRules(options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", "/api/pvt/rules", options);
  }

  /** `POST /api/pvt/rules` — create a new rule. */
  async insertRule(body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("POST", "/api/pvt/rules", { body, ...options });
  }

  /** `DELETE /api/pvt/rules/{ruleId}` — delete one rule. */
  async deleteRule(params: RulePath, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("DELETE", fillPath("/api/pvt/rules/{ruleId}", params), options);
  }

  /** `GET /api/pvt/rules/{ruleId}` — read one rule. */
  async getRule(params: RulePath, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("GET", fillPath("/api/pvt/rules/{ruleId}", params), options);
  }

  /** `PUT /api/pvt/rules/{ruleId}` — update one rule. */
  async updateRule(params: RulePath, body: JsonValue, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request<JsonValue>("PUT", fillPath("/api/pvt/rules/{ruleId}", params), { body, ...options });
  }

  /** `POST /api/pvt/transactions` — first step to create a new transaction. */
  async startTransaction(body: JsonValue, options: RequestOptions = {}): Promise<TransactionSummary> {
    const result = await this.request<TransactionSummary>("POST", "/api/pvt/transactions", {
      body,
      ...options,
    });
    return result ?? {};
  }

  /** `GET /api/pvt/transactions/{transactionId}` — transaction details. */
  async getTransaction(params: TransactionPath, options: RequestOptions = {}): Promise<TransactionSummary> {
    const result = await this.request<TransactionSummary>(
      "GET",
      fillPath("/api/pvt/transactions/{transactionId}", params),
      options
    );
    return result ?? {};
  }

  /** `POST /api/pvt/transactions/{transactionId}/additional-data` — third step, extra data. */
  async sendAdditionalData(
    params: TransactionPath,
    body: JsonValue,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>(
      "POST",
      fillPath("/api/pvt/transactions/{transactionId}/additional-data", params),
      { body, ...options }
    );
  }

  /** `POST /api/pvt/transactions/{transactionId}/authorization-request` — fourth step, authorize. */
  async doAuthorization(
    params: TransactionPath,
    body: JsonValue,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>(
      "POST",
      fillPath("/api/pvt/transactions/{transactionId}/authorization-request", params),
      { body, ...options }
    );
  }

  /** `POST /api/pvt/transactions/{transactionId}/cancellation-request` — cancel the transaction. */
  async cancelTransaction(
    params: TransactionPath,
    body: JsonValue,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>(
      "POST",
      fillPath("/api/pvt/transactions/{transactionId}/cancellation-request", params),
      { body, ...options }
    );
  }

  /** `POST /api/pvt/transactions/{transactionId}/payments` — second step, saved credit card. */
  async sendPaymentsWithSavedCreditCard(
    params: TransactionPath,
    body: JsonValue,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>(
      "POST",
      fillPath("/api/pvt/transactions/{transactionId}/payments", params),
      { body, ...options }
    );
  }

  /** `GET /api/pvt/transactions/{transactionId}/payments/{paymentId}` — payment details. */
  async getPayment(params: PaymentPath, options: RequestOptions = {}): Promise<PaymentSummary> {
    const result = await this.request<PaymentSummary>(
      "GET",
      fillPath("/api/pvt/transactions/{transactionId}/payments/{paymentId}", params),
      options
    );
    return result ?? {};
  }

  /** `POST /api/pvt/transactions/{transactionId}/refunding-request` — refund the transaction. */
  async refundTransaction(
    params: TransactionPath,
    body: JsonValue,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request<JsonValue>(
      "POST",
      fillPath("/api/pvt/transactions/{transactionId}/refunding-request", params),
      { body, ...options }
    );
  }

  /** `POST /api/pvt/transactions/{transactionId}/settlement-request` — settle the transaction. */
  async settleTransaction(
    params: TransactionPath,
    body: JsonValue,
    options: RequestOptions = {}
  ): Promise<SettleResponse> {
    const result = await this.request<SettleResponse>(
      "POST",
      fillPath("/api/pvt/transactions/{transactionId}/settlement-request", params),
      { body, ...options }
    );
    return result ?? {};
  }

  /** `GET /api/pvt/transactions/{transactionId}/settlements` — settlement details. */
  async getTransactionSettlements(
    params: TransactionPath,
    options: RequestOptions = {}
  ): Promise<TransactionSettlementDetails> {
    const result = await this.request<TransactionSettlementDetails>(
      "GET",
      fillPath("/api/pvt/transactions/{transactionId}/settlements", params),
      options
    );
    return result ?? {};
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
