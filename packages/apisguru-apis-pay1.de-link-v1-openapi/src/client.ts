/**
 * Zero-dependency TypeScript SDK for the PAYONE Link API
 * (`apisguru-apis-pay1.de-link-v1-openapi`).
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
  { method: "GET", path: "/v1/payment-links", operationId: "getPaymentLinks" },
  { method: "POST", path: "/v1/payment-links", operationId: "createPaymentLink" },
  { method: "GET", path: "/v1/payment-links/{linkId}", operationId: "getPaymentLink" },
  { method: "PUT", path: "/v1/payment-links/{linkId}", operationId: "updatePaymentLink" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Execution mode of a payment link. */
export type LinkMode = "live" | "test";

/** Lifecycle status of a payment link. */
export type LinkStatus = "ready" | "created" | "executed" | "expired" | "deactivated";

/** Transaction intent created when the link is executed. */
export type LinkIntent = "authorization" | "preauthorization";

/** Payment methods a link can offer. */
export type PaymentMethod =
  | "visa"
  | "mastercard"
  | "amex"
  | "paypal"
  | "sofort"
  | "paydirekt"
  | "postfinance-e"
  | "postfinance-card"
  | "bancontact"
  | "przelewy24"
  | "alipay"
  | "ideal"
  | "eps"
  | "giropay"
  | "sepa";

/** Item type inside a shopping cart. */
export type CartItemType = "goods" | "shipment" | "handling" | "voucher";

/** Billing or shipping address of the customer. */
export interface AddressData {
  readonly addressAddition?: string;
  readonly city?: string;
  readonly company?: string;
  readonly country?: string;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly state?: string;
  readonly street?: string;
  readonly zip?: string;
}

/** A single shopping-cart position. */
export interface CartItem {
  readonly deliveryDateEnd?: string;
  readonly deliveryDateStart?: string;
  readonly description?: string;
  readonly number: string;
  readonly price: number;
  readonly quantity: number;
  readonly type: CartItemType;
  readonly vatRate?: number;
}

/** Extra data rendered on the invoice. */
export interface InvoiceInformation {
  readonly invoiceId?: string;
  readonly invoiceText?: string;
}

/** Payload accepted by `POST /v1/payment-links` and `PUT /v1/payment-links/{linkId}`. */
export interface LinkCreateRequest {
  readonly accountId: string;
  readonly active?: boolean;
  readonly backgroundImage?: string;
  readonly billing?: AddressData;
  readonly currency: string;
  readonly description?: string;
  readonly email?: string;
  readonly errorUrl?: string;
  readonly expiration?: string;
  readonly intent?: LinkIntent;
  readonly invoiceInformation?: InvoiceInformation;
  readonly language?: "de_DE" | "en_US";
  readonly logo?: string;
  readonly merchantId: string;
  readonly mode: LinkMode;
  readonly notifyUrl?: string;
  readonly paymentMethods?: readonly PaymentMethod[];
  readonly portalId: string;
  readonly reference: string;
  readonly shipping?: AddressData;
  readonly shoppingCart: readonly CartItem[];
  readonly successUrl?: string;
  readonly userId?: string;
}

/** A payment link as returned by the API. */
export interface LinkResponse {
  readonly accountId?: string;
  readonly active?: boolean;
  readonly amount?: number;
  readonly backgroundImage?: string;
  readonly billing?: AddressData;
  readonly created?: number;
  readonly currency?: string;
  readonly description?: string;
  readonly email?: string;
  readonly errorUrl?: string;
  readonly expiration?: string;
  readonly hash?: string;
  readonly id?: string;
  readonly intent?: LinkIntent;
  readonly invoiceInformation?: InvoiceInformation;
  readonly language?: "de_DE" | "en_US";
  readonly link?: string;
  readonly logo?: string;
  readonly merchantId?: string;
  readonly mode?: LinkMode;
  readonly modified?: number;
  readonly notifyUrl?: string;
  readonly paymentMethod?: PaymentMethod;
  readonly paymentMethods?: readonly PaymentMethod[];
  readonly paymentProcess?: string;
  readonly portalId?: string;
  readonly redirectUrl?: string;
  readonly reference?: string;
  readonly shipping?: AddressData;
  readonly shoppingCart?: readonly CartItem[];
  readonly status?: LinkStatus;
  readonly successUrl?: string;
  readonly userId?: string;
}

