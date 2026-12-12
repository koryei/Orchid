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
 *
 * The surface is table-driven: one row per operation feeds both the endpoint
 * manifest and the prototype methods, so the route table is the single source
 * of truth and the bundle stays small.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PROVIDER = "/providers/Microsoft.NetApp";
const SUB = "/subscriptions/{subscriptionId}";
const SUB_PROVIDER = `${SUB}${PROVIDER}`;
const ACCOUNTS = `${SUB}/resourceGroups/{resourceGroupName}${PROVIDER}/netAppAccounts`;
const ACCOUNT = `${ACCOUNTS}/{accountName}`;
const POOLS = `${ACCOUNT}/capacityPools`;
const POOL = `${POOLS}/{poolName}`;
const VOLUMES = `${POOL}/volumes`;
const VOLUME = `${VOLUMES}/{volumeName}`;
const SNAPSHOTS = `${VOLUME}/snapshots`;
const SNAPSHOT = `${SNAPSHOTS}/{snapshotName}`;

/** `0`: path parameters, `1`: path parameters and a JSON body, `2`: options only. */
type ArgShape = 0 | 1 | 2;

/** `[methodName, httpMethod, pathTemplate, operationId, argumentShape]`. */
type Op = readonly [string, string, string, string, ArgShape];

/** Every operation of the OpenAPI document, in one table. */
const OPS: readonly Op[] = [
  ["listOperations", "GET", `${PROVIDER}/operations`, "Operations_List", 2],
  ["checkFilePathAvailability", "POST", `${SUB_PROVIDER}/locations/{location}/checkFilePathAvailability`, "NetAppResource_CheckFilePathAvailability", 1],
  ["checkNameAvailability", "POST", `${SUB_PROVIDER}/locations/{location}/checkNameAvailability`, "NetAppResource_CheckNameAvailability", 1],
  ["listAccounts", "GET", ACCOUNTS, "Accounts_List", 0],
  ["deleteAccount", "DELETE", ACCOUNT, "Accounts_Delete", 0],
  ["getAccount", "GET", ACCOUNT, "Accounts_Get", 0],
  ["updateAccount", "PATCH", ACCOUNT, "Accounts_Update", 1],
  ["createOrUpdateAccount", "PUT", ACCOUNT, "Accounts_CreateOrUpdate", 1],
  ["listPools", "GET", POOLS, "Pools_List", 0],
  ["deletePool", "DELETE", POOL, "Pools_Delete", 0],
  ["getPool", "GET", POOL, "Pools_Get", 0],
  ["updatePool", "PATCH", POOL, "Pools_Update", 1],
  ["createOrUpdatePool", "PUT", POOL, "Pools_CreateOrUpdate", 1],
  ["listVolumes", "GET", VOLUMES, "Volumes_List", 0],
  ["deleteVolume", "DELETE", VOLUME, "Volumes_Delete", 0],
  ["getVolume", "GET", VOLUME, "Volumes_Get", 0],
  ["updateVolume", "PATCH", VOLUME, "Volumes_Update", 1],
  ["createOrUpdateVolume", "PUT", VOLUME, "Volumes_CreateOrUpdate", 1],
  ["authorizeReplication", "POST", `${VOLUME}/authorizeReplication`, "Volumes_AuthorizeReplication", 1],
  ["breakReplication", "POST", `${VOLUME}/breakReplication`, "Volumes_BreakReplication", 0],
  ["deleteReplication", "POST", `${VOLUME}/deleteReplication`, "Volumes_DeleteReplication", 0],
  ["listMountTargets", "GET", `${VOLUME}/mountTargets`, "MountTargets_List", 0],
  ["getReplicationStatus", "GET", `${VOLUME}/replicationStatus`, "Volumes_ReplicationStatus", 0],
  ["resyncReplication", "POST", `${VOLUME}/resyncReplication`, "Volumes_ResyncReplication", 0],
  ["listSnapshots", "GET", SNAPSHOTS, "Snapshots_List", 0],
  ["deleteSnapshot", "DELETE", SNAPSHOT, "Snapshots_Delete", 0],
  ["getSnapshot", "GET", SNAPSHOT, "Snapshots_Get", 0],
  ["updateSnapshot", "PATCH", SNAPSHOT, "Snapshots_Update", 1],
  ["createSnapshot", "PUT", SNAPSHOT, "Snapshots_Create", 1],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([, method, path, operationId]) => ({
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
 * Every operation method is generated from one route table, so the manifest
 * and the callable surface can never drift apart.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId });
 * const accounts = await client.listAccounts({ resourceGroupName: "myRG" });
 */
export interface OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(pathTemplate: string, pathParams?: PathParams, query?: Record<string, QueryValue>): URL;
  listOperations(options?: RequestOptions): Promise<OperationListResult>;
  checkFilePathAvailability(
    params: LocationParams,
    body: ResourceNameAvailabilityRequest,
    options?: RequestOptions
  ): Promise<ResourceNameAvailability>;
  checkNameAvailability(
    params: LocationParams,
    body: ResourceNameAvailabilityRequest,
    options?: RequestOptions
  ): Promise<ResourceNameAvailability>;
  listAccounts(params: SubscriptionParams & { resourceGroupName: string }, options?: RequestOptions): Promise<NetAppAccountList>;
  getAccount(params: AccountParams, options?: RequestOptions): Promise<NetAppAccount>;
  createOrUpdateAccount(params: AccountParams, body: NetAppAccount, options?: RequestOptions): Promise<NetAppAccount>;
  updateAccount(params: AccountParams, body: NetAppAccountPatch, options?: RequestOptions): Promise<NetAppAccount>;
  deleteAccount(params: AccountParams, options?: RequestOptions): Promise<void>;
  listPools(params: AccountParams, options?: RequestOptions): Promise<CapacityPoolList>;
  getPool(params: PoolParams, options?: RequestOptions): Promise<CapacityPool>;
  createOrUpdatePool(params: PoolParams, body: CapacityPool, options?: RequestOptions): Promise<CapacityPool>;
  updatePool(params: PoolParams, body: CapacityPoolPatch, options?: RequestOptions): Promise<CapacityPool>;
  deletePool(params: PoolParams, options?: RequestOptions): Promise<void>;
  listVolumes(params: PoolParams, options?: RequestOptions): Promise<VolumeList>;
  getVolume(params: VolumeParams, options?: RequestOptions): Promise<Volume>;
  createOrUpdateVolume(params: VolumeParams, body: Volume, options?: RequestOptions): Promise<Volume>;
  updateVolume(params: VolumeParams, body: VolumePatch, options?: RequestOptions): Promise<Volume>;
  deleteVolume(params: VolumeParams, options?: RequestOptions): Promise<void>;
  authorizeReplication(params: VolumeParams, body: AuthorizeRequest, options?: RequestOptions): Promise<void>;
  breakReplication(params: VolumeParams, options?: RequestOptions): Promise<void>;
  deleteReplication(params: VolumeParams, options?: RequestOptions): Promise<void>;
  resyncReplication(params: VolumeParams, options?: RequestOptions): Promise<void>;
  listMountTargets(params: VolumeParams, options?: RequestOptions): Promise<MountTargetList>;
  getReplicationStatus(params: VolumeParams, options?: RequestOptions): Promise<ReplicationStatus>;
  listSnapshots(params: VolumeParams, options?: RequestOptions): Promise<SnapshotsList>;
  getSnapshot(params: SnapshotParams, options?: RequestOptions): Promise<Snapshot>;
  createSnapshot(params: SnapshotParams, body: Snapshot, options?: RequestOptions): Promise<Snapshot>;
  updateSnapshot(params: SnapshotParams, body: SnapshotPatch, options?: RequestOptions): Promise<Snapshot>;
  deleteSnapshot(params: SnapshotParams, options?: RequestOptions): Promise<void>;
}

