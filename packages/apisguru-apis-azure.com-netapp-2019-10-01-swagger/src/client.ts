/**
 * Zero-dependency TypeScript SDK for the Microsoft NetApp Azure Resource Provider
 * (`apisguru-apis-azure.com-netapp-2019-10-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.NetApp/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkFilePathAvailability",
    operationId: "NetAppResource_CheckFilePathAvailability",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkNameAvailability",
    operationId: "NetAppResource_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts",
    operationId: "Accounts_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
    operationId: "Accounts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
    operationId: "Accounts_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
    operationId: "Accounts_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
    operationId: "Accounts_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools",
    operationId: "Pools_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
    operationId: "Pools_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
    operationId: "Pools_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
    operationId: "Pools_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
    operationId: "Pools_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes",
    operationId: "Volumes_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
    operationId: "Volumes_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
    operationId: "Volumes_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
    operationId: "Volumes_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
    operationId: "Volumes_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/authorizeReplication",
    operationId: "Volumes_AuthorizeReplication",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/breakReplication",
    operationId: "Volumes_BreakReplication",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/deleteReplication",
    operationId: "Volumes_DeleteReplication",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/mountTargets",
    operationId: "MountTargets_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/replicationStatus",
    operationId: "Volumes_ReplicationStatus",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/resyncReplication",
    operationId: "Volumes_ResyncReplication",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots",
    operationId: "Snapshots_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
    operationId: "Snapshots_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
    operationId: "Snapshots_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
    operationId: "Snapshots_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
    operationId: "Snapshots_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Service level of a capacity pool or volume. */
export type ServiceLevel = "Standard" | "Premium" | "Ultra";

/** Kind of resource whose name is being validated. */
export type CheckNameResourceType =
  | "Microsoft.NetApp/netAppAccounts"
  | "Microsoft.NetApp/netAppAccounts/capacityPools"
  | "Microsoft.NetApp/netAppAccounts/capacityPools/volumes"
  | "Microsoft.NetApp/netAppAccounts/capacityPools/volumes/snapshots";

/** Tags attached to an Azure resource. */
export type ResourceTags = Record<string, string>;

/** An Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: ResourceTags;
}

/** Active Directory configuration of a NetApp account. */
export interface ActiveDirectory {
  readonly activeDirectoryId?: string;
  readonly dns?: string;
  readonly domain?: string;
  readonly organizationalUnit?: string;
  readonly password?: string;
  readonly smbServerName?: string;
  readonly status?: string;
  readonly username?: string;
}

/** NetApp account properties. */
export interface AccountProperties {
  readonly activeDirectories?: readonly ActiveDirectory[];
  readonly provisioningState?: string;
}

/** NetApp account resource. */
export interface NetAppAccount extends Resource {
  readonly location: string;
  readonly properties?: AccountProperties;
}

/** NetApp account patch resource. */
export interface NetAppAccountPatch extends Resource {
  readonly properties?: AccountProperties;
}

/** List of NetApp account resources. */
export interface NetAppAccountList {
  readonly value?: readonly NetAppAccount[];
}

/** Capacity pool properties. */
export interface PoolProperties {
  readonly poolId?: string;
  readonly provisioningState?: string;
  readonly serviceLevel: ServiceLevel;
  readonly size: number;
}

/** Patchable capacity pool properties. */
export interface PoolPatchProperties {
  readonly serviceLevel?: ServiceLevel;
  readonly size?: number;
}

/** Capacity pool resource. */
export interface CapacityPool extends Resource {
  readonly location: string;
  readonly properties: PoolProperties;
}

/** Capacity pool patch resource. */
export interface CapacityPoolPatch extends Resource {
  readonly properties?: PoolPatchProperties;
}

/** List of capacity pool resources. */
export interface CapacityPoolList {
  readonly value?: readonly CapacityPool[];
}

/** Volume export policy rule. */
export interface ExportPolicyRule {
  readonly allowedClients?: string;
  readonly cifs?: boolean;
  readonly nfsv3?: boolean;
  readonly nfsv41?: boolean;
  readonly ruleIndex?: number;
  readonly unixReadOnly?: boolean;
  readonly unixReadWrite?: boolean;
}

