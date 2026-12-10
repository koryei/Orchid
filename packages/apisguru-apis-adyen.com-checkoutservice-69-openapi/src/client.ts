/**
 * Zero-dependency TypeScript SDK for the Adyen Checkout API (v69).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export const DEFAULT_BASE_URL = "https://checkout-test.adyen.com/v69";

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];

export interface JsonObject {
  [key: string]: JsonValue;
}

export interface ClientConfig {
  baseUrl?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
}

export interface CallOptions {
  idempotencyKey?: string;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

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
  { method: "POST", path: "/sessions", operationId: "post-sessions" },
  { method: "GET", path: "/sessions/{sessionId}", operationId: "get-sessions-sessionId" },
] as const;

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

const RETRYABLE = new Set([408, 429, 500, 502, 503, 504]);

function encodePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /[\r\n]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function resolvePath(pathTemplate: string, pathParams?: Record<string, string | number>): string {
  return pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = resolvePath(pathTemplate, pathParams);
  const url = new URL(base.toString());
  url.pathname = `${base.pathname.replace(/\/+$/, "")}${resolved}`;
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

interface RawResponse {
  status: number;
  ok: boolean;
  headers: Headers;
  text: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface SendOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: JsonValue;
  idempotencyKey?: string;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

async function send(cfg: ClientConfig, method: string, pathTemplate: string, opts: SendOptions = {}): Promise<RawResponse> {
  const fetchFn = cfg.fetch ?? globalThis.fetch;
  const url = buildUrl(cfg.baseUrl ?? DEFAULT_BASE_URL, pathTemplate, opts.pathParams, opts.query);
  const maxRetries = cfg.maxRetries ?? 2;
  const baseDelayMs = cfg.baseDelayMs ?? 50;
  const timeoutMs = cfg.timeoutMs ?? 30_000;

  const headers = new Headers({ Accept: "application/json" });
  if (cfg.apiKey) {
    headers.set("X-API-Key", cfg.apiKey);
  }
  for (const [key, value] of Object.entries(cfg.headers ?? {})) {
    headers.set(key, value);
  }
  for (const [key, value] of Object.entries(opts.headers ?? {})) {
    headers.set(key, value);
  }
  if (opts.idempotencyKey) {
    headers.set("Idempotency-Key", opts.idempotencyKey);
  }
  const bodyText = opts.body === undefined ? undefined : JSON.stringify(opts.body);
  if (bodyText !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const forwardAbort = (): void => controller.abort();
    if (opts.signal) {
      if (opts.signal.aborted) {
        controller.abort();
      } else {
        opts.signal.addEventListener("abort", forwardAbort, { once: true });
      }
    }
    try {
      const response = await fetchFn(url, { method, headers, body: bodyText, signal: controller.signal });
      const text = await response.text();
      if (response.ok || !RETRYABLE.has(response.status) || attempt === maxRetries) {
        return { status: response.status, ok: response.ok, headers: response.headers, text };
      }
      const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
      const delay = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
      await sleep(delay);
    } catch (error) {
      lastError = error;
      if (attempt === maxRetries) {
        throw error;
      }
      await sleep(baseDelayMs * (attempt + 1));
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", forwardAbort);
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Request failed");
}

function parseBody(text: string, status: number): JsonValue | undefined {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

async function request(
  cfg: ClientConfig,
  method: string,
  path: string,
  opts: SendOptions = {}
): Promise<JsonObject> {
  const raw = await send(cfg, method, path, opts);
  const parsed = parseBody(raw.text, raw.status);
  if (!raw.ok) {
    throw new ApiError(`HTTP ${raw.status}`, raw.status, parsed);
  }
  if (parsed === undefined) {
    return {};
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new ApiError("Expected a JSON object response", raw.status, parsed);
  }
  return parsed;
}

export class CheckoutClient {
  private readonly config: ClientConfig;

  constructor(config: ClientConfig = {}) {
    this.config = config;
  }

  getApplePaySession(body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "POST", "/applePay/sessions", { ...opts, body });
  }

  cancelAuthorisedPayment(body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "POST", "/cancels", { ...opts, body });
  }

  cardDetails(body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "POST", "/cardDetails", { ...opts, body });
  }

  donations(body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "POST", "/donations", { ...opts, body });
  }

  orders(body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "POST", "/orders", { ...opts, body });
  }

  cancelOrder(body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "POST", "/orders/cancel", { ...opts, body });
  }

  originKeys(body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "POST", "/originKeys", { ...opts, body });
  }

  paymentLinks(body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "POST", "/paymentLinks", { ...opts, body });
  }

  getPaymentLink(linkId: string, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "GET", "/paymentLinks/{linkId}", {
      ...opts,
      pathParams: { linkId },
    });
  }

  updatePaymentLink(linkId: string, body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "PATCH", "/paymentLinks/{linkId}", {
      ...opts,
      pathParams: { linkId },
      body,
    });
  }

  paymentMethods(body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "POST", "/paymentMethods", { ...opts, body });
  }

  getBalanceOfGiftCard(body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "POST", "/paymentMethods/balance", { ...opts, body });
  }

  paymentSession(body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "POST", "/paymentSession", { ...opts, body });
  }

  payments(body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "POST", "/payments", { ...opts, body });
  }

  paymentsDetails(body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "POST", "/payments/details", { ...opts, body });
  }

  verifyPaymentResult(body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "POST", "/payments/result", { ...opts, body });
  }

  updateAuthorisedAmount(paymentPspReference: string, body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "POST", "/payments/{paymentPspReference}/amountUpdates", {
      ...opts,
      pathParams: { paymentPspReference },
      body,
    });
  }

  cancelAuthorisedPaymentByPspReference(
    paymentPspReference: string,
    body: JsonObject,
    opts: CallOptions = {}
  ): Promise<JsonObject> {
    return request(this.config, "POST", "/payments/{paymentPspReference}/cancels", {
      ...opts,
      pathParams: { paymentPspReference },
      body,
    });
  }

  captureAuthorisedPayment(paymentPspReference: string, body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "POST", "/payments/{paymentPspReference}/captures", {
      ...opts,
      pathParams: { paymentPspReference },
      body,
    });
  }

  refundCapturedPayment(paymentPspReference: string, body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "POST", "/payments/{paymentPspReference}/refunds", {
      ...opts,
      pathParams: { paymentPspReference },
      body,
    });
  }

  refundOrCancelPayment(paymentPspReference: string, body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "POST", "/payments/{paymentPspReference}/reversals", {
      ...opts,
      pathParams: { paymentPspReference },
      body,
    });
  }

  sessions(body: JsonObject, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "POST", "/sessions", { ...opts, body });
  }

  getResultOfPaymentSession(sessionId: string, sessionResult: string, opts: CallOptions = {}): Promise<JsonObject> {
    return request(this.config, "GET", "/sessions/{sessionId}", {
      ...opts,
      pathParams: { sessionId },
      query: { ...opts.query, sessionResult },
    });
  }
}

export function createClient(config: ClientConfig = {}): CheckoutClient {
  return new CheckoutClient(config);
}
