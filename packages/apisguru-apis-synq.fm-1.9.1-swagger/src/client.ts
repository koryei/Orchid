/**
 * Zero-dependency TypeScript SDK for the SYNQ Video API
 * (`apisguru-apis-synq.fm-1.9.1-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/video/create", operationId: "create" },
  { method: "POST", path: "/video/details", operationId: "details" },
  { method: "POST", path: "/video/query", operationId: "query" },
  { method: "POST", path: "/video/stream", operationId: "stream" },
  { method: "POST", path: "/video/update", operationId: "update" },
  { method: "POST", path: "/video/upload", operationId: "upload" },
  { method: "POST", path: "/video/uploader", operationId: "uploader" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Arbitrary JSON metadata attached to a video. */
export type JsonObject = Record<string, unknown>;

/** A video object, containing all metadata members. */
export interface VideoObject {
  readonly video_id?: string;
  readonly state?: string;
  readonly userdata?: JsonObject;
  readonly created_at?: string;
  readonly updated_at?: string;
  readonly input?: JsonObject;
  readonly outputs?: JsonObject;
}

/** Error payload returned for 400 responses. */
export interface ErrorObject {
  readonly url?: string;
  readonly name?: string;
  readonly message?: string;
  readonly details?: JsonObject;
}

/** Parameters needed for uploading a video file to S3. */
export interface UploadParameterObject {
  readonly action?: string;
  readonly AWSAccessKeyId?: string;
  readonly "Content-Type"?: string;
  readonly Policy?: string;
  readonly Signature?: string;
  readonly acl?: string;
  readonly key?: string;
}

/** Stream/playback URLs for a live video. */
export interface StreamInformationObject {
  readonly stream_url?: string;
  readonly playback_url?: string;
}

/** Embeddable uploader widget URL. */
export interface UploaderInformationObject {
  readonly uploader_url?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the multipart `api_key` field. */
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

/** Parameters for `POST /video/create`. */
export interface CreateVideoParams {
  apiKey?: string;
  userdata?: string | JsonObject;
}

/** Parameters for `POST /video/details`. */
export interface VideoDetailsParams {
  apiKey?: string;
  videoId: string;
}

/** Parameters for `POST /video/query`. */
export interface QueryVideosParams {
  apiKey?: string;
  filter: string;
}

/** Parameters for `POST /video/stream`. */
export interface StreamVideoParams {
  apiKey?: string;
  videoId: string;
}

/** Parameters for `POST /video/update`. */
export interface UpdateVideoParams {
  apiKey?: string;
  videoId: string;
  source: string;
}

/** Parameters for `POST /video/upload`. */
export interface UploadVideoParams {
  apiKey?: string;
  videoId: string;
}

/** Parameters for `POST /video/uploader`. */
export interface UploaderParams {
  apiKey?: string;
  videoId: string;
  timeout?: string;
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

const DEFAULT_BASE_URL = "https://api.synq.fm/v1";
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

function toFieldValue(value: string | JsonObject | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  return typeof value === "string" ? value : JSON.stringify(value);
}

/**
 * Typed client for the SYNQ Video API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SYNQ_API_KEY });
 * const video = await client.create({ userdata: { title: "Demo" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string): URL {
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
    return url;
  }

  /** `POST /video/create` — create a new video, optionally with metadata. */
  async create(params: CreateVideoParams = {}, options: RequestOptions = {}): Promise<VideoObject> {
    return this.request<VideoObject>("POST", "/video/create", {
      api_key: params.apiKey ?? this.apiKey,
      userdata: toFieldValue(params.userdata),
    }, options);
  }

  /** `POST /video/details` — return details about a video. */
  async details(params: VideoDetailsParams, options: RequestOptions = {}): Promise<VideoObject> {
    return this.request<VideoObject>("POST", "/video/details", {
      api_key: params.apiKey ?? this.apiKey,
      video_id: params.videoId,
    }, options);
  }

  /** `POST /video/query` — run a JavaScript filter over every video object. */
  async query(params: QueryVideosParams, options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request<JsonObject[]>("POST", "/video/query", {
      api_key: params.apiKey ?? this.apiKey,
      filter: params.filter,
    }, options);
  }

  /** `POST /video/stream` — stream and playback URLs for a video. */
  async stream(params: StreamVideoParams, options: RequestOptions = {}): Promise<StreamInformationObject> {
    return this.request<StreamInformationObject>("POST", "/video/stream", {
      api_key: params.apiKey ?? this.apiKey,
      video_id: params.videoId,
    }, options);
  }

  /** `POST /video/update` — update a video's metadata through JavaScript. */
  async update(params: UpdateVideoParams, options: RequestOptions = {}): Promise<VideoObject> {
    return this.request<VideoObject>("POST", "/video/update", {
      api_key: params.apiKey ?? this.apiKey,
      video_id: params.videoId,
      source: params.source,
    }, options);
  }

  /** `POST /video/upload` — parameters needed to upload a video file to S3. */
  async upload(params: UploadVideoParams, options: RequestOptions = {}): Promise<UploadParameterObject> {
    return this.request<UploadParameterObject>("POST", "/video/upload", {
      api_key: params.apiKey ?? this.apiKey,
      video_id: params.videoId,
    }, options);
  }

  /** `POST /video/uploader` — embeddable uploader widget URL. */
  async uploader(params: UploaderParams, options: RequestOptions = {}): Promise<UploaderInformationObject> {
    return this.request<UploaderInformationObject>("POST", "/video/uploader", {
      api_key: params.apiKey ?? this.apiKey,
      video_id: params.videoId,
      timeout: params.timeout,
    }, options);
  }

  private buildForm(fields: Record<string, string | undefined>): FormData {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) {
      if (value !== undefined && value !== null && value !== "") {
        form.set(key, value);
      }
    }
    return form;
  }

  private async request<T>(
    method: string,
    path: string,
    fields: Record<string, string | undefined>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: this.buildForm(fields),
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