/** Property key mangled by the bundler: `[options, body, pathParams]` of one call. */
type CallArgs = readonly [RequestOptions | undefined, unknown, object | undefined];

class Impl {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly v: string;
  private readonly t: ClientOptions["accessToken"];
  private readonly h: Readonly<Record<string, string>>;
  private readonly o: number;
  private readonly r: number;
  private readonly d: number;
  private readonly f: FetchLike;
  private readonly s: string[] = [];
  private p: Promise<string | undefined> | null = null;
  private g = 0;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.subscriptionId = options.subscriptionId ?? "";
    this.v = options.apiVersion ?? "2019-10-01";
    this.t = options.accessToken;
    this.h = options.headers ?? {};
    this.o = options.timeoutMs ?? 15_000;
    this.r = options.maxRetries ?? 2;
    this.d = options.baseDelayMs ?? 50;
    this.f = options.fetch ?? globalThis.fetch;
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

  /** Scrub every known secret from text before it can reach a message or log. */
  private x(text: string): string {
    let output = text;
    for (const secret of this.s) {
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
  private e(error: unknown, timedOut: boolean): Error {
    if (timedOut) {
      return new Error(`Request timed out after ${this.o}ms`);
    }
    if (error instanceof Error) {
      const safe = this.x(error.message);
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
  private k(): Promise<string | undefined> {
    const source = this.t;
    if (typeof source !== "function") {
      if (source) {
        this.s.push(source);
      }
      return Promise.resolve(source);
    }
    if (this.p !== null) {
      return this.p;
    }
    const generation = ++this.g;
    const pending = Promise.resolve()
      .then(() => source())
      .then((token: string) => {
        if (token) {
          this.s.push(token);
        }
        return token;
      })
      .finally(() => {
        if (this.g === generation) {
          this.p = null;
        }
      });
    this.p = pending;
    return pending;
  }

  async request<T>(method: string, pathTemplate: string, pathParams: object, options: RequestOptions, body?: unknown): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams as PathParams, {
      "api-version": options.apiVersion ?? this.v,
    });
    let payload: string | undefined;
    if (body !== undefined) {
      payload = JSON.stringify(hardenPayload(body));
      if (payload.length > MAX_BODY_BYTES) {
        throw new Error("Payload too large");
      }
    }
    const token = await this.k();
    const signal = options.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.r; attempt += 1) {
      if (signal?.aborted) {
        throw new Error(`Request aborted before attempt ${attempt + 1}: ${method} ${pathTemplate}`);
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.o);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.h)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.f(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (retryable(response.status) && attempt < this.r) {
          await sleep(Math.min(parseRetryAfter(response.headers.get("Retry-After")) ?? this.d * 2 ** attempt, MAX_DELAY_MS));
          continue;
        }
        throw new ApiError(this.x(`HTTP ${response.status} for ${method} ${pathTemplate}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = this.e(error, timedOut);
        if (signal?.aborted) {
          throw lastError;
        }
        if (attempt < this.r) {
          await sleep(this.d * (attempt + 1));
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

  /** Dispatch one table row: `c` is `[options, body, pathParams]`. */
  a(method: string, path: string, c: CallArgs): Promise<unknown> {
    return this.request(method, path, c[2] ?? {}, c[0] ?? {}, c[1]);
  }
}

const PROTOTYPE = Impl.prototype as unknown as Record<string, unknown>;

for (const [name, method, path, , shape] of OPS) {
  PROTOTYPE[name] = function (this: Impl, ...args: unknown[]): Promise<unknown> {
    const c: CallArgs =
      shape === 2
        ? [args[0] as RequestOptions | undefined, undefined, undefined]
        : shape === 1
          ? [args[2] as RequestOptions | undefined, args[1], args[0] as object]
          : [args[1] as RequestOptions | undefined, undefined, args[0] as object];
    return this.a(method, path, c);
  };
}

/** Constructor type of {@link OrchidClient}. */
export const OrchidClient: new (options?: ClientOptions) => OrchidClient = Impl as unknown as new (
  options?: ClientOptions
) => OrchidClient;

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
