/**
 * Zero-dependency TypeScript SDK for the Microsoft NetApp Azure Resource
 * Provider specification (`apisguru-apis-azure.com-netapp-2019-11-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/replicationStatus",
    operationId: "Volumes_ReplicationStatus",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/resyncReplication",
    operationId: "Volumes_ResyncReplication",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/revert",
    operationId: "Volumes_Revert",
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

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

/** Active Directory configuration of a NetApp account. */
export interface ActiveDirectory {
  activeDirectoryId?: string;
  dns?: string;
  domain?: string;
  organizationalUnit?: string;
  password?: string;
  site?: string;
  smbServerName?: string;
  status?: string;
  username?: string;
}

/** NetApp account properties. */
export interface AccountProperties {
  activeDirectories?: ActiveDirectory[];
  provisioningState?: string;
}

/** NetApp account resource. */
export interface NetAppAccount extends ArmResource {
  properties?: AccountProperties;
}

/** Patch payload for a NetApp account. */
export interface NetAppAccountPatch extends ArmResource {
  properties?: AccountProperties;
}

/** A page of NetApp accounts. */
export interface NetAppAccountList {
  value?: NetAppAccount[];
}

/** Capacity pool properties. */
export interface PoolProperties {
  poolId?: string;
  provisioningState?: string;
  serviceLevel?: string;
  size?: number;
}

/** Patchable capacity pool properties. */
export interface PoolPatchProperties {
  serviceLevel?: string;
  size?: number;
}

/** Capacity pool resource. */
export interface CapacityPool extends ArmResource {
  properties?: PoolProperties;
}

/** Capacity pool patch resource. */
export interface CapacityPoolPatch extends ArmResource {
  properties?: PoolPatchProperties;
}

/** A page of capacity pools. */
export interface CapacityPoolList {
  value?: CapacityPool[];
}

/** Export policy rule of a volume. */
export interface ExportPolicyRule {
  allowedClients?: string;
  cifs?: boolean;
  nfsv3?: boolean;
  nfsv41?: boolean;
  ruleIndex?: number;
  unixReadOnly?: boolean;
  unixReadWrite?: boolean;
}

/** Export policy of a volume. */
export interface ExportPolicy {
  rules?: ExportPolicyRule[];
}

/** Replication properties of a volume. */
export interface ReplicationObject {
  endpointType?: string;
  remoteVolumeRegion?: string;
  remoteVolumeResourceId?: string;
  replicationId?: string;
  replicationSchedule?: string;
}

/** Data protection settings of a volume. */
export interface VolumeDataProtection {
  replication?: ReplicationObject;
}

/** Mount target properties. */
export interface MountTargetProperties {
  fileSystemId?: string;
  ipAddress?: string;
  mountTargetId?: string;
  smbServerFqdn?: string;
}

/** A mount target of a volume. */
export interface MountTarget extends ArmResource {
  properties?: MountTargetProperties;
}

/** A page of mount targets. */
export interface MountTargetList {
  value?: MountTarget[];
}

/** Volume properties. */
export interface VolumeProperties {
  baremetalTenantId?: string;
  creationToken?: string;
  dataProtection?: VolumeDataProtection;
  exportPolicy?: ExportPolicy;
  fileSystemId?: string;
  isRestoring?: boolean;
  mountTargets?: MountTargetList[];
  protocolTypes?: string[];
  provisioningState?: string;
  serviceLevel?: string;
  snapshotId?: string;
  subnetId?: string;
  usageThreshold?: number;
  volumeType?: string;
}

/** Patchable volume properties. */
export interface VolumePatchProperties {
  exportPolicy?: ExportPolicy;
  serviceLevel?: string;
  usageThreshold?: number;
}

/** Volume resource. */
export interface Volume extends ArmResource {
  properties?: VolumeProperties;
}

/** Volume patch resource. */
export interface VolumePatch extends ArmResource {
  properties?: VolumePatchProperties;
}

/** A page of volumes. */
export interface VolumeList {
  value?: Volume[];
}

/** Snapshot properties. */
export interface SnapshotProperties {
  created?: string;
  fileSystemId?: string;
  provisioningState?: string;
  snapshotId?: string;
}

