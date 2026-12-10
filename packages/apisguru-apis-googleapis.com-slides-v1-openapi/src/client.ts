/**
 * Zero-dependency TypeScript SDK for the Google Slides API
 * (`apisguru-apis-googleapis.com-slides-v1-openapi`).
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
  { method: "POST", path: "/v1/presentations", operationId: "slides.presentations.create" },
  { method: "GET", path: "/v1/presentations/{presentationId}", operationId: "slides.presentations.get" },
  {
    method: "GET",
    path: "/v1/presentations/{presentationId}/pages/{pageObjectId}",
    operationId: "slides.presentations.pages.get",
  },
  {
    method: "GET",
    path: "/v1/presentations/{presentationId}/pages/{pageObjectId}/thumbnail",
    operationId: "slides.presentations.pages.getThumbnail",
  },
  {
    method: "POST",
    path: "/v1/presentations/{presentationId}:batchUpdate",
    operationId: "slides.presentations.batchUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON object payload exchanged with the API. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** A dimension expressed in EMU or points. */
export interface Dimension {
  readonly magnitude?: number;
  readonly unit?: string;
}

/** A width and height pair. */
export interface Size {
  readonly width?: Dimension;
  readonly height?: Dimension;
}

/** A page (slide, layout, master or notes page) in a presentation. */
export interface Page {
  readonly objectId?: string;
  readonly pageType?: string;
  readonly pageElements?: readonly JsonObject[];
  readonly revisionId?: string;
  readonly pageProperties?: JsonObject;
  readonly slideProperties?: JsonObject;
  readonly layoutProperties?: JsonObject;
  readonly masterProperties?: JsonObject;
  readonly notesProperties?: JsonObject;
}

/** A Google Slides presentation. */
export interface Presentation {
  readonly presentationId?: string;
  readonly title?: string;
  readonly locale?: string;
  readonly revisionId?: string;
  readonly pageSize?: Size;
  readonly slides?: readonly Page[];
  readonly masters?: readonly Page[];
  readonly layouts?: readonly Page[];
  readonly notesMaster?: Page;
}

/** The thumbnail of a page. */
export interface Thumbnail {
  readonly contentUrl?: string;
  readonly width?: number;
  readonly height?: number;
}

/** A single update to apply to a presentation. */
export interface BatchUpdatePresentationRequest extends JsonObject {
  readonly requests?: readonly JsonObject[];
  readonly writeControl?: JsonObject;
}

/** The result of a batch update. */
export interface BatchUpdatePresentationResponse extends JsonObject {
  readonly presentationId?: string;
  readonly replies?: readonly JsonObject[];
  readonly writeControl?: JsonObject;
}

/**
 * Query parameters shared by every Slides operation
 * (the `components/parameters` of the OpenAPI document).
 */
export interface CommonParams {
  /** V1 error format (`1` or `2`). */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response (`json`, `media` or `proto`). */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier, at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol for media (`raw` or `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (`media` or `multipart`). */
  uploadType?: string;
}

/** Optional parameters of `slides.presentations.pages.getThumbnail`. */
export interface ThumbnailParams extends CommonParams {
  /** Mime type of the thumbnail image; defaults to PNG. */
  mimeType?: "PNG";
  /** Thumbnail image size; the server picks a default when omitted. */
  thumbnailSize?: "THUMBNAIL_SIZE_UNSPECIFIED" | "LARGE" | "MEDIUM" | "SMALL";
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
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

const DEFAULT_BASE_URL = "https://slides.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function sanitizeHeader(value: string): string {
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

function encodePathSegment(value: string): string {
  return encodeURIComponent(value).replace(/%2F/gi, "%252F");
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

function commonQuery(params: CommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Google Slides API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const presentation = await client.getPresentation("1abc...");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** `POST /v1/presentations` — creates a presentation. */
  async createPresentation(
    body: Presentation = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Presentation> {
    return this.request<Presentation>(
      "POST",
      "/v1/presentations",
      commonQuery(params),
      body,
      options
    );
  }

  /** `GET /v1/presentations/{presentationId}` — fetches a presentation. */
  async getPresentation(
    presentationId: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Presentation> {
    return this.request<Presentation>(
      "GET",
      `/v1/presentations/${encodePathSegment(presentationId)}`,
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `GET /v1/presentations/{presentationId}/pages/{pageObjectId}` — fetches one page. */
  async getPage(
    presentationId: string,
    pageObjectId: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.request<Page>(
      "GET",
      `/v1/presentations/${encodePathSegment(presentationId)}/pages/${encodePathSegment(pageObjectId)}`,
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `GET /v1/presentations/{presentationId}/pages/{pageObjectId}/thumbnail` — fetches a page thumbnail. */
  async getPageThumbnail(
    presentationId: string,
    pageObjectId: string,
    params: ThumbnailParams = {},
    options: RequestOptions = {}
  ): Promise<Thumbnail> {
    return this.request<Thumbnail>(
      "GET",
      `/v1/presentations/${encodePathSegment(presentationId)}/pages/${encodePathSegment(
        pageObjectId
      )}/thumbnail`,
      {
        ...commonQuery(params),
        "thumbnailProperties.mimeType": params.mimeType,
        "thumbnailProperties.thumbnailSize": params.thumbnailSize,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/presentations/{presentationId}:batchUpdate` — applies updates atomically. */
  async batchUpdate(
    presentationId: string,
    body: BatchUpdatePresentationRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<BatchUpdatePresentationResponse> {
    return this.request<BatchUpdatePresentationResponse>(
      "POST",
      `/v1/presentations/${encodePathSegment(presentationId)}:batchUpdate`,
      commonQuery(params),
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    if (this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
    }
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeader(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeader(`Bearer ${this.accessToken}`));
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
