/**
 * Zero-dependency TypeScript SDK for the Microsoft NetApp Azure Resource
 * Provider API (`apisguru-apis-azure.com-netapp-2017-08-15-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`,
 * `AbortController` and `Response`. Hostile-input guards live in `./security`
 * and single-flight bearer rotation in `./oauth` so the transport stays small
 * and auditable.
 */
import { TokenSource, type TokenProvider } from "./oauth";
import {
  SecurityError,
  assertHeaderName,
  assertSafeBaseUrl,
  assertSafePayload,
  assertSafeQuery,
  encodePathSegment,
  redactSecrets,
  sanitizeHeaderValue,
} from "./security";

export { SecurityError } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPS = "/providers/Microsoft.NetApp/operations";
const ACCOUNTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts";
const ACCOUNT = `${ACCOUNTS}/{accountName}`;
const POOLS = `${ACCOUNT}/capacityPools`;
const POOL = `${POOLS}/{poolName}`;
const VOLUMES = `${POOL}/volumes`;
const VOLUME = `${VOLUMES}/{volumeName}`;
const SNAPSHOTS = `${VOLUME}/snapshots`;
const SNAPSHOT = `${SNAPSHOTS}/{snapshotName}`;
const MOUNT_TARGETS = `${VOLUME}/mountTargets`;

const ROWS: readonly (readonly [string, string, string])[] = [
  ["GET", OPS, "Operations_List"],
  ["GET", ACCOUNTS, "Accounts_List"],
  ["GET", ACCOUNT, "Accounts_Get"],
  ["PUT", ACCOUNT, "Accounts_CreateOrUpdate"],
  ["PATCH", ACCOUNT, "Accounts_Update"],
  ["DELETE", ACCOUNT, "Accounts_Delete"],
  ["GET", POOLS, "Pools_List"],
  ["GET", POOL, "Pools_Get"],
  ["PUT", POOL, "Pools_CreateOrUpdate"],
  ["PATCH", POOL, "Pools_Update"],
  ["DELETE", POOL, "Pools_Delete"],
  ["GET", VOLUMES, "Volumes_List"],
  ["GET", VOLUME, "Volumes_Get"],
  ["PUT", VOLUME, "Volumes_CreateOrUpdate"],
  ["PATCH", VOLUME, "Volumes_Update"],
  ["DELETE", VOLUME, "Volumes_Delete"],
  ["GET", MOUNT_TARGETS, "MountTargets_List"],
  ["GET", SNAPSHOTS, "Snapshots_List"],
  ["GET", SNAPSHOT, "Snapshots_Get"],
  ["PUT", SNAPSHOT, "Snapshots_Create"],
  ["PATCH", SNAPSHOT, "Snapshots_Update"],
  ["DELETE", SNAPSHOT, "Snapshots_Delete"],
];

/** 100% of the operations defined in the Microsoft.NetApp OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource tags. */
export type ResourceTags = Readonly<Record<string, string>>;

/** The service level of a pool or volume. */
export type ServiceLevel = "Standard" | "Premium" | "Ultra";

/** Active Directory configuration of a NetApp account. */
export interface ActiveDirectory {
  readonly activeDirectoryId?: string;
  readonly dNS?: string;
  readonly domain?: string;
  readonly organizationalUnit?: string;
  readonly password?: string;
  readonly sMBServerName?: string;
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
  readonly properties: AccountProperties;
  readonly tags?: ResourceTags;
  readonly type?: string;
}

