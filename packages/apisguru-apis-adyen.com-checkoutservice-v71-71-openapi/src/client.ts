/**
 * Zero-dependency TypeScript SDK for the Adyen Checkout API v71.
 * Transport uses pure Web Standards only: fetch, URL, Headers and AbortController.
 */

/** Arbitrary JSON object shape used for OpenAPI payloads that are not fully modelled. */
export interface JsonObject {
  [key: string]: unknown;
}

/** The amount of the transaction, in minor units, with its ISO currency code. */
export interface Amount {
  /** Three-character ISO currency code. */
  currency: string;
  /** Amount in minor units. */
  value: number;
}

/** Error payload returned by the Checkout API. */
export interface ServiceError {
  additionalData?: Record<string, string>;
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

/** Payment method details: a `type` plus method specific fields. */
export interface PaymentMethod extends JsonObject {
  /** The payment method type, for example `scheme` or `ideal`. */
  type: string;
}

/** Address used for billing and delivery. */
export interface Address extends JsonObject {
  street: string;
  houseNumberOrName: string;
  city: string;
  postalCode: string;
  country: string;
}

/** One OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  method: string;
  path: string;
  operationId: string;
}

/** Full manifest of OpenAPI operations implemented by this SDK. */
export const SDK_ENDPOINTS: SdkEndpoint[] = [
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
  { method: "POST", path: "/payments/{paymentPspReference}/amountUpdates", operationId: "post-payments-paymentPspReference-amountUpdates" },
  { method: "POST", path: "/payments/{paymentPspReference}/cancels", operationId: "post-payments-paymentPspReference-cancels" },
  { method: "POST", path: "/payments/{paymentPspReference}/captures", operationId: "post-payments-paymentPspReference-captures" },
  { method: "POST", path: "/payments/{paymentPspReference}/refunds", operationId: "post-payments-paymentPspReference-refunds" },
  { method: "POST", path: "/payments/{paymentPspReference}/reversals", operationId: "post-payments-paymentPspReference-reversals" },
  { method: "POST", path: "/sessions", operationId: "post-sessions" },
  { method: "GET", path: "/sessions/{sessionId}", operationId: "get-sessions-sessionId" },
  { method: "GET", path: "/storedPaymentMethods", operationId: "get-storedPaymentMethods" },
  { method: "DELETE", path: "/storedPaymentMethods/{storedPaymentMethodId}", operationId: "delete-storedPaymentMethods-storedPaymentMethodId" },
];

/** Default API origin taken from the OpenAPI server definition. */
export const DEFAULT_BASE_URL = "https://checkout-test.adyen.com/v71";

/** Per-call options shared by every SDK method. */
export interface CallOptions {
  /** Value for the `Idempotency-Key` header, at most 64 characters. */
  idempotencyKey?: string;
  /** Extra headers merged over the client defaults. */
  headers?: Record<string, string>;
  /** Signal that aborts the underlying request. */
  signal?: AbortSignal;
}

/** Configuration for {@link CheckoutClient}. */
export interface CheckoutClientConfig {
  baseUrl?: string;
  apiKey?: string;
  username?: string;
  password?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
}

/** Error thrown for non-successful HTTP responses and transport failures. */
export class CheckoutError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CheckoutError";
    this.status = status;
    this.body = body;
  }
}

/** Query parameter values accepted by the SDK. */
export type QueryValue = string | number | boolean | undefined;

interface SendOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  call?: CallOptions;
}

function sanitizeHeader(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new CheckoutError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfter(value: string | null, fallbackMs: number): number {
  if (!value) return fallbackMs;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, 2000);
  return fallbackMs;
}

