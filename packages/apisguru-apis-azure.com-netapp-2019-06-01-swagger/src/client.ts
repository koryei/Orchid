/**
 * Zero-dependency TypeScript SDK for the Microsoft NetApp Azure Resource
 * Provider API (`apisguru-apis-azure.com-netapp-2019-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** HTTP verbs used by the NetApp resource provider. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

const OPERATIONS_PATH = "/providers/Microsoft.NetApp/operations";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const LOCATION_PATH = `${SUBSCRIPTION_PATH}/providers/Microsoft.NetApp/locations/{location}`;
const ACCOUNTS_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts`;
const ACCOUNT_PATH = `${ACCOUNTS_PATH}/{accountName}`;
const POOLS_PATH = `${ACCOUNT_PATH}/capacityPools`;
const POOL_PATH = `${POOLS_PATH}/{poolName}`;
const VOLUMES_PATH = `${POOL_PATH}/volumes`;
const VOLUME_PATH = `${VOLUMES_PATH}/{volumeName}`;
const MOUNT_TARGETS_PATH = `${VOLUME_PATH}/mountTargets`;
const SNAPSHOTS_PATH = `${VOLUME_PATH}/snapshots`;
const SNAPSHOT_PATH = `${SNAPSHOTS_PATH}/{snapshotName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_List" },
  { method: "POST", path: `${LOCATION_PATH}/checkFilePathAvailability`, operationId: "CheckFilePathAvailability" },
  { method: "POST", path: `${LOCATION_PATH}/checkNameAvailability`, operationId: "CheckNameAvailability" },
  { method: "GET", path: ACCOUNTS_PATH, operationId: "Accounts_List" },
  { method: "DELETE", path: ACCOUNT_PATH, operationId: "Accounts_Delete" },
  { method: "GET", path: ACCOUNT_PATH, operationId: "Accounts_Get" },
  { method: "PATCH", path: ACCOUNT_PATH, operationId: "Accounts_Update" },
  { method: "PUT", path: ACCOUNT_PATH, operationId: "Accounts_CreateOrUpdate" },
  { method: "GET", path: POOLS_PATH, operationId: "Pools_List" },
  { method: "DELETE", path: POOL_PATH, operationId: "Pools_Delete" },
  { method: "GET", path: POOL_PATH, operationId: "Pools_Get" },
  { method: "PATCH", path: POOL_PATH, operationId: "Pools_Update" },
  { method: "PUT", path: POOL_PATH, operationId: "Pools_CreateOrUpdate" },
  { method: "GET", path: VOLUMES_PATH, operationId: "Volumes_List" },
  { method: "DELETE", path: VOLUME_PATH, operationId: "Volumes_Delete" },
  { method: "GET", path: VOLUME_PATH, operationId: "Volumes_Get" },
  { method: "PATCH", path: VOLUME_PATH, operationId: "Volumes_Update" },
  { method: "PUT", path: VOLUME_PATH, operationId: "Volumes_CreateOrUpdate" },
  { method: "GET", path: MOUNT_TARGETS_PATH, operationId: "MountTargets_List" },
  { method: "GET", path: SNAPSHOTS_PATH, operationId: "Snapshots_List" },
  { method: "DELETE", path: SNAPSHOT_PATH, operationId: "Snapshots_Delete" },
  { method: "GET", path: SNAPSHOT_PATH, operationId: "Snapshots_Get" },
  { method: "PATCH", path: SNAPSHOT_PATH, operationId: "Snapshots_Update" },
  { method: "PUT", path: SNAPSHOT_PATH, operationId: "Snapshots_Create" },
];

/** Minimum fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Service level of a capacity pool or volume. */
export type ServiceLevel = "Standard" | "Premium" | "Ultra";

/** Path parameters shared by every subscription-scoped operation. */
export type SubscriptionPath = { readonly subscriptionId: string };

/** Path parameters for location-scoped operations. */
export type LocationPath = SubscriptionPath & { readonly location: string };

