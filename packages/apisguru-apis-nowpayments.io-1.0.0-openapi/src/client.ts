/**
 * Zero-dependency TypeScript SDK for the NOWPayments API
 * (`apisguru-apis-nowpayments.io-1.0.0-openapi`).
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
  { method: "GET", path: "/v1/estimate", operationId: "getEstimatedPrice" },
  { method: "GET", path: "/v1/min-amount", operationId: "getTheMinimumPaymentAmount" },
  { method: "GET", path: "/v1/payment/", operationId: "getListOfPayments" },
  {
    method: "POST",
    path: "/v1/payment/{id}/update-merchant-estimate",
    operationId: "getUpdatePaymentEstimate",
  },
  { method: "GET", path: "/v1/payment/{payment_id}", operationId: "getPaymentStatus" },
  { method: "POST", path: "/v1/payout/{withdrawals-id}/verify", operationId: "verifyPayout" },
  { method: "GET", path: "/v1/sub-partner", operationId: "getSubPartners" },
  { method: "GET", path: "/v1/sub-partner/balance/{id}", operationId: "getSubPartnerBalance" },
  { method: "GET", path: "/v1/sub-partner/transfer/{id}", operationId: "getTransfer" },
  { method: "GET", path: "/v1/sub-partner/transfers", operationId: "getAllTransfers" },
  { method: "GET", path: "/v1/subscriptions", operationId: "getManyRecurringPayments" },
  { method: "GET", path: "/v1/subscriptions/plans", operationId: "getManyPlans" },
  { method: "GET", path: "/v1/subscriptions/plans/{plan-id}", operationId: "getOnePlan" },
  { method: "PATCH", path: "/v1/subscriptions/plans/{plan-id}", operationId: "updatePlan" },
  { method: "DELETE", path: "/v1/subscriptions/{sub_id}", operationId: "deleteRecurringPayment" },
  { method: "GET", path: "/v1/subscriptions/{sub_id}", operationId: "getOneRecurringPayment" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Loose JSON payload shape returned by the API. */
export type JsonObject = Record<string, unknown>;

/** Base shape of every query object accepted by the client. */
export interface QueryParams {
  readonly [key: string]: QueryValue;
}

/** Result of `GET /v1/estimate`. */
export interface EstimatedPrice {
  readonly amount_from: number;
  readonly currency_from: string;
  readonly currency_to: string;
  readonly estimated_amount: number;
}

/** Result of `GET /v1/min-amount`. */
export interface MinimumAmount {
  readonly currency_from: string;
  readonly currency_to: string;
  readonly fiat_equivalent: number;
  readonly min_amount: number;
}

