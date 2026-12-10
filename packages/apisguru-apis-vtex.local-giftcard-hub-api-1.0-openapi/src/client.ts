/**
 * Zero-dependency TypeScript SDK for the VTEX GiftCard Hub API
 * (`apisguru-apis-vtex.local-giftcard-hub-api-1.0-openapi`).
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
  { method: "GET", path: "/giftcardproviders", operationId: "ListAllGiftCardProviders" },
  {
    method: "DELETE",
    path: "/giftcardproviders/{giftCardProviderID}",
    operationId: "DeleteGiftCardProviderbyID",
  },
  {
    method: "PUT",
    path: "/giftcardproviders/{giftCardProviderID}",
    operationId: "Create/UpdateGiftCardProviderbyID",
  },
  {
    method: "POST",
    path: "/giftcardproviders/{giftCardProviderID}/giftcards",
    operationId: "CreateGiftCardinGiftCardProvider",
  },
  {
    method: "POST",
    path: "/giftcardproviders/{giftCardProviderID}/giftcards/_search",
    operationId: "GetGiftCardfromGiftCardProvider",
  },
  {
    method: "GET",
    path: "/giftcardproviders/{giftCardProviderID}/giftcards/{giftCardID}",
    operationId: "GetGiftCardfromGiftCardProviderbyID",
  },
  {
    method: "GET",
    path: "/giftcardproviders/{giftCardProviderID}/giftcards/{giftCardID}/transactions",
    operationId: "ListAllGiftCardTransactions",
  },
  {
    method: "POST",
    path: "/giftcardproviders/{giftCardProviderID}/giftcards/{giftCardID}/transactions",
    operationId: "CreateGiftCardTransaction",
  },
  {
    method: "GET",
    path: "/giftcardproviders/{giftCardProviderID}/giftcards/{giftCardID}/transactions/{tId}/cancellations",
    operationId: "ListAllGiftCardCancellationTransactions",
  },
  {
    method: "POST",
    path: "/giftcardproviders/{giftCardProviderID}/giftcards/{giftCardID}/transactions/{tId}/cancellations",
    operationId: "CreateGiftCardCancellationTransaction",
  },
  {
    method: "GET",
    path: "/giftcardproviders/{giftCardProviderID}/giftcards/{giftCardID}/transactions/{tId}/settlements",
    operationId: "ListAllGiftCardSettlementTransactions",
  },
  {
    method: "POST",
    path: "/giftcardproviders/{giftCardProviderID}/giftcards/{giftCardID}/transactions/{tId}/settlements",
    operationId: "CreateGiftCardSettlementTransaction",
  },
  {
    method: "GET",
    path: "/giftcardproviders/{giftCardProviderID}/giftcards/{giftCardID}/transactions/{transactionID}",
    operationId: "GetGiftCardTransactionbyID",
  },
  {
    method: "GET",
    path: "/giftcardproviders/{giftCardProviderID}/giftcards/{giftCardID}/transactions/{transactionID}/authorization",
    operationId: "GetGiftCardAuthorizationTransaction",
  },
  {
    method: "GET",
    path: "/giftcardproviders/{giftCardProviderId}",
    operationId: "GetGiftCardProviderbyID",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Order line of a gift card cart. */
export interface Item {
  readonly id: string;
  readonly name: string | null;
  readonly price: number;
  readonly productId: string;
  readonly quantity: number;
  readonly refId: string;
}

/** Cart payload sent to gift card providers. */
export interface Cart {
  readonly grandTotal: number;
  readonly items: readonly Item[];
  readonly itemsTotal: number;
  readonly discounts?: number;
  readonly shipping?: number;
  readonly taxes?: number;
  readonly redemptionCode?: string | null;
  readonly relationName?: string | null;
}

/** Shopper identification sent to gift card providers. */
export interface GiftCardClient {
  readonly id: string;
  readonly email: string;
  readonly document: string;
}

