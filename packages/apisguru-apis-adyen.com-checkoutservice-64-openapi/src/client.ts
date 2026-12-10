/**
 * Zero-dependency TypeScript SDK for the Adyen Checkout API (v64).
 *
 * Transport uses only Web Standards: fetch, URL, Headers and AbortController,
 * so the SDK runs unchanged on Node 18+, Bun, Deno, workers and browsers.
 */

/** Loose JSON object shape used for free-form Adyen payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call overrides accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link CheckoutServiceClient}. */
export interface CheckoutServiceClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response that is not retried away. */
export class CheckoutApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CheckoutApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default test-environment base URL from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://checkout-test.adyen.com/v64";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const MAX_BACKOFF_MS = 2000;

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, MAX_BACKOFF_MS);
  }
  return Math.min(baseDelayMs * (attempt + 1), MAX_BACKOFF_MS);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/** Three-character currency plus amount in minor units. */
export interface Amount extends JsonObject {
  currency: string;
  value: number;
}

/** Postal address of the shopper or merchant. */
export interface Address extends JsonObject {
  city?: string;
  country?: string;
  houseNumberOrName?: string;
  postalCode?: string;
  stateOrProvince?: string;
  street?: string;
}

/** Shopper's browser fingerprint used for 3D Secure 2. */
export interface BrowserInfo extends JsonObject {
  acceptHeader: string;
  colorDepth: number;
  javaEnabled: boolean;
  language: string;
  screenHeight: number;
  screenWidth: number;
  timeZoneOffset: number;
  userAgent: string;
}

/** One line item of a basket. */
export interface LineItem extends JsonObject {
  quantity: number;
  amountIncludingTax: number;
  description: string;
  id?: string;
}

/** How a payment is split across accounts. */
export interface Split extends JsonObject {
  type: string;
  amount?: { value: number };
  account?: string;
  reference?: string;
  description?: string;
}

/** Request body shared by most Checkout endpoints. */
export interface CheckoutRequest extends JsonObject {
  merchantAccount: string;
  amount?: Amount;
  reference?: string;
  returnUrl?: string;
  paymentMethod?: Record<string, string>;
  additionalData?: Record<string, string>;
  browserInfo?: BrowserInfo;
  billingAddress?: Address;
  deliveryAddress?: Address;
  countryCode?: string;
  shopperLocale?: string;
  shopperEmail?: string;
  shopperIP?: string;
  shopperReference?: string;
  shopperName?: { firstName: string; lastName: string };
  shopperInteraction?: string;
  recurringProcessingModel?: string;
  storePaymentMethod?: boolean;
  selectedBrand?: string;
  lineItems?: LineItem[];
  splits?: Split[];
  details?: Record<string, string>;
  paymentData?: string;
  redirectResult?: string;
  payload?: string;
  order?: JsonObject;
  sessionData?: string;
  sessionId?: string;
  sessionValidity?: string;
  channel?: string;
  origin?: string;
  sdkVersion?: string;
  enableOneClick?: boolean;
  enableRecurring?: boolean;
  token?: string;
  donationAccount?: string;
  donationToken?: string;
  donationOriginalPspReference?: string;
  originDomains?: string[];
  displayName?: string;
  domainName?: string;
  merchantIdentifier?: string;
  cardNumber?: string;
  supportedBrands?: string[];
  status?: string;
  reusable?: boolean;
  expiresAt?: string;
}

/** Response body shared by most Checkout endpoints. */
export interface CheckoutResponse extends JsonObject {
  pspReference?: string;
  resultCode?: string;
  refusalReason?: string;
  merchantReference?: string;
  paymentData?: string;
  action?: JsonObject;
  order?: JsonObject;
  details?: JsonObject;
  paymentMethods?: JsonObject[];
  paymentMethodsResponse?: JsonObject;
  amount?: Amount;
  id?: string;
  status?: string;
  url?: string;
  reference?: string;
  sessionData?: string;
  paymentSession?: string;
  brands?: JsonObject[];
  originKeys?: Record<string, string>;
  balance?: Amount;
  data?: string;
  threeDSPaymentData?: string;
  donationToken?: string;
}

