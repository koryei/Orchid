/**
 * Zero-dependency TypeScript SDK for the Azure App Configuration management API
 * (`apisguru-apis-azure.com-appconfiguration-2019-10-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.AppConfiguration/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AppConfiguration/checkNameAvailability",
    operationId: "Operations_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AppConfiguration/configurationStores",
    operationId: "ConfigurationStores_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores",
    operationId: "ConfigurationStores_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}",
    operationId: "ConfigurationStores_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}",
    operationId: "ConfigurationStores_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}",
    operationId: "ConfigurationStores_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}",
    operationId: "ConfigurationStores_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/ListKeys",
    operationId: "ConfigurationStores_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/RegenerateKey",
    operationId: "ConfigurationStores_RegenerateKey",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/listKeyValue",
    operationId: "ConfigurationStores_ListKeyValue",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Provisioning state of a configuration store. */
export type ProvisioningState = "Creating" | "Updating" | "Deleting" | "Succeeded" | "Failed" | "Canceled";

/** Managed identity type of a configuration store. */
export type IdentityType = "None" | "SystemAssigned" | "UserAssigned" | "SystemAssigned, UserAssigned";

/** Describes a configuration store SKU. */
export interface Sku {
  readonly name: string;
}

/** User-assigned identity details. */
export interface UserIdentity {
  readonly clientId?: string;
  readonly principalId?: string;
}

/** Managed identity of an Azure resource. */
export interface ResourceIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: IdentityType;
  readonly userAssignedIdentities?: Record<string, UserIdentity>;
}

/** An Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Properties of a configuration store. */
export interface ConfigurationStoreProperties {
  readonly creationDate?: string;
  readonly endpoint?: string;
  readonly provisioningState?: ProvisioningState;
}

/** Properties for updating a configuration store. */
export type ConfigurationStorePropertiesUpdateParameters = Record<string, never>;

/** The configuration store along with all resource properties. */
export interface ConfigurationStore extends Resource {
  readonly identity?: ResourceIdentity;
  readonly properties?: ConfigurationStoreProperties;
  readonly sku: Sku;
}

/** Parameters for updating a configuration store. */
export interface ConfigurationStoreUpdateParameters {
  readonly identity?: ResourceIdentity;
  readonly properties?: ConfigurationStorePropertiesUpdateParameters;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** The result of a request to list configuration stores. */
export interface ConfigurationStoreListResult {
  readonly nextLink?: string;
  readonly value?: readonly ConfigurationStore[];
}

/** Parameters used for checking whether a resource name is available. */
export interface CheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: string;
}

/** The result of a request to check the availability of a resource name. */
export interface NameAvailabilityStatus {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** An API key used for authenticating with a configuration store endpoint. */
export interface ApiKey {
  readonly connectionString?: string;
  readonly id?: string;
  readonly lastModified?: string;
  readonly name?: string;
  readonly readOnly?: boolean;
  readonly value?: string;
}

/** The result of a request to list API keys. */
export interface ApiKeyListResult {
  readonly nextLink?: string;
  readonly value?: readonly ApiKey[];
}

/** The parameters used to regenerate an API key. */
export interface RegenerateKeyParameters {
  readonly id?: string;
}

/** The parameters used to list a configuration store key-value. */
export interface ListKeyValueParameters {
  readonly key: string;
  readonly label?: string;
}

/** A key-value stored in a configuration store. */
export interface KeyValue {
  readonly contentType?: string;
  readonly eTag?: string;
  readonly key?: string;
  readonly label?: string;
  readonly lastModified?: string;
  readonly locked?: boolean;
  readonly tags?: Record<string, string>;
  readonly value?: string;
}

/** Display information for a configuration store operation. */
export interface OperationDefinitionDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** The definition of a configuration store operation. */
export interface OperationDefinition {
  readonly display?: OperationDefinitionDisplay;
  readonly name?: string;
}

/** The result of a request to list configuration store operations. */
export interface OperationDefinitionListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationDefinition[];
}

/** AppConfiguration error object. */
export interface ErrorModel {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly apiVersion?: string;
}

