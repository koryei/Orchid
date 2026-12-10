/**
 * Zero-dependency TypeScript SDK for the Rapid Migration Assessment API
 * (`apisguru-apis-googleapis.com-rapidmigrationassessment-v1-openapi`).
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
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "rapidmigrationassessment.projects.locations.operations.delete",
  },
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "rapidmigrationassessment.projects.locations.operations.get",
  },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "rapidmigrationassessment.projects.locations.collectors.patch",
  },
  {
    method: "GET",
    path: "/v1/{name}/locations",
    operationId: "rapidmigrationassessment.projects.locations.list",
  },
  {
    method: "GET",
    path: "/v1/{name}/operations",
    operationId: "rapidmigrationassessment.projects.locations.operations.list",
  },
  {
    method: "POST",
    path: "/v1/{name}:cancel",
    operationId: "rapidmigrationassessment.projects.locations.operations.cancel",
  },
  {
    method: "POST",
    path: "/v1/{name}:pause",
    operationId: "rapidmigrationassessment.projects.locations.collectors.pause",
  },
  {
    method: "POST",
    path: "/v1/{name}:register",
    operationId: "rapidmigrationassessment.projects.locations.collectors.register",
  },
  {
    method: "POST",
    path: "/v1/{name}:resume",
    operationId: "rapidmigrationassessment.projects.locations.collectors.resume",
  },
  {
    method: "POST",
    path: "/v1/{parent}/annotations",
    operationId: "rapidmigrationassessment.projects.locations.annotations.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/collectors",
    operationId: "rapidmigrationassessment.projects.locations.collectors.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/collectors",
    operationId: "rapidmigrationassessment.projects.locations.collectors.create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter values keyed by the `{placeholder}` name used in the template. */
export type PathParams = Record<string, string>;

/** Query parameters shared by every Google Cloud discovery operation. */
export interface CommonParams {
  /** V1 error format (`1` or `2`), sent as `$.xgafv`. */
  xgafv?: "1" | "2";
  /** OAuth access token sent as a query parameter. */
  access_token?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the calling project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns the response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier for server-side quota accounting. */
  quotaUser?: string;
  /** Upload protocol for media requests. */
  upload_protocol?: string;
  /** Legacy upload protocol for media requests. */
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared in the OpenAPI document. */
  baseUrl?: string;
  /** API key forwarded as the `key` query parameter. */
  apiKey?: string;
  /** OAuth 2.0 bearer token forwarded in the `Authorization` header. */
  accessToken?: string;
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

/** A resource that represents a Google Cloud location. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: Record<string, unknown>;
}

/** The response message for `Locations.ListLocations`. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** The `Status` type defines a logical error model (gRPC status). */
export interface Status {
  code?: number;
  message?: string;
  details?: Record<string, unknown>[];
}

/** This resource represents a long-running operation. */
export interface Operation {
  name?: string;
  metadata?: Record<string, unknown>;
  done?: boolean;
  error?: Status;
  response?: Record<string, unknown>;
}

/** The response message for `Operations.ListOperations`. */
export interface ListOperationsResponse {
  operations?: Operation[];
  nextPageToken?: string;
}

/** A generic empty message. */
export type Empty = Record<string, unknown>;

/** The request message for `Operations.CancelOperation`. */
export type CancelOperationRequest = Record<string, unknown>;

/** State of a Collector. */
export type CollectorState =
  | "STATE_UNSPECIFIED"
  | "STATE_INITIALIZING"
  | "STATE_READY_TO_USE"
  | "STATE_REGISTERED"
  | "STATE_ACTIVE"
  | "STATE_PAUSED"
  | "STATE_DELETING"
  | "STATE_DECOMMISSIONED"
  | "STATE_ERROR";

/** Message describing a MC Source of type Guest OS Scan. */
export interface GuestOsScan {
  coreSource?: string;
}

/** Message describing a MC Source of type VSphere Scan. */
export interface VSphereScan {
  coreSource?: string;
}

/** Message describing Collector object. */
export interface Collector {
  name?: string;
  displayName?: string;
  description?: string;
  collectionDays?: number;
  expectedAssetCount?: string;
  eulaUri?: string;
  serviceAccount?: string;
  labels?: Record<string, string>;
  guestOsScan?: GuestOsScan;
  vsphereScan?: VSphereScan;
  bucket?: string;
  clientVersion?: string;
  createTime?: string;
  updateTime?: string;
  state?: CollectorState;
}

/** Message for response to listing Collectors. */
export interface ListCollectorsResponse {
  collectors?: Collector[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Type of an annotation. */
export type AnnotationType = "TYPE_UNSPECIFIED" | "TYPE_LEGACY_EXPORT_CONSENT" | "TYPE_QWIKLAB";

/** Message describing an Annotation. */
export interface Annotation {
  name?: string;
  type?: AnnotationType;
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
}

/** Message for pausing a Collector. */
export interface PauseCollectorRequest {
  requestId?: string;
}

/** Message for registering a Collector. */
export interface RegisterCollectorRequest {
  requestId?: string;
}

/** Message for resuming a Collector. */
export interface ResumeCollectorRequest {
  requestId?: string;
}

/** Parameters for `GET /v1/{name}/locations`. */
export interface ListLocationsParams extends CommonParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters for `GET /v1/{name}/operations`. */
export interface ListOperationsParams extends CommonParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters for `GET /v1/{parent}/collectors`. */
export interface ListCollectorsParams extends CommonParams {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters carrying an optional idempotency key. */
export interface RequestIdParams extends CommonParams {
  requestId?: string;
}

/** Parameters for `PATCH /v1/{name}`. */
export interface PatchCollectorParams extends RequestIdParams {
  updateMask?: string;
}

/** Parameters for `POST /v1/{parent}/collectors`. */
export interface CreateCollectorParams extends RequestIdParams {
  collectorId?: string;
}

const DEFAULT_BASE_URL = "https://rapidmigrationassessment.googleapis.com";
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
    return {};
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

function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

function commonQuery(params: CommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.access_token,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauth_token,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.upload_protocol,
    uploadType: params.uploadType,
  };
}

/**
 * Encode one path segment.
 *
 * Dot segments are rejected: the WHATWG `URL` parser normalises `..` and also
 * its percent-encoded spellings (`.%2E`, `%2E.`, `%2E%2E`), so a hostile
 * parameter such as `../../admin` would otherwise escape the base path.
 */
function encodeSegment(segment: string): string {
  if (segment === "." || segment === "..") {
    throw new Error(`Path traversal segment rejected: ${segment}`);
  }
  return encodeURIComponent(segment);
}

/**
 * Expand `{placeholder}` tokens of a path template.
 *
 * Each value is encoded segment by segment, so resource names containing `/`
 * (for example `projects/demo/locations/us`) keep their hierarchy intact.
 */
export function expandPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return value.split("/").map(encodeSegment).join("/");
  });
}

