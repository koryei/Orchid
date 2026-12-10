/**
 * Zero-dependency TypeScript SDK for the Nexmo/Vonage Media API (v1.0.2).
 * Uses only Web Standards: fetch, URL, Headers, FormData, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface MediaItem {
  account_id?: string;
  etag?: string;
  id?: string;
  max_downloads_allowed?: number;
  media_size?: number;
  metadata_primary?: string;
  metadata_secondary?: string;
  mime_type?: string;
  original_file_name?: string;
  public?: boolean;
  store_id?: string;
  time_created?: string;
  time_last_updated?: string;
  times_downloaded?: number;
}

export interface MediaHref {
  href?: string;
}

export interface MediaLinks {
  first?: MediaHref;
  last?: MediaHref;
  self?: MediaHref;
}

export interface MediaCollection {
  media?: MediaItem[];
}

export interface MediaListResponse {
  _embedded?: MediaCollection;
  _links?: MediaLinks;
  count?: number;
  page_index?: number;
  page_size?: number;
}

export type MediaOrder = "ascending" | "descending";

export interface ListMediaParams {
  order?: MediaOrder;
  page_index?: number;
  page_size?: number;
  start_time?: string;
  end_time?: string;
}

export interface UpdateMediaParams {
  description?: string;
  max_downloads_allowed?: number;
  metadata_primary?: string;
  metadata_secondary?: string;
  mime_type?: string;
  public?: boolean;
  title?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiKey?: string;
  apiSecret?: string;
  bearerToken?: string;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/", operationId: "list-and-search-media-items" },
  { method: "DELETE", path: "/:id", operationId: "delete-a-media-item" },
  { method: "GET", path: "/:id/info", operationId: "retrieve-a-media-item" },
  { method: "PUT", path: "/:id/info", operationId: "update-a-media-item" },
];

const DEFAULT_BASE_URL = "https://api.nexmo.com/v3/media";
const UNRESOLVED_PARAM = /:[A-Za-z_][A-Za-z0-9_]*/;

type QueryValue = string | number | boolean | undefined;

function joinPath(basePath: string, path: string, params: Record<string, string>): string {
  let resolved = path;
  for (const [key, value] of Object.entries(params)) {
    resolved = resolved.split(`:${key}`).join(encodeURIComponent(value));
  }
  if (UNRESOLVED_PARAM.test(resolved)) {
    throw new Error(`Unresolved path parameter in ${resolved}`);
  }
  const normalizedBase = basePath.replace(/\/+$/, "");
  if (resolved === "/") return `${normalizedBase}/`;
  const rel = resolved.startsWith("/") ? resolved : `/${resolved}`;
  return `${normalizedBase}${rel}`;
}

function buildUrl(
  baseUrl: string,
  path: string,
  pathParams: Record<string, string>,
  query: Record<string, QueryValue>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const url = new URL(joinPath(base.pathname, path, pathParams), base.origin);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function requireId(id: string): string {
  if (!id || id.trim().length === 0) {
    throw new Error("id is required");
  }
  return id;
}

export class MediaClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiKey: string | undefined;
  private readonly apiSecret: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (options.bearerToken) {
      headers.Authorization = `Bearer ${options.bearerToken}`;
    }
    this.headers = headers;
    this.apiKey = options.apiKey;
    this.apiSecret = options.apiSecret;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    options: {
      pathParams?: Record<string, string>;
      query?: Record<string, QueryValue>;
      body?: BodyInit;
    } = {}
  ): Promise<T> {
    const query: Record<string, QueryValue> = { ...(options.query ?? {}) };
    if (this.apiKey) query.api_key = this.apiKey;
    if (this.apiSecret) query.api_secret = this.apiSecret;
    const url = buildUrl(this.baseUrl, path, options.pathParams ?? {}, query);

    for (let attempt = 0; ; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined && method !== "GET" && method !== "DELETE") {
          init.body = options.body;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  /** List and search media items (GET /). */
  async listMediaItems(params: ListMediaParams = {}): Promise<MediaListResponse> {
    return this.request<MediaListResponse>("GET", "/", {
      query: {
        order: params.order,
        page_index: params.page_index,
        page_size: params.page_size,
        start_time: params.start_time,
        end_time: params.end_time,
      },
    });
  }

  /** Delete a media item by ID (DELETE /:id). */
  async deleteMediaItem(id: string): Promise<void> {
    await this.request<undefined>("DELETE", "/:id", { pathParams: { id: requireId(id) } });
  }

  /** Retrieve a single media item by ID (GET /:id/info). */
  async retrieveMediaItem(id: string): Promise<MediaItem> {
    return this.request<MediaItem>("GET", "/:id/info", { pathParams: { id: requireId(id) } });
  }

  /** Update a media item by ID (PUT /:id/info). */
  async updateMediaItem(id: string, params: UpdateMediaParams = {}): Promise<void> {
    const form = new FormData();
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined) continue;
      form.set(key, typeof value === "string" ? value : String(value));
    }
    await this.request<undefined>("PUT", "/:id/info", {
      pathParams: { id: requireId(id) },
      body: form,
    });
  }
}

export function createClient(options: ClientOptions = {}): MediaClient {
  return new MediaClient(options);
}
