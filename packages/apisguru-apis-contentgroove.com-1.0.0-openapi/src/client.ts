/**
 * Zero-dependency TypeScript SDK for the ContentGroove API
 * (`apisguru-apis-contentgroove.com-1.0.0-openapi`).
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
  { method: "GET", path: "/clips", operationId: "getClips" },
  { method: "POST", path: "/clips", operationId: "createClip" },
  { method: "GET", path: "/clips/{id}", operationId: "getClipById" },
  { method: "PUT", path: "/clips/{id}", operationId: "updateClipById" },
  { method: "DELETE", path: "/clips/{id}", operationId: "deleteClipById" },
  { method: "GET", path: "/direct_uploads", operationId: "getUploadUrl" },
  { method: "GET", path: "/medias", operationId: "getMedias" },
  { method: "POST", path: "/medias", operationId: "createMedia" },
  { method: "GET", path: "/medias/{id}", operationId: "getMediaById" },
  { method: "PUT", path: "/medias/{id}", operationId: "updateMediaById" },
  { method: "DELETE", path: "/medias/{id}", operationId: "deleteMediaById" },
  { method: "GET", path: "/webhook_subscriptions", operationId: "getWebhookSubscriptions" },
  { method: "POST", path: "/webhook_subscriptions", operationId: "createWebhookSubscription" },
  { method: "GET", path: "/webhook_subscriptions/{id}", operationId: "getWebhookSubscriptionById" },
  { method: "DELETE", path: "/webhook_subscriptions/{id}", operationId: "deleteWebhookSubscriptionById" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Values accepted by a `deepObject` style query parameter. */
export type DeepObject = Record<string, string | number | boolean | null | undefined>;

/** Generic JSON API document with `data` and `links` members. */
export interface JsonApiDocument<TData, TIncluded = never> {
  readonly data: TData;
  readonly included?: readonly TIncluded[];
  readonly links?: Links;
}

/** Pagination links returned alongside a document. */
export interface Links {
  readonly current?: string | null;
  readonly first?: string | null;
  readonly last?: string | null;
  readonly next?: string | null;
  readonly prev?: string | null;
  readonly self?: string;
}

/** Resource identifier relationship. */
export interface ResourceIdentifier {
  readonly id: string;
  readonly type: string;
}

/** Clip attributes. */
export interface ClipAttributes {
  readonly created_at: string;
  readonly end_char: number;
  readonly end_time: number;
  readonly external_id?: string | null;
  readonly is_processing?: boolean | null;
  readonly media_file_content_duration?: string | null;
  readonly media_file_content_type?: string | null;
  readonly media_file_height?: string | null;
  readonly media_file_preview_image_url?: string | null;
  readonly media_file_url?: string | null;
  readonly media_file_width?: string | null;
  readonly name: string;
  readonly processing_started_at?: string | null;
  readonly rank?: number | null;
  readonly start_char: number;
  readonly start_time: number;
  readonly text?: string | null;
}

/** A clip resource. */
export interface Clip {
  readonly attributes: ClipAttributes;
  readonly id: string;
  readonly relationships?: { readonly media?: { readonly data?: ResourceIdentifier } };
  readonly type: string;
}

/** Media attributes. */
export interface MediaAttributes {
  readonly created_at: string;
  readonly description?: string | null;
  readonly external_id?: string | null;
  readonly has_fetch_error: boolean;
  readonly is_processing?: boolean | null;
  readonly name: string;
  readonly original_created_at?: string | null;
  readonly processing_started_at?: string | null;
  readonly source_created_at?: string | null;
  readonly source_file_content_type?: string | null;
  readonly source_file_duration?: number | null;
  readonly source_file_height?: number | null;
  readonly source_file_preview_image_url?: string | null;
  readonly source_file_width?: number | null;
  readonly source_url?: string | null;
}

/** A media resource. */
export interface Media {
  readonly attributes: MediaAttributes;
  readonly id: string;
  readonly relationships?: {
    readonly clips?: { readonly data?: readonly ResourceIdentifier[] };
    readonly transcription?: { readonly data?: ResourceIdentifier | null };
  };
  readonly type: string;
}

/** Webhook subscription attributes. */
export interface WebhookSubscriptionAttributes {
  readonly active: boolean;
  readonly created_at: string;
  readonly subscribed_events: readonly string[];
  readonly updated_at: string;
  readonly url: string;
}

