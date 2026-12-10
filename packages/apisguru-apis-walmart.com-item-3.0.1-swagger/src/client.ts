/**
 * Zero-dependency TypeScript SDK for the Walmart Marketplace Item API
 * (`apisguru-apis-walmart.com-item-3.0.1-swagger`).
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
  { method: "GET", path: "/v2/feeds", operationId: "v2getFeedItemStatus" },
  { method: "POST", path: "/v2/feeds", operationId: "v2doPostMultiPart" },
  { method: "GET", path: "/v2/feeds/{feedId}", operationId: "v2getAllItemsStatus" },
  { method: "GET", path: "/v3/feeds", operationId: "v3getFeedItemStatus" },
  { method: "POST", path: "/v3/feeds", operationId: "v3doPostMultiPart" },
  { method: "GET", path: "/v3/feeds/{feedId}", operationId: "v3getAllItemsStatus" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Headers every Walmart Marketplace call requires. */
export interface MarketplaceHeaders {
  /** `WM_CONSUMER.ID` — your Consumer ID. */
  consumerId: string;
  /** `WM_CONSUMER.CHANNEL.TYPE` header (defaults to `SWAGGER_CHANNEL_TYPE`). */
  channelType?: string;
  /** `WM_SEC.TIMESTAMP` header (epoch timestamp, auto populated when omitted). */
  timestamp?: string;
  /** `WM_SEC.AUTH_SIGNATURE` header (authentication signature). */
  authSignature?: string;
  /** `WM_SVC.NAME` header (defaults to `Walmart Marketplace`). */
  serviceName?: string;
  /** `WM_QOS.CORRELATION_ID` header (defaults to `123456abcdef`). */
  correlationId?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Marketplace credentials sent as the `WM_*` headers. */
  credentials?: MarketplaceHeaders;
  /** API root, defaults to the server of the OpenAPI document. */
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

/** Shared query parameters of every feed status operation. */
export interface FeedStatusParams {
  feedId?: string;
  includeDetails?: string;
  offset?: string;
  limit?: string;
}

/** Parameters accepted by the item feed upload operations. */
export interface UploadFeedParams {
  /** Feed file contents (binary). */
  file: Blob | Uint8Array | string;
  /** Optional file name used in the multipart part. */
  fileName?: string;
  /** `feedType` query parameter (`item`, `SUPPLIER_FULL_ITEM`, `CONTENT_PRODUCT`). */
  feedType?: string;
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

const DEFAULT_BASE_URL = "https://developer.walmart.com/proxy/item-api-doc-app/rest";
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

function toBlob(file: Blob | Uint8Array | string): Blob {
  if (typeof file === "string") {
    return new Blob([file]);
  }
  if (file instanceof Blob) {
    return file;
  }
  const copy = new Uint8Array(file.byteLength);
  copy.set(file);
  return new Blob([copy]);
}

/**
 * Typed client for the Walmart Marketplace Item API.
 *
 * @example
 * const client = new OrchidClient({ credentials: { consumerId: "123", authSignature: "..." } });
 * const status = await client.getV3FeedItemStatus({ feedId: "ABC" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly credentials: MarketplaceHeaders | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.credentials = options.credentials;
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

  /** `GET /v2/feeds` — status of an item within a Version 2 feed. */
  async getV2FeedItemStatus(
    params: FeedStatusParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", "/v2/feeds", feedQuery(params), options);
  }

  /** `POST /v2/feeds` — upload a Version 2 item feed. */
  async uploadV2ItemFeed(params: UploadFeedParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v2/feeds", { feedType: params.feedType }, options, params);
  }

  /** `GET /v2/feeds/{feedId}` — status of all items within a Version 2 feed. */
  async getV2FeedItemsStatus(
    params: FeedStatusParams & { feedId: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      feedPath("/v2/feeds/{feedId}", params.feedId),
      feedQuery(params),
      options
    );
  }

  /** `GET /v3/feeds` — status of an item within a Version 3 feed. */
  async getV3FeedItemStatus(
    params: FeedStatusParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", "/v3/feeds", feedQuery(params), options);
  }

  /** `POST /v3/feeds` — upload a Version 3 item feed. */
  async uploadV3ItemFeed(params: UploadFeedParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/v3/feeds", { feedType: params.feedType }, options, params);
  }

  /** `GET /v3/feeds/{feedId}` — status of all items within a Version 3 feed. */
  async getV3FeedItemsStatus(
    params: FeedStatusParams & { feedId: string },
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      feedPath("/v3/feeds/{feedId}", params.feedId),
      feedQuery(params),
      options
    );
  }

  private marketplaceHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    const credentials = this.credentials;
    if (credentials) {
      headers.set("WM_CONSUMER.ID", sanitizeHeaderValue(credentials.consumerId));
      headers.set(
        "WM_CONSUMER.CHANNEL.TYPE",
        sanitizeHeaderValue(credentials.channelType ?? "SWAGGER_CHANNEL_TYPE")
      );
      headers.set("WM_SEC.TIMESTAMP", sanitizeHeaderValue(credentials.timestamp ?? String(Date.now())));
      if (credentials.authSignature !== undefined) {
        headers.set("WM_SEC.AUTH_SIGNATURE", sanitizeHeaderValue(credentials.authSignature));
      }
      headers.set("WM_SVC.NAME", sanitizeHeaderValue(credentials.serviceName ?? "Walmart Marketplace"));
      headers.set("WM_QOS.CORRELATION_ID", sanitizeHeaderValue(credentials.correlationId ?? "123456abcdef"));
    }
    return headers;
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    upload?: UploadFeedParams
  ): Promise<unknown> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.marketplaceHeaders();
        let body: BodyInit | undefined;
        if (upload) {
          const form = new FormData();
          form.append("file", toBlob(upload.file), upload.fileName ?? "feed.xml");
          body = form;
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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

function feedQuery(params: FeedStatusParams): Record<string, QueryValue> {
  return {
    feedId: params.feedId,
    includeDetails: params.includeDetails,
    offset: params.offset,
    limit: params.limit,
  };
}

function feedPath(template: string, feedId: string): string {
  return template.replace("{feedId}", encodeURIComponent(feedId));
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