/** Volume export policy. */
export interface ExportPolicy {
  readonly rules?: readonly ExportPolicyRule[];
}

/** Replication properties of a volume. */
export interface ReplicationObject {
  readonly endpointType?: "src" | "dst";
  readonly remoteVolumeRegion?: string;
  readonly remoteVolumeResourceId: string;
  readonly replicationId?: string;
  readonly replicationSchedule: "_10minutely" | "hourly" | "daily" | "weekly" | "monthly";
}

/** Data protection settings of a volume. */
export interface VolumeDataProtection {
  readonly replication?: ReplicationObject;
}

/** Volume properties. */
export interface VolumeProperties {
  readonly baremetalTenantId?: string;
  readonly creationToken: string;
  readonly dataProtection?: VolumeDataProtection;
  readonly exportPolicy?: ExportPolicy;
  readonly fileSystemId?: string;
  readonly isRestoring?: boolean;
  readonly mountTargets?: readonly MountTargetList[];
  readonly protocolTypes?: readonly string[];
  readonly provisioningState?: string;
  readonly serviceLevel?: ServiceLevel;
  readonly snapshotId?: string;
  readonly subnetId: string;
  readonly usageThreshold: number;
  readonly volumeType?: string;
}

/** Patchable volume properties. */
export interface VolumePatchProperties {
  readonly exportPolicy?: ExportPolicy;
  readonly serviceLevel?: ServiceLevel;
  readonly usageThreshold?: number;
}

/** Volume resource. */
export interface Volume extends Resource {
  readonly location: string;
  readonly properties: VolumeProperties;
}

/** Volume patch resource. */
export interface VolumePatch extends Resource {
  readonly properties?: VolumePatchProperties;
}

/** List of volume resources. */
export interface VolumeList {
  readonly value?: readonly Volume[];
}

/** Mount target properties. */
export interface MountTargetProperties {
  readonly endIp?: string;
  readonly fileSystemId: string;
  readonly gateway?: string;
  readonly ipAddress?: string;
  readonly mountTargetId?: string;
  readonly netmask?: string;
  readonly provisioningState?: string;
  readonly smbServerFqdn?: string;
  readonly startIp?: string;
  readonly subnet?: string;
}

/** Mount target resource. */
export interface MountTarget extends Resource {
  readonly location: string;
  readonly properties: MountTargetProperties;
}

/** List of mount targets. */
export interface MountTargetList {
  readonly value?: readonly MountTarget[];
}

/** Snapshot properties. */
export interface SnapshotProperties {
  readonly created?: string;
  readonly fileSystemId?: string;
  readonly provisioningState?: string;
  readonly snapshotId?: string;
}

/** Snapshot of a volume. */
export interface Snapshot extends Resource {
  readonly location: string;
  readonly properties?: SnapshotProperties;
}

/** Snapshot patch payload. */
export interface SnapshotPatch {
  readonly tags?: ResourceTags;
}

/** List of snapshots. */
export interface SnapshotsList {
  readonly value?: readonly Snapshot[];
}

/** Replication status of a volume. */
export interface ReplicationStatus {
  readonly errorMessage?: string;
  readonly healthy?: boolean;
  readonly mirrorState?: "Uninitialized" | "Mirrored" | "Broken";
  readonly relationshipStatus?: "Idle" | "Transferring";
  readonly totalProgress?: string;
}

/** Authorize replication request body. */
export interface AuthorizeRequest {
  readonly remoteVolumeResourceId?: string;
}

/** Resource name availability request content. */
export interface ResourceNameAvailabilityRequest {
  readonly name: string;
  readonly resourceGroup: string;
  readonly type: CheckNameResourceType;
}

/** Information regarding availability of a resource name. */
export interface ResourceNameAvailability {
  readonly isAvailable?: boolean;
  readonly message?: string;
  readonly reason?: "Invalid" | "AlreadyExists";
}

/** Dimension of a metric. */
export interface Dimension {
  readonly displayName?: string;
  readonly name?: string;
}

