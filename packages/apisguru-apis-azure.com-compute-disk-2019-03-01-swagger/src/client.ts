/**
 * Zero-dependency TypeScript SDK for the Azure Compute Disk Resource Provider
 * client (`apisguru-apis-azure.com-compute-disk-2019-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Disks collection under a subscription. */
export const SUBSCRIPTION_DISKS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks";

/** Snapshots collection under a subscription. */
export const SUBSCRIPTION_SNAPSHOTS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/snapshots";

/** Disks collection under a resource group. */
export const RESOURCE_GROUP_DISKS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks";

/** Single managed disk resource. */
export const DISK_PATH = `${RESOURCE_GROUP_DISKS_PATH}/{diskName}`;

/** Grants access to a managed disk. */
export const DISK_GRANT_ACCESS_PATH = `${DISK_PATH}/beginGetAccess`;

/** Revokes access to a managed disk. */
export const DISK_REVOKE_ACCESS_PATH = `${DISK_PATH}/endGetAccess`;

/** Snapshots collection under a resource group. */
export const RESOURCE_GROUP_SNAPSHOTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots";

/** Single snapshot resource. */
export const SNAPSHOT_PATH = `${RESOURCE_GROUP_SNAPSHOTS_PATH}/{snapshotName}`;

/** Grants access to a snapshot. */
export const SNAPSHOT_GRANT_ACCESS_PATH = `${SNAPSHOT_PATH}/beginGetAccess`;

/** Revokes access to a snapshot. */
export const SNAPSHOT_REVOKE_ACCESS_PATH = `${SNAPSHOT_PATH}/endGetAccess`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_DISKS_PATH, operationId: "Disks_List" },
  { method: "GET", path: SUBSCRIPTION_SNAPSHOTS_PATH, operationId: "Snapshots_List" },
  { method: "GET", path: RESOURCE_GROUP_DISKS_PATH, operationId: "Disks_ListByResourceGroup" },
  { method: "DELETE", path: DISK_PATH, operationId: "Disks_Delete" },
  { method: "GET", path: DISK_PATH, operationId: "Disks_Get" },
  { method: "PATCH", path: DISK_PATH, operationId: "Disks_Update" },
  { method: "PUT", path: DISK_PATH, operationId: "Disks_CreateOrUpdate" },
  { method: "POST", path: DISK_GRANT_ACCESS_PATH, operationId: "Disks_GrantAccess" },
  { method: "POST", path: DISK_REVOKE_ACCESS_PATH, operationId: "Disks_RevokeAccess" },
  { method: "GET", path: RESOURCE_GROUP_SNAPSHOTS_PATH, operationId: "Snapshots_ListByResourceGroup" },
  { method: "DELETE", path: SNAPSHOT_PATH, operationId: "Snapshots_Delete" },
  { method: "GET", path: SNAPSHOT_PATH, operationId: "Snapshots_Get" },
  { method: "PATCH", path: SNAPSHOT_PATH, operationId: "Snapshots_Update" },
  { method: "PUT", path: SNAPSHOT_PATH, operationId: "Snapshots_CreateOrUpdate" },
  { method: "POST", path: SNAPSHOT_GRANT_ACCESS_PATH, operationId: "Snapshots_GrantAccess" },
  { method: "POST", path: SNAPSHOT_REVOKE_ACCESS_PATH, operationId: "Snapshots_RevokeAccess" },
];

/** Fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Operating system type of a disk or snapshot. */
export type OsType = "Windows" | "Linux";

/** Hypervisor generation. */
export type HyperVGeneration = "V1" | "V2";

/** How a disk or snapshot is created. */
export type DiskCreateOption =
  | "Empty"
  | "Attach"
  | "FromImage"
  | "Import"
  | "Copy"
  | "Restore"
  | "Upload";

/** State of a managed disk. */
export type DiskState =
  | "Unattached"
  | "Attached"
  | "Reserved"
  | "ActiveSAS"
  | "ReadyToUpload"
  | "ActiveUpload";

/** Storage account type of a disk sku. */
export type DiskStorageAccountType =
  | "Standard_LRS"
  | "Premium_LRS"
  | "StandardSSD_LRS"
  | "UltraSSD_LRS";

/** Storage account type of a snapshot sku. */
export type SnapshotStorageAccountType = "Standard_LRS" | "Premium_LRS" | "Standard_ZRS";

/** Access level requested for a SAS uri. */
export type AccessLevel = "None" | "Read" | "Write";

/** Common ARM resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Source image used when creating a disk. */
export interface ImageDiskReference {
  readonly id: string;
  readonly lun?: number;
}

