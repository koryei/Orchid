/**
 * Zero-dependency TypeScript SDK for the Azure Key Vault Management API
 * (`apisguru-apis-azure.com-keyvault-2016-10-01-swagger`).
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
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/checkNameAvailability",
    operationId: "Vaults_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/deletedVaults",
    operationId: "Vaults_ListDeleted",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/locations/{location}/deletedVaults/{vaultName}",
    operationId: "Vaults_GetDeleted",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/locations/{location}/deletedVaults/{vaultName}/purge",
    operationId: "Vaults_PurgeDeleted",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/vaults",
    operationId: "Vaults_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults",
    operationId: "Vaults_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
    operationId: "Vaults_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
    operationId: "Vaults_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
    operationId: "Vaults_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
    operationId: "Vaults_CreateOrUpdate",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/accessPolicies/{operationKind}",
    operationId: "Vaults_UpdateAccessPolicy",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resources",
    operationId: "Vaults_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Access policy update kind accepted by `Vaults_UpdateAccessPolicy`. */
export type AccessPolicyUpdateKind = "add" | "replace" | "remove";

/** SKU family of a key vault. */
export type SkuFamily = "A";

/** SKU tier of a key vault. */
export type SkuName = "standard" | "premium";

/** Vault create mode. */
export type CreateMode = "recover" | "default";

/** Permissions an identity has for keys, secrets, certificates and storage. */
export interface Permissions {
  readonly certificates?: readonly string[];
  readonly keys?: readonly string[];
  readonly secrets?: readonly string[];
  readonly storage?: readonly string[];
}

/** An identity that has access to the key vault. */
export interface AccessPolicyEntry {
  readonly applicationId?: string;
  readonly objectId: string;
  readonly permissions: Permissions;
  readonly tenantId: string;
}

/** SKU details. */
export interface Sku {
  readonly family: SkuFamily;
  readonly name: SkuName;
}

/** Key Vault resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Properties of a key vault. */
export interface VaultProperties {
  readonly accessPolicies?: readonly AccessPolicyEntry[];
  readonly createMode?: CreateMode;
  readonly enablePurgeProtection?: boolean;
  readonly enableSoftDelete?: boolean;
  readonly enabledForDeployment?: boolean;
  readonly enabledForDiskEncryption?: boolean;
  readonly enabledForTemplateDeployment?: boolean;
  readonly sku: Sku;
  readonly tenantId: string;
  readonly vaultUri?: string;
}

/** Resource information with extended details. */
export interface Vault extends Resource {
  readonly properties: VaultProperties;
}

/** Properties used when patching a vault. */
export interface VaultPatchProperties {
  readonly accessPolicies?: readonly AccessPolicyEntry[];
  readonly createMode?: CreateMode;
  readonly enablePurgeProtection?: boolean;
  readonly enableSoftDelete?: boolean;
  readonly enabledForDeployment?: boolean;
  readonly enabledForDiskEncryption?: boolean;
  readonly enabledForTemplateDeployment?: boolean;
  readonly sku?: Sku;
  readonly tenantId?: string;
}

/** Parameters for patching a vault. */
export interface VaultPatchParameters {
  readonly properties?: VaultPatchProperties;
  readonly tags?: Record<string, string>;
}

/** Parameters for creating or updating a vault. */
export interface VaultCreateOrUpdateParameters {
  readonly location: string;
  readonly properties: VaultProperties;
  readonly tags?: Record<string, string>;
}

/** Properties of a vault access policy. */
export interface VaultAccessPolicyProperties {
  readonly accessPolicies: readonly AccessPolicyEntry[];
}

/** Parameters for updating the access policy in a vault. */
export interface VaultAccessPolicyParameters {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties: VaultAccessPolicyProperties;
  readonly type?: string;
}

/** Parameters used to check the availability of a vault name. */
export interface VaultCheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: "Microsoft.KeyVault/vaults";
}

/** Reason a vault name could not be used. */
export type CheckNameAvailabilityReason = "AccountNameInvalid" | "AlreadyExists";

/** Result of the check name availability operation. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: CheckNameAvailabilityReason;
}

/** Deleted vault information with extended details. */
export interface DeletedVaultProperties {
  readonly deletionDate?: string;
  readonly location?: string;
  readonly scheduledPurgeDate?: string;
  readonly tags?: Record<string, string>;
  readonly vaultId?: string;
}

/** A soft-deleted key vault. */
export interface DeletedVault {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: DeletedVaultProperties;
  readonly type?: string;
}

