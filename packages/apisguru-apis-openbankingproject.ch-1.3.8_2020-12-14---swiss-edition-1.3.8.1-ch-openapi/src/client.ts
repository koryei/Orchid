/**
 * Zero-dependency TypeScript SDK for the Swiss NextGen Banking API-Framework
 * (`apisguru-apis-openbankingproject.ch-1.3.8_2020-12-14---swiss-edition-1.3.8.1-ch-openapi`).
 *
 * Built on pure Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/accounts", operationId: "getAccountList" },
  { method: "GET", path: "/v1/accounts/{account-id}", operationId: "readAccountDetails" },
  { method: "GET", path: "/v1/accounts/{account-id}/balances", operationId: "getBalances" },
  { method: "GET", path: "/v1/accounts/{account-id}/transactions", operationId: "getTransactionList" },
  {
    method: "GET",
    path: "/v1/accounts/{account-id}/transactions/{transactionId}",
    operationId: "getTransactionDetails",
  },
  { method: "POST", path: "/v1/consents", operationId: "createConsent" },
  { method: "DELETE", path: "/v1/consents/{consentId}", operationId: "deleteConsent" },
  { method: "GET", path: "/v1/consents/{consentId}", operationId: "getConsentInformation" },
  {
    method: "GET",
    path: "/v1/consents/{consentId}/authorisations",
    operationId: "getConsentAuthorisation",
  },
  {
    method: "POST",
    path: "/v1/consents/{consentId}/authorisations",
    operationId: "startConsentAuthorisation",
  },
  {
    method: "GET",
    path: "/v1/consents/{consentId}/authorisations/{authorisationId}",
    operationId: "getConsentScaStatus",
  },
  {
    method: "PUT",
    path: "/v1/consents/{consentId}/authorisations/{authorisationId}",
    operationId: "updateConsentsPsuData",
  },
  { method: "GET", path: "/v1/consents/{consentId}/status", operationId: "getConsentStatus" },
  { method: "POST", path: "/v1/funds-confirmations", operationId: "checkAvailabilityOfFunds" },
  { method: "POST", path: "/v1/signing-baskets", operationId: "createSigningBasket" },
  { method: "DELETE", path: "/v1/signing-baskets/{basketId}", operationId: "deleteSigningBasket" },
  { method: "GET", path: "/v1/signing-baskets/{basketId}", operationId: "getSigningBasket" },
  {
    method: "GET",
    path: "/v1/signing-baskets/{basketId}/authorisations",
    operationId: "getSigningBasketAuthorisation",
  },
  {
    method: "POST",
    path: "/v1/signing-baskets/{basketId}/authorisations",
    operationId: "startSigningBasketAuthorisation",
  },
  {
    method: "GET",
    path: "/v1/signing-baskets/{basketId}/authorisations/{authorisationId}",
    operationId: "getSigningBasketScaStatus",
  },
  {
    method: "PUT",
    path: "/v1/signing-baskets/{basketId}/authorisations/{authorisationId}",
    operationId: "updateSigningBasketPsuData",
  },
  { method: "GET", path: "/v1/signing-baskets/{basketId}/status", operationId: "getSigningBasketStatus" },
  { method: "POST", path: "/v1/{payment-service}/{payment-product}", operationId: "initiatePayment" },
  {
    method: "DELETE",
    path: "/v1/{payment-service}/{payment-product}/{paymentId}",
    operationId: "cancelPayment",
  },
  {
    method: "GET",
    path: "/v1/{payment-service}/{payment-product}/{paymentId}",
    operationId: "getPaymentInformation",
  },
  {
    method: "GET",
    path: "/v1/{payment-service}/{payment-product}/{paymentId}/authorisations",
    operationId: "getPaymentInitiationAuthorisation",
  },
  {
    method: "POST",
    path: "/v1/{payment-service}/{payment-product}/{paymentId}/authorisations",
    operationId: "startPaymentAuthorisation",
  },
  {
    method: "GET",
    path: "/v1/{payment-service}/{payment-product}/{paymentId}/authorisations/{authorisationId}",
    operationId: "getPaymentInitiationScaStatus",
  },
  {
    method: "PUT",
    path: "/v1/{payment-service}/{payment-product}/{paymentId}/authorisations/{authorisationId}",
    operationId: "updatePaymentPsuData",
  },
  {
    method: "GET",
    path: "/v1/{payment-service}/{payment-product}/{paymentId}/cancellation-authorisations",
    operationId: "getPaymentInitiationCancellationAuthorisationInformation",
  },
  {
    method: "POST",
    path: "/v1/{payment-service}/{payment-product}/{paymentId}/cancellation-authorisations",
    operationId: "startPaymentInitiationCancellationAuthorisation",
  },
  {
    method: "GET",
    path: "/v1/{payment-service}/{payment-product}/{paymentId}/cancellation-authorisations/{authorisationId}",
    operationId: "getPaymentCancellationScaStatus",
  },
  {
    method: "PUT",
    path: "/v1/{payment-service}/{payment-product}/{paymentId}/cancellation-authorisations/{authorisationId}",
    operationId: "updatePaymentCancellationPsuData",
  },
  {
    method: "GET",
    path: "/v1/{payment-service}/{payment-product}/{paymentId}/status",
    operationId: "getPaymentInitiationStatus",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Header map accepted by every SDK call. */