/** Data used when creating a disk. */
export interface CreationData {
  readonly createOption: DiskCreateOption;
  readonly imageReference?: ImageDiskReference;
  readonly sourceResourceId?: string;
  readonly sourceUniqueId?: string;
  readonly sourceUri?: string;
  readonly storageAccountId?: string;
  readonly uploadSizeBytes?: number;
}

/** Sku of a managed disk. */
export interface DiskSku {
  readonly name?: DiskStorageAccountType;
  readonly tier?: string;
}

/** Sku of a snapshot. */
export interface SnapshotSku {
  readonly name?: SnapshotStorageAccountType;
  readonly tier?: string;
}

/** Properties of a managed disk. */
export interface DiskProperties {
  readonly creationData: CreationData;
  readonly diskIOPSReadWrite?: number;
  readonly diskMBpsReadWrite?: number;
  readonly diskSizeBytes?: number;
  readonly diskSizeGB?: number;
  readonly diskState?: DiskState;
  readonly hyperVGeneration?: HyperVGeneration;
  readonly osType?: OsType;
  readonly provisioningState?: string;
  readonly timeCreated?: string;
  readonly uniqueId?: string;
}

/** Managed disk resource. */
export interface Disk extends Resource {
  readonly managedBy?: string;
  readonly properties?: DiskProperties;
  readonly sku?: DiskSku;
  readonly zones?: readonly string[];
}

/** Properties of a snapshot. */
export interface SnapshotProperties {
  readonly creationData: CreationData;
  readonly diskSizeBytes?: number;
  readonly diskSizeGB?: number;
  readonly hyperVGeneration?: HyperVGeneration;
  readonly incremental?: boolean;
  readonly osType?: OsType;
  readonly provisioningState?: string;
  readonly timeCreated?: string;
  readonly uniqueId?: string;
}

/** Snapshot resource. */
export interface Snapshot extends Resource {
  readonly managedBy?: string;
  readonly properties?: SnapshotProperties;
  readonly sku?: SnapshotSku;
}

/** List disks response. */
export interface DiskList {
  readonly nextLink?: string;
  readonly value: readonly Disk[];
}

/** List snapshots response. */
export interface SnapshotList {
  readonly nextLink?: string;
  readonly value: readonly Snapshot[];
}

/** A disk access SAS uri. */
export interface AccessUri {
  readonly accessSAS?: string;
}

/** Data used for requesting a SAS. */
export interface GrantAccessData {
  readonly access: AccessLevel;
  readonly durationInSeconds: number;
}

/** Disk update payload. */
export interface DiskUpdate {
  readonly properties?: Partial<DiskProperties>;
  readonly sku?: DiskSku;
  readonly tags?: Record<string, string>;
}

/** Snapshot update payload. */
export interface SnapshotUpdate {
  readonly properties?: Partial<SnapshotProperties>;
  readonly sku?: SnapshotSku;
  readonly tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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
  readonly signal?: AbortSignal;
}

/** Parameters of a subscription-scoped collection call. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Parameters of a resource-group-scoped collection call. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Parameters of a named disk call. */
export interface DiskParams extends ResourceGroupParams {
  readonly diskName: string;
}

/** Parameters of a named snapshot call. */
export interface SnapshotParams extends ResourceGroupParams {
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
const DEFAULT_API_VERSION = "2019-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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

interface RequestSpec {
  readonly pathParams: Record<string, string>;
  readonly query: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure Compute Disk Resource Provider API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const disks = await client.disksList({ subscriptionId: sub });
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

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a concrete endpoint path. */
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

