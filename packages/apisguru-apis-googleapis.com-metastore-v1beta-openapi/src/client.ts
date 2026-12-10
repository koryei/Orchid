/**
 * Zero-dependency TypeScript SDK for the Dataproc Metastore API
 * (`apisguru-apis-googleapis.com-metastore-v1beta-openapi`).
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
  { method: "DELETE", path: "/v1beta/{name}", operationId: "metastore.projects.locations.services.migrationExecutions.delete" },
  { method: "GET", path: "/v1beta/{name}", operationId: "metastore.projects.locations.services.metadataImports.get" },
  { method: "PATCH", path: "/v1beta/{name}", operationId: "metastore.projects.locations.services.metadataImports.patch" },
  { method: "GET", path: "/v1beta/{name}/locations", operationId: "metastore.projects.locations.list" },
  { method: "GET", path: "/v1beta/{name}/operations", operationId: "metastore.projects.locations.operations.list" },
  { method: "POST", path: "/v1beta/{name}:cancel", operationId: "metastore.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1beta/{parent}/backups", operationId: "metastore.projects.locations.services.backups.list" },
  { method: "POST", path: "/v1beta/{parent}/backups", operationId: "metastore.projects.locations.services.backups.create" },
  { method: "GET", path: "/v1beta/{parent}/federations", operationId: "metastore.projects.locations.federations.list" },
  { method: "POST", path: "/v1beta/{parent}/federations", operationId: "metastore.projects.locations.federations.create" },
  { method: "GET", path: "/v1beta/{parent}/metadataImports", operationId: "metastore.projects.locations.services.metadataImports.list" },
  { method: "POST", path: "/v1beta/{parent}/metadataImports", operationId: "metastore.projects.locations.services.metadataImports.create" },
  { method: "GET", path: "/v1beta/{parent}/services", operationId: "metastore.projects.locations.services.list" },
  { method: "POST", path: "/v1beta/{parent}/services", operationId: "metastore.projects.locations.services.create" },
  { method: "GET", path: "/v1beta/{resource}:getIamPolicy", operationId: "metastore.projects.locations.services.databases.tables.getIamPolicy" },
  { method: "POST", path: "/v1beta/{resource}:removeIamPolicy", operationId: "metastore.projects.locations.services.removeIamPolicy" },
  { method: "POST", path: "/v1beta/{resource}:setIamPolicy", operationId: "metastore.projects.locations.services.databases.tables.setIamPolicy" },
  { method: "POST", path: "/v1beta/{resource}:testIamPermissions", operationId: "metastore.projects.locations.services.databases.tables.testIamPermissions" },
  { method: "POST", path: "/v1beta/{service}:alterLocation", operationId: "metastore.projects.locations.services.alterLocation" },
  { method: "POST", path: "/v1beta/{service}:alterTableProperties", operationId: "metastore.projects.locations.services.alterTableProperties" },
  { method: "POST", path: "/v1beta/{service}:exportMetadata", operationId: "metastore.projects.locations.services.exportMetadata" },
  { method: "POST", path: "/v1beta/{service}:moveTableToDatabase", operationId: "metastore.projects.locations.services.moveTableToDatabase" },
  { method: "POST", path: "/v1beta/{service}:queryMetadata", operationId: "metastore.projects.locations.services.queryMetadata" },
  { method: "POST", path: "/v1beta/{service}:restore", operationId: "metastore.projects.locations.services.restore" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Arbitrary JSON object used for request bodies and free-form payloads. */
export type JsonObject = Record<string, unknown>;

/** The `Status` error model shared by Google APIs. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** A long-running operation returned by mutating calls. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: JsonObject;
  readonly response?: JsonObject;
  readonly error?: Status;
}

/** Generic empty payload. */
export type Empty = Record<string, never>;

/** Request message for `Operations.CancelOperation`. */
export interface CancelOperationRequest {
  readonly [field: string]: unknown;
}

/** A Google Cloud location. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly metadata?: JsonObject;
}

/** Response from `projects.locations.list`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** Response from `projects.locations.operations.list`. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** A metastore backup resource. */
export interface Backup {
  readonly name?: string;
  readonly description?: string;
  readonly state?: string;
  readonly createTime?: string;
  readonly endTime?: string;
  readonly restoringServices?: readonly string[];
  readonly serviceRevision?: Service;
}