/** Parameters identifying one configuration store. */
export interface ConfigStoreParams {
  readonly resourceGroupName: string;
  readonly configStoreName: string;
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
const DEFAULT_API_VERSION = "2019-10-01";
const PROVIDER_PATH = "/providers/Microsoft.AppConfiguration";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.AppConfiguration";
const STORES_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores";
const STORE_PATH = `${STORES_PATH}/{configStoreName}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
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
 * Typed client for the Azure App Configuration management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const stores = await client.listConfigurationStores();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.AppConfiguration/operations` — list provider operations. */
  async listOperations(skipToken?: string, options: RequestOptions = {}): Promise<OperationDefinitionListResult> {
    return this.request<OperationDefinitionListResult>(
      "GET",
      `${PROVIDER_PATH}/operations`,
      {},
      { $skipToken: skipToken, "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../checkNameAvailability` — check whether a configuration store name is available. */
  async checkNameAvailability(
    body: CheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<NameAvailabilityStatus> {
    return this.request<NameAvailabilityStatus>(
      "POST",
      `${SUBSCRIPTION_PATH}/checkNameAvailability`,
      {},
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `GET .../configurationStores` — list configuration stores for the subscription. */
  async listConfigurationStores(
    skipToken?: string,
    options: RequestOptions = {}
  ): Promise<ConfigurationStoreListResult> {
    return this.request<ConfigurationStoreListResult>(
      "GET",
      `${SUBSCRIPTION_PATH}/configurationStores`,
      {},
      { $skipToken: skipToken, "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../configurationStores` — list stores in a resource group. */
  async listByResourceGroup(
    resourceGroupName: string,
    skipToken?: string,
    options: RequestOptions = {}
  ): Promise<ConfigurationStoreListResult> {
    return this.request<ConfigurationStoreListResult>(
      "GET",
      STORES_PATH,
      { resourceGroupName },
      { $skipToken: skipToken, "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../configurationStores/{configStoreName}` — get one configuration store. */
  async getStore(params: ConfigStoreParams, options: RequestOptions = {}): Promise<ConfigurationStore> {
    return this.request<ConfigurationStore>(
      "GET",
      STORE_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../configurationStores/{configStoreName}` — create a configuration store (long running). */
  async createStore(
    params: ConfigStoreParams,
    body: ConfigurationStore,
    options: RequestOptions = {}
  ): Promise<ConfigurationStore> {
    return this.request<ConfigurationStore>(
      "PUT",
      STORE_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../configurationStores/{configStoreName}` — update a configuration store (long running). */
  async updateStore(
    params: ConfigStoreParams,
    body: ConfigurationStoreUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ConfigurationStore> {
    return this.request<ConfigurationStore>(
      "PATCH",
      STORE_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../configurationStores/{configStoreName}` — delete a configuration store (long running). */
  async deleteStore(params: ConfigStoreParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      STORE_PATH,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../configurationStores/{configStoreName}/ListKeys` — list access keys. */
  async listKeys(
    params: ConfigStoreParams,
    skipToken?: string,
    options: RequestOptions = {}
  ): Promise<ApiKeyListResult> {
    return this.request<ApiKeyListResult>(
      "POST",
      `${STORE_PATH}/ListKeys`,
      { ...params },
      { $skipToken: skipToken, "api-version": options.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../configurationStores/{configStoreName}/RegenerateKey` — regenerate an access key. */
  async regenerateKey(
    params: ConfigStoreParams,
    body: RegenerateKeyParameters,
    options: RequestOptions = {}
  ): Promise<ApiKey> {
    return this.request<ApiKey>(
      "POST",
      `${STORE_PATH}/RegenerateKey`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../configurationStores/{configStoreName}/listKeyValue` — list one key-value. */
  async listKeyValue(
    params: ConfigStoreParams,
    body: ListKeyValueParameters,
    options: RequestOptions = {}
  ): Promise<KeyValue> {
    return this.request<KeyValue>(
      "POST",
      `${STORE_PATH}/listKeyValue`,
      { ...params },
      { "api-version": options.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
