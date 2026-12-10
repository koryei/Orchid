/**
 * Zero-dependency TypeScript SDK for the Walmart Price Management API
 * (`apisguru-apis-walmart.com-price-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `FormData`, `Blob` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v3/cppreference", operationId: "optCapProgramInPrice" },
  { method: "POST", path: "/v3/feeds", operationId: "priceBulkUploads" },
  { method: "PUT", path: "/v3/price", operationId: "updatePrice" },
  { method: "GET", path: "/v3/repricer/strategies", operationId: "getStrategies" },
  { method: "POST", path: "/v3/repricer/strategy", operationId: "createStrategy" },
  { method: "DELETE", path: "/v3/repricer/strategy/{strategyCollectionId}", operationId: "deleteStrategy" },
  { method: "PUT", path: "/v3/repricer/strategy/{strategyCollectionId}", operationId: "updateStrategy" },
  { method: "POST", path: "/v3/repricerFeeds", operationId: "getRepricerFeed" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the production server of the OpenAPI document. */
  baseUrl?: string;
  /** Walmart OAuth access token sent as the `WM_SEC.ACCESS_TOKEN` header. */
  accessToken?: string;
  /** Consumer channel type sent as `WM_CONSUMER.CHANNEL.TYPE`. */
  channelType?: string;
  /** Correlation id sent as `WM_QOS.CORRELATION_ID` (generated when omitted). */
  correlationId?: string;
  /** Service name sent as `WM_SVC.NAME` (defaults to `Walmart Marketplace`). */
  svcName?: string;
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
  /** Caller cancellation signal forwarded to the request. */
  signal?: AbortSignal;
  /** Per-call access token overriding the client token. */
  accessToken?: string;
  /** Per-call correlation id overriding the client id. */
  correlationId?: string;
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

/** Price amount with its ISO currency code. */
export interface PriceAmount {
  amount?: number;
  currency?: "USD" | "CAD";
}

/** CAP program opt-in/opt-out request body. */
export interface CapProgramRequest {
  /** Enroll in (`true`) or out of (`false`) the Competitive Price Adjustment program. */
  subsidyEnrolled?: boolean;
  /** Whether offer level subsidy overrides the seller level subsidy. */
  subsidyPreference?: boolean;
}

/** CAP program response. */
export interface CapProgramResponse {
  martId?: string;
  statusInfo?: {
    subsidyEnrolled?: boolean;
    subsidyPreference?: boolean;
  };
}

/** One pricing entry of a price update. */
export interface PricingEntry {
  comparisonPrice?: PriceAmount;
  comparisonPriceType?: "BASE";
  currentPrice: PriceAmount;
  currentPriceType: "BASE" | "REDUCED" | "CLEARANCE";
  effectiveDate?: string;
  expirationDate?: string;
  priceDisplayCodes?: "CART" | "CHECKOUT";
  processMode?: "UPSERT" | "DELETE";
  promoId?: string;
}

/** Body accepted by `PUT /v3/price`. */
export interface PriceRequest {
  offerId?: string;
  pricing: PricingEntry[];
  replaceAll?: "true" | "false";
  sku: string;
}

/** Gateway error entry returned in error payloads. */
export interface GatewayError {
  category?: "APPLICATION" | "SYSTEM" | "REQUEST" | "DATA";
  code: string;
  component?: string;
  description?: string;
  field?: string;
  info?: string;
  serviceName?: string;
  severity?: "INFO" | "WARN" | "ERROR";
  type?: string;
}

/** Acknowledgement returned by the price update endpoint. */
export interface ItemPriceResponse {
  errors?: GatewayError[];
  mart?: string;
  message?: string;
  sku?: string;
  statusCode?: number;
}

/** Feed acknowledgement returned by the bulk upload endpoint. */
export interface FeedAcknowledgement {
  additionalAttributes?: Record<string, unknown> | null;
  errors?: Record<string, unknown> | null;
  feedId?: string;
}

/** Feed types accepted by `POST /v3/feeds`. */
export type FeedType = "price" | "CPT_SELLER_ELIGIBILITY";

/** Body accepted by `POST /v3/feeds`. */
export interface BulkPriceUploadParams {
  feedType: FeedType;
  /** Feed file contents (XML or JSON) or a pre-built Blob/File. */
  file: string | Blob;
  /** File name reported to the multipart form, default `price-feed.xml`. */
  fileName?: string;
  /** Media type of the uploaded file, default `application/xml`. */
  contentType?: string;
}

/** One repricer strategy rule. */
export interface RepricerStrategyRule {
  adjustmentType?: "UNIT" | "PERCENTAGE";
  adjustmentValue?: number;
  strategyType?: "Buy Box Price" | "External Price" | "Competitive Price";
}

/** Strategy collection request/response payload. */
export interface RepricerStrategy {
  enableRepricerForPromotion?: boolean;
  enabled?: boolean;
  repricerStrategy?: string;
  strategies?: RepricerStrategyRule[];
  strategyCollectionId?: string;
  assignedCount?: number;
}

/** Paged strategy collection listing. */
export interface RepricerStrategyList {
  strategyCollections?: RepricerStrategy[];
  totalElements?: number;
}

/** Deletion acknowledgement. */
export interface RepricerDeleteResponse {
  message?: string;
}

