/**
 * Zero-dependency TypeScript SDK for the Microsoft NetApp Azure Resource Provider
 * (`apisguru-apis-azure.com-netapp-2019-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Every untrusted input crosses one hardened boundary: path parameters are
 * single-segment encoded, query keys and header names/values are validated,
 * payloads are depth/size bounded before serialization, and error messages are
 * redacted so a bearer token can never leak into logs.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PROVIDER = "/providers/Microsoft.NetApp";
const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const SUBSCRIPTION_BASE = `${SUBSCRIPTION}${PROVIDER}`;
const ACCOUNTS = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}${PROVIDER}/netAppAccounts`;
const ACCOUNT = `${ACCOUNTS}/{accountName}`;
const POOLS = `${ACCOUNT}/capacityPools`;
const POOL = `${POOLS}/{poolName}`;
const VOLUMES = `${POOL}/volumes`;
const VOLUME = `${VOLUMES}/{volumeName}`;
const SNAPSHOTS = `${VOLUME}/snapshots`;
const SNAPSHOT = `${SNAPSHOTS}/{snapshotName}`;

/** `[method, path, operationId]` route table backing the endpoint manifest. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `${PROVIDER}/operations`, "Operations_List"],
  ["POST", `${SUBSCRIPTION_BASE}/locations/{location}/checkFilePathAvailability`, "NetAppResource_CheckFilePathAvailability"],
  ["POST", `${SUBSCRIPTION_BASE}/locations/{location}/checkNameAvailability`, "NetAppResource_CheckNameAvailability"],
  ["GET", ACCOUNTS, "Accounts_List"],
  ["DELETE", ACCOUNT, "Accounts_Delete"],
  ["GET", ACCOUNT, "Accounts_Get"],
  ["PATCH", ACCOUNT, "Accounts_Update"],
  ["PUT", ACCOUNT, "Accounts_CreateOrUpdate"],
  ["GET", POOLS, "Pools_List"],
  ["DELETE", POOL, "Pools_Delete"],
  ["GET", POOL, "Pools_Get"],
  ["PATCH", POOL, "Pools_Update"],
  ["PUT", POOL, "Pools_CreateOrUpdate"],
  ["GET", VOLUMES, "Volumes_List"],
  ["DELETE", VOLUME, "Volumes_Delete"],
  ["GET", VOLUME, "Volumes_Get"],
  ["PATCH", VOLUME, "Volumes_Update"],
  ["PUT", VOLUME, "Volumes_CreateOrUpdate"],
  ["POST", `${VOLUME}/authorizeReplication`, "Volumes_AuthorizeReplication"],
  ["POST", `${VOLUME}/breakReplication`, "Volumes_BreakReplication"],
  ["POST", `${VOLUME}/deleteReplication`, "Volumes_DeleteReplication"],
  ["GET", `${VOLUME}/mountTargets`, "MountTargets_List"],
  ["GET", `${VOLUME}/replicationStatus`, "Volumes_ReplicationStatus"],
  ["POST", `${VOLUME}/resyncReplication`, "Volumes_ResyncReplication"],
  ["GET", SNAPSHOTS, "Snapshots_List"],
  ["DELETE", SNAPSHOT, "Snapshots_Delete"],
  ["GET", SNAPSHOT, "Snapshots_Get"],
  ["PATCH", SNAPSHOT, "Snapshots_Update"],
  ["PUT", SNAPSHOT, "Snapshots_Create"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

/** Loose path-parameter bag accepted by {@link OrchidClient.buildUrl}. */
type PathParams = Record<string, PathValue | undefined>;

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

const MAX_DELAY_MS = 2_000;
const MAX_PATH_PARAM = 256;
const MAX_BODY_DEPTH = 32;
const MAX_BODY_NODES = 20_000;
const MAX_BODY_BYTES = 4 * 1024 * 1024;

/** Dot-dot traversal, raw separators, control characters, and encoded variants. */
const UNSAFE_SEGMENT = /\.\.|[\\/]|[\u0000-\u001f\u007f]/;
/** RFC 7230 token characters only: no colon, space, CR or LF can survive. */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const CRLF = /[\r\n\u0000]/;
const QUERY_KEY = /^[A-Za-z0-9_.-]+$/;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Reject a path parameter that could escape its segment. The raw value is
 * never echoed back, so nothing reflected from the caller can reach a log.
 */