export type HeaderMap = Record<string, string | undefined>;

/** Payment service families addressed by the payment endpoints. */
export type PaymentService = "payments" | "bulk-payments" | "periodic-payments";

/** Swiss payment products supported by the payment endpoints. */
export type PaymentProduct =
  | "domestic-swiss-credit-transfers-isr"
  | "domestic-swiss-credit-transfers"
  | "domestic-swiss-credit-transfers-qr"
  | "domestic-swiss-foreign-credit-transfers"
  | "swiss-sepa-credit-transfers"
  | "swiss-cross-border-credit-transfers"
  | "pain.001-sepa-credit-transfers"
  | "pain.001-cross-border-credit-transfers"
  | "pain.001-swiss-six-credit-transfers";

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** OAuth2 / PSD2 bearer token sent as `Authorization`. */
  accessToken?: string;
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

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Headers specific to this call (e.g. `X-Request-ID`, `Consent-ID`). */
  headers?: HeaderMap;
  /** Query parameters appended to the request URL. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Path parameters for endpoints addressed by an account. */
export interface AccountPathParams {
  /** The `{account-id}` path segment. */
  accountId: string;
}

/** Path parameters for the transaction detail endpoint. */
export interface TransactionPathParams extends AccountPathParams {
  /** The `{transactionId}` path segment. */
  transactionId: string;
}

/** Path parameters for payment endpoints. */
export interface PaymentPathParams {
  paymentService: PaymentService;
  paymentProduct: PaymentProduct;
  paymentId: string;
}

