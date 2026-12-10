/**
 * Zero-dependency TypeScript SDK for the Azure Key Vault Management API
 * (`apisguru-apis-azure.com-keyvault-2018-02-14-preview-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  method: string;
  path: string;
  operationId: string;
}

const CHECK_NAME_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/checkNameAvailability";
const DELETED_VAULTS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/deletedVaults";
const DELETED_VAULT_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/locations/{location}/deletedVaults/{vaultName}";
const PURGE_DELETED_VAULT_PATH = `${DELETED_VAULT_PATH}/purge`;
const VAULTS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/vaults";
const RESOURCE_GROUP_VAULTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults";
const VAULT_PATH = `${RESOURCE_GROUP_VAULTS_PATH}/{vaultName}`;
const ACCESS_POLICY_PATH = `${VAULT_PATH}/accessPolicies/{operationKind}`;
const RESOURCES_PATH = "/subscriptions/{subscriptionId}/resources";

/** 100% of the operations defined in the Key Vault management OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: CHECK_NAME_PATH, operationId: "Vaults_CheckNameAvailability" },
  { method: "GET", path: DELETED_VAULTS_PATH, operationId: "Vaults_ListDeleted" },
  { method: "GET", path: DELETED_VAULT_PATH, operationId: "Vaults_GetDeleted" },
  { method: "POST", path: PURGE_DELETED_VAULT_PATH, operationId: "Vaults_PurgeDeleted" },
  { method: "GET", path: VAULTS_PATH, operationId: "Vaults_ListBySubscription" },
  { method: "GET", path: RESOURCE_GROUP_VAULTS_PATH, operationId: "Vaults_ListByResourceGroup" },
  { method: "DELETE", path: VAULT_PATH, operationId: "Vaults_Delete" },
  { method: "GET", path: VAULT_PATH, operationId: "Vaults_Get" },
  { method: "PATCH", path: VAULT_PATH, operationId: "Vaults_Update" },
  { method: "PUT", path: VAULT_PATH, operationId: "Vaults_CreateOrUpdate" },
  { method: "PUT", path: ACCESS_POLICY_PATH, operationId: "Vaults_UpdateAccessPolicy" },
  { method: "GET", path: RESOURCES_PATH, operationId: "Vaults_List" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Permissions an identity has for keys, secrets, certificates and storage. */
export interface Permissions {
  certificates?: string[];
  keys?: string[];
  secrets?: string[];
  storage?: string[];
}

/** An identity that has access to a key vault. */
export interface AccessPolicyEntry {
  applicationId?: string;
  objectId: string;
  permissions: Permissions;
  tenantId: string;
}

/** SKU details of a vault. */
export interface Sku {
  family: "A";
  name: "standard" | "premium";
}

/** A rule governing accessibility from a specific IP address or range. */
export interface IPRule {
  value: string;
}

/** A rule governing accessibility from a specific virtual network subnet. */
export interface VirtualNetworkRule {
  id: string;
}

/** Network accessibility rules of a vault. */
export interface NetworkRuleSet {
  bypass?: "AzureServices" | "None";
  defaultAction?: "Allow" | "Deny";
  ipRules?: IPRule[];
  virtualNetworkRules?: VirtualNetworkRule[];
}

/** Properties accepted when patching a vault (every field optional). */
export interface VaultPatchProperties {
  accessPolicies?: AccessPolicyEntry[];
  createMode?: "recover" | "default";
  enablePurgeProtection?: boolean;
  enableSoftDelete?: boolean;
  enabledForDeployment?: boolean;
  enabledForDiskEncryption?: boolean;
  enabledForTemplateDeployment?: boolean;
  networkAcls?: NetworkRuleSet;
  sku?: Sku;
  tenantId?: string;
}

/** Properties of a vault. */
export interface VaultProperties extends VaultPatchProperties {
  sku: Sku;
  tenantId: string;
  vaultUri?: string;
}

