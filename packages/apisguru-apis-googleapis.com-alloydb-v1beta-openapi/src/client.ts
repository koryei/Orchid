/**
 * Zero-dependency TypeScript SDK for the AlloyDB API (`v1beta`).
 *
 * Derived from `specs/valid/apisguru-apis-googleapis.com-alloydb-v1beta-openapi.json`.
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
  { method: "DELETE", path: "/v1beta/{name}", operationId: "alloydb.projects.locations.operations.delete" },
  { method: "GET", path: "/v1beta/{name}", operationId: "alloydb.projects.locations.operations.get" },
  { method: "PATCH", path: "/v1beta/{name}", operationId: "alloydb.projects.locations.clusters.users.patch" },
  { method: "GET", path: "/v1beta/{name}/locations", operationId: "alloydb.projects.locations.list" },
  { method: "GET", path: "/v1beta/{name}/operations", operationId: "alloydb.projects.locations.operations.list" },
  { method: "POST", path: "/v1beta/{name}:cancel", operationId: "alloydb.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1beta/{name}:failover", operationId: "alloydb.projects.locations.clusters.instances.failover" },
  { method: "POST", path: "/v1beta/{name}:injectFault", operationId: "alloydb.projects.locations.clusters.instances.injectFault" },
  { method: "POST", path: "/v1beta/{name}:promote", operationId: "alloydb.projects.locations.clusters.promote" },
  { method: "POST", path: "/v1beta/{name}:restart", operationId: "alloydb.projects.locations.clusters.instances.restart" },
  { method: "GET", path: "/v1beta/{parent}/backups", operationId: "alloydb.projects.locations.backups.list" },
  { method: "POST", path: "/v1beta/{parent}/backups", operationId: "alloydb.projects.locations.backups.create" },
  { method: "GET", path: "/v1beta/{parent}/clusters", operationId: "alloydb.projects.locations.clusters.list" },
  { method: "POST", path: "/v1beta/{parent}/clusters", operationId: "alloydb.projects.locations.clusters.create" },
  { method: "POST", path: "/v1beta/{parent}/clusters:createsecondary", operationId: "alloydb.projects.locations.clusters.createsecondary" },
  { method: "POST", path: "/v1beta/{parent}/clusters:restore", operationId: "alloydb.projects.locations.clusters.restore" },
  { method: "GET", path: "/v1beta/{parent}/connectionInfo", operationId: "alloydb.projects.locations.clusters.instances.getConnectionInfo" },
  { method: "GET", path: "/v1beta/{parent}/instances", operationId: "alloydb.projects.locations.clusters.instances.list" },
  { method: "POST", path: "/v1beta/{parent}/instances", operationId: "alloydb.projects.locations.clusters.instances.create" },
  { method: "POST", path: "/v1beta/{parent}/instances:createsecondary", operationId: "alloydb.projects.locations.clusters.instances.createsecondary" },
  { method: "GET", path: "/v1beta/{parent}/supportedDatabaseFlags", operationId: "alloydb.projects.locations.supportedDatabaseFlags.list" },
  { method: "GET", path: "/v1beta/{parent}/users", operationId: "alloydb.projects.locations.clusters.users.list" },
  { method: "POST", path: "/v1beta/{parent}/users", operationId: "alloydb.projects.locations.clusters.users.create" },
  { method: "POST", path: "/v1beta/{parent}:generateClientCertificate", operationId: "alloydb.projects.locations.clusters.generateClientCertificate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** HTTP verbs used by this API. */
export type HttpMethod = "GET" | "POST" | "PATCH" | "DELETE";

/** JSON object payload used for free-form request/response bodies. */
export type JsonObject = Record<string, unknown>;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** API key sent as the `key` query parameter when not overridden per call. */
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

/** Query parameters supported by every operation of the API. */
export interface CommonQuery {
  /** V1 error format. */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. Identifies your project and provides API access, quota and reports. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Available to use for quota purposes for server-side applications. */
  quotaUser?: string;
  /** Upload protocol for media (e.g. "raw", "multipart"). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (e.g. "media", "multipart"). */
  uploadType?: string;
}

/** Pagination query parameters. */
export interface PagedParams extends CommonQuery {
  pageSize?: number;
  pageToken?: string;
}

/** Pagination plus filtering/ordering query parameters. */
export interface FilteredParams extends PagedParams {
  filter?: string;
  orderBy?: string;
}

