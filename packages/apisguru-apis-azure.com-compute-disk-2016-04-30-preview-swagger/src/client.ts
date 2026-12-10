/**
 * Zero-dependency TypeScript SDK for the Azure Compute Disk API
 * (`apisguru-apis-azure.com-compute-disk-2016-04-30-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks",
    operationId: "Disks_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/snapshots",
    operationId: "Snapshots_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks",
    operationId: "Disks_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
    operationId: "Disks_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
    operationId: "Disks_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
    operationId: "Disks_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
    operationId: "Disks_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/beginGetAccess",
    operationId: "Disks_GrantAccess",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/endGetAccess",
    operationId: "Disks_RevokeAccess",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots",
    operationId: "Snapshots_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
    operationId: "Snapshots_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
    operationId: "Snapshots_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
    operationId: "Snapshots_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
    operationId: "Snapshots_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}/beginGetAccess",
    operationId: "Snapshots_GrantAccess",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}/endGetAccess",
    operationId: "Snapshots_RevokeAccess",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Access level requested for a disk or snapshot SAS uri. */
export type AccessLevel = "None" | "Read";

/** Enumerated sources of a disk's creation. */
export type DiskCreateOption = "Empty" | "Attach" | "FromImage" | "Import" | "Copy" | "Restore";

/** Operating system type of a disk or snapshot. */
export type OperatingSystemTypes = "Windows" | "Linux";

/** Storage account type backing a disk or snapshot. */
export type StorageAccountTypes = "Standard_LRS" | "Premium_LRS";

/** The Resource model definition. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The Resource model used by update operations. */
export interface ResourceUpdate {
  readonly tags?: Record<string, string>;
}

/** The vault id holding an encryption key or secret. */
export interface SourceVault {
  readonly id?: string;
}

/** Key Vault secret url plus the vault that owns it. */
export interface KeyVaultAndSecretReference {
  readonly secretUrl: string;
  readonly sourceVault: SourceVault;
}

/** Key Vault key url plus the vault that owns it. */
export interface KeyVaultAndKeyReference {
  readonly keyUrl: string;
  readonly sourceVault: SourceVault;
}

/** Encryption settings for a disk or snapshot. */
export interface EncryptionSettings {
  readonly diskEncryptionKey?: KeyVaultAndSecretReference;
  readonly enabled?: boolean;
  readonly keyEncryptionKey?: KeyVaultAndKeyReference;
}

/** The source image used for creating a disk. */
export interface ImageDiskReference {
  readonly id: string;
  readonly lun?: number;
}

/** Data used when creating a disk. */
export interface CreationData {
  readonly createOption: DiskCreateOption;
  readonly imageReference?: ImageDiskReference;
  readonly sourceResourceId?: string;
  readonly sourceUri?: string;
  readonly storageAccountId?: string;
}

/** Disk resource properties. */
export interface DiskProperties {
  readonly accountType?: StorageAccountTypes;
  readonly creationData: CreationData;
  readonly diskSizeGB?: number;
  readonly encryptionSettings?: EncryptionSettings;
  readonly osType?: OperatingSystemTypes;
  readonly ownerId?: string;
  readonly provisioningState?: string;
  readonly timeCreated?: string;
}

/** Disk resource update properties. */
export interface DiskUpdateProperties {
  readonly accountType?: StorageAccountTypes;
  readonly creationData?: CreationData;
  readonly diskSizeGB?: number;
  readonly encryptionSettings?: EncryptionSettings;
  readonly osType?: OperatingSystemTypes;
}

/** Disk resource. */
export interface Disk extends Resource {
  readonly properties?: DiskProperties;
}

/** Disk update resource. */
export interface DiskUpdate extends ResourceUpdate {
  readonly properties?: DiskUpdateProperties;
}

/** The List Disks operation response. */
export interface DiskList {
  readonly nextLink?: string;
  readonly value: readonly Disk[];
}

/** Snapshot resource. */
export interface Snapshot extends Resource {
  readonly properties?: DiskProperties;
}

/** Snapshot update resource. */
export interface SnapshotUpdate extends ResourceUpdate {
  readonly properties?: DiskUpdateProperties;
}

/** The List Snapshots operation response. */
export interface SnapshotList {
  readonly nextLink?: string;
  readonly value: readonly Snapshot[];
}

/** Data used for requesting a SAS uri. */
export interface GrantAccessData {
  readonly access: AccessLevel;
  readonly durationInSeconds: number;
}

/** A disk access SAS uri. */
export interface AccessUri {
  readonly properties?: {
    readonly output?: {
      readonly accessSAS?: string;
    };
  };
}