/** One payment row of `GET /v1/payment/`. */
export interface Payment {
  readonly payment_id: number;
  readonly payment_status: string;
  readonly pay_address: string;
  readonly price_amount: number;
  readonly price_currency: string;
  readonly pay_amount: number;
  readonly actually_paid: number;
  readonly pay_currency: string;
  readonly order_id: string;
  readonly order_description: string;
  readonly purchase_id: string;
  readonly outcome_amount: number;
  readonly outcome_currency: string;
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** Paginated payment list of `GET /v1/payment/`. */
export interface PaymentList {
  readonly data: readonly Payment[];
  readonly limit: number;
  readonly page: number;
  readonly pagesCount: number;
  readonly total: number;
}

/** Query parameters of `GET /v1/payment/`. */
export interface ListPaymentsQuery extends QueryParams {
  limit?: QueryValue;
  page?: QueryValue;
  sortBy?: QueryValue;
  orderBy?: QueryValue;
  dateFrom?: QueryValue;
  dateTo?: QueryValue;
}

/** Result of `POST /v1/payment/{id}/update-merchant-estimate`. */
export interface PaymentEstimate {
  readonly id: string;
  readonly token_id: string;
  readonly pay_amount: number;
  readonly expiration_estimate_date: string;
}

/** Body of `POST /v1/payout/{withdrawals-id}/verify`. */
export interface VerifyPayoutBody {
  readonly verification_code: string;
}

/** Query parameters of `GET /v1/sub-partner`. */
export interface SubPartnersQuery extends QueryParams {
  id?: QueryValue;
  offset?: QueryValue;
  limit?: QueryValue;
  order?: QueryValue;
}

/** Balance entry of one currency. */
export interface BalanceEntry {
  readonly amount: number;
  readonly pendingAmount: number;
}

/** Result of `GET /v1/sub-partner/balance/{id}`. */
export interface SubPartnerBalance {
  readonly result: {
    readonly balances: Record<string, BalanceEntry>;
    readonly subPartnerId: string;
  };
}

/** One transfer record. */
export interface Transfer {
  readonly amount: string;
  readonly created_at: string;
  readonly currency: string;
  readonly from_sub_id: string;
  readonly id: string;
  readonly status: string;
  readonly to_sub_id: string;
  readonly updated_at: string;
}

/** Result of `GET /v1/sub-partner/transfer/{id}`. */
export interface TransferResult {
  readonly result: Transfer;
}

/** Result of `GET /v1/sub-partner/transfers`. */
export interface TransferList {
  readonly count: number;
  readonly result: readonly Transfer[];
}

/** Query parameters of `GET /v1/sub-partner/transfers`. */
export interface TransfersQuery extends QueryParams {
  id?: QueryValue;
  status?: QueryValue;
  limit?: QueryValue;
  offset?: QueryValue;
  order?: QueryValue;
}

/** Subscriber of a recurring payment. */
export interface Subscriber {
  readonly email?: string;
  readonly sub_partner_id?: string;
}

/** One recurring payment. */
export interface RecurringPayment {
  readonly id: string;
  readonly created_at: string;
  readonly expire_date: string;
  readonly is_active: boolean;
  readonly status: string;
  readonly subscriber: Subscriber;
  readonly subscription_plan_id: string;
  readonly updated_at: string;
}

/** Result of `GET /v1/subscriptions`. */
export interface RecurringPaymentList {
  readonly count: number;
  readonly result: readonly RecurringPayment[];
}

/** Query parameters of `GET /v1/subscriptions`. */
export interface SubscriptionsQuery extends QueryParams {
  status?: QueryValue;
  subscription_plan_id?: QueryValue;
  is_active?: QueryValue;
  limit?: QueryValue;
  offset?: QueryValue;
}

/** One recurring payment plan. */
export interface SubscriptionPlan {
  readonly id: string;
  readonly amount: number;
  readonly cancel_url: string | null;
  readonly created_at: string;
  readonly currency: string;
  readonly interval_day: string;
  readonly ipn_callback_url: string | null;
  readonly partially_paid_url: string | null;
  readonly success_url: string | null;
  readonly title: string;
  readonly updated_at: string;
}

/** Result of `GET /v1/subscriptions/plans`. */
export interface SubscriptionPlanList {
  readonly count: number;
  readonly result: readonly SubscriptionPlan[];
}

/** Result of `GET /v1/subscriptions/plans/{plan-id}`. */
export interface SubscriptionPlanResult {
  readonly result: SubscriptionPlan;
}

/** Body of `PATCH /v1/subscriptions/plans/{plan-id}`. */
export interface UpdatePlanBody {
  readonly amount?: number;
  readonly currency?: string;
  readonly interval_day?: number;
  readonly title?: string;
}

/** Constructor options for {@link NowPaymentsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

/** Error thrown for non-2xx responses. */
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

const DEFAULT_BASE_URL = "https://api.nowpayments.io";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

/**
 * Typed client for the NOWPayments API.
 *
 * @example
 * const client = new NowPaymentsClient({ headers: { "x-api-key": key } });
 * const price = await client.getEstimatedPrice({
 *   amount: "3999.5",
 *   currency_from: "usd",
 *   currency_to: "btc",
 * });
 */
export class NowPaymentsClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, PathValue> = {}, query?: QueryParams): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1/estimate` — approximate crypto price for a fiat amount. */
  async getEstimatedPrice(
    query: { amount?: QueryValue; currency_from?: QueryValue; currency_to?: QueryValue } = {},
    options: RequestOptions = {}
  ): Promise<EstimatedPrice> {
    return this.request<EstimatedPrice>("GET", "/v1/estimate", {}, query, undefined, options);
  }

  /** `GET /v1/min-amount` — minimum payment amount for a currency pair. */
  async getMinimumPaymentAmount(
    query: { currency_from?: QueryValue; currency_to?: QueryValue } = {},
    options: RequestOptions = {}
  ): Promise<MinimumAmount> {
    return this.request<MinimumAmount>("GET", "/v1/min-amount", {}, query, undefined, options);
  }

  /** `GET /v1/payment/` — paginated list of payments. */
  async getListOfPayments(
    query: ListPaymentsQuery = {},
    options: RequestOptions = {}
  ): Promise<PaymentList> {
    return this.request<PaymentList>("GET", "/v1/payment/", {}, query, undefined, options);
  }

  /** `POST /v1/payment/{id}/update-merchant-estimate` — current payment estimate. */
  async getUpdatePaymentEstimate(id: string, options: RequestOptions = {}): Promise<PaymentEstimate> {
    return this.request<PaymentEstimate>(
      "POST",
      "/v1/payment/{id}/update-merchant-estimate",
      { id },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /v1/payment/{payment_id}` — status of one payment. */
  async getPaymentStatus(paymentId: string, options: RequestOptions = {}): Promise<Payment> {
    return this.request<Payment>(
      "GET",
      "/v1/payment/{payment_id}",
      { payment_id: paymentId },
      undefined,
      undefined,
      options
    );
  }

  /** `POST /v1/payout/{withdrawals-id}/verify` — verify a payout with a 2FA code. */
  async verifyPayout(
    withdrawalsId: string,
    body: VerifyPayoutBody,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "POST",
      "/v1/payout/{withdrawals-id}/verify",
      { "withdrawals-id": withdrawalsId },
      undefined,
      body,
      options
    );
  }

  /** `GET /v1/sub-partner` — list sub-partners. */
  async getSubPartners(
    query: SubPartnersQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/sub-partner", {}, query, undefined, options);
  }

  /** `GET /v1/sub-partner/balance/{id}` — balances of one sub-partner. */
  async getSubPartnerBalance(id: string, options: RequestOptions = {}): Promise<SubPartnerBalance> {
    return this.request<SubPartnerBalance>(
      "GET",
      "/v1/sub-partner/balance/{id}",
      { id },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /v1/sub-partner/transfer/{id}` — one transfer. */
  async getTransfer(id: string, options: RequestOptions = {}): Promise<TransferResult> {
    return this.request<TransferResult>(
      "GET",
      "/v1/sub-partner/transfer/{id}",
      { id },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /v1/sub-partner/transfers` — list transfers. */
  async getAllTransfers(
    query: TransfersQuery = {},
    options: RequestOptions = {}
  ): Promise<TransferList> {
    return this.request<TransferList>(
      "GET",
      "/v1/sub-partner/transfers",
      {},
      query,
      undefined,
      options
    );
  }

  /** `GET /v1/subscriptions` — list recurring payments. */
  async getManyRecurringPayments(
    query: SubscriptionsQuery = {},
    options: RequestOptions = {}
  ): Promise<RecurringPaymentList> {
    return this.request<RecurringPaymentList>(
      "GET",
      "/v1/subscriptions",
      {},
      query,
      undefined,
      options
    );
  }

  /** `GET /v1/subscriptions/plans` — list recurring payment plans. */
  async getManyPlans(
    query: { limit?: QueryValue; offset?: QueryValue } = {},
    options: RequestOptions = {}
  ): Promise<SubscriptionPlanList> {
    return this.request<SubscriptionPlanList>(
      "GET",
      "/v1/subscriptions/plans",
      {},
      query,
      undefined,
      options
    );
  }

  /** `GET /v1/subscriptions/plans/{plan-id}` — one recurring payment plan. */
  async getOnePlan(planId: string, options: RequestOptions = {}): Promise<SubscriptionPlanResult> {
    return this.request<SubscriptionPlanResult>(
      "GET",
      "/v1/subscriptions/plans/{plan-id}",
      { "plan-id": planId },
      undefined,
      undefined,
      options
    );
  }

  /** `PATCH /v1/subscriptions/plans/{plan-id}` — update a recurring payment plan. */
  async updatePlan(
    planId: string,
    body: UpdatePlanBody,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PATCH",
      "/v1/subscriptions/plans/{plan-id}",
      { "plan-id": planId },
      undefined,
      body,
      options
    );
  }

  /** `DELETE /v1/subscriptions/{sub_id}` — delete a recurring payment. */
  async deleteRecurringPayment(
    subId: string,
    options: RequestOptions = {}
  ): Promise<{ readonly result: string }> {
    return this.request<{ readonly result: string }>(
      "DELETE",
      "/v1/subscriptions/{sub_id}",
      { sub_id: subId },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /v1/subscriptions/{sub_id}` — one recurring payment. */
  async getOneRecurringPayment(
    subId: string,
    options: RequestOptions = {}
  ): Promise<{ readonly result: RecurringPayment }> {
    return this.request<{ readonly result: RecurringPayment }>(
      "GET",
      "/v1/subscriptions/{sub_id}",
      { sub_id: subId },
      undefined,
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: QueryParams | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        const text = await response.text();
        const parsed = parseBody(text);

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
}

/** Convenience factory mirroring `new NowPaymentsClient(options)`. */
export function createClient(options: ClientOptions = {}): NowPaymentsClient {
  return new NowPaymentsClient(options);
}