/** Sort metadata of a paged response. */
export interface Sort {
  readonly empty?: boolean;
  readonly sorted?: boolean;
  readonly unsorted?: boolean;
}

/** Page metadata of a paged response. */
export interface Pageable {
  readonly offset?: number;
  readonly pageNumber?: number;
  readonly pageSize?: number;
  readonly paged?: boolean;
  readonly sort?: Sort;
  readonly unpaged?: boolean;
}

/** Paged envelope returned by `GET /v1/payment-links`. */
export interface PageLinkResponse {
  readonly content?: readonly LinkResponse[];
  readonly empty?: boolean;
  readonly first?: boolean;
  readonly last?: boolean;
  readonly number?: number;
  readonly numberOfElements?: number;
  readonly pageable?: Pageable;
  readonly size?: number;
  readonly sort?: Sort;
  readonly totalElements?: number;
  readonly totalPages?: number;
}

/** Parameters accepted by {@link OrchidClient.getPaymentLinks}. */
export interface ListPaymentLinksParams {
  readonly merchantId: string;
  readonly accountId: string;
  readonly portalId: string;
  readonly mode: LinkMode;
  readonly page?: number;
  readonly limit?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value sent as the `Authorization` header (PAYONE HMAC-SHA256 credentials). */
  authorization?: string;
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://onelink.pay1.de/api";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const LINK_ID_PATTERN = /^[0N1RWU4X6F8Z9ALBQC3EG5HJKM2PS7TVDY]{32}$/;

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

function assertLinkId(linkId: string): string {
  if (!LINK_ID_PATTERN.test(linkId)) {
    throw new Error(`Invalid linkId: expected 32 characters of the PAYONE alphabet`);
  }
  return linkId;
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
 * Typed client for the PAYONE Link API.
 *
 * @example
 * const client = new OrchidClient({ authorization: hmacCredentials });
 * const page = await client.getPaymentLinks({
 *   merchantId: "12345", accountId: "12345", portalId: "1234567", mode: "test",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authorization = options.authorization;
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

  /** `GET /v1/payment-links` — list all payment links of a portal. */
  async getPaymentLinks(
    params: ListPaymentLinksParams,
    options: RequestOptions = {}
  ): Promise<PageLinkResponse> {
    return this.request<PageLinkResponse>(
      "GET",
      "/v1/payment-links",
      {
        page: params.page,
        limit: params.limit,
        merchantId: params.merchantId,
        accountId: params.accountId,
        portalId: params.portalId,
        mode: params.mode,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/payment-links` — create a payment link. */
  async createPaymentLink(
    body: LinkCreateRequest,
    options: RequestOptions = {}
  ): Promise<LinkResponse> {
    return this.request<LinkResponse>("POST", "/v1/payment-links", undefined, body, options);
  }

  /** `GET /v1/payment-links/{linkId}` — get a payment link by id. */
  async getPaymentLink(linkId: string, options: RequestOptions = {}): Promise<LinkResponse> {
    return this.request<LinkResponse>(
      "GET",
      `/v1/payment-links/${encodeURIComponent(assertLinkId(linkId))}`,
      undefined,
      undefined,
      options
    );
  }

  /** `PUT /v1/payment-links/{linkId}` — update a payment link. */
  async updatePaymentLink(
    linkId: string,
    body: LinkCreateRequest,
    options: RequestOptions = {}
  ): Promise<LinkResponse> {
    return this.request<LinkResponse>(
      "PUT",
      `/v1/payment-links/${encodeURIComponent(assertLinkId(linkId))}`,
      undefined,
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    options: RequestOptions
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
        headers.set("Accept", "application/json");
        if (this.authorization !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.authorization));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
