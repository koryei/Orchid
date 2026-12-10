/**
 * Zero-dependency TypeScript SDK for the Display & Video 360 API v4
 * (`apisguru-apis-googleapis.com-displayvideo-v4-openapi`).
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
  {
    method: "GET",
    path: "/download/{resourceName}",
    operationId: "displayvideo.media.download",
  },
  {
    method: "POST",
    path: "/media/{resourceName}",
    operationId: "displayvideo.media.upload",
  },
  {
    method: "GET",
    path: "/v4/{name}",
    operationId: "displayvideo.sdfdownloadtasks.operations.get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Media resource returned by the download and upload operations. */
export interface GoogleBytestreamMedia {
  readonly resourceName?: string;
}

/** Logical error model used by the long-running operation resource. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Record<string, unknown>[];
}

/** Long-running operation resource returned by `GET /v4/{name}`. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: Record<string, unknown>;
  readonly response?: Record<string, unknown>;
}

/** Google standard query parameters shared by every operation. */
export interface GoogleQueryParams {
  /** V1 error format (`"1"` or `"2"`). */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the calling project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier (max 40 characters). */
  quotaUser?: string;
  /** Legacy upload protocol for media (`"media"`, `"multipart"`). */
  uploadType?: string;
  /** Upload protocol for media (`"raw"`, `"multipart"`). */
  uploadProtocol?: string;
}

/** Parameters accepted by {@link OrchidClient.downloadMedia}. */
export interface DownloadMediaParams extends GoogleQueryParams {
  /** Name of the media that is being downloaded, e.g. `files/abc123`. */
  resourceName: string;
}

/** Payload accepted by the media upload operation. */
export type UploadBody = string | ArrayBuffer | Uint8Array;

/** Parameters accepted by {@link OrchidClient.uploadMedia}. */
export interface UploadMediaParams extends GoogleQueryParams {
  /** Name of the media resource being written, e.g. `files/abc123`. */
  resourceName: string;
  /** Raw bytes uploaded as `application/octet-stream`. */
  body?: UploadBody;
}

/** Parameters accepted by {@link OrchidClient.getOperation}. */
export interface GetOperationParams extends GoogleQueryParams {
  /** The name of the operation resource, e.g. `operations/12345`. */
  name: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth access token sent as the `access_token` query parameter. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://displayvideo.googleapis.com";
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

/**
 * Percent-encode a path parameter while preserving the `/` separators allowed
 * by Google resource names (`files/abc`), and rejecting traversal segments.
 */
export function encodeResourceName(value: string): string {
  if (value.length === 0) {
    throw new Error("Resource name must not be empty");
  }
  const normalized = value.replace(/^\/+/, "");
  if (normalized.split("/").some((segment) => segment === ".." || segment === ".")) {
    throw new Error("Path traversal segment rejected");
  }
  return normalized
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function toQuery(params: GoogleQueryParams): Record<string, QueryValue> {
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
    uploadType: params.uploadType,
    upload_protocol: params.uploadProtocol,
  };
}

function toBodyInit(body: UploadBody | undefined): BodyInit | undefined {
  if (body === undefined) {
    return undefined;
  }
  if (typeof body === "string" || body instanceof ArrayBuffer) {
    return body;
  }
  const copy = new ArrayBuffer(body.byteLength);
  new Uint8Array(copy).set(body);
  return copy;
}

/**
 * Typed client for the Display & Video 360 API v4.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const operation = await client.getOperation({ name: "operations/12345" });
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
    if (path.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /**
   * `GET /download/{resourceName}` — downloads media.
   *
   * Download is supported on the URI `/download/{resource_name=**}?alt=media`.
   */
  async downloadMedia(
    params: DownloadMediaParams,
    options: RequestOptions = {}
  ): Promise<GoogleBytestreamMedia> {
    const query = toQuery(params);
    return this.request<GoogleBytestreamMedia>(
      "GET",
      `/download/${encodeResourceName(params.resourceName)}`,
      { ...query, alt: params.alt ?? "media" },
      options
    );
  }

  /**
   * `POST /media/{resourceName}` — uploads media.
   *
   * Upload is supported on the URI `/upload/media/{resource_name=**}?upload_type=media`.
   */
  async uploadMedia(
    params: UploadMediaParams,
    options: RequestOptions = {}
  ): Promise<GoogleBytestreamMedia> {
    const query = toQuery(params);
    return this.request<GoogleBytestreamMedia>(
      "POST",
      `/media/${encodeResourceName(params.resourceName)}`,
      { ...query, uploadType: params.uploadType ?? "media" },
      options,
      { body: params.body, contentType: "application/octet-stream" }
    );
  }

  /**
   * `GET /v4/{name}` — gets the latest state of an asynchronous SDF download
   * task operation. Clients should poll this method every 30 seconds.
   */
  async getOperation(
    params: GetOperationParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "GET",
      `/v4/${encodeResourceName(params.name)}`,
      toQuery(params),
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    payload?: { body?: UploadBody; contentType?: string }
  ): Promise<T> {
    const url = this.buildUrl(path, {
      ...query,
      access_token: query.access_token ?? this.accessToken,
      key: query.key ?? this.apiKey,
    });
    const bodyInit = toBodyInit(payload?.body);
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
        if (bodyInit !== undefined && payload?.contentType) {
          headers.set("Content-Type", payload.contentType);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyInit,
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
