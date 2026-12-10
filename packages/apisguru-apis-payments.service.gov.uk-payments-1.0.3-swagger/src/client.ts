/**
 * Zero-dependency TypeScript SDK for the GOV.UK Pay API
 * (`apisguru-apis-payments.service.gov.uk-payments-1.0.3-swagger`).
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
  { method: "GET", path: "/v1/payments", operationId: "Search payments" },
  { method: "POST", path: "/v1/payments", operationId: "Create a payment" },
  { method: "GET", path: "/v1/payments/{paymentId}", operationId: "Get a payment" },
  { method: "POST", path: "/v1/payments/{paymentId}/cancel", operationId: "Cancel a payment" },
  { method: "POST", path: "/v1/payments/{paymentId}/capture", operationId: "Capture a payment" },
  { method: "GET", path: "/v1/payments/{paymentId}/events", operationId: "Get events for a payment" },
  { method: "GET", path: "/v1/payments/{paymentId}/refunds", operationId: "Get all refunds for a payment" },
  { method: "POST", path: "/v1/payments/{paymentId}/refunds", operationId: "Submit a refund for a payment" },
  { method: "GET", path: "/v1/payments/{paymentId}/refunds/{refundId}", operationId: "Get a payment refund" },
  { method: "GET", path: "/v1/refunds", operationId: "Search refunds" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer API key sent in the `Authorization` header. */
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

/** A link related to a payment. */
export interface Link {
  readonly href?: string;
  readonly method?: string;
}

/** A POST link related to a payment. */
export interface PostLink extends Link {
  readonly params?: Record<string, unknown>;
  readonly type?: string;
}

/** Billing address of a card. */
export interface Address {
  readonly city?: string;
  readonly country?: string;
  readonly line1?: string;
  readonly line2?: string;
  readonly postcode?: string;
}

/** Card details attached to a payment. */
export interface CardDetails {
  readonly billing_address?: Address;
  readonly card_brand?: string;
  readonly card_type?: string;
  readonly cardholder_name?: string;
  readonly expiry_date?: string;
  readonly first_digits_card_number?: string;
  readonly last_digits_card_number?: string;
}

/** Current state of a payment in its lifecycle. */
export interface PaymentState {
  readonly code?: string;
  readonly finished?: boolean;
  readonly message?: string;
  readonly status?: string;
}

/** Refund availability for a payment. */
export interface RefundSummary {
  readonly amount_available?: number;
  readonly amount_submitted?: number;
  readonly status?: string;
}

/** Settlement information for a payment. */
export interface PaymentSettlementSummary {
  readonly capture_submit_time?: string;
  readonly captured_date?: string;
  readonly settled_date?: string;
}

/** Prefilled cardholder details for a new payment. */
export interface PrefilledCardholderDetails {
  readonly billing_address?: Address;
  readonly cardholder_name?: string;
}

/** Request payload accepted by `POST /v1/payments`. */
export interface CreateCardPaymentRequest {
  readonly amount: number;
  readonly description: string;
  readonly reference: string;
  readonly return_url: string;
  readonly delayed_capture?: boolean;
  readonly email?: string;
  readonly language?: "en" | "cy";
  readonly metadata?: Record<string, unknown>;
  readonly moto?: boolean;
  readonly prefilled_cardholder_details?: PrefilledCardholderDetails;
}

/** Response of `POST /v1/payments`. */
export interface CreatePaymentResult {
  readonly _links?: PaymentLinks;
  readonly amount?: number;
  readonly card_details?: CardDetails;
  readonly created_date?: string;
  readonly delayed_capture?: boolean;
  readonly description?: string;
  readonly email?: string;
  readonly language?: "en" | "cy";
  readonly metadata?: Record<string, string>;
  readonly moto?: boolean;
  readonly payment_id?: string;
  readonly payment_provider?: string;
  readonly provider_id?: string;
  readonly reference?: string;
  readonly refund_summary?: RefundSummary;
  readonly return_url?: string;
  readonly settlement_summary?: PaymentSettlementSummary;
  readonly state?: PaymentState;
}

/** Response of `GET /v1/payments/{paymentId}`. */
export interface GetPaymentResult {
  readonly _links?: PaymentLinks;
  readonly amount?: number;
  readonly card_brand?: string;
  readonly card_details?: CardDetails;
  readonly corporate_card_surcharge?: number;
  readonly created_date?: string;
  readonly delayed_capture?: boolean;
  readonly description?: string;
  readonly email?: string;
  readonly fee?: number;
  readonly language?: "en" | "cy";
  readonly metadata?: Record<string, string>;
  readonly moto?: boolean;
  readonly net_amount?: number;
  readonly payment_id?: string;
  readonly payment_provider?: string;
  readonly provider_id?: string;
  readonly reference?: string;
  readonly refund_summary?: RefundSummary;
  readonly return_url?: string;
  readonly settlement_summary?: PaymentSettlementSummary;
  readonly state?: PaymentState;
  readonly total_amount?: number;
}