/** Standard Adyen error envelope. */
export interface ServiceError extends JsonObject {
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

/** Payload for the payment-link create endpoint. */
export interface PaymentLinkRequest extends CheckoutRequest {
  amount: Amount;
  reference: string;
  countryCode?: string;
}

/** Path parameters for endpoints under `/paymentLinks/{linkId}`. */
export interface PaymentLinkPathParams {
  linkId: string;
}

/** Path parameters for endpoints under `/payments/{paymentPspReference}`. */
export interface PaymentPathParams {
  paymentPspReference: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/applePay/sessions", operationId: "post-applePay-sessions" },
  { method: "POST", path: "/cancels", operationId: "post-cancels" },
  { method: "POST", path: "/cardDetails", operationId: "post-cardDetails" },
  { method: "POST", path: "/donations", operationId: "post-donations" },
  { method: "POST", path: "/orders", operationId: "post-orders" },
  { method: "POST", path: "/orders/cancel", operationId: "post-orders-cancel" },
  { method: "POST", path: "/originKeys", operationId: "post-originKeys" },
  { method: "POST", path: "/paymentLinks", operationId: "post-paymentLinks" },
  { method: "GET", path: "/paymentLinks/{linkId}", operationId: "get-paymentLinks-linkId" },
  { method: "PATCH", path: "/paymentLinks/{linkId}", operationId: "patch-paymentLinks-linkId" },
  { method: "POST", path: "/paymentMethods", operationId: "post-paymentMethods" },
  { method: "POST", path: "/paymentMethods/balance", operationId: "post-paymentMethods-balance" },
  { method: "POST", path: "/paymentSession", operationId: "post-paymentSession" },
  { method: "POST", path: "/payments", operationId: "post-payments" },
  { method: "POST", path: "/payments/details", operationId: "post-payments-details" },
  { method: "POST", path: "/payments/result", operationId: "post-payments-result" },
  {
    method: "POST",
    path: "/payments/{paymentPspReference}/amountUpdates",
    operationId: "post-payments-paymentPspReference-amountUpdates",
  },
  {
    method: "POST",
    path: "/payments/{paymentPspReference}/cancels",
    operationId: "post-payments-paymentPspReference-cancels",
  },
  {
    method: "POST",
    path: "/payments/{paymentPspReference}/captures",
    operationId: "post-payments-paymentPspReference-captures",
  },
  {
    method: "POST",
    path: "/payments/{paymentPspReference}/refunds",
    operationId: "post-payments-paymentPspReference-refunds",
  },
  {
    method: "POST",
    path: "/payments/{paymentPspReference}/reversals",
    operationId: "post-payments-paymentPspReference-reversals",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the Adyen Checkout API v64.
 *
 * Transport concerns (URL resolution, header hygiene, timeouts, abort signals
 * and retry with backoff) live here so endpoint methods stay one-line
 * delegations.
 */
export class CheckoutServiceClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CheckoutServiceClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    body: JsonObject | undefined,
    options?: RequestOptions,
    params?: Record<string, string>
  ): Promise<T> {
    const path = params === undefined ? pathTemplate : fillPath(pathTemplate, params);
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.defaultHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new CheckoutApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof CheckoutApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Get an Apple Pay session (`POST /applePay/sessions`). */
  applePaySessions(body: CheckoutRequest, options?: RequestOptions): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("POST", "/applePay/sessions", body, options);
  }

  /** Cancel an authorised payment (`POST /cancels`). */
  cancels(body: CheckoutRequest, options?: RequestOptions): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("POST", "/cancels", body, options);
  }

