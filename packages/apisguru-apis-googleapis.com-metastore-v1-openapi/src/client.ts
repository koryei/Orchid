/**
 * Zero-dependency TypeScript SDK for the Dataproc Metastore API (v1).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. No runtime npm dependencies.
 */

/** Loose JSON object shape used for free-form Google payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A scalar that can be serialized into a query string. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call transport options. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Options accepted by the low-level {@link MetastoreClient.request}. */
export interface CallOptions extends RequestOptions {
  path?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: JsonObject;
}

/** Configuration for {@link MetastoreClient}. */
export interface MetastoreClientConfig {
  baseUrl?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  signal?: AbortSignal;
}

/** Common pagination query parameters used by every list method. */
export interface ListQuery {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Error thrown for every non-2xx response. */
export class MetastoreApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MetastoreApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://metastore.googleapis.com";

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? 0 : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 5000);
  }
  return baseDelayMs * 2 ** attempt;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeResourceName(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

// ---------------------------------------------------------------------------
// Resource types
// ---------------------------------------------------------------------------

/** A logical error model used by Google APIs. */
export interface Status extends JsonObject {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** A long-running operation returned by most mutating endpoints. */
export interface Operation extends JsonObject {
  name?: string;
  done?: boolean;
  metadata?: JsonObject;
  response?: JsonObject;
  error?: Status;
}

/** An empty response body. */
export type Empty = JsonObject;

/** A Common Expression Language expression. */
export interface Expr extends JsonObject {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Associates members with a role. */
export interface Binding extends JsonObject {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** Audit logging configuration for a service. */
export interface AuditConfig extends JsonObject {
  service?: string;
  auditLogConfigs?: JsonObject[];
}

/** An Identity and Access Management policy. */
export interface Policy extends JsonObject {
  version?: number;
  etag?: string;
  bindings?: Binding[];
  auditConfigs?: AuditConfig[];
}

/** A Google Cloud location. */
export interface Location extends JsonObject {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonObject;
}

export interface ListLocationsResponse extends JsonObject {
  locations?: Location[];
  nextPageToken?: string;
}

export interface ListOperationsResponse extends JsonObject {
  operations?: Operation[];
  nextPageToken?: string;
}

/** A managed metastore service. */
export interface Service extends JsonObject {
  name?: string;
  uid?: string;
  state?: string;
  stateMessage?: string;
  tier?: string;
  port?: number;
  endpointUri?: string;
  network?: string;
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
}

export interface ListServicesResponse extends JsonObject {
  services?: Service[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A backup of a metastore service. */
export interface Backup extends JsonObject {
  name?: string;
  description?: string;
  state?: string;
  createTime?: string;
  endTime?: string;
  restoringServices?: string[];
  serviceRevision?: Service;
}

export interface ListBackupsResponse extends JsonObject {
  backups?: Backup[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A federation of multiple backend metastores. */
export interface Federation extends JsonObject {
  name?: string;
  uid?: string;
  version?: string;
  state?: string;
  stateMessage?: string;
  endpointUri?: string;
  labels?: Record<string, string>;
  backendMetastores?: Record<string, JsonObject>;
  createTime?: string;
  updateTime?: string;
}

export interface ListFederationsResponse extends JsonObject {
  federations?: Federation[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A metastore resource that imports metadata. */
export interface MetadataImport extends JsonObject {
  name?: string;
  description?: string;
  state?: string;
  databaseDump?: JsonObject;
  createTime?: string;
  updateTime?: string;
  endTime?: string;
}

export interface ListMetadataImportsResponse extends JsonObject {
  metadataImports?: MetadataImport[];
  nextPageToken?: string;
  unreachable?: string[];
}

export type CancelOperationRequest = JsonObject;

export interface SetIamPolicyRequest extends JsonObject {
  policy?: Policy;
  updateMask?: string;
}

export interface TestIamPermissionsRequest extends JsonObject {
  permissions?: string[];
}

export interface TestIamPermissionsResponse extends JsonObject {
  permissions?: string[];
}

export interface AlterMetadataResourceLocationRequest extends JsonObject {
  resourceName?: string;
  locationUri?: string;
}

export interface AlterTablePropertiesRequest extends JsonObject {
  tableName?: string;
  updateMask?: string;
  properties?: Record<string, string>;
}

export interface ExportMetadataRequest extends JsonObject {
  destinationGcsFolder?: string;
  databaseDumpType?: string;
  requestId?: string;
}

export interface MoveTableToDatabaseRequest extends JsonObject {
  tableName?: string;
  dbName?: string;
  destinationDbName?: string;
}

export interface QueryMetadataRequest extends JsonObject {
  query?: string;
}

export interface QueryMetadataResponse extends JsonObject {
  resultManifestUri?: string;
}

export interface RestoreServiceRequest extends JsonObject {
  backup?: string;
  backupLocation?: string;
  requestId?: string;
  restoreType?: string;
}

// ---------------------------------------------------------------------------
// Endpoints
// ---------------------------------------------------------------------------

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "metastore.projects.locations.services.migrationExecutions.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "metastore.projects.locations.services.metadataImports.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "metastore.projects.locations.services.metadataImports.patch" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "metastore.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "metastore.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "metastore.projects.locations.operations.list" },
  { method: "GET", path: "/v1/{parent}/backups", operationId: "metastore.projects.locations.services.backups.list" },
  { method: "POST", path: "/v1/{parent}/backups", operationId: "metastore.projects.locations.services.backups.create" },
  { method: "GET", path: "/v1/{parent}/federations", operationId: "metastore.projects.locations.federations.list" },
  { method: "POST", path: "/v1/{parent}/federations", operationId: "metastore.projects.locations.federations.create" },
  { method: "GET", path: "/v1/{parent}/metadataImports", operationId: "metastore.projects.locations.services.metadataImports.list" },
  { method: "POST", path: "/v1/{parent}/metadataImports", operationId: "metastore.projects.locations.services.metadataImports.create" },
  { method: "GET", path: "/v1/{parent}/services", operationId: "metastore.projects.locations.services.list" },
  { method: "POST", path: "/v1/{parent}/services", operationId: "metastore.projects.locations.services.create" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "metastore.projects.locations.services.backups.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "metastore.projects.locations.services.backups.setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "metastore.projects.locations.services.testIamPermissions" },
  { method: "POST", path: "/v1/{service}:alterLocation", operationId: "metastore.projects.locations.services.alterLocation" },
  { method: "POST", path: "/v1/{service}:alterTableProperties", operationId: "metastore.projects.locations.services.alterTableProperties" },
  { method: "POST", path: "/v1/{service}:exportMetadata", operationId: "metastore.projects.locations.services.exportMetadata" },
  { method: "POST", path: "/v1/{service}:moveTableToDatabase", operationId: "metastore.projects.locations.services.moveTableToDatabase" },
  { method: "POST", path: "/v1/{service}:queryMetadata", operationId: "metastore.projects.locations.services.queryMetadata" },
  { method: "POST", path: "/v1/{service}:restore", operationId: "metastore.projects.locations.services.restore" },
];

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

/**
 * Client for the Dataproc Metastore API v1.
 *
 * Transport concerns (auth headers, timeouts, abort signals, retry with
 * exponential backoff) live in one place so endpoint methods stay one-liners.
 */
export class MetastoreClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MetastoreClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    if (config.accessToken !== undefined && config.accessToken.length > 0) {
      this.defaultHeaders.Authorization = `Bearer ${config.accessToken}`;
    }
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.retryBaseDelayMs = config.retryBaseDelayMs ?? 50;
    this.signal = config.signal;
  }

  private resolvePath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter "${key}"`);
      }
      return encodeResourceName(value);
    });
  }

  /** Resolves a relative endpoint path (plus query) against the base URL. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): string {
    const base = new URL(this.baseUrl);
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${this.resolvePath(path, pathParams)}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) {
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url.toString();
  }

  /** Performs one request with retries, timeout and abort support. */
  async request<T = JsonObject>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.path, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(
            backoffMs(attempt, this.retryBaseDelayMs, response.headers.get("Retry-After"))
          );
          continue;
        }
        throw new MetastoreApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MetastoreApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.retryBaseDelayMs, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** DELETE /v1/{name} — Deletes a single migration execution. */
  deleteMigrationExecution(
    name: string,
    query: { requestId?: string } = {},
    options?: RequestOptions
  ): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1/{name}", {
      path: { name },
      query: { requestId: query.requestId },
      ...options,
    });
  }

  /** GET /v1/{name} — Gets details of a single import. */
  getMetadataImport(name: string, options?: RequestOptions): Promise<MetadataImport> {
    return this.request<MetadataImport>("GET", "/v1/{name}", { path: { name }, ...options });
  }

  /** PATCH /v1/{name} — Updates the description of a single import. */
  patchMetadataImport(
    name: string,
    body: MetadataImport,
    query: { requestId?: string; updateMask?: string } = {},
    options?: RequestOptions
  ): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1/{name}", {
      path: { name },
      query: { requestId: query.requestId, updateMask: query.updateMask },
      body,
      ...options,
    });
  }

  /** POST /v1/{name}:cancel — Starts asynchronous cancellation on an operation. */
  cancelOperation(
    name: string,
    body: CancelOperationRequest = {},
    options?: RequestOptions
  ): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{name}:cancel", { path: { name }, body, ...options });
  }

  /** GET /v1/{name}/locations — Lists information about supported locations. */
  listLocations(name: string, query: ListQuery = {}, options?: RequestOptions): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1/{name}/locations", {
      path: { name },
      query: { ...query },
      ...options,
    });
  }

  /** GET /v1/{name}/operations — Lists operations matching a filter. */
  listOperations(name: string, query: ListQuery = {}, options?: RequestOptions): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1/{name}/operations", {
      path: { name },
      query: { ...query },
      ...options,
    });
  }

  /** GET /v1/{parent}/backups — Lists backups in a service. */
  listBackups(parent: string, query: ListQuery = {}, options?: RequestOptions): Promise<ListBackupsResponse> {
    return this.request<ListBackupsResponse>("GET", "/v1/{parent}/backups", {
      path: { parent },
      query: { ...query },
      ...options,
    });
  }

  /** POST /v1/{parent}/backups — Creates a new backup in a given project and location. */
  createBackup(
    parent: string,
    body: Backup,
    query: { backupId?: string; requestId?: string } = {},
    options?: RequestOptions
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/backups", {
      path: { parent },
      query: { backupId: query.backupId, requestId: query.requestId },
      body,
      ...options,
    });
  }

  /** GET /v1/{parent}/federations — Lists federations in a project and location. */
  listFederations(parent: string, query: ListQuery = {}, options?: RequestOptions): Promise<ListFederationsResponse> {
    return this.request<ListFederationsResponse>("GET", "/v1/{parent}/federations", {
      path: { parent },
      query: { ...query },
      ...options,
    });
  }

  /** POST /v1/{parent}/federations — Creates a metastore federation. */
  createFederation(
    parent: string,
    body: Federation,
    query: { federationId?: string; requestId?: string } = {},
    options?: RequestOptions
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/federations", {
      path: { parent },
      query: { federationId: query.federationId, requestId: query.requestId },
      body,
      ...options,
    });
  }

  /** GET /v1/{parent}/metadataImports — Lists imports in a service. */
  listMetadataImports(
    parent: string,
    query: ListQuery = {},
    options?: RequestOptions
  ): Promise<ListMetadataImportsResponse> {
    return this.request<ListMetadataImportsResponse>("GET", "/v1/{parent}/metadataImports", {
      path: { parent },
      query: { ...query },
      ...options,
    });
  }

  /** POST /v1/{parent}/metadataImports — Creates a new MetadataImport. */
  createMetadataImport(
    parent: string,
    body: MetadataImport,
    query: { metadataImportId?: string; requestId?: string } = {},
    options?: RequestOptions
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/metadataImports", {
      path: { parent },
      query: { metadataImportId: query.metadataImportId, requestId: query.requestId },
      body,
      ...options,
    });
  }

  /** GET /v1/{parent}/services — Lists services in a project and location. */
  listServices(parent: string, query: ListQuery = {}, options?: RequestOptions): Promise<ListServicesResponse> {
    return this.request<ListServicesResponse>("GET", "/v1/{parent}/services", {
      path: { parent },
      query: { ...query },
      ...options,
    });
  }

  /** POST /v1/{parent}/services — Creates a metastore service. */
  createService(
    parent: string,
    body: Service,
    query: { requestId?: string; serviceId?: string } = {},
    options?: RequestOptions
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/services", {
      path: { parent },
      query: { requestId: query.requestId, serviceId: query.serviceId },
      body,
      ...options,
    });
  }

  /** GET /v1/{resource}:getIamPolicy — Gets the access control policy for a resource. */
  getIamPolicy(
    resource: string,
    query: { requestedPolicyVersion?: number } = {},
    options?: RequestOptions
  ): Promise<Policy> {
    return this.request<Policy>("GET", "/v1/{resource}:getIamPolicy", {
      path: { resource },
      query: { "options.requestedPolicyVersion": query.requestedPolicyVersion },
      ...options,
    });
  }

  /** POST /v1/{resource}:setIamPolicy — Sets the access control policy on a resource. */
  setIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    options?: RequestOptions
  ): Promise<Policy> {
    return this.request<Policy>("POST", "/v1/{resource}:setIamPolicy", {
      path: { resource },
      body,
      ...options,
    });
  }

  /** POST /v1/{resource}:testIamPermissions — Returns the caller's permissions on a resource. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options?: RequestOptions
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1/{resource}:testIamPermissions", {
      path: { resource },
      body,
      ...options,
    });
  }

  /** POST /v1/{service}:alterLocation — Alters a metadata resource location. */
  alterLocation(
    service: string,
    body: AlterMetadataResourceLocationRequest,
    options?: RequestOptions
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{service}:alterLocation", {
      path: { service },
      body,
      ...options,
    });
  }

  /** POST /v1/{service}:alterTableProperties — Alters metadata table properties. */
  alterTableProperties(
    service: string,
    body: AlterTablePropertiesRequest,
    options?: RequestOptions
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{service}:alterTableProperties", {
      path: { service },
      body,
      ...options,
    });
  }

  /** POST /v1/{service}:exportMetadata — Exports metadata from a service. */
  exportMetadata(
    service: string,
    body: ExportMetadataRequest,
    options?: RequestOptions
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{service}:exportMetadata", {
      path: { service },
      body,
      ...options,
    });
  }

  /** POST /v1/{service}:moveTableToDatabase — Moves a table to another database. */
  moveTableToDatabase(
    service: string,
    body: MoveTableToDatabaseRequest,
    options?: RequestOptions
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{service}:moveTableToDatabase", {
      path: { service },
      body,
      ...options,
    });
  }

  /** POST /v1/{service}:queryMetadata — Queries Dataproc Metastore metadata. */
  queryMetadata(
    service: string,
    body: QueryMetadataRequest,
    options?: RequestOptions
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{service}:queryMetadata", {
      path: { service },
      body,
      ...options,
    });
  }

  /** POST /v1/{service}:restore — Restores a service from a backup. */
  restoreService(
    service: string,
    body: RestoreServiceRequest,
    options?: RequestOptions
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{service}:restore", {
      path: { service },
      body,
      ...options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: MetastoreClientConfig = {}): MetastoreClient {
  return new MetastoreClient(config);
}