/** Links for a payment resource. */
export interface PaymentLinks {
  readonly cancel?: PostLink;
  readonly capture?: PostLink;
  readonly events?: Link;
  readonly next_url?: Link;
  readonly next_url_post?: PostLink;
  readonly refunds?: Link;
  readonly self?: Link;
}

/** Links for a search payment resource. */
export interface PaymentLinksForSearch {
  readonly cancel?: PostLink;
  readonly capture?: PostLink;
  readonly events?: Link;
  readonly refunds?: Link;
  readonly self?: Link;
}

/** Links for the events resource. */
export interface PaymentLinksForEvents {
  readonly self?: Link;
}

/** Links to navigate through pages. */
export interface SearchNavigationLinks {
  readonly first_page?: Link;
  readonly last_page?: Link;
  readonly next_page?: Link;
  readonly prev_page?: Link;
  readonly self?: Link;
}

/** One payment inside a search result page. */
export interface PaymentDetailForSearch extends GetPaymentResult {
  readonly _links?: PaymentLinksForSearch;
}

/** Result page of `GET /v1/payments`. */
export interface PaymentSearchResults {
  readonly _links?: SearchNavigationLinks;
  readonly count?: number;
  readonly page?: number;
  readonly results?: readonly PaymentDetailForSearch[];
  readonly total?: number;
}

/** One payment event. */
export interface PaymentEvent {
  readonly _links?: { readonly payment_url?: Link };
  readonly payment_id?: string;
  readonly state?: PaymentState;
  readonly updated?: string;
}

/** Response of `GET /v1/payments/{paymentId}/events`. */
export interface PaymentEvents {
  readonly _links?: PaymentLinksForEvents;
  readonly events?: readonly PaymentEvent[];
  readonly payment_id?: string;
}

/** Settlement information for a refund. */
export interface RefundSettlementSummary {
  readonly settled_date?: string;
}

/** Links for a refund resource. */
export interface RefundLinksForSearch {
  readonly payment?: Link;
  readonly self?: Link;
}

/** A refund resource. */
export interface Refund {
  readonly _links?: RefundLinksForSearch;
  readonly amount?: number;
  readonly created_date?: string;
  readonly refund_id?: string;
  readonly settlement_summary?: RefundSettlementSummary;
  readonly status?: "submitted" | "success" | "error";
}

/** One refund inside a search result page. */
export interface RefundDetailForSearch extends Refund {}

/** Embedded refunds of a payment. */
export interface EmbeddedRefunds {
  readonly refunds?: readonly Refund[];
}

/** Response of `GET /v1/payments/{paymentId}/refunds`. */
export interface RefundForSearchResult {
  readonly _embedded?: EmbeddedRefunds;
  readonly _links?: RefundLinksForSearch;
  readonly payment_id?: string;
}

/** Request payload accepted by `POST /v1/payments/{paymentId}/refunds`. */
export interface PaymentRefundRequest {
  readonly amount: number;
  readonly refund_amount_available?: number;
}

/** Result page of `GET /v1/refunds`. */
export interface RefundSearchResults {
  readonly _links?: SearchNavigationLinks;
  readonly count?: number;
  readonly page?: number;
  readonly results?: readonly RefundDetailForSearch[];
  readonly total?: number;
}

/** Error envelope returned by the API. */
export interface ErrorResponse {
  readonly code?: string;
  readonly description?: string;
}

/** Payment error envelope returned by the API. */
export interface PaymentError extends ErrorResponse {
  readonly field?: string;
}

/** Refund error envelope returned by the API. */
export interface RefundError extends ErrorResponse {
  readonly field?: string;
}

/** Query parameters accepted by `GET /v1/payments`. */
export interface SearchPaymentsParams {
  readonly reference?: string;
  readonly email?: string;
  readonly state?: "created" | "started" | "submitted" | "success" | "failed" | "cancelled" | "error";
  readonly card_brand?: string;
  readonly from_date?: string;
  readonly to_date?: string;
  readonly page?: string;
  readonly display_size?: string;
  readonly cardholder_name?: string;
  readonly first_digits_card_number?: string;
  readonly last_digits_card_number?: string;
  readonly from_settled_date?: string;
  readonly to_settled_date?: string;
}

