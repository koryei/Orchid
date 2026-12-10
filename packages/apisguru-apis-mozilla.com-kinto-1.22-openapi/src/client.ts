/**
 * Zero-dependency TypeScript SDK for the Mozilla Remote Settings (Kinto) API
 * (`apisguru-apis-mozilla.com-kinto-1.22-openapi`).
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
  { method: "GET", path: "/", operationId: "server_info" },
  { method: "GET", path: "/__api__", operationId: "get_openapi_spec" },
  { method: "GET", path: "/__heartbeat__", operationId: "__heartbeat__" },
  { method: "GET", path: "/__lbheartbeat__", operationId: "__lbheartbeat__" },
  { method: "GET", path: "/__version__", operationId: "__version__" },
  { method: "POST", path: "/batch", operationId: "batch" },
  { method: "GET", path: "/buckets", operationId: "get_buckets" },
  { method: "GET", path: "/buckets/monitor/collections/changes/records", operationId: "get_changess" },
  { method: "GET", path: "/buckets/{bid}/collections/{cid}/changeset", operationId: "get_collection-changeset" },
  { method: "GET", path: "/buckets/{bucket_id}/collections", operationId: "get_collections" },
  { method: "GET", path: "/buckets/{bucket_id}/collections/{collection_id}/records", operationId: "get_records" },
  { method: "GET", path: "/buckets/{bucket_id}/collections/{collection_id}/records/{id}", operationId: "get_record" },
  {
    method: "DELETE",
    path: "/buckets/{bucket_id}/collections/{collection_id}/records/{id}/attachment",
    operationId: "delete_attachment",
  },
  {
    method: "POST",
    path: "/buckets/{bucket_id}/collections/{collection_id}/records/{id}/attachment",
    operationId: "create_attachment",
  },
  { method: "GET", path: "/buckets/{bucket_id}/collections/{id}", operationId: "get_collection" },
  { method: "GET", path: "/buckets/{bucket_id}/groups", operationId: "get_groups" },
  { method: "GET", path: "/buckets/{bucket_id}/groups/{id}", operationId: "get_group" },
  { method: "GET", path: "/buckets/{id}", operationId: "get_bucket" },
  { method: "GET", path: "/contribute.json", operationId: "contribute" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters shared by every Kinto list endpoint. */
export interface ListParams {
  _limit?: number;
  _sort?: string | readonly string[];
  _token?: string;
  _since?: number;
  _to?: number;
  _before?: number;
  _fields?: string | readonly string[];
  id?: string;
  last_modified?: number;
  ifMatch?: string;
  ifNoneMatch?: string;
}

/** Extra parameters accepted by the collection changeset endpoint. */
export interface ChangesetParams {
  _since?: string;
  _expected: string;
  _limit?: number;
  bucket?: string;
  collection?: string;
}

/** A single request instruction inside a `POST /batch` payload. */
export interface BatchRequest {
  path: string;
  method?: "GET" | "HEAD" | "DELETE" | "TRACE" | "POST" | "PUT" | "PATCH";
  headers?: Record<string, unknown>;
  body?: Record<string, unknown>;
}

/** Body sent to `POST /batch`. */
export interface BatchPayload {
  requests: readonly BatchRequest[];
  defaults?: Partial<BatchRequest>;
}

/** One response entry returned by `POST /batch`. */
export interface BatchResponse {
  status: number;
  path: string;
  headers?: Record<string, unknown>;
  body?: Record<string, unknown>;
}

/** Envelope returned by `POST /batch`. */
export interface BatchResponseBody {
  responses: readonly BatchResponse[];
}

/** Kinto error envelope. */
export interface KintoErrorBody {
  code: number;
  errno: number;
  error: string;
  info?: string;
  message?: string;
  details?: unknown;
}

/** A Kinto object envelope (`data` + optional `permissions`). */
export interface ObjectEnvelope<T = Record<string, unknown>> {
  data: T;
  permissions?: Record<string, readonly string[]>;
}

