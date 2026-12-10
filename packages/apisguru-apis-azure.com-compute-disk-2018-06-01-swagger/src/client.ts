/**
 * Zero-dependency TypeScript SDK for the Azure Compute Disk Resource Provider
 * (`apisguru-apis-azure.com-compute-disk-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the compute disk OpenAPI document. */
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

/** The Resource model definition shared by disks and snapshots. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Data used when creating a disk. */
export interface CreationData {
  readonly createOption: "Empty" | "Attach" | "FromImage" | "Import" | "Copy" | "Restore" | (string & {});
  readonly imageReference?: ImageDiskReference;
  readonly sourceResourceId?: string;
  readonly sourceUri?: string;
  readonly storageAccountId?: string;
}

/** The source image used for creating the disk. */
export interface ImageDiskReference {
  readonly id: string;
  readonly lun?: number;
}

/** The vault id of the encryption source. */
export interface SourceVault {
  readonly id?: string;
}

/** Key Vault key URL and vault id of the key encryption key. */
export interface KeyVaultAndKeyReference {
  readonly keyUrl: string;
  readonly sourceVault: SourceVault;
}

/** Key Vault secret URL and vault id of the encryption key. */
export interface KeyVaultAndSecretReference {
  readonly secretUrl: string;
  readonly sourceVault: SourceVault;
}

/** Encryption settings for a disk or snapshot. */
export interface EncryptionSettings {
  readonly diskEncryptionKey?: KeyVaultAndSecretReference;
  readonly enabled?: boolean;
  readonly keyEncryptionKey?: KeyVaultAndKeyReference;
}

/** The operating system type. */
export type OperatingSystemTypes = "Windows" | "Linux";

/** The disks sku name. */
export type DiskStorageAccountTypes = "Standard_LRS" | "Premium_LRS" | "StandardSSD_LRS" | "UltraSSD_LRS";

/** The snapshots sku name. */
export type SnapshotStorageAccountTypes = "Standard_LRS" | "Premium_LRS" | "Standard_ZRS";

/** Disk resource properties. */
export interface DiskProperties {
  readonly creationData: CreationData;
  readonly diskIOPSReadWrite?: number;
  readonly diskMBpsReadWrite?: number;
  readonly diskSizeGB?: number;
  readonly encryptionSettings?: EncryptionSettings;
  readonly osType?: OperatingSystemTypes;
  readonly provisioningState?: string;
  readonly timeCreated?: string;
}

/** The disks sku. */
export interface DiskSku {
  readonly name?: DiskStorageAccountTypes;
  readonly tier?: string;
}

/** Disk resource. */
export interface Disk extends Resource {
  readonly managedBy?: string;
  readonly properties?: DiskProperties;
  readonly sku?: DiskSku;
  readonly zones?: readonly string[];
}

/** Disk update properties. */
export interface DiskUpdateProperties {
  readonly diskIOPSReadWrite?: number;
  readonly diskMBpsReadWrite?: number;
  readonly diskSizeGB?: number;
  readonly encryptionSettings?: EncryptionSettings;
  readonly osType?: OperatingSystemTypes;
}

/** Disk update resource. */
export interface DiskUpdate {
  readonly properties?: DiskUpdateProperties;
  readonly sku?: DiskSku;
  readonly tags?: Readonly<Record<string, string>>;
}

/** The List Disks operation response. */
export interface DiskList {
  readonly nextLink?: string;
  readonly value: readonly Disk[];
}

/** Snapshot resource properties. */
export interface SnapshotProperties {
  readonly creationData: CreationData;
  readonly diskSizeGB?: number;
  readonly encryptionSettings?: EncryptionSettings;
  readonly osType?: OperatingSystemTypes;
  readonly provisioningState?: string;
  readonly timeCreated?: string;
}

/** The snapshots sku. */
export interface SnapshotSku {
  readonly name?: SnapshotStorageAccountTypes;
  readonly tier?: string;
}

/** Snapshot resource. */
export interface Snapshot extends Resource {
  readonly managedBy?: string;
  readonly properties?: SnapshotProperties;
  readonly sku?: SnapshotSku;
}

/** Snapshot update properties. */
export interface SnapshotUpdateProperties {
  readonly diskSizeGB?: number;
  readonly encryptionSettings?: EncryptionSettings;
  readonly osType?: OperatingSystemTypes;
}

/** Snapshot update resource. */
export interface SnapshotUpdate {
  readonly properties?: SnapshotUpdateProperties;
  readonly sku?: SnapshotSku;
  readonly tags?: Readonly<Record<string, string>>;
}

/** The List Snapshots operation response. */
export interface SnapshotList {
  readonly nextLink?: string;
  readonly value: readonly Snapshot[];
}

/** The access level of a granted SAS uri. */
export type AccessLevel = "None" | "Read";

/** Data used for requesting a SAS. */
export interface GrantAccessData {
  readonly access: AccessLevel;
  readonly durationInSeconds: number;
}

/** A disk access SAS uri. */
export interface AccessUri {
  readonly accessSAS?: string;
}

/** Accepted response of an asynchronous long-running operation. */
export interface LongRunningOperationResult {
  readonly status: number;
  readonly location?: string;
  readonly retryAfter?: string;
}

