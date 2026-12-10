/**
 * Zero-dependency TypeScript SDK for the Cloud Memorystore for Memcached API
 * (`apisguru-apis-googleapis.com-memcache-v1beta2-openapi`).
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
  { method: "POST", path: "/v1beta2/{instance}:applySoftwareUpdate", operationId: "memcache.projects.locations.instances.applySoftwareUpdate" },
  { method: "POST", path: "/v1beta2/{instance}:rescheduleMaintenance", operationId: "memcache.projects.locations.instances.rescheduleMaintenance" },
  { method: "DELETE", path: "/v1beta2/{name}", operationId: "memcache.projects.locations.operations.delete" },
  { method: "GET", path: "/v1beta2/{name}", operationId: "memcache.projects.locations.operations.get" },
  { method: "PATCH", path: "/v1beta2/{name}", operationId: "memcache.projects.locations.instances.patch" },
  { method: "GET", path: "/v1beta2/{name}/locations", operationId: "memcache.projects.locations.list" },
  { method: "GET", path: "/v1beta2/{name}/operations", operationId: "memcache.projects.locations.operations.list" },
  { method: "POST", path: "/v1beta2/{name}:applyParameters", operationId: "memcache.projects.locations.instances.applyParameters" },
  { method: "POST", path: "/v1beta2/{name}:cancel", operationId: "memcache.projects.locations.operations.cancel" },
  { method: "PATCH", path: "/v1beta2/{name}:updateParameters", operationId: "memcache.projects.locations.instances.updateParameters" },
  { method: "POST", path: "/v1beta2/{name}:upgrade", operationId: "memcache.projects.locations.instances.upgrade" },
  { method: "GET", path: "/v1beta2/{parent}/instances", operationId: "memcache.projects.locations.instances.list" },
  { method: "POST", path: "/v1beta2/{parent}/instances", operationId: "memcache.projects.locations.instances.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object used for free-form protocol fields. */
export type JsonObject = Record<string, unknown>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** OAuth 2.0 access token sent as the `access_token` query parameter. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectible fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** `Status` defines a logical error model (google.rpc.Status). */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** A long-running operation resource. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: JsonObject;
  readonly response?: JsonObject;
  readonly error?: Status;
}

/** A resource that represents a Google Cloud location. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly metadata?: JsonObject;
}

/** Response message for Locations.ListLocations. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** Response message for Operations.ListOperations. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** User defined parameters applied to the memcached process. */
export interface MemcacheParameters {
  readonly id?: string;
  readonly params?: Record<string, string>;
}

/** Configuration for a Memcached node. */
export interface NodeConfig {
  readonly cpuCount?: number;
  readonly memorySizeMb?: number;
}

/** A Memcached node of an instance. */
export interface Node {
  readonly nodeId?: string;
  readonly host?: string;
  readonly port?: number;
  readonly zone?: string;
  readonly state?: string;
  readonly memcacheVersion?: string;
  readonly memcacheFullVersion?: string;
  readonly updateAvailable?: boolean;
  readonly parameters?: MemcacheParameters;
}

/** A Memorystore for Memcached instance. */
export interface Instance {
  readonly name?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly authorizedNetwork?: string;
  readonly zones?: readonly string[];
  readonly nodeCount?: number;
  readonly nodeConfig?: NodeConfig;
  readonly parameters?: MemcacheParameters;
  readonly memcacheVersion?: string;
  readonly memcacheFullVersion?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly state?: string;
  readonly memcacheNodes?: readonly Node[];
  readonly discoveryEndpoint?: string;
  readonly updateAvailable?: boolean;
  readonly reservedIpRangeId?: readonly string[];
  readonly instanceMessages?: readonly JsonObject[];
  readonly maintenancePolicy?: JsonObject;
  readonly maintenanceSchedule?: JsonObject;
}

