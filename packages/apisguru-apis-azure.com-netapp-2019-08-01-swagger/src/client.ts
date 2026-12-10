/**
 * Zero-dependency TypeScript SDK for the Microsoft NetApp Azure Resource
 * Provider API (`apisguru-apis-azure.com-netapp-2019-08-01-swagger`).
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
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkFilePathAvailability", operationId: "NetAppResource_CheckFilePathAvailability" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkNameAvailability", operationId: "NetAppResource_CheckNameAvailability" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts", operationId: "Accounts_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}", operationId: "Accounts_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}", operationId: "Accounts_CreateOrUpdate" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}", operationId: "Accounts_Update" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}", operationId: "Accounts_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools", operationId: "Pools_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}", operationId: "Pools_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}", operationId: "Pools_CreateOrUpdate" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}", operationId: "Pools_Update" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}", operationId: "Pools_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes", operationId: "Volumes_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}", operationId: "Volumes_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}", operationId: "Volumes_CreateOrUpdate" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}", operationId: "Volumes_Update" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}", operationId: "Volumes_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/mountTargets", operationId: "MountTargets_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots", operationId: "Snapshots_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}", operationId: "Snapshots_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}", operationId: "Snapshots_Create" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}", operationId: "Snapshots_Update" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}", operationId: "Snapshots_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or path parameter. */
export type ParamValue = string | number | boolean;

/** Tags are a list of key-value pairs that describe a resource. */
export type ResourceTags = Record<string, string>;

