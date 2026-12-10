/**
 * Zero-dependency TypeScript SDK for the Azure Compute Disk Resource Provider
 * (`apisguru-apis-azure.com-compute-disk-2018-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUPS = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}`;
const PROVIDER = "/providers/Microsoft.Compute";
const DISKS = `${RESOURCE_GROUPS}${PROVIDER}/disks`;
const SNAPSHOTS = `${RESOURCE_GROUPS}${PROVIDER}/snapshots`;
const DISK = `${DISKS}/{diskName}`;
const SNAPSHOT = `${SNAPSHOTS}/{snapshotName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${SUBSCRIPTIONS}${PROVIDER}/disks`, operationId: "Disks_List" },
  { method: "GET", path: `${SUBSCRIPTIONS}${PROVIDER}/snapshots`, operationId: "Snapshots_List" },
  { method: "GET", path: DISKS, operationId: "Disks_ListByResourceGroup" },
  { method: "DELETE", path: DISK, operationId: "Disks_Delete" },
  { method: "GET", path: DISK, operationId: "Disks_Get" },
  { method: "PATCH", path: DISK, operationId: "Disks_Update" },
  { method: "PUT", path: DISK, operationId: "Disks_CreateOrUpdate" },
  { method: "POST", path: `${DISK}/beginGetAccess`, operationId: "Disks_GrantAccess" },
  { method: "POST", path: `${DISK}/endGetAccess`, operationId: "Disks_RevokeAccess" },
  { method: "GET", path: SNAPSHOTS, operationId: "Snapshots_ListByResourceGroup" },
  { method: "DELETE", path: SNAPSHOT, operationId: "Snapshots_Delete" },
  { method: "GET", path: SNAPSHOT, operationId: "Snapshots_Get" },
  { method: "PATCH", path: SNAPSHOT, operationId: "Snapshots_Update" },
  { method: "PUT", path: SNAPSHOT, operationId: "Snapshots_CreateOrUpdate" },
  { method: "POST", path: `${SNAPSHOT}/beginGetAccess`, operationId: "Snapshots_GrantAccess" },
  { method: "POST", path: `${SNAPSHOT}/endGetAccess`, operationId: "Snapshots_RevokeAccess" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link DiskClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Value of the mandatory `api-version` query parameter (default `2018-04-01`). */
  apiVersion?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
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

/** Data used when creating a disk. */
export interface CreationData {
  createOption: "Empty" | "Attach" | "FromImage" | "Import" | "Copy" | "Restore";
  sourceResourceId?: string;
  sourceUri?: string;
  storageAccountId?: string;
  imageReference?: { id: string; lun?: number };
}

/** Key Vault key or secret reference used for disk encryption. */
export interface KeyVaultReference {
  sourceVault?: { id?: string };
}

/** Encryption settings for a disk or snapshot. */
export interface EncryptionSettings {
  enabled?: boolean;
  diskEncryptionKey?: KeyVaultReference & { secretUrl: string };
  keyEncryptionKey?: KeyVaultReference & { keyUrl: string };
}

/** Disk resource properties. */
export interface DiskProperties {
  creationData?: CreationData;
  diskSizeGB?: number;
  encryptionSettings?: EncryptionSettings;
  osType?: "Windows" | "Linux";
  provisioningState?: string;
  timeCreated?: string;
}

/** The disk sku name. */
export interface DiskSku {
  name?: "Standard_LRS" | "Premium_LRS" | "StandardSSD_LRS";
  tier?: string;
}

/** The snapshot sku name. */
export interface SnapshotSku {
  name?: "Standard_LRS" | "Premium_LRS" | "Standard_ZRS";
  tier?: string;
}

/** A managed disk resource. */
export interface Disk {
  id?: string;
  location: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  managedBy?: string;
  sku?: DiskSku;
  zones?: string[];
  properties?: DiskProperties;
}

/** A snapshot resource. */
export interface Snapshot {
  id?: string;
  location: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  managedBy?: string;
  sku?: SnapshotSku;
  properties?: DiskProperties;
}

/** Disk update resource. */
export interface DiskUpdate {
  tags?: Record<string, string>;
  sku?: DiskSku;
  properties?: {
    diskSizeGB?: number;
    encryptionSettings?: EncryptionSettings;
    osType?: "Windows" | "Linux";
  };
}

/** Snapshot update resource. */
export interface SnapshotUpdate {
  tags?: Record<string, string>;
  sku?: SnapshotSku;
  properties?: {
    diskSizeGB?: number;
    encryptionSettings?: EncryptionSettings;
    osType?: "Windows" | "Linux";
  };
}

/** The List Disks operation response. */
export interface DiskList {
  value: Disk[];
  nextLink?: string;
}

/** The List Snapshots operation response. */
export interface SnapshotList {
  value: Snapshot[];
  nextLink?: string;
}

/** Data used for requesting a SAS. */
export interface GrantAccessData {
  access: "None" | "Read";
  durationInSeconds: number;
}

/** A disk access SAS uri. */
export interface AccessUri {
  accessSAS?: string;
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
const DEFAULT_API_VERSION = "2018-04-01";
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

/**
 * Typed client for the Azure Compute Disk Resource Provider.
 *
 * @example
 * const client = new DiskClient({ token: process.env.AZURE_TOKEN });
 * const disks = await client.listDisks("00000000-0000-0000-0000-000000000000");
 */
export class DiskClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build an absolute URL for an endpoint template, substituting path parameters. */
  buildUrl(template: string, params: Record<string, string> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const path = template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    return url;
  }