/** Order line of a settlement cart. */
export interface SettlementItem {
  readonly id: string;
  readonly name: string;
  readonly price: number;
  readonly productId: string;
  readonly quantity: number;
  readonly refId: string | null;
  readonly discount: number;
  readonly priceTags: readonly string[];
  readonly shippingDiscount: number;
  readonly value: number;
}

/** Settlement cart. */
export interface SettlementCart {
  readonly items: readonly SettlementItem[];
  readonly grandTotal: number;
  readonly discounts: number;
  readonly shipping: number;
  readonly taxes: number;
  readonly itemsTotal: number;
}

/** Customer profile attached to an order. */
export interface ClientProfile {
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly document: string;
  readonly documentType: string;
  readonly phone: string;
  readonly birthDate: string;
  readonly isCorporate: boolean;
}

/** Shipping address attached to an order. */
export interface Shipping {
  readonly receiverName: string;
  readonly postalCode: string;
  readonly city: string;
  readonly state: string;
  readonly country: string;
  readonly street: string;
  readonly number: string;
  readonly neighborhood: string;
  readonly complement: string;
  readonly reference: string;
}

/** Order metadata attached to a gift card transaction. */
export interface OrderInfo {
  readonly orderId: string;
  readonly sequence: number;
  readonly cart: SettlementCart;
  readonly clientProfile: ClientProfile;
  readonly shipping: Shipping;
}

/** Body of `PUT /giftcardproviders/{giftCardProviderID}`. */
export interface GiftCardProviderPayload {
  readonly serviceUrl: string;
  readonly oauthProvider: string;
  readonly preAuthEnabled: boolean;
  readonly cancelEnabled: boolean;
  readonly appKey?: string;
  readonly appToken?: string;
}

/** Body of `POST /giftcardproviders/{giftCardProviderID}/giftcards`. */
export interface GiftCardCreationPayload {
  readonly relationName: string;
  readonly emissionDate: string;
  readonly expiringDate: string;
  readonly caption: string;
  readonly restrictedToOwner: boolean;
  readonly multipleRedemptions: boolean;
  readonly multipleCredits: boolean;
  readonly profileId: string;
}

/** Body of `POST /giftcardproviders/{giftCardProviderID}/giftcards/_search`. */
export interface GiftCardSearchPayload {
  readonly cart: Cart;
  readonly client: GiftCardClient;
}

/** Body of `POST .../giftcards/{giftCardID}/transactions`. */
export interface GiftCardTransactionPayload {
  readonly operation: string;
  readonly value: number;
  readonly description: string;
  readonly redemptionToken: string | null;
  readonly redemptionCode: string | null;
  readonly requestId: string;
  readonly orderInfo: OrderInfo;
}

/** Body of `POST .../transactions/{tId}/cancellations`. */
export interface GiftCardCancellationPayload {
  readonly value: number;
  readonly requestId: string;
}

/** Body of `POST .../transactions/{tId}/settlements`. */
export interface GiftCardSettlementPayload {
  readonly client: GiftCardClient;
  readonly cart: Cart;
}

/** Constructor options for {@link GiftCardHubClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** VTEX application key sent as `X-VTEX-API-AppKey`. */
  appKey?: string;
  /** VTEX application token sent as `X-VTEX-API-AppToken`. */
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
  /** Value of the `REST-Range` pagination header, e.g. `resources=0-49`. */
  restRange?: string;
  /** Overrides the `Accept` header for this call. */
  accept?: string;
  /** Overrides the `Content-Type` header for this call. */
  contentType?: string;
}

/** Error thrown for non-2xx responses. */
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
const PROVIDERS = "/giftcardproviders";
const GIFT_CARDS = "/giftcards";
const TRANSACTIONS = "/transactions";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the VTEX GiftCard Hub API.
 *
 * @example
 * const client = new GiftCardHubClient({ appKey, appToken });
 * const providers = await client.listAllGiftCardProviders();
 */
export class GiftCardHubClient {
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

  /** `GET /giftcardproviders` — list every gift card provider of the store. */
  async listAllGiftCardProviders<T = unknown>(options: RequestOptions = {}): Promise<T> {
    return this.send<T>("GET", PROVIDERS, { ...options, restRange: options.restRange ?? "resources=0-49" });
  }