/** Snapshot of a volume. */
export interface Snapshot extends ArmResource {
  properties?: SnapshotProperties;
}

/** Snapshot patch payload. */
export interface SnapshotPatch extends ArmResource {}

/** A page of snapshots. */
export interface SnapshotsList {
  value?: Snapshot[];
}

/** Replication status of a volume. */
export interface ReplicationStatus {
  errorMessage?: string;
  healthy?: boolean;
  mirrorState?: string;
  relationshipStatus?: string;
  totalProgress?: string;
}

/** Authorize replication request body. */
export interface AuthorizeRequest {
  remoteVolumeResourceId?: string;
}

/** Revert-to-snapshot request body. */
export interface VolumeRevert {
  snapshotId?: string;
}

/** Resource name availability request. */
export interface ResourceNameAvailabilityRequest {
  name: string;
  type: string;
  resourceGroup: string;
}

/** Resource name availability result. */
export interface ResourceNameAvailability {
  isAvailable?: boolean;
  message?: string;
  reason?: string;
}

/** Dimension of an operation metric. */
export interface Dimension {
  displayName?: string;
  name?: string;
}

/** Metric specification of an operation. */
export interface MetricSpecification {
  aggregationType?: string;
  category?: string;
  dimensions?: Dimension[];
  displayDescription?: string;
  displayName?: string;
  fillGapWithZero?: boolean;
  name?: string;
  resourceIdDimensionNameOverride?: string;
  unit?: string;
}

/** Service specification of an operation. */
export interface ServiceSpecification {
  metricSpecifications?: MetricSpecification[];
}

/** Operation properties. */
export interface OperationProperties {
  serviceSpecification?: ServiceSpecification;
}

/** Display metadata of an operation. */
export interface OperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

/** A Microsoft.NetApp REST API operation definition. */
export interface Operation {
  display?: OperationDisplay;
  name?: string;
  origin?: string;
  properties?: OperationProperties;
}

/** A page of operations. */
export interface OperationListResult {
  value?: Operation[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2019-11-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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

/** Common path parameters for account-scoped operations. */
export interface AccountParams {
  subscriptionId?: string;
  resourceGroupName: string;
  accountName: string;
}

/** Common path parameters for pool-scoped operations. */
export interface PoolParams extends AccountParams {
  poolName: string;
}

/** Common path parameters for volume-scoped operations. */
export interface VolumeParams extends PoolParams {
  volumeName: string;
}

/** Common path parameters for snapshot-scoped operations. */
export interface SnapshotParams extends VolumeParams {
  snapshotName: string;
}

/** Options accepted by paged list operations. */
export interface ListParams {
  /** Page continuation token (`nextLink` target). */
  nextLink?: string;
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
const DEFAULT_API_VERSION = "2019-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Microsoft NetApp Azure Resource Provider API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const accounts = await client.accountsList({ resourceGroupName: "myRG" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  /** `GET /providers/Microsoft.NetApp/operations` — list available operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.NetApp/operations", {}, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkFilePathAvailability`. */
  async checkFilePathAvailability(
    location: string,
    body: ResourceNameAvailabilityRequest,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceNameAvailability> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ResourceNameAvailability>(
      "POST",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.NetApp/locations/${encodeSegment(
        location
      )}/checkFilePathAvailability`,
      {},
      body,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkNameAvailability`. */
  async checkNameAvailability(
    location: string,
    body: ResourceNameAvailabilityRequest,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceNameAvailability> {
    const sub = this.subscriptionOf(subscriptionId);
    return this.request<ResourceNameAvailability>(
      "POST",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.NetApp/locations/${encodeSegment(
        location
      )}/checkNameAvailability`,
      {},
      body,
      options
    );
  }

