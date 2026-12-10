/**
 * Zero-dependency TypeScript SDK for the SpectroCoin Merchant API
 * (`apisguru-apis-spectrocoin.com-1.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/api/createOrder", operationId: "createOrder" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted by the form-encoded request body. */
export type FormValue = string | number | boolean | null | undefined;

/** Payment window culture accepted by `POST /api/createOrder`. */
export type OrderCulture = "en" | "lt" | "ru" | "de";

/** Request payload for `POST /api/createOrder` (`Order_request_class_used_to_provide_order_specific_information`). */
export interface CreateOrderParams {
  /** API ID configured on your merchant account (required). */
  apiId: number;
  /** Merchant ID assigned to your account (required). */
  merchantId: number;
  /** Currency of the pay amount (required). */
  payCurrency: string;
  /** Currency of the receive amount (required). */
  receiveCurrency: string;
  /** Signature for the create-order request (required). */
  sign: string;
  /** Merchant callback url for order status updates. */
  callbackUrl?: string;
  /** Payment window culture. */
  culture?: OrderCulture;
  /** Order description shown at the payment window. */
  description?: string;
  /** Redirect url after an unsuccessful payment. */
  failureUrl?: string;
  /** Custom order id, unique per API. */
  orderId?: string;
  /** Amount paid by the merchant customer in `payCurrency`. */
  payAmount?: number;
  /** Specified payer email. */
  payerEmail?: string;
  /** Specified payer name. */
  payerName?: string;
  /** Specified payer surname. */
  payerSurname?: string;
  /** Amount funded to the merchant account in `receiveCurrency`. */
  receiveAmount?: number;
  /** Redirect url after a successful payment. */
  successUrl?: string;
}

/** Response payload of `POST /api/createOrder` (`Order_information_class`). */
export interface OrderInformation {
  readonly depositAddress: string;
  readonly orderId: string;
  readonly orderRequestId: number;
  readonly payAmount: number;
  readonly payCurrency: string;
  readonly receiveAmount: number;
  readonly receiveCurrency: string;
  readonly redirectUrl: string;
  readonly validUntil: number;
}

/** Constructor options for {@link OrchidClient}. */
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

const DEFAULT_BASE_URL = "https://spectrocoin.com/api/merchant/1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ORDER_FIELDS: readonly (readonly [keyof CreateOrderParams, string])[] = [
  ["apiId", "apiId"],
  ["merchantId", "merchantId"],
  ["payCurrency", "payCurrency"],
  ["receiveCurrency", "receiveCurrency"],
  ["sign", "sign"],
  ["callbackUrl", "callbackUrl"],
  ["culture", "culture"],
  ["description", "description"],
  ["failureUrl", "failureUrl"],
  ["orderId", "orderId"],
  ["payAmount", "payAmount"],
  ["payerEmail", "payerEmail"],
  ["payerName", "payerName"],
  ["payerSurname", "payerSurname"],
  ["receiveAmount", "receiveAmount"],
  ["successUrl", "successUrl"],
];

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

/** Serialise an order request into `application/x-www-form-urlencoded` pairs. */
export function encodeOrderForm(params: CreateOrderParams): URLSearchParams {
  const form = new URLSearchParams();
  for (const [key, field] of ORDER_FIELDS) {
    const value = params[key] as FormValue;
    if (value !== undefined && value !== null && value !== "") {
      form.set(field, String(value));
    }
  }
  return form;
}

/**
 * Typed client for the SpectroCoin Merchant API.
 *
 * @example
 * const client = new OrchidClient();
 * const order = await client.createOrder({
 *   apiId: 1, merchantId: 2, payCurrency: "EUR", receiveCurrency: "BTC", sign: "s",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, FormValue>): URL {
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

  /** `POST /api/createOrder` — create a merchant order and return payment details. */
  async createOrder(
    params: CreateOrderParams,
    options: RequestOptions = {}
  ): Promise<OrderInformation> {
    const body = encodeOrderForm(params).toString();
    return this.request<OrderInformation>("POST", "/api/createOrder", body, options);
  }

  private resolveFetch(): FetchLike {
    const impl = this.fetchFn ?? globalThis.fetch;
    if (typeof impl !== "function") {
      throw new Error("No fetch implementation available");
    }
    return impl;
  }

  private async request<T>(
    method: string,
    path: string,
    body: string,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const fetchFn = this.resolveFetch();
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
        headers.set("Content-Type", "application/x-www-form-urlencoded");

        const response = await fetchFn(url, { method, headers, body, signal: controller.signal });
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