/** Parameters of `DELETE /v1beta/{name}`. */
export interface OperationsDeleteParams extends CommonQuery {
  requestId?: string;
  validateOnly?: boolean;
}

/** Views accepted by `GET /v1beta/{name}`. */
export type OperationView = "INSTANCE_VIEW_UNSPECIFIED" | "INSTANCE_VIEW_BASIC" | "INSTANCE_VIEW_FULL";

/** Parameters of `GET /v1beta/{name}`. */
export interface OperationsGetParams extends CommonQuery {
  view?: OperationView;
}

/** Parameters of `PATCH /v1beta/{name}`. */
export interface UsersPatchParams extends CommonQuery {
  allowMissing?: boolean;
  requestId?: string;
  updateMask?: string;
  validateOnly?: boolean;
}

/** Parameters of `GET /v1beta/{name}/locations`. */
export interface LocationsListParams extends PagedParams {
  filter?: string;
}

/** Parameters of `GET /v1beta/{name}/operations`. */
export interface OperationsListParams extends PagedParams {
  filter?: string;
}

/** Parameters of `POST /v1beta/{parent}/backups`. */
export interface BackupsCreateParams extends CommonQuery {
  backupId?: string;
  requestId?: string;
  validateOnly?: boolean;
}

/** Parameters of `POST /v1beta/{parent}/clusters`. */
export interface ClustersCreateParams extends CommonQuery {
  clusterId?: string;
  requestId?: string;
  validateOnly?: boolean;
}

/** Parameters of `POST /v1beta/{parent}/clusters:createsecondary`. */
export interface ClustersCreateSecondaryParams extends CommonQuery {
  clusterId?: string;
  requestId?: string;
  validateOnly?: boolean;
}

/** Parameters of `GET /v1beta/{parent}/connectionInfo`. */
export interface InstancesGetConnectionInfoParams extends CommonQuery {
  requestId?: string;
}

/** Parameters of `POST /v1beta/{parent}/instances`. */
export interface InstancesCreateParams extends CommonQuery {
  instanceId?: string;
  requestId?: string;
  validateOnly?: boolean;
}

/** Parameters of `POST /v1beta/{parent}/instances:createsecondary`. */
export interface InstancesCreateSecondaryParams extends CommonQuery {
  instanceId?: string;
  requestId?: string;
  validateOnly?: boolean;
}

/** Parameters of `GET /v1beta/{parent}/supportedDatabaseFlags`. */
export type SupportedDatabaseFlagsListParams = PagedParams;

/** Parameters of `GET /v1beta/{parent}/users`. */
export type UsersListParams = FilteredParams;

/** Parameters of `POST /v1beta/{parent}/users`. */
export interface UsersCreateParams extends CommonQuery {
  requestId?: string;
  userId?: string;
  validateOnly?: boolean;
}

/** A generic empty message. */
export type Empty = JsonObject;

/** The `Status` type defines a logical error model. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** A long-running operation returned by the API. */
export interface Operation {
  readonly name?: string;
  readonly metadata?: JsonObject;
  readonly done?: boolean;
  readonly error?: Status;
  readonly response?: JsonObject;
}

/** A Google Cloud location. */
export interface GoogleCloudLocationLocation {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly metadata?: JsonObject;
}