  /** `GET .../netAppAccounts` — list the NetApp accounts of a resource group. */
  async accountsList(
    params: { resourceGroupName: string; subscriptionId?: string } & ListParams,
    options: RequestOptions = {}
  ): Promise<NetAppAccountList> {
    const sub = this.subscriptionOf(params.subscriptionId);
    if (params.nextLink) {
      return this.request<NetAppAccountList>("GET", params.nextLink, {}, undefined, options);
    }
    return this.request<NetAppAccountList>(
      "GET",
      `${this.accountsPath(sub, params.resourceGroupName)}`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../netAppAccounts/{accountName}`. */
  async accountsDelete(params: AccountParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.accountPath(params), {}, undefined, options);
  }

  /** `GET .../netAppAccounts/{accountName}`. */
  async accountsGet(params: AccountParams, options: RequestOptions = {}): Promise<NetAppAccount> {
    return this.request<NetAppAccount>("GET", this.accountPath(params), {}, undefined, options);
  }

  /** `PATCH .../netAppAccounts/{accountName}`. */
  async accountsUpdate(params: AccountParams, body: NetAppAccountPatch, options: RequestOptions = {}): Promise<NetAppAccount> {
    return this.request<NetAppAccount>("PATCH", this.accountPath(params), {}, body, options);
  }

  /** `PUT .../netAppAccounts/{accountName}`. */
  async accountsCreateOrUpdate(params: AccountParams, body: NetAppAccount, options: RequestOptions = {}): Promise<NetAppAccount> {
    return this.request<NetAppAccount>("PUT", this.accountPath(params), {}, body, options);
  }

  /** `GET .../capacityPools` — list the capacity pools of an account. */
  async poolsList(params: AccountParams & ListParams, options: RequestOptions = {}): Promise<CapacityPoolList> {
    if (params.nextLink) {
      return this.request<CapacityPoolList>("GET", params.nextLink, {}, undefined, options);
    }
    return this.request<CapacityPoolList>("GET", `${this.accountPath(params)}/capacityPools`, {}, undefined, options);
  }

  /** `DELETE .../capacityPools/{poolName}`. */
  async poolsDelete(params: PoolParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.poolPath(params), {}, undefined, options);
  }

  /** `GET .../capacityPools/{poolName}`. */
  async poolsGet(params: PoolParams, options: RequestOptions = {}): Promise<CapacityPool> {
    return this.request<CapacityPool>("GET", this.poolPath(params), {}, undefined, options);
  }

  /** `PATCH .../capacityPools/{poolName}`. */
  async poolsUpdate(params: PoolParams, body: CapacityPoolPatch, options: RequestOptions = {}): Promise<CapacityPool> {
    return this.request<CapacityPool>("PATCH", this.poolPath(params), {}, body, options);
  }

  /** `PUT .../capacityPools/{poolName}`. */
  async poolsCreateOrUpdate(params: PoolParams, body: CapacityPool, options: RequestOptions = {}): Promise<CapacityPool> {
    return this.request<CapacityPool>("PUT", this.poolPath(params), {}, body, options);
  }

  /** `GET .../volumes` — list the volumes of a capacity pool. */
  async volumesList(params: PoolParams & ListParams, options: RequestOptions = {}): Promise<VolumeList> {
    if (params.nextLink) {
      return this.request<VolumeList>("GET", params.nextLink, {}, undefined, options);
    }
    return this.request<VolumeList>("GET", `${this.poolPath(params)}/volumes`, {}, undefined, options);
  }

  /** `DELETE .../volumes/{volumeName}`. */
  async volumesDelete(params: VolumeParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.volumePath(params), {}, undefined, options);
  }

  /** `GET .../volumes/{volumeName}`. */
  async volumesGet(params: VolumeParams, options: RequestOptions = {}): Promise<Volume> {
    return this.request<Volume>("GET", this.volumePath(params), {}, undefined, options);
  }

  /** `PATCH .../volumes/{volumeName}`. */
  async volumesUpdate(params: VolumeParams, body: VolumePatch, options: RequestOptions = {}): Promise<Volume> {
    return this.request<Volume>("PATCH", this.volumePath(params), {}, body, options);
  }

  /** `PUT .../volumes/{volumeName}`. */
  async volumesCreateOrUpdate(params: VolumeParams, body: Volume, options: RequestOptions = {}): Promise<Volume> {
    return this.request<Volume>("PUT", this.volumePath(params), {}, body, options);
  }

  /** `POST .../volumes/{volumeName}/authorizeReplication`. */
  async volumesAuthorizeReplication(params: VolumeParams, body: AuthorizeRequest, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${this.volumePath(params)}/authorizeReplication`, {}, body, options);
  }