/** NetApp account patch resource. */
export interface NetAppAccountPatch {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: AccountProperties;
  readonly tags?: ResourceTags;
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

/** Patchable capacity pool properties. */
export interface PoolPatchProperties {
  readonly serviceLevel?: ServiceLevel;
  readonly size?: number;
}

/** Capacity pool resource. */
export interface CapacityPool {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties: PoolProperties;
  readonly tags?: ResourceTags;
  readonly type?: string;
}

/** Capacity pool patch resource. */
export interface CapacityPoolPatch {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: PoolPatchProperties;
  readonly tags?: ResourceTags;
  readonly type?: string;
}

/** List of capacity pool resources. */
export interface CapacityPoolList {
  readonly value?: readonly CapacityPool[];
}

/** Export policy rule of a volume. */
export interface ExportPolicyRule {
  readonly allowedClients?: string;
  readonly cifs?: boolean;
  readonly nfsv3?: boolean;
  readonly nfsv4?: boolean;
  readonly ruleIndex?: number;
  readonly unixReadOnly?: boolean;
  readonly unixReadWrite?: boolean;
}

/** Export policy of a volume. */
export interface ExportPolicy {
  readonly rules?: readonly ExportPolicyRule[];
}

/** Volume properties. */
export interface VolumeProperties {
  readonly creationToken: string;
  readonly exportPolicy?: ExportPolicy;
  readonly fileSystemId?: string;
  readonly provisioningState?: string;
  readonly serviceLevel: ServiceLevel;
  readonly subnetId?: string;
  readonly usageThreshold?: number;
}

/** Patchable volume properties. */
export interface VolumePatchProperties {
  readonly exportPolicy?: ExportPolicy;
  readonly serviceLevel?: ServiceLevel;
  readonly usageThreshold?: number;
}

/** Volume resource. */
export interface Volume {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties: VolumeProperties;
  readonly tags?: ResourceTags;
  readonly type?: string;
}

/** Volume patch resource. */
export interface VolumePatch {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: VolumePatchProperties;
  readonly tags?: ResourceTags;
  readonly type?: string;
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
export interface MountTarget {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties: MountTargetProperties;
  readonly tags?: ResourceTags;
}

/** List of mount targets. */
export interface MountTargetList {
  readonly value?: readonly MountTarget[];
}

/** Snapshot properties. */
export interface SnapshotProperties {
  readonly creationDate?: string;
  readonly fileSystemId: string;
  readonly provisioningState?: string;
  readonly snapshotId?: string;
}

/** Snapshot of a volume. */
export interface Snapshot {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties: SnapshotProperties;
  readonly tags?: ResourceTags;
  readonly type?: string;
}

/** Snapshot patch. */
export interface SnapshotPatch {
  readonly tags?: ResourceTags;
}

/** List of snapshots. */
export interface SnapshotsList {
  readonly value?: readonly Snapshot[];
}

/** Metric specification of an operation. */
export interface MetricSpecification {
  readonly aggregationType?: string;
  readonly category?: string;
  readonly dimensions?: readonly { readonly displayName?: string; readonly name?: string }[];
  readonly displayDescription?: string;
  readonly displayName?: string;
  readonly fillGapWithZero?: boolean;
  readonly name?: string;
  readonly resourceIdDimensionNameOverride?: string;
  readonly unit?: string;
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
  readonly properties?: {
    readonly serviceSpecification?: {
      readonly metricSpecifications?: readonly MetricSpecification[];
    };
  };
}

/** Result of the request to list NetApp operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** Error response describing why an operation failed. */
export interface ErrorResponse {
  readonly code: string;
  readonly message: string;
}

/** Constructor options for {@link NetAppClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-08-15`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Refresh callback used to rotate an expired bearer token exactly once. */
  refreshToken?: () => Promise<string>;
  /** Lifetime of a rotated token in milliseconds (default 300000). */
  tokenTtlMs?: number;
  /** Injectable clock for deterministic token-expiry tests. */
  now?: () => number;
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

/** Identifier of a NetApp account scope. */
export interface AccountScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly accountName: string;
}

/** Identifier of a capacity pool scope. */
export interface PoolScope extends AccountScope {
  readonly poolName: string;
}

/** Identifier of a volume scope. */
export interface VolumeScope extends PoolScope {
  readonly volumeName: string;
}

/** Identifier of a snapshot scope. */
export interface SnapshotScope extends VolumeScope {
  readonly snapshotName: string;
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
const DEFAULT_API_VERSION = "2017-08-15";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: object): string {
  const values = params as Readonly<Record<string, string | undefined>>;
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = values[key];
    if (value === undefined) {
      throw new SecurityError(`Missing path parameter: ${key}`);
    }
    return encodePathSegment(key, value);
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
 * Typed client for the Microsoft NetApp management API.
 *
 * @example
 * const client = new NetAppClient({ token: process.env.AZURE_TOKEN });
 * const accounts = await client.listAccounts("sub", "rg");
 */
export class NetAppClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly tokens: TokenProvider;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    const pathname = base.pathname.endsWith("/") ? base.pathname.slice(0, -1) : base.pathname;
    this.baseUrl = base.origin + pathname;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.tokens = new TokenSource({
      token: options.token,
      refresh: options.refreshToken,
      ttlMs: options.tokenTtlMs,
      now: options.now,
    });
    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      assertHeaderName(key);
      headers[key] = sanitizeHeaderValue(value);
    }
    this.headers = headers;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafeQuery(query ?? {});
    const base = assertSafeBaseUrl(this.baseUrl);
    const url = new URL(base.origin + (path.startsWith("/") ? path : `/${path}`));
    if (url.origin !== base.origin) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.NetApp/operations` - list the available NetApp REST operations. */
  listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.call("GET", OPS, {}, options);
  }

  /** `GET .../netAppAccounts` - list every NetApp account in the resource group. */
  listAccounts(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<NetAppAccountList> {
    return this.call("GET", ACCOUNTS, { subscriptionId, resourceGroupName }, options);
  }

  /** `GET .../netAppAccounts/{accountName}` - get one NetApp account. */
  getAccount(scope: AccountScope, options: RequestOptions = {}): Promise<NetAppAccount> {
    return this.call("GET", ACCOUNT, scope, options);
  }

  /** `PUT .../netAppAccounts/{accountName}` - create or update a NetApp account. */
  createOrUpdateAccount(
    scope: AccountScope,
    body: NetAppAccount,
    options: RequestOptions = {}
  ): Promise<NetAppAccount> {
    return this.call("PUT", ACCOUNT, scope, options, body);
  }

  /** `PATCH .../netAppAccounts/{accountName}` - patch a NetApp account. */
  updateAccount(
    scope: AccountScope,
    body: NetAppAccountPatch,
    options: RequestOptions = {}
  ): Promise<NetAppAccount> {
    return this.call("PATCH", ACCOUNT, scope, options, body);
  }

  /** `DELETE .../netAppAccounts/{accountName}` - delete a NetApp account. */
  async deleteAccount(scope: AccountScope, options: RequestOptions = {}): Promise<void> {
    await this.call("DELETE", ACCOUNT, scope, options);
  }

  /** `GET .../capacityPools` - list every capacity pool of an account. */
  listPools(scope: AccountScope, options: RequestOptions = {}): Promise<CapacityPoolList> {
    return this.call("GET", POOLS, scope, options);
  }

  /** `GET .../capacityPools/{poolName}` - get one capacity pool. */
  getPool(scope: PoolScope, options: RequestOptions = {}): Promise<CapacityPool> {
    return this.call("GET", POOL, scope, options);
  }

  /** `PUT .../capacityPools/{poolName}` - create or update a capacity pool. */
  createOrUpdatePool(
    scope: PoolScope,
    body: CapacityPool,
    options: RequestOptions = {}
  ): Promise<CapacityPool> {
    return this.call("PUT", POOL, scope, options, body);
  }

  /** `PATCH .../capacityPools/{poolName}` - patch a capacity pool. */
  updatePool(
    scope: PoolScope,
    body: CapacityPoolPatch,
    options: RequestOptions = {}
  ): Promise<CapacityPool> {
    return this.call("PATCH", POOL, scope, options, body);
  }

  /** `DELETE .../capacityPools/{poolName}` - delete a capacity pool. */
  async deletePool(scope: PoolScope, options: RequestOptions = {}): Promise<void> {
    await this.call("DELETE", POOL, scope, options);
  }

  /** `GET .../volumes` - list every volume of a pool. */
  listVolumes(scope: PoolScope, options: RequestOptions = {}): Promise<VolumeList> {
    return this.call("GET", VOLUMES, scope, options);
  }

  /** `GET .../volumes/{volumeName}` - get one volume. */
  getVolume(scope: VolumeScope, options: RequestOptions = {}): Promise<Volume> {
    return this.call("GET", VOLUME, scope, options);
  }

  /** `PUT .../volumes/{volumeName}` - create or update a volume. */
  createOrUpdateVolume(
    scope: VolumeScope,
    body: Volume,
    options: RequestOptions = {}
  ): Promise<Volume> {
    return this.call("PUT", VOLUME, scope, options, body);
  }

  /** `PATCH .../volumes/{volumeName}` - patch a volume. */
  updateVolume(scope: VolumeScope, body: VolumePatch, options: RequestOptions = {}): Promise<Volume> {
    return this.call("PATCH", VOLUME, scope, options, body);
  }

  /** `DELETE .../volumes/{volumeName}` - delete a volume. */
  async deleteVolume(scope: VolumeScope, options: RequestOptions = {}): Promise<void> {
    await this.call("DELETE", VOLUME, scope, options);
  }

  /** `GET .../volumes/{volumeName}/mountTargets` - list the mount targets of a volume. */
  listMountTargets(scope: VolumeScope, options: RequestOptions = {}): Promise<MountTargetList> {
    return this.call("GET", MOUNT_TARGETS, scope, options);
  }

  /** `GET .../volumes/{volumeName}/snapshots` - list the snapshots of a volume. */
  listSnapshots(scope: VolumeScope, options: RequestOptions = {}): Promise<SnapshotsList> {
    return this.call("GET", SNAPSHOTS, scope, options);
  }

  /** `GET .../snapshots/{snapshotName}` - get one snapshot. */
  getSnapshot(scope: SnapshotScope, options: RequestOptions = {}): Promise<Snapshot> {
    return this.call("GET", SNAPSHOT, scope, options);
  }

  /** `PUT .../snapshots/{snapshotName}` - create a snapshot. */
  createSnapshot(
    scope: SnapshotScope,
    body: Snapshot,
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    return this.call("PUT", SNAPSHOT, scope, options, body);
  }

  /** `PATCH .../snapshots/{snapshotName}` - patch a snapshot. */
  updateSnapshot(
    scope: SnapshotScope,
    body: SnapshotPatch,
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    return this.call("PATCH", SNAPSHOT, scope, options, body);
  }

  /** `DELETE .../snapshots/{snapshotName}` - delete a snapshot. */
  async deleteSnapshot(scope: SnapshotScope, options: RequestOptions = {}): Promise<void> {
    await this.call("DELETE", SNAPSHOT, scope, options);
  }

  private async call<T>(
    method: string,
    template: string,
    scope: object,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    return (await this.send(method, fillPath(template, scope), {
      body,
      signal: options.signal,
    })) as T;
  }

  private async send(method: string, path: string, options: SendOptions): Promise<unknown> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    if (options.body !== undefined) {
      assertSafePayload(options.body, "request body");
    }
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const token = await this.tokens.getToken();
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const data = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return data;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, data);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw this.redactError(error, method, path, token);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw this.redactError(lastError, method, path, undefined);
  }

  private redactError(error: unknown, method: string, path: string, token: string | undefined): Error {
    const secrets = token === undefined ? [] : [token];
    const raw = error instanceof Error ? error.message : String(error);
    if (error instanceof Error && error.name === "AbortError") {
      return new Error(`Request aborted: ${method} ${path}`);
    }
    const wrapped = new Error(redactSecrets(raw, secrets));
    wrapped.name = error instanceof Error && error.name === "SecurityError" ? "SecurityError" : "NetAppRequestError";
    return wrapped;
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
