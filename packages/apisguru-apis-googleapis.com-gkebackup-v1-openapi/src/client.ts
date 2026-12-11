/**
 * Zero-dependency TypeScript SDK for the Backup for GKE API
 * (`apisguru-apis-googleapis.com-gkebackup-v1-openapi`).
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
  { method: "DELETE", path: "/v1/{name}", operationId: "gkebackup.projects.locations.restorePlans.restores.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "gkebackup.projects.locations.restorePlans.restores.volumeRestores.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "gkebackup.projects.locations.restorePlans.restores.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "gkebackup.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "gkebackup.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "gkebackup.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1/{parent}/backupPlans", operationId: "gkebackup.projects.locations.backupPlans.list" },
  { method: "POST", path: "/v1/{parent}/backupPlans", operationId: "gkebackup.projects.locations.backupPlans.create" },
  { method: "GET", path: "/v1/{parent}/backups", operationId: "gkebackup.projects.locations.backupPlans.backups.list" },
  { method: "POST", path: "/v1/{parent}/backups", operationId: "gkebackup.projects.locations.backupPlans.backups.create" },
  { method: "GET", path: "/v1/{parent}/restorePlans", operationId: "gkebackup.projects.locations.restorePlans.list" },
  { method: "POST", path: "/v1/{parent}/restorePlans", operationId: "gkebackup.projects.locations.restorePlans.create" },
  { method: "GET", path: "/v1/{parent}/restores", operationId: "gkebackup.projects.locations.restorePlans.restores.list" },
  { method: "POST", path: "/v1/{parent}/restores", operationId: "gkebackup.projects.locations.restorePlans.restores.create" },
  { method: "GET", path: "/v1/{parent}/volumeBackups", operationId: "gkebackup.projects.locations.backupPlans.backups.volumeBackups.list" },
  { method: "GET", path: "/v1/{parent}/volumeRestores", operationId: "gkebackup.projects.locations.restorePlans.restores.volumeRestores.list" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "gkebackup.projects.locations.restorePlans.restores.volumeRestores.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "gkebackup.projects.locations.restorePlans.restores.volumeRestores.setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "gkebackup.projects.locations.restorePlans.restores.volumeRestores.testIamPermissions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A generic empty message, used when a response carries no payload. */
export interface Empty {
  [field: string]: unknown;
}

/** The `Status` error model returned inside failed long-running operations. */
export interface RpcStatus {
  code?: number;
  message?: string;
  details?: Record<string, unknown>[];
}

/** A long-running operation returned by mutating calls. */
export interface Operation {
  name?: string;
  done?: boolean;
  error?: RpcStatus;
  metadata?: Record<string, unknown>;
  response?: Record<string, unknown>;
}

/** A Google Cloud location. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: Record<string, unknown>;
}

/** Response for `GET /v1/{name}/locations`. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** Response for `GET /v1/{name}/operations`. */
export interface ListOperationsResponse {
  operations?: Operation[];
  nextPageToken?: string;
}

/** Request body for `POST /v1/{name}:cancel`. */
export interface CancelOperationRequest {
  [field: string]: unknown;
}

/** A reference to a namespaced Kubernetes resource. */
export interface NamespacedName {
  name?: string;
  namespace?: string;
}

/** A list of namespaced Kubernetes resources. */
export interface NamespacedNames {
  namespacedNames?: NamespacedName[];
}

/** A list of Kubernetes namespaces. */
export interface Namespaces {
  namespaces?: string[];
}

/** A Kubernetes group/kind pair. */
export interface GroupKind {
  resourceGroup?: string;
  resourceKind?: string;
}

/** Customer managed encryption key used for backup artifacts. */
export interface EncryptionKey {
  gcpKmsEncryptionKey?: string;
}

/** Information about the GKE cluster a Backup was created from. */
export interface ClusterMetadata {
  anthosVersion?: string;
  cluster?: string;
  gkeVersion?: string;
  k8sVersion?: string;
  backupCrdVersions?: Record<string, string>;
}

