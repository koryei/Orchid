/**
 * Zero-dependency TypeScript SDK for the Microsoft NetApp Azure Resource
 * Provider API.
 *
 * Every operation lives in one compact table row (`[method, path,
 * operationId]`). Method names are derived from the operation id at
 * construction time, so the bundle carries one dispatcher instead of 24
 * hand-written methods. Uses only Web Standards: `fetch`, `URL`, `Headers`
 * and `AbortController`.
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

type Row = readonly [method: string, path: string, operationId: string];

const ROWS: readonly Row[] = [
  ["GET", "/providers/Microsoft.NetApp/operations", "Operations_List"],
  [
    "POST",
    "/subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkFilePathAvailability",
    "CheckFilePathAvailability",
  ],
  [
    "POST",
    "/subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkNameAvailability",
    "CheckNameAvailability",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts",
    "Accounts_List",
  ],
  [
    "PUT",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
    "Accounts_CreateOrUpdate",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
    "Accounts_Get",
  ],
  [
    "DELETE",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
    "Accounts_Delete",
  ],
  [
    "PATCH",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
    "Accounts_Update",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools",
    "Pools_List",
  ],
  [
    "PUT",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
    "Pools_CreateOrUpdate",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
    "Pools_Get",
  ],
  [
    "DELETE",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
    "Pools_Delete",
  ],
  [
    "PATCH",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
    "Pools_Update",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes",
    "Volumes_List",
  ],
  [
    "PUT",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
    "Volumes_CreateOrUpdate",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
    "Volumes_Get",
  ],
  [
    "DELETE",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
    "Volumes_Delete",
  ],
  [
    "PATCH",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
    "Volumes_Update",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/mountTargets",
    "MountTargets_List",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots",
    "Snapshots_List",
  ],
  [
    "PUT",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
    "Snapshots_Create",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
    "Snapshots_Get",
  ],
  [
    "DELETE",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
    "Snapshots_Delete",
  ],
  [
    "PATCH",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
    "Snapshots_Update",
  ],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];
const ALLOWED_PROTOCOLS: readonly string[] = ["https:", "http:"];
const PATH_PARAM = /\{([^}]+)\}/g;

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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(PATH_PARAM, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(assertSafeSegment(key, value));
  });
}

function methodName(operationId: string): string {
  const [group = "", action = ""] = operationId.split("_");
  const head = `${group.charAt(0).toLowerCase()}${group.slice(1)}`;
  return action.length === 0 ? head : `${head}${action.charAt(0).toUpperCase()}${action.slice(1)}`;
}

type Invoker = (params?: Record<string, unknown>, options?: RequestOptions) => Promise<unknown>;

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
  private readonly headers: Record<string, string>;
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
    const target = this as unknown as Record<string, Invoker>;
    for (const [method, template, operationId] of ROWS) {
      target[methodName(operationId)] = (params = {}, options = {}) => {
        const input: Record<string, unknown> = { ...params };
        if (template.includes("{subscriptionId}")) {
          const subscriptionId = (params.subscriptionId as string | undefined) ?? this.subscriptionId;
          if (subscriptionId === undefined || subscriptionId.length === 0) {
            throw new Error("Missing required subscriptionId");
          }
          input.subscriptionId = subscriptionId;
        }
        return this.run(method, template, input, options);
      };
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (!ALLOWED_PROTOCOLS.includes(base.protocol)) {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (!path.startsWith("/") || path.startsWith("//")) {
      throw new Error("Endpoint path must be absolute and single-rooted");
    }
    if (/[\u0000-\u001f\u007f]/.test(path)) {
      throw new Error("Control characters are not allowed in endpoint path");
    }
    const url = new URL(`${this.baseUrl.replace(/\/$/, "")}${path}`);
    if (!ALLOWED_PROTOCOLS.includes(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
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

  /** Redact the bearer token from text that may end up in an error. */
  redact(text: string): string {
    return redactSecret(this.token, text);
  }

  private async run(
    method: string,
    template: string,
    params: Record<string, unknown>,
    options: RequestOptions
  ): Promise<unknown> {
    const values: Record<string, string> = {};
    for (const [key, value] of Object.entries(params)) {
      if (typeof value === "string") {
        values[key] = value;
      }
    }
    const path = fillPath(template, values);
    const apiVersion = typeof params.apiVersion === "string" ? params.apiVersion : this.apiVersion;
    return this.request(method, path, { "api-version": apiVersion }, params.body, options);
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

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<unknown> {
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
          method,
          headers: this.buildHeaders(payload !== undefined),
          signal: controller.signal,
        };
        if (payload !== undefined) {
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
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
    throw new Error(this.redact(`Request failed: ${method} ${path}`));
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

/** Typed surface installed by the endpoint table at construction time. */
export interface OrchidClient {
  /** `GET /providers/Microsoft.NetApp/operations` — list provider operations. */
  operationsList(scope?: ScopeParams, options?: RequestOptions): Promise<Json>;
  /** `POST .../locations/{location}/checkFilePathAvailability` — check a file path. */
  checkFilePathAvailability(
    params: ScopeParams & { location: string; body: Json },
    options?: RequestOptions
  ): Promise<Json>;
  /** `POST .../locations/{location}/checkNameAvailability` — check a resource name. */
  checkNameAvailability(
    params: ScopeParams & { location: string; body: ResourceNameAvailabilityRequest },
    options?: RequestOptions
  ): Promise<ResourceNameAvailability>;
  /** `GET .../netAppAccounts` — list NetApp accounts in a resource group. */
  accountsList(params: Omit<AccountParams, "accountName">, options?: RequestOptions): Promise<Json>;
  /** `PUT .../netAppAccounts/{accountName}` — create or update an account. */
  accountsCreateOrUpdate(
    params: AccountParams & { body: NetAppAccount },
    options?: RequestOptions
  ): Promise<NetAppAccount>;
  /** `GET .../netAppAccounts/{accountName}` — get an account. */
  accountsGet(params: AccountParams, options?: RequestOptions): Promise<NetAppAccount>;
  /** `DELETE .../netAppAccounts/{accountName}` — delete an account. */
  accountsDelete(params: AccountParams, options?: RequestOptions): Promise<void>;
  /** `PATCH .../netAppAccounts/{accountName}` — patch an account. */
  accountsUpdate(
    params: AccountParams & { body: NetAppAccountPatch },
    options?: RequestOptions
  ): Promise<NetAppAccount>;
  /** `GET .../netAppAccounts/{accountName}/capacityPools` — list capacity pools. */
  poolsList(params: AccountParams, options?: RequestOptions): Promise<Json>;
  /** `PUT .../capacityPools/{poolName}` — create or update a capacity pool. */
  poolsCreateOrUpdate(
    params: PoolParams & { body: CapacityPool },
    options?: RequestOptions
  ): Promise<CapacityPool>;
  /** `GET .../capacityPools/{poolName}` — get a capacity pool. */
  poolsGet(params: PoolParams, options?: RequestOptions): Promise<CapacityPool>;
  /** `DELETE .../capacityPools/{poolName}` — delete a capacity pool. */
  poolsDelete(params: PoolParams, options?: RequestOptions): Promise<void>;
  /** `PATCH .../capacityPools/{poolName}` — patch a capacity pool. */
  poolsUpdate(params: PoolParams & { body: CapacityPoolPatch }, options?: RequestOptions): Promise<CapacityPool>;
  /** `GET .../capacityPools/{poolName}/volumes` — list volumes in a pool. */
  volumesList(params: PoolParams, options?: RequestOptions): Promise<Json>;
  /** `PUT .../volumes/{volumeName}` — create or update a volume. */
  volumesCreateOrUpdate(params: VolumeParams & { body: Volume }, options?: RequestOptions): Promise<Volume>;
  /** `GET .../volumes/{volumeName}` — get a volume. */
  volumesGet(params: VolumeParams, options?: RequestOptions): Promise<Volume>;
  /** `DELETE .../volumes/{volumeName}` — delete a volume. */
  volumesDelete(params: VolumeParams, options?: RequestOptions): Promise<void>;
  /** `PATCH .../volumes/{volumeName}` — patch a volume. */
  volumesUpdate(params: VolumeParams & { body: VolumePatch }, options?: RequestOptions): Promise<Volume>;
  /** `GET .../volumes/{volumeName}/mountTargets` — list mount targets of a volume. */
  mountTargetsList(params: VolumeParams, options?: RequestOptions): Promise<Json>;
  /** `GET .../volumes/{volumeName}/snapshots` — list snapshots of a volume. */
  snapshotsList(params: VolumeParams, options?: RequestOptions): Promise<Json>;
  /** `PUT .../snapshots/{snapshotName}` — create a snapshot. */
  snapshotsCreate(params: SnapshotParams & { body: Snapshot }, options?: RequestOptions): Promise<Snapshot>;
  /** `GET .../snapshots/{snapshotName}` — get a snapshot. */
  snapshotsGet(params: SnapshotParams, options?: RequestOptions): Promise<Snapshot>;
  /** `DELETE .../snapshots/{snapshotName}` — delete a snapshot. */
  snapshotsDelete(params: SnapshotParams, options?: RequestOptions): Promise<void>;
  /** `PATCH .../snapshots/{snapshotName}` — patch a snapshot. */
  snapshotsUpdate(params: SnapshotParams & { body: SnapshotPatch }, options?: RequestOptions): Promise<Snapshot>;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
