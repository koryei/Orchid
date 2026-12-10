/**
 * Zero-dependency TypeScript SDK for the VTEX GiftCard API
 * (`apisguru-apis-vtex.local-giftcard-api-1.0-openapi`).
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
  { method: "POST", path: "/giftcards", operationId: "CreateGiftCard" },
  { method: "POST", path: "/giftcards/_search", operationId: "GetGiftCardusingJSON" },
  { method: "GET", path: "/giftcards/{giftCardID}", operationId: "GetGiftCardbyID" },
  { method: "GET", path: "/giftcards/{giftCardID}/transactions", operationId: "GetGiftCardTransactions" },
  { method: "POST", path: "/giftcards/{giftCardID}/transactions", operationId: "CreateGiftCardTransaction" },
  {
    method: "GET",
    path: "/giftcards/{giftCardID}/transactions/{transactionID}",
    operationId: "GetGiftCardTransactionbyID",
  },
  {
    method: "GET",
    path: "/giftcards/{giftCardID}/transactions/{transactionID}/authorization",
    operationId: "GetTransactionAuthorizations",
  },
  {
    method: "GET",
    path: "/giftcards/{giftCardID}/transactions/{transactionID}/cancellations",
    operationId: "GetTransactionCancellations",
  },
  {
    method: "POST",
    path: "/giftcards/{giftCardID}/transactions/{transactionID}/cancellations",
    operationId: "CancelGiftCardTransaction",
  },
  {
    method: "GET",
    path: "/giftcards/{giftCardID}/transactions/{transactionID}/settlements",
    operationId: "GetTransactionSettlements",
  },
  {
    method: "POST",
    path: "/giftcards/{giftCardID}/transactions/{transactionID}/settlements",
    operationId: "SettleGiftCardTransaction",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object payload accepted or returned by the API. */
export type JsonObject = { readonly [key: string]: unknown };

/** Link to a related resource. */
export interface SelfLink {
  readonly href: string;
}

/** Gift card aggregate returned by `GET /giftcards/{giftCardID}` and `POST /giftcards`. */
export interface GiftCard {
  readonly id: string;
  readonly redemptionToken: string;
  readonly redemptionCode: string;
  readonly balance: number;
  readonly relationName: string;
  readonly emissionDate: string;
  readonly expiringDate: string;
  readonly caption: string;
  readonly transactions: SelfLink;
}

/** Gift card summary returned by `POST /giftcards/_search`. */
export interface GiftCardSummary {
  readonly id: string;
  readonly _self: SelfLink;
}

/** Pagination envelope of `POST /giftcards/_search`. */
export interface Paging {
  readonly page: number;
  readonly pages: number;
  readonly perPage: number;
  readonly total: number;
}

/** Search result envelope returned by `POST /giftcards/_search`. */
export interface GiftCardSearchResult {
  readonly items: readonly GiftCardSummary[];
  readonly paging: Paging;
}

/** Transaction reference returned by the transaction endpoints. */
export interface GiftCardTransaction {
  readonly id: string;
  readonly _self: SelfLink;
}

/** Transaction detail returned by `GET /giftcards/{giftCardID}/transactions/{transactionID}`. */
export interface GiftCardTransactionDetail {
  readonly value: number;
  readonly description: string;
  readonly date: string;
  readonly redemptionMode: string;
}

/** Authorization or settlement entry. */
export interface GiftCardAuthorization {
  readonly oid: string;
  readonly value: number;
  readonly date: string;
}

/** Cancellation entry. */
export interface GiftCardCancellation {
  readonly id: string;
  readonly value: number;
  readonly date: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** App key sent as `X-VTEX-API-AppKey` on every request. */
  appKey?: string;
  /** App token sent as `X-VTEX-API-AppToken` on every request. */
  appToken?: string;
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

/** Per-call header overrides for the endpoints that document them. */
export interface HeaderOptions {
  accept?: string;
  contentType?: string;
  /** `REST-Range` pagination header of `POST /giftcards/_search`. */
  restRange?: string;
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

const DEFAULT_BASE_URL = "https://vtex.local";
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

/** Percent-encode a single path parameter, rejecting traversal sequences. */
export function encodePathParam(value: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\]/.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the VTEX GiftCard API.
 *
 * @example
 * const client = new OrchidClient({ appKey: "key", appToken: "token" });
 * const card = await client.getGiftCardById("954");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly appKey: string | undefined;
  private readonly appToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appKey = options.appKey;
    this.appToken = options.appToken;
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

  /** `POST /giftcards` — create a gift card for a specific user. */
  async createGiftCard(
    body: JsonObject,
    options: RequestOptions & HeaderOptions = {}
  ): Promise<GiftCard> {
    return this.request<GiftCard>("POST", "/giftcards", {}, body, options);
  }

  /** `POST /giftcards/_search` — return the gift cards matching cart data. */
  async searchGiftCards(
    body: JsonObject,
    options: RequestOptions & HeaderOptions = {}
  ): Promise<GiftCardSearchResult> {
    return this.request<GiftCardSearchResult>("POST", "/giftcards/_search", {}, body, options);
  }

