/**
 * Zero-dependency TypeScript SDK for the Azure Compute Disk Resource Provider (2018-09-30).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const API_PATHS = {
  disks: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks",
  snapshots: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/snapshots",
  resourceGroupDisks:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks",
  resourceGroupSnapshots:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots",
} as const;

export const DISK_PATH = `${API_PATHS.resourceGroupDisks}/{diskName}`;
export const SNAPSHOT_PATH = `${API_PATHS.resourceGroupSnapshots}/{snapshotName}`;
export const DISK_GRANT_ACCESS_PATH = `${DISK_PATH}/beginGetAccess`;
export const DISK_REVOKE_ACCESS_PATH = `${DISK_PATH}/endGetAccess`;
export const SNAPSHOT_GRANT_ACCESS_PATH = `${SNAPSHOT_PATH}/beginGetAccess`;
export const SNAPSHOT_REVOKE_ACCESS_PATH = `${SNAPSHOT_PATH}/endGetAccess`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: API_PATHS.disks, operationId: "Disks_List" },
  { method: "GET", path: API_PATHS.snapshots, operationId: "Snapshots_List" },
  { method: "GET", path: API_PATHS.resourceGroupDisks, operationId: "Disks_ListByResourceGroup" },
  { method: "DELETE", path: DISK_PATH, operationId: "Disks_Delete" },
  { method: "GET", path: DISK_PATH, operationId: "Disks_Get" },
  { method: "PATCH", path: DISK_PATH, operationId: "Disks_Update" },
  { method: "PUT", path: DISK_PATH, operationId: "Disks_CreateOrUpdate" },
  { method: "POST", path: DISK_GRANT_ACCESS_PATH, operationId: "Disks_GrantAccess" },
  { method: "POST", path: DISK_REVOKE_ACCESS_PATH, operationId: "Disks_RevokeAccess" },
  { method: "GET", path: API_PATHS.resourceGroupSnapshots, operationId: "Snapshots_ListByResourceGroup" },
  { method: "DELETE", path: SNAPSHOT_PATH, operationId: "Snapshots_Delete" },
  { method: "GET", path: SNAPSHOT_PATH, operationId: "Snapshots_Get" },
  { method: "PATCH", path: SNAPSHOT_PATH, operationId: "Snapshots_Update" },
  { method: "PUT", path: SNAPSHOT_PATH, operationId: "Snapshots_CreateOrUpdate" },
  { method: "POST", path: SNAPSHOT_GRANT_ACCESS_PATH, operationId: "Snapshots_GrantAccess" },
  { method: "POST", path: SNAPSHOT_REVOKE_ACCESS_PATH, operationId: "Snapshots_RevokeAccess" },
];

export interface SourceVault {
  id?: string;
}

export interface KeyVaultAndSecretReference {
  secretUrl: string;
  sourceVault: SourceVault;
}

export interface KeyVaultAndKeyReference {
  keyUrl: string;
  sourceVault: SourceVault;
}

export interface EncryptionSettingsElement {
  diskEncryptionKey?: KeyVaultAndSecretReference;
  keyEncryptionKey?: KeyVaultAndKeyReference;
}

export interface EncryptionSettingsCollection {
  enabled: boolean;
  encryptionSettings?: EncryptionSettingsElement[];
}

export interface ImageDiskReference {
  id: string;
  lun?: number;
}

export interface CreationData {
  createOption: string;
  imageReference?: ImageDiskReference;
  sourceResourceId?: string;
  sourceUri?: string;
  storageAccountId?: string;
}

export interface Resource {
  id?: string;
  location: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export interface DiskSku {
  name?: string;
  tier?: string;
}

export interface DiskProperties {
  creationData: CreationData;
  diskIOPSReadWrite?: number;
  diskMBpsReadWrite?: number;
  diskSizeGB?: number;
  diskState?: string;
  encryptionSettingsCollection?: EncryptionSettingsCollection;
  hyperVGeneration?: string;
  osType?: string;
  provisioningState?: string;
  timeCreated?: string;
}

export interface Disk extends Resource {
  managedBy?: string;
  properties?: DiskProperties;
  sku?: DiskSku;
  zones?: string[];
}

export interface DiskList {
  nextLink?: string;
  value: Disk[];
}

export interface DiskUpdateProperties {
  diskIOPSReadWrite?: number;
  diskMBpsReadWrite?: number;
  diskSizeGB?: number;
  encryptionSettingsCollection?: EncryptionSettingsCollection;
  osType?: string;
}

export interface DiskUpdate {
  properties?: DiskUpdateProperties;
  sku?: DiskSku;
  tags?: Record<string, string>;
}

export interface SnapshotSku {
  name?: string;
  tier?: string;
}

export interface SnapshotProperties {
  creationData: CreationData;
  diskSizeGB?: number;
  encryptionSettingsCollection?: EncryptionSettingsCollection;
  hyperVGeneration?: string;
  osType?: string;
  provisioningState?: string;
  timeCreated?: string;
}

export interface Snapshot extends Resource {
  managedBy?: string;
  properties?: SnapshotProperties;
  sku?: SnapshotSku;
}

export interface SnapshotList {
  nextLink?: string;
  value: Snapshot[];
}

export interface SnapshotUpdateProperties {
  diskSizeGB?: number;
  encryptionSettingsCollection?: EncryptionSettingsCollection;
  osType?: string;
}

export interface SnapshotUpdate {
  properties?: SnapshotUpdateProperties;
  sku?: SnapshotSku;
  tags?: Record<string, string>;
}

export interface GrantAccessData {
  access: string;
  durationInSeconds: number;
}

export interface AccessUri {
  accessSAS?: string;
}

export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  token?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  baseDelayMs?: number;
  maxRetryDelayMs?: number;
  timeoutMs?: number;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly retryAfterSeconds: number | null;

  constructor(message: string, status: number, body: unknown, retryAfterSeconds: number | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2018-09-30";

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

function assertHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid header value for ${name}: CRLF sequences are rejected`);
  }
}

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function buildUrl(baseUrl: string, path: string, query: Readonly<Record<string, string | undefined>>): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${prefix}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value.length > 0) {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseBody(text: string, response: Response): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (response.ok) {
      throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
    }
    return text;
  }
}

export class DiskClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.fetchFn = options.fetch ?? globalThis.fetch.bind(globalThis);
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? 5000;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private nextDelay(attempt: number, retryAfterSeconds: number | null): number {
    const backoff = this.baseDelayMs * 2 ** attempt;
    if (retryAfterSeconds !== null) {
      return Math.min(retryAfterSeconds * 1000, this.maxRetryDelayMs);
    }
    return Math.min(backoff, this.maxRetryDelayMs);
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string>>,
    body?: unknown
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, fillPath(template, pathParams), { "api-version": this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new ApiError("Request failed", 0, undefined);

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
      for (const [name, value] of Object.entries(this.headers)) {
        assertHeader(name, value);
        headers.set(name, value);
      }
      if (this.token !== undefined) {
        headers.set("Authorization", `Bearer ${this.token}`);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          ...(payload === undefined ? {} : { body: payload }),
        });
        const parsed = parseBody(await response.text(), response);
        if (response.ok) {
          return parsed as T;
        }
        const retryAfterRaw = Number(response.headers.get("Retry-After") ?? "");
        const retryAfter = Number.isFinite(retryAfterRaw) && retryAfterRaw > 0 ? retryAfterRaw : null;
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          await delay(this.nextDelay(attempt, retryAfter));
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed, retryAfter);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !isRetryable(error.status)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.nextDelay(attempt, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks */
  listDisks(subscriptionId: string): Promise<DiskList> {
    return this.request<DiskList>("GET", API_PATHS.disks, { subscriptionId });
  }

  /** GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/snapshots */
  listSnapshots(subscriptionId: string): Promise<SnapshotList> {
    return this.request<SnapshotList>("GET", API_PATHS.snapshots, { subscriptionId });
  }

  /** GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks */
  listDisksByResourceGroup(subscriptionId: string, resourceGroupName: string): Promise<DiskList> {
    return this.request<DiskList>("GET", API_PATHS.resourceGroupDisks, { subscriptionId, resourceGroupName });
  }

  /** DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName} */
  deleteDisk(subscriptionId: string, resourceGroupName: string, diskName: string): Promise<void> {
    return this.request<void>("DELETE", DISK_PATH, { subscriptionId, resourceGroupName, diskName });
  }

  /** GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName} */
  getDisk(subscriptionId: string, resourceGroupName: string, diskName: string): Promise<Disk> {
    return this.request<Disk>("GET", DISK_PATH, { subscriptionId, resourceGroupName, diskName });
  }

  /** PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName} */
  updateDisk(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    disk: DiskUpdate
  ): Promise<Disk> {
    return this.request<Disk>("PATCH", DISK_PATH, { subscriptionId, resourceGroupName, diskName }, disk);
  }

  /** PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName} */
  createOrUpdateDisk(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    disk: Disk
  ): Promise<Disk> {
    return this.request<Disk>("PUT", DISK_PATH, { subscriptionId, resourceGroupName, diskName }, disk);
  }

  /** POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/beginGetAccess */
  grantDiskAccess(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    data: GrantAccessData
  ): Promise<AccessUri> {
    return this.request<AccessUri>(
      "POST",
      DISK_GRANT_ACCESS_PATH,
      { subscriptionId, resourceGroupName, diskName },
      data
    );
  }

  /** POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/endGetAccess */
  revokeDiskAccess(subscriptionId: string, resourceGroupName: string, diskName: string): Promise<void> {
    return this.request<void>("POST", DISK_REVOKE_ACCESS_PATH, { subscriptionId, resourceGroupName, diskName });
  }

  /** GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots */
  listSnapshotsByResourceGroup(subscriptionId: string, resourceGroupName: string): Promise<SnapshotList> {
    return this.request<SnapshotList>("GET", API_PATHS.resourceGroupSnapshots, {
      subscriptionId,
      resourceGroupName,
    });
  }

  /** DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName} */
  deleteSnapshot(subscriptionId: string, resourceGroupName: string, snapshotName: string): Promise<void> {
    return this.request<void>("DELETE", SNAPSHOT_PATH, { subscriptionId, resourceGroupName, snapshotName });
  }

  /** GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName} */
  getSnapshot(subscriptionId: string, resourceGroupName: string, snapshotName: string): Promise<Snapshot> {
    return this.request<Snapshot>("GET", SNAPSHOT_PATH, { subscriptionId, resourceGroupName, snapshotName });
  }

  /** PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName} */
  updateSnapshot(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    snapshot: SnapshotUpdate
  ): Promise<Snapshot> {
    return this.request<Snapshot>(
      "PATCH",
      SNAPSHOT_PATH,
      { subscriptionId, resourceGroupName, snapshotName },
      snapshot
    );
  }

  /** PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName} */
  createOrUpdateSnapshot(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    snapshot: Snapshot
  ): Promise<Snapshot> {
    return this.request<Snapshot>(
      "PUT",
      SNAPSHOT_PATH,
      { subscriptionId, resourceGroupName, snapshotName },
      snapshot
    );
  }

  /** POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}/beginGetAccess */
  grantSnapshotAccess(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    data: GrantAccessData
  ): Promise<AccessUri> {
    return this.request<AccessUri>(
      "POST",
      SNAPSHOT_GRANT_ACCESS_PATH,
      { subscriptionId, resourceGroupName, snapshotName },
      data
    );
  }

  /** POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}/endGetAccess */
  revokeSnapshotAccess(subscriptionId: string, resourceGroupName: string, snapshotName: string): Promise<void> {
    return this.request<void>("POST", SNAPSHOT_REVOKE_ACCESS_PATH, {
      subscriptionId,
      resourceGroupName,
      snapshotName,
    });
  }
}

export function createClient(options: ClientOptions = {}): DiskClient {
  return new DiskClient(options);
}
