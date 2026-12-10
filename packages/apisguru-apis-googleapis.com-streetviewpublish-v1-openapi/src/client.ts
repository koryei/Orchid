/**
 * Zero-dependency TypeScript SDK for the Street View Publish API (v1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays are repeated keys). */
export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A loose JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link StreetViewPublishClient}. */
export interface ClientOptions {
  /** API root; defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  /** Query parameters appended to the request URL. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Caller cancellation signal. */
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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/photo", operationId: "streetviewpublish.photo.create" },
  { method: "PUT", path: "/v1/photo/{id}", operationId: "streetviewpublish.photo.update" },
  { method: "DELETE", path: "/v1/photo/{photoId}", operationId: "streetviewpublish.photo.delete" },
  { method: "GET", path: "/v1/photo/{photoId}", operationId: "streetviewpublish.photo.get" },
  { method: "POST", path: "/v1/photo:startUpload", operationId: "streetviewpublish.photo.startUpload" },
  { method: "POST", path: "/v1/photoSequence", operationId: "streetviewpublish.photoSequence.create" },
  {
    method: "DELETE",
    path: "/v1/photoSequence/{sequenceId}",
    operationId: "streetviewpublish.photoSequence.delete",
  },
  { method: "GET", path: "/v1/photoSequence/{sequenceId}", operationId: "streetviewpublish.photoSequence.get" },
  {
    method: "POST",
    path: "/v1/photoSequence:startUpload",
    operationId: "streetviewpublish.photoSequence.startUpload",
  },
  { method: "GET", path: "/v1/photoSequences", operationId: "streetviewpublish.photoSequences.list" },
  { method: "GET", path: "/v1/photos", operationId: "streetviewpublish.photos.list" },
  { method: "POST", path: "/v1/photos:batchDelete", operationId: "streetviewpublish.photos.batchDelete" },
  { method: "GET", path: "/v1/photos:batchGet", operationId: "streetviewpublish.photos.batchGet" },
  { method: "POST", path: "/v1/photos:batchUpdate", operationId: "streetviewpublish.photos.batchUpdate" },
];

const DEFAULT_BASE_URL = "https://streetviewpublish.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const UNSAFE_PATH = /(\.\.|[/\\]|%2e|%2f|[\u0000-\u001f\u007f])/i;
const CRLF = /[\r\n\u0000]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (UNSAFE_PATH.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Street View Publish API.
 *
 * @example
 * const client = new StreetViewPublishClient({ accessToken });
 * const photo = await client.getPhoto("CAoSLEFGMVFpcE1");
 */
export class StreetViewPublishClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (typeof value === "object") {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Look up the manifest entry for an operation id. */
  endpoint(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Execute any operation of the API by id with path, query and body inputs. */
  async call<T = JsonObject>(
    operationId: string,
    params: {
      path?: Record<string, PathValue>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(endpoint.method, endpoint.path, params.path ?? {}, {
      query: params.query,
      body: params.body,
      signal: params.signal,
    });
  }

  /** `POST /v1/photo` (`streetviewpublish.photo.create`). */
  createPhoto(body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/photo", {}, { ...options, body });
  }

  /** `PUT /v1/photo/{id}` (`streetviewpublish.photo.update`). */
  updatePhoto(id: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "/v1/photo/{id}", { id }, { ...options, body });
  }

  /** `DELETE /v1/photo/{photoId}` (`streetviewpublish.photo.delete`). */
  deletePhoto(photoId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1/photo/{photoId}", { photoId }, options);
  }

  /** `GET /v1/photo/{photoId}` (`streetviewpublish.photo.get`). */
  getPhoto(photoId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/photo/{photoId}", { photoId }, options);
  }

  /** `POST /v1/photo:startUpload` (`streetviewpublish.photo.startUpload`). */
  startPhotoUpload(body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/photo:startUpload", {}, { ...options, body });
  }

  /** `POST /v1/photoSequence` (`streetviewpublish.photoSequence.create`). */
  createPhotoSequence(body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/photoSequence", {}, { ...options, body });
  }

  /** `DELETE /v1/photoSequence/{sequenceId}` (`streetviewpublish.photoSequence.delete`). */
  deletePhotoSequence(sequenceId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1/photoSequence/{sequenceId}", { sequenceId }, options);
  }

  /** `GET /v1/photoSequence/{sequenceId}` (`streetviewpublish.photoSequence.get`). */
  getPhotoSequence(sequenceId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/photoSequence/{sequenceId}", { sequenceId }, options);
  }

  /** `POST /v1/photoSequence:startUpload` (`streetviewpublish.photoSequence.startUpload`). */
  startPhotoSequenceUpload(body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/photoSequence:startUpload", {}, { ...options, body });
  }

  /** `GET /v1/photoSequences` (`streetviewpublish.photoSequences.list`). */
  listPhotoSequences(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/photoSequences", {}, options);
  }

  /** `GET /v1/photos` (`streetviewpublish.photos.list`). */
  listPhotos(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/photos", {}, options);
  }

  /** `POST /v1/photos:batchDelete` (`streetviewpublish.photos.batchDelete`). */
  batchDeletePhotos(body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/photos:batchDelete", {}, { ...options, body });
  }

  /** `GET /v1/photos:batchGet` (`streetviewpublish.photos.batchGet`). */
  batchGetPhotos(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/photos:batchGet", {}, options);
  }

  /** `POST /v1/photos:batchUpdate` (`streetviewpublish.photos.batchUpdate`). */
  batchUpdatePhotos(body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/photos:batchUpdate", {}, { ...options, body });
  }

  /** Low-level request helper used by {@link call} and the typed methods. */
  async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.status);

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

/** Convenience factory mirroring `new StreetViewPublishClient(options)`. */
export function createClient(options: ClientOptions = {}): StreetViewPublishClient {
  return new StreetViewPublishClient(options);
}
