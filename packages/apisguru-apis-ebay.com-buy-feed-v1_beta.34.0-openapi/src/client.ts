/**
 * Zero-dependency TypeScript SDK for the eBay Buy Feed API
 * (`apisguru-apis-ebay.com-buy-feed-v1_beta.34.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController` and
 * `TextDecoder`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/item", operationId: "getItemFeed" },
  { method: "GET", path: "/item_group", operationId: "getItemGroupFeed" },
  { method: "GET", path: "/item_priority", operationId: "getItemPriorityFeed" },
  { method: "GET", path: "/item_snapshot", operationId: "getItemSnapshotFeed" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The type of feed file requested by `feed_scope`. */
export type FeedScope = "NEWLY_LISTED" | "ALL_ACTIVE";

/** A single TSV column value of a feed row. */
export type FeedCell = string | number | boolean | null;

/** One row of the `Item` feed file (`/item`). */
export interface Item {
  readonly itemId?: string;
  readonly title?: string;
  readonly categoryId?: string;
  readonly priceValue?: string;
  readonly priceCurrency?: string;
  readonly availability?: string;
  readonly condition?: string;
  readonly imageUrl?: string;
  readonly sellerUsername?: string;
  readonly [column: string]: FeedCell | undefined;
}

/** One row of the `Item Group` feed file (`/item_group`). */
export interface ItemGroup {
  readonly itemGroupId?: string;
  readonly itemGroupType?: string;
  readonly title?: string;
  readonly imageUrl?: string;
  readonly variesByLocalizedAspects?: string;
  readonly [column: string]: FeedCell | undefined;
}

/** One row of the `Item Priority` feed file (`/item_priority`). */
export interface ItemPriority {
  readonly itemId?: string;
  readonly changeMetadata?: string;
  readonly priorityListingPayload?: string;
  readonly [column: string]: FeedCell | undefined;
}

/** One row of the `Hourly Snapshot` feed file (`/item_snapshot`). */
export interface ItemSnapshot {
  readonly itemId?: string;
  readonly availability?: string;
  readonly changeMetadata?: string;
  readonly itemSnapshotDate?: string;
  readonly priceValue?: string;
  readonly priceCurrency?: string;
  readonly [column: string]: FeedCell | undefined;
}

/** Body of `GET /item` (`ItemResponse`). */
export interface ItemResponse {
  readonly items?: readonly Item[];
}

/** Body of `GET /item_group` (`ItemGroupResponse`). */
export interface ItemGroupResponse {
  readonly itemGroups?: readonly ItemGroup[];
}

/** Body of `GET /item_priority` (`ItemPriorityResponse`). */
export interface ItemPriorityResponse {
  readonly itemDelta?: readonly ItemPriority[];
}

/** Body of `GET /item_snapshot` (`ItemSnapshotResponse`). */
export interface ItemSnapshotResponse {
  readonly items?: readonly ItemSnapshot[];
}

/** A downloaded feed chunk with the range metadata eBay returns. */
export interface FeedResult<T> {
  readonly status: number;
  readonly contentRange: string | null;
  readonly lastModified: string | null;
  readonly contentType: string | null;
  readonly body: T | null;
  readonly bytes: Uint8Array;
}

/** Parameters of `getItemFeed` (`GET /item`). */
export interface ItemFeedParams {
  readonly marketplaceId: string;
  readonly range: string;
  readonly feedScope: FeedScope;
  readonly categoryId: string;
  readonly date?: string;
  readonly accept?: string;
}

/** Parameters of `getItemGroupFeed` (`GET /item_group`). */
export interface ItemGroupFeedParams {
  readonly marketplaceId: string;
  readonly feedScope: FeedScope;
  readonly categoryId: string;
  readonly range?: string;
  readonly date?: string;
  readonly accept?: string;
}

/** Parameters of `getItemPriorityFeed` (`GET /item_priority`). */
export interface ItemPriorityFeedParams {
  readonly marketplaceId: string;
  readonly range: string;
  readonly categoryId: string;
  readonly date: string;
  readonly accept?: string;
}