/**
 * Typed client for the Rapid Migration Assessment API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const collectors = await client.listCollectors("projects/demo/locations/us");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint template. */
  buildUrl(
    path: string,
    pathParams: PathParams = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const expanded = expandPath(path.startsWith("/") ? path : `/${path}`, pathParams);
    const url = new URL(`${base}${expanded}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** `DELETE /v1/{name}` - deletes a long-running operation. */
  async deleteOperation(
    name: string,
    params: RequestIdParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      "/v1/{name}",
      { name },
      { ...commonQuery(params), requestId: params.requestId },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}` - gets the latest state of a long-running operation. */
  async getOperation(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "GET",
      "/v1/{name}",
      { name },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `PATCH /v1/{name}` - updates the parameters of a single Collector. */
  async patchCollector(
    name: string,
    collector: Collector,
    params: PatchCollectorParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "PATCH",
      "/v1/{name}",
      { name },
      { ...commonQuery(params), requestId: params.requestId, updateMask: params.updateMask },
      collector,
      options
    );
  }

  /** `GET /v1/{name}/locations` - lists the supported locations of the service. */
  async listLocations(
    name: string,
    params: ListLocationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(
      "GET",
      "/v1/{name}/locations",
      { name },
      {
        ...commonQuery(params),
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/operations` - lists operations matching a filter. */
  async listOperations(
    name: string,
    params: ListOperationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      "/v1/{name}/operations",
      { name },
      {
        ...commonQuery(params),
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` - starts asynchronous cancellation of an operation. */
  async cancelOperation(
    name: string,
    body: CancelOperationRequest = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{name}:cancel", { name }, {}, body, options);
  }

  /** `POST /v1/{name}:pause` - pauses the given collector. */
  async pauseCollector(
    name: string,
    body: PauseCollectorRequest = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:pause", { name }, {}, body, options);
  }

  /** `POST /v1/{name}:register` - registers the given collector. */
  async registerCollector(
    name: string,
    body: RegisterCollectorRequest = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:register", { name }, {}, body, options);
  }

  /** `POST /v1/{name}:resume` - resumes the given collector. */
  async resumeCollector(
    name: string,
    body: ResumeCollectorRequest = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:resume", { name }, {}, body, options);
  }

  /** `POST /v1/{parent}/annotations` - creates an Annotation. */
  async createAnnotation(
    parent: string,
    annotation: Annotation,
    params: RequestIdParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{parent}/annotations",
      { parent },
      { ...commonQuery(params), requestId: params.requestId },
      annotation,
      options
    );
  }

  /** `GET /v1/{parent}/collectors` - lists Collectors in a project and location. */
  async listCollectors(
    parent: string,
    params: ListCollectorsParams = {},
    options: RequestOptions = {}
  ): Promise<ListCollectorsResponse> {
    return this.request<ListCollectorsResponse>(
      "GET",
      "/v1/{parent}/collectors",
      { parent },
      {
        ...commonQuery(params),
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/collectors` - creates a Collector. */
  async createCollector(
    parent: string,
    collector: Collector,
    params: CreateCollectorParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{parent}/collectors",
      { parent },
      { ...commonQuery(params), collectorId: params.collectorId, requestId: params.requestId },
      collector,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: PathParams,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, {
      ...query,
      key: query.key ?? this.apiKey,
    });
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