/** A Kinto list envelope. */
export interface ListEnvelope<T = Record<string, unknown>> {
  data?: readonly T[];
}

/** Constructor options for {@link OrchidClient}. */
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

const DEFAULT_BASE_URL = "https://firefox.settings.services.mozilla.com/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SEGMENT_SAFE = /^[A-Za-z0-9._~-]+$/;

/** Encode one path segment, rejecting traversal sequences. */
function segment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return SEGMENT_SAFE.test(value) ? value : encodeURIComponent(value);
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

function normalizeList(value: string | readonly string[] | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  return typeof value === "string" ? value : value.join(",");
}

function listQuery(params: ListParams = {}): Record<string, QueryValue> {
  return {
    _limit: params._limit,
    _sort: normalizeList(params._sort),
    _token: params._token,
    _since: params._since,
    _to: params._to,
    _before: params._before,
    _fields: normalizeList(params._fields),
    id: params.id,
    last_modified: params.last_modified,
  };
}

function conditionalHeaders(params: ListParams = {}): Record<string, string> {
  const headers: Record<string, string> = {};
  if (params.ifMatch !== undefined) {
    headers["If-Match"] = params.ifMatch;
  }
  if (params.ifNoneMatch !== undefined) {
    headers["If-None-Match"] = params.ifNoneMatch;
  }
  return headers;
}