/** A webhook subscription resource. */
export interface WebhookSubscription {
  readonly attributes: WebhookSubscriptionAttributes;
  readonly id: string;
  readonly relationships?: {
    readonly user?: { readonly data?: ResourceIdentifier };
    readonly webhook_events?: { readonly data?: readonly ResourceIdentifier[] };
  };
  readonly type: string;
}

/** A presigned direct upload target. */
export interface DirectUpload {
  readonly attributes: { readonly upload_id: string; readonly upload_url: string };
  readonly id: string;
  readonly type: string;
}

/** Response envelope for a single clip. */
export type ClipResponse = JsonApiDocument<Clip>;
/** Response envelope for a clip collection. */
export type ClipsResponse = JsonApiDocument<readonly Clip[]>;
/** Response envelope for a single media. */
export type MediaResponse = JsonApiDocument<Media>;
/** Response envelope for a media collection. */
export type MediasResponse = JsonApiDocument<readonly Media[]>;
/** Response envelope for a single webhook subscription. */
export type WebhookSubscriptionResponse = JsonApiDocument<WebhookSubscription>;
/** Response envelope for a webhook subscription collection. */
export type WebhookSubscriptionsResponse = JsonApiDocument<readonly WebhookSubscription[]>;
/** Response envelope for a direct upload request. */
export type DirectUploadResponse = JsonApiDocument<DirectUpload>;

/** Attributes accepted when creating a clip. */
export interface CreateClipAttributes {
  readonly end_time: number;
  readonly media_id: string;
  readonly name: string;
  readonly start_time: number;
}

/** Attributes accepted when updating a clip. */
export interface UpdateClipAttributes {
  readonly end_time?: number;
  readonly name?: string;
  readonly start_time?: number;
}

/** Attributes accepted when creating a media. */
export interface CreateMediaAttributes {
  readonly description?: string;
  readonly name?: string;
  readonly source_url?: string;
  readonly upload_id?: string;
}

/** Attributes accepted when updating a media. */
export interface UpdateMediaAttributes {
  readonly description?: string;
  readonly name?: string;
}

/** Attributes accepted when creating a webhook subscription. */
export interface CreateWebhookSubscriptionAttributes {
  readonly subscribed_events?: readonly string[];
  readonly url: string;
}

/** Sorting values accepted by collection endpoints. */
export type SortOrder =
  | "created_at"
  | "-created_at"
  | "original_created_at"
  | "-original_created_at"
  | "name"
  | "-name";

/** Parameters shared by the list endpoints. */
export interface ListParams {
  /** Ransack-style filters, serialised as `filter[key]=value`. */
  filter?: DeepObject;
  /** Page number and size, serialised as `page[number]` / `page[size]`. */
  page?: DeepObject;
  /** JSON:API sort expression. */
  sort?: SortOrder;
}

/** Parameters accepted by {@link OrchidClient.getWebhookSubscriptions}. */
export interface WebhookSubscriptionListParams {
  filter?: DeepObject;
  sort?: SortOrder;
}

