/**
 * Zero-dependency TypeScript SDK for the Adyen Checkout API (v53).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export const DEFAULT_BASE_URL = "https://checkout-test.adyen.com/v53";

export interface ClientConfig {
  baseUrl?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  idempotencyKey?: string;
}

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type JsonObject = { [key: string]: JsonValue };

export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = [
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

const RETRYABLE = new Set([429, 502, 503, 504]);

function encodePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number>,
  query?: Record<string, string | number | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${resolved}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function request<T>(cfg: ClientConfig, method: string, path: string, opts: RequestOptions = {}): Promise<T> {
  const fetchFn = cfg.fetch ?? globalThis.fetch;
  const url = buildUrl(cfg.baseUrl ?? DEFAULT_BASE_URL, path, opts.pathParams, opts.query);
  const maxRetries = cfg.maxRetries ?? 2;
  const baseDelayMs = cfg.baseDelayMs ?? 50;
  const timeoutMs = cfg.timeoutMs ?? 15_000;

  const headers = new Headers();
  for (const [key, value] of Object.entries(cfg.headers ?? {})) {
    headers.set(key, value);
  }
  if (cfg.apiKey) {
    headers.set("X-API-Key", cfg.apiKey);
  }
  for (const [key, value] of Object.entries(opts.headers ?? {})) {
    headers.set(key, value);
  }
  if (opts.idempotencyKey) {
    headers.set("Idempotency-Key", opts.idempotencyKey);
  }
  let bodyText: string | undefined;
  if (opts.body !== undefined) {
    headers.set("Content-Type", "application/json");
    bodyText = JSON.stringify(opts.body);
  }

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchFn(url, { method, headers, body: bodyText, signal: controller.signal });
      const text = await response.text();
      if (response.ok) {
        return (text.length > 0 ? JSON.parse(text) : undefined) as T;
      }
      if (!RETRYABLE.has(response.status) || attempt === maxRetries) {
        let parsed: unknown = text;
        try {
          parsed = text.length > 0 ? JSON.parse(text) : undefined;
        } catch {
          parsed = text;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      }
      const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
      await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1));
    } catch (error) {
      lastError = error;
      if (error instanceof ApiError && !RETRYABLE.has(error.status)) {
        throw error;
      }
      if (attempt === maxRetries) {
        throw error;
      }
      await sleep(baseDelayMs * (attempt + 1));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Request failed");
}

export interface PaymentLinkQuery {
  pageSize?: number;
  pageNumber?: number;
}

export class CheckoutClient {
  private readonly config: ClientConfig;

  constructor(config: ClientConfig = {}) {
    this.config = config;
  }

  applePaySessions(body: unknown, idempotencyKey?: string): Promise<JsonObject> {
    return request<JsonObject>(this.config, "POST", "/applePay/sessions", { body, idempotencyKey });
  }

  cancels(body: unknown, idempotencyKey?: string): Promise<JsonObject> {
    return request<JsonObject>(this.config, "POST", "/cancels", { body, idempotencyKey });
  }

  cardDetails(body: unknown, idempotencyKey?: string): Promise<JsonObject> {
    return request<JsonObject>(this.config, "POST", "/cardDetails", { body, idempotencyKey });
  }

  donations(body: unknown, idempotencyKey?: string): Promise<JsonObject> {
    return request<JsonObject>(this.config, "POST", "/donations", { body, idempotencyKey });
  }

  orders(body: unknown, idempotencyKey?: string): Promise<JsonObject> {
    return request<JsonObject>(this.config, "POST", "/orders", { body, idempotencyKey });
  }

  ordersCancel(body: unknown, idempotencyKey?: string): Promise<JsonObject> {
    return request<JsonObject>(this.config, "POST", "/orders/cancel", { body, idempotencyKey });
  }

  originKeys(body: unknown, idempotencyKey?: string): Promise<JsonObject> {
    return request<JsonObject>(this.config, "POST", "/originKeys", { body, idempotencyKey });
  }

  paymentLinksCreate(body: unknown, idempotencyKey?: string): Promise<JsonObject> {
    return request<JsonObject>(this.config, "POST", "/paymentLinks", { body, idempotencyKey });
  }

  paymentLinksGet(linkId: string, query?: PaymentLinkQuery): Promise<JsonObject> {
    return request<JsonObject>(this.config, "GET", "/paymentLinks/{linkId}", {
      pathParams: { linkId },
      query: { pageSize: query?.pageSize, pageNumber: query?.pageNumber },
    });
  }

  paymentLinksUpdate(linkId: string, body: unknown): Promise<JsonObject> {
    return request<JsonObject>(this.config, "PATCH", "/paymentLinks/{linkId}", {
      pathParams: { linkId },
      body,
    });
  }

  paymentMethods(body: unknown, idempotencyKey?: string): Promise<JsonObject> {
    return request<JsonObject>(this.config, "POST", "/paymentMethods", { body, idempotencyKey });
  }

  paymentMethodsBalance(body: unknown, idempotencyKey?: string): Promise<JsonObject> {
    return request<JsonObject>(this.config, "POST", "/paymentMethods/balance", { body, idempotencyKey });
  }

  paymentSession(body: unknown, idempotencyKey?: string): Promise<JsonObject> {
    return request<JsonObject>(this.config, "POST", "/paymentSession", { body, idempotencyKey });
  }

  payments(body: unknown, idempotencyKey?: string): Promise<JsonObject> {
    return request<JsonObject>(this.config, "POST", "/payments", { body, idempotencyKey });
  }

  paymentsDetails(body: unknown, idempotencyKey?: string): Promise<JsonObject> {
    return request<JsonObject>(this.config, "POST", "/payments/details", { body, idempotencyKey });
  }

  paymentsResult(body: unknown, idempotencyKey?: string): Promise<JsonObject> {
    return request<JsonObject>(this.config, "POST", "/payments/result", { body, idempotencyKey });
  }

  paymentsAmountUpdates(paymentPspReference: string, body: unknown, idempotencyKey?: string): Promise<JsonObject> {
    return request<JsonObject>(this.config, "POST", "/payments/{paymentPspReference}/amountUpdates", {
      pathParams: { paymentPspReference },
      body,
      idempotencyKey,
    });
  }

  paymentsCancels(paymentPspReference: string, body: unknown, idempotencyKey?: string): Promise<JsonObject> {
    return request<JsonObject>(this.config, "POST", "/payments/{paymentPspReference}/cancels", {
      pathParams: { paymentPspReference },
      body,
      idempotencyKey,
    });
  }

  paymentsCaptures(paymentPspReference: string, body: unknown, idempotencyKey?: string): Promise<JsonObject> {
    return request<JsonObject>(this.config, "POST", "/payments/{paymentPspReference}/captures", {
      pathParams: { paymentPspReference },
      body,
      idempotencyKey,
    });
  }

  paymentsRefunds(paymentPspReference: string, body: unknown, idempotencyKey?: string): Promise<JsonObject> {
    return request<JsonObject>(this.config, "POST", "/payments/{paymentPspReference}/refunds", {
      pathParams: { paymentPspReference },
      body,
      idempotencyKey,
    });
  }

  paymentsReversals(paymentPspReference: string, body: unknown, idempotencyKey?: string): Promise<JsonObject> {
    return request<JsonObject>(this.config, "POST", "/payments/{paymentPspReference}/reversals", {
      pathParams: { paymentPspReference },
      body,
      idempotencyKey,
    });
  }
}

export function createClient(config: ClientConfig = {}): CheckoutClient {
  return new CheckoutClient(config);
}