function fillPath(template: string, params?: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params?.[name];
    if (value === undefined) {
      throw new CheckoutError(`Missing path parameter: ${name}`, 0, undefined);
    }
    if (/[\\/]|\.\./.test(value)) {
      throw new CheckoutError(`Unsafe path parameter: ${name}`, 0, undefined);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Client for the Adyen Checkout API v71.
 * Every OpenAPI operation is exposed as a typed method.
 */
export class CheckoutClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: CheckoutClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiKey = config.apiKey;
    this.username = config.username;
    this.password = config.password;
    this.headers = config.headers ?? {};
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
  }

  /** Get an Apple Pay session. `POST /applePay/sessions` */
  async getApplePaySession(request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/applePay/sessions", { body: request, call });
  }

  /** Cancel an authorised payment. `POST /cancels` */
  async cancelAuthorisedPayment(request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/cancels", { body: request, call });
  }

  /** Get the list of brands on the card. `POST /cardDetails` */
  async cardDetails(request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/cardDetails", { body: request, call });
  }

  /** Start a transaction for donations. `POST /donations` */
  async donations(request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/donations", { body: request, call });
  }

  /** Create an order. `POST /orders` */
  async orders(request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/orders", { body: request, call });
  }

  /** Cancel an order. `POST /orders/cancel` */
  async cancelOrder(request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/orders/cancel", { body: request, call });
  }

  /** Create originKey values for domains. `POST /originKeys` */
  async originKeys(request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/originKeys", { body: request, call });
  }

  /** Create a payment link. `POST /paymentLinks` */
  async paymentLinks(request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/paymentLinks", { body: request, call });
  }

  /** Get a payment link. `GET /paymentLinks/{linkId}` */
  async getPaymentLink(linkId: string, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("GET", "/paymentLinks/{linkId}", { pathParams: { linkId }, call });
  }

  /** Update the status of a payment link. `PATCH /paymentLinks/{linkId}` */
  async updatePaymentLink(linkId: string, request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("PATCH", "/paymentLinks/{linkId}", { pathParams: { linkId }, body: request, call });
  }

  /** Get a list of available payment methods. `POST /paymentMethods` */
  async paymentMethods(request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/paymentMethods", { body: request, call });
  }

  /** Get the balance of a gift card. `POST /paymentMethods/balance` */
  async getBalanceOfGiftCard(request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/paymentMethods/balance", { body: request, call });
  }

  /** Create a payment session for the classic Checkout SDK. `POST /paymentSession` */
  async paymentSession(request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/paymentSession", { body: request, call });
  }

  /** Start a transaction. `POST /payments` */
  async payments(request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/payments", { body: request, call });
  }

  /** Submit details for a payment. `POST /payments/details` */
  async paymentsDetails(request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/payments/details", { body: request, call });
  }

  /** Verify a payment result. `POST /payments/result` */
  async verifyPaymentResult(request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/payments/result", { body: request, call });
  }

  /** Update an authorised amount. `POST /payments/{paymentPspReference}/amountUpdates` */
  async updateAuthorisedAmount(paymentPspReference: string, request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/payments/{paymentPspReference}/amountUpdates", {
      pathParams: { paymentPspReference },
      body: request,
      call,
    });
  }

  /** Cancel an authorised payment by PSP reference. `POST /payments/{paymentPspReference}/cancels` */
  async cancelAuthorisedPaymentByPspReference(paymentPspReference: string, request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/payments/{paymentPspReference}/cancels", {
      pathParams: { paymentPspReference },
      body: request,
      call,
    });
  }

  /** Capture an authorised payment. `POST /payments/{paymentPspReference}/captures` */
  async captureAuthorisedPayment(paymentPspReference: string, request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/payments/{paymentPspReference}/captures", {
      pathParams: { paymentPspReference },
      body: request,
      call,
    });
  }

  /** Refund a captured payment. `POST /payments/{paymentPspReference}/refunds` */
  async refundCapturedPayment(paymentPspReference: string, request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/payments/{paymentPspReference}/refunds", {
      pathParams: { paymentPspReference },
      body: request,
      call,
    });
  }

  /** Refund or cancel a payment. `POST /payments/{paymentPspReference}/reversals` */
  async refundOrCancelPayment(paymentPspReference: string, request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/payments/{paymentPspReference}/reversals", {
      pathParams: { paymentPspReference },
      body: request,
      call,
    });
  }

  /** Create a payment session for Drop-in and Components. `POST /sessions` */
  async sessions(request: JsonObject, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("POST", "/sessions", { body: request, call });
  }

  /** Get the result of a payment session. `GET /sessions/{sessionId}` */
  async getResultOfPaymentSession(sessionId: string, sessionResult: string, call?: CallOptions): Promise<JsonObject> {
    return this.send<JsonObject>("GET", "/sessions/{sessionId}", {
      pathParams: { sessionId },
      query: { sessionResult },
      call,
    });
  }

  /** Get tokens for stored payment details. `GET /storedPaymentMethods` */
  async getTokensForStoredPaymentDetails(
    query: { shopperReference?: string; merchantAccount?: string } = {},
    call?: CallOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("GET", "/storedPaymentMethods", {
      query: { shopperReference: query.shopperReference, merchantAccount: query.merchantAccount },
      call,
    });
  }

  /** Delete a token for stored payment details. `DELETE /storedPaymentMethods/{storedPaymentMethodId}` */
  async deleteTokenForStoredPaymentDetails(
    storedPaymentMethodId: string,
    query: { shopperReference: string; merchantAccount: string },
    call?: CallOptions
  ): Promise<void> {
    await this.send<undefined>("DELETE", "/storedPaymentMethods/{storedPaymentMethodId}", {
      pathParams: { storedPaymentMethodId },
      query: { shopperReference: query.shopperReference, merchantAccount: query.merchantAccount },
      call,
    });
  }

  private buildUrl(template: string, pathParams?: Record<string, string>, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new CheckoutError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
    }
    const path = fillPath(template, pathParams);
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path}`);
    if (url.origin !== base.origin) {
      throw new CheckoutError("URL origin mismatch (SSRF blocked)", 0, undefined);
    }
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined) continue;
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private buildHeaders(call?: CallOptions): Headers {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    for (const [name, value] of Object.entries(this.headers)) {
      headers.set(name, sanitizeHeader(name, value));
    }
    for (const [name, value] of Object.entries(call?.headers ?? {})) {
      headers.set(name, sanitizeHeader(name, value));
    }
    if (call?.idempotencyKey) {
      headers.set("Idempotency-Key", sanitizeHeader("Idempotency-Key", call.idempotencyKey));
    }
    if (this.apiKey) {
      headers.set("X-API-Key", sanitizeHeader("X-API-Key", this.apiKey));
    } else if (this.username !== undefined && this.password !== undefined) {
      const basic = btoa(`${this.username}:${this.password}`);
      headers.set("Authorization", sanitizeHeader("Authorization", `Basic ${basic}`));
    }
    return headers;
  }

  private async send<T>(method: string, template: string, options: SendOptions = {}): Promise<T> {
    const url = this.buildUrl(template, options.pathParams, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; ; attempt++) {
      const headers = this.buildHeaders(options.call);
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = options.call?.signal ? undefined : new AbortController();
      const timer = controller ? setTimeout(() => controller.abort(), this.timeoutMs) : undefined;
      const signal = options.call?.signal ?? controller?.signal;

      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body: payload, signal });
        if (timer !== undefined) clearTimeout(timer);
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new CheckoutError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          const backoff = this.baseDelayMs * (attempt + 1);
          await delay(parseRetryAfter(response.headers.get("Retry-After"), backoff));
          continue;
        }
        throw new CheckoutError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (timer !== undefined) clearTimeout(timer);
        if (error instanceof CheckoutError && error.status >= 400 && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      }
    }
  }
}
