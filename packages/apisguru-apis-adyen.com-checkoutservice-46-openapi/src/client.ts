/**
 * Zero-dependency TypeScript SDK for the Adyen Checkout API v46.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export const DEFAULT_BASE_URL = "https://checkout-test.adyen.com/v46";

export type JsonObject = Record<string, unknown>;

export interface Endpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface RequestOptions {
  headers?: Record<string, string>;
  idempotencyKey?: string;
  query?: Record<string, string | number | boolean | undefined>;
  signal?: AbortSignal;
  body?: unknown;
  pathParams?: Record<string, string | number>;
}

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

export function encodePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new CheckoutError(`Unsafe path parameter: ${raw}`, 0, null);
  }
  return encodeURIComponent(raw);
}

export function sanitizeHeaderValue(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new CheckoutError(`Invalid header value for ${name}`, 0, null);
  }
  return value;
}

export interface CheckoutClientConfig {
  baseUrl?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
}

export class CheckoutClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly timeoutMs: number;

  constructor(config: CheckoutClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = config.apiKey;
    this.defaultHeaders = config.headers ?? {};
    this.fetchFn = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
  }

  private async request<T = JsonObject>(method: string, pathTemplate: string, options: RequestOptions = {}): Promise<T> {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new CheckoutError(`Unsupported protocol: ${base.protocol}`, 0, null);
    }
    const path = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = options.pathParams?.[key];
      if (value === undefined) {
        throw new CheckoutError(`Missing path parameter: ${key}`, 0, null);
      }
      return encodePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new CheckoutError("Cross-origin request blocked", 0, null);
    }
    if (options.query) {
      for (const [key, value] of Object.entries(options.query)) {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      }
    }

    const headers = new Headers();
    for (const [key, value] of Object.entries(this.defaultHeaders)) {
      headers.set(key, sanitizeHeaderValue(key, value));
    }
    if (this.apiKey) {
      headers.set("x-API-Key", sanitizeHeaderValue("x-API-Key", this.apiKey));
    }
    if (options.idempotencyKey) {
      headers.set("Idempotency-Key", sanitizeHeaderValue("Idempotency-Key", options.idempotencyKey));
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, sanitizeHeaderValue(key, value));
    }
    let body: string | undefined;
    if (options.body !== undefined) {
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(options.body);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url.toString(), {
        method,
        headers,
        body,
        signal: options.signal ?? controller.signal,
      });
      const text = await response.text();
      let parsed: unknown = null;
      if (text.length > 0) {
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = text;
        }
      }
      if (!response.ok) {
        throw new CheckoutError(`HTTP ${response.status}`, response.status, parsed);
      }
      return parsed as T;
    } finally {
      clearTimeout(timer);
    }
  }

  getApplePaySession(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/applePay/sessions", { ...options, body });
  }

  cancelAuthorisedPayment(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/cancels", { ...options, body });
  }

  cardDetails(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/cardDetails", { ...options, body });
  }

  donations(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/donations", { ...options, body });
  }

  orders(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/orders", { ...options, body });
  }

  cancelOrder(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/orders/cancel", { ...options, body });
  }

  originKeys(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/originKeys", { ...options, body });
  }

  paymentLinks(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/paymentLinks", { ...options, body });
  }

  getPaymentLink(linkId: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GET", "/paymentLinks/{linkId}", { ...options, pathParams: { linkId } });
  }

  updatePaymentLink(linkId: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("PATCH", "/paymentLinks/{linkId}", { ...options, pathParams: { linkId }, body });
  }

  paymentMethods(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/paymentMethods", { ...options, body });
  }

  getBalanceOfGiftCard(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/paymentMethods/balance", { ...options, body });
  }

  paymentSession(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/paymentSession", { ...options, body });
  }

  payments(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/payments", { ...options, body });
  }

  paymentsDetails(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/payments/details", { ...options, body });
  }

  verifyPaymentResult(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/payments/result", { ...options, body });
  }

  updateAuthorisedAmount(paymentPspReference: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/payments/{paymentPspReference}/amountUpdates", {
      ...options,
      pathParams: { paymentPspReference },
      body,
    });
  }

  cancelAuthorisedPaymentByPspReference(paymentPspReference: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/payments/{paymentPspReference}/cancels", {
      ...options,
      pathParams: { paymentPspReference },
      body,
    });
  }

  captureAuthorisedPayment(paymentPspReference: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/payments/{paymentPspReference}/captures", {
      ...options,
      pathParams: { paymentPspReference },
      body,
    });
  }

  refundCapturedPayment(paymentPspReference: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/payments/{paymentPspReference}/refunds", {
      ...options,
      pathParams: { paymentPspReference },
      body,
    });
  }

  refundOrCancelPayment(paymentPspReference: string, body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "/payments/{paymentPspReference}/reversals", {
      ...options,
      pathParams: { paymentPspReference },
      body,
    });
  }
}

export const SDK_ENDPOINTS: readonly Endpoint[] = [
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
];