  /** `GET /giftcards/{giftCardID}` — associated data of a gift card. */
  async getGiftCardById(
    giftCardID: string,
    options: RequestOptions & HeaderOptions = {}
  ): Promise<GiftCard> {
    return this.request<GiftCard>(
      "GET",
      `/giftcards/${encodePathParam(giftCardID)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /giftcards/{giftCardID}/transactions` — every transaction of a gift card. */
  async getGiftCardTransactions(
    giftCardID: string,
    options: RequestOptions & HeaderOptions = {}
  ): Promise<readonly GiftCardTransaction[]> {
    return this.request<readonly GiftCardTransaction[]>(
      "GET",
      `/giftcards/${encodePathParam(giftCardID)}/transactions`,
      {},
      undefined,
      options
    );
  }

  /** `POST /giftcards/{giftCardID}/transactions` — register and authorize a reservation. */
  async createGiftCardTransaction(
    giftCardID: string,
    body: JsonObject,
    options: RequestOptions & HeaderOptions = {}
  ): Promise<GiftCardTransaction> {
    return this.request<GiftCardTransaction>(
      "POST",
      `/giftcards/${encodePathParam(giftCardID)}/transactions`,
      {},
      body,
      options
    );
  }

  /** `GET /giftcards/{giftCardID}/transactions/{transactionID}` — one transaction. */
  async getGiftCardTransactionById(
    giftCardID: string,
    transactionID: string,
    options: RequestOptions & HeaderOptions = {}
  ): Promise<GiftCardTransactionDetail> {
    return this.request<GiftCardTransactionDetail>(
      "GET",
      `/giftcards/${encodePathParam(giftCardID)}/transactions/${encodePathParam(transactionID)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../authorization` — transaction authorizations. */
  async getTransactionAuthorizations(
    giftCardID: string,
    transactionID: string,
    options: RequestOptions & HeaderOptions = {}
  ): Promise<GiftCardAuthorization> {
    return this.request<GiftCardAuthorization>(
      "GET",
      this.transactionPath(giftCardID, transactionID, "authorization"),
      {},
      undefined,
      options
    );
  }

  /** `GET .../cancellations` — transaction cancellations. */
  async getTransactionCancellations(
    giftCardID: string,
    transactionID: string,
    options: RequestOptions & HeaderOptions = {}
  ): Promise<readonly GiftCardCancellation[]> {
    return this.request<readonly GiftCardCancellation[]>(
      "GET",
      this.transactionPath(giftCardID, transactionID, "cancellations"),
      {},
      undefined,
      options
    );
  }

  /** `POST .../cancellations` — cancel a reservation or create a refund. */
  async cancelGiftCardTransaction(
    giftCardID: string,
    transactionID: string,
    body: JsonObject,
    options: RequestOptions & HeaderOptions = {}
  ): Promise<GiftCardAuthorization> {
    return this.request<GiftCardAuthorization>(
      "POST",
      this.transactionPath(giftCardID, transactionID, "cancellations"),
      {},
      body,
      options
    );
  }

  /** `GET .../settlements` — transaction settlements. */
  async getTransactionSettlements(
    giftCardID: string,
    transactionID: string,
    options: RequestOptions & HeaderOptions = {}
  ): Promise<readonly GiftCardAuthorization[]> {
    return this.request<readonly GiftCardAuthorization[]>(
      "GET",
      this.transactionPath(giftCardID, transactionID, "settlements"),
      {},
      undefined,
      options
    );
  }

  /** `POST .../settlements` — settle a transaction. */
  async settleGiftCardTransaction(
    giftCardID: string,
    transactionID: string,
    body: JsonObject,
    options: RequestOptions & HeaderOptions = {}
  ): Promise<GiftCardAuthorization> {
    return this.request<GiftCardAuthorization>(
      "POST",
      this.transactionPath(giftCardID, transactionID, "settlements"),
      {},
      body,
      options
    );
  }

  private transactionPath(giftCardID: string, transactionID: string, leaf: string): string {
    const card = encodePathParam(giftCardID);
    const transaction = encodePathParam(transactionID);
    return `/giftcards/${card}/transactions/${transaction}/${leaf}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options: RequestOptions & HeaderOptions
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
        headers.set("Accept", sanitizeHeaderValue(options.accept ?? "application/json"));
        if (this.appKey !== undefined) {
          headers.set("X-VTEX-API-AppKey", sanitizeHeaderValue(this.appKey));
        }
        if (this.appToken !== undefined) {
          headers.set("X-VTEX-API-AppToken", sanitizeHeaderValue(this.appToken));
        }
        if (options.restRange !== undefined) {
          headers.set("REST-Range", sanitizeHeaderValue(options.restRange));
        }
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set(
            "Content-Type",
            sanitizeHeaderValue(options.contentType ?? "application/json")
          );
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