function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0 || raw.length > MAX_PATH_PARAM) {
    throw new Error("Invalid path parameter length");
  }
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  if (UNSAFE_SEGMENT.test(raw) || UNSAFE_SEGMENT.test(decoded)) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

/** Validate a header name against the RFC 7230 token grammar. */
function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject CR/LF and NUL so a value can never split a header block. */
function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Copy a payload into null-prototype containers, bounded by depth and node
 * count. A `__proto__` key stays a plain own property and can never reach
 * `Object.prototype`.
 */
function hardenPayload(value: unknown, depth = 0, counter: { nodes: number } = { nodes: 0 }): unknown {
  counter.nodes += 1;
  if (counter.nodes > MAX_BODY_NODES) {
    throw new Error("Payload too large");
  }
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    const items: unknown[] = [];
    for (const item of value as readonly unknown[]) {
      items.push(hardenPayload(item, depth + 1, counter));
    }
    return items;
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  const source = value as Record<string, unknown>;
  const target: Record<string, unknown> = Object.create(null);
  for (const key of Object.keys(source)) {
    target[key] = hardenPayload(source[key], depth + 1, counter);
  }
  return target;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (!text) {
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
  const trimmed = header?.trim() ?? "";
  if (!trimmed) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds >= 0 ? seconds * 1000 : null;
  }
  const date = Date.parse(trimmed);
  return Number.isNaN(date) ? null : Math.max(date - Date.now(), 0);
}

/** Whether a status code is worth retrying (rate limit or transient outage). */
function retryable(status: number): boolean {
  return status === 429 || (status > 501 && status < 505);
}

