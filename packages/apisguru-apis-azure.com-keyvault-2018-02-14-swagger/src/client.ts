/**
 * Zero-dependency TypeScript SDK for the Azure Key Vault Management API
 * (`apisguru-apis-azure.com-keyvault-2018-02-14-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const PROVIDER = `${SUBSCRIPTIONS}/providers/Microsoft.KeyVault`;
const VAULT_COLLECTION = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults`;
const VAULT_NAME = `${VAULT_COLLECTION}/{vaultName}`;
const DELETED_VAULT_NAME = `${PROVIDER}/locations/{location}/deletedVaults/{vaultName}`;

/** 100% of the operations defined in the Key Vault OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: `${PROVIDER}/checkNameAvailability`,
    operationId: "Vaults_CheckNameAvailability",
  },
  { method: "GET", path: `${PROVIDER}/deletedVaults`, operationId: "Vaults_ListDeleted" },
  { method: "GET", path: DELETED_VAULT_NAME, operationId: "Vaults_GetDeleted" },
  { method: "POST", path: `${DELETED_VAULT_NAME}/purge`, operationId: "Vaults_PurgeDeleted" },
  { method: "GET", path: `${PROVIDER}/vaults`, operationId: "Vaults_ListBySubscription" },
  { method: "GET", path: VAULT_COLLECTION, operationId: "Vaults_ListByResourceGroup" },
  { method: "DELETE", path: VAULT_NAME, operationId: "Vaults_Delete" },
  { method: "GET", path: VAULT_NAME, operationId: "Vaults_Get" },
  { method: "PATCH", path: VAULT_NAME, operationId: "Vaults_Update" },
  { method: "PUT", path: VAULT_NAME, operationId: "Vaults_CreateOrUpdate" },
  {
    method: "PUT",
    path: `${VAULT_NAME}/accessPolicies/{operationKind}`,
    operationId: "Vaults_UpdateAccessPolicy",
  },
  { method: "GET", path: `${SUBSCRIPTIONS}/resources`, operationId: "Vaults_List" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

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
  readonly family: "A";
  readonly name: "standard" | "premium";
}

/** A rule governing accessibility from a specific IP address or range. */
export interface IPRule {
  readonly value: string;
}

/** A rule governing accessibility from a specific virtual network. */
export interface VirtualNetworkRule {
  readonly id: string;
}

/** A set of rules governing the network accessibility of a vault. */
export interface NetworkRuleSet {
  readonly bypass?: "AzureServices" | "None";
  readonly defaultAction?: "Allow" | "Deny";
  readonly ipRules?: readonly IPRule[];
  readonly virtualNetworkRules?: readonly VirtualNetworkRule[];
}

/** Key Vault resource. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Properties of the vault. */
export interface VaultProperties {
  readonly accessPolicies?: readonly AccessPolicyEntry[];
  readonly createMode?: "recover" | "default";
  readonly enablePurgeProtection?: boolean;
  readonly enableSoftDelete?: boolean;
  readonly enabledForDeployment?: boolean;
  readonly enabledForDiskEncryption?: boolean;
  readonly enabledForTemplateDeployment?: boolean;
  readonly networkAcls?: NetworkRuleSet;
  readonly sku: Sku;
  readonly tenantId: string;
  readonly vaultUri?: string;
}

/** Properties of the vault used by patch operations. */
export interface VaultPatchProperties {
  readonly accessPolicies?: readonly AccessPolicyEntry[];
  readonly createMode?: "recover" | "default";
  readonly enablePurgeProtection?: boolean;
  readonly enableSoftDelete?: boolean;
  readonly enabledForDeployment?: boolean;
  readonly enabledForDiskEncryption?: boolean;
  readonly enabledForTemplateDeployment?: boolean;
  readonly networkAcls?: NetworkRuleSet;
  readonly sku?: Sku;
  readonly tenantId?: string;
}

/** Resource information with extended details. */
export interface Vault extends Resource {
  readonly properties: VaultProperties;
}

/** List of vaults. */
export interface VaultListResult {
  readonly nextLink?: string;
  readonly value?: readonly Vault[];
}

