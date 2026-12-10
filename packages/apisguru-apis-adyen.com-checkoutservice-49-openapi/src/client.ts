/**
 * Zero-dependency TypeScript SDK for the Adyen Checkout API v49.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface SDKClientOptions {
  /** API key sent in the `X-API-Key` header. */
  apiKey?: string;
  /** Base URL of the Checkout API, defaults to the Adyen test environment. */
  baseUrl?: string;
  /** Basic auth credentials (username:password) sent when no API key is given. */
  basicAuth?: { username: string; password: string };
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Request timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Maximum number of retries for transient failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Custom fetch implementation, defaults to the global `fetch`. */
  fetch?: typeof globalThis.fetch;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  idempotencyKey?: string;
  headers?: Record<string, string>;
}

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

const DEFAULT_BASE_URL = "https://checkout-test.adyen.com/v49";
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

/** Rejects header values containing CR/LF to prevent header injection. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encodes a single path segment, rejecting traversal sequences. */
export function sanitizePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Expands a path template and attaches query parameters on top of a trusted base URL. */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return sanitizePathParam(value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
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
] as const;

export type JsonObject = Record<string, unknown>;
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];
export type ApiResponse = JsonValue | undefined;

export interface ApplePaySessionRequest extends JsonObject {
  displayName: string;
  domainName: string;
  merchantIdentifier: string;
}
export interface ApplePaySessionResponse extends JsonObject {
  data: string;
}
export interface CardDetailsRequest extends JsonObject {
  cardNumber: string;
  merchantAccount: string;
  countryCode?: string;
  encryptedCardNumber?: string;
  supportedBrands?: string[];
}
export interface CardBrandDetails extends JsonObject {
  supported?: boolean;
  type?: string;
}
export interface CardDetailsResponse extends JsonObject {
  brands?: CardBrandDetails[];
}
export interface Amount extends JsonObject {
  currency: string;
  value: number;
}
export interface PaymentLinkRequest extends JsonObject {
  amount: Amount;
  countryCode?: string;
  merchantAccount: string;
  reference: string;
  shopperEmail?: string;
  shopperReference?: string;
}
export interface PaymentLinkResponse extends JsonObject {
  id?: string;
  status?: string;
  url?: string;
}
export interface UpdatePaymentLinkRequest extends JsonObject {
  status: "expired";
}

export interface OperationResult<T> {
  status: number;
  data: T;
  headers: Headers;
}

export class CheckoutService49Client {
  private readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly basicAuth?: { username: string; password: string };
  private readonly headers: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: typeof globalThis.fetch;