/** Response of `GET /v1beta/{name}/locations`. */
export interface ListLocationsResponse {
  readonly locations?: readonly GoogleCloudLocationLocation[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1beta/{name}/operations`. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** A backup of an AlloyDB cluster. */
export interface Backup {
  readonly name?: string;
  readonly displayName?: string;
  readonly uid?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly deleteTime?: string;
  readonly state?: string;
  readonly type?: string;
  readonly description?: string;
  readonly clusterName?: string;
  readonly clusterUid?: string;
  readonly databaseVersion?: string;
  readonly sizeBytes?: string;
  readonly labels?: Record<string, string>;
  readonly annotations?: Record<string, string>;
  readonly etag?: string;
}

/** Response of `GET /v1beta/{parent}/backups`. */
export interface ListBackupsResponse {
  readonly backups?: readonly Backup[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** A regional AlloyDB cluster. */
export interface Cluster {
  readonly name?: string;
  readonly displayName?: string;
  readonly uid?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly deleteTime?: string;
  readonly state?: string;
  readonly clusterType?: string;
  readonly databaseVersion?: string;
  readonly labels?: Record<string, string>;
  readonly annotations?: Record<string, string>;
  readonly etag?: string;
  readonly network?: string;
}

/** Response of `GET /v1beta/{parent}/clusters`. */
export interface ListClustersResponse {
  readonly clusters?: readonly Cluster[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** An AlloyDB instance. */
export interface Instance {
  readonly name?: string;
  readonly displayName?: string;
  readonly uid?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly deleteTime?: string;
  readonly state?: string;
  readonly instanceType?: string;
  readonly availabilityType?: string;
  readonly ipAddress?: string;
  readonly publicIpAddress?: string;
  readonly gceZone?: string;
  readonly labels?: Record<string, string>;
  readonly annotations?: Record<string, string>;
  readonly etag?: string;
}

/** Response of `GET /v1beta/{parent}/instances`. */
export interface ListInstancesResponse {
  readonly instances?: readonly Instance[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** A supported database flag. */
export interface SupportedDatabaseFlag {
  readonly name?: string;
  readonly flagName?: string;
  readonly valueType?: string;
  readonly acceptsMultipleValues?: boolean;
  readonly requiresDbRestart?: boolean;
  readonly supportedDbVersions?: readonly string[];
}

/** Response of `GET /v1beta/{parent}/supportedDatabaseFlags`. */
export interface ListSupportedDatabaseFlagsResponse {
  readonly supportedDatabaseFlags?: readonly SupportedDatabaseFlag[];
  readonly nextPageToken?: string;
}

/** A database user of a cluster. */
export interface User {
  readonly name?: string;
  readonly password?: string;
  readonly databaseRoles?: readonly string[];
  readonly userType?: string;
}

/** Response of `GET /v1beta/{parent}/users`. */
export interface ListUsersResponse {
  readonly users?: readonly User[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Connection metadata of an instance. */
export interface ConnectionInfo {
  readonly name?: string;
  readonly ipAddress?: string;
  readonly publicIpAddress?: string;
  readonly pscDnsName?: string;
  readonly instanceUid?: string;
}

/** Response of `POST /v1beta/{parent}:generateClientCertificate`. */
export interface GenerateClientCertificateResponse {
  readonly pemCertificate?: string;
  readonly pemCertificateChain?: readonly string[];
  readonly caCert?: string;
}

const DEFAULT_BASE_URL = "https://alloydb.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Encode one path template segment list into a concrete path. */
function expandPath(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter "${key}" for ${template}`);
    }
    return encodeURIComponent(value).replace(/%2F/gi, "/");
  });
}

/** Reject header values containing CRLF (header injection). */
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

