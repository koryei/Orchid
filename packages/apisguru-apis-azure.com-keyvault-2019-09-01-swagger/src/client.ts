/**
 * Zero-dependency TypeScript SDK for the Azure Key Vault management API
 * (`apisguru-apis-azure.com-keyvault-2019-09-01-swagger`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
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
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_Put",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateLinkResources",
    operationId: "PrivateLinkResources_ListByVault",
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

/** Constructor options for {@link KeyVaultClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** Management API version sent as `api-version` (default `2019-09-01`). */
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

/** SKU of a key vault. */
export interface Sku {
  family?: "A";
  name: "standard" | "premium";
}

/** Permissions granted to an identity for keys, secrets, certificates and storage. */
export interface Permissions {
  keys?: readonly string[];
  secrets?: readonly string[];
  certificates?: readonly string[];
  storage?: readonly string[];
}

/** An identity that has access to the key vault. */
export interface AccessPolicyEntry {
  tenantId: string;
  objectId: string;
  applicationId?: string;
  permissions: Permissions;
}

/** An IP address rule. */
export interface IpRule {
  value: string;
}

/** A virtual network rule. */
export interface VirtualNetworkRule {
  id: string;
}

/** Network accessibility rules of a vault. */
export interface NetworkRuleSet {
  bypass?: "AzureServices" | "None";
  defaultAction?: "Allow" | "Deny";
  ipRules?: readonly IpRule[];
  virtualNetworkRules?: readonly VirtualNetworkRule[];
}

/** Properties of a private endpoint connection resource. */
export interface PrivateEndpointConnectionProperties {
  privateEndpoint?: { id?: string };
  privateLinkServiceConnectionState?: {
    status?: "Pending" | "Approved" | "Rejected" | "Disconnected";
    description?: string;
    actionRequired?: string;
  };
  provisioningState?: "Succeeded" | "Creating" | "Updating" | "Deleting" | "Failed" | "Disconnected";
}

/** A private endpoint connection item attached to a vault. */
export interface PrivateEndpointConnectionItem {
  properties?: PrivateEndpointConnectionProperties;
}

/** Properties of a key vault. */
export interface VaultProperties {
  tenantId: string;
  sku: Sku;
  accessPolicies?: readonly AccessPolicyEntry[];
  vaultUri?: string;
  enabledForDeployment?: boolean;
  enabledForDiskEncryption?: boolean;
  enabledForTemplateDeployment?: boolean;
  enableSoftDelete?: boolean;
  enablePurgeProtection?: boolean;
  createMode?: "recover" | "default";
  networkAcls?: NetworkRuleSet;
  privateEndpointConnections?: readonly PrivateEndpointConnectionItem[];
}

/** Patchable subset of {@link VaultProperties}. */
export type VaultPatchProperties = Partial<VaultProperties>;

/** Resource information with extended details. */
export interface Vault {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  properties: VaultProperties;
}

/** Properties of a deleted vault. */
export interface DeletedVaultProperties {
  vaultId?: string;
  location?: string;
  deletionDate?: string;
  scheduledPurgeDate?: string;
  tags?: Record<string, string>;
}

/** Deleted vault information. */
export interface DeletedVault {
  id?: string;
  name?: string;
  type?: string;
  properties?: DeletedVaultProperties;
}

/** List of deleted vaults. */
export interface DeletedVaultListResult {
  value?: readonly DeletedVault[];
  nextLink?: string;
}

/** List of vaults. */
export interface VaultListResult {
  value?: readonly Vault[];
  nextLink?: string;
}

/** A generic Azure resource. */
export interface Resource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

/** List of vault resources. */
export interface ResourceListResult {
  value?: readonly Resource[];
  nextLink?: string;
}

/** Result of the vault name availability check. */
export interface CheckNameAvailabilityResult {
  nameAvailable?: boolean;
  reason?: "AccountNameInvalid" | "AlreadyExists";
  message?: string;
}

/** Private endpoint connection resource. */
export interface PrivateEndpointConnection extends Resource {
  properties?: PrivateEndpointConnectionProperties;
}

/** Properties of a private link resource. */
export interface PrivateLinkResourceProperties {
  groupId?: string;
  requiredMembers?: readonly string[];
  requiredZoneNames?: readonly string[];
}

/** A private link resource. */
export interface PrivateLinkResource extends Resource {
  properties?: PrivateLinkResourceProperties;
}

/** A list of private link resources. */
export interface PrivateLinkResourceListResult {
  value?: readonly PrivateLinkResource[];
}

/** Parameters used to check the availability of a vault name. */
export interface VaultCheckNameAvailabilityParameters {
  name: string;
  type: "Microsoft.KeyVault/vaults";
}

/** Parameters for creating or updating a vault. */
export interface VaultCreateOrUpdateParameters {
  location: string;
  properties: VaultProperties;
  tags?: Record<string, string>;
}

/** Parameters for patching a vault. */
export interface VaultPatchParameters {
  properties?: VaultPatchProperties;
  tags?: Record<string, string>;
}