/** Configuration of Backups created via a BackupPlan. */
export interface BackupConfig {
  allNamespaces?: boolean;
  encryptionKey?: EncryptionKey;
  includeSecrets?: boolean;
  includeVolumeData?: boolean;
  selectedApplications?: NamespacedNames;
  selectedNamespaces?: Namespaces;
}

/** Scheduling parameters for automatically creating Backups. */
export interface Schedule {
  cronSchedule?: string;
  paused?: boolean;
}

/** Retention policy for Backups created under a BackupPlan. */
export interface RetentionPolicy {
  backupDeleteLockDays?: number;
  backupRetainDays?: number;
  locked?: boolean;
}

/** Defines the configuration and scheduling for a line of Backups. */
export interface BackupPlan {
  name?: string;
  description?: string;
  cluster?: string;
  backupConfig?: BackupConfig;
  backupSchedule?: Schedule;
  retentionPolicy?: RetentionPolicy;
  labels?: Record<string, string>;
  deactivated?: boolean;
  createTime?: string;
  updateTime?: string;
  etag?: string;
  state?: string;
  stateReason?: string;
  uid?: string;
  protectedPodCount?: number;
}

/** A single point-in-time capture of GKE cluster state. */
export interface Backup {
  name?: string;
  description?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
  completeTime?: string;
  state?: string;
  stateReason?: string;
  etag?: string;
  manual?: boolean;
  allNamespaces?: boolean;
  containsSecrets?: boolean;
  containsVolumeData?: boolean;
  clusterMetadata?: ClusterMetadata;
  encryptionKey?: EncryptionKey;
  selectedApplications?: NamespacedNames;
  selectedNamespaces?: Namespaces;
  labels?: Record<string, string>;
  deleteLockDays?: number;
  deleteLockExpireTime?: string;
  retainDays?: number;
  retainExpireTime?: string;
  configBackupSizeBytes?: string;
  sizeBytes?: string;
  podCount?: number;
  resourceCount?: number;
  volumeCount?: number;
}

/** Scope of cluster-scoped resources to restore. */
export interface ClusterResourceRestoreScope {
  allGroupKinds?: boolean;
  excludedGroupKinds?: GroupKind[];
  noGroupKinds?: boolean;
  selectedGroupKinds?: GroupKind[];
}

/** Filtering criteria limiting the scope of a transformation. */
export interface ResourceFilter {
  groupKinds?: GroupKind[];
  jsonPath?: string;
  namespaces?: string[];
}

/** A transformation rule action (JSON Patch style). */
export interface TransformationRuleAction {
  op?: string;
  fromPath?: string;
  path?: string;
  value?: string;
}

/** A transformation rule applied to Kubernetes resources on restore. */
export interface TransformationRule {
  description?: string;
  fieldActions?: TransformationRuleAction[];
  resourceFilter?: ResourceFilter;
}

/** A substitution rule applied to Kubernetes resources on restore. */
export interface SubstitutionRule {
  targetGroupKinds?: GroupKind[];
  targetJsonPath?: string;
  targetNamespaces?: string[];
  originalValuePattern?: string;
  newValue?: string;
}

/** Configuration of a restore. */
export interface RestoreConfig {
  allNamespaces?: boolean;
  excludedNamespaces?: Namespaces;
  selectedNamespaces?: Namespaces;
  selectedApplications?: NamespacedNames;
  noNamespaces?: boolean;
  clusterResourceConflictPolicy?: string;
  clusterResourceRestoreScope?: ClusterResourceRestoreScope;
  namespacedResourceRestoreMode?: string;
  volumeDataRestorePolicy?: string;
  substitutionRules?: SubstitutionRule[];
  transformationRules?: TransformationRule[];
}