/** Response for ListInstances. */
export interface ListInstancesResponse {
  readonly resources?: readonly Instance[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Request for ApplyParameters. */
export interface ApplyParametersRequest {
  readonly nodeIds?: readonly string[];
  readonly applyAll?: boolean;
}

/** Request for ApplySoftwareUpdate. */
export interface ApplySoftwareUpdateRequest {
  readonly nodeIds?: readonly string[];
  readonly applyAll?: boolean;
}

/** Request for UpdateParameters. */
export interface UpdateParametersRequest {
  readonly parameters?: MemcacheParameters;
  readonly updateMask?: string;
}

/** Request for RescheduleMaintenance. */
export interface RescheduleMaintenanceRequest {
  readonly rescheduleType?: string;
  readonly scheduleTime?: string;
}

/** Request for UpgradeInstance. */
export interface UpgradeInstanceRequest {
  readonly memcacheVersion?: string;
}

/** Common Google API query parameters supported on every call. */
export interface GoogleQueryParams {
  /** V1 error format: "1" or "2". */
  xgafv?: string;
  /** Data format for response: json, media or proto. */
  alt?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for the request. */
  quotaUser?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
  /** Upload protocol for media. */
  uploadProtocol?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** API key overriding the client key. */
  key?: string;
  /** Access token overriding the client token. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://memcache.googleapis.com";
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
 * Expand `{param}` placeholders in an OpenAPI path template.
 * Each slash-separated segment is percent-encoded; `..` segments are rejected.
 */
export function expandPath(template: string, params: Record<string, string>): string {
  const expanded = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return value
      .split("/")
      .map((segment) => {
        if (segment === ".." || segment === ".") {
          throw new Error(`Illegal path segment in ${key}: ${segment}`);
        }
        return encodeURIComponent(segment);
      })
      .join("/");
  });
  if (expanded.includes("{") || expanded.includes("}")) {
    throw new Error(`Unresolved path template: ${expanded}`);
  }
  return expanded;
}

/**
 * Typed client for the Cloud Memorystore for Memcached API.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const instances = await client.listInstances("projects/p/locations/us-central1");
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

  private commonQuery(params: GoogleQueryParams): Record<string, QueryValue> {
    return {
      "$.xgafv": params.xgafv,
      alt: params.alt,
      fields: params.fields,
      callback: params.callback,
      prettyPrint: params.prettyPrint,
      quotaUser: params.quotaUser,
      uploadType: params.uploadType,
      upload_protocol: params.uploadProtocol,
      oauth_token: params.oauthToken,
      key: params.key ?? this.apiKey,
      access_token: params.accessToken ?? this.accessToken,
    };
  }

  /** `POST /v1beta2/{instance}:applySoftwareUpdate` */
  async applySoftwareUpdate(
    instance: string,
    body: ApplySoftwareUpdateRequest = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta2/{instance}:applySoftwareUpdate", { instance }, this.commonQuery(params), body, options);
  }

  /** `POST /v1beta2/{instance}:rescheduleMaintenance` */
  async rescheduleMaintenance(
    instance: string,
    body: RescheduleMaintenanceRequest = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta2/{instance}:rescheduleMaintenance", { instance }, this.commonQuery(params), body, options);
  }

  /** `DELETE /v1beta2/{name}` */
  async deleteOperation(name: string, params: GoogleQueryParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1beta2/{name}", { name }, this.commonQuery(params), undefined, options);
  }

  /** `GET /v1beta2/{name}` */
  async getOperation(name: string, params: GoogleQueryParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("GET", "/v1beta2/{name}", { name }, this.commonQuery(params), undefined, options);
  }

  /** `PATCH /v1beta2/{name}` */
  async patchInstance(
    name: string,
    body: Instance = {},
    updateMask?: string,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "PATCH",
      "/v1beta2/{name}",
      { name },
      { ...this.commonQuery(params), updateMask },
      body,
      options
    );
  }

  /** `GET /v1beta2/{name}/locations` */
  async listLocations(
    name: string,
    query: { filter?: string; pageSize?: number; pageToken?: string } = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(
      "GET",
      "/v1beta2/{name}/locations",
      { name },
      { ...this.commonQuery(params), filter: query.filter, pageSize: query.pageSize, pageToken: query.pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1beta2/{name}/operations` */
  async listOperations(
    name: string,
    query: { filter?: string; pageSize?: number; pageToken?: string } = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      "/v1beta2/{name}/operations",
      { name },
      { ...this.commonQuery(params), filter: query.filter, pageSize: query.pageSize, pageToken: query.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1beta2/{name}:applyParameters` */
  async applyParameters(
    name: string,
    body: ApplyParametersRequest = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta2/{name}:applyParameters", { name }, this.commonQuery(params), body, options);
  }

  /** `POST /v1beta2/{name}:cancel` */
  async cancelOperation(
    name: string,
    body: JsonObject = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1beta2/{name}:cancel", { name }, this.commonQuery(params), body, options);
  }

  /** `PATCH /v1beta2/{name}:updateParameters` */
  async updateParameters(
    name: string,
    body: UpdateParametersRequest = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1beta2/{name}:updateParameters", { name }, this.commonQuery(params), body, options);
  }

  /** `POST /v1beta2/{name}:upgrade` */
  async upgradeInstance(
    name: string,
    body: UpgradeInstanceRequest = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta2/{name}:upgrade", { name }, this.commonQuery(params), body, options);
  }

  /** `GET /v1beta2/{parent}/instances` */
  async listInstances(
    parent: string,
    query: { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string } = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<ListInstancesResponse> {
    return this.request<ListInstancesResponse>(
      "GET",
      "/v1beta2/{parent}/instances",
      { parent },
      {
        ...this.commonQuery(params),
        filter: query.filter,
        orderBy: query.orderBy,
        pageSize: query.pageSize,
        pageToken: query.pageToken,
      },
      undefined,
      options
    );
  }

  /** `POST /v1beta2/{parent}/instances` */
  async createInstance(
    parent: string,
    instanceId: string | undefined,
    body: Instance = {},
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta2/{parent}/instances",
      { parent },
      { ...this.commonQuery(params), instanceId },
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = expandPath(template, pathParams);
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