/** A managed metastore service. */
export interface Service {
  readonly name?: string;
  readonly uid?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly endpointUri?: string;
  readonly artifactGcsUri?: string;
  readonly state?: string;
  readonly stateMessage?: string;
  readonly port?: number;
  readonly tier?: string;
  readonly releaseChannel?: string;
  readonly databaseType?: string;
  readonly network?: string;
  readonly labels?: Record<string, string>;
  readonly encryptionConfig?: JsonObject;
  readonly hiveMetastoreConfig?: JsonObject;
  readonly maintenanceWindow?: JsonObject;
  readonly metadataIntegration?: JsonObject;
  readonly metadataManagementActivity?: JsonObject;
  readonly networkConfig?: JsonObject;
  readonly scalingConfig?: JsonObject;
  readonly scheduledBackup?: JsonObject;
  readonly telemetryConfig?: JsonObject;
}

/** A backend metastore of a federation. */
export interface BackendMetastore {
  readonly metastoreType?: string;
  readonly name?: string;
}

/** A federation of multiple backend metastores. */
export interface Federation {
  readonly name?: string;
  readonly uid?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly endpointUri?: string;
  readonly state?: string;
  readonly stateMessage?: string;
  readonly version?: string;
  readonly labels?: Record<string, string>;
  readonly backendMetastores?: Record<string, BackendMetastore>;
}

/** A database dump source for a metadata import. */
export interface DatabaseDump {
  readonly databaseType?: string;
  readonly gcsUri?: string;
  readonly sourceDatabase?: string;
  readonly type?: string;
}

/** A metastore resource that imports metadata. */
export interface MetadataImport {
  readonly name?: string;
  readonly description?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly endTime?: string;
  readonly state?: string;
  readonly databaseDump?: DatabaseDump;
}