  constructor(options: SDKClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.basicAuth = options.basicAuth;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  private authHeader(): string | undefined {
    if (this.apiKey) return this.apiKey;
    if (this.basicAuth) {
      const raw = `${this.basicAuth.username}:${this.basicAuth.password}`;
      const encoded = typeof btoa === "function" ? btoa(raw) : Buffer.from(raw).toString("base64");
      return `Basic ${encoded}`;
    }
    return undefined;
  }

  private async request<T>(method: string, pathTemplate: string, options: RequestOptions = {}): Promise<OperationResult<T>> {
    const url = buildUrl(this.baseUrl, pathTemplate, options.pathParams, options.query);
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const auth = this.authHeader();
      if (auth) {
        headers.set("X-API-Key", sanitizeHeaderValue(auth));
      }
      if (options.idempotencyKey) {
        headers.set("Idempotency-Key", sanitizeHeaderValue(options.idempotencyKey));
      }
      if (options.headers) {
        for (const [key, value] of Object.entries(options.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
      }
      let payload: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        clearTimeout(timer);
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return { status: response.status, data: parsed as T, headers: response.headers };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        clearTimeout(timer);
        lastError = error;
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, this.baseDelayMs * (attempt + 1)));
          continue;
        }
        throw error;
      }
    }
    throw lastError instanceof Error ? lastError : new Error("Request failed");
  }

  /** POST /applePay/sessions */
  getApplePaySession(body: ApplePaySessionRequest, idempotencyKey?: string): Promise<OperationResult<ApplePaySessionResponse>> {
    return this.request<ApplePaySessionResponse>("POST", "/applePay/sessions", { body, idempotencyKey });
  }

  /** POST /cancels */
  cancelAuthorisedPayment(body: JsonObject, idempotencyKey?: string): Promise<OperationResult<JsonObject>> {
    return this.request<JsonObject>("POST", "/cancels", { body, idempotencyKey });
  }

  /** POST /cardDetails */
  cardDetails(body: CardDetailsRequest, idempotencyKey?: string): Promise<OperationResult<CardDetailsResponse>> {
    return this.request<CardDetailsResponse>("POST", "/cardDetails", { body, idempotencyKey });
  }

  /** POST /donations */
  donations(body: JsonObject, idempotencyKey?: string): Promise<OperationResult<JsonObject>> {
    return this.request<JsonObject>("POST", "/donations", { body, idempotencyKey });
  }

  /** POST /orders */
  orders(body: JsonObject, idempotencyKey?: string): Promise<OperationResult<JsonObject>> {
    return this.request<JsonObject>("POST", "/orders", { body, idempotencyKey });
  }

  /** POST /orders/cancel */
  cancelOrder(body: JsonObject, idempotencyKey?: string): Promise<OperationResult<JsonObject>> {
    return this.request<JsonObject>("POST", "/orders/cancel", { body, idempotencyKey });
  }

  /** POST /originKeys */
  originKeys(body: JsonObject, idempotencyKey?: string): Promise<OperationResult<JsonObject>> {
    return this.request<JsonObject>("POST", "/originKeys", { body, idempotencyKey });
  }

  /** POST /paymentLinks */
  paymentLinks(body: PaymentLinkRequest, idempotencyKey?: string): Promise<OperationResult<PaymentLinkResponse>> {
    return this.request<PaymentLinkResponse>("POST", "/paymentLinks", { body, idempotencyKey });
  }

  /** GET /paymentLinks/{linkId} */
  getPaymentLink(linkId: string): Promise<OperationResult<PaymentLinkResponse>> {
    return this.request<PaymentLinkResponse>("GET", "/paymentLinks/{linkId}", { pathParams: { linkId } });
  }

  /** PATCH /paymentLinks/{linkId} */
  updatePaymentLink(linkId: string, body: UpdatePaymentLinkRequest): Promise<OperationResult<PaymentLinkResponse>> {
    return this.request<PaymentLinkResponse>("PATCH", "/paymentLinks/{linkId}", { pathParams: { linkId }, body });
  }

  /** POST /paymentMethods */
  paymentMethods(body: JsonObject, idempotencyKey?: string): Promise<OperationResult<JsonObject>> {
    return this.request<JsonObject>("POST", "/paymentMethods", { body, idempotencyKey });
  }

  /** POST /paymentMethods/balance */
  getBalanceOfGiftCard(body: JsonObject, idempotencyKey?: string): Promise<OperationResult<JsonObject>> {
    return this.request<JsonObject>("POST", "/paymentMethods/balance", { body, idempotencyKey });
  }

  /** POST /paymentSession */
  paymentSession(body: JsonObject, idempotencyKey?: string): Promise<OperationResult<JsonObject>> {
    return this.request<JsonObject>("POST", "/paymentSession", { body, idempotencyKey });
  }

  /** POST /payments */
  payments(body: JsonObject, idempotencyKey?: string): Promise<OperationResult<JsonObject>> {
    return this.request<JsonObject>("POST", "/payments", { body, idempotencyKey });
  }

  /** POST /payments/details */
  paymentsDetails(body: JsonObject, idempotencyKey?: string): Promise<OperationResult<JsonObject>> {
    return this.request<JsonObject>("POST", "/payments/details", { body, idempotencyKey });
  }

  /** POST /payments/result */
  verifyPaymentResult(body: JsonObject, idempotencyKey?: string): Promise<OperationResult<JsonObject>> {
    return this.request<JsonObject>("POST", "/payments/result", { body, idempotencyKey });
  }

  /** POST /payments/{paymentPspReference}/amountUpdates */
  updateAuthorisedAmount(paymentPspReference: string, body: JsonObject, idempotencyKey?: string): Promise<OperationResult<JsonObject>> {
    return this.request<JsonObject>("POST", "/payments/{paymentPspReference}/amountUpdates", {
      pathParams: { paymentPspReference },
      body,
      idempotencyKey,
    });
  }

  /** POST /payments/{paymentPspReference}/cancels */
  cancelAuthorisedPaymentByPspReference(paymentPspReference: string, body: JsonObject, idempotencyKey?: string): Promise<OperationResult<JsonObject>> {
    return this.request<JsonObject>("POST", "/payments/{paymentPspReference}/cancels", {
      pathParams: { paymentPspReference },
      body,
      idempotencyKey,
    });
  }

  /** POST /payments/{paymentPspReference}/captures */
  captureAuthorisedPayment(paymentPspReference: string, body: JsonObject, idempotencyKey?: string): Promise<OperationResult<JsonObject>> {
    return this.request<JsonObject>("POST", "/payments/{paymentPspReference}/captures", {
      pathParams: { paymentPspReference },
      body,
      idempotencyKey,
    });
  }

  /** POST /payments/{paymentPspReference}/refunds */
  refundCapturedPayment(paymentPspReference: string, body: JsonObject, idempotencyKey?: string): Promise<OperationResult<JsonObject>> {
    return this.request<JsonObject>("POST", "/payments/{paymentPspReference}/refunds", {
      pathParams: { paymentPspReference },
      body,
      idempotencyKey,
    });
  }

  /** POST /payments/{paymentPspReference}/reversals */
  refundOrCancelPayment(paymentPspReference: string, body: JsonObject, idempotencyKey?: string): Promise<OperationResult<JsonObject>> {
    return this.request<JsonObject>("POST", "/payments/{paymentPspReference}/reversals", {
      pathParams: { paymentPspReference },
      body,
      idempotencyKey,
    });
  }

  /** Dispatches a generic operation by its OpenAPI operationId. */
  callOperation(operationId: string, options: RequestOptions = {}): Promise<OperationResult<ApiResponse>> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<ApiResponse>(endpoint.method, endpoint.path, options);
  }
}

export function createClient(options: SDKClientOptions = {}): CheckoutService49Client {
  return new CheckoutService49Client(options);
}