/** Strategy assignment item. */
export interface RepricerFeedItem {
  Strategy?: {
    maximumSellerAllowedPrice?: number;
    minimumSellerAllowedPrice?: number;
    repricerStrategy?: string;
    sku?: string;
  };
}

/** Body accepted by `POST /v3/repricerFeeds`. */
export interface RepricerFeedRequest {
  Item?: RepricerFeedItem[];
  ItemFeedHeader?: {
    locale?: string;
    mart?: string;
    processMode?: string;
    sellingChannel?: string;
    subset?: string;
    version?: string;
  };
}

/** Feed id returned by `POST /v3/repricerFeeds`. */
export interface RepricerFeedResponse {
  feedId?: string;
}

const DEFAULT_BASE_URL = "https://marketplace.walmartapis.com";
const DEFAULT_SVC_NAME = "Walmart Marketplace";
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
      return text;
    }
    return text;
  }
}

function randomId(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
    return cryptoObj.randomUUID();
  }
  return `orchid-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value.includes("/") || value.includes("\\") || value.includes("..")) {
      throw new Error(`Invalid path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Walmart Price Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.WM_TOKEN });
 * const strategies = await client.getStrategies();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly channelType: string | undefined;
  private readonly correlationId: string | undefined;
  private readonly svcName: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.channelType = options.channelType;
    this.correlationId = options.correlationId;
    this.svcName = options.svcName ?? DEFAULT_SVC_NAME;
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

  /** `POST /v3/cppreference` — opt in or out of the CAP program. */
  async optCapProgramInPrice(body: CapProgramRequest, options: RequestOptions = {}): Promise<CapProgramResponse> {
    return this.request<CapProgramResponse>("POST", "/v3/cppreference", {}, body, options);
  }

  /** `POST /v3/feeds` — bulk price update feed upload. */
  async priceBulkUploads(
    params: BulkPriceUploadParams,
    options: RequestOptions = {}
  ): Promise<FeedAcknowledgement> {
    const form = new FormData();
    const blob =
      typeof params.file === "string"
        ? new Blob([params.file], { type: params.contentType ?? "application/xml" })
        : params.file;
    form.set("file", blob, params.fileName ?? "price-feed.xml");
    return this.request<FeedAcknowledgement>(
      "POST",
      "/v3/feeds",
      { feedType: params.feedType },
      form,
      options
    );
  }

  /** `PUT /v3/price` — update the regular price of a single item. */
  async updatePrice(body: PriceRequest, options: RequestOptions = {}): Promise<ItemPriceResponse> {
    return this.request<ItemPriceResponse>("PUT", "/v3/price", {}, body, options);
  }

  /** `GET /v3/repricer/strategies` — list repricer strategy collections. */
  async getStrategies(options: RequestOptions = {}): Promise<RepricerStrategyList> {
    return this.request<RepricerStrategyList>("GET", "/v3/repricer/strategies", {}, undefined, options);
  }

  /** `POST /v3/repricer/strategy` — create a repricer strategy collection. */
  async createStrategy(body: RepricerStrategy, options: RequestOptions = {}): Promise<RepricerStrategy> {
    return this.request<RepricerStrategy>("POST", "/v3/repricer/strategy", {}, body, options);
  }

  /** `DELETE /v3/repricer/strategy/{strategyCollectionId}` — delete a strategy. */
  async deleteStrategy(strategyCollectionId: string, options: RequestOptions = {}): Promise<RepricerDeleteResponse> {
    return this.request<RepricerDeleteResponse>(
      "DELETE",
      fillPath("/v3/repricer/strategy/{strategyCollectionId}", { strategyCollectionId }),
      {},
      undefined,
      options
    );
  }

  /** `PUT /v3/repricer/strategy/{strategyCollectionId}` — update a strategy. */
  async updateStrategy(
    strategyCollectionId: string,
    body: RepricerStrategy,
    options: RequestOptions = {}
  ): Promise<RepricerStrategy> {
    return this.request<RepricerStrategy>(
      "PUT",
      fillPath("/v3/repricer/strategy/{strategyCollectionId}", { strategyCollectionId }),
      {},
      body,
      options
    );
  }

  /** `POST /v3/repricerFeeds` — assign or unassign items to/from a strategy. */
  async getRepricerFeed(body: RepricerFeedRequest, options: RequestOptions = {}): Promise<RepricerFeedResponse> {
    return this.request<RepricerFeedResponse>("POST", "/v3/repricerFeeds", {}, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
        headers.set("WM_SEC.ACCESS_TOKEN", sanitizeHeaderValue(options.accessToken ?? this.accessToken ?? ""));
        headers.set("WM_QOS.CORRELATION_ID", sanitizeHeaderValue(options.correlationId ?? this.correlationId ?? randomId()));
        headers.set("WM_SVC.NAME", sanitizeHeaderValue(this.svcName));
        if (this.channelType !== undefined) {
          headers.set("WM_CONSUMER.CHANNEL.TYPE", sanitizeHeaderValue(this.channelType));
        }

        let payload: BodyInit | undefined;
        if (body instanceof FormData) {
          payload = body;
        } else if (typeof body === "string" || body instanceof Blob) {
          payload = body;
        } else if (body !== undefined) {
          payload = JSON.stringify(body);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