/** Error envelope returned by the API for unexpected failures. */
export interface ApiErrorBody {
  readonly errors?: readonly {
    readonly code?: string;
    readonly detail?: string | null;
    readonly message?: string;
    readonly source?: { readonly pointer?: string } | null;
    readonly status?: string;
    readonly title?: string;
  }[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as `Authorization: Bearer <key>`. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://api.contentgroove.com/api/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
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

/**
 * Typed client for the ContentGroove API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.CONTENTGROOVE_API_KEY });
 * const medias = await client.getMedias({ sort: "-created_at" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.apiKey !== undefined && options.apiKey.length > 0) {
      headers["Authorization"] = `Bearer ${options.apiKey}`;
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue> | DeepQuery): URL {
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
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (typeof value === "object") {
        for (const [inner, innerValue] of Object.entries(value)) {
          if (innerValue === undefined || innerValue === null || innerValue === "") {
            continue;
          }
          url.searchParams.set(`${key}[${inner}]`, String(innerValue));
        }
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /clips` — list clips. */
  async getClips(params: ListParams = {}, options: RequestOptions = {}): Promise<ClipsResponse> {
    return this.request<ClipsResponse>("GET", "/clips", this.listQuery(params), undefined, options);
  }

  /** `POST /clips` — create a clip. */
  async createClip(
    attributes: CreateClipAttributes,
    options: RequestOptions = {}
  ): Promise<ClipResponse> {
    return this.request<ClipResponse>("POST", "/clips", undefined, { data: { attributes } }, options);
  }

  /** `GET /clips/{id}` — show a clip. */
  async getClipById(id: string, options: RequestOptions = {}): Promise<ClipResponse> {
    return this.request<ClipResponse>("GET", `/clips/${encodeSegment(id)}`, undefined, undefined, options);
  }

  /** `PUT /clips/{id}` — update a clip. */
  async updateClipById(
    id: string,
    attributes: UpdateClipAttributes,
    options: RequestOptions = {}
  ): Promise<ClipResponse> {
    return this.request<ClipResponse>(
      "PUT",
      `/clips/${encodeSegment(id)}`,
      undefined,
      { data: { attributes } },
      options
    );
  }

  /** `DELETE /clips/{id}` — delete a clip. */
  async deleteClipById(id: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", `/clips/${encodeSegment(id)}`, undefined, undefined, options);
  }

  /** `GET /direct_uploads` — prepare a presigned upload URL. */
  async getUploadUrl(options: RequestOptions = {}): Promise<DirectUploadResponse> {
    return this.request<DirectUploadResponse>("GET", "/direct_uploads", undefined, undefined, options);
  }

  /** `GET /medias` — list medias. */
  async getMedias(params: ListParams = {}, options: RequestOptions = {}): Promise<MediasResponse> {
    return this.request<MediasResponse>("GET", "/medias", this.listQuery(params), undefined, options);
  }

  /** `POST /medias` — create a media. */
  async createMedia(
    attributes: CreateMediaAttributes,
    options: RequestOptions = {}
  ): Promise<MediaResponse> {
    return this.request<MediaResponse>("POST", "/medias", undefined, { data: { attributes } }, options);
  }

  /** `GET /medias/{id}` — show a media. */
  async getMediaById(id: string, options: RequestOptions = {}): Promise<MediaResponse> {
    return this.request<MediaResponse>("GET", `/medias/${encodeSegment(id)}`, undefined, undefined, options);
  }

  /** `PUT /medias/{id}` — update a media. */
  async updateMediaById(
    id: string,
    attributes: UpdateMediaAttributes,
    options: RequestOptions = {}
  ): Promise<MediaResponse> {
    return this.request<MediaResponse>(
      "PUT",
      `/medias/${encodeSegment(id)}`,
      undefined,
      { data: { attributes } },
      options
    );
  }

  /** `DELETE /medias/{id}` — delete a media. */
  async deleteMediaById(id: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", `/medias/${encodeSegment(id)}`, undefined, undefined, options);
  }

  /** `GET /webhook_subscriptions` — list webhook subscriptions. */
  async getWebhookSubscriptions(
    params: WebhookSubscriptionListParams = {},
    options: RequestOptions = {}
  ): Promise<WebhookSubscriptionsResponse> {
    return this.request<WebhookSubscriptionsResponse>(
      "GET",
      "/webhook_subscriptions",
      { filter: params.filter, sort: params.sort },
      undefined,
      options
    );
  }

  /** `POST /webhook_subscriptions` — create a webhook subscription. */
  async createWebhookSubscription(
    attributes: CreateWebhookSubscriptionAttributes,
    options: RequestOptions = {}
  ): Promise<WebhookSubscriptionResponse> {
    return this.request<WebhookSubscriptionResponse>(
      "POST",
      "/webhook_subscriptions",
      undefined,
      { data: { attributes } },
      options
    );
  }

  /** `GET /webhook_subscriptions/{id}` — show a webhook subscription. */
  async getWebhookSubscriptionById(
    id: string,
    options: RequestOptions = {}
  ): Promise<WebhookSubscriptionResponse> {
    return this.request<WebhookSubscriptionResponse>(
      "GET",
      `/webhook_subscriptions/${encodeSegment(id)}`,
      undefined,
      undefined,
      options
    );
  }

  /** `DELETE /webhook_subscriptions/{id}` — delete a webhook subscription. */
  async deleteWebhookSubscriptionById(id: string, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      `/webhook_subscriptions/${encodeSegment(id)}`,
      undefined,
      undefined,
      options
    );
  }

  private listQuery(params: ListParams): DeepQuery {
    return { filter: params.filter, page: params.page, sort: params.sort };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> | DeepQuery | undefined,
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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

/** Query object allowing nested `deepObject` style parameters. */
export type DeepQuery = Record<string, QueryValue | DeepObject>;

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