  /** `Disks_List` — lists all the disks under a subscription. */
  listDisks(subscriptionId: string, options: RequestOptions = {}): Promise<DiskList> {
    return this.call<DiskList>("GET", `${SUBSCRIPTIONS}${PROVIDER}/disks`, { subscriptionId }, undefined, options);
  }

  /** `Snapshots_List` — lists snapshots under a subscription. */
  listSnapshots(subscriptionId: string, options: RequestOptions = {}): Promise<SnapshotList> {
    return this.call<SnapshotList>("GET", `${SUBSCRIPTIONS}${PROVIDER}/snapshots`, { subscriptionId }, undefined, options);
  }

  /** `Disks_ListByResourceGroup` — lists all the disks under a resource group. */
  listDisksByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<DiskList> {
    return this.call<DiskList>("GET", DISKS, { subscriptionId, resourceGroupName }, undefined, options);
  }

  /** `Disks_Delete` — deletes a disk. */
  deleteDisk(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>("DELETE", DISK, { subscriptionId, resourceGroupName, diskName }, undefined, options);
  }

  /** `Disks_Get` — gets information about a disk. */
  getDisk(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    options: RequestOptions = {}
  ): Promise<Disk> {
    return this.call<Disk>("GET", DISK, { subscriptionId, resourceGroupName, diskName }, undefined, options);
  }

  /** `Disks_Update` — updates (patches) a disk. */
  updateDisk(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    body: DiskUpdate,
    options: RequestOptions = {}
  ): Promise<Disk> {
    return this.call<Disk>("PATCH", DISK, { subscriptionId, resourceGroupName, diskName }, body, options);
  }

  /** `Disks_CreateOrUpdate` — creates or updates a disk. */
  createOrUpdateDisk(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    body: Disk,
    options: RequestOptions = {}
  ): Promise<Disk> {
    return this.call<Disk>("PUT", DISK, { subscriptionId, resourceGroupName, diskName }, body, options);
  }

  /** `Disks_GrantAccess` — grants access to a disk. */
  grantDiskAccess(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    body: GrantAccessData,
    options: RequestOptions = {}
  ): Promise<AccessUri> {
    return this.call<AccessUri>(
      "POST",
      `${DISK}/beginGetAccess`,
      { subscriptionId, resourceGroupName, diskName },
      body,
      options
    );
  }

  /** `Disks_RevokeAccess` — revokes access to a disk. */
  revokeDiskAccess(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>(
      "POST",
      `${DISK}/endGetAccess`,
      { subscriptionId, resourceGroupName, diskName },
      undefined,
      options
    );
  }

  /** `Snapshots_ListByResourceGroup` — lists snapshots under a resource group. */
  listSnapshotsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<SnapshotList> {
    return this.call<SnapshotList>("GET", SNAPSHOTS, { subscriptionId, resourceGroupName }, undefined, options);
  }

  /** `Snapshots_Delete` — deletes a snapshot. */
  deleteSnapshot(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>(
      "DELETE",
      SNAPSHOT,
      { subscriptionId, resourceGroupName, snapshotName },
      undefined,
      options
    );
  }

  /** `Snapshots_Get` — gets information about a snapshot. */
  getSnapshot(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    return this.call<Snapshot>(
      "GET",
      SNAPSHOT,
      { subscriptionId, resourceGroupName, snapshotName },
      undefined,
      options
    );
  }

  /** `Snapshots_Update` — updates (patches) a snapshot. */
  updateSnapshot(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    body: SnapshotUpdate,
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    return this.call<Snapshot>(
      "PATCH",
      SNAPSHOT,
      { subscriptionId, resourceGroupName, snapshotName },
      body,
      options
    );
  }

  /** `Snapshots_CreateOrUpdate` — creates or updates a snapshot. */
  createOrUpdateSnapshot(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    body: Snapshot,
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    return this.call<Snapshot>("PUT", SNAPSHOT, { subscriptionId, resourceGroupName, snapshotName }, body, options);
  }

  /** `Snapshots_GrantAccess` — grants access to a snapshot. */
  grantSnapshotAccess(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    body: GrantAccessData,
    options: RequestOptions = {}
  ): Promise<AccessUri> {
    return this.call<AccessUri>(
      "POST",
      `${SNAPSHOT}/beginGetAccess`,
      { subscriptionId, resourceGroupName, snapshotName },
      body,
      options
    );
  }

  /** `Snapshots_RevokeAccess` — revokes access to a snapshot. */
  revokeSnapshotAccess(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>(
      "POST",
      `${SNAPSHOT}/endGetAccess`,
      { subscriptionId, resourceGroupName, snapshotName },
      undefined,
      options
    );
  }

  private call<T>(
    method: string,
    template: string,
    params: Record<string, string>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    return this.send<T>(method, this.buildUrl(template, params), body, options);
  }

  private async send<T>(method: string, url: URL, body: unknown, options: RequestOptions): Promise<T> {
    let attempt = 0;
    for (;;) {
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted || attempt >= this.maxRetries) {
          throw error;
        }
        attempt += 1;
        await sleep(this.baseDelayMs * attempt);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new DiskClient(options)`. */
export function createClient(options: ClientOptions = {}): DiskClient {
  return new DiskClient(options);
}