/** Response from `projects.locations.services.backups.list`. */
export interface ListBackupsResponse {
  readonly backups?: readonly Backup[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Response from `projects.locations.federations.list`. */
export interface ListFederationsResponse {
  readonly federations?: readonly Federation[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Response from `projects.locations.services.metadataImports.list`. */
export interface ListMetadataImportsResponse {
  readonly metadataImports?: readonly MetadataImport[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Response from `projects.locations.services.list`. */
export interface ListServicesResponse {
  readonly services?: readonly Service[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Response from `projects.locations.services.removeIamPolicy`. */
export interface RemoveIamPolicyResponse {
  readonly success?: boolean;
}

/** Request message for `projects.locations.services.removeIamPolicy`. */
export interface RemoveIamPolicyRequest {
  readonly asynchronous?: boolean;
}

/** Response from `projects.locations.services.databases.tables.testIamPermissions`. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** Request message for `projects.locations.services.databases.tables.testIamPermissions`. */
export interface TestIamPermissionsRequest {
  readonly permissions?: readonly string[];
}

/** A textual CEL expression. */
export interface Expr {
  readonly title?: string;
  readonly description?: string;
  readonly expression?: string;
  readonly location?: string;
}

/** Associates principals with a role. */
export interface PolicyBinding {
  readonly role?: string;
  readonly members?: readonly string[];
  readonly condition?: Expr;
}

/** Audit logging configuration for one service. */
export interface AuditConfig {
  readonly service?: string;
  readonly auditLogConfigs?: readonly AuditLogConfig[];
}

/** Logging configuration for one permission type. */
export interface AuditLogConfig {
  readonly logType?: string;
  readonly exemptedMembers?: readonly string[];
}

/** An IAM policy. */
export interface Policy {
  readonly version?: number;
  readonly etag?: string;
  readonly bindings?: readonly PolicyBinding[];
  readonly auditConfigs?: readonly AuditConfig[];
}

/** Request message for `SetIamPolicy`. */
export interface SetIamPolicyRequest {
  readonly policy?: Policy;
  readonly updateMask?: string;
}

/** Request message for `AlterMetadataResourceLocation`. */
export interface AlterMetadataResourceLocationRequest {
  readonly resourceName?: string;
  readonly locationUri?: string;
}

/** Request message for `AlterTableProperties`. */
export interface AlterTablePropertiesRequest {
  readonly tableName?: string;
  readonly updateMask?: string;
  readonly properties?: Record<string, string>;
}

/** Request message for `ExportMetadata`. */
export interface ExportMetadataRequest {
  readonly destinationGcsFolder?: string;
  readonly databaseDumpType?: string;
  readonly requestId?: string;
}

/** Request message for `MoveTableToDatabase`. */
export interface MoveTableToDatabaseRequest {
  readonly tableName?: string;
  readonly dbName?: string;
  readonly destinationDbName?: string;
}

/** Request message for `QueryMetadata`. */
export interface QueryMetadataRequest {
  readonly query?: string;
}

/** Request message for `Restore`. */
export interface RestoreServiceRequest {
  readonly backup?: string;
  readonly backupLocation?: string;
  readonly requestId?: string;
  readonly restoreType?: string;
}

/** Constructor options for {@link DataprocMetastoreClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer`. */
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

/** Per-call options: abort signal and query-string parameters. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly query?: Record<string, QueryValue>;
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

const DEFAULT_BASE_URL = "https://metastore.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeResourceSegment(segment: string): string {
  if (segment === "." || segment === "..") {
    throw new Error(`Unsafe path segment: ${segment}`);
  }
  if (segment.includes("\\") || /%2e|%2f|%5c/i.test(segment)) {
    throw new Error(`Unsafe path segment: ${segment}`);
  }
  return encodeURIComponent(segment);
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  return raw.split("/").map(encodeResourceSegment).join("/");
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
 * Typed client for the Dataproc Metastore API.
 *
 * @example
 * const client = new DataprocMetastoreClient({ accessToken: token });
 * const services = await client.listServices("projects/p/locations/us");
 */
export class DataprocMetastoreClient {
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
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1beta/{name}` - deletes a single migration execution. */
  async deleteMigrationExecution(name: string, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1beta/{name}", { name }, options.query, undefined, options.signal);
  }

  /** `GET /v1beta/{name}` - gets details of a single import. */
  async getMetadataImport(name: string, options: RequestOptions = {}): Promise<MetadataImport> {
    return this.request<MetadataImport>("GET", "/v1beta/{name}", { name }, options.query, undefined, options.signal);
  }

  /** `PATCH /v1beta/{name}` - updates a single import. */
  async updateMetadataImport(
    name: string,
    body: MetadataImport,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1beta/{name}", { name }, options.query, body, options.signal);
  }

  /** `GET /v1beta/{name}/locations` - lists the supported locations. */
  async listLocations(name: string, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(
      "GET",
      "/v1beta/{name}/locations",
      { name },
      options.query,
      undefined,
      options.signal
    );
  }

  /** `GET /v1beta/{name}/operations` - lists operations for a parent resource. */
  async listOperations(name: string, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      "/v1beta/{name}/operations",
      { name },
      options.query,
      undefined,
      options.signal
    );
  }

  /** `POST /v1beta/{name}:cancel` - starts asynchronous cancellation of an operation. */
  async cancelOperation(
    name: string,
    body: CancelOperationRequest = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("POST", "/v1beta/{name}:cancel", { name }, options.query, body, options.signal);
  }

  /** `GET /v1beta/{parent}/backups` - lists backups in a service. */
  async listBackups(parent: string, options: RequestOptions = {}): Promise<ListBackupsResponse> {
    return this.request<ListBackupsResponse>(
      "GET",
      "/v1beta/{parent}/backups",
      { parent },
      options.query,
      undefined,
      options.signal
    );
  }

  /** `POST /v1beta/{parent}/backups` - creates a backup in a project and location. */
  async createBackup(parent: string, body: Backup, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta/{parent}/backups",
      { parent },
      options.query,
      body,
      options.signal
    );
  }

  /** `GET /v1beta/{parent}/federations` - lists federations in a project and location. */
  async listFederations(parent: string, options: RequestOptions = {}): Promise<ListFederationsResponse> {
    return this.request<ListFederationsResponse>(
      "GET",
      "/v1beta/{parent}/federations",
      { parent },
      options.query,
      undefined,
      options.signal
    );
  }

  /** `POST /v1beta/{parent}/federations` - creates a metastore federation. */
  async createFederation(
    parent: string,
    body: Federation,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta/{parent}/federations",
      { parent },
      options.query,
      body,
      options.signal
    );
  }

  /** `GET /v1beta/{parent}/metadataImports` - lists imports in a service. */
  async listMetadataImports(
    parent: string,
    options: RequestOptions = {}
  ): Promise<ListMetadataImportsResponse> {
    return this.request<ListMetadataImportsResponse>(
      "GET",
      "/v1beta/{parent}/metadataImports",
      { parent },
      options.query,
      undefined,
      options.signal
    );
  }

  /** `POST /v1beta/{parent}/metadataImports` - creates a metadata import. */
  async createMetadataImport(
    parent: string,
    body: MetadataImport,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta/{parent}/metadataImports",
      { parent },
      options.query,
      body,
      options.signal
    );
  }

  /** `GET /v1beta/{parent}/services` - lists services in a project and location. */
  async listServices(parent: string, options: RequestOptions = {}): Promise<ListServicesResponse> {
    return this.request<ListServicesResponse>(
      "GET",
      "/v1beta/{parent}/services",
      { parent },
      options.query,
      undefined,
      options.signal
    );
  }

  /** `POST /v1beta/{parent}/services` - creates a metastore service. */
  async createService(parent: string, body: Service, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta/{parent}/services",
      { parent },
      options.query,
      body,
      options.signal
    );
  }

  /** `GET /v1beta/{resource}:getIamPolicy` - gets the access control policy for a resource. */
  async getIamPolicy(resource: string, options: RequestOptions = {}): Promise<Policy> {
    return this.request<Policy>(
      "GET",
      "/v1beta/{resource}:getIamPolicy",
      { resource },
      options.query,
      undefined,
      options.signal
    );
  }

  /** `POST /v1beta/{resource}:removeIamPolicy` - removes the attached IAM policies. */
  async removeIamPolicy(
    resource: string,
    body: RemoveIamPolicyRequest = {},
    options: RequestOptions = {}
  ): Promise<RemoveIamPolicyResponse> {
    return this.request<RemoveIamPolicyResponse>(
      "POST",
      "/v1beta/{resource}:removeIamPolicy",
      { resource },
      options.query,
      body,
      options.signal
    );
  }

  /** `POST /v1beta/{resource}:setIamPolicy` - sets the access control policy on a resource. */
  async setIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      "/v1beta/{resource}:setIamPolicy",
      { resource },
      options.query,
      body,
      options.signal
    );
  }

  /** `POST /v1beta/{resource}:testIamPermissions` - returns the caller's permissions. */
  async testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      "/v1beta/{resource}:testIamPermissions",
      { resource },
      options.query,
      body,
      options.signal
    );
  }

  /** `POST /v1beta/{service}:alterLocation` - alters a metadata resource location. */
  async alterLocation(
    service: string,
    body: AlterMetadataResourceLocationRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta/{service}:alterLocation",
      { service },
      options.query,
      body,
      options.signal
    );
  }

  /** `POST /v1beta/{service}:alterTableProperties` - alters metadata table properties. */
  async alterTableProperties(
    service: string,
    body: AlterTablePropertiesRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta/{service}:alterTableProperties",
      { service },
      options.query,
      body,
      options.signal
    );
  }

  /** `POST /v1beta/{service}:exportMetadata` - exports metadata from a service. */
  async exportMetadata(
    service: string,
    body: ExportMetadataRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta/{service}:exportMetadata",
      { service },
      options.query,
      body,
      options.signal
    );
  }

  /** `POST /v1beta/{service}:moveTableToDatabase` - moves a table to another database. */
  async moveTableToDatabase(
    service: string,
    body: MoveTableToDatabaseRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta/{service}:moveTableToDatabase",
      { service },
      options.query,
      body,
      options.signal
    );
  }

  /** `POST /v1beta/{service}:queryMetadata` - queries metastore metadata. */
  async queryMetadata(
    service: string,
    body: QueryMetadataRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta/{service}:queryMetadata",
      { service },
      options.query,
      body,
      options.signal
    );
  }

  /** `POST /v1beta/{service}:restore` - restores a service from a backup. */
  async restoreService(
    service: string,
    body: RestoreServiceRequest,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta/{service}:restore",
      { service },
      options.query,
      body,
      options.signal
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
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
        signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new DataprocMetastoreClient(options)`. */
export function createClient(options: ClientOptions = {}): DataprocMetastoreClient {
  return new DataprocMetastoreClient(options);
}