/** Constructor options for {@link DiskClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-06-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2018-06-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly body?: unknown;
  readonly signal?: AbortSignal;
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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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

function acceptedResult(result: RawResult): LongRunningOperationResult {
  const location = result.headers.get("Location");
  const retryAfter = result.headers.get("Retry-After");
  return {
    status: result.status,
    ...(location === null ? {} : { location }),
    ...(retryAfter === null ? {} : { retryAfter }),
  };
}

/**
 * Typed client for the Azure Compute Disk Resource Provider.
 *
 * @example
 * const client = new DiskClient({ token: process.env.AZURE_TOKEN });
 * const disks = await client.listDisks("11111111-2222-3333-4444-555555555555");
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

  /** Build a same-origin URL for a known endpoint path. */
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks` - lists all disks in a subscription. */
  async listDisks(subscriptionId: string, options: RequestOptions = {}): Promise<DiskList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks", {
      subscriptionId,
    });
    return this.send<DiskList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/snapshots` - lists all snapshots in a subscription. */
  async listSnapshots(subscriptionId: string, options: RequestOptions = {}): Promise<SnapshotList> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Compute/snapshots", {
      subscriptionId,
    });
    return this.send<SnapshotList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks`. */
  async listDisksByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<DiskList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks",
      { subscriptionId, resourceGroupName }
    );
    return this.send<DiskList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}`. */
  async getDisk(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    options: RequestOptions = {}
  ): Promise<Disk> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
      { subscriptionId, resourceGroupName, diskName }
    );
    return this.send<Disk>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}`. */
  async createOrUpdateDisk(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    body: Disk,
    options: RequestOptions = {}
  ): Promise<Disk> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
      { subscriptionId, resourceGroupName, diskName }
    );
    return this.send<Disk>("PUT", path, { body, signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}`. */
  async updateDisk(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    body: DiskUpdate,
    options: RequestOptions = {}
  ): Promise<Disk> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
      { subscriptionId, resourceGroupName, diskName }
    );
    return this.send<Disk>("PATCH", path, { body, signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}`. */
  async deleteDisk(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    options: RequestOptions = {}
  ): Promise<LongRunningOperationResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
      { subscriptionId, resourceGroupName, diskName }
    );
    return acceptedResult(await this.sendRaw("DELETE", path, { signal: options.signal }));
  }

  /** `POST .../disks/{diskName}/beginGetAccess` - grants access to a disk. */
  async grantDiskAccess(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    body: GrantAccessData,
    options: RequestOptions = {}
  ): Promise<AccessUri | LongRunningOperationResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/beginGetAccess",
      { subscriptionId, resourceGroupName, diskName }
    );
    const result = await this.sendRaw("POST", path, { body, signal: options.signal });
    return result.status === 200 ? (result.data as AccessUri) : acceptedResult(result);
  }

  /** `POST .../disks/{diskName}/endGetAccess` - revokes access to a disk. */
  async revokeDiskAccess(
    subscriptionId: string,
    resourceGroupName: string,
    diskName: string,
    options: RequestOptions = {}
  ): Promise<LongRunningOperationResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/endGetAccess",
      { subscriptionId, resourceGroupName, diskName }
    );
    return acceptedResult(await this.sendRaw("POST", path, { signal: options.signal }));
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots`. */
  async listSnapshotsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<SnapshotList> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots",
      { subscriptionId, resourceGroupName }
    );
    return this.send<SnapshotList>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}`. */
  async getSnapshot(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
      { subscriptionId, resourceGroupName, snapshotName }
    );
    return this.send<Snapshot>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}`. */
  async createOrUpdateSnapshot(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    body: Snapshot,
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
      { subscriptionId, resourceGroupName, snapshotName }
    );
    return this.send<Snapshot>("PUT", path, { body, signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}`. */
  async updateSnapshot(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    body: SnapshotUpdate,
    options: RequestOptions = {}
  ): Promise<Snapshot> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
      { subscriptionId, resourceGroupName, snapshotName }
    );
    return this.send<Snapshot>("PATCH", path, { body, signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}`. */
  async deleteSnapshot(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    options: RequestOptions = {}
  ): Promise<LongRunningOperationResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
      { subscriptionId, resourceGroupName, snapshotName }
    );
    return acceptedResult(await this.sendRaw("DELETE", path, { signal: options.signal }));
  }

  /** `POST .../snapshots/{snapshotName}/beginGetAccess` - grants access to a snapshot. */
  async grantSnapshotAccess(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    body: GrantAccessData,
    options: RequestOptions = {}
  ): Promise<AccessUri | LongRunningOperationResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}/beginGetAccess",
      { subscriptionId, resourceGroupName, snapshotName }
    );
    const result = await this.sendRaw("POST", path, { body, signal: options.signal });
    return result.status === 200 ? (result.data as AccessUri) : acceptedResult(result);
  }

  /** `POST .../snapshots/{snapshotName}/endGetAccess` - revokes access to a snapshot. */
  async revokeSnapshotAccess(
    subscriptionId: string,
    resourceGroupName: string,
    snapshotName: string,
    options: RequestOptions = {}
  ): Promise<LongRunningOperationResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}/endGetAccess",
      { subscriptionId, resourceGroupName, snapshotName }
    );
    return acceptedResult(await this.sendRaw("POST", path, { signal: options.signal }));
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new DiskClient(options)`. */
export function createClient(options: ClientOptions = {}): DiskClient {
  return new DiskClient(options);
}