/** List of deleted vaults. */
export interface DeletedVaultListResult {
  readonly nextLink?: string;
  readonly value?: readonly DeletedVault[];
}

/** List of vaults. */
export interface VaultListResult {
  readonly nextLink?: string;
  readonly value?: readonly Vault[];
}

/** List of vault resources. */
export interface ResourceListResult {
  readonly nextLink?: string;
  readonly value?: readonly Resource[];
}

/** Constructor options for {@link KeyVaultClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure AD bearer token sent as the `Authorization` header. */
  token?: string;
  /** `api-version` query value, defaults to `2016-10-01`. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
const DEFAULT_API_VERSION = "2016-10-01";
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

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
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

/**
 * Typed client for the Azure Key Vault Management API.
 *
 * @example
 * const client = new KeyVaultClient({ token: process.env.AZURE_TOKEN });
 * const vaults = await client.listVaultsBySubscription("00000000-0000-0000-0000-000000000000");
 */
export class KeyVaultClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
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
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/checkNameAvailability` */
  async checkNameAvailability(
    subscriptionId: string,
    body: VaultCheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request<CheckNameAvailabilityResult>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/checkNameAvailability",
      { subscriptionId },
      {},
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/deletedVaults` */
  async listDeletedVaults(subscriptionId: string, options: RequestOptions = {}): Promise<DeletedVaultListResult> {
    return this.request<DeletedVaultListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/deletedVaults",
      { subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/locations/{location}/deletedVaults/{vaultName}` */
  async getDeletedVault(
    subscriptionId: string,
    location: string,
    vaultName: string,
    options: RequestOptions = {}
  ): Promise<DeletedVault> {
    return this.request<DeletedVault>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/locations/{location}/deletedVaults/{vaultName}",
      { subscriptionId, location, vaultName },
      {},
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/locations/{location}/deletedVaults/{vaultName}/purge` */
  async purgeDeletedVault(
    subscriptionId: string,
    location: string,
    vaultName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/locations/{location}/deletedVaults/{vaultName}/purge",
      { subscriptionId, location, vaultName },
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/vaults` */
  async listVaultsBySubscription(
    subscriptionId: string,
    top?: number,
    options: RequestOptions = {}
  ): Promise<VaultListResult> {
    return this.request<VaultListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/vaults",
      { subscriptionId },
      { $top: top },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults` */
  async listVaultsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    top?: number,
    options: RequestOptions = {}
  ): Promise<VaultListResult> {
    return this.request<VaultListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults",
      { subscriptionId, resourceGroupName },
      { $top: top },
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}` */
  async deleteVault(
    subscriptionId: string,
    resourceGroupName: string,
    vaultName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      { subscriptionId, resourceGroupName, vaultName },
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}` */
  async getVault(
    subscriptionId: string,
    resourceGroupName: string,
    vaultName: string,
    options: RequestOptions = {}
  ): Promise<Vault> {
    return this.request<Vault>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      { subscriptionId, resourceGroupName, vaultName },
      {},
      undefined,
      options
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}` */
  async updateVault(
    subscriptionId: string,
    resourceGroupName: string,
    vaultName: string,
    body: VaultPatchParameters,
    options: RequestOptions = {}
  ): Promise<Vault> {
    return this.request<Vault>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      { subscriptionId, resourceGroupName, vaultName },
      {},
      body,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}` */
  async createOrUpdateVault(
    subscriptionId: string,
    resourceGroupName: string,
    vaultName: string,
    body: VaultCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Vault> {
    return this.request<Vault>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      { subscriptionId, resourceGroupName, vaultName },
      {},
      body,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/accessPolicies/{operationKind}` */
  async updateAccessPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    vaultName: string,
    operationKind: AccessPolicyUpdateKind,
    body: VaultAccessPolicyParameters,
    options: RequestOptions = {}
  ): Promise<VaultAccessPolicyParameters> {
    return this.request<VaultAccessPolicyParameters>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/accessPolicies/{operationKind}",
      { subscriptionId, resourceGroupName, vaultName, operationKind },
      {},
      body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resources` */
  async listResources(
    subscriptionId: string,
    filter: string,
    top?: number,
    apiVersion?: string,
    options: RequestOptions = {}
  ): Promise<ResourceListResult> {
    return this.request<ResourceListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resources",
      { subscriptionId },
      { $filter: filter, $top: top, "api-version": apiVersion ?? "2015-11-01" },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(fillPath(pathTemplate, pathParams), query);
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new KeyVaultClient(options)`. */
export function createClient(options: ClientOptions = {}): KeyVaultClient {
  return new KeyVaultClient(options);
}