/** Metric specification of an operation. */
export interface MetricSpecification {
  readonly aggregationType?: string;
  readonly category?: string;
  readonly dimensions?: readonly Dimension[];
  readonly displayDescription?: string;
  readonly displayName?: string;
  readonly fillGapWithZero?: boolean;
  readonly name?: string;
  readonly resourceIdDimensionNameOverride?: string;
  readonly unit?: string;
}

/** One property of an operation, including metric specifications. */
export interface ServiceSpecification {
  readonly metricSpecifications?: readonly MetricSpecification[];
}

/** Properties of an operation. */
export interface OperationProperties {
  readonly serviceSpecification?: ServiceSpecification;
}

/** Microsoft.NetApp REST API operation definition. */
export interface Operation {
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: OperationProperties;
}

/** Result of the request to list NetApp operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Default subscription ID used when a path parameter is omitted. */
  subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Path parameters shared by every subscription-scoped operation. */
export interface SubscriptionParams {
  readonly subscriptionId?: string;
}

/** Path parameters identifying a NetApp account. */
export interface AccountParams extends SubscriptionParams {
  readonly resourceGroupName: string;
  readonly accountName: string;
}

/** Path parameters identifying a capacity pool. */
export interface PoolParams extends AccountParams {
  readonly poolName: string;
}

/** Path parameters identifying a volume. */
export interface VolumeParams extends PoolParams {
  readonly volumeName: string;
}

/** Path parameters identifying a snapshot. */
export interface SnapshotParams extends VolumeParams {
  readonly snapshotName: string;
}

