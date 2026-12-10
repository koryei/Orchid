/**
 * Zero-dependency TypeScript SDK for the Azure Recovery Services Backup client
 * (`apisguru-apis-azure.com-recoveryservices-backup-2016-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const VAULT_BASE =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.RecoveryServices/vaults/{vaultName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${VAULT_BASE}/backupconfig/vaultconfig`,
    operationId: "BackupVaultConfigs_Get",
  },
  {
    method: "PATCH",
    path: `${VAULT_BASE}/backupconfig/vaultconfig`,
    operationId: "BackupVaultConfigs_Update",
  },
  {
    method: "GET",
    path: `${VAULT_BASE}/backupstorageconfig/vaultstorageconfig`,
    operationId: "BackupStorageConfigs_Get",
  },
  {
    method: "PATCH",
    path: `${VAULT_BASE}/backupstorageconfig/vaultstorageconfig`,
    operationId: "BackupStorageConfigs_Update",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Storage redundancy reported by the vault storage config. */
export type StorageType = "Invalid" | "GeoRedundant" | "LocallyRedundant";

/** Lock state of the vault storage type. */
export type StorageTypeState = "Invalid" | "Locked" | "Unlocked";

/** Enabled/disabled state of the vault enhanced security setting. */
export type EnhancedSecurityState = "Invalid" | "Enabled" | "Disabled";

/** Common ARM resource envelope fields. */
export interface ArmResource {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Properties of the backup vault config. */
export interface BackupVaultConfigProperties {
  readonly enhancedSecurityState?: EnhancedSecurityState;
  readonly storageType?: StorageType;
  readonly storageTypeState?: StorageTypeState;
}

/** Backup vault config details. */
export interface BackupVaultConfig extends ArmResource {
  readonly properties?: BackupVaultConfigProperties;
}

/** Properties of the backup storage config. */
export interface BackupStorageConfigProperties {
  readonly storageModelType?: StorageType;
  readonly storageType?: StorageType;
  readonly storageTypeState?: StorageTypeState;
}

/** The backup storage config. */
export interface BackupStorageConfig extends ArmResource {
  readonly properties?: BackupStorageConfigProperties;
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

/** Path (and optional query) parameters shared by every vault operation. */
export interface VaultParams {
  subscriptionId: string;
  resourceGroupName: string;
  vaultName: string;
  apiVersion?: string;
}

/** Options accepted by `BackupVaultConfigs_Update`. */
export interface BackupVaultConfigUpdateParams extends VaultParams {
  body: BackupVaultConfig;
}

/** Options accepted by `BackupStorageConfigs_Update`. */
export interface BackupStorageConfigUpdateParams extends VaultParams {
  body: BackupStorageConfig;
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
const DEFAULT_API_VERSION = "2016-12-01";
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

/**
 * Typed client for the Azure Recovery Services Backup Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const config = await client.backupVaultConfigsGet({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   vaultName: "vault",
 * });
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

  /**
   * `GET .../backupconfig/vaultconfig` — fetches the vault config of the
   * Recovery Services vault.
   */
  async backupVaultConfigsGet(
    params: VaultParams,
    options: RequestOptions = {}
  ): Promise<BackupVaultConfig> {
    return this.request<BackupVaultConfig>(
      "GET",
      this.vaultPath(params, "backupconfig/vaultconfig"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `PATCH .../backupconfig/vaultconfig` — updates the vault config model type
   * (enhanced security state, storage type).
   */
  async backupVaultConfigsUpdate(
    params: BackupVaultConfigUpdateParams,
    options: RequestOptions = {}
  ): Promise<BackupVaultConfig> {
    return this.request<BackupVaultConfig>(
      "PATCH",
      this.vaultPath(params, "backupconfig/vaultconfig"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `GET .../backupstorageconfig/vaultstorageconfig` — fetches the resource
   * storage config of the Recovery Services vault.
   */
  async backupStorageConfigsGet(
    params: VaultParams,
    options: RequestOptions = {}
  ): Promise<BackupStorageConfig> {
    return this.request<BackupStorageConfig>(
      "GET",
      this.vaultPath(params, "backupstorageconfig/vaultstorageconfig"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `PATCH .../backupstorageconfig/vaultstorageconfig` — updates the vault
   * storage model type. Responds `204 No Content` on success.
   */
  async backupStorageConfigsUpdate(
    params: BackupStorageConfigUpdateParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "PATCH",
      this.vaultPath(params, "backupstorageconfig/vaultstorageconfig"),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private vaultPath(params: VaultParams, suffix: string): string {
    return (
      `/Subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.RecoveryServices" +
      `/vaults/${encodeSegment(params.vaultName, "vaultName")}` +
      `/${suffix}`
    );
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
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
