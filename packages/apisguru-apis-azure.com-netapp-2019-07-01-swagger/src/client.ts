/**
 * Zero-dependency TypeScript SDK for the Microsoft NetApp Azure Resource
 * Provider (`apisguru-apis-azure.com-netapp-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Runtime shape: one compact operation table (`OPS`) drives both the exported
 * `SDK_ENDPOINTS` manifest and the generated client methods, and a single path
 * filler expands `{parameter}` placeholders. Everything else is types, which
 * erase completely, so the shipped bundle stays tiny.
 */

import { assertSafeHeaderValue, assertSafePath, assertSafeUrl, redactSecrets } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The service level of the file system. */
export type ServiceLevel = "Standard" | "Premium" | "Ultra";

/** Allowed values for the resource type checked by the availability endpoints. */
export type CheckNameResourceType =
  | "Microsoft.NetApp/netAppAccounts"
  | "Microsoft.NetApp/netAppAccounts/capacityPools"
  | "Microsoft.NetApp/netAppAccounts/capacityPools/volumes"
  | "Microsoft.NetApp/netAppAccounts/capacityPools/volumes/snapshots";

/** Reason reported when a resource name is not available. */
export type InAvailabilityReasonType = "Invalid" | "AlreadyExists";

/** Tags attached to an Azure resource. */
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
  readonly provisioningState?: string;
}

/** NetApp account resource. */
export interface NetAppAccount {
  readonly id?: string;
  location: string;
  readonly name?: string;
  properties?: AccountProperties;
  tags?: ResourceTags;
  readonly type?: string;
}

/** NetApp account patch resource. */
export interface NetAppAccountPatch {
  readonly id?: string;
  location?: string;
  readonly name?: string;
  properties?: AccountProperties;
  tags?: ResourceTags;
  readonly type?: string;
}

/** List of NetApp account resources. */
export interface NetAppAccountList {
  value?: NetAppAccount[];
}

/** Capacity pool properties. */
export interface PoolProperties {
  readonly poolId?: string;
  readonly provisioningState?: string;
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
  readonly id?: string;
  location: string;
  readonly name?: string;
  properties: PoolProperties;
  tags?: ResourceTags;
  readonly type?: string;
}