const REDACTED = "[redacted]";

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
  private readonly secrets: string[] = [];
  private inflightToken: Promise<string | undefined> | null = null;
  private tokenGeneration = 0;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? "2019-10-01";
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path template.
   *
   * The base URL must be http(s), credential-free, and every interpolated
   * segment is validated, so a hostile path parameter cannot change the
   * request origin or escape its segment.
   */
  buildUrl(pathTemplate: string, pathParams: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username || base.password) {
      throw new Error("Base URL must not embed credentials");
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
    const url = new URL(`${base.origin}${basePath}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (FORBIDDEN_KEYS.has(key) || !QUERY_KEY.test(key)) {
        throw new Error("Invalid query parameter name");
      }
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (typeof value === "object") {
        throw new Error("Invalid query parameter value");
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /providers/Microsoft.NetApp/operations` — list provider operations. */
  listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request("GET", `${PROVIDER}/operations`, {}, options);
  }

  /** `POST .../locations/{location}/checkFilePathAvailability` — check a file path. */
  checkFilePathAvailability(
    params: LocationParams,
    body: ResourceNameAvailabilityRequest,
    options: RequestOptions = {}
  ): Promise<ResourceNameAvailability> {
    return this.request("POST", `${SUBSCRIPTION_BASE}/locations/{location}/checkFilePathAvailability`, params, options, body);
  }

  /** `POST .../locations/{location}/checkNameAvailability` — check a resource name. */
  checkNameAvailability(
    params: LocationParams,
    body: ResourceNameAvailabilityRequest,
    options: RequestOptions = {}
  ): Promise<ResourceNameAvailability> {
    return this.request("POST", `${SUBSCRIPTION_BASE}/locations/{location}/checkNameAvailability`, params, options, body);
  }

  /** `GET .../netAppAccounts` — list every NetApp account in a resource group. */
  listAccounts(params: SubscriptionParams & { resourceGroupName: string }, options: RequestOptions = {}): Promise<NetAppAccountList> {
    return this.request("GET", ACCOUNTS, params, options);
  }

  /** `GET .../netAppAccounts/{accountName}` — describe a NetApp account. */
  getAccount(params: AccountParams, options: RequestOptions = {}): Promise<NetAppAccount> {
    return this.request("GET", ACCOUNT, params, options);
  }

  /** `PUT .../netAppAccounts/{accountName}` — create or update a NetApp account. */
  createOrUpdateAccount(params: AccountParams, body: NetAppAccount, options: RequestOptions = {}): Promise<NetAppAccount> {
    return this.request("PUT", ACCOUNT, params, options, body);
  }

  /** `PATCH .../netAppAccounts/{accountName}` — patch a NetApp account. */
  updateAccount(params: AccountParams, body: NetAppAccountPatch, options: RequestOptions = {}): Promise<NetAppAccount> {
    return this.request("PATCH", ACCOUNT, params, options, body);
  }

  /** `DELETE .../netAppAccounts/{accountName}` — delete a NetApp account. */
  async deleteAccount(params: AccountParams, options: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", ACCOUNT, params, options);
  }

  /** `GET .../capacityPools` — list capacity pools of an account. */
  listPools(params: AccountParams, options: RequestOptions = {}): Promise<CapacityPoolList> {
    return this.request("GET", POOLS, params, options);
  }

  /** `GET .../capacityPools/{poolName}` — describe a capacity pool. */
  getPool(params: PoolParams, options: RequestOptions = {}): Promise<CapacityPool> {
    return this.request("GET", POOL, params, options);
  }

  /** `PUT .../capacityPools/{poolName}` — create or update a capacity pool. */
  createOrUpdatePool(params: PoolParams, body: CapacityPool, options: RequestOptions = {}): Promise<CapacityPool> {
    return this.request("PUT", POOL, params, options, body);
  }

  /** `PATCH .../capacityPools/{poolName}` — patch a capacity pool. */
  updatePool(params: PoolParams, body: CapacityPoolPatch, options: RequestOptions = {}): Promise<CapacityPool> {
    return this.request("PATCH", POOL, params, options, body);
  }

  /** `DELETE .../capacityPools/{poolName}` — delete a capacity pool. */
  async deletePool(params: PoolParams, options: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", POOL, params, options);
  }

  /** `GET .../volumes` — list volumes within a capacity pool. */
  listVolumes(params: PoolParams, options: RequestOptions = {}): Promise<VolumeList> {
    return this.request("GET", VOLUMES, params, options);
  }

  /** `GET .../volumes/{volumeName}` — describe a volume. */
  getVolume(params: VolumeParams, options: RequestOptions = {}): Promise<Volume> {
    return this.request("GET", VOLUME, params, options);
  }

  /** `PUT .../volumes/{volumeName}` — create or update a volume. */
  createOrUpdateVolume(params: VolumeParams, body: Volume, options: RequestOptions = {}): Promise<Volume> {
    return this.request("PUT", VOLUME, params, options, body);
  }

  /** `PATCH .../volumes/{volumeName}` — patch a volume. */
  updateVolume(params: VolumeParams, body: VolumePatch, options: RequestOptions = {}): Promise<Volume> {
    return this.request("PATCH", VOLUME, params, options, body);
  }

  /** `DELETE .../volumes/{volumeName}` — delete a volume. */
  async deleteVolume(params: VolumeParams, options: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", VOLUME, params, options);
  }

  /** `POST .../volumes/{volumeName}/authorizeReplication` — authorize replication. */
  async authorizeReplication(params: VolumeParams, body: AuthorizeRequest, options: RequestOptions = {}): Promise<void> {
    await this.request("POST", `${VOLUME}/authorizeReplication`, params, options, body);
  }

  /** `POST .../volumes/{volumeName}/breakReplication` — break replication. */
  async breakReplication(params: VolumeParams, options: RequestOptions = {}): Promise<void> {
    await this.request("POST", `${VOLUME}/breakReplication`, params, options);
  }

  /** `POST .../volumes/{volumeName}/deleteReplication` — delete replication. */
  async deleteReplication(params: VolumeParams, options: RequestOptions = {}): Promise<void> {
    await this.request("POST", `${VOLUME}/deleteReplication`, params, options);
  }

  /** `POST .../volumes/{volumeName}/resyncReplication` — resync replication. */
  async resyncReplication(params: VolumeParams, options: RequestOptions = {}): Promise<void> {
    await this.request("POST", `${VOLUME}/resyncReplication`, params, options);
  }

  /** `GET .../volumes/{volumeName}/mountTargets` — list mount targets. */
  listMountTargets(params: VolumeParams, options: RequestOptions = {}): Promise<MountTargetList> {
    return this.request("GET", `${VOLUME}/mountTargets`, params, options);
  }

  /** `GET .../volumes/{volumeName}/replicationStatus` — replication status. */
  getReplicationStatus(params: VolumeParams, options: RequestOptions = {}): Promise<ReplicationStatus> {
    return this.request("GET", `${VOLUME}/replicationStatus`, params, options);
  }

  /** `GET .../volumes/{volumeName}/snapshots` — list snapshots. */
  listSnapshots(params: VolumeParams, options: RequestOptions = {}): Promise<SnapshotsList> {
    return this.request("GET", SNAPSHOTS, params, options);
  }

  /** `GET .../snapshots/{snapshotName}` — describe a snapshot. */
  getSnapshot(params: SnapshotParams, options: RequestOptions = {}): Promise<Snapshot> {
    return this.request("GET", SNAPSHOT, params, options);
  }

  /** `PUT .../snapshots/{snapshotName}` — create a snapshot. */
  createSnapshot(params: SnapshotParams, body: Snapshot, options: RequestOptions = {}): Promise<Snapshot> {
    return this.request("PUT", SNAPSHOT, params, options, body);
  }

  /** `PATCH .../snapshots/{snapshotName}` — patch a snapshot. */
  updateSnapshot(params: SnapshotParams, body: SnapshotPatch, options: RequestOptions = {}): Promise<Snapshot> {
    return this.request("PATCH", SNAPSHOT, params, options, body);
  }

  /** `DELETE .../snapshots/{snapshotName}` — delete a snapshot. */
  async deleteSnapshot(params: SnapshotParams, options: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", SNAPSHOT, params, options);
  }

  /** Scrub every known secret from text before it can reach a message or log. */
  private redact(text: string): string {
    let output = text;
    for (const secret of this.secrets) {
      if (secret) {
        output = output.split(secret).join(REDACTED);
      }
    }
    return output;
  }

  /**
   * Preserve the original error type and stack (TypeError, AbortError, …) while
   * guaranteeing its message is redacted.
   */
  private redactedError(error: unknown, timedOut: boolean): Error {
    if (timedOut) {
      return new Error(`Request timed out after ${this.timeoutMs}ms`);
    }
    if (error instanceof Error) {
      const safe = this.redact(error.message);
      if (safe !== error.message) {
        error.message = safe;
      }
      return error;
    }
    return new Error("Request failed");
  }

  /**
   * Resolve the bearer token, collapsing concurrent refreshes into a single
   * in-flight promise so a token endpoint is never stampeded.
   */
  private resolveToken(): Promise<string | undefined> {
    const source = this.accessToken;
    if (typeof source !== "function") {
      if (source) {
        this.secrets.push(source);
      }
      return Promise.resolve(source);
    }
    if (this.inflightToken !== null) {
      return this.inflightToken;
    }
    const generation = ++this.tokenGeneration;
    const pending = Promise.resolve()
      .then(() => source())
      .then((token: string) => {
        if (token) {
          this.secrets.push(token);
        }
        return token;
      })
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
    pathParams: object,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams as PathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    let payload: string | undefined;
    if (body !== undefined) {
      payload = JSON.stringify(hardenPayload(body));
      if (payload.length > MAX_BODY_BYTES) {
        throw new Error("Payload too large");
      }
    }
    const token = await this.resolveToken();
    const signal = options.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (signal?.aborted) {
        throw new Error(`Request aborted before attempt ${attempt + 1}: ${method} ${pathTemplate}`);
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (retryable(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${pathTemplate}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = this.redactedError(error, timedOut);
        if (signal?.aborted) {
          throw lastError;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw lastError;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    return Math.min(retryAfter ?? this.baseDelayMs * 2 ** attempt, MAX_DELAY_MS);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