/** Parameters of `getItemSnapshotFeed` (`GET /item_snapshot`). */
export interface ItemSnapshotFeedParams {
  readonly marketplaceId: string;
  readonly range: string;
  readonly categoryId: string;
  readonly snapshotDate: string;
  readonly accept?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth token, or a provider invoked at most once per concurrent refresh. */
  token?: string | (() => string | Promise<string>);
  /** Default `Accept` header for every request. */
  accept?: string;
  /** Default `X-EBAY-C-MARKETPLACE-ID` header. */
  marketplaceId?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

const DEFAULT_BASE_URL = "https://api.ebay.com/buy/feed/v1_beta";
const DEFAULT_ACCEPT = "application/json,text/tab-separated-values";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const RANGE_PATTERN = /^bytes=\d+-\d+$/;

/** Decode the raw feed bytes as text (TSV payloads are plain text chunks). */
export function feedText(result: FeedResult<unknown>): string {
  return new TextDecoder().decode(result.bytes);
}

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

function parseJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function assertRange(range: string): string {
  if (!RANGE_PATTERN.test(range)) {
    throw new Error(`Invalid Range header (expected bytes=start-end): ${range}`);
  }
  return range;
}

/**
 * Typed client for the eBay Buy Feed API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.EBAY_TOKEN });
 * const feed = await client.getItemFeed({
 *   marketplaceId: "EBAY_US",
 *   range: "bytes=0-10485760",
 *   feedScope: "NEWLY_LISTED",
 *   categoryId: "15032",
 *   date: "20170925",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | (() => string | Promise<string>) | undefined;
  private readonly accept: string;
  private readonly marketplaceId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private pendingToken: Promise<string> | null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.accept = options.accept ?? DEFAULT_ACCEPT;
    this.marketplaceId = options.marketplaceId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.pendingToken = null;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (path.includes("..") || path.includes("\\")) {
      throw new Error("Path traversal is not allowed");
    }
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

  /** `GET /item` — download an `Item` feed file chunk. */
  async getItemFeed(
    params: ItemFeedParams,
    options: RequestOptions = {}
  ): Promise<FeedResult<ItemResponse>> {
    return this.request<ItemResponse>(
      "/item",
      {
        feed_scope: params.feedScope,
        category_id: params.categoryId,
        date: params.date,
      },
      {
        Accept: params.accept ?? this.accept,
        "X-EBAY-C-MARKETPLACE-ID": params.marketplaceId,
        Range: assertRange(params.range),
      },
      options
    );
  }

  /** `GET /item_group` — download an `Item Group` feed file chunk. */
  async getItemGroupFeed(
    params: ItemGroupFeedParams,
    options: RequestOptions = {}
  ): Promise<FeedResult<ItemGroupResponse>> {
    return this.request<ItemGroupResponse>(
      "/item_group",
      {
        feed_scope: params.feedScope,
        category_id: params.categoryId,
        date: params.date,
      },
      {
        Accept: params.accept ?? this.accept,
        "X-EBAY-C-MARKETPLACE-ID": params.marketplaceId,
        Range: params.range === undefined ? undefined : assertRange(params.range),
      },
      options
    );
  }

  /** `GET /item_priority` — download an `Item Priority` delta feed chunk. */
  async getItemPriorityFeed(
    params: ItemPriorityFeedParams,
    options: RequestOptions = {}
  ): Promise<FeedResult<ItemPriorityResponse>> {
    return this.request<ItemPriorityResponse>(
      "/item_priority",
      {
        category_id: params.categoryId,
        date: params.date,
      },
      {
        Accept: params.accept ?? this.accept,
        "X-EBAY-C-MARKETPLACE-ID": params.marketplaceId,
        Range: assertRange(params.range),
      },
      options
    );
  }

  /** `GET /item_snapshot` — download an `Hourly Snapshot` feed chunk. */
  async getItemSnapshotFeed(
    params: ItemSnapshotFeedParams,
    options: RequestOptions = {}
  ): Promise<FeedResult<ItemSnapshotResponse>> {
    return this.request<ItemSnapshotResponse>(
      "/item_snapshot",
      {
        category_id: params.categoryId,
        snapshot_date: params.snapshotDate,
      },
      {
        Accept: params.accept ?? this.accept,
        "X-EBAY-C-MARKETPLACE-ID": params.marketplaceId,
        Range: assertRange(params.range),
      },
      options
    );
  }

  private async authorization(): Promise<string | undefined> {
    const token = this.token;
    if (token === undefined) {
      return undefined;
    }
    if (typeof token === "string") {
      return `Bearer ${token}`;
    }
    if (this.pendingToken === null) {
      const pending = Promise.resolve(token()).finally(() => {
        this.pendingToken = null;
      });
      this.pendingToken = pending;
    }
    return `Bearer ${await this.pendingToken}`;
  }

  private async request<T>(
    path: string,
    query: Record<string, QueryValue>,
    callHeaders: Record<string, string | undefined>,
    options: RequestOptions
  ): Promise<FeedResult<T>> {
    const url = this.buildUrl(path, query);
    const authorization = await this.authorization();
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
        headers.set("Accept", sanitizeHeaderValue(callHeaders.Accept ?? this.accept));
        const marketplaceId = callHeaders["X-EBAY-C-MARKETPLACE-ID"] ?? this.marketplaceId;
        if (marketplaceId !== undefined) {
          headers.set("X-EBAY-C-MARKETPLACE-ID", sanitizeHeaderValue(marketplaceId));
        }
        const range = callHeaders.Range;
        if (range !== undefined) {
          headers.set("Range", sanitizeHeaderValue(range));
        }
        if (authorization !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(authorization));
        }

        const response = await this.fetchFn(url, {
          method: "GET",
          headers,
          signal: controller.signal,
        });
        const bytes = new Uint8Array(await response.arrayBuffer());
        const text = new TextDecoder().decode(bytes);

        if (response.ok) {
          const parsed = parseJson(text);
          return {
            status: response.status,
            contentRange: response.headers.get("Content-range"),
            lastModified: response.headers.get("Last-Modified"),
            contentType: response.headers.get("Content-Type"),
            body: response.status === 204 ? null : ((parsed ?? null) as T | null),
            bytes,
          };
        }

        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for GET ${path}`,
          response.status,
          parseJson(text) ?? text
        );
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
    throw new Error(`Request failed: GET ${path}`);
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