/** Api error details. */
export interface ApiErrorBase {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Inner error details. */
export interface InnerError {
  readonly errordetail?: string;
  readonly exceptiontype?: string;
}

/** Api error payload. */
export interface ApiErrorPayload {
  readonly code?: string;
  readonly details?: readonly ApiErrorBase[];
  readonly innererror?: InnerError;
  readonly message?: string;
  readonly target?: string;
}

/** Operation status response. */
export interface OperationStatusResponse {
  readonly endTime?: string;
  readonly error?: ApiErrorPayload;
  readonly name?: string;
  readonly startTime?: string;
  readonly status?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value of the mandatory `api-version` query parameter. */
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
  signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2016-04-30-preview";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

interface SendInit {
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

function seg(value: string): string {
  return encodeURIComponent(value);
}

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

/**
 * Typed client for the Azure Compute Disk API.
 *
 * @example
 * const client = new OrchidClient();
 * const disks = await client.listDisks("00000000-0000-0000-0000-000000000000");
 */
export class OrchidClient {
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
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks` */
  listDisks(subscriptionId: string, options: RequestOptions = {}): Promise<DiskList> {
    return this.send<DiskList>(
      "GET",
      `/subscriptions/${seg(subscriptionId)}/providers/Microsoft.Compute/disks`,
      { signal: options.signal }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/snapshots` */
  listSnapshots(subscriptionId: string, options: RequestOptions = {}): Promise<SnapshotList> {
    return this.send<SnapshotList>(
      "GET",
      `/subscriptions/${seg(subscriptionId)}/providers/Microsoft.Compute/snapshots`,
      { signal: options.signal }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks` */
  listDisksByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<DiskList> {
    return this.send<DiskList>(
      "GET",
      `/subscriptions/${seg(subscriptionId)}/resourceGroups/${seg(resourceGroupName)}/providers/Microsoft.Compute/disks`,
      { signal: options.signal }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots` */
  listSnapshotsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<SnapshotList> {
    return this.send<SnapshotList>(
      "GET",
      `/subscriptions/${seg(subscriptionId)}/resourceGroups/${seg(resourceGroupName)}/providers/Microsoft.Compute/snapshots`,
      { signal: options.signal }
    );
  }

  /** `GET /.../disks/{diskName}` */
  getDisk(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    options: RequestOptions = {}
  ): Promise<Disk> {
    return this.send<Disk>("GET", diskPath(subscriptionId, resourceGroupName, diskName), {
      signal: options.signal,
    });
  }

  /** `PUT /.../disks/{diskName}` */
  createOrUpdateDisk(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    body: Disk,
    options: RequestOptions = {}
  ): Promise<Disk> {
    return this.send<Disk>("PUT", diskPath(subscriptionId, resourceGroupName, diskName), {
      body,
      signal: options.signal,
    });
  }

  /** `PATCH /.../disks/{diskName}` */
  updateDisk(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    body: DiskUpdate,
    options: RequestOptions = {}
  ): Promise<Disk> {
    return this.send<Disk>("PATCH", diskPath(subscriptionId, resourceGroupName, diskName), {
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /.../disks/{diskName}` */
  deleteDisk(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse | undefined> {
    return this.send<OperationStatusResponse | undefined>(
      "DELETE",
      diskPath(subscriptionId, resourceGroupName, diskName),
      { signal: options.signal }
    );
  }

  /** `POST /.../disks/{diskName}/beginGetAccess` */
  grantDiskAccess(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    body: GrantAccessData,
    options: RequestOptions = {}
  ): Promise<AccessUri> {
    return this.send<AccessUri>(
      "POST",
      `${diskPath(subscriptionId, resourceGroupName, diskName)}/beginGetAccess`,
      { body, signal: options.signal }
    );
  }

  /** `POST /.../disks/{diskName}/endGetAccess` */
  revokeDiskAccess(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse | undefined> {
    return this.send<OperationStatusResponse | undefined>(
      "POST",
      `${diskPath(subscriptionId, resourceGroupName, diskName)}/endGetAccess`,
      { signal: options.signal }
    );
  }

  /** `GET /.../snapshots/{snapshotName}` */
  getSnapshot(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    return this.send<Snapshot>("GET", snapshotPath(subscriptionId, resourceGroupName, snapshotName), {
      signal: options.signal,
    });
  }

  /** `PUT /.../snapshots/{snapshotName}` */
  createOrUpdateSnapshot(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    body: Snapshot,
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    return this.send<Snapshot>("PUT", snapshotPath(subscriptionId, resourceGroupName, snapshotName), {
      body,
      signal: options.signal,
    });
  }

  /** `PATCH /.../snapshots/{snapshotName}` */
  updateSnapshot(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    body: SnapshotUpdate,
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    return this.send<Snapshot>("PATCH", snapshotPath(subscriptionId, resourceGroupName, snapshotName), {
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /.../snapshots/{snapshotName}` */
  deleteSnapshot(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse | undefined> {
    return this.send<OperationStatusResponse | undefined>(
      "DELETE",
      snapshotPath(subscriptionId, resourceGroupName, snapshotName),
      { signal: options.signal }
    );
  }

  /** `POST /.../snapshots/{snapshotName}/beginGetAccess` */
  grantSnapshotAccess(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    body: GrantAccessData,
    options: RequestOptions = {}
  ): Promise<AccessUri> {
    return this.send<AccessUri>(
      "POST",
      `${snapshotPath(subscriptionId, resourceGroupName, snapshotName)}/beginGetAccess`,
      { body, signal: options.signal }
    );
  }

  /** `POST /.../snapshots/{snapshotName}/endGetAccess` */
  revokeSnapshotAccess(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse | undefined> {
    return this.send<OperationStatusResponse | undefined>(
      "POST",
      `${snapshotPath(subscriptionId, resourceGroupName, snapshotName)}/endGetAccess`,
      { signal: options.signal }
    );
  }

  private async send<T>(method: string, path: string, init: SendInit = {}): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...init.query });
    let attempt = 0;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers({ Accept: "application/json" });
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const response = await this.fetchFn(url.toString(), {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || init.signal?.aborted) {
          throw error;
        }
        attempt += 1;
        if (attempt > this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * attempt);
      } finally {
        clearTimeout(timer);
        init.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * attempt;
  }
}

function diskPath(subscriptionId: string, resourceGroupName: string, diskName: string): string {
  return `/subscriptions/${seg(subscriptionId)}/resourceGroups/${seg(
    resourceGroupName
  )}/providers/Microsoft.Compute/disks/${seg(diskName)}`;
}

function snapshotPath(subscriptionId: string, resourceGroupName: string, snapshotName: string): string {
  return `/subscriptions/${seg(subscriptionId)}/resourceGroups/${seg(
    resourceGroupName
  )}/providers/Microsoft.Compute/snapshots/${seg(snapshotName)}`;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