/** Query parameters accepted by `GET /v1/refunds`. */
export interface SearchRefundsParams {
  readonly from_date?: string;
  readonly to_date?: string;
  readonly from_settled_date?: string;
  readonly to_settled_date?: string;
  readonly page?: string;
  readonly display_size?: string;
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

const DEFAULT_BASE_URL = "https://publicapi.payments.service.gov.uk";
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
 * Typed client for the GOV.UK Pay API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.GOVUK_PAY_KEY });
 * const payment = await client.getPayment("hu20sqlact5260q2nanm0q8u93");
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

  /** `GET /v1/payments` — search payments by reference, state and dates. */
  async searchPayments(params: SearchPaymentsParams = {}, options: RequestOptions = {}): Promise<PaymentSearchResults> {
    return this.request<PaymentSearchResults>("GET", "/v1/payments", {
      reference: params.reference,
      email: params.email,
      state: params.state,
      card_brand: params.card_brand,
      from_date: params.from_date,
      to_date: params.to_date,
      page: params.page,
      display_size: params.display_size,
      cardholder_name: params.cardholder_name,
      first_digits_card_number: params.first_digits_card_number,
      last_digits_card_number: params.last_digits_card_number,
      from_settled_date: params.from_settled_date,
      to_settled_date: params.to_settled_date,
    }, options);
  }

  /** `POST /v1/payments` — create a new payment. */
  async createPayment(body: CreateCardPaymentRequest, options: RequestOptions = {}): Promise<CreatePaymentResult> {
    return this.request<CreatePaymentResult>("POST", "/v1/payments", {}, options, body);
  }

  /** `GET /v1/payments/{paymentId}` — find a payment by ID. */
  async getPayment(paymentId: string, options: RequestOptions = {}): Promise<GetPaymentResult> {
    return this.request<GetPaymentResult>("GET", `/v1/payments/${encodeURIComponent(paymentId)}`, {}, options);
  }

  /** `POST /v1/payments/{paymentId}/cancel` — cancel an unfinished payment. */
  async cancelPayment(paymentId: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `/v1/payments/${encodeURIComponent(paymentId)}/cancel`, {}, options);
  }

  /** `POST /v1/payments/{paymentId}/capture` — capture a submitted payment. */
  async capturePayment(paymentId: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `/v1/payments/${encodeURIComponent(paymentId)}/capture`, {}, options);
  }

  /** `GET /v1/payments/{paymentId}/events` — payment events by ID. */
  async getPaymentEvents(paymentId: string, options: RequestOptions = {}): Promise<PaymentEvents> {
    return this.request<PaymentEvents>("GET", `/v1/payments/${encodeURIComponent(paymentId)}/events`, {}, options);
  }

  /** `GET /v1/payments/{paymentId}/refunds` — all refunds for a payment. */
  async getPaymentRefunds(paymentId: string, options: RequestOptions = {}): Promise<RefundForSearchResult> {
    return this.request<RefundForSearchResult>(
      "GET",
      `/v1/payments/${encodeURIComponent(paymentId)}/refunds`,
      {},
      options
    );
  }

  /** `POST /v1/payments/{paymentId}/refunds` — submit a refund for a payment. */
  async submitPaymentRefund(
    paymentId: string,
    body: PaymentRefundRequest,
    options: RequestOptions = {}
  ): Promise<Refund> {
    return this.request<Refund>(
      "POST",
      `/v1/payments/${encodeURIComponent(paymentId)}/refunds`,
      {},
      options,
      body
    );
  }

  /** `GET /v1/payments/{paymentId}/refunds/{refundId}` — find a payment refund by ID. */
  async getPaymentRefund(paymentId: string, refundId: string, options: RequestOptions = {}): Promise<Refund> {
    const path = `/v1/payments/${encodeURIComponent(paymentId)}/refunds/${encodeURIComponent(refundId)}`;
    return this.request<Refund>("GET", path, {}, options);
  }

  /** `GET /v1/refunds` — search refunds by dates. */
  async searchRefunds(params: SearchRefundsParams = {}, options: RequestOptions = {}): Promise<RefundSearchResults> {
    return this.request<RefundSearchResults>("GET", "/v1/refunds", {
      from_date: params.from_date,
      to_date: params.to_date,
      from_settled_date: params.from_settled_date,
      to_settled_date: params.to_settled_date,
      page: params.page,
      display_size: params.display_size,
    }, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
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
        if (this.apiKey !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.apiKey)}`);
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
