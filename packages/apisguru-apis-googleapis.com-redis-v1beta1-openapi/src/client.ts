/**
 * Zero-dependency TypeScript SDK for the Google Cloud Memorystore for Redis API
 * (`apisguru-apis-googleapis.com-redis-v1beta1-openapi`).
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
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "redis.projects.locations.operations.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "redis.projects.locations.operations.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "redis.projects.locations.instances.patch" },
  { method: "GET", path: "/v1beta1/{name}/authString", operationId: "redis.projects.locations.instances.getAuthString" },
  { method: "GET", path: "/v1beta1/{name}/locations", operationId: "redis.projects.locations.list" },
  { method: "GET", path: "/v1beta1/{name}/operations", operationId: "redis.projects.locations.operations.list" },
  { method: "POST", path: "/v1beta1/{name}:cancel", operationId: "redis.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1beta1/{name}:export", operationId: "redis.projects.locations.instances.export" },
  { method: "POST", path: "/v1beta1/{name}:failover", operationId: "redis.projects.locations.instances.failover" },
  { method: "POST", path: "/v1beta1/{name}:import", operationId: "redis.projects.locations.instances.import" },
  {
    method: "POST",
    path: "/v1beta1/{name}:rescheduleMaintenance",
    operationId: "redis.projects.locations.instances.rescheduleMaintenance",
  },
  { method: "POST", path: "/v1beta1/{name}:upgrade", operationId: "redis.projects.locations.instances.upgrade" },
  { method: "GET", path: "/v1beta1/{parent}/clusters", operationId: "redis.projects.locations.clusters.list" },
  { method: "POST", path: "/v1beta1/{parent}/clusters", operationId: "redis.projects.locations.clusters.create" },
  { method: "GET", path: "/v1beta1/{parent}/instances", operationId: "redis.projects.locations.instances.list" },
  { method: "POST", path: "/v1beta1/{parent}/instances", operationId: "redis.projects.locations.instances.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/**
 * Query parameters shared by every Google API method (the `components.parameters`
 * of the OpenAPI document).
 */