  /** `POST .../volumes/{volumeName}/breakReplication`. */
  async volumesBreakReplication(params: VolumeParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${this.volumePath(params)}/breakReplication`, {}, undefined, options);
  }

  /** `POST .../volumes/{volumeName}/deleteReplication`. */
  async volumesDeleteReplication(params: VolumeParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${this.volumePath(params)}/deleteReplication`, {}, undefined, options);
  }

  /** `GET .../volumes/{volumeName}/replicationStatus`. */
  async volumesReplicationStatus(params: VolumeParams, options: RequestOptions = {}): Promise<ReplicationStatus> {
    return this.request<ReplicationStatus>("GET", `${this.volumePath(params)}/replicationStatus`, {}, undefined, options);
  }

  /** `POST .../volumes/{volumeName}/resyncReplication`. */
  async volumesResyncReplication(params: VolumeParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${this.volumePath(params)}/resyncReplication`, {}, undefined, options);
  }

  /** `POST .../volumes/{volumeName}/revert`. */
  async volumesRevert(params: VolumeParams, body: VolumeRevert, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${this.volumePath(params)}/revert`, {}, body, options);
  }

  /** `GET .../volumes/{volumeName}/snapshots` — list snapshots of a volume. */
  async snapshotsList(params: VolumeParams & ListParams, options: RequestOptions = {}): Promise<SnapshotsList> {
    if (params.nextLink) {
      return this.request<SnapshotsList>("GET", params.nextLink, {}, undefined, options);
    }
    return this.request<SnapshotsList>("GET", `${this.volumePath(params)}/snapshots`, {}, undefined, options);
  }

  /** `DELETE .../snapshots/{snapshotName}`. */
  async snapshotsDelete(params: SnapshotParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.snapshotPath(params), {}, undefined, options);
  }

  /** `GET .../snapshots/{snapshotName}`. */
  async snapshotsGet(params: SnapshotParams, options: RequestOptions = {}): Promise<Snapshot> {
    return this.request<Snapshot>("GET", this.snapshotPath(params), {}, undefined, options);
  }

  /** `PATCH .../snapshots/{snapshotName}`. */
  async snapshotsUpdate(params: SnapshotParams, body: SnapshotPatch, options: RequestOptions = {}): Promise<Snapshot> {
    return this.request<Snapshot>("PATCH", this.snapshotPath(params), {}, body, options);
  }

  /** `PUT .../snapshots/{snapshotName}`. */
  async snapshotsCreate(params: SnapshotParams, body: Snapshot, options: RequestOptions = {}): Promise<Snapshot> {
    return this.request<Snapshot>("PUT", this.snapshotPath(params), {}, body, options);
  }

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  private accountsPath(subscriptionId: string, resourceGroupName: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId)}/resourceGroups/${encodeSegment(
      resourceGroupName
    )}/providers/Microsoft.NetApp/netAppAccounts`;
  }

  private accountPath(params: AccountParams): string {
    const sub = this.subscriptionOf(params.subscriptionId);
    return `${this.accountsPath(sub, params.resourceGroupName)}/${encodeSegment(params.accountName)}`;
  }

  private poolPath(params: PoolParams): string {
    return `${this.accountPath(params)}/capacityPools/${encodeSegment(params.poolName)}`;
  }

  private volumePath(params: VolumeParams): string {
    return `${this.poolPath(params)}/volumes/${encodeSegment(params.volumeName)}`;
  }

  private snapshotPath(params: SnapshotParams): string {
    return `${this.volumePath(params)}/snapshots/${encodeSegment(params.snapshotName)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const isAbsolute = /^https?:\/\//i.test(path);
    const url = isAbsolute
      ? this.buildUrl(new URL(path).pathname + new URL(path).search, { "api-version": this.apiVersion })
      : this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