/** Key Vault resource envelope. */
export interface Resource {
  id?: string;
  location: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

/** Resource information with extended details. */
export interface Vault extends Resource {
  properties: VaultProperties;
}

/** Properties of a soft-deleted vault. */
export interface DeletedVaultProperties {
  deletionDate?: string;
  location?: string;
  scheduledPurgeDate?: string;
  tags?: Record<string, string>;
  vaultId?: string;
}

/** Soft-deleted vault information. */
export interface DeletedVault {
  id?: string;
  name?: string;
  properties?: DeletedVaultProperties;
  type?: string;
}

/** Paged list of vaults. */
export interface VaultListResult {
  nextLink?: string;
  value?: Vault[];
}

/** Paged list of deleted vaults. */
export interface DeletedVaultListResult {
  nextLink?: string;
  value?: DeletedVault[];
}

/** Paged list of generic vault resources. */
export interface ResourceListResult {
  nextLink?: string;
  value?: Resource[];
}

/** Response of the name availability check. */
export interface CheckNameAvailabilityResult {
  message?: string;
  nameAvailable?: boolean;
  reason?: "AccountNameInvalid" | "AlreadyExists";
}

/** Request body of the name availability check. */
export interface VaultCheckNameAvailabilityParameters {
  name: string;
  type: "Microsoft.KeyVault/vaults";
}

/** Request body creating or replacing a vault. */
export interface VaultCreateOrUpdateParameters {
  location: string;
  properties: VaultProperties;
  tags?: Record<string, string>;
}

/** Request body patching a vault. */
export interface VaultPatchParameters {
  properties?: VaultPatchProperties;
  tags?: Record<string, string>;
}

/** Access policy collection carried by the access policy endpoint. */
export interface VaultAccessPolicyProperties {
  accessPolicies: AccessPolicyEntry[];
}

/** Request/response body of the access policy endpoint. */
export interface VaultAccessPolicyParameters {
  id?: string;
  location?: string;
  name?: string;
  properties: VaultAccessPolicyProperties;
  type?: string;
}

/** Kind of access policy mutation performed by the access policy endpoint. */
export type AccessPolicyUpdateKind = "add" | "replace" | "remove";

/** Subscription identifier, defaulted from the client options when omitted. */
export interface SubscriptionParams {
  subscriptionId?: string;
}

/** Maximum number of results to return. */
export interface TopParam {
  top?: number;
}

/** Parameters of `Vaults_CheckNameAvailability`. */
export interface CheckNameAvailabilityParams extends SubscriptionParams {
  body: VaultCheckNameAvailabilityParameters;
}

/** Parameters addressing a soft-deleted vault. */
export interface DeletedVaultParams extends SubscriptionParams {
  location: string;
  vaultName: string;
}

/** Parameters addressing a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters addressing a vault. */
export interface VaultNameParams extends ResourceGroupParams {
  vaultName: string;
}

/** Parameters of `Vaults_ListBySubscription` and `Vaults_ListDeleted`. */
export interface ListVaultsParams extends SubscriptionParams, TopParam {}

/** Parameters of `Vaults_ListByResourceGroup`. */
export interface ListVaultsByResourceGroupParams extends ResourceGroupParams, TopParam {}

/** Parameters of `Vaults_CreateOrUpdate`. */
export interface CreateOrUpdateVaultParams extends VaultNameParams {
  body: VaultCreateOrUpdateParameters;
}

/** Parameters of `Vaults_Update`. */
export interface UpdateVaultParams extends VaultNameParams {
  body: VaultPatchParameters;
}

/** Parameters of `Vaults_UpdateAccessPolicy`. */
export interface UpdateAccessPolicyParams extends VaultNameParams {
  operationKind: AccessPolicyUpdateKind;
  body: VaultAccessPolicyParameters;
}

/** Parameters of `Vaults_List`. */
export interface ListResourcesParams extends SubscriptionParams {
  filter: string;
  top?: number;
  apiVersion?: string;
}

/** Constructor options for {@link KeyVaultClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI `servers[0].url`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2018-02-14-preview`. */
  apiVersion?: string;
  /** Default subscription identifier used by every subscription-scoped call. */
  subscriptionId?: string;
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
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-02-14-preview";
const RESOURCES_API_VERSION = "2015-11-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;
const UNSAFE_PATH_VALUE = /[/\\]|\.\.|[\u0000-\u001F\u007F]/;

interface RawResult {
  status: number;
  data: unknown;
}

interface SendOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

/** Header values must never smuggle a CRLF sequence. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Substitutes `{name}` placeholders, rejecting traversal and control characters. */
function fillPath(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, name: string): string => {
    const value = vars[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const text = String(value);
    if (text.length === 0) {
      throw new Error(`Empty path parameter: ${name}`);
    }
    if (UNSAFE_PATH_VALUE.test(text)) {
      throw new Error(`Unsafe path parameter: ${name}`);
    }
    return encodeURIComponent(text);
  });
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
 * Typed client for the Azure Key Vault Management API.
 *
 * @example
 * const client = new KeyVaultClient({ subscriptionId, token });
 * const vaults = await client.listVaultsBySubscription({ top: 10 });
 */
export class KeyVaultClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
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

  /** Resolves the subscription id from the call, then from the client options. */
  subscription(explicit?: string): string {
    const value = explicit ?? this.subscriptionId;
    if (value === undefined || value.length === 0) {
      throw new Error("subscriptionId is required: pass it to the constructor or the call");
    }
    return value;
  }

