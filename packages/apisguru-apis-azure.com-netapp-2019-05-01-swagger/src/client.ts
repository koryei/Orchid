/**
 * Zero-dependency TypeScript SDK for the Microsoft NetApp Azure Resource
 * Provider API (`apisguru-apis-azure.com-netapp-2019-05-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * All externally supplied values are validated by `./security` before they
 * reach a URL, a header or a request body.
 */
import {
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePayload,
  assertSafeQueryKey,
  assertSafeQueryValue,
  assertSafeSegment,
  redactSecret,
} from "./security";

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
    operationId: "CheckFilePathAvailability",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkNameAvailability",
    operationId: "CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts",
    operationId: "Accounts_List",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
    operationId: "Accounts_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
    operationId: "Accounts_Get",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
    operationId: "Accounts_Delete",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
    operationId: "Accounts_Update",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools",
    operationId: "Pools_List",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
    operationId: "Pools_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
    operationId: "Pools_Get",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
    operationId: "Pools_Delete",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
    operationId: "Pools_Update",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes",
    operationId: "Volumes_List",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
    operationId: "Volumes_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
    operationId: "Volumes_Get",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
    operationId: "Volumes_Delete",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
    operationId: "Volumes_Update",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/mountTargets",
    operationId: "MountTargets_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots",
    operationId: "Snapshots_List",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
    operationId: "Snapshots_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
    operationId: "Snapshots_Get",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
    operationId: "Snapshots_Delete",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
    operationId: "Snapshots_Update",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object returned by the Azure resource manager. */
export type Json = unknown;

/** Azure resource tags. */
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

/** Properties of a NetApp account. */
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

/** Patch payload for a NetApp account. */
export interface NetAppAccountPatch {
  id?: string;
  location?: string;
  name?: string;
  properties?: AccountProperties;
  tags?: ResourceTags;
  type?: string;
}

/** Service level of a capacity pool or volume. */
export type ServiceLevel = "Standard" | "Premium" | "Ultra";

/** Properties of a capacity pool. */
export interface PoolProperties {
  poolId?: string;
  provisioningState?: string;
  serviceLevel: ServiceLevel;
  size: number;
}