  /** Interpolate `{name}` placeholders of a path template with encoded values. */
  buildPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string): string => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value, key);
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks` (Disks_List). */
  disksList(params: SubscriptionParams, options: RequestOptions = {}): Promise<DiskList> {
    return this.send<DiskList>("GET", SUBSCRIPTION_DISKS_PATH, {
      pathParams: { subscriptionId: params.subscriptionId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/snapshots` (Snapshots_List). */
  snapshotsList(params: SubscriptionParams, options: RequestOptions = {}): Promise<SnapshotList> {
    return this.send<SnapshotList>("GET", SUBSCRIPTION_SNAPSHOTS_PATH, {
      pathParams: { subscriptionId: params.subscriptionId },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks` (Disks_ListByResourceGroup). */
  disksListByResourceGroup(params: ResourceGroupParams, options: RequestOptions = {}): Promise<DiskList> {
    return this.send<DiskList>("GET", RESOURCE_GROUP_DISKS_PATH, {
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `GET .../disks/{diskName}` (Disks_Get). */
  disksGet(params: DiskParams, options: RequestOptions = {}): Promise<Disk> {
    return this.send<Disk>("GET", DISK_PATH, {
      pathParams: this.diskPathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `PUT .../disks/{diskName}` (Disks_CreateOrUpdate). */
  disksCreateOrUpdate(params: DiskParams, body: Disk, options: RequestOptions = {}): Promise<Disk> {
    return this.send<Disk>("PUT", DISK_PATH, {
      pathParams: this.diskPathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options,
    });
  }

  /** `PATCH .../disks/{diskName}` (Disks_Update). */
  disksUpdate(params: DiskParams, body: DiskUpdate, options: RequestOptions = {}): Promise<Disk> {
    return this.send<Disk>("PATCH", DISK_PATH, {
      pathParams: this.diskPathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options,
    });
  }

  /** `DELETE .../disks/{diskName}` (Disks_Delete). */
  async disksDelete(params: DiskParams, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("DELETE", DISK_PATH, {
      pathParams: this.diskPathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `POST .../disks/{diskName}/beginGetAccess` (Disks_GrantAccess). */
  disksGrantAccess(
    params: DiskParams,
    body: GrantAccessData,
    options: RequestOptions = {}
  ): Promise<AccessUri> {
    return this.send<AccessUri>("POST", DISK_GRANT_ACCESS_PATH, {
      pathParams: this.diskPathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options,
    });
  }

  /** `POST .../disks/{diskName}/endGetAccess` (Disks_RevokeAccess). */
  async disksRevokeAccess(params: DiskParams, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("POST", DISK_REVOKE_ACCESS_PATH, {
      pathParams: this.diskPathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots` (Snapshots_ListByResourceGroup). */
  snapshotsListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<SnapshotList> {
    return this.send<SnapshotList>("GET", RESOURCE_GROUP_SNAPSHOTS_PATH, {
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `GET .../snapshots/{snapshotName}` (Snapshots_Get). */
  snapshotsGet(params: SnapshotParams, options: RequestOptions = {}): Promise<Snapshot> {
    return this.send<Snapshot>("GET", SNAPSHOT_PATH, {
      pathParams: this.snapshotPathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `PUT .../snapshots/{snapshotName}` (Snapshots_CreateOrUpdate). */
  snapshotsCreateOrUpdate(
    params: SnapshotParams,
    body: Snapshot,
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    return this.send<Snapshot>("PUT", SNAPSHOT_PATH, {
      pathParams: this.snapshotPathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options,
    });
  }

  /** `PATCH .../snapshots/{snapshotName}` (Snapshots_Update). */
  snapshotsUpdate(
    params: SnapshotParams,
    body: SnapshotUpdate,
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    return this.send<Snapshot>("PATCH", SNAPSHOT_PATH, {
      pathParams: this.snapshotPathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options,
    });
  }

  /** `DELETE .../snapshots/{snapshotName}` (Snapshots_Delete). */
  async snapshotsDelete(params: SnapshotParams, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("DELETE", SNAPSHOT_PATH, {
      pathParams: this.snapshotPathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `POST .../snapshots/{snapshotName}/beginGetAccess` (Snapshots_GrantAccess). */
  snapshotsGrantAccess(
    params: SnapshotParams,
    body: GrantAccessData,
    options: RequestOptions = {}
  ): Promise<AccessUri> {
    return this.send<AccessUri>("POST", SNAPSHOT_GRANT_ACCESS_PATH, {
      pathParams: this.snapshotPathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options,
    });
  }

  /** `POST .../snapshots/{snapshotName}/endGetAccess` (Snapshots_RevokeAccess). */
  async snapshotsRevokeAccess(params: SnapshotParams, options: RequestOptions = {}): Promise<void> {
    await this.send<unknown>("POST", SNAPSHOT_REVOKE_ACCESS_PATH, {
      pathParams: this.snapshotPathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  private diskPathParams(params: DiskParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      diskName: params.diskName,
    };
  }

  private snapshotPathParams(params: SnapshotParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      snapshotName: params.snapshotName,
    };
  }

  private prepareHeaders(extra?: Record<string, string>): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    for (const [key, value] of Object.entries(extra ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async send<T>(method: string, template: string, spec: RequestSpec): Promise<T> {
    const path = this.buildPath(template, spec.pathParams);
    const url = this.buildUrl(path, spec.query);
    const preparedHeaders = this.prepareHeaders();
    let bodyStr: string | undefined;
    if (spec.body !== undefined) {
      preparedHeaders.set("Content-Type", "application/json");
      bodyStr = JSON.stringify(spec.body);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = {
          method,
          headers: new Headers(preparedHeaders),
          signal: controller.signal,
        };
        if (bodyStr !== undefined) {
          init.body = bodyStr;
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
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
        if (attempt >= this.maxRetries) {
          throw error instanceof Error ? error : new Error(`Request failed: ${method} ${path}`);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        spec.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
