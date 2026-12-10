/**
 * Zero-dependency TypeScript SDK for the Cloud Storage for Firebase API
 * (`apisguru-apis-googleapis.com-firebasestorage-v1beta-openapi`).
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
  { method: "POST", path: "/v1beta/{bucket}:addFirebase", operationId: "firebasestorage.projects.buckets.addFirebase" },
  {
    method: "POST",
    path: "/v1beta/{bucket}:removeFirebase",
    operationId: "firebasestorage.projects.buckets.removeFirebase",
  },
  { method: "GET", path: "/v1beta/{name}", operationId: "firebasestorage.projects.buckets.get" },
  { method: "GET", path: "/v1beta/{parent}/buckets", operationId: "firebasestorage.projects.buckets.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A storage bucket and its relation to a parent Firebase project. */
export interface Bucket {
  /** Output only. Resource name of the bucket. */
  readonly name?: string;
}

/** The response returned by `ListBuckets`. */
export interface ListBucketsResponse {
  readonly buckets?: readonly Bucket[];
  readonly nextPageToken?: string;
}

/** A generic empty message. */
export interface Empty {
  readonly [field: string]: never;
}

/** The request used to link a Google Cloud Storage bucket to a Firebase project. */
export interface AddFirebaseRequest {
  readonly [field: string]: never;
}

/** The request used to unlink a Google Cloud Storage bucket from a Firebase project. */
export interface RemoveFirebaseRequest {
  readonly [field: string]: never;
}

/** Query parameters shared by every operation of the API. */
export interface CommonParams {
  /** V1 error format. */
  dollarXgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSON-P callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for the request. */
  quotaUser?: string;
  /** Upload protocol for media (e.g. "raw", "multipart"). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (e.g. "media", "multipart"). */
  uploadType?: string;
}

/** Parameters accepted by {@link FirebaseStorageClient.listBuckets}. */
export interface ListBucketsParams extends CommonParams {
  /** The maximum number of buckets to return. */
  pageSize?: number;
  /** A page token received from a previous `ListBuckets` call. */
  pageToken?: string;
}

/** Constructor options for {@link FirebaseStorageClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://firebasestorage.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode a resource-name path parameter, preserving `/` separators. */
function encodePathValue(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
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

function commonQuery(params: CommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.dollarXgafv,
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
 * Typed client for the Cloud Storage for Firebase API.
 *
 * @example
 * const client = new FirebaseStorageClient();
 * const bucket = await client.getBucket("projects/demo/buckets/assets");
 */
export class FirebaseStorageClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    const url = new URL(`${base}${relative}`);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1beta/{name}` — gets a single linked storage bucket. */
  async getBucket(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<Bucket> {
    return this.request<Bucket>("GET", `/v1beta/${encodePathValue(name)}`, commonQuery(params), undefined, options);
  }

  /** `GET /v1beta/{parent}/buckets` — lists the linked storage buckets for a project. */
  async listBuckets(
    parent: string,
    params: ListBucketsParams = {},
    options: RequestOptions = {}
  ): Promise<ListBucketsResponse> {
    return this.request<ListBucketsResponse>(
      "GET",
      `/v1beta/${encodePathValue(parent)}/buckets`,
      { ...commonQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1beta/{bucket}:addFirebase` — links a bucket to a Firebase project. */
  async addFirebase(
    bucket: string,
    body: AddFirebaseRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Bucket> {
    return this.request<Bucket>("POST", `/v1beta/${encodePathValue(bucket)}:addFirebase`, commonQuery(params), body, options);
  }

  /** `POST /v1beta/{bucket}:removeFirebase` — unlinks a bucket from a Firebase project. */
  async removeFirebase(
    bucket: string,
    body: RemoveFirebaseRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "POST",
      `/v1beta/${encodePathValue(bucket)}:removeFirebase`,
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

/** Convenience factory mirroring `new FirebaseStorageClient(options)`. */
export function createClient(options: ClientOptions = {}): FirebaseStorageClient {
  return new FirebaseStorageClient(options);
}
