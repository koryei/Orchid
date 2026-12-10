/**
 * Zero-dependency TypeScript SDK for AWS Elemental MediaPackage
 * (`apisguru-apis-amazonaws.com-mediapackage-2017-10-12-openapi`).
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
  { method: "PUT", path: "/channels/{id}/configure_logs", operationId: "ConfigureLogs" },
  { method: "POST", path: "/channels", operationId: "CreateChannel" },
  { method: "GET", path: "/channels", operationId: "ListChannels" },
  { method: "POST", path: "/harvest_jobs", operationId: "CreateHarvestJob" },
  { method: "GET", path: "/harvest_jobs", operationId: "ListHarvestJobs" },
  { method: "POST", path: "/origin_endpoints", operationId: "CreateOriginEndpoint" },
  { method: "GET", path: "/origin_endpoints", operationId: "ListOriginEndpoints" },
  { method: "DELETE", path: "/channels/{id}", operationId: "DeleteChannel" },
  { method: "GET", path: "/channels/{id}", operationId: "DescribeChannel" },
  { method: "PUT", path: "/channels/{id}", operationId: "UpdateChannel" },
  { method: "DELETE", path: "/origin_endpoints/{id}", operationId: "DeleteOriginEndpoint" },
  { method: "GET", path: "/origin_endpoints/{id}", operationId: "DescribeOriginEndpoint" },
  { method: "PUT", path: "/origin_endpoints/{id}", operationId: "UpdateOriginEndpoint" },
  { method: "GET", path: "/harvest_jobs/{id}", operationId: "DescribeHarvestJob" },
  { method: "GET", path: "/tags/{resource-arn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resource-arn}", operationId: "TagResource" },
  { method: "PUT", path: "/channels/{id}/credentials", operationId: "RotateChannelCredentials" },
  { method: "PUT", path: "/channels/{id}/ingest_endpoints/{ingest_endpoint_id}/credentials", operationId: "RotateIngestEndpointCredentials" },
  { method: "DELETE", path: "/tags/{resource-arn}#tagKeys", operationId: "UntagResource" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number | boolean)[];

/** Arbitrary JSON request body. */
export type JsonBody = Record<string, unknown>;

/** Resolved JSON payload; AWS responses may be objects or empty. */
export type JsonPayload = Record<string, unknown>;

/** Supplies an `Authorization` header (AWS Signature V4 or a static token). */
export type AuthProvider = () => Promise<string | undefined> | string | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://mediapackage.<region>.amazonaws.com`. */
  baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  region?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Static `Authorization` header value or a provider callback. */
  auth?: string | AuthProvider;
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

/** Query parameters shared by every MediaPackage list operation. */
export interface PaginationParams {
  maxResults?: number;
  nextToken?: string;
  MaxResults?: string;
  NextToken?: string;
}

/** Query parameters of `ListHarvestJobs`. */
export interface ListHarvestJobsParams extends PaginationParams {
  includeChannelId?: string;
  includeStatus?: string;
}