/** Capacity pool patch resource. */
export interface CapacityPoolPatch {
  readonly id?: string;
  location?: string;
  readonly name?: string;
  properties?: PoolPatchProperties;
  tags?: ResourceTags;
  readonly type?: string;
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

/** Set of export policy rules. */
export interface ExportPolicy {
  rules?: ExportPolicyRule[];
}

/** Volume properties. */
export interface VolumeProperties {
  readonly baremetalTenantId?: string;
  creationToken: string;
  exportPolicy?: ExportPolicy;
  readonly fileSystemId?: string;
  mountTargets?: MountTargetList[];
  protocolTypes?: string[];
  readonly provisioningState?: string;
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
  readonly id?: string;
  location: string;
  readonly name?: string;
  properties: VolumeProperties;
  tags?: ResourceTags;
  readonly type?: string;
}

/** Volume patch resource. */
export interface VolumePatch {
  readonly id?: string;
  location?: string;
  readonly name?: string;
  properties?: VolumePatchProperties;
  tags?: ResourceTags;
  readonly type?: string;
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
  readonly ipAddress?: string;
  readonly mountTargetId?: string;
  netmask?: string;
  readonly provisioningState?: string;
  smbServerFqdn?: string;
  startIp?: string;
  subnet?: string;
}

/** Mount target resource. */
export interface MountTarget {
  readonly id?: string;
  location: string;
  readonly name?: string;
  properties: MountTargetProperties;
  tags?: ResourceTags;
}

/** List of mount targets. */
export interface MountTargetList {
  value?: MountTarget[];
}

/** Snapshot properties. */
export interface SnapshotProperties {
  readonly created?: string;
  fileSystemId?: string;
  readonly provisioningState?: string;
  readonly snapshotId?: string;
}

/** Snapshot of a volume. */
export interface Snapshot {
  readonly id?: string;
  location: string;
  readonly name?: string;
  properties?: SnapshotProperties;
  tags?: ResourceTags;
  readonly type?: string;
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
  type: CheckNameResourceType;
}

/** Information regarding availability of a resource name. */
export interface ResourceNameAvailability {
  isAvailable?: boolean;
  message?: string;
  reason?: InAvailabilityReasonType;
}

/** Dimension of blobs, possibly be blob type or access tier. */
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

/** One property of an operation, including metric specifications. */
export interface ServiceSpecification {
  metricSpecifications?: MetricSpecification[];
}

/** Properties of an operation. */
export interface OperationProperties {
  serviceSpecification?: ServiceSpecification;
}

/** Display metadata associated with an operation. */
export interface OperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

/** Microsoft.NetApp REST API operation definition. */
export interface Operation {
  display?: OperationDisplay;
  name?: string;
  origin?: string;
  properties?: OperationProperties;
}

/** Result of the request to list NetApp operations. */
export interface OperationListResult {
  value?: Operation[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Common query options accepted by every operation. */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Path parameters shared by the subscription-scoped operations. */
export interface SubscriptionParams extends ApiVersionParams {
  subscriptionId: string;
}

/** Path parameters of the location-scoped operations. */
export interface LocationParams extends SubscriptionParams {
  location: string;
}

/** Path parameters of the NetApp account collection operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Path parameters of the NetApp account operations. */
export interface AccountParams extends ResourceGroupParams {
  accountName: string;
}

/** Path parameters of the capacity pool operations. */
export interface PoolParams extends AccountParams {
  poolName: string;
}

/** Path parameters of the volume operations. */
export interface VolumeParams extends PoolParams {
  volumeName: string;
}

/** Path parameters of the snapshot operations. */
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
const DEFAULT_API_VERSION = "2019-07-01";
const NETAPP = "Microsoft.NetApp";
const SUB = "/subscriptions/{subscriptionId}";
const LOCATION = `${SUB}/providers/${NETAPP}/locations/{location}`;
const ACCOUNTS = `${SUB}/resourceGroups/{resourceGroupName}/providers/${NETAPP}/netAppAccounts`;
const ACCOUNT = `${ACCOUNTS}/{accountName}`;
const POOL = `${ACCOUNT}/capacityPools/{poolName}`;
const VOLUME = `${POOL}/volumes/{volumeName}`;
const SNAPSHOT = `${VOLUME}/snapshots/{snapshotName}`;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Expand `{name}` placeholders, percent-encoding every supplied value. */
function fill(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (!value) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function headerValue(value: string): string {
  assertSafeHeaderValue("Authorization", value);
  return value;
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

/** Normalise the API root and refuse embedded credentials. */
function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.endsWith("/") ? raw.slice(0, -1) : raw;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("URL credentials are not allowed");
  }
  return trimmed;
}

/** One route: `[method, path template, client method, operationId]`. */
type Op = readonly [method: string, path: string, action: string, operationId: string];

const OPS: readonly Op[] = [
  ["GET", `/providers/${NETAPP}/operations`, "operationsList", "Operations_List"],
  ["POST", `${LOCATION}/checkFilePathAvailability`, "checkFilePathAvailability", "CheckFilePathAvailability"],
  ["POST", `${LOCATION}/checkNameAvailability`, "checkNameAvailability", "CheckNameAvailability"],
  ["GET", ACCOUNTS, "accountsList", "Accounts_List"],
  ["GET", ACCOUNT, "accountsGet", "Accounts_Get"],
  ["PUT", ACCOUNT, "accountsCreateOrUpdate", "Accounts_CreateOrUpdate"],
  ["PATCH", ACCOUNT, "accountsUpdate", "Accounts_Update"],
  ["DELETE", ACCOUNT, "accountsDelete", "Accounts_Delete"],
  ["GET", `${ACCOUNT}/capacityPools`, "poolsList", "Pools_List"],
  ["GET", POOL, "poolsGet", "Pools_Get"],
  ["PUT", POOL, "poolsCreateOrUpdate", "Pools_CreateOrUpdate"],
  ["PATCH", POOL, "poolsUpdate", "Pools_Update"],
  ["DELETE", POOL, "poolsDelete", "Pools_Delete"],
  ["GET", `${POOL}/volumes`, "volumesList", "Volumes_List"],
  ["GET", VOLUME, "volumesGet", "Volumes_Get"],
  ["PUT", VOLUME, "volumesCreateOrUpdate", "Volumes_CreateOrUpdate"],
  ["PATCH", VOLUME, "volumesUpdate", "Volumes_Update"],
  ["DELETE", VOLUME, "volumesDelete", "Volumes_Delete"],
  ["GET", `${VOLUME}/mountTargets`, "mountTargetsList", "MountTargets_List"],
  ["GET", `${VOLUME}/snapshots`, "snapshotsList", "Snapshots_List"],
  ["GET", SNAPSHOT, "snapshotsGet", "Snapshots_Get"],
  ["PUT", SNAPSHOT, "snapshotsCreate", "Snapshots_Create"],
  ["PATCH", SNAPSHOT, "snapshotsUpdate", "Snapshots_Update"],
  ["DELETE", SNAPSHOT, "snapshotsDelete", "Snapshots_Delete"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, path, , operationId]) => ({
  method,
  path,
  operationId,
}));

/**
 * Typed client for the Microsoft NetApp Azure Resource Provider.
 *
 * The 24 operation methods are attached from {@link OPS} at construction time,
 * so they are declared as type-only fields instead of hand-written bodies.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const accounts = await client.accountsList({ subscriptionId, resourceGroupName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  /** `GET /providers/Microsoft.NetApp/operations` — list the available NetApp RP operations. */
  declare operationsList: (params?: ApiVersionParams, options?: RequestOptions) => Promise<OperationListResult>;
  /** `POST .../locations/{location}/checkFilePathAvailability` — check whether a file path is free. */
  declare checkFilePathAvailability: (
    params: LocationParams,
    body: ResourceNameAvailabilityRequest,
    options?: RequestOptions
  ) => Promise<ResourceNameAvailability>;
  /** `POST .../locations/{location}/checkNameAvailability` — check whether a resource name is free. */
  declare checkNameAvailability: (
    params: LocationParams,
    body: ResourceNameAvailabilityRequest,
    options?: RequestOptions
  ) => Promise<ResourceNameAvailability>;
  /** `GET .../netAppAccounts` — list the NetApp accounts of a resource group. */
  declare accountsList: (params: ResourceGroupParams, options?: RequestOptions) => Promise<NetAppAccountList>;
  /** `GET .../netAppAccounts/{accountName}` — get one NetApp account. */
  declare accountsGet: (params: AccountParams, options?: RequestOptions) => Promise<NetAppAccount>;
  /** `PUT .../netAppAccounts/{accountName}` — create or update a NetApp account. */
  declare accountsCreateOrUpdate: (
    params: AccountParams,
    body: NetAppAccount,
    options?: RequestOptions
  ) => Promise<NetAppAccount>;
  /** `PATCH .../netAppAccounts/{accountName}` — patch a NetApp account. */
  declare accountsUpdate: (
    params: AccountParams,
    body: NetAppAccountPatch,
    options?: RequestOptions
  ) => Promise<NetAppAccount>;
  /** `DELETE .../netAppAccounts/{accountName}` — delete a NetApp account. */
  declare accountsDelete: (params: AccountParams, options?: RequestOptions) => Promise<void>;
  /** `GET .../capacityPools` — list the capacity pools of an account. */
  declare poolsList: (params: AccountParams, options?: RequestOptions) => Promise<CapacityPoolList>;
  /** `GET .../capacityPools/{poolName}` — get one capacity pool. */
  declare poolsGet: (params: PoolParams, options?: RequestOptions) => Promise<CapacityPool>;
  /** `PUT .../capacityPools/{poolName}` — create or update a capacity pool. */
  declare poolsCreateOrUpdate: (
    params: PoolParams,
    body: CapacityPool,
    options?: RequestOptions
  ) => Promise<CapacityPool>;
  /** `PATCH .../capacityPools/{poolName}` — patch a capacity pool. */
  declare poolsUpdate: (
    params: PoolParams,
    body: CapacityPoolPatch,
    options?: RequestOptions
  ) => Promise<CapacityPool>;
  /** `DELETE .../capacityPools/{poolName}` — delete a capacity pool. */
  declare poolsDelete: (params: PoolParams, options?: RequestOptions) => Promise<void>;
  /** `GET .../volumes` — list the volumes of a capacity pool. */
  declare volumesList: (params: PoolParams, options?: RequestOptions) => Promise<VolumeList>;
  /** `GET .../volumes/{volumeName}` — get one volume. */
  declare volumesGet: (params: VolumeParams, options?: RequestOptions) => Promise<Volume>;
  /** `PUT .../volumes/{volumeName}` — create or update a volume. */
  declare volumesCreateOrUpdate: (
    params: VolumeParams,
    body: Volume,
    options?: RequestOptions
  ) => Promise<Volume>;
  /** `PATCH .../volumes/{volumeName}` — patch a volume. */
  declare volumesUpdate: (
    params: VolumeParams,
    body: VolumePatch,
    options?: RequestOptions
  ) => Promise<Volume>;
  /** `DELETE .../volumes/{volumeName}` — delete a volume. */
  declare volumesDelete: (params: VolumeParams, options?: RequestOptions) => Promise<void>;
  /** `GET .../volumes/{volumeName}/mountTargets` — list the mount targets of a volume. */
  declare mountTargetsList: (params: VolumeParams, options?: RequestOptions) => Promise<MountTargetList>;
  /** `GET .../volumes/{volumeName}/snapshots` — list the snapshots of a volume. */
  declare snapshotsList: (params: VolumeParams, options?: RequestOptions) => Promise<SnapshotsList>;
  /** `GET .../snapshots/{snapshotName}` — get one snapshot. */
  declare snapshotsGet: (params: SnapshotParams, options?: RequestOptions) => Promise<Snapshot>;
  /** `PUT .../snapshots/{snapshotName}` — create a snapshot. */
  declare snapshotsCreate: (
    params: SnapshotParams,
    body: Snapshot,
    options?: RequestOptions
  ) => Promise<Snapshot>;
  /** `PATCH .../snapshots/{snapshotName}` — patch a snapshot. */
  declare snapshotsUpdate: (
    params: SnapshotParams,
    body: SnapshotPatch,
    options?: RequestOptions
  ) => Promise<Snapshot>;
  /** `DELETE .../snapshots/{snapshotName}` — delete a snapshot. */
  declare snapshotsDelete: (params: SnapshotParams, options?: RequestOptions) => Promise<void>;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      assertSafeHeaderValue(name, value);
    }
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.install();
  }

  /**
   * Attach one implementation per route behind the declared methods.
   *
   * Body-carrying routes take `(params, body, options)`; the rest take
   * `(params, options)`, so the second argument is read as options there.
   */
  private install(): void {
    const methods = this as unknown as Record<string, unknown>;
    for (const [method, template, action] of OPS) {
      const carriesBody = method === "PUT" || method === "PATCH" || method === "POST";
      methods[action] = (params?: object, second?: unknown, third?: RequestOptions): Promise<unknown> =>
        this.request(
          method,
          fill(template, (params ?? {}) as Record<string, string | undefined>),
          this.query(params as ApiVersionParams | undefined),
          carriesBody ? second : undefined,
          (carriesBody ? third : (second as RequestOptions | undefined)) ?? {}
        );
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafePath(path);
    const base = this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    assertSafeUrl(url, new URL(base).origin);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private query(params?: ApiVersionParams): Record<string, QueryValue> {
    return { "api-version": params?.apiVersion ?? this.apiVersion };
  }

  /** Redact the configured bearer token from any diagnostic text. */
  private redact(text: string): string {
    return this.accessToken === undefined ? text : redactSecrets(text, [this.accessToken]);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${headerValue(this.accessToken)}`);
        }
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
        const message = error instanceof Error ? error.message : "Request failed";
        throw new Error(this.redact(message));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.redact(lastError.message));
    }
    throw new Error(this.redact(`Request failed: ${method} ${path}`));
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