/** Active Directory configuration of a NetApp account. */
export interface ActiveDirectory {
  activeDirectoryId?: string;
  dns?: string;
  domain?: string;
  organizationalUnit?: string;
  password?: string;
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
export interface NetAppAccount {
  id?: string;
  location: string;
  name?: string;
  properties?: AccountProperties;
  tags?: ResourceTags;
  type?: string;
}

/** NetApp account patch resource. */
export interface NetAppAccountPatch {
  id?: string;
  location?: string;
  name?: string;
  properties?: AccountProperties;
  tags?: ResourceTags;
  type?: string;
}

/** List of NetApp account resources. */
export interface NetAppAccountList {
  value?: NetAppAccount[];
}

/** Capacity pool properties. */
export interface PoolProperties {
  poolId?: string;
  provisioningState?: string;
  serviceLevel: "Standard" | "Premium" | "Ultra";
  size: number;
}

/** Patchable capacity pool properties. */
export interface PoolPatchProperties {
  serviceLevel?: "Standard" | "Premium" | "Ultra";
  size?: number;
}

/** Capacity pool resource. */
export interface CapacityPool {
  id?: string;
  location: string;
  name?: string;
  properties: PoolProperties;
  tags?: ResourceTags;
  type?: string;
}

/** Capacity pool patch resource. */
export interface CapacityPoolPatch {
  id?: string;
  location?: string;
  name?: string;
  properties?: PoolPatchProperties;
  tags?: ResourceTags;
  type?: string;
}

/** List of capacity pool resources. */
export interface CapacityPoolList {
  value?: CapacityPool[];
}

/** Volume export policy rule. */
export interface ExportPolicyRule {
  allowedClients?: string;
  cifs?: boolean;
  nfsv3?: boolean;
  nfsv41?: boolean;
  ruleIndex?: number;
  unixReadOnly?: boolean;
  unixReadWrite?: boolean;
}

/** Volume replication properties. */
export interface ReplicationObject {
  endpointType: string;
  remoteVolumeResourceId: string;
  replicationId?: string;
  replicationSchedule: string;
}

/** Volume properties. */
export interface VolumeProperties {
  baremetalTenantId?: string;
  creationToken: string;
  dataProtection?: { replication?: ReplicationObject };
  exportPolicy?: { rules?: ExportPolicyRule[] };
  fileSystemId?: string;
  mountTargets?: MountTargetList[];
  protocolTypes?: string[];
  provisioningState?: string;
  serviceLevel?: "Standard" | "Premium" | "Ultra";
  snapshotId?: string;
  subnetId: string;
  usageThreshold: number;
  volumeType?: string;
}

/** Patchable volume properties. */
export interface VolumePatchProperties {
  exportPolicy?: { rules?: ExportPolicyRule[] };
  serviceLevel?: "Standard" | "Premium" | "Ultra";
  usageThreshold?: number;
}

/** Volume resource. */
export interface Volume {
  id?: string;
  location: string;
  name?: string;
  properties: VolumeProperties;
  tags?: ResourceTags;
  type?: string;
}

/** Volume patch resource. */
export interface VolumePatch {
  id?: string;
  location?: string;
  name?: string;
  properties?: VolumePatchProperties;
  tags?: ResourceTags;
  type?: string;
}

/** List of volume resources. */
export interface VolumeList {
  value?: Volume[];
}

/** Mount target properties. */
export interface MountTargetProperties {
  endIp?: string;
  fileSystemId: string;
  gateway?: string;
  ipAddress?: string;
  mountTargetId?: string;
  netmask?: string;
  provisioningState?: string;
  smbServerFqdn?: string;
  startIp?: string;
  subnet?: string;
}

/** Mount target resource. */
export interface MountTarget {
  id?: string;
  location: string;
  name?: string;
  properties: MountTargetProperties;
  tags?: ResourceTags;
  type?: string;
}

/** List of mount targets. */
export interface MountTargetList {
  value?: MountTarget[];
}

/** Snapshot properties. */
export interface SnapshotProperties {
  created?: string;
  fileSystemId?: string;
  provisioningState?: string;
  snapshotId?: string;
}

/** Snapshot of a volume. */
export interface Snapshot {
  id?: string;
  location: string;
  name?: string;
  properties?: SnapshotProperties;
  tags?: ResourceTags;
  type?: string;
}

/** Snapshot patch resource. */
export interface SnapshotPatch {
  tags?: ResourceTags;
}

/** List of snapshots. */
export interface SnapshotsList {
  value?: Snapshot[];
}

/** Resource name availability request content. */
export interface ResourceNameAvailabilityRequest {
  name: string;
  resourceGroup: string;
  type:
    | "Microsoft.NetApp/netAppAccounts"
    | "Microsoft.NetApp/netAppAccounts/capacityPools"
    | "Microsoft.NetApp/netAppAccounts/capacityPools/volumes"
    | "Microsoft.NetApp/netAppAccounts/capacityPools/volumes/snapshots";
}

/** Information regarding availability of a resource name. */
export interface ResourceNameAvailability {
  isAvailable?: boolean;
  message?: string;
  reason?: "Invalid" | "AlreadyExists";
}

/** Microsoft.NetApp REST API operation definition. */
export interface NetAppOperation {
  display?: { description?: string; operation?: string; provider?: string; resource?: string };
  name?: string;
  origin?: string;
  properties?: { serviceSpecification?: { metricSpecifications?: MetricSpecification[] } };
}

/** Metric specification of an operation. */
export interface MetricSpecification {
  aggregationType?: string;
  category?: string;
  dimensions?: { displayName?: string; name?: string }[];
  displayDescription?: string;
  displayName?: string;
  fillGapWithZero?: boolean;
  name?: string;
  resourceIdDimensionNameOverride?: string;
  unit?: string;
}

/** Result of the operations list request. */
export interface OperationListResult {
  value?: NetAppOperation[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to 2019-08-01. */
  apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: ParamValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    raw.toLowerCase().includes("%2e") ||
    raw.toLowerCase().includes("%2f")
  ) {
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
 * const client = new OrchidClient({ headers: { Authorization: "Bearer token" } });
 * const accounts = await client.accountsList("subscriptionId", "myRG");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, ParamValue> = {},
    query: Record<string, ParamValue | undefined> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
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
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.NetApp/operations` — list all available operations. */
  operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", SDK_ENDPOINTS[0]!.path, {}, {}, undefined, options);
  }

  /** `POST .../locations/{location}/checkFilePathAvailability` — check a file path. */
  checkFilePathAvailability(
    subscriptionId: string,
    location: string,
    body: ResourceNameAvailabilityRequest,
    options: RequestOptions = {}
  ): Promise<ResourceNameAvailability> {
    return this.request<ResourceNameAvailability>(
      "POST",
      SDK_ENDPOINTS[1]!.path,
      { subscriptionId, location },
      {},
      body,
      options
    );
  }

  /** `POST .../locations/{location}/checkNameAvailability` — check a resource name. */
  checkNameAvailability(
    subscriptionId: string,
    location: string,
    body: ResourceNameAvailabilityRequest,
    options: RequestOptions = {}
  ): Promise<ResourceNameAvailability> {
    return this.request<ResourceNameAvailability>(
      "POST",
      SDK_ENDPOINTS[2]!.path,
      { subscriptionId, location },
      {},
      body,
      options
    );
  }

  /** `GET .../netAppAccounts` — list all NetApp accounts in a resource group. */
  accountsList(subscriptionId: string, resourceGroupName: string, options: RequestOptions = {}): Promise<NetAppAccountList> {
    return this.request<NetAppAccountList>("GET", SDK_ENDPOINTS[3]!.path, { subscriptionId, resourceGroupName }, {}, undefined, options);
  }

  /** `GET .../netAppAccounts/{accountName}` — get one NetApp account. */
  accountsGet(subscriptionId: string, resourceGroupName: string, accountName: string, options: RequestOptions = {}): Promise<NetAppAccount> {
    return this.request<NetAppAccount>("GET", SDK_ENDPOINTS[4]!.path, { subscriptionId, resourceGroupName, accountName }, {}, undefined, options);
  }

  /** `PUT .../netAppAccounts/{accountName}` — create or update a NetApp account. */
  accountsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: NetAppAccount,
    options: RequestOptions = {}
  ): Promise<NetAppAccount> {
    return this.request<NetAppAccount>(
      "PUT",
      SDK_ENDPOINTS[5]!.path,
      { subscriptionId, resourceGroupName, accountName },
      {},
      body,
      options
    );
  }

  /** `PATCH .../netAppAccounts/{accountName}` — patch a NetApp account. */
  accountsUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    body: NetAppAccountPatch,
    options: RequestOptions = {}
  ): Promise<NetAppAccount> {
    return this.request<NetAppAccount>(
      "PATCH",
      SDK_ENDPOINTS[6]!.path,
      { subscriptionId, resourceGroupName, accountName },
      {},
      body,
      options
    );
  }

  /** `DELETE .../netAppAccounts/{accountName}` — delete a NetApp account. */
  accountsDelete(subscriptionId: string, resourceGroupName: string, accountName: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", SDK_ENDPOINTS[7]!.path, { subscriptionId, resourceGroupName, accountName }, {}, undefined, options);
  }

  /** `GET .../capacityPools` — list all capacity pools of an account. */
  poolsList(subscriptionId: string, resourceGroupName: string, accountName: string, options: RequestOptions = {}): Promise<CapacityPoolList> {
    return this.request<CapacityPoolList>("GET", SDK_ENDPOINTS[8]!.path, { subscriptionId, resourceGroupName, accountName }, {}, undefined, options);
  }

  /** `GET .../capacityPools/{poolName}` — get one capacity pool. */
  poolsGet(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    poolName: string,
    options: RequestOptions = {}
  ): Promise<CapacityPool> {
    return this.request<CapacityPool>(
      "GET",
      SDK_ENDPOINTS[9]!.path,
      { subscriptionId, resourceGroupName, accountName, poolName },
      {},
      undefined,
      options
    );
  }

  /** `PUT .../capacityPools/{poolName}` — create or update a capacity pool. */
  poolsCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    poolName: string,
    body: CapacityPool,
    options: RequestOptions = {}
  ): Promise<CapacityPool> {
    return this.request<CapacityPool>(
      "PUT",
      SDK_ENDPOINTS[10]!.path,
      { subscriptionId, resourceGroupName, accountName, poolName },
      {},
      body,
      options
    );
  }

  /** `PATCH .../capacityPools/{poolName}` — patch a capacity pool. */
  poolsUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    poolName: string,
    body: CapacityPoolPatch,
    options: RequestOptions = {}
  ): Promise<CapacityPool> {
    return this.request<CapacityPool>(
      "PATCH",
      SDK_ENDPOINTS[11]!.path,
      { subscriptionId, resourceGroupName, accountName, poolName },
      {},
      body,
      options
    );
  }

  /** `DELETE .../capacityPools/{poolName}` — delete a capacity pool. */
  poolsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    poolName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      SDK_ENDPOINTS[12]!.path,
      { subscriptionId, resourceGroupName, accountName, poolName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../volumes` — list all volumes within a capacity pool. */
  volumesList(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    poolName: string,
    options: RequestOptions = {}
  ): Promise<VolumeList> {
    return this.request<VolumeList>(
      "GET",
      SDK_ENDPOINTS[13]!.path,
      { subscriptionId, resourceGroupName, accountName, poolName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../volumes/{volumeName}` — get one volume. */
  volumesGet(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    poolName: string,
    volumeName: string,
    options: RequestOptions = {}
  ): Promise<Volume> {
    return this.request<Volume>(
      "GET",
      SDK_ENDPOINTS[14]!.path,
      { subscriptionId, resourceGroupName, accountName, poolName, volumeName },
      {},
      undefined,
      options
    );
  }

  /** `PUT .../volumes/{volumeName}` — create or update a volume. */
  volumesCreateOrUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    poolName: string,
    volumeName: string,
    body: Volume,
    options: RequestOptions = {}
  ): Promise<Volume> {
    return this.request<Volume>(
      "PUT",
      SDK_ENDPOINTS[15]!.path,
      { subscriptionId, resourceGroupName, accountName, poolName, volumeName },
      {},
      body,
      options
    );
  }

  /** `PATCH .../volumes/{volumeName}` — patch a volume. */
  volumesUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    poolName: string,
    volumeName: string,
    body: VolumePatch,
    options: RequestOptions = {}
  ): Promise<Volume> {
    return this.request<Volume>(
      "PATCH",
      SDK_ENDPOINTS[16]!.path,
      { subscriptionId, resourceGroupName, accountName, poolName, volumeName },
      {},
      body,
      options
    );
  }

  /** `DELETE .../volumes/{volumeName}` — delete a volume. */
  volumesDelete(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    poolName: string,
    volumeName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      SDK_ENDPOINTS[17]!.path,
      { subscriptionId, resourceGroupName, accountName, poolName, volumeName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../volumes/{volumeName}/mountTargets` — list mount targets of a volume. */
  mountTargetsList(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    poolName: string,
    volumeName: string,
    options: RequestOptions = {}
  ): Promise<MountTargetList> {
    return this.request<MountTargetList>(
      "GET",
      SDK_ENDPOINTS[18]!.path,
      { subscriptionId, resourceGroupName, accountName, poolName, volumeName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../volumes/{volumeName}/snapshots` — list snapshots of a volume. */
  snapshotsList(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    poolName: string,
    volumeName: string,
    options: RequestOptions = {}
  ): Promise<SnapshotsList> {
    return this.request<SnapshotsList>(
      "GET",
      SDK_ENDPOINTS[19]!.path,
      { subscriptionId, resourceGroupName, accountName, poolName, volumeName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../snapshots/{snapshotName}` — get one snapshot. */
  snapshotsGet(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    poolName: string,
    volumeName: string,
    snapshotName: string,
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    return this.request<Snapshot>(
      "GET",
      SDK_ENDPOINTS[20]!.path,
      { subscriptionId, resourceGroupName, accountName, poolName, volumeName, snapshotName },
      {},
      undefined,
      options
    );
  }

  /** `PUT .../snapshots/{snapshotName}` — create a snapshot. */
  snapshotsCreate(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    poolName: string,
    volumeName: string,
    snapshotName: string,
    body: Snapshot,
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    return this.request<Snapshot>(
      "PUT",
      SDK_ENDPOINTS[21]!.path,
      { subscriptionId, resourceGroupName, accountName, poolName, volumeName, snapshotName },
      {},
      body,
      options
    );
  }

  /** `PATCH .../snapshots/{snapshotName}` — patch a snapshot. */
  snapshotsUpdate(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    poolName: string,
    volumeName: string,
    snapshotName: string,
    body: SnapshotPatch,
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    return this.request<Snapshot>(
      "PATCH",
      SDK_ENDPOINTS[22]!.path,
      { subscriptionId, resourceGroupName, accountName, poolName, volumeName, snapshotName },
      {},
      body,
      options
    );
  }

  /** `DELETE .../snapshots/{snapshotName}` — delete a snapshot. */
  snapshotsDelete(
    subscriptionId: string,
    resourceGroupName: string,
    accountName: string,
    poolName: string,
    volumeName: string,
    snapshotName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      SDK_ENDPOINTS[23]!.path,
      { subscriptionId, resourceGroupName, accountName, poolName, volumeName, snapshotName },
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, ParamValue>,
    query: Record<string, ParamValue | undefined>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