/** Path parameters for resource-group-scoped account listings. */
export type AccountListPath = SubscriptionPath & { readonly resourceGroupName: string };

/** Path parameters identifying a single NetApp account. */
export type AccountPath = AccountListPath & { readonly accountName: string };

/** Path parameters identifying a single capacity pool. */
export type PoolPath = AccountPath & { readonly poolName: string };

/** Path parameters identifying a single volume. */
export type VolumePath = PoolPath & { readonly volumeName: string };

/** Path parameters identifying a single snapshot. */
export type SnapshotPath = VolumePath & { readonly snapshotName: string };

/** Display metadata of a REST operation. */
export interface OperationDisplay {
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly description?: string;
}

/** Microsoft.NetApp REST API operation definition. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
  readonly origin?: string;
  readonly properties?: Record<string, unknown>;
}

/** Result of the operations listing. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** Information regarding availability of a resource name. */
export interface ResourceNameAvailability {
  readonly isAvailable?: boolean;
  readonly message?: string;
  readonly reason?: string;
}

/** Resource name availability request content. */
export interface ResourceNameAvailabilityRequest {
  readonly name: string;
  readonly type: string;
  readonly resourceGroup: string;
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
export interface NetAppAccount {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: AccountProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** NetApp account patch resource. */
export interface NetAppAccountPatch {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: AccountProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** List of NetApp account resources. */
export interface NetAppAccountList {
  readonly value?: readonly NetAppAccount[];
}

/** Capacity pool properties. */
export interface PoolProperties {
  readonly poolId?: string;
  readonly provisioningState?: string;
  readonly serviceLevel?: ServiceLevel;
  readonly size?: number;
}

/** Capacity pool resource. */
export interface CapacityPool {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: PoolProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** List of capacity pool resources. */
export interface CapacityPoolList {
  readonly value?: readonly CapacityPool[];
}

/** Patchable capacity pool properties. */
export interface PoolPatchProperties {
  readonly serviceLevel?: ServiceLevel;
  readonly size?: number;
}

/** Capacity pool patch resource. */
export interface CapacityPoolPatch {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: PoolPatchProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Volume export policy rule. */
export interface ExportPolicyRule {
  readonly allowedClients?: string;
  readonly cifs?: boolean;
  readonly nfsv3?: boolean;
  readonly nfsv4?: boolean;
  readonly ruleIndex?: number;
  readonly unixReadOnly?: boolean;
  readonly unixReadWrite?: boolean;
}

/** Set of export policy rules. */
export interface ExportPolicy {
  readonly rules?: readonly ExportPolicyRule[];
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
export interface MountTarget {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: MountTargetProperties;
  readonly tags?: Record<string, string>;
}

/** List of mount targets. */
export interface MountTargetList {
  readonly value?: readonly MountTarget[];
}

/** Volume properties. */
export interface VolumeProperties {
  readonly baremetalTenantId?: string;
  readonly creationToken: string;
  readonly exportPolicy?: ExportPolicy;
  readonly fileSystemId?: string;
  readonly mountTargets?: readonly MountTargetList[];
  readonly protocolTypes?: readonly string[];
  readonly provisioningState?: string;
  readonly serviceLevel?: ServiceLevel;
  readonly snapshotId?: string;
  readonly subnetId: string;
  readonly usageThreshold: number;
}

/** Volume resource. */
export interface Volume {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: VolumeProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** List of volume resources. */
export interface VolumeList {
  readonly value?: readonly Volume[];
}

/** Patchable volume properties. */
export interface VolumePatchProperties {
  readonly exportPolicy?: ExportPolicy;
  readonly serviceLevel?: ServiceLevel;
  readonly usageThreshold?: number;
}

/** Volume patch resource. */
export interface VolumePatch {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: VolumePatchProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Snapshot properties. */
export interface SnapshotProperties {
  readonly creationDate?: string;
  readonly fileSystemId?: string;
  readonly provisioningState?: string;
  readonly snapshotId?: string;
}

/** Snapshot of a volume. */
export interface Snapshot {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: SnapshotProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Snapshot patch. */
export interface SnapshotPatch {
  readonly tags?: Record<string, string>;
}

/** List of snapshots. */
export interface SnapshotsList {
  readonly value?: readonly Snapshot[];
}

/** Constructor options for {@link NetAppClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version query parameter (default `2019-06-01`). */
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
  readonly signal?: AbortSignal;
}

/** Error thrown for non-2xx responses. */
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
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function expandPath(template: string, params: object): string {
  const values = new Map<string, unknown>(Object.entries(params));
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = values.get(key);
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Microsoft NetApp Azure Resource Provider.
 *
 * @example
 * const client = new NetAppClient({ baseUrl: "https://management.azure.com" });
 * const accounts = await client.listAccounts({ subscriptionId: "sub", resourceGroupName: "rg" });
 */
export class NetAppClient {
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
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

  /** `GET /providers/Microsoft.NetApp/operations` */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", OPERATIONS_PATH, {}, options);
  }

  /** `POST .../locations/{location}/checkFilePathAvailability` */
  async checkFilePathAvailability(
    params: LocationPath & { readonly body: ResourceNameAvailabilityRequest },
    options: RequestOptions = {}
  ): Promise<ResourceNameAvailability> {
    return this.request<ResourceNameAvailability>("POST", `${LOCATION_PATH}/checkFilePathAvailability`, params, {
      ...options,
      body: params.body,
    });
  }

  /** `POST .../locations/{location}/checkNameAvailability` */
  async checkNameAvailability(
    params: LocationPath & { readonly body: ResourceNameAvailabilityRequest },
    options: RequestOptions = {}
  ): Promise<ResourceNameAvailability> {
    return this.request<ResourceNameAvailability>("POST", `${LOCATION_PATH}/checkNameAvailability`, params, {
      ...options,
      body: params.body,
    });
  }

  /** `GET .../netAppAccounts` */
  async listAccounts(params: AccountListPath, options: RequestOptions = {}): Promise<NetAppAccountList> {
    return this.request<NetAppAccountList>("GET", ACCOUNTS_PATH, params, options);
  }

  /** `GET .../netAppAccounts/{accountName}` */
  async getAccount(params: AccountPath, options: RequestOptions = {}): Promise<NetAppAccount> {
    return this.request<NetAppAccount>("GET", ACCOUNT_PATH, params, options);
  }

  /** `PUT .../netAppAccounts/{accountName}` */
  async createOrUpdateAccount(
    params: AccountPath & { readonly body: NetAppAccount },
    options: RequestOptions = {}
  ): Promise<NetAppAccount> {
    return this.request<NetAppAccount>("PUT", ACCOUNT_PATH, params, { ...options, body: params.body });
  }

  /** `PATCH .../netAppAccounts/{accountName}` */
  async updateAccount(
    params: AccountPath & { readonly body: NetAppAccountPatch },
    options: RequestOptions = {}
  ): Promise<NetAppAccount> {
    return this.request<NetAppAccount>("PATCH", ACCOUNT_PATH, params, { ...options, body: params.body });
  }

  /** `DELETE .../netAppAccounts/{accountName}` */
  async deleteAccount(params: AccountPath, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", ACCOUNT_PATH, params, options);
  }

  /** `GET .../capacityPools` */
  async listPools(params: AccountPath, options: RequestOptions = {}): Promise<CapacityPoolList> {
    return this.request<CapacityPoolList>("GET", POOLS_PATH, params, options);
  }

  /** `GET .../capacityPools/{poolName}` */
  async getPool(params: PoolPath, options: RequestOptions = {}): Promise<CapacityPool> {
    return this.request<CapacityPool>("GET", POOL_PATH, params, options);
  }

  /** `PUT .../capacityPools/{poolName}` */
  async createOrUpdatePool(
    params: PoolPath & { readonly body: CapacityPool },
    options: RequestOptions = {}
  ): Promise<CapacityPool> {
    return this.request<CapacityPool>("PUT", POOL_PATH, params, { ...options, body: params.body });
  }

  /** `PATCH .../capacityPools/{poolName}` */
  async updatePool(
    params: PoolPath & { readonly body: CapacityPoolPatch },
    options: RequestOptions = {}
  ): Promise<CapacityPool> {
    return this.request<CapacityPool>("PATCH", POOL_PATH, params, { ...options, body: params.body });
  }

  /** `DELETE .../capacityPools/{poolName}` */
  async deletePool(params: PoolPath, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", POOL_PATH, params, options);
  }

  /** `GET .../volumes` */
  async listVolumes(params: PoolPath, options: RequestOptions = {}): Promise<VolumeList> {
    return this.request<VolumeList>("GET", VOLUMES_PATH, params, options);
  }

  /** `GET .../volumes/{volumeName}` */
  async getVolume(params: VolumePath, options: RequestOptions = {}): Promise<Volume> {
    return this.request<Volume>("GET", VOLUME_PATH, params, options);
  }

  /** `PUT .../volumes/{volumeName}` */
  async createOrUpdateVolume(
    params: VolumePath & { readonly body: Volume },
    options: RequestOptions = {}
  ): Promise<Volume> {
    return this.request<Volume>("PUT", VOLUME_PATH, params, { ...options, body: params.body });
  }

  /** `PATCH .../volumes/{volumeName}` */
  async updateVolume(
    params: VolumePath & { readonly body: VolumePatch },
    options: RequestOptions = {}
  ): Promise<Volume> {
    return this.request<Volume>("PATCH", VOLUME_PATH, params, { ...options, body: params.body });
  }

  /** `DELETE .../volumes/{volumeName}` */
  async deleteVolume(params: VolumePath, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", VOLUME_PATH, params, options);
  }

  /** `GET .../volumes/{volumeName}/mountTargets` */
  async listMountTargets(params: VolumePath, options: RequestOptions = {}): Promise<MountTargetList> {
    return this.request<MountTargetList>("GET", MOUNT_TARGETS_PATH, params, options);
  }

  /** `GET .../volumes/{volumeName}/snapshots` */
  async listSnapshots(params: VolumePath, options: RequestOptions = {}): Promise<SnapshotsList> {
    return this.request<SnapshotsList>("GET", SNAPSHOTS_PATH, params, options);
  }

  /** `GET .../snapshots/{snapshotName}` */
  async getSnapshot(params: SnapshotPath, options: RequestOptions = {}): Promise<Snapshot> {
    return this.request<Snapshot>("GET", SNAPSHOT_PATH, params, options);
  }

  /** `PUT .../snapshots/{snapshotName}` */
  async createSnapshot(
    params: SnapshotPath & { readonly body: Snapshot },
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    return this.request<Snapshot>("PUT", SNAPSHOT_PATH, params, { ...options, body: params.body });
  }

  /** `PATCH .../snapshots/{snapshotName}` */
  async updateSnapshot(
    params: SnapshotPath & { readonly body: SnapshotPatch },
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    return this.request<Snapshot>("PATCH", SNAPSHOT_PATH, params, { ...options, body: params.body });
  }

  /** `DELETE .../snapshots/{snapshotName}` */
  async deleteSnapshot(params: SnapshotPath, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", SNAPSHOT_PATH, params, options);
  }

  private async request<T>(
    method: HttpMethod,
    template: string,
    pathParams: object,
    options: RequestOptions & { readonly body?: unknown } = {}
  ): Promise<T> {
    const path = expandPath(template, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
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

/** Convenience factory mirroring `new NetAppClient(options)`. */
export function createClient(options: ClientOptions = {}): NetAppClient {
  return new NetAppClient(options);
}