/** Properties of the vault access policy. */
export interface VaultAccessPolicyProperties {
  accessPolicies: readonly AccessPolicyEntry[];
}

/** Parameters for updating the access policy in a vault. */
export interface VaultAccessPolicyParameters {
  properties: VaultAccessPolicyProperties;
}

/** Operation kind of an access policy update. */
export type AccessPolicyUpdateKind = "add" | "replace" | "remove";

/** Optional paging parameters for list operations. */
export interface PageParams {
  top?: number;
}

/** Parameters of the subscription-wide resource list. */
export interface ListResourcesParams {
  filter: string;
  top?: number;
  apiVersion?: string;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-09-01";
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

/** Internal request descriptor shared by every SDK method. */
interface RequestSpec {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

/**
 * Typed client for the Azure Key Vault management API.
 *
 * @example
 * const client = new KeyVaultClient({ headers: { authorization: `Bearer ${token}` } });
 * const vaults = await client.listVaultsByResourceGroup(subscriptionId, "sample-group");
 */
export class KeyVaultClient {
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const path = pathTemplate.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match: string, key: string): string => {
      const value = pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
    if (/[{}]/.test(path)) {
      throw new Error(`Unresolved path parameter in ${path}`);
    }
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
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
      { pathParams: { subscriptionId }, body },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/deletedVaults` */
  async listDeletedVaults(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<DeletedVaultListResult> {
    return this.request<DeletedVaultListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/deletedVaults",
      { pathParams: { subscriptionId } },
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
      { pathParams: { subscriptionId, location, vaultName } },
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
    return this.request<void>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/locations/{location}/deletedVaults/{vaultName}/purge",
      { pathParams: { subscriptionId, location, vaultName } },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/vaults` */
  async listVaultsBySubscription(
    subscriptionId: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<VaultListResult> {
    return this.request<VaultListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/vaults",
      { pathParams: { subscriptionId }, query: { "$top": params.top } },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults` */
  async listVaultsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<VaultListResult> {
    return this.request<VaultListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults",
      { pathParams: { subscriptionId, resourceGroupName }, query: { "$top": params.top } },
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
    return this.request<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      { pathParams: { subscriptionId, resourceGroupName, vaultName } },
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
      { pathParams: { subscriptionId, resourceGroupName, vaultName } },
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
      { pathParams: { subscriptionId, resourceGroupName, vaultName }, body },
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
      { pathParams: { subscriptionId, resourceGroupName, vaultName }, body },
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
      { pathParams: { subscriptionId, resourceGroupName, vaultName, operationKind }, body },
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateEndpointConnections/{privateEndpointConnectionName}` */
  async deletePrivateEndpointConnection(
    subscriptionId: string,
    resourceGroupName: string,
    vaultName: string,
    privateEndpointConnectionName: string,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection | undefined> {
    return this.request<PrivateEndpointConnection | undefined>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateEndpointConnections/{privateEndpointConnectionName}",
      { pathParams: { subscriptionId, resourceGroupName, vaultName, privateEndpointConnectionName } },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateEndpointConnections/{privateEndpointConnectionName}` */
  async getPrivateEndpointConnection(
    subscriptionId: string,
    resourceGroupName: string,
    vaultName: string,
    privateEndpointConnectionName: string,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateEndpointConnections/{privateEndpointConnectionName}",
      { pathParams: { subscriptionId, resourceGroupName, vaultName, privateEndpointConnectionName } },
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateEndpointConnections/{privateEndpointConnectionName}` */
  async putPrivateEndpointConnection(
    subscriptionId: string,
    resourceGroupName: string,
    vaultName: string,
    privateEndpointConnectionName: string,
    body: PrivateEndpointConnection,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    return this.request<PrivateEndpointConnection>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateEndpointConnections/{privateEndpointConnectionName}",
      {
        pathParams: { subscriptionId, resourceGroupName, vaultName, privateEndpointConnectionName },
        body,
      },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateLinkResources` */
  async listPrivateLinkResources(
    subscriptionId: string,
    resourceGroupName: string,
    vaultName: string,
    options: RequestOptions = {}
  ): Promise<PrivateLinkResourceListResult> {
    return this.request<PrivateLinkResourceListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateLinkResources",
      { pathParams: { subscriptionId, resourceGroupName, vaultName } },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resources` */
  async listResources(
    subscriptionId: string,
    params: ListResourcesParams,
    options: RequestOptions = {}
  ): Promise<ResourceListResult> {
    return this.request<ResourceListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resources",
      {
        pathParams: { subscriptionId },
        query: {
          "$filter": params.filter,
          "$top": params.top,
          "api-version": params.apiVersion ?? "2015-11-01",
        },
      },
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    spec: RequestSpec,
    options: RequestOptions
  ): Promise<T> {
    const query: Record<string, QueryValue> = { "api-version": this.apiVersion, ...spec.query };
    const url = this.buildUrl(pathTemplate, spec.pathParams, query);
    const payload = spec.body === undefined ? undefined : JSON.stringify(spec.body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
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
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed
        );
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