  /** Get the list of brands on the card (`POST /cardDetails`). */
  cardDetails(body: CheckoutRequest, options?: RequestOptions): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("POST", "/cardDetails", body, options);
  }

  /** Start a transaction for donations (`POST /donations`). */
  donations(body: CheckoutRequest, options?: RequestOptions): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("POST", "/donations", body, options);
  }

  /** Create an order (`POST /orders`). */
  orders(body: CheckoutRequest, options?: RequestOptions): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("POST", "/orders", body, options);
  }

  /** Cancel an order (`POST /orders/cancel`). */
  ordersCancel(body: CheckoutRequest, options?: RequestOptions): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("POST", "/orders/cancel", body, options);
  }

  /** Create originKey values for domains (`POST /originKeys`). */
  originKeys(body: CheckoutRequest, options?: RequestOptions): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("POST", "/originKeys", body, options);
  }

  /** Create a payment link (`POST /paymentLinks`). */
  paymentLinks(body: PaymentLinkRequest, options?: RequestOptions): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("POST", "/paymentLinks", body, options);
  }

  /** Get a payment link (`GET /paymentLinks/{linkId}`). */
  getPaymentLink(params: PaymentLinkPathParams, options?: RequestOptions): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("GET", "/paymentLinks/{linkId}", undefined, options, { ...params });
  }

  /** Update the status of a payment link (`PATCH /paymentLinks/{linkId}`). */
  updatePaymentLink(
    params: PaymentLinkPathParams,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("PATCH", "/paymentLinks/{linkId}", body, options, { ...params });
  }

  /** Get a list of available payment methods (`POST /paymentMethods`). */
  paymentMethods(body: CheckoutRequest, options?: RequestOptions): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("POST", "/paymentMethods", body, options);
  }

  /** Get the balance of a gift card (`POST /paymentMethods/balance`). */
  paymentMethodsBalance(body: CheckoutRequest, options?: RequestOptions): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("POST", "/paymentMethods/balance", body, options);
  }

  /** Create a payment session (`POST /paymentSession`). */
  paymentSession(body: CheckoutRequest, options?: RequestOptions): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("POST", "/paymentSession", body, options);
  }

  /** Start a transaction (`POST /payments`). */
  payments(body: CheckoutRequest, options?: RequestOptions): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("POST", "/payments", body, options);
  }

  /** Submit details for a payment (`POST /payments/details`). */
  paymentsDetails(body: CheckoutRequest, options?: RequestOptions): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("POST", "/payments/details", body, options);
  }

  /** Verify a payment result (`POST /payments/result`). */
  paymentsResult(body: CheckoutRequest, options?: RequestOptions): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("POST", "/payments/result", body, options);
  }

  /** Update an authorised amount (`POST /payments/{paymentPspReference}/amountUpdates`). */
  updateAuthorisedAmount(
    params: PaymentPathParams,
    body: CheckoutRequest,
    options?: RequestOptions
  ): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>(
      "POST",
      "/payments/{paymentPspReference}/amountUpdates",
      body,
      options,
      { ...params }
    );
  }

  /** Cancel an authorised payment by PSP reference (`POST /payments/{paymentPspReference}/cancels`). */
  cancelAuthorisedPaymentByPspReference(
    params: PaymentPathParams,
    body: CheckoutRequest,
    options?: RequestOptions
  ): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("POST", "/payments/{paymentPspReference}/cancels", body, options, {
      ...params,
    });
  }

  /** Capture an authorised payment (`POST /payments/{paymentPspReference}/captures`). */
  captureAuthorisedPayment(
    params: PaymentPathParams,
    body: CheckoutRequest,
    options?: RequestOptions
  ): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("POST", "/payments/{paymentPspReference}/captures", body, options, {
      ...params,
    });
  }

  /** Refund a captured payment (`POST /payments/{paymentPspReference}/refunds`). */
  refundCapturedPayment(
    params: PaymentPathParams,
    body: CheckoutRequest,
    options?: RequestOptions
  ): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("POST", "/payments/{paymentPspReference}/refunds", body, options, {
      ...params,
    });
  }

  /** Refund or cancel a payment (`POST /payments/{paymentPspReference}/reversals`). */
  refundOrCancelPayment(
    params: PaymentPathParams,
    body: CheckoutRequest,
    options?: RequestOptions
  ): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("POST", "/payments/{paymentPspReference}/reversals", body, options, {
      ...params,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CheckoutServiceClientConfig = {}): CheckoutServiceClient {
  return new CheckoutServiceClient(config);
}
