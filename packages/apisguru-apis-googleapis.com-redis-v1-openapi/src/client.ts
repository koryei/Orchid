/**
 * Zero-dependency TypeScript SDK for the Google Cloud Memorystore for Redis API
 * (`apisguru-apis-googleapis.com-redis-v1-openapi`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`. The surface mirrors 100% of the operations declared in the
 * OpenAPI document.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "redis.projects.locations.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "redis.projects.locations.operations.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "redis.projects.locations.instances.patch" },
  { method: "GET", path: "/v1/{name}/authString", operationId: "redis.projects.locations.instances.getAuthString" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "redis.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "redis.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "redis.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1/{name}:export", operationId: "redis.projects.locations.instances.export" },
  { method: "POST", path: "/v1/{name}:failover", operationId: "redis.projects.locations.instances.failover" },
  { method: "POST", path: "/v1/{name}:import", operationId: "redis.projects.locations.instances.import" },
  {
    method: "POST",
    path: "/v1/{name}:rescheduleMaintenance",
    operationId: "redis.projects.locations.instances.rescheduleMaintenance",
  },
  { method: "POST", path: "/v1/{name}:upgrade", operationId: "redis.projects.locations.instances.upgrade" },
  { method: "GET", path: "/v1/{parent}/clusters", operationId: "redis.projects.locations.clusters.list" },
  { method: "POST", path: "/v1/{parent}/clusters", operationId: "redis.projects.locations.clusters.create" },
  { method: "GET", path: "/v1/{parent}/instances", operationId: "redis.projects.locations.instances.list" },
  { method: "POST", path: "/v1/{parent}/instances", operationId: "redis.projects.locations.instances.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object returned by Google APIs. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** A long-running operation resource. */
export interface Operation extends JsonObject {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: JsonObject;
  readonly response?: JsonObject;
}

/** A Memorystore for Redis instance. */
export interface Instance extends JsonObject {
  readonly name?: string;
  readonly displayName?: string;
  readonly memorySizeGb?: number;
  readonly tier?: string;
  readonly redisVersion?: string;
  readonly host?: string;
  readonly port?: number;
}

/** A Memorystore for Redis cluster. */
export interface Cluster extends JsonObject {
  readonly name?: string;
  readonly shardCount?: number;
  readonly replicaCount?: number;
}