/** Query parameters of `ListOriginEndpoints`. */
export interface ListOriginEndpointsParams extends PaginationParams {
  channelId?: string;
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

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string): string {
  if (/[\r\n]/.test(value) || value.includes("..")) {
    throw new Error(`Unsafe path parameter: ${value}`);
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
 * Typed client for AWS Elemental MediaPackage.
 *
 * @example
 * const client = new OrchidClient({ region: "eu-west-1", auth: signV4 });
 * const channels = await client.listChannels();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly auth: string | AuthProvider | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? `https://mediapackage.${region}.amazonaws.com`;
    this.headers = options.headers ?? {};
    this.auth = options.auth;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * A `#fragment` suffix in the OpenAPI path key (for example
   * `/tags/{resource-arn}#tagKeys`) is dropped before the URL is built.
   */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const template = path.split("#")[0] ?? path;
    const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `PUT /channels/{id}/configure_logs` — configure ingress/egress log subscription. */
  configureLogs(id: string, body: JsonBody, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.request<JsonPayload>("PUT", "/channels/{id}/configure_logs", { id }, {}, body, options);
  }

  /** `POST /channels` — create a Channel. */
  createChannel(body: JsonBody, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.request<JsonPayload>("POST", "/channels", {}, {}, body, options);
  }

  /** `GET /channels` — list Channels. */
  listChannels(params: PaginationParams = {}, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.request<JsonPayload>("GET", "/channels", {}, { ...params }, undefined, options);
  }

  /** `POST /harvest_jobs` — create a HarvestJob. */
  createHarvestJob(body: JsonBody, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.request<JsonPayload>("POST", "/harvest_jobs", {}, {}, body, options);
  }

  /** `GET /harvest_jobs` — list HarvestJobs. */
  listHarvestJobs(params: ListHarvestJobsParams = {}, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.request<JsonPayload>("GET", "/harvest_jobs", {}, { ...params }, undefined, options);
  }

  /** `POST /origin_endpoints` — create an OriginEndpoint. */
  createOriginEndpoint(body: JsonBody, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.request<JsonPayload>("POST", "/origin_endpoints", {}, {}, body, options);
  }

  /** `GET /origin_endpoints` — list OriginEndpoints. */
  listOriginEndpoints(params: ListOriginEndpointsParams = {}, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.request<JsonPayload>("GET", "/origin_endpoints", {}, { ...params }, undefined, options);
  }

  /** `DELETE /channels/{id}` — delete a Channel. */
  deleteChannel(id: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.request<JsonPayload>("DELETE", "/channels/{id}", { id }, {}, undefined, options);
  }

  /** `GET /channels/{id}` — describe a Channel. */
  describeChannel(id: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.request<JsonPayload>("GET", "/channels/{id}", { id }, {}, undefined, options);
  }

  /** `PUT /channels/{id}` — update a Channel. */
  updateChannel(id: string, body: JsonBody, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.request<JsonPayload>("PUT", "/channels/{id}", { id }, {}, body, options);
  }

  /** `DELETE /origin_endpoints/{id}` — delete an OriginEndpoint. */
  deleteOriginEndpoint(id: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.request<JsonPayload>("DELETE", "/origin_endpoints/{id}", { id }, {}, undefined, options);
  }

  /** `GET /origin_endpoints/{id}` — describe an OriginEndpoint. */
  describeOriginEndpoint(id: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.request<JsonPayload>("GET", "/origin_endpoints/{id}", { id }, {}, undefined, options);
  }

  /** `PUT /origin_endpoints/{id}` — update an OriginEndpoint. */
  updateOriginEndpoint(id: string, body: JsonBody, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.request<JsonPayload>("PUT", "/origin_endpoints/{id}", { id }, {}, body, options);
  }

  /** `GET /harvest_jobs/{id}` — describe a HarvestJob. */
  describeHarvestJob(id: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.request<JsonPayload>("GET", "/harvest_jobs/{id}", { id }, {}, undefined, options);
  }

  /** `GET /tags/{resource-arn}` — list tags for a resource. */
  listTagsForResource(resourceArn: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.request<JsonPayload>("GET", "/tags/{resource-arn}", { "resource-arn": resourceArn }, {}, undefined, options);
  }

  /** `POST /tags/{resource-arn}` — tag a resource. */
  tagResource(resourceArn: string, body: JsonBody, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.request<JsonPayload>("POST", "/tags/{resource-arn}", { "resource-arn": resourceArn }, {}, body, options);
  }

  /** `PUT /channels/{id}/credentials` — rotate the first IngestEndpoint credentials (deprecated upstream). */
  rotateChannelCredentials(id: string, options: RequestOptions = {}): Promise<JsonPayload> {
    return this.request<JsonPayload>("PUT", "/channels/{id}/credentials", { id }, {}, undefined, options);
  }

  /** `PUT /channels/{id}/ingest_endpoints/{ingest_endpoint_id}/credentials` — rotate IngestEndpoint credentials. */
  rotateIngestEndpointCredentials(
    id: string,
    ingestEndpointId: string,
    options: RequestOptions = {}
  ): Promise<JsonPayload> {
    return this.request<JsonPayload>(
      "PUT",
      "/channels/{id}/ingest_endpoints/{ingest_endpoint_id}/credentials",
      { id, ingest_endpoint_id: ingestEndpointId },
      {},
      undefined,
      options
    );
  }

  /** `DELETE /tags/{resource-arn}#tagKeys` — remove the given tag keys from a resource. */
  untagResource(resourceArn: string, tagKeys: readonly string[], options: RequestOptions = {}): Promise<JsonPayload> {
    return this.request<JsonPayload>(
      "DELETE",
      "/tags/{resource-arn}#tagKeys",
      { "resource-arn": resourceArn },
      { tagKeys },
      undefined,
      options
    );
  }

  private async resolveAuth(): Promise<string | undefined> {
    if (typeof this.auth === "function") {
      return this.auth();
    }
    return this.auth;
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: JsonBody | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        const auth = await this.resolveAuth();
        if (auth) {
          headers.set("Authorization", sanitizeHeaderValue(auth));
        }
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
