/**
 * Zero-dependency TypeScript SDK for the Azure Compute Disk Resource Provider (2017-03-30).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export type DiskCreateOption = "Empty" | "Attach" | "FromImage" | "Import" | "Copy";

export type OperatingSystemTypes = "Windows" | "Linux";

export type StorageAccountTypes = "Standard_LRS" | "Premium_LRS";

export type AccessLevel = "None" | "Read";

export interface SourceVault {
  id?: string;
}

export interface KeyVaultAndSecretReference {
  secretUrl?: string;
  sourceVault?: SourceVault;
}

export interface KeyVaultAndKeyReference {
  keyUrl?: string;
  sourceVault?: SourceVault;
}

export interface EncryptionSettings {
  diskEncryptionKey?: KeyVaultAndSecretReference;
  enabled?: boolean;
  keyEncryptionKey?: KeyVaultAndKeyReference;
}

export interface ImageDiskReference {
  id?: string;
  lun?: number;
}

export interface CreationData {
  createOption: DiskCreateOption;
  imageReference?: ImageDiskReference;
  sourceResourceId?: string;
  sourceUri?: string;
  storageAccountId?: string;
}

export interface DiskSku {
  name?: StorageAccountTypes;
  tier?: string;
}

export interface DiskProperties {
  creationData: CreationData;
  diskSizeGB?: number;
  encryptionSettings?: EncryptionSettings;
  osType?: OperatingSystemTypes;
  provisioningState?: string;
  timeCreated?: string;
}

export interface DiskUpdateProperties {
  diskSizeGB?: number;
  encryptionSettings?: EncryptionSettings;
  osType?: OperatingSystemTypes;
}

export interface ResourceUpdate {
  sku?: DiskSku;
  tags?: Record<string, string>;
}

export interface Disk extends Resource {
  managedBy?: string;
  properties?: DiskProperties;
  sku?: DiskSku;
  zones?: string[];
}

export interface DiskUpdate extends ResourceUpdate {
  properties?: DiskUpdateProperties;
}

export interface DiskList {
  nextLink?: string;
  value: Disk[];
}

export interface Snapshot extends Resource {
  managedBy?: string;
  properties?: DiskProperties;
  sku?: DiskSku;
}

export interface SnapshotUpdate extends ResourceUpdate {
  properties?: DiskUpdateProperties;
}

export interface SnapshotList {
  nextLink?: string;
  value: Snapshot[];
}

export interface GrantAccessData {
  access?: AccessLevel;
  durationInSeconds?: number;
}

export interface AccessUriRaw {
  accessSAS?: string;
}

export interface AccessUriOutput {
  output?: AccessUriRaw;
}

export interface AccessUri {
  properties?: AccessUriOutput;
}

export interface ApiErrorBase {
  code?: string;
  message?: string;
  target?: string;
}

export interface InnerError {
  errordetail?: string;
  exceptiontype?: string;
}

export interface ApiError {
  code?: string;
  details?: ApiErrorBase[];
  innererror?: InnerError;
  message?: string;
  target?: string;
}

export interface OperationStatusResponse {
  endTime?: string;
  error?: ApiError;
  name?: string;
  startTime?: string;
  status?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface DiskScope extends ResourceGroupScope {
  diskName: string;
}

export interface SnapshotScope extends ResourceGroupScope {
  snapshotName: string;
}

export class HttpError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.body = body;
  }
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-30";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class DiskClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    return url.toString();
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new HttpError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new HttpError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof HttpError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Lists all the disks under a subscription. */
  async listDisks(params: SubscriptionScope): Promise<DiskList | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<DiskList | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks", { subscriptionId })
    );
  }

  /** Lists snapshots under a subscription. */
  async listSnapshots(params: SubscriptionScope): Promise<SnapshotList | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<SnapshotList | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Compute/snapshots", { subscriptionId })
    );
  }

  /** Lists all the disks under a resource group. */
  async listDisksByResourceGroup(params: ResourceGroupScope): Promise<DiskList | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<DiskList | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks", {
        subscriptionId,
        resourceGroupName,
      })
    );
  }

  /** Deletes a disk. */
  async deleteDisk(params: DiskScope): Promise<OperationStatusResponse | undefined> {
    return this.request<OperationStatusResponse | undefined>(
      "DELETE",
      buildPath(diskPath(), this.diskParams(params))
    );
  }

  /** Gets information about a disk. */
  async getDisk(params: DiskScope): Promise<Disk | undefined> {
    return this.request<Disk | undefined>("GET", buildPath(diskPath(), this.diskParams(params)));
  }

  /** Updates (patches) a disk. */
  async updateDisk(params: DiskScope & { body: DiskUpdate }): Promise<Disk | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Disk | undefined>(
      "PATCH",
      buildPath(diskPath(), this.diskParams(params)),
      params.body
    );
  }

  /** Creates or updates a disk. */
  async createOrUpdateDisk(params: DiskScope & { body: Disk }): Promise<Disk | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Disk | undefined>(
      "PUT",
      buildPath(diskPath(), this.diskParams(params)),
      params.body
    );
  }

  /** Grants access to a disk. */
  async grantDiskAccess(params: DiskScope & { body: GrantAccessData }): Promise<AccessUri | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<AccessUri | undefined>(
      "POST",
      buildPath(`${diskPath()}/beginGetAccess`, this.diskParams(params)),
      params.body
    );
  }

  /** Revokes access to a disk. */
  async revokeDiskAccess(params: DiskScope): Promise<OperationStatusResponse | undefined> {
    return this.request<OperationStatusResponse | undefined>(
      "POST",
      buildPath(`${diskPath()}/endGetAccess`, this.diskParams(params))
    );
  }

  /** Lists snapshots under a resource group. */
  async listSnapshotsByResourceGroup(params: ResourceGroupScope): Promise<SnapshotList | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<SnapshotList | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots",
        { subscriptionId, resourceGroupName }
      )
    );
  }

  /** Deletes a snapshot. */
  async deleteSnapshot(params: SnapshotScope): Promise<OperationStatusResponse | undefined> {
    return this.request<OperationStatusResponse | undefined>(
      "DELETE",
      buildPath(snapshotPath(), this.snapshotParams(params))
    );
  }

  /** Gets information about a snapshot. */
  async getSnapshot(params: SnapshotScope): Promise<Snapshot | undefined> {
    return this.request<Snapshot | undefined>("GET", buildPath(snapshotPath(), this.snapshotParams(params)));
  }

  /** Updates (patches) a snapshot. */
  async updateSnapshot(params: SnapshotScope & { body: SnapshotUpdate }): Promise<Snapshot | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Snapshot | undefined>(
      "PATCH",
      buildPath(snapshotPath(), this.snapshotParams(params)),
      params.body
    );
  }

  /** Creates or updates a snapshot. */
  async createOrUpdateSnapshot(params: SnapshotScope & { body: Snapshot }): Promise<Snapshot | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Snapshot | undefined>(
      "PUT",
      buildPath(snapshotPath(), this.snapshotParams(params)),
      params.body
    );
  }

  /** Grants access to a snapshot. */
  async grantSnapshotAccess(params: SnapshotScope & { body: GrantAccessData }): Promise<AccessUri | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<AccessUri | undefined>(
      "POST",
      buildPath(`${snapshotPath()}/beginGetAccess`, this.snapshotParams(params)),
      params.body
    );
  }

  /** Revokes access to a snapshot. */
  async revokeSnapshotAccess(params: SnapshotScope): Promise<OperationStatusResponse | undefined> {
    return this.request<OperationStatusResponse | undefined>(
      "POST",
      buildPath(`${snapshotPath()}/endGetAccess`, this.snapshotParams(params))
    );
  }

  private diskParams(params: DiskScope): Record<string, string> {
    return {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      diskName: requireValue("diskName", params.diskName),
    };
  }

  private snapshotParams(params: SnapshotScope): Record<string, string> {
    return {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      snapshotName: requireValue("snapshotName", params.snapshotName),
    };
  }
}

function diskPath(): string {
  return "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}";
}

function snapshotPath(): string {
  return "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}";
}

export function createClient(options: ClientOptions = {}): DiskClient {
  return new DiskClient(options);
}