/** Patchable capacity pool properties. */
export interface PoolPatchProperties {
  serviceLevel?: ServiceLevel;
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

/** Patch payload for a capacity pool. */
export interface CapacityPoolPatch {
  id?: string;
  location?: string;
  name?: string;
  properties?: PoolPatchProperties;
  tags?: ResourceTags;
  type?: string;
}

/** Export policy rule of a volume. */
export interface ExportPolicyRule {
  allowedClients?: string;
  cifs?: boolean;
  nfsv3?: boolean;
  nfsv4?: boolean;
  ruleIndex?: number;
  unixReadOnly?: boolean;
  unixReadWrite?: boolean;
}

/** Export policy of a volume. */
export interface ExportPolicy {
  rules?: ExportPolicyRule[];
}

/** Properties of a volume. */
export interface VolumeProperties {
  baremetalTenantId?: string;
  creationToken: string;
  exportPolicy?: ExportPolicy;
  fileSystemId?: string;
  mountTargets?: Json;
  protocolTypes?: string[];
  provisioningState?: string;
  serviceLevel?: ServiceLevel;
  snapshotId?: string;
  subnetId: string;
  usageThreshold: number;
}

/** Patchable volume properties. */
export interface VolumePatchProperties {
  exportPolicy?: ExportPolicy;
  serviceLevel?: ServiceLevel;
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

/** Patch payload for a volume. */
export interface VolumePatch {
  id?: string;
  location?: string;
  name?: string;
  properties?: VolumePatchProperties;
  tags?: ResourceTags;
  type?: string;
}

/** Properties of a mount target. */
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
}

/** Properties of a snapshot. */
export interface SnapshotProperties {
  creationDate?: string;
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

/** Patch payload for a snapshot. */
export interface SnapshotPatch {
  tags?: ResourceTags;
}

/** Resource name availability probe result. */
export interface ResourceNameAvailability {
  isAvailable?: boolean;
  message?: string;
  reason?: "Invalid" | "AlreadyExists";
}

/** Resource name availability probe request. */
export interface ResourceNameAvailabilityRequest {
  name: string;
  resourceGroup: string;
  type:
    | "Microsoft.NetApp/netAppAccounts"
    | "Microsoft.NetApp/netAppAccounts/capacityPools"
    | "Microsoft.NetApp/netAppAccounts/capacityPools/volumes"
    | "Microsoft.NetApp/netAppAccounts/capacityPools/volumes/snapshots";
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used by every subscription-scoped path. */
  subscriptionId?: string;
  /** API version query value (default `2019-05-01`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  token?: string;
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

/** Path + query values shared by every operation of the NetApp API. */
export interface ScopeParams {
  subscriptionId?: string;
  apiVersion?: string;
}

/** Scope of a NetApp account operation. */
export interface AccountParams extends ScopeParams {
  resourceGroupName: string;
  accountName: string;
}

/** Scope of a capacity pool operation. */
export interface PoolParams extends AccountParams {
  poolName: string;
}

/** Scope of a volume operation. */
export interface VolumeParams extends PoolParams {
  volumeName: string;
}

/** Scope of a snapshot operation. */
export interface SnapshotParams extends VolumeParams {
  snapshotName: string;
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
const DEFAULT_API_VERSION = "2019-05-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS = new Set<string>(["https:", "http:"]);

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

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(assertSafeSegment(key, value));
  });
}

function assertSafeMethod(method: string): string {
  if (!/^[A-Z]+$/.test(method)) {
    throw new Error("Invalid HTTP method");
  }
  return method;
}

/**
 * Typed client for the Microsoft NetApp Azure Resource Provider API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "sub", token: bearer });
 * const accounts = await client.accountsList({ resourceGroupName: "rg" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string | undefined;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Origin of `baseUrl`; every request URL must stay on this origin. */
  private baseOrigin(): string {
    const base = new URL(this.baseUrl);
    if (!ALLOWED_PROTOCOLS.has(base.protocol)) {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    return base.origin;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const origin = this.baseOrigin();
    if (!path.startsWith("/") || path.startsWith("//")) {
      throw new Error("Endpoint path must be absolute and single-rooted");
    }
    if (/[\u0000-\u001f\u007f]/.test(path)) {
      throw new Error("Control characters are not allowed in endpoint path");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path}`);
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        assertSafeQueryKey(key);
        url.searchParams.set(key, assertSafeQueryValue(key, String(value)));
      }
    }
    return url;
  }

  /** Resolve the subscription id from the call scope or the client default. */
  private resolveSubscription(scope: ScopeParams): string {
    const id = scope.subscriptionId ?? this.subscriptionId;
    if (id === undefined || id.length === 0) {
      throw new Error("Missing required subscriptionId");
    }
    return id;
  }

  private scopeQuery(scope: ScopeParams): Record<string, QueryValue> {
    return { "api-version": scope.apiVersion ?? this.apiVersion };
  }

  /** Redact the bearer token from text that may end up in an error. */
  redact(text: string): string {
    return redactSecret(this.token, text);
  }

  /** `GET /providers/Microsoft.NetApp/operations` — list provider operations. */
  async operationsList(scope: ScopeParams = {}, options: RequestOptions = {}): Promise<Json> {
    return this.request<Json>("GET", "/providers/Microsoft.NetApp/operations", this.scopeQuery(scope), undefined, options);
  }

  /** `POST .../locations/{location}/checkFilePathAvailability` — check a file path. */
  async checkFilePathAvailability(
    params: ScopeParams & { location: string; body: Json },
    options: RequestOptions = {}
  ): Promise<Json> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkFilePathAvailability",
      { subscriptionId: this.resolveSubscription(params), location: params.location }
    );
    return this.request<Json>("POST", path, this.scopeQuery(params), params.body, options);
  }

  /** `POST .../locations/{location}/checkNameAvailability` — check a resource name. */
  async checkNameAvailability(
    params: ScopeParams & { location: string; body: ResourceNameAvailabilityRequest },
    options: RequestOptions = {}
  ): Promise<ResourceNameAvailability> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkNameAvailability",
      { subscriptionId: this.resolveSubscription(params), location: params.location }
    );
    return this.request<ResourceNameAvailability>("POST", path, this.scopeQuery(params), params.body, options);
  }

  /** `GET .../netAppAccounts` — list NetApp accounts in a resource group. */
  async accountsList(params: Omit<AccountParams, "accountName">, options: RequestOptions = {}): Promise<Json> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts",
      { subscriptionId: this.resolveSubscription(params), resourceGroupName: params.resourceGroupName }
    );
    return this.request<Json>("GET", path, this.scopeQuery(params), undefined, options);
  }

  /** `PUT .../netAppAccounts/{accountName}` — create or update an account. */
  async accountsCreateOrUpdate(
    params: AccountParams & { body: NetAppAccount },
    options: RequestOptions = {}
  ): Promise<NetAppAccount> {
    return this.request<NetAppAccount>(
      "PUT",
      this.accountPath(params),
      this.scopeQuery(params),
      params.body,
      options
    );
  }

  /** `GET .../netAppAccounts/{accountName}` — get an account. */
  async accountsGet(params: AccountParams, options: RequestOptions = {}): Promise<NetAppAccount> {
    return this.request<NetAppAccount>("GET", this.accountPath(params), this.scopeQuery(params), undefined, options);
  }

  /** `DELETE .../netAppAccounts/{accountName}` — delete an account. */
  async accountsDelete(params: AccountParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.accountPath(params), this.scopeQuery(params), undefined, options);
  }

  /** `PATCH .../netAppAccounts/{accountName}` — patch an account. */
  async accountsUpdate(
    params: AccountParams & { body: NetAppAccountPatch },
    options: RequestOptions = {}
  ): Promise<NetAppAccount> {
    return this.request<NetAppAccount>(
      "PATCH",
      this.accountPath(params),
      this.scopeQuery(params),
      params.body,
      options
    );
  }

  /** `GET .../netAppAccounts/{accountName}/capacityPools` — list capacity pools. */
  async poolsList(params: AccountParams, options: RequestOptions = {}): Promise<Json> {
    const path = `${this.accountPath(params)}/capacityPools`;
    return this.request<Json>("GET", path, this.scopeQuery(params), undefined, options);
  }

  /** `PUT .../capacityPools/{poolName}` — create or update a capacity pool. */
  async poolsCreateOrUpdate(
    params: PoolParams & { body: CapacityPool },
    options: RequestOptions = {}
  ): Promise<CapacityPool> {
    return this.request<CapacityPool>("PUT", this.poolPath(params), this.scopeQuery(params), params.body, options);
  }

  /** `GET .../capacityPools/{poolName}` — get a capacity pool. */
  async poolsGet(params: PoolParams, options: RequestOptions = {}): Promise<CapacityPool> {
    return this.request<CapacityPool>("GET", this.poolPath(params), this.scopeQuery(params), undefined, options);
  }

  /** `DELETE .../capacityPools/{poolName}` — delete a capacity pool. */
  async poolsDelete(params: PoolParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.poolPath(params), this.scopeQuery(params), undefined, options);
  }

  /** `PATCH .../capacityPools/{poolName}` — patch a capacity pool. */
  async poolsUpdate(
    params: PoolParams & { body: CapacityPoolPatch },
    options: RequestOptions = {}
  ): Promise<CapacityPool> {
    return this.request<CapacityPool>("PATCH", this.poolPath(params), this.scopeQuery(params), params.body, options);
  }

  /** `GET .../capacityPools/{poolName}/volumes` — list volumes in a pool. */
  async volumesList(params: PoolParams, options: RequestOptions = {}): Promise<Json> {
    const path = `${this.poolPath(params)}/volumes`;
    return this.request<Json>("GET", path, this.scopeQuery(params), undefined, options);
  }

  /** `PUT .../volumes/{volumeName}` — create or update a volume. */
  async volumesCreateOrUpdate(
    params: VolumeParams & { body: Volume },
    options: RequestOptions = {}
  ): Promise<Volume> {
    return this.request<Volume>("PUT", this.volumePath(params), this.scopeQuery(params), params.body, options);
  }

  /** `GET .../volumes/{volumeName}` — get a volume. */
  async volumesGet(params: VolumeParams, options: RequestOptions = {}): Promise<Volume> {
    return this.request<Volume>("GET", this.volumePath(params), this.scopeQuery(params), undefined, options);
  }

  /** `DELETE .../volumes/{volumeName}` — delete a volume. */
  async volumesDelete(params: VolumeParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.volumePath(params), this.scopeQuery(params), undefined, options);
  }

  /** `PATCH .../volumes/{volumeName}` — patch a volume. */
  async volumesUpdate(params: VolumeParams & { body: VolumePatch }, options: RequestOptions = {}): Promise<Volume> {
    return this.request<Volume>("PATCH", this.volumePath(params), this.scopeQuery(params), params.body, options);
  }

  /** `GET .../volumes/{volumeName}/mountTargets` — list mount targets of a volume. */
  async mountTargetsList(params: VolumeParams, options: RequestOptions = {}): Promise<Json> {
    const path = `${this.volumePath(params)}/mountTargets`;
    return this.request<Json>("GET", path, this.scopeQuery(params), undefined, options);
  }

  /** `GET .../volumes/{volumeName}/snapshots` — list snapshots of a volume. */
  async snapshotsList(params: VolumeParams, options: RequestOptions = {}): Promise<Json> {
    const path = `${this.volumePath(params)}/snapshots`;
    return this.request<Json>("GET", path, this.scopeQuery(params), undefined, options);
  }

  /** `PUT .../snapshots/{snapshotName}` — create a snapshot. */
  async snapshotsCreate(params: SnapshotParams & { body: Snapshot }, options: RequestOptions = {}): Promise<Snapshot> {
    return this.request<Snapshot>(
      "PUT",
      this.snapshotPath(params),
      this.scopeQuery(params),
      params.body,
      options
    );
  }

  /** `GET .../snapshots/{snapshotName}` — get a snapshot. */
  async snapshotsGet(params: SnapshotParams, options: RequestOptions = {}): Promise<Snapshot> {
    return this.request<Snapshot>("GET", this.snapshotPath(params), this.scopeQuery(params), undefined, options);
  }

  /** `DELETE .../snapshots/{snapshotName}` — delete a snapshot. */
  async snapshotsDelete(params: SnapshotParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.snapshotPath(params), this.scopeQuery(params), undefined, options);
  }

  /** `PATCH .../snapshots/{snapshotName}` — patch a snapshot. */
  async snapshotsUpdate(
    params: SnapshotParams & { body: SnapshotPatch },
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    return this.request<Snapshot>(
      "PATCH",
      this.snapshotPath(params),
      this.scopeQuery(params),
      params.body,
      options
    );
  }

  private accountPath(params: AccountParams): string {
    return fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
      {
        subscriptionId: this.resolveSubscription(params),
        resourceGroupName: params.resourceGroupName,
        accountName: params.accountName,
      }
    );
  }

  private poolPath(params: PoolParams): string {
    return `${this.accountPath(params)}/capacityPools/${encodeURIComponent(assertSafeSegment("poolName", params.poolName))}`;
  }

  private volumePath(params: VolumeParams): string {
    return `${this.poolPath(params)}/volumes/${encodeURIComponent(assertSafeSegment("volumeName", params.volumeName))}`;
  }

  private snapshotPath(params: SnapshotParams): string {
    const snapshot = assertSafeSegment("snapshotName", params.snapshotName);
    return `${this.volumePath(params)}/snapshots/${encodeURIComponent(snapshot)}`;
  }

  private buildHeaders(hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value));
    }
    if (this.token !== undefined && this.token.length > 0) {
      headers.set("Authorization", assertSafeHeaderValue(`Bearer ${this.token}`));
    }
    headers.set("Accept", "application/json");
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const safeMethod = assertSafeMethod(method);
    const url = this.buildUrl(path, query);
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafePayload(body);
      payload = JSON.stringify(body);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = {
          method: safeMethod,
          headers: this.buildHeaders(payload !== undefined),
          signal: controller.signal,
        };
        if (payload !== undefined) {
          init.body = payload;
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
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${safeMethod} ${path}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw this.scrubError(error);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw this.scrubError(lastError);
    }
    throw new Error(this.redact(`Request failed: ${safeMethod} ${path}`));
  }

  private scrubError(error: unknown): unknown {
    if (!(error instanceof Error) || this.token === undefined || error instanceof ApiError) {
      return error;
    }
    return new Error(this.redact(error.message));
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