/** The configuration of a series of Restore operations. */
export interface RestorePlan {
  name?: string;
  description?: string;
  backupPlan?: string;
  cluster?: string;
  restoreConfig?: RestoreConfig;
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
  etag?: string;
  state?: string;
  stateReason?: string;
  uid?: string;
}

/** A restore of some portion of a Backup into a target cluster. */
export interface Restore {
  name?: string;
  description?: string;
  backup?: string;
  cluster?: string;
  restoreConfig?: RestoreConfig;
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
  completeTime?: string;
  etag?: string;
  state?: string;
  stateReason?: string;
  uid?: string;
  resourcesExcludedCount?: number;
  resourcesFailedCount?: number;
  resourcesRestoredCount?: number;
  volumesRestoredCount?: number;
}

/** The backup of a specific persistent volume. */
export interface VolumeBackup {
  name?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
  completeTime?: string;
  sourcePvc?: NamespacedName;
  state?: string;
  stateMessage?: string;
  etag?: string;
  format?: string;
  diskSizeBytes?: string;
  storageBytes?: string;
  volumeBackupHandle?: string;
}

/** The restore of a volume from a VolumeBackup. */
export interface VolumeRestore {
  name?: string;
  uid?: string;
  createTime?: string;
  updateTime?: string;
  completeTime?: string;
  targetPvc?: NamespacedName;
  volumeBackup?: string;
  volumeHandle?: string;
  volumeType?: string;
  state?: string;
  stateMessage?: string;
  etag?: string;
}

