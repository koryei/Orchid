/** Value accepted as a query-string or path parameter. */
export type ParamValue = string | number | boolean;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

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

/** Constructor options for the SDK client. */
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
  /**
   * Lazily resolved bearer token. Concurrent requests share a single
   * in-flight refresh so a rotating OAuth token is never fetched twice.
   */
  tokenProvider?: () => Promise<string>;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}