/** Map the camelCase query fields of {@link CommonQuery} to wire parameter names. */
function commonQuery(params: CommonQuery): Record<string, QueryValue> {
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
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/** Merge common query parameters with operation-specific ones. */
function query(params: CommonQuery, extra: Record<string, QueryValue>): Record<string, QueryValue> {
  return { ...commonQuery(params), ...extra };
}

/** Request payload accepted by write operations. */
export interface RequestPayload {
  readonly [key: string]: unknown;
}

/**
 * Typed client for the AlloyDB API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_ACCESS_TOKEN });
 * const page = await client.projectsLocationsList("projects/demo", { pageSize: 10 });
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, search?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(search ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1beta/{name}` — deletes a long-running operation. */
  async projectsLocationsOperationsDelete(
    name: string,
    params: OperationsDeleteParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("DELETE", expandPath("/v1beta/{name}", { name }), query(params, {
      requestId: params.requestId,
      validateOnly: params.validateOnly,
    }), undefined, options);
  }

  /** `GET /v1beta/{name}` — gets the latest state of a long-running operation. */
  async projectsLocationsOperationsGet(
    name: string,
    params: OperationsGetParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("GET", expandPath("/v1beta/{name}", { name }), query(params, {
      view: params.view,
    }), undefined, options);
  }

  /** `PATCH /v1beta/{name}` — updates the parameters of a single User. */
  async projectsLocationsClustersUsersPatch(
    name: string,
    body: User,
    params: UsersPatchParams = {},
    options: RequestOptions = {}
  ): Promise<User> {
    return this.request<User>("PATCH", expandPath("/v1beta/{name}", { name }), query(params, {
      allowMissing: params.allowMissing,
      requestId: params.requestId,
      updateMask: params.updateMask,
      validateOnly: params.validateOnly,
    }), body, options);
  }

  /** `GET /v1beta/{name}/locations` — lists supported locations for this service. */
  async projectsLocationsList(
    name: string,
    params: LocationsListParams = {},
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", expandPath("/v1beta/{name}/locations", { name }), query(params, {
      filter: params.filter,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    }), undefined, options);
  }

  /** `GET /v1beta/{name}/operations` — lists operations matching a filter. */
  async projectsLocationsOperationsList(
    name: string,
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", expandPath("/v1beta/{name}/operations", { name }), query(params, {
      filter: params.filter,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    }), undefined, options);
  }

  /** `POST /v1beta/{name}:cancel` — starts asynchronous cancellation of an operation. */
  async projectsLocationsOperationsCancel(
    name: string,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("POST", expandPath("/v1beta/{name}:cancel", { name }), query(params, {}), undefined, options);
  }

  /** `POST /v1beta/{name}:failover` — forces a failover for a highly available instance. */
  async projectsLocationsClustersInstancesFailover(
    name: string,
    body: RequestPayload = {},
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", expandPath("/v1beta/{name}:failover", { name }), query(params, {}), body, options);
  }

  /** `POST /v1beta/{name}:injectFault` — injects a fault in an instance. */
  async projectsLocationsClustersInstancesInjectFault(
    name: string,
    body: RequestPayload = {},
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", expandPath("/v1beta/{name}:injectFault", { name }), query(params, {}), body, options);
  }

  /** `POST /v1beta/{name}:promote` — promotes a SECONDARY cluster to standalone. */
  async projectsLocationsClustersPromote(
    name: string,
    body: RequestPayload = {},
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", expandPath("/v1beta/{name}:promote", { name }), query(params, {}), body, options);
  }

  /** `POST /v1beta/{name}:restart` — restarts an instance in a cluster. */
  async projectsLocationsClustersInstancesRestart(
    name: string,
    body: RequestPayload = {},
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", expandPath("/v1beta/{name}:restart", { name }), query(params, {}), body, options);
  }

  /** `GET /v1beta/{parent}/backups` — lists backups in a given project and location. */
  async projectsLocationsBackupsList(
    parent: string,
    params: FilteredParams = {},
    options: RequestOptions = {}
  ): Promise<ListBackupsResponse> {
    return this.request<ListBackupsResponse>("GET", expandPath("/v1beta/{parent}/backups", { parent }), query(params, {
      filter: params.filter,
      orderBy: params.orderBy,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    }), undefined, options);
  }

  /** `POST /v1beta/{parent}/backups` — creates a new backup. */
  async projectsLocationsBackupsCreate(
    parent: string,
    body: Backup,
    params: BackupsCreateParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", expandPath("/v1beta/{parent}/backups", { parent }), query(params, {
      backupId: params.backupId,
      requestId: params.requestId,
      validateOnly: params.validateOnly,
    }), body, options);
  }

  /** `GET /v1beta/{parent}/clusters` — lists clusters in a given project and location. */
  async projectsLocationsClustersList(
    parent: string,
    params: FilteredParams = {},
    options: RequestOptions = {}
  ): Promise<ListClustersResponse> {
    return this.request<ListClustersResponse>("GET", expandPath("/v1beta/{parent}/clusters", { parent }), query(params, {
      filter: params.filter,
      orderBy: params.orderBy,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    }), undefined, options);
  }

  /** `POST /v1beta/{parent}/clusters` — creates a new cluster. */
  async projectsLocationsClustersCreate(
    parent: string,
    body: Cluster,
    params: ClustersCreateParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", expandPath("/v1beta/{parent}/clusters", { parent }), query(params, {
      clusterId: params.clusterId,
      requestId: params.requestId,
      validateOnly: params.validateOnly,
    }), body, options);
  }

  /** `POST /v1beta/{parent}/clusters:createsecondary` — creates a SECONDARY cluster. */
  async projectsLocationsClustersCreatesecondary(
    parent: string,
    body: Cluster,
    params: ClustersCreateSecondaryParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", expandPath("/v1beta/{parent}/clusters:createsecondary", { parent }), query(params, {
      clusterId: params.clusterId,
      requestId: params.requestId,
      validateOnly: params.validateOnly,
    }), body, options);
  }

  /** `POST /v1beta/{parent}/clusters:restore` — restores a cluster from backup or PITR. */
  async projectsLocationsClustersRestore(
    parent: string,
    body: RequestPayload,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", expandPath("/v1beta/{parent}/clusters:restore", { parent }), query(params, {}), body, options);
  }

  /** `GET /v1beta/{parent}/connectionInfo` — gets instance metadata for a connection. */
  async projectsLocationsClustersInstancesGetConnectionInfo(
    parent: string,
    params: InstancesGetConnectionInfoParams = {},
    options: RequestOptions = {}
  ): Promise<ConnectionInfo> {
    return this.request<ConnectionInfo>("GET", expandPath("/v1beta/{parent}/connectionInfo", { parent }), query(params, {
      requestId: params.requestId,
    }), undefined, options);
  }

  /** `GET /v1beta/{parent}/instances` — lists instances in a given project and location. */
  async projectsLocationsClustersInstancesList(
    parent: string,
    params: FilteredParams = {},
    options: RequestOptions = {}
  ): Promise<ListInstancesResponse> {
    return this.request<ListInstancesResponse>("GET", expandPath("/v1beta/{parent}/instances", { parent }), query(params, {
      filter: params.filter,
      orderBy: params.orderBy,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    }), undefined, options);
  }

  /** `POST /v1beta/{parent}/instances` — creates a new instance. */
  async projectsLocationsClustersInstancesCreate(
    parent: string,
    body: Instance,
    params: InstancesCreateParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", expandPath("/v1beta/{parent}/instances", { parent }), query(params, {
      instanceId: params.instanceId,
      requestId: params.requestId,
      validateOnly: params.validateOnly,
    }), body, options);
  }

  /** `POST /v1beta/{parent}/instances:createsecondary` — creates a SECONDARY instance. */
  async projectsLocationsClustersInstancesCreatesecondary(
    parent: string,
    body: Instance,
    params: InstancesCreateSecondaryParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", expandPath("/v1beta/{parent}/instances:createsecondary", { parent }), query(params, {
      instanceId: params.instanceId,
      requestId: params.requestId,
      validateOnly: params.validateOnly,
    }), body, options);
  }

  /** `GET /v1beta/{parent}/supportedDatabaseFlags` — lists supported database flags. */
  async projectsLocationsSupportedDatabaseFlagsList(
    parent: string,
    params: SupportedDatabaseFlagsListParams = {},
    options: RequestOptions = {}
  ): Promise<ListSupportedDatabaseFlagsResponse> {
    return this.request<ListSupportedDatabaseFlagsResponse>(
      "GET",
      expandPath("/v1beta/{parent}/supportedDatabaseFlags", { parent }),
      query(params, { pageSize: params.pageSize, pageToken: params.pageToken }),
      undefined,
      options
    );
  }

  /** `GET /v1beta/{parent}/users` — lists users in a given project and location. */
  async projectsLocationsClustersUsersList(
    parent: string,
    params: UsersListParams = {},
    options: RequestOptions = {}
  ): Promise<ListUsersResponse> {
    return this.request<ListUsersResponse>("GET", expandPath("/v1beta/{parent}/users", { parent }), query(params, {
      filter: params.filter,
      orderBy: params.orderBy,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    }), undefined, options);
  }

  /** `POST /v1beta/{parent}/users` — creates a new User. */
  async projectsLocationsClustersUsersCreate(
    parent: string,
    body: User,
    params: UsersCreateParams = {},
    options: RequestOptions = {}
  ): Promise<User> {
    return this.request<User>("POST", expandPath("/v1beta/{parent}/users", { parent }), query(params, {
      requestId: params.requestId,
      userId: params.userId,
      validateOnly: params.validateOnly,
    }), body, options);
  }

  /** `POST /v1beta/{parent}:generateClientCertificate` — generates a client certificate signed by the Cluster CA. */
  async projectsLocationsClustersGenerateClientCertificate(
    parent: string,
    body: RequestPayload = {},
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<GenerateClientCertificateResponse> {
    return this.request<GenerateClientCertificateResponse>(
      "POST",
      expandPath("/v1beta/{parent}:generateClientCertificate", { parent }),
      query(params, {}),
      body,
      options
    );
  }

  private async request<T>(
    method: HttpMethod,
    path: string,
    search: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const effective = { ...search };
    if (this.apiKey !== undefined && effective.key === undefined) {
      effective.key = this.apiKey;
    }
    const url = this.buildUrl(path, effective);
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
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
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