/** Response for listing BackupPlans. */
export interface ListBackupPlansResponse {
  backupPlans?: BackupPlan[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response for listing Backups. */
export interface ListBackupsResponse {
  backups?: Backup[];
  nextPageToken?: string;
}

/** Response for listing RestorePlans. */
export interface ListRestorePlansResponse {
  restorePlans?: RestorePlan[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response for listing Restores. */
export interface ListRestoresResponse {
  restores?: Restore[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** Response for listing VolumeBackups. */
export interface ListVolumeBackupsResponse {
  volumeBackups?: VolumeBackup[];
  nextPageToken?: string;
}

/** Response for listing VolumeRestores. */
export interface ListVolumeRestoresResponse {
  volumeRestores?: VolumeRestore[];
  nextPageToken?: string;
}

/** A textual expression in the Common Expression Language. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Associates members (principals) with a role. */
export interface Binding {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** Audit logging configuration for a permission type. */
export interface AuditLogConfig {
  logType?: string;
  exemptedMembers?: string[];
}

/** Audit configuration for a service. */
export interface AuditConfig {
  service?: string;
  auditLogConfigs?: AuditLogConfig[];
}

/** An IAM policy. */
export interface Policy {
  version?: number;
  bindings?: Binding[];
  auditConfigs?: AuditConfig[];
  etag?: string;
}

/** Request body for `setIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: Policy;
  updateMask?: string;
}

/** Request body for `testIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response for `testIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** Parameters shared by every path of the API (Google common query params). */
export interface CommonQuery {
  xgafv?: "1" | "2";
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Common query params plus pagination. */
export interface PageParams extends CommonQuery {
  pageSize?: number;
  pageToken?: string;
}

/** Common query params plus list filtering. */
export interface ListParams extends PageParams {
  filter?: string;
  orderBy?: string;
}

/** Query params for deleting a Restore. */
export interface DeleteRestoreParams extends CommonQuery {
  etag?: string;
  force?: boolean;
}

/** Query params for patching a Restore. */
export interface PatchRestoreParams extends CommonQuery {
  updateMask?: string;
}

/** Query params for `getIamPolicy`. */
export interface GetIamPolicyParams extends CommonQuery {
  requestedPolicyVersion?: number;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Supplies a bearer token for a request. */
export interface TokenSource {
  getToken(): Promise<string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as a bearer `Authorization` header. */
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

/** Constructor options for {@link OAuthClient}: client options plus a token source. */
export interface OAuthClientOptions extends ClientOptions {
  /** Bearer-token source. Refreshes are single-flight across concurrent requests. */
  auth: TokenSource;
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

const DEFAULT_BASE_URL = "https://gkebackup.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([a-zA-Z0-9_]+)\}/g;
const CRLF = /[\r\n]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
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
 * Fill `{placeholder}` segments of a path template.
 *
 * Resource names are hierarchical (`projects/p/locations/l/...`), so each
 * slash-separated segment is percent-encoded while the separators are kept.
 */
function renderPath(template: string, params: Record<string, string>): string {
  return template.replace(PATH_PARAM, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return value
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
  });
}

/** Map the Google common query parameters onto their wire names. */
function commonQuery(params: CommonQuery): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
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
 * Typed client for the Backup for GKE API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const plans = await client.listBackupPlans("projects/p/locations/us-central1");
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
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1/{name}` — deletes an existing Restore. */
  async deleteRestore(name: string, params: DeleteRestoreParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.send<Operation>(
      "DELETE",
      "/v1/{name}",
      { name },
      { ...commonQuery(params), etag: params.etag, force: params.force },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}` — retrieves a single VolumeRestore. */
  async getVolumeRestore(name: string, params: CommonQuery = {}, options: RequestOptions = {}): Promise<VolumeRestore> {
    return this.send<VolumeRestore>("GET", "/v1/{name}", { name }, commonQuery(params), undefined, options);
  }

  /** `PATCH /v1/{name}` — updates a Restore. */
  async patchRestore(
    name: string,
    body: Restore,
    params: PatchRestoreParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>(
      "PATCH",
      "/v1/{name}",
      { name },
      { ...commonQuery(params), updateMask: params.updateMask },
      body,
      options
    );
  }

  /** `GET /v1/{name}/locations` — lists supported locations. */
  async listLocations(name: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    return this.send<ListLocationsResponse>(
      "GET",
      "/v1/{name}/locations",
      { name },
      { ...commonQuery(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/operations` — lists long-running operations. */
  async listOperations(name: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.send<ListOperationsResponse>(
      "GET",
      "/v1/{name}/operations",
      { name },
      { ...commonQuery(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` — starts asynchronous operation cancellation. */
  async cancelOperation(
    name: string,
    body: CancelOperationRequest = {},
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.send<Empty>("POST", "/v1/{name}:cancel", { name }, commonQuery(params), body, options);
  }

  /** `GET /v1/{parent}/backupPlans` — lists BackupPlans in a location. */
  async listBackupPlans(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListBackupPlansResponse> {
    return this.send<ListBackupPlansResponse>(
      "GET",
      "/v1/{parent}/backupPlans",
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

  /** `POST /v1/{parent}/backupPlans` — creates a BackupPlan. */
  async createBackupPlan(
    parent: string,
    body: BackupPlan,
    params: CommonQuery & { backupPlanId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>(
      "POST",
      "/v1/{parent}/backupPlans",
      { parent },
      { ...commonQuery(params), backupPlanId: params.backupPlanId },
      body,
      options
    );
  }

  /** `GET /v1/{parent}/backups` — lists Backups of a BackupPlan. */
  async listBackups(parent: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListBackupsResponse> {
    return this.send<ListBackupsResponse>(
      "GET",
      "/v1/{parent}/backups",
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

  /** `POST /v1/{parent}/backups` — creates a Backup. */
  async createBackup(
    parent: string,
    body: Backup,
    params: CommonQuery & { backupId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>(
      "POST",
      "/v1/{parent}/backups",
      { parent },
      { ...commonQuery(params), backupId: params.backupId },
      body,
      options
    );
  }

  /** `GET /v1/{parent}/restorePlans` — lists RestorePlans in a location. */
  async listRestorePlans(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListRestorePlansResponse> {
    return this.send<ListRestorePlansResponse>(
      "GET",
      "/v1/{parent}/restorePlans",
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

  /** `POST /v1/{parent}/restorePlans` — creates a RestorePlan. */
  async createRestorePlan(
    parent: string,
    body: RestorePlan,
    params: CommonQuery & { restorePlanId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>(
      "POST",
      "/v1/{parent}/restorePlans",
      { parent },
      { ...commonQuery(params), restorePlanId: params.restorePlanId },
      body,
      options
    );
  }

  /** `GET /v1/{parent}/restores` — lists Restores of a RestorePlan. */
  async listRestores(parent: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListRestoresResponse> {
    return this.send<ListRestoresResponse>(
      "GET",
      "/v1/{parent}/restores",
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

  /** `POST /v1/{parent}/restores` — creates a Restore. */
  async createRestore(
    parent: string,
    body: Restore,
    params: CommonQuery & { restoreId?: string } = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>(
      "POST",
      "/v1/{parent}/restores",
      { parent },
      { ...commonQuery(params), restoreId: params.restoreId },
      body,
      options
    );
  }

  /** `GET /v1/{parent}/volumeBackups` — lists VolumeBackups of a Backup. */
  async listVolumeBackups(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListVolumeBackupsResponse> {
    return this.send<ListVolumeBackupsResponse>(
      "GET",
      "/v1/{parent}/volumeBackups",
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

  /** `GET /v1/{parent}/volumeRestores` — lists VolumeRestores of a Restore. */
  async listVolumeRestores(
    parent: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<ListVolumeRestoresResponse> {
    return this.send<ListVolumeRestoresResponse>(
      "GET",
      "/v1/{parent}/volumeRestores",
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

  /** `GET /v1/{resource}:getIamPolicy` — reads the IAM policy of a resource. */
  async getIamPolicy(
    resource: string,
    params: GetIamPolicyParams = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.send<Policy>(
      "GET",
      "/v1/{resource}:getIamPolicy",
      { resource },
      { ...commonQuery(params), "options.requestedPolicyVersion": params.requestedPolicyVersion },
      undefined,
      options
    );
  }

  /** `POST /v1/{resource}:setIamPolicy` — replaces the IAM policy of a resource. */
  async setIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.send<Policy>("POST", "/v1/{resource}:setIamPolicy", { resource }, commonQuery(params), body, options);
  }

  /** `POST /v1/{resource}:testIamPermissions` — returns caller permissions on a resource. */
  async testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    params: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.send<TestIamPermissionsResponse>(
      "POST",
      "/v1/{resource}:testIamPermissions",
      { resource },
      commonQuery(params),
      body,
      options
    );
  }

  private async send<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(renderPath(pathTemplate, pathParams), this.withApiKey(query));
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private withApiKey(query: Record<string, QueryValue>): Record<string, QueryValue> {
    if (this.apiKey === undefined || query.key !== undefined) {
      return query;
    }
    return { ...query, key: this.apiKey };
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

/** Attach a bearer token to a request, keeping CRLF injection protection. */
function withBearer(init: RequestInit | undefined, token: string): RequestInit {
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
  return { ...init, headers };
}

/**
 * Client that resolves its bearer token per request through a
 * {@link TokenSource} and refreshes exactly once on a `401 Unauthorized`.
 *
 * Concurrent requests share one in-flight refresh, so a burst of calls never
 * mints duplicate tokens.
 */
export class OAuthClient extends OrchidClient {
  readonly auth: TokenSource;

  constructor(options: OAuthClientOptions) {
    const auth = options.auth;
    const inner: FetchLike = options.fetch ?? globalThis.fetch;
    const authorized: FetchLike = async (input, init) => {
      const response = await inner(input, withBearer(init, await auth.getToken()));
      if (response.status !== 401) {
        return response;
      }
      const invalidatable = auth as TokenSource & { invalidate?: () => void };
      invalidatable.invalidate?.();
      return inner(input, withBearer(init, await auth.getToken()));
    };
    super({ ...options, fetch: authorized });
    this.auth = auth;
  }
}