export interface GoogleParams {
  /** V1 error format. */
  "$.xgafv"?: "1" | "2";
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota purposes identifier (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol for media (for example `raw` or `multipart`). */
  upload_protocol?: string;
  /** Legacy upload protocol for media (for example `media` or `multipart`). */
  uploadType?: string;
}

/** A `google.rpc.Status` error payload. */
export interface Status {
  code?: number;
  message?: string;
  details?: readonly Record<string, unknown>[];
}

/** A long-running operation returned by the API. */
export interface Operation {
  name?: string;
  done?: boolean;
  error?: Status;
  metadata?: Record<string, unknown>;
  response?: Record<string, unknown>;
}

/** An empty message returned by mutating calls. */
export type Empty = Record<string, never>;

/** A Google Cloud location. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: Record<string, unknown>;
}

/** Response for `locations.list`. */
export interface ListLocationsResponse {
  locations?: readonly Location[];
  nextPageToken?: string;
}

/** Response for `operations.list`. */
export interface ListOperationsResponse {
  operations?: readonly Operation[];
  nextPageToken?: string;
}

/** A Time-of-day value used by maintenance windows. */
export interface TimeOfDay {
  hours?: number;
  minutes?: number;
  seconds?: number;
  nanos?: number;
}

/** One weekly maintenance window. */
export interface WeeklyMaintenanceWindow {
  day?: "DAY_OF_WEEK_UNSPECIFIED" | "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY";
  startTime?: TimeOfDay;
  duration?: string;
}

/** Maintenance policy of an instance. */
export interface MaintenancePolicy {
  createTime?: string;
  updateTime?: string;
  description?: string;
  weeklyMaintenanceWindow?: readonly WeeklyMaintenanceWindow[];
}

/** Persistence configuration of an instance. */
export interface PersistenceConfig {
  persistenceMode?: "PERSISTENCE_MODE_UNSPECIFIED" | "DISABLED" | "RDB";
  rdbSnapshotPeriod?: "SNAPSHOT_PERIOD_UNSPECIFIED" | "ONE_HOUR" | "SIX_HOURS" | "TWELVE_HOURS" | "TWENTY_FOUR_HOURS";
  rdbSnapshotStartTime?: string;
  rdbNextSnapshotTime?: string;
}

/** A TLS certificate exposed by an instance. */
export interface TlsCertificate {
  serialNumber?: string;
  cert?: string;
  createTime?: string;
  expireTime?: string;
  sha1Fingerprint?: string;
}

/** Node specific properties. */
export interface NodeInfo {
  id?: string;
  zone?: string;
}

/** Upcoming maintenance schedule. */
export interface MaintenanceSchedule {
  startTime?: string;
  endTime?: string;
  scheduleDeadlineTime?: string;
  canReschedule?: boolean;
}

/** A Memorystore for Redis instance. */
export interface Instance {
  name?: string;
  displayName?: string;
  labels?: Record<string, string>;
  locationId?: string;
  alternativeLocationId?: string;
  redisVersion?: string;
  reservedIpRange?: string;
  secondaryIpRange?: string;
  authorizedNetwork?: string;
  connectMode?: "CONNECT_MODE_UNSPECIFIED" | "DIRECT_PEERING" | "PRIVATE_SERVICE_ACCESS";
  tier?: "TIER_UNSPECIFIED" | "BASIC" | "STANDARD_HA";
  memorySizeGb?: number;
  redisConfigs?: Record<string, string>;
  replicaCount?: number;
  readReplicasMode?: "READ_REPLICAS_MODE_UNSPECIFIED" | "READ_REPLICAS_DISABLED" | "READ_REPLICAS_ENABLED";
  state?: string;
  statusMessage?: string;
  host?: string;
  port?: number;
  readEndpoint?: string;
  readEndpointPort?: number;
  currentLocationId?: string;
  createTime?: string;
  persistenceConfig?: PersistenceConfig;
  maintenancePolicy?: MaintenancePolicy;
  maintenanceSchedule?: MaintenanceSchedule;
  maintenanceVersion?: string;
  availableMaintenanceVersions?: readonly string[];
  authEnabled?: boolean;
  transitEncryptionMode?: "TRANSIT_ENCRYPTION_MODE_UNSPECIFIED" | "SERVER_AUTHENTICATION" | "DISABLED";
  serverCaCerts?: readonly TlsCertificate[];
  nodes?: readonly NodeInfo[];
  customerManagedKey?: string;
  persistenceIamIdentity?: string;
  suspensionReasons?: readonly string[];
  satisfiesPzs?: boolean;
  satisfiesPzi?: boolean;
}

/** Endpoint exposed by a Redis cluster. */
export interface DiscoveryEndpoint {
  address?: string;
  port?: number;
  pscConfig?: PscConfig;
}

/** Private Service Connect consumer network configuration. */
export interface PscConfig {
  network?: string;
}

/** Details of consumer resources in a PSC connection. */
export interface PscConnection {
  address?: string;
  forwardingRule?: string;
  network?: string;
  projectId?: string;
  pscConnectionId?: string;
}

/** Additional information about the state of a cluster. */
export interface StateInfo {
  updateInfo?: { targetShardCount?: number; targetReplicaCount?: number };
}

/** A cluster instance. */
export interface Cluster {
  name?: string;
  createTime?: string;
  state?: "STATE_UNSPECIFIED" | "CREATING" | "ACTIVE" | "UPDATING" | "DELETING";
  stateInfo?: StateInfo;
  uid?: string;
  shardCount?: number;
  replicaCount?: number;
  authorizationMode?: "AUTH_MODE_UNSPECIFIED" | "AUTH_MODE_IAM_AUTH" | "AUTH_MODE_DISABLED";
  transitEncryptionMode?:
    | "TRANSIT_ENCRYPTION_MODE_UNSPECIFIED"
    | "TRANSIT_ENCRYPTION_MODE_DISABLED"
    | "TRANSIT_ENCRYPTION_MODE_SERVER_AUTHENTICATION";
  pscConfigs?: readonly PscConfig[];
  discoveryEndpoints?: readonly DiscoveryEndpoint[];
  pscConnections?: readonly PscConnection[];
  sizeGb?: number;
}

/** Response for `clusters.list`. */
export interface ListClustersResponse {
  clusters?: readonly Cluster[];
  nextPageToken?: string;
  unreachable?: readonly string[];
}

/** Response for `instances.list`. */
export interface ListInstancesResponse {
  instances?: readonly Instance[];
  nextPageToken?: string;
  unreachable?: readonly string[];
}

/** Instance AUTH string details. */
export interface InstanceAuthString {
  authString?: string;
}

/** Cloud Storage source location. */
export interface GcsSource {
  uri?: string;
}

/** Cloud Storage destination location. */
export interface GcsDestination {
  uri?: string;
}

/** Input content for an import. */
export interface InputConfig {
  gcsSource?: GcsSource;
}

/** Output content for an export. */
export interface OutputConfig {
  gcsDestination?: GcsDestination;
}

/** Request for `instances.export`. */
export interface ExportInstanceRequest {
  outputConfig?: OutputConfig;
}

/** Request for `instances.import`. */
export interface ImportInstanceRequest {
  inputConfig?: InputConfig;
}

/** Request for `instances.failover`. */
export interface FailoverInstanceRequest {
  dataProtectionMode?: "DATA_PROTECTION_MODE_UNSPECIFIED" | "LIMITED_DATA_LOSS" | "FORCE_DATA_LOSS";
}

/** Request for `instances.rescheduleMaintenance`. */
export interface RescheduleMaintenanceRequest {
  rescheduleType?: "RESCHEDULE_TYPE_UNSPECIFIED" | "IMMEDIATE" | "NEXT_AVAILABLE_WINDOW" | "SPECIFIC_TIME";
  scheduleTime?: string;
}

/** Request for `instances.upgrade`. */
export interface UpgradeInstanceRequest {
  redisVersion?: string;
}

/** Parameters of `operations.delete` and `operations.get`. */
export type OperationNameParams = GoogleParams & {
  /** Idempotent request UUID (delete only). */
  requestId?: string;
};

/** Parameters of `instances.patch`. */
export type PatchInstanceParams = GoogleParams & {
  /** Required. Mask of fields to update. */
  updateMask?: string;
};

/** Parameters of the list methods. */
export type ListParams = GoogleParams & {
  /** Filter expression (AIP-160). */
  filter?: string;
  /** Maximum number of results per page. */
  pageSize?: number;
  /** Page token returned by a previous call. */
  pageToken?: string;
};

/** Parameters of `clusters.create`. */
export type CreateClusterParams = GoogleParams & {
  /** Required. Logical name of the Redis cluster. */
  clusterId?: string;
  /** Idempotent request UUID. */
  requestId?: string;
};

/** Parameters of `instances.create`. */
export type CreateInstanceParams = GoogleParams & {
  /** Required. Logical name of the Redis instance. */
  instanceId?: string;
};

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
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
  /** Caller abort signal forwarded to every attempt. */
  signal?: AbortSignal;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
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

const DEFAULT_BASE_URL = "https://redis.googleapis.com";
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
    return ok ? {} : undefined;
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
 * Encode a Google resource name (`projects/p/locations/l/instances/i`) into a
 * path, keeping the `/` separators but rejecting traversal segments.
 */
function encodeResourceName(name: string): string {
  if (name.length === 0) {
    throw new Error("Resource name must not be empty");
  }
  return name
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Typed client for the Google Cloud Memorystore for Redis API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GCP_TOKEN });
 * const instances = await client.listInstances("projects/p/locations/us-central1");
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
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a URL for a known endpoint path with encoded path parameters. */
  buildUrl(path: string, pathParams: Readonly<Record<string, string>> = {}, query?: object): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    let resolved = path;
    for (const [key, value] of Object.entries(pathParams)) {
      resolved = resolved.split(`{${key}}`).join(encodeResourceName(value));
    }
    if (resolved.includes("{")) {
      throw new Error(`Unresolved path parameter in ${path}`);
    }
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const entries = Object.entries(query ?? {}) as readonly (readonly [string, unknown])[];
    for (const [key, value] of entries) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `DELETE /v1beta1/{name}` — deletes a long-running operation.
   *
   * @param name Operation resource name.
   */
  deleteOperation(name: string, params: OperationNameParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1beta1/{name}", { name }, params, undefined, options);
  }

  /**
   * `GET /v1beta1/{name}` — gets the latest state of a long-running operation.
   *
   * @param name Operation resource name.
   */
  getOperation(name: string, params: GoogleParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("GET", "/v1beta1/{name}", { name }, params, undefined, options);
  }

  /**
   * `PATCH /v1beta1/{name}` — updates the metadata and configuration of an instance.
   *
   * @param name Instance resource name.
   * @param body Instance fields to update.
   */
  patchInstance(
    name: string,
    body: Instance,
    params: PatchInstanceParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1beta1/{name}", { name }, params, body, options);
  }

  /**
   * `GET /v1beta1/{name}/authString` — gets the AUTH string for an instance.
   *
   * @param name Instance resource name.
   */
  getInstanceAuthString(name: string, params: GoogleParams = {}, options: RequestOptions = {}): Promise<InstanceAuthString> {
    return this.request<InstanceAuthString>("GET", "/v1beta1/{name}/authString", { name }, params, undefined, options);
  }

  /**
   * `GET /v1beta1/{name}/locations` — lists information about the supported locations.
   *
   * @param name The resource that owns the locations collection.
   */
  listLocations(name: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1beta1/{name}/locations", { name }, params, undefined, options);
  }

  /**
   * `GET /v1beta1/{name}/operations` — lists operations that match a filter.
   *
   * @param name The operation's parent resource.
   */
  listOperations(name: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      "/v1beta1/{name}/operations",
      { name },
      params,
      undefined,
      options
    );
  }

  /**
   * `POST /v1beta1/{name}:cancel` — starts asynchronous cancellation of an operation.
   *
   * @param name Operation resource name.
   */
  cancelOperation(name: string, params: GoogleParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("POST", "/v1beta1/{name}:cancel", { name }, params, undefined, options);
  }

  /**
   * `POST /v1beta1/{name}:export` — exports Redis data to a Cloud Storage RDB file.
   *
   * @param name Instance resource name.
   * @param body Export request with the output configuration.
   */
  exportInstance(
    name: string,
    body: ExportInstanceRequest,
    params: GoogleParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{name}:export", { name }, params, body, options);
  }

  /**
   * `POST /v1beta1/{name}:failover` — initiates a failover of the primary node to a replica.
   *
   * @param name Instance resource name.
   * @param body Failover request with the data protection mode.
   */
  failoverInstance(
    name: string,
    body: FailoverInstanceRequest,
    params: GoogleParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{name}:failover", { name }, params, body, options);
  }

  /**
   * `POST /v1beta1/{name}:import` — imports a Cloud Storage RDB snapshot into an instance.
   *
   * @param name Instance resource name.
   * @param body Import request with the input configuration.
   */
  importInstance(
    name: string,
    body: ImportInstanceRequest,
    params: GoogleParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{name}:import", { name }, params, body, options);
  }

  /**
   * `POST /v1beta1/{name}:rescheduleMaintenance` — reschedules maintenance for an instance.
   *
   * @param name Instance resource name.
   * @param body Reschedule request with the reschedule type.
   */
  rescheduleMaintenance(
    name: string,
    body: RescheduleMaintenanceRequest,
    params: GoogleParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{name}:rescheduleMaintenance", { name }, params, body, options);
  }

  /**
   * `POST /v1beta1/{name}:upgrade` — upgrades an instance to a newer Redis version.
   *
   * @param name Instance resource name.
   * @param body Upgrade request with the target Redis version.
   */
  upgradeInstance(
    name: string,
    body: UpgradeInstanceRequest,
    params: GoogleParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{name}:upgrade", { name }, params, body, options);
  }

  /**
   * `GET /v1beta1/{parent}/clusters` — lists all Redis clusters owned by a project.
   *
   * @param parent Cluster location (`projects/{project}/locations/{location}`).
   */
  listClusters(parent: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListClustersResponse> {
    return this.request<ListClustersResponse>("GET", "/v1beta1/{parent}/clusters", { parent }, params, undefined, options);
  }

  /**
   * `POST /v1beta1/{parent}/clusters` — creates a Redis cluster.
   *
   * @param parent Cluster location (`projects/{project}/locations/{location}`).
   * @param body Cluster definition.
   */
  createCluster(
    parent: string,
    body: Cluster,
    params: CreateClusterParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{parent}/clusters", { parent }, params, body, options);
  }

  /**
   * `GET /v1beta1/{parent}/instances` — lists all Redis instances owned by a project.
   *
   * @param parent Instance location (`projects/{project}/locations/{location}`).
   */
  listInstances(parent: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListInstancesResponse> {
    return this.request<ListInstancesResponse>(
      "GET",
      "/v1beta1/{parent}/instances",
      { parent },
      params,
      undefined,
      options
    );
  }

  /**
   * `POST /v1beta1/{parent}/instances` — creates a Redis instance.
   *
   * @param parent Instance location (`projects/{project}/locations/{location}`).
   * @param body Instance definition.
   */
  createInstance(
    parent: string,
    body: Instance,
    params: CreateInstanceParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{parent}/instances", { parent }, params, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Readonly<Record<string, string>>,
    query: object,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const mergedQuery: Record<string, QueryValue> = { ...(query as Record<string, QueryValue>) };
    if (this.apiKey !== undefined && mergedQuery.key === undefined) {
      mergedQuery.key = this.apiKey;
    }
    const url = this.buildUrl(path, pathParams, mergedQuery);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