/** Parameters for creating or updating a vault. */
export interface VaultCreateOrUpdateParameters {
  readonly location: string;
  readonly properties: VaultProperties;
  readonly tags?: Record<string, string>;
}

/** Parameters for patching a vault. */
export interface VaultPatchParameters {
  readonly properties?: VaultPatchProperties;
  readonly tags?: Record<string, string>;
}

/** Properties of the vault access policy. */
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

/** The parameters used to check the availability of the vault name. */
export interface VaultCheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: "Microsoft.KeyVault/vaults";
}

/** The CheckNameAvailability operation response. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: "AccountNameInvalid" | "AlreadyExists";
}

/** Properties of the deleted vault. */
export interface DeletedVaultProperties {
  readonly deletionDate?: string;
  readonly location?: string;
  readonly scheduledPurgeDate?: string;
  readonly tags?: Record<string, string>;
  readonly vaultId?: string;
}

/** Deleted vault information with extended details. */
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

/** List of vault resources. */
export interface ResourceListResult {
  readonly nextLink?: string;
  readonly value?: readonly Resource[];
}

/** Name of an operation applied to a vault access policy. */
export type AccessPolicyUpdateKind = "add" | "replace" | "remove";

/** Constructor options for {@link KeyVaultClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI `servers[0].url`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-02-14`. */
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