/**
 * Typed client for the Mozilla Remote Settings (Kinto) API.
 *
 * @example
 * const client = new OrchidClient();
 * const buckets = await client.getBuckets({ _limit: 10 });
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

  /** Low-level JSON request used by every typed method. */
  async request<T>(
    method: string,
    path: string,
    options: {
      query?: Record<string, QueryValue>;
      headers?: Record<string, string>;
      body?: unknown;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const url = this.buildUrl(path, options.query);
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        if (response.status === 304) {
          return undefined as T;
        }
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

  /** `GET /` — information about the running instance. */
  serverInfo(options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request("GET", "/", { signal: options.signal });
  }

  /** `GET /__api__` — OpenAPI description of the running instance. */
  getOpenapiSpec(options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request("GET", "/__api__", { signal: options.signal });
  }

  /** `GET /__heartbeat__` — server health probe. */
  heartbeat(options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request("GET", "/__heartbeat__", { signal: options.signal });
  }

  /** `GET /__lbheartbeat__` — load-balancer reachability probe. */
  lbHeartbeat(options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request("GET", "/__lbheartbeat__", { signal: options.signal });
  }

  /** `GET /__version__` — running instance version information. */
  getVersion(options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request("GET", "/__version__", { signal: options.signal });
  }

  /** `GET /contribute.json` — open source contributing information. */
  contribute(options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request("GET", "/contribute.json", { signal: options.signal });
  }

  /** `POST /batch` — execute several operations in one request. */
  batch(payload: BatchPayload, options: RequestOptions = {}): Promise<BatchResponseBody> {
    return this.request("POST", "/batch", { body: payload, signal: options.signal });
  }

  /** `GET /buckets` — list buckets. */
  getBuckets(params: ListParams = {}, options: RequestOptions = {}): Promise<ListEnvelope> {
    return this.request("GET", "/buckets", {
      query: listQuery(params),
      headers: conditionalHeaders(params),
      signal: options.signal,
    });
  }

  /** `GET /buckets/monitor/collections/changes/records` — list change records. */
  getChangess(params: ListParams = {}, options: RequestOptions = {}): Promise<ListEnvelope> {
    return this.request("GET", "/buckets/monitor/collections/changes/records", {
      query: listQuery(params),
      headers: conditionalHeaders(params),
      signal: options.signal,
    });
  }

  /** `GET /buckets/{bid}/collections/{cid}/changeset` — collection changeset. */
  getCollectionChangeset(
    bid: string,
    cid: string,
    params: ChangesetParams,
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.request("GET", `/buckets/${segment(bid)}/collections/${segment(cid)}/changeset`, {
      query: {
        _since: params._since,
        _expected: params._expected,
        _limit: params._limit,
        bucket: params.bucket,
        collection: params.collection,
      },
      signal: options.signal,
    });
  }

  /** `GET /buckets/{bucket_id}/collections` — list collections of a bucket. */
  getCollections(bucketId: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListEnvelope> {
    return this.request("GET", `/buckets/${segment(bucketId)}/collections`, {
      query: listQuery(params),
      headers: conditionalHeaders(params),
      signal: options.signal,
    });
  }

  /** `GET /buckets/{bucket_id}/collections/{collection_id}/records` — list records. */
  getRecords(
    bucketId: string,
    collectionId: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListEnvelope> {
    return this.request("GET", `/buckets/${segment(bucketId)}/collections/${segment(collectionId)}/records`, {
      query: listQuery(params),
      headers: conditionalHeaders(params),
      signal: options.signal,
    });
  }

  /** `GET /buckets/{bucket_id}/collections/{collection_id}/records/{id}` — one record. */
  getRecord(
    bucketId: string,
    collectionId: string,
    id: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ObjectEnvelope> {
    return this.request(
      "GET",
      `/buckets/${segment(bucketId)}/collections/${segment(collectionId)}/records/${segment(id)}`,
      {
        query: { _fields: normalizeList(params._fields) },
        headers: conditionalHeaders(params),
        signal: options.signal,
      }
    );
  }

  /** `DELETE /buckets/{bucket_id}/collections/{collection_id}/records/{id}/attachment` — delete attachment. */
  deleteAttachment(
    bucketId: string,
    collectionId: string,
    id: string,
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.request(
      "DELETE",
      `/buckets/${segment(bucketId)}/collections/${segment(collectionId)}/records/${segment(id)}/attachment`,
      { signal: options.signal }
    );
  }

  /** `POST /buckets/{bucket_id}/collections/{collection_id}/records/{id}/attachment` — upload attachment. */
  createAttachment(
    bucketId: string,
    collectionId: string,
    id: string,
    body: Record<string, unknown> = {},
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.request(
      "POST",
      `/buckets/${segment(bucketId)}/collections/${segment(collectionId)}/records/${segment(id)}/attachment`,
      { body, signal: options.signal }
    );
  }

  /** `GET /buckets/{bucket_id}/collections/{id}` — one collection. */
  getCollection(
    bucketId: string,
    id: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ObjectEnvelope> {
    return this.request("GET", `/buckets/${segment(bucketId)}/collections/${segment(id)}`, {
      query: { _fields: normalizeList(params._fields) },
      headers: conditionalHeaders(params),
      signal: options.signal,
    });
  }

  /** `GET /buckets/{bucket_id}/groups` — list groups of a bucket. */
  getGroups(bucketId: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListEnvelope> {
    return this.request("GET", `/buckets/${segment(bucketId)}/groups`, {
      query: listQuery(params),
      headers: conditionalHeaders(params),
      signal: options.signal,
    });
  }

  /** `GET /buckets/{bucket_id}/groups/{id}` — one group. */
  getGroup(
    bucketId: string,
    id: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ObjectEnvelope> {
    return this.request("GET", `/buckets/${segment(bucketId)}/groups/${segment(id)}`, {
      query: { _fields: normalizeList(params._fields) },
      headers: conditionalHeaders(params),
      signal: options.signal,
    });
  }

  /** `GET /buckets/{id}` — one bucket. */
  getBucket(id: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ObjectEnvelope> {
    return this.request("GET", `/buckets/${segment(id)}`, {
      query: { _fields: normalizeList(params._fields) },
      headers: conditionalHeaders(params),
      signal: options.signal,
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