  /** `POST .../checkNameAvailability` - checks that a vault name is valid and unused. */
  async checkNameAvailability(
    params: CheckNameAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.request<CheckNameAvailabilityResult>("POST", CHECK_NAME_PATH, {
      pathParams: { subscriptionId: this.subscription(params.subscriptionId) },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET .../deletedVaults` - lists the soft-deleted vaults of a subscription. */
  async listDeletedVaults(
    params: ListVaultsParams = {},
    options: RequestOptions = {}
  ): Promise<DeletedVaultListResult> {
    return this.request<DeletedVaultListResult>("GET", DELETED_VAULTS_PATH, {
      pathParams: { subscriptionId: this.subscription(params.subscriptionId) },
      signal: options.signal,
    });
  }

  /** `GET .../locations/{location}/deletedVaults/{vaultName}` - gets one deleted vault. */
  async getDeletedVault(params: DeletedVaultParams, options: RequestOptions = {}): Promise<DeletedVault> {
    return this.request<DeletedVault>("GET", DELETED_VAULT_PATH, {
      pathParams: {
        subscriptionId: this.subscription(params.subscriptionId),
        location: params.location,
        vaultName: params.vaultName,
      },
      signal: options.signal,
    });
  }

  /** `POST .../deletedVaults/{vaultName}/purge` - permanently deletes a soft-deleted vault. */
  async purgeDeletedVault(params: DeletedVaultParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", PURGE_DELETED_VAULT_PATH, {
      pathParams: {
        subscriptionId: this.subscription(params.subscriptionId),
        location: params.location,
        vaultName: params.vaultName,
      },
      signal: options.signal,
    });
  }

  /** `GET .../providers/Microsoft.KeyVault/vaults` - lists vaults of a subscription. */
  async listVaultsBySubscription(
    params: ListVaultsParams = {},
    options: RequestOptions = {}
  ): Promise<VaultListResult> {
    return this.request<VaultListResult>("GET", VAULTS_PATH, {
      pathParams: { subscriptionId: this.subscription(params.subscriptionId) },
      query: { $top: params.top },
      signal: options.signal,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults`. */
  async listVaultsByResourceGroup(
    params: ListVaultsByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<VaultListResult> {
    return this.request<VaultListResult>("GET", RESOURCE_GROUP_VAULTS_PATH, {
      pathParams: {
        subscriptionId: this.subscription(params.subscriptionId),
        resourceGroupName: params.resourceGroupName,
      },
      query: { $top: params.top },
      signal: options.signal,
    });
  }

  /** `DELETE .../vaults/{vaultName}` - deletes a vault. */
  async deleteVault(params: VaultNameParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", VAULT_PATH, {
      pathParams: this.vaultPathParams(params),
      signal: options.signal,
    });
  }

  /** `GET .../vaults/{vaultName}` - gets a vault. */
  async getVault(params: VaultNameParams, options: RequestOptions = {}): Promise<Vault> {
    return this.request<Vault>("GET", VAULT_PATH, {
      pathParams: this.vaultPathParams(params),
      signal: options.signal,
    });
  }

  /** `PATCH .../vaults/{vaultName}` - updates a vault. */
  async updateVault(params: UpdateVaultParams, options: RequestOptions = {}): Promise<Vault> {
    return this.request<Vault>("PATCH", VAULT_PATH, {
      pathParams: this.vaultPathParams(params),
      body: params.body,
      signal: options.signal,
    });
  }

  /** `PUT .../vaults/{vaultName}` - creates or replaces a vault. */
  async createOrUpdateVault(
    params: CreateOrUpdateVaultParams,
    options: RequestOptions = {}
  ): Promise<Vault> {
    return this.request<Vault>("PUT", VAULT_PATH, {
      pathParams: this.vaultPathParams(params),
      body: params.body,
      signal: options.signal,
    });
  }

  /** `PUT .../vaults/{vaultName}/accessPolicies/{operationKind}` - mutates access policies. */
  async updateAccessPolicy(
    params: UpdateAccessPolicyParams,
    options: RequestOptions = {}
  ): Promise<VaultAccessPolicyParameters> {
    return this.request<VaultAccessPolicyParameters>("PUT", ACCESS_POLICY_PATH, {
      pathParams: { ...this.vaultPathParams(params), operationKind: params.operationKind },
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET .../subscriptions/{subscriptionId}/resources` - lists vault resources. */
  async listVaultResources(
    params: ListResourcesParams,
    options: RequestOptions = {}
  ): Promise<ResourceListResult> {
    return this.request<ResourceListResult>("GET", RESOURCES_PATH, {
      pathParams: { subscriptionId: this.subscription(params.subscriptionId) },
      query: {
        "api-version": params.apiVersion ?? RESOURCES_API_VERSION,
        $filter: params.filter,
        $top: params.top,
      },
      signal: options.signal,
    });
  }

  private vaultPathParams(params: VaultNameParams): Record<string, string> {
    return {
      subscriptionId: this.subscription(params.subscriptionId),
      resourceGroupName: params.resourceGroupName,
      vaultName: params.vaultName,
    };
  }

  private async request<T>(method: string, template: string, options: SendOptions): Promise<T> {
    const path = fillPath(template, options.pathParams ?? {});
    const query: Record<string, QueryValue> = { "api-version": this.apiVersion, ...options.query };
    const result = await this.sendRaw(method, path, {
      query,
      body: options.body,
      signal: options.signal,
    });
    return result.data as T;
  }

  private headersFor(bodyText: string | undefined): Headers {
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
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    const seconds = header === null ? Number.NaN : Number(header);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, options.query);
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let attempt = 0;
    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers: this.headersFor(bodyText),
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return { status: response.status, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          attempt += 1;
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
        attempt += 1;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new KeyVaultClient(options)`. */
export function createClient(options: ClientOptions = {}): KeyVaultClient {
  return new KeyVaultClient(options);
}