/** Options accepted by list operations. */
export interface ListOptions extends RequestOptions {
  /** Maximum number of results to return (`$top`). */
  readonly top?: number;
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
const DEFAULT_API_VERSION = "2018-02-14";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

type PathParams = Record<string, string>;

interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function expand(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function sanitizeHeader(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value: ${name}`);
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
 * Typed zero-dependency client for the Azure Key Vault Management API.
 *
 * @example
 * const client = new KeyVaultClient({ token: process.env.AZURE_TOKEN });
 * const vaults = await client.listVaultsBySubscription("00000000-0000-0000-0000-000000000000");
 */
export class KeyVaultClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly extraHeaders: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.extraHeaders = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST .../checkNameAvailability` - checks the vault name is valid and unused. */
  async checkNameAvailability(
    subscriptionId: string,
    parameters: VaultCheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.send<CheckNameAvailabilityResult>(
      "POST",
      expand(`${PROVIDER}/checkNameAvailability`, { subscriptionId }),
      { body: parameters, signal: options.signal }
    );
  }

  /** `GET .../deletedVaults` - lists the soft-deleted vaults in a subscription. */
  async listDeletedVaults(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<DeletedVaultListResult> {
    return this.send<DeletedVaultListResult>("GET", expand(`${PROVIDER}/deletedVaults`, { subscriptionId }), {
      signal: options.signal,
    });
  }

  /** `GET .../locations/{location}/deletedVaults/{vaultName}` - gets a deleted vault. */
  async getDeletedVault(
    subscriptionId: string,
    location: string,
    vaultName: string,
    options: RequestOptions = {}
  ): Promise<DeletedVault> {
    return this.send<DeletedVault>("GET", expand(DELETED_VAULT_NAME, { subscriptionId, location, vaultName }), {
      signal: options.signal,
    });
  }

  /** `POST .../locations/{location}/deletedVaults/{vaultName}/purge` - purges a deleted vault. */
  async purgeDeletedVault(
    subscriptionId: string,
    location: string,
    vaultName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<unknown>("POST", expand(`${DELETED_VAULT_NAME}/purge`, { subscriptionId, location, vaultName }), {
      signal: options.signal,
    });
  }

  /** `GET .../providers/Microsoft.KeyVault/vaults` - lists vaults in a subscription. */
  async listVaultsBySubscription(
    subscriptionId: string,
    options: ListOptions = {}
  ): Promise<VaultListResult> {
    return this.send<VaultListResult>("GET", expand(`${PROVIDER}/vaults`, { subscriptionId }), {
      query: { $top: options.top },
      signal: options.signal,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../vaults` - lists vaults in a resource group. */
  async listVaultsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: ListOptions = {}
  ): Promise<VaultListResult> {
    return this.send<VaultListResult>("GET", expand(VAULT_COLLECTION, { subscriptionId, resourceGroupName }), {
      query: { $top: options.top },
      signal: options.signal,
    });
  }

  /** `GET .../vaults/{vaultName}` - gets the specified vault. */
  async getVault(
    subscriptionId: string,
    resourceGroupName: string,
    vaultName: string,
    options: RequestOptions = {}
  ): Promise<Vault> {
    return this.send<Vault>("GET", expand(VAULT_NAME, { subscriptionId, resourceGroupName, vaultName }), {
      signal: options.signal,
    });
  }

  /** `PUT .../vaults/{vaultName}` - creates or updates a vault. */
  async createOrUpdateVault(
    subscriptionId: string,
    resourceGroupName: string,
    vaultName: string,
    parameters: VaultCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Vault> {
    return this.send<Vault>("PUT", expand(VAULT_NAME, { subscriptionId, resourceGroupName, vaultName }), {
      body: parameters,
      signal: options.signal,
    });
  }

  /** `PATCH .../vaults/{vaultName}` - updates a vault. */
  async updateVault(
    subscriptionId: string,
    resourceGroupName: string,
    vaultName: string,
    parameters: VaultPatchParameters,
    options: RequestOptions = {}
  ): Promise<Vault> {
    return this.send<Vault>("PATCH", expand(VAULT_NAME, { subscriptionId, resourceGroupName, vaultName }), {
      body: parameters,
      signal: options.signal,
    });
  }

  /** `DELETE .../vaults/{vaultName}` - deletes the specified vault. */
  async deleteVault(
    subscriptionId: string,
    resourceGroupName: string,
    vaultName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<unknown>("DELETE", expand(VAULT_NAME, { subscriptionId, resourceGroupName, vaultName }), {
      signal: options.signal,
    });
  }

  /** `PUT .../vaults/{vaultName}/accessPolicies/{operationKind}` - updates access policies. */
  async updateAccessPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    vaultName: string,
    operationKind: AccessPolicyUpdateKind,
    parameters: VaultAccessPolicyParameters,
    options: RequestOptions = {}
  ): Promise<VaultAccessPolicyParameters> {
    return this.send<VaultAccessPolicyParameters>(
      "PUT",
      expand(`${VAULT_NAME}/accessPolicies/{operationKind}`, {
        subscriptionId,
        resourceGroupName,
        vaultName,
        operationKind,
      }),
      { body: parameters, signal: options.signal }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resources` - lists vault resources in a subscription. */
  async listResources(
    subscriptionId: string,
    options: ListOptions & { readonly filter?: string; readonly resourceApiVersion?: string } = {}
  ): Promise<ResourceListResult> {
    return this.send<ResourceListResult>("GET", expand(`${SUBSCRIPTIONS}/resources`, { subscriptionId }), {
      query: {
        "api-version": options.resourceApiVersion ?? "2015-11-01",
        $filter: options.filter ?? "resourceType eq 'Microsoft.KeyVault/vaults'",
        $top: options.top,
      },
      signal: options.signal,
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions = {}): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...options.query });
    const body = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; ; attempt += 1) {
      let response: Response;
      try {
        response = await this.attempt(method, url, body, options.signal);
      } catch (error) {
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
        continue;
      }

      const text = await response.text();
      const data = parseBody(text, response.ok);
      if (response.ok) {
        return data as T;
      }
      if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
        await sleep(this.retryDelay(response, attempt));
        continue;
      }
      throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, data);
    }
  }

  private async attempt(
    method: string,
    url: URL,
    body: string | undefined,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const relay = (): void => controller.abort();
    signal?.addEventListener("abort", relay, { once: true });
    try {
      return await this.fetchFn(url, {
        method,
        headers: this.buildHeaders(body !== undefined),
        body,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", relay);
    }
  }

  private buildHeaders(hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.extraHeaders)) {
      headers.set(key, sanitizeHeader(key, value));
    }
    headers.set("Accept", "application/json");
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    if (this.token !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeader("Authorization", this.token)}`);
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new KeyVaultClient(options)`. */
export function createClient(options: ClientOptions = {}): KeyVaultClient {
  return new KeyVaultClient(options);
}