  /** `DELETE /giftcardproviders/{giftCardProviderID}` — remove a provider. */
  async deleteGiftCardProviderById<T = unknown>(
    giftCardProviderID: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.send<T>("DELETE", `${PROVIDERS}/${encodeSegment(giftCardProviderID)}`, options);
  }

  /** `PUT /giftcardproviders/{giftCardProviderID}` — create or update a provider. */
  async createOrUpdateGiftCardProviderById<T = unknown>(
    giftCardProviderID: string,
    body: GiftCardProviderPayload,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.send<T>("PUT", `${PROVIDERS}/${encodeSegment(giftCardProviderID)}`, {
      ...options,
      body,
      contentType: options.contentType ?? "application/vnd.vtex.giftcardproviders.v1+json",
    });
  }

  /** `POST /giftcardproviders/{giftCardProviderID}/giftcards` — create a gift card. */
  async createGiftCardInGiftCardProvider<T = unknown>(
    giftCardProviderID: string,
    body: GiftCardCreationPayload,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.send<T>("POST", `${PROVIDERS}/${encodeSegment(giftCardProviderID)}${GIFT_CARDS}`, {
      ...options,
      body,
      contentType: options.contentType ?? "application/vnd.vtex.giftcardproviders.v1+json",
    });
  }

  /** `POST .../giftcards/_search` — search gift cards of a provider. */
  async getGiftCardFromGiftCardProvider<T = unknown>(
    giftCardProviderID: string,
    body: GiftCardSearchPayload,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.send<T>("POST", `${PROVIDERS}/${encodeSegment(giftCardProviderID)}${GIFT_CARDS}/_search`, {
      ...options,
      body,
      restRange: options.restRange ?? "resources=0-49",
      contentType: options.contentType ?? "application/vnd.vtex.giftcardproviders.v1+json",
    });
  }

  /** `GET .../giftcards/{giftCardID}` — fetch one gift card. */
  async getGiftCardFromGiftCardProviderById<T = unknown>(
    giftCardProviderID: string,
    giftCardID: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.send<T>(
      "GET",
      `${PROVIDERS}/${encodeSegment(giftCardProviderID)}${GIFT_CARDS}/${encodeSegment(giftCardID)}`,
      options
    );
  }

  /** `GET .../giftcards/{giftCardID}/transactions` — list transactions. */
  async listAllGiftCardTransactions<T = unknown>(
    giftCardProviderID: string,
    giftCardID: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.send<T>(
      "GET",
      `${PROVIDERS}/${encodeSegment(giftCardProviderID)}${GIFT_CARDS}/${encodeSegment(giftCardID)}${TRANSACTIONS}`,
      options
    );
  }

  /** `POST .../giftcards/{giftCardID}/transactions` — create a transaction. */
  async createGiftCardTransaction<T = unknown>(
    giftCardProviderID: string,
    giftCardID: string,
    body: GiftCardTransactionPayload,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.send<T>(
      "POST",
      `${PROVIDERS}/${encodeSegment(giftCardProviderID)}${GIFT_CARDS}/${encodeSegment(giftCardID)}${TRANSACTIONS}`,
      {
        ...options,
        body,
        contentType: options.contentType ?? "application/vnd.vtex.giftcardproviders.v1+json",
      }
    );
  }

  /** `GET .../transactions/{tId}/cancellations` — list cancellation transactions. */
  async listAllGiftCardCancellationTransactions<T = unknown>(
    giftCardProviderID: string,
    giftCardID: string,
    tId: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.send<T>(
      "GET",
      `${PROVIDERS}/${encodeSegment(giftCardProviderID)}${GIFT_CARDS}/${encodeSegment(giftCardID)}${TRANSACTIONS}/${encodeSegment(tId)}/cancellations`,
      options
    );
  }