/** Path parameters for payment authorisation endpoints. */
export interface PaymentAuthorisationPathParams extends PaymentPathParams {
  authorisationId: string;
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

const DEFAULT_BASE_URL = "https://www.openbankingproject.ch";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("/") || value.includes("..")) {
    throw new Error("Path parameter must not contain traversal sequences");
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (!contentType.includes("json")) {
    return text;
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
 * Typed client for the Swiss NextGen Banking API-Framework.
 *
 * @example
 * const client = new OrchidClient({ accessToken: "..." });
 * const accounts = await client.getAccountList({ headers: { "Consent-ID": "abc" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<HeaderMap>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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
    if (relative.startsWith("//") || relative.includes("\\")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** `GET /v1/accounts` — read the list of available payment accounts. */
  getAccountList(options: RequestOptions = {}): Promise<unknown> {
    return this.send("GET", "/v1/accounts", options);
  }

  /** `GET /v1/accounts/{account-id}` — read details of one account. */
  readAccountDetails(params: AccountPathParams, options: RequestOptions = {}): Promise<unknown> {
    return this.send("GET", `/v1/accounts/${encodeSegment(params.accountId)}`, options);
  }

  /** `GET /v1/accounts/{account-id}/balances` — read the balances of an account. */
  getBalances(params: AccountPathParams, options: RequestOptions = {}): Promise<unknown> {
    return this.send("GET", `/v1/accounts/${encodeSegment(params.accountId)}/balances`, options);
  }

  /** `GET /v1/accounts/{account-id}/transactions` — read a transaction list. */
  getTransactionList(params: AccountPathParams, options: RequestOptions = {}): Promise<unknown> {
    return this.send("GET", `/v1/accounts/${encodeSegment(params.accountId)}/transactions`, options);
  }

  /** `GET /v1/accounts/{account-id}/transactions/{transactionId}` — transaction details. */
  getTransactionDetails(params: TransactionPathParams, options: RequestOptions = {}): Promise<unknown> {
    const account = encodeSegment(params.accountId);
    const transaction = encodeSegment(params.transactionId);
    return this.send("GET", `/v1/accounts/${account}/transactions/${transaction}`, options);
  }

  /** `POST /v1/consents` — create an account information consent. */
  createConsent(options: RequestOptions = {}): Promise<unknown> {
    return this.send("POST", "/v1/consents", options);
  }

  /** `DELETE /v1/consents/{consentId}` — delete a consent. */
  deleteConsent(consentId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send("DELETE", `/v1/consents/${encodeSegment(consentId)}`, options);
  }

  /** `GET /v1/consents/{consentId}` — read consent information. */
  getConsentInformation(consentId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send("GET", `/v1/consents/${encodeSegment(consentId)}`, options);
  }

  /** `GET /v1/consents/{consentId}/authorisations` — list consent authorisations. */
  getConsentAuthorisation(consentId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send("GET", `/v1/consents/${encodeSegment(consentId)}/authorisations`, options);
  }

  /** `POST /v1/consents/{consentId}/authorisations` — start a consent authorisation. */
  startConsentAuthorisation(consentId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send("POST", `/v1/consents/${encodeSegment(consentId)}/authorisations`, options);
  }

  /** `GET /v1/consents/{consentId}/authorisations/{authorisationId}` — SCA status. */
  getConsentScaStatus(consentId: string, authorisationId: string, options: RequestOptions = {}): Promise<unknown> {
    const consent = encodeSegment(consentId);
    const authorisation = encodeSegment(authorisationId);
    return this.send("GET", `/v1/consents/${consent}/authorisations/${authorisation}`, options);
  }

  /** `PUT /v1/consents/{consentId}/authorisations/{authorisationId}` — update PSU data. */
  updateConsentsPsuData(consentId: string, authorisationId: string, options: RequestOptions = {}): Promise<unknown> {
    const consent = encodeSegment(consentId);
    const authorisation = encodeSegment(authorisationId);
    return this.send("PUT", `/v1/consents/${consent}/authorisations/${authorisation}`, options);
  }

  /** `GET /v1/consents/{consentId}/status` — read the consent status. */
  getConsentStatus(consentId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send("GET", `/v1/consents/${encodeSegment(consentId)}/status`, options);
  }

  /** `POST /v1/funds-confirmations` — confirmation of funds request. */
  checkAvailabilityOfFunds(options: RequestOptions = {}): Promise<unknown> {
    return this.send("POST", "/v1/funds-confirmations", options);
  }

  /** `POST /v1/signing-baskets` — create a signing basket. */
  createSigningBasket(options: RequestOptions = {}): Promise<unknown> {
    return this.send("POST", "/v1/signing-baskets", options);
  }

  /** `DELETE /v1/signing-baskets/{basketId}` — delete a signing basket. */
  deleteSigningBasket(basketId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send("DELETE", `/v1/signing-baskets/${encodeSegment(basketId)}`, options);
  }

  /** `GET /v1/signing-baskets/{basketId}` — read a signing basket. */
  getSigningBasket(basketId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send("GET", `/v1/signing-baskets/${encodeSegment(basketId)}`, options);
  }

  /** `GET /v1/signing-baskets/{basketId}/authorisations` — list basket authorisations. */
  getSigningBasketAuthorisation(basketId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send("GET", `/v1/signing-baskets/${encodeSegment(basketId)}/authorisations`, options);
  }

  /** `POST /v1/signing-baskets/{basketId}/authorisations` — start basket authorisation. */
  startSigningBasketAuthorisation(basketId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send("POST", `/v1/signing-baskets/${encodeSegment(basketId)}/authorisations`, options);
  }

  /** `GET /v1/signing-baskets/{basketId}/authorisations/{authorisationId}` — SCA status. */
  getSigningBasketScaStatus(basketId: string, authorisationId: string, options: RequestOptions = {}): Promise<unknown> {
    const basket = encodeSegment(basketId);
    const authorisation = encodeSegment(authorisationId);
    return this.send("GET", `/v1/signing-baskets/${basket}/authorisations/${authorisation}`, options);
  }

  /** `PUT /v1/signing-baskets/{basketId}/authorisations/{authorisationId}` — update PSU data. */
  updateSigningBasketPsuData(basketId: string, authorisationId: string, options: RequestOptions = {}): Promise<unknown> {
    const basket = encodeSegment(basketId);
    const authorisation = encodeSegment(authorisationId);
    return this.send("PUT", `/v1/signing-baskets/${basket}/authorisations/${authorisation}`, options);
  }

  /** `GET /v1/signing-baskets/{basketId}/status` — read the basket status. */
  getSigningBasketStatus(basketId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.send("GET", `/v1/signing-baskets/${encodeSegment(basketId)}/status`, options);
  }

  /** `POST /v1/{payment-service}/{payment-product}` — initiate a payment. */
  initiatePayment(
    params: Pick<PaymentPathParams, "paymentService" | "paymentProduct">,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const service = encodeSegment(params.paymentService);
    const product = encodeSegment(params.paymentProduct);
    return this.send("POST", `/v1/${service}/${product}`, options);
  }

  /** `DELETE /v1/{payment-service}/{payment-product}/{paymentId}` — cancel a payment. */
  cancelPayment(params: PaymentPathParams, options: RequestOptions = {}): Promise<unknown> {
    return this.send("DELETE", this.paymentPath(params), options);
  }

  /** `GET /v1/{payment-service}/{payment-product}/{paymentId}` — payment information. */
  getPaymentInformation(params: PaymentPathParams, options: RequestOptions = {}): Promise<unknown> {
    return this.send("GET", this.paymentPath(params), options);
  }

  /** `GET .../authorisations` — list payment authorisations. */
  getPaymentInitiationAuthorisation(params: PaymentPathParams, options: RequestOptions = {}): Promise<unknown> {
    return this.send("GET", `${this.paymentPath(params)}/authorisations`, options);
  }

  /** `POST .../authorisations` — start a payment authorisation. */
  startPaymentAuthorisation(params: PaymentPathParams, options: RequestOptions = {}): Promise<unknown> {
    return this.send("POST", `${this.paymentPath(params)}/authorisations`, options);
  }

  /** `GET .../authorisations/{authorisationId}` — payment SCA status. */
  getPaymentInitiationScaStatus(
    params: PaymentAuthorisationPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const authorisation = encodeSegment(params.authorisationId);
    return this.send("GET", `${this.paymentPath(params)}/authorisations/${authorisation}`, options);
  }

  /** `PUT .../authorisations/{authorisationId}` — update PSU data for a payment. */
  updatePaymentPsuData(params: PaymentAuthorisationPathParams, options: RequestOptions = {}): Promise<unknown> {
    const authorisation = encodeSegment(params.authorisationId);
    return this.send("PUT", `${this.paymentPath(params)}/authorisations/${authorisation}`, options);
  }

  /** `GET .../cancellation-authorisations` — list cancellation authorisations. */
  getPaymentInitiationCancellationAuthorisationInformation(
    params: PaymentPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send("GET", `${this.paymentPath(params)}/cancellation-authorisations`, options);
  }

  /** `POST .../cancellation-authorisations` — start a cancellation authorisation. */
  startPaymentInitiationCancellationAuthorisation(
    params: PaymentPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.send("POST", `${this.paymentPath(params)}/cancellation-authorisations`, options);
  }

  /** `GET .../cancellation-authorisations/{authorisationId}` — cancellation SCA status. */
  getPaymentCancellationScaStatus(
    params: PaymentAuthorisationPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const authorisation = encodeSegment(params.authorisationId);
    return this.send("GET", `${this.paymentPath(params)}/cancellation-authorisations/${authorisation}`, options);
  }

  /** `PUT .../cancellation-authorisations/{authorisationId}` — update cancellation PSU data. */
  updatePaymentCancellationPsuData(
    params: PaymentAuthorisationPathParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const authorisation = encodeSegment(params.authorisationId);
    return this.send("PUT", `${this.paymentPath(params)}/cancellation-authorisations/${authorisation}`, options);
  }

  /** `GET .../status` — payment initiation status. */
  getPaymentInitiationStatus(params: PaymentPathParams, options: RequestOptions = {}): Promise<unknown> {
    return this.send("GET", `${this.paymentPath(params)}/status`, options);
  }

  private paymentPath(params: PaymentPathParams): string {
    const service = encodeSegment(params.paymentService);
    const product = encodeSegment(params.paymentProduct);
    const payment = encodeSegment(params.paymentId);
    return `/v1/${service}/${product}/${payment}`;
  }

  private async send(method: string, path: string, options: RequestOptions): Promise<unknown> {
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
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        if (this.accessToken && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");

        let payload: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.headers.get("Content-Type") ?? "");

        if (response.ok) {
          return parsed;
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