/** Path parameters identifying a location-scoped availability check. */
export interface LocationParams extends SubscriptionParams {
  readonly location: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-10-01";
const PROVIDER = "/providers/Microsoft.NetApp";
const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.NetApp";
const ACCOUNTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts";
const ACCOUNT = `${ACCOUNTS}/{accountName}`;
const POOLS = `${ACCOUNT}/capacityPools`;
const POOL = `${POOLS}/{poolName}`;
const VOLUMES = `${POOL}/volumes`;
const VOLUME = `${VOLUMES}/{volumeName}`;
const SNAPSHOTS = `${VOLUME}/snapshots`;
const SNAPSHOT = `${SNAPSHOTS}/{snapshotName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/** Parse a `Retry-After` header expressed as delta-seconds or an HTTP date. */
function parseRetryAfter(header: string | null): number | null {
  if (header === null) {
    return null;
  }
  const trimmed = header.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds >= 0 ? seconds * 1000 : null;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return null;
  }
  return Math.max(date - Date.now(), 0);
}

/**
 * Typed client for the Microsoft NetApp Azure Resource Provider API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId });
 * const accounts = await client.listAccounts({ resourceGroupName: "myRG" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private inflightToken: Promise<string | undefined> | null = null;
  private tokenGeneration = 0;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue | undefined> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const supplied = Object.hasOwn(pathParams, key) ? pathParams[key] : undefined;
      const value = supplied === undefined && key === "subscriptionId" ? this.subscriptionId : supplied;
      if (value === undefined || value === "") {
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.NetApp/operations` — list provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", `${PROVIDER}/operations`, {}, this.versionQuery(options), undefined, options);
  }

  /** `POST .../locations/{location}/checkFilePathAvailability` — check a file path. */
  async checkFilePathAvailability(
    params: LocationParams,
    body: ResourceNameAvailabilityRequest,
    options: RequestOptions = {}
  ): Promise<ResourceNameAvailability> {
    return this.request<ResourceNameAvailability>(
      "POST",
      `${SUBSCRIPTION_BASE}/locations/{location}/checkFilePathAvailability`,
      { ...params },
      this.versionQuery(options),
      body,
      options
    );
  }

  /** `POST .../locations/{location}/checkNameAvailability` — check a resource name. */
  async checkNameAvailability(
    params: LocationParams,
    body: ResourceNameAvailabilityRequest,
    options: RequestOptions = {}
  ): Promise<ResourceNameAvailability> {
    return this.request<ResourceNameAvailability>(
      "POST",
      `${SUBSCRIPTION_BASE}/locations/{location}/checkNameAvailability`,
      { ...params },
      this.versionQuery(options),
      body,
      options
    );
  }

  /** `GET .../netAppAccounts` — list every NetApp account in a resource group. */
  async listAccounts(params: SubscriptionParams & { resourceGroupName: string }, options: RequestOptions = {}): Promise<NetAppAccountList> {
    return this.request<NetAppAccountList>("GET", ACCOUNTS, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../netAppAccounts/{accountName}` — describe a NetApp account. */
  async getAccount(params: AccountParams, options: RequestOptions = {}): Promise<NetAppAccount> {
    return this.request<NetAppAccount>("GET", ACCOUNT, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `PUT .../netAppAccounts/{accountName}` — create or update a NetApp account. */
  async createOrUpdateAccount(
    params: AccountParams,
    body: NetAppAccount,
    options: RequestOptions = {}
  ): Promise<NetAppAccount> {
    return this.request<NetAppAccount>("PUT", ACCOUNT, { ...params }, this.versionQuery(options), body, options);
  }

  /** `PATCH .../netAppAccounts/{accountName}` — patch a NetApp account. */
  async updateAccount(
    params: AccountParams,
    body: NetAppAccountPatch,
    options: RequestOptions = {}
  ): Promise<NetAppAccount> {
    return this.request<NetAppAccount>("PATCH", ACCOUNT, { ...params }, this.versionQuery(options), body, options);
  }

  /** `DELETE .../netAppAccounts/{accountName}` — delete a NetApp account. */
  async deleteAccount(params: AccountParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", ACCOUNT, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../capacityPools` — list capacity pools of an account. */
  async listPools(params: AccountParams, options: RequestOptions = {}): Promise<CapacityPoolList> {
    return this.request<CapacityPoolList>("GET", POOLS, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../capacityPools/{poolName}` — describe a capacity pool. */
  async getPool(params: PoolParams, options: RequestOptions = {}): Promise<CapacityPool> {
    return this.request<CapacityPool>("GET", POOL, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `PUT .../capacityPools/{poolName}` — create or update a capacity pool. */
  async createOrUpdatePool(
    params: PoolParams,
    body: CapacityPool,
    options: RequestOptions = {}
  ): Promise<CapacityPool> {
    return this.request<CapacityPool>("PUT", POOL, { ...params }, this.versionQuery(options), body, options);
  }

  /** `PATCH .../capacityPools/{poolName}` — patch a capacity pool. */
  async updatePool(
    params: PoolParams,
    body: CapacityPoolPatch,
    options: RequestOptions = {}
  ): Promise<CapacityPool> {
    return this.request<CapacityPool>("PATCH", POOL, { ...params }, this.versionQuery(options), body, options);
  }

  /** `DELETE .../capacityPools/{poolName}` — delete a capacity pool. */
  async deletePool(params: PoolParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", POOL, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../volumes` — list volumes within a capacity pool. */
  async listVolumes(params: PoolParams, options: RequestOptions = {}): Promise<VolumeList> {
    return this.request<VolumeList>("GET", VOLUMES, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `GET .../volumes/{volumeName}` — describe a volume. */
  async getVolume(params: VolumeParams, options: RequestOptions = {}): Promise<Volume> {
    return this.request<Volume>("GET", VOLUME, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `PUT .../volumes/{volumeName}` — create or update a volume. */
  async createOrUpdateVolume(params: VolumeParams, body: Volume, options: RequestOptions = {}): Promise<Volume> {
    return this.request<Volume>("PUT", VOLUME, { ...params }, this.versionQuery(options), body, options);
  }

  /** `PATCH .../volumes/{volumeName}` — patch a volume. */
  async updateVolume(params: VolumeParams, body: VolumePatch, options: RequestOptions = {}): Promise<Volume> {
    return this.request<Volume>("PATCH", VOLUME, { ...params }, this.versionQuery(options), body, options);
  }

  /** `DELETE .../volumes/{volumeName}` — delete a volume. */
  async deleteVolume(params: VolumeParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", VOLUME, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `POST .../volumes/{volumeName}/authorizeReplication` — authorize replication. */
  async authorizeReplication(
    params: VolumeParams,
    body: AuthorizeRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${VOLUME}/authorizeReplication`,
      { ...params },
      this.versionQuery(options),
      body,
      options
    );
  }

  /** `POST .../volumes/{volumeName}/breakReplication` — break replication. */
  async breakReplication(params: VolumeParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${VOLUME}/breakReplication`,
      { ...params },
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `POST .../volumes/{volumeName}/deleteReplication` — delete replication. */
  async deleteReplication(params: VolumeParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${VOLUME}/deleteReplication`,
      { ...params },
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `POST .../volumes/{volumeName}/resyncReplication` — resync replication. */
  async resyncReplication(params: VolumeParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${VOLUME}/resyncReplication`,
      { ...params },
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../volumes/{volumeName}/mountTargets` — list mount targets. */
  async listMountTargets(params: VolumeParams, options: RequestOptions = {}): Promise<MountTargetList> {
    return this.request<MountTargetList>(
      "GET",
      `${VOLUME}/mountTargets`,
      { ...params },
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../volumes/{volumeName}/replicationStatus` — replication status. */
  async getReplicationStatus(params: VolumeParams, options: RequestOptions = {}): Promise<ReplicationStatus> {
    return this.request<ReplicationStatus>(
      "GET",
      `${VOLUME}/replicationStatus`,
      { ...params },
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../volumes/{volumeName}/snapshots` — list snapshots. */
  async listSnapshots(params: VolumeParams, options: RequestOptions = {}): Promise<SnapshotsList> {
    return this.request<SnapshotsList>(
      "GET",
      SNAPSHOTS,
      { ...params },
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET .../snapshots/{snapshotName}` — describe a snapshot. */
  async getSnapshot(params: SnapshotParams, options: RequestOptions = {}): Promise<Snapshot> {
    return this.request<Snapshot>("GET", SNAPSHOT, { ...params }, this.versionQuery(options), undefined, options);
  }

  /** `PUT .../snapshots/{snapshotName}` — create a snapshot. */
  async createSnapshot(params: SnapshotParams, body: Snapshot, options: RequestOptions = {}): Promise<Snapshot> {
    return this.request<Snapshot>("PUT", SNAPSHOT, { ...params }, this.versionQuery(options), body, options);
  }

  /** `PATCH .../snapshots/{snapshotName}` — patch a snapshot. */
  async updateSnapshot(
    params: SnapshotParams,
    body: SnapshotPatch,
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    return this.request<Snapshot>("PATCH", SNAPSHOT, { ...params }, this.versionQuery(options), body, options);
  }

  /** `DELETE .../snapshots/{snapshotName}` — delete a snapshot. */
  async deleteSnapshot(params: SnapshotParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", SNAPSHOT, { ...params }, this.versionQuery(options), undefined, options);
  }

  private versionQuery(options: RequestOptions): Record<string, QueryValue> {
    return { "api-version": options.apiVersion ?? this.apiVersion };
  }

  /**
   * Resolve the bearer token, collapsing concurrent refreshes into a single
   * in-flight promise so a token endpoint is never stampeded.
   */
  private resolveToken(): Promise<string | undefined> {
    const source = this.accessToken;
    if (typeof source !== "function") {
      return Promise.resolve(source);
    }
    if (this.inflightToken !== null) {
      return this.inflightToken;
    }
    const generation = ++this.tokenGeneration;
    const pending = Promise.resolve()
      .then(() => source())
      .finally(() => {
        if (this.tokenGeneration === generation) {
          this.inflightToken = null;
        }
      });
    this.inflightToken = pending;
    return pending;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue | undefined>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const token = await this.resolveToken();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw new Error(`Request aborted before attempt ${attempt + 1}: ${method} ${pathTemplate}`);
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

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
        lastError = timedOut ? new Error(`Request timed out after ${this.timeoutMs}ms`) : error;
        if (options.signal?.aborted) {
          throw lastError;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw lastError;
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

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    if (retryAfter !== null) {
      return Math.min(retryAfter, MAX_RETRY_DELAY_MS);
    }
    return Math.min(this.baseDelayMs * 2 ** attempt, MAX_RETRY_DELAY_MS);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