  /** `POST .../transactions/{tId}/cancellations` — create a cancellation. */
  async createGiftCardCancellationTransaction<T = unknown>(
    giftCardProviderID: string,
    giftCardID: string,
    tId: string,
    body: GiftCardCancellationPayload,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.send<T>(
      "POST",
      `${PROVIDERS}/${encodeSegment(giftCardProviderID)}${GIFT_CARDS}/${encodeSegment(giftCardID)}${TRANSACTIONS}/${encodeSegment(tId)}/cancellations`,
      {
        ...options,
        body,
        contentType: options.contentType ?? "application/vnd.vtex.giftcardproviders.v1+json",
      }
    );
  }

  /** `GET .../transactions/{tId}/settlements` — list settlement transactions. */
  async listAllGiftCardSettlementTransactions<T = unknown>(
    giftCardProviderID: string,
    giftCardID: string,
    tId: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.send<T>(
      "GET",
      `${PROVIDERS}/${encodeSegment(giftCardProviderID)}${GIFT_CARDS}/${encodeSegment(giftCardID)}${TRANSACTIONS}/${encodeSegment(tId)}/settlements`,
      options
    );
  }

  /** `POST .../transactions/{tId}/settlements` — create a settlement. */
  async createGiftCardSettlementTransaction<T = unknown>(
    giftCardProviderID: string,
    giftCardID: string,
    tId: string,
    body: GiftCardSettlementPayload,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.send<T>(
      "POST",
      `${PROVIDERS}/${encodeSegment(giftCardProviderID)}${GIFT_CARDS}/${encodeSegment(giftCardID)}${TRANSACTIONS}/${encodeSegment(tId)}/settlements`,
      { ...options, body, contentType: options.contentType ?? "application/json;charset=utf-8" }
    );
  }

  /** `GET .../transactions/{transactionID}` — fetch one transaction. */
  async getGiftCardTransactionById<T = unknown>(
    giftCardProviderID: string,
    giftCardID: string,
    transactionID: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.send<T>(
      "GET",
      `${PROVIDERS}/${encodeSegment(giftCardProviderID)}${GIFT_CARDS}/${encodeSegment(giftCardID)}${TRANSACTIONS}/${encodeSegment(transactionID)}`,
      options
    );
  }

  /** `GET .../transactions/{transactionID}/authorization` — authorization info. */
  async getGiftCardAuthorizationTransaction<T = unknown>(
    giftCardProviderID: string,
    giftCardID: string,
    transactionID: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.send<T>(
      "GET",
      `${PROVIDERS}/${encodeSegment(giftCardProviderID)}${GIFT_CARDS}/${encodeSegment(giftCardID)}${TRANSACTIONS}/${encodeSegment(transactionID)}/authorization`,
      options
    );
  }

  /** `GET /giftcardproviders/{giftCardProviderId}` — fetch one provider. */
  async getGiftCardProviderById<T = unknown>(
    giftCardProviderId: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.send<T>("GET", `${PROVIDERS}/${encodeSegment(giftCardProviderId)}`, options);
  }

  private async send<T>(
    method: string,
    path: string,
    options: RequestOptions & { body?: unknown }
  ): Promise<T> {
    const url = this.buildUrl(path);
    let attempt = 0;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", options.accept ?? "application/json");
        if (options.body !== undefined) {
          headers.set("Content-Type", options.contentType ?? "application/json");
        }
        if (options.restRange) {
          headers.set("REST-Range", sanitizeHeaderValue(options.restRange));
        }
        if (this.appKey) {
          headers.set("X-VTEX-API-AppKey", sanitizeHeaderValue(this.appKey));
        }
        if (this.appToken) {
          headers.set("X-VTEX-API-AppToken", sanitizeHeaderValue(this.appToken));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: options.body === undefined ? undefined : JSON.stringify(options.body),
        });
        const payload = parseBody(await response.text());

        if (response.ok) {
          return payload as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, payload);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.baseDelayMs * attempt);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * attempt;
  }
}

/** Convenience factory mirroring `new GiftCardHubClient(options)`. */
export function createClient(options: ClientOptions = {}): GiftCardHubClient {
  return new GiftCardHubClient(options);
}