/** Response of `GET /v1/{name}/locations`. */
export interface ListLocationsResponse extends JsonObject {
  readonly locations?: readonly JsonObject[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1/{name}/operations`. */
export interface ListOperationsResponse extends JsonObject {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1/{parent}/instances`. */
export interface ListInstancesResponse extends JsonObject {
  readonly instances?: readonly Instance[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Response of `GET /v1/{parent}/clusters`. */
export interface ListClustersResponse extends JsonObject {
  readonly clusters?: readonly Cluster[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Response of `GET /v1/{name}/authString`. */
export interface InstanceAuthString extends JsonObject {
  readonly authString?: string;
}

/** Common query parameters shared by every Google API operation. */
export interface CommonQuery {
  /** V1 error format ("1" or "2"). */
  dollarXgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response ("json", "media" or "proto"). */
  alt?: string;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota user, an arbitrary string of at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol for media ("raw" or "multipart"). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media ("media" or "multipart"). */
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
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
  readonly signal?: AbortSignal;
}

/** Path parameters for operations addressing a single resource. */
export interface NameParams extends CommonQuery {
  /** Resource name, e.g. `projects/p/locations/l/instances/i`. */
  name: string;
}

/** Path parameters for collection operations. */
export interface ParentParams extends CommonQuery {
  /** Parent resource name, e.g. `projects/p/locations/l`. */
  parent: string;
}

/** Arguments of {@link OrchidClient.getOperation}. */
export type GetOperationArgs = NameParams;

/** Arguments of {@link OrchidClient.deleteOperation}. */
export interface DeleteOperationArgs extends NameParams {
  /** Idempotent request UUID. */
  requestId?: string;
}

/** Arguments of {@link OrchidClient.patchInstance}. */
export interface PatchInstanceArgs extends NameParams {
  /** Mask of fields to update. */
  updateMask?: string;
  /** Body describing the instance fields to update. */
  body: Instance;
}

/** Arguments of {@link OrchidClient.listLocations}. */
export interface ListLocationsArgs extends NameParams {
  /** Filter narrowing the results, e.g. `displayName=tokyo`. */
  filter?: string;
  /** Maximum number of results to return. */
  pageSize?: number;
  /** Page token from a previous response. */
  pageToken?: string;
}

/** Arguments of {@link OrchidClient.listOperations}. */
export interface ListOperationsArgs extends NameParams {
  /** Standard list filter. */
  filter?: string;
  /** Standard list page size. */
  pageSize?: number;
  /** Standard list page token. */
  pageToken?: string;
}

/** Arguments of {@link OrchidClient.listInstances}. */
export interface ListInstancesArgs extends ParentParams {
  /** Maximum number of items to return. */
  pageSize?: number;
  /** Page token from a previous response. */
  pageToken?: string;
}

/** Arguments of {@link OrchidClient.listClusters}. */
export interface ListClustersArgs extends ParentParams {
  /** Maximum number of items to return. */
  pageSize?: number;
  /** Page token from a previous response. */
  pageToken?: string;
}

/** Arguments of {@link OrchidClient.createInstance}. */
export interface CreateInstanceArgs extends ParentParams {
  /** Logical name of the instance. */
  instanceId?: string;
  /** Instance resource to create. */
  body: Instance;
}

/** Arguments of {@link OrchidClient.createCluster}. */
export interface CreateClusterArgs extends ParentParams {
  /** Logical name of the cluster. */
  clusterId?: string;
  /** Idempotent request UUID. */
  requestId?: string;
  /** Cluster resource to create. */
  body: Cluster;
}

/** Arguments of {@link OrchidClient.exportInstance}. */
export interface ExportInstanceArgs extends NameParams {
  /** Export request describing the Cloud Storage destination. */
  body: JsonObject;
}

/** Arguments of {@link OrchidClient.failoverInstance}. */
export interface FailoverInstanceArgs extends NameParams {
  /** Failover request with the optional data protection mode. */
  body: JsonObject;
}

/** Arguments of {@link OrchidClient.importInstance}. */
export interface ImportInstanceArgs extends NameParams {
  /** Import request describing the Cloud Storage source. */
  body: JsonObject;
}

/** Arguments of {@link OrchidClient.rescheduleMaintenance}. */
export interface RescheduleMaintenanceArgs extends NameParams {
  /** Reschedule request with type and optional schedule time. */
  body: JsonObject;
}

/** Arguments of {@link OrchidClient.upgradeInstance}. */
export interface UpgradeInstanceArgs extends NameParams {
  /** Upgrade request with the target Redis version. */
  body: JsonObject;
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

const DEFAULT_BASE_URL = "https://redis.googleapis.com/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Percent-encode a Google resource name while keeping the `/` separators that
 * are part of the resource hierarchy.
 */
function encodeResourceName(value: string): string {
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

function commonQuery(args: CommonQuery): Record<string, QueryValue> {
  return {
    "$.xgafv": args.dollarXgafv,
    access_token: args.accessToken,
    alt: args.alt,
    callback: args.callback,
    fields: args.fields,
    key: args.key,
    oauth_token: args.oauthToken,
    prettyPrint: args.prettyPrint,
    quotaUser: args.quotaUser,
    upload_protocol: args.uploadProtocol,
    uploadType: args.uploadType,
  };
}

/**
 * Typed client for the Google Cloud Memorystore for Redis API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const instances = await client.listInstances({ parent: "projects/p/locations/us-east1" });
 */
export class OrchidClient {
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

  /** `DELETE /v1/{name}` — delete a long-running operation. */
  async deleteOperation(args: DeleteOperationArgs, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DELETE",
      `/v1/${encodeResourceName(args.name)}`,
      { ...commonQuery(args), requestId: args.requestId },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}` — get the latest state of a long-running operation. */
  async getOperation(args: GetOperationArgs, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "GET",
      `/v1/${encodeResourceName(args.name)}`,
      commonQuery(args),
      undefined,
      options
    );
  }

  /** `PATCH /v1/{name}` — update an existing Redis instance. */
  async patchInstance(args: PatchInstanceArgs, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "PATCH",
      `/v1/${encodeResourceName(args.name)}`,
      { ...commonQuery(args), updateMask: args.updateMask },
      args.body,
      options
    );
  }

  /** `GET /v1/{name}/authString` — AUTH string of a Redis instance. */
  async getAuthString(args: NameParams, options: RequestOptions = {}): Promise<InstanceAuthString> {
    return this.request<InstanceAuthString>(
      "GET",
      `/v1/${encodeResourceName(args.name)}/authString`,
      commonQuery(args),
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/locations` — list supported locations. */
  async listLocations(args: ListLocationsArgs, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(
      "GET",
      `/v1/${encodeResourceName(args.name)}/locations`,
      { ...commonQuery(args), filter: args.filter, pageSize: args.pageSize, pageToken: args.pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/operations` — list operations matching a filter. */
  async listOperations(args: ListOperationsArgs, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      `/v1/${encodeResourceName(args.name)}/operations`,
      { ...commonQuery(args), filter: args.filter, pageSize: args.pageSize, pageToken: args.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` — start asynchronous cancellation of an operation. */
  async cancelOperation(args: NameParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      `/v1/${encodeResourceName(args.name)}:cancel`,
      commonQuery(args),
      {},
      options
    );
  }

  /** `POST /v1/{name}:export` — export instance data to Cloud Storage. */
  async exportInstance(args: ExportInstanceArgs, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      `/v1/${encodeResourceName(args.name)}:export`,
      commonQuery(args),
      args.body,
      options
    );
  }

  /** `POST /v1/{name}:failover` — fail over the primary node to a replica. */
  async failoverInstance(args: FailoverInstanceArgs, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      `/v1/${encodeResourceName(args.name)}:failover`,
      commonQuery(args),
      args.body,
      options
    );
  }

  /** `POST /v1/{name}:import` — import an RDB snapshot from Cloud Storage. */
  async importInstance(args: ImportInstanceArgs, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      `/v1/${encodeResourceName(args.name)}:import`,
      commonQuery(args),
      args.body,
      options
    );
  }

  /** `POST /v1/{name}:rescheduleMaintenance` — reschedule instance maintenance. */
  async rescheduleMaintenance(args: RescheduleMaintenanceArgs, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      `/v1/${encodeResourceName(args.name)}:rescheduleMaintenance`,
      commonQuery(args),
      args.body,
      options
    );
  }

  /** `POST /v1/{name}:upgrade` — upgrade an instance to a newer Redis version. */
  async upgradeInstance(args: UpgradeInstanceArgs, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      `/v1/${encodeResourceName(args.name)}:upgrade`,
      commonQuery(args),
      args.body,
      options
    );
  }

  /** `GET /v1/{parent}/clusters` — list Redis clusters. */
  async listClusters(args: ListClustersArgs, options: RequestOptions = {}): Promise<ListClustersResponse> {
    return this.request<ListClustersResponse>(
      "GET",
      `/v1/${encodeResourceName(args.parent)}/clusters`,
      { ...commonQuery(args), pageSize: args.pageSize, pageToken: args.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/clusters` — create a Redis cluster. */
  async createCluster(args: CreateClusterArgs, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      `/v1/${encodeResourceName(args.parent)}/clusters`,
      { ...commonQuery(args), clusterId: args.clusterId, requestId: args.requestId },
      args.body,
      options
    );
  }

  /** `GET /v1/{parent}/instances` — list Redis instances. */
  async listInstances(args: ListInstancesArgs, options: RequestOptions = {}): Promise<ListInstancesResponse> {
    return this.request<ListInstancesResponse>(
      "GET",
      `/v1/${encodeResourceName(args.parent)}/instances`,
      { ...commonQuery(args), pageSize: args.pageSize, pageToken: args.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/instances` — create a Redis instance. */
  async createInstance(args: CreateInstanceArgs, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      `/v1/${encodeResourceName(args.parent)}/instances`,
      { ...commonQuery(args), instanceId: args.instanceId },
      args.body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
