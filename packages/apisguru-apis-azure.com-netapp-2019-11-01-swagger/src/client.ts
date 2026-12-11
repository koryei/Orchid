/**
 * Zero-dependency TypeScript SDK for the Microsoft NetApp Azure Resource
 * Provider specification (`apisguru-apis-azure.com-netapp-2019-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Paths are declared once as templates and shared by both the endpoint
 * manifest and the runtime client, which keeps the gzipped bundle tiny.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ARM = "/providers/Microsoft.NetApp";
const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUPS = "/resourceGroups/{resourceGroupName}";
const LOCATIONS = `${SUBSCRIPTIONS}${ARM}/locations/{location}`;
const ACCOUNTS = `${SUBSCRIPTIONS}${RESOURCE_GROUPS}${ARM}/netAppAccounts`;
const ACCOUNT = `${ACCOUNTS}/{accountName}`;
const POOLS = `${ACCOUNT}/capacityPools`;
const POOL = `${POOLS}/{poolName}`;
const VOLUMES = `${POOL}/volumes`;
const VOLUME = `${VOLUMES}/{volumeName}`;
const SNAPSHOTS = `${VOLUME}/snapshots`;
const SNAPSHOT = `${SNAPSHOTS}/{snapshotName}`;

const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", `${ARM}/operations`, "Operations_List"],
  ["POST", `${LOCATIONS}/checkFilePathAvailability`, "NetAppResource_CheckFilePathAvailability"],
  ["POST", `${LOCATIONS}/checkNameAvailability`, "NetAppResource_CheckNameAvailability"],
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
  ["GET", `${VOLUME}/replicationStatus`, "Volumes_ReplicationStatus"],
  ["POST", `${VOLUME}/resyncReplication`, "Volumes_ResyncReplication"],
  ["POST", `${VOLUME}/revert`, "Volumes_Revert"],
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

const RETRYABLE = [429, 502, 503, 504];
const CRLF = /[\r\n]/;

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (CRLF.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Substitute and encode the `{name}` placeholders of a path template. */
function fill(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (!value) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeSegment(value);
  });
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
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.apiVersion = options.apiVersion ?? "2019-11-01";
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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

  /** `GET /providers/Microsoft.NetApp/operations` — list available operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", `${ARM}/operations`, {}, options);
  }

  /** `POST .../locations/{location}/checkFilePathAvailability`. */
  async checkFilePathAvailability(
    location: string,
    body: ResourceNameAvailabilityRequest,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceNameAvailability> {
    const params = { location, subscriptionId };
    return this.request<ResourceNameAvailability>("POST", `${LOCATIONS}/checkFilePathAvailability`, params, options, body);
  }

  /** `POST .../locations/{location}/checkNameAvailability`. */
  async checkNameAvailability(
    location: string,
    body: ResourceNameAvailabilityRequest,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ResourceNameAvailability> {
    const params = { location, subscriptionId };
    return this.request<ResourceNameAvailability>("POST", `${LOCATIONS}/checkNameAvailability`, params, options, body);
  }

  /** `GET .../netAppAccounts` — list the NetApp accounts of a resource group. */
  async accountsList(
    params: { resourceGroupName: string; subscriptionId?: string } & ListParams,
    options: RequestOptions = {}
  ): Promise<NetAppAccountList> {
    return this.request<NetAppAccountList>("GET", params.nextLink ?? ACCOUNTS, params, options);
  }

  /** `DELETE .../netAppAccounts/{accountName}`. */
  async accountsDelete(params: AccountParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", ACCOUNT, params, options);
  }

  /** `GET .../netAppAccounts/{accountName}`. */
  async accountsGet(params: AccountParams, options: RequestOptions = {}): Promise<NetAppAccount> {
    return this.request<NetAppAccount>("GET", ACCOUNT, params, options);
  }

  /** `PATCH .../netAppAccounts/{accountName}`. */
  async accountsUpdate(
    params: AccountParams,
    body: NetAppAccountPatch,
    options: RequestOptions = {}
  ): Promise<NetAppAccount> {
    return this.request<NetAppAccount>("PATCH", ACCOUNT, params, options, body);
  }

  /** `PUT .../netAppAccounts/{accountName}`. */
  async accountsCreateOrUpdate(
    params: AccountParams,
    body: NetAppAccount,
    options: RequestOptions = {}
  ): Promise<NetAppAccount> {
    return this.request<NetAppAccount>("PUT", ACCOUNT, params, options, body);
  }

  /** `GET .../capacityPools` — list the capacity pools of an account. */
  async poolsList(params: AccountParams & ListParams, options: RequestOptions = {}): Promise<CapacityPoolList> {
    return this.request<CapacityPoolList>("GET", params.nextLink ?? POOLS, params, options);
  }

  /** `DELETE .../capacityPools/{poolName}`. */
  async poolsDelete(params: PoolParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", POOL, params, options);
  }

  /** `GET .../capacityPools/{poolName}`. */
  async poolsGet(params: PoolParams, options: RequestOptions = {}): Promise<CapacityPool> {
    return this.request<CapacityPool>("GET", POOL, params, options);
  }

  /** `PATCH .../capacityPools/{poolName}`. */
  async poolsUpdate(params: PoolParams, body: CapacityPoolPatch, options: RequestOptions = {}): Promise<CapacityPool> {
    return this.request<CapacityPool>("PATCH", POOL, params, options, body);
  }

  /** `PUT .../capacityPools/{poolName}`. */
  async poolsCreateOrUpdate(params: PoolParams, body: CapacityPool, options: RequestOptions = {}): Promise<CapacityPool> {
    return this.request<CapacityPool>("PUT", POOL, params, options, body);
  }

  /** `GET .../volumes` — list the volumes of a capacity pool. */
  async volumesList(params: PoolParams & ListParams, options: RequestOptions = {}): Promise<VolumeList> {
    return this.request<VolumeList>("GET", params.nextLink ?? VOLUMES, params, options);
  }

  /** `DELETE .../volumes/{volumeName}`. */
  async volumesDelete(params: VolumeParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", VOLUME, params, options);
  }

  /** `GET .../volumes/{volumeName}`. */
  async volumesGet(params: VolumeParams, options: RequestOptions = {}): Promise<Volume> {
    return this.request<Volume>("GET", VOLUME, params, options);
  }

  /** `PATCH .../volumes/{volumeName}`. */
  async volumesUpdate(params: VolumeParams, body: VolumePatch, options: RequestOptions = {}): Promise<Volume> {
    return this.request<Volume>("PATCH", VOLUME, params, options, body);
  }

  /** `PUT .../volumes/{volumeName}`. */
  async volumesCreateOrUpdate(params: VolumeParams, body: Volume, options: RequestOptions = {}): Promise<Volume> {
    return this.request<Volume>("PUT", VOLUME, params, options, body);
  }

  /** `POST .../volumes/{volumeName}/authorizeReplication`. */
  async volumesAuthorizeReplication(
    params: VolumeParams,
    body: AuthorizeRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${VOLUME}/authorizeReplication`, params, options, body);
  }

  /** `POST .../volumes/{volumeName}/breakReplication`. */
  async volumesBreakReplication(params: VolumeParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${VOLUME}/breakReplication`, params, options);
  }

  /** `POST .../volumes/{volumeName}/deleteReplication`. */
  async volumesDeleteReplication(params: VolumeParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${VOLUME}/deleteReplication`, params, options);
  }

  /** `GET .../volumes/{volumeName}/replicationStatus`. */
  async volumesReplicationStatus(params: VolumeParams, options: RequestOptions = {}): Promise<ReplicationStatus> {
    return this.request<ReplicationStatus>("GET", `${VOLUME}/replicationStatus`, params, options);
  }

  /** `POST .../volumes/{volumeName}/resyncReplication`. */
  async volumesResyncReplication(params: VolumeParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${VOLUME}/resyncReplication`, params, options);
  }

  /** `POST .../volumes/{volumeName}/revert`. */
  async volumesRevert(params: VolumeParams, body: VolumeRevert, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${VOLUME}/revert`, params, options, body);
  }

  /** `GET .../volumes/{volumeName}/snapshots` — list snapshots of a volume. */
  async snapshotsList(params: VolumeParams & ListParams, options: RequestOptions = {}): Promise<SnapshotsList> {
    return this.request<SnapshotsList>("GET", params.nextLink ?? SNAPSHOTS, params, options);
  }

  /** `DELETE .../snapshots/{snapshotName}`. */
  async snapshotsDelete(params: SnapshotParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", SNAPSHOT, params, options);
  }

  /** `GET .../snapshots/{snapshotName}`. */
  async snapshotsGet(params: SnapshotParams, options: RequestOptions = {}): Promise<Snapshot> {
    return this.request<Snapshot>("GET", SNAPSHOT, params, options);
  }

  /** `PATCH .../snapshots/{snapshotName}`. */
  async snapshotsUpdate(params: SnapshotParams, body: SnapshotPatch, options: RequestOptions = {}): Promise<Snapshot> {
    return this.request<Snapshot>("PATCH", SNAPSHOT, params, options, body);
  }

  /** `PUT .../snapshots/{snapshotName}`. */
  async snapshotsCreate(params: SnapshotParams, body: Snapshot, options: RequestOptions = {}): Promise<Snapshot> {
    return this.request<Snapshot>("PUT", SNAPSHOT, params, options, body);
  }

  /** Resolve a path template against the client and per-call parameters. */
  private path(template: string, params: object): string {
    const scoped = params as { subscriptionId?: string };
    return fill(template, { ...params, subscriptionId: scoped.subscriptionId ?? this.subscriptionId });
  }

  private async request<T>(
    method: string,
    template: string,
    params: object,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const path = this.path(template, params);
    const target = /^https?:\/\//i.test(path) ? new URL(path) : null;
    const url = this.buildUrl(target ? `${target.pathname}${target.search}` : path, {
      "api-version": this.apiVersion,
    });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          if (CRLF.test(value)) {
            throw new Error("Invalid CRLF sequence in header value");
          }
          headers.set(key, value);
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1));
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

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${template}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
