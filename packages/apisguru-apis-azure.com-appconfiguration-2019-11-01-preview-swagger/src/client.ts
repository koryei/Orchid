/**
 * Zero-dependency TypeScript SDK for the Azure App Configuration management API
 * (`apisguru-apis-azure.com-appconfiguration-2019-11-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  MAX_BODY_CHARS,
  TokenSource,
  assertSafeBaseUrl,
  assertSafeQueryKey,
  fillPath,
  mergeHeaders,
  redactSecrets,
  sanitizeJson,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the App Configuration OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.AppConfiguration/operations",
    operationId: "Operations_List",
  },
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/privateEndpointConnections",
    operationId: "PrivateEndpointConnections_ListByConfigurationStore",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/privateEndpointConnections/{privateEndpointConnectionName}",
    operationId: "PrivateEndpointConnections_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/privateLinkResources",
    operationId: "PrivateLinkResources_ListByConfigurationStore",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/privateLinkResources/{groupName}",
    operationId: "PrivateLinkResources_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** An Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** The display information for a configuration store operation. */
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

/** Parameters used for checking whether a resource name is available. */
export interface CheckNameAvailabilityParameters {
  readonly name: string;
  readonly type: "Microsoft.AppConfiguration/configurationStores";
}

/** The result of a request to check the availability of a resource name. */
export interface NameAvailabilityStatus {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Settings concerning key vault encryption for a configuration store. */
export interface KeyVaultProperties {
  readonly identityClientId?: string;
  readonly keyIdentifier?: string;
}

/** The encryption settings for a configuration store. */
export interface EncryptionProperties {
  readonly keyVaultProperties?: KeyVaultProperties;
}

/** The properties of a configuration store. */
export interface ConfigurationStoreProperties {
  readonly creationDate?: string;
  readonly encryption?: EncryptionProperties;
  readonly endpoint?: string;
  readonly provisioningState?: string;
}

/** The properties for updating a configuration store. */
export interface ConfigurationStorePropertiesUpdateParameters {
  readonly encryption?: EncryptionProperties;
}

/** A resource identity that is managed by the user of the service. */
export interface UserIdentity {
  readonly clientId?: string;
  readonly principalId?: string;
}

/** An identity that can be associated with a resource. */
export interface ResourceIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "None" | "SystemAssigned" | "UserAssigned" | "SystemAssigned, UserAssigned";
  readonly userAssignedIdentities?: Readonly<Record<string, UserIdentity>>;
}

/** Describes a configuration store SKU. */
export interface Sku {
  readonly name: string;
}

/** The configuration store along with all resource properties. */
export interface ConfigurationStore extends Resource {
  readonly identity?: ResourceIdentity;
  readonly properties?: ConfigurationStoreProperties;
  readonly sku: Sku;
}

/** The result of a request to list configuration stores. */
export interface ConfigurationStoreListResult {
  readonly nextLink?: string;
  readonly value?: readonly ConfigurationStore[];
}

/** The parameters for updating a configuration store. */
export interface ConfigurationStoreUpdateParameters {
  readonly identity?: ResourceIdentity;
  readonly properties?: ConfigurationStorePropertiesUpdateParameters;
  readonly sku?: Sku;
  readonly tags?: Readonly<Record<string, string>>;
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

/** The result of a request to retrieve a key-value from the specified configuration store. */
export interface KeyValue {
  readonly contentType?: string;
  readonly eTag?: string;
  readonly key?: string;
  readonly label?: string;
  readonly lastModified?: string;
  readonly locked?: boolean;
  readonly tags?: Readonly<Record<string, string>>;
  readonly value?: string;
}

/** The parameters used to list a configuration store key-value. */
export interface ListKeyValueParameters {
  readonly key: string;
  readonly label?: string;
}

/** Private endpoint which a connection belongs to. */
export interface PrivateEndpoint {
  readonly id?: string;
}

/** The state of a private link service connection. */
export interface PrivateLinkServiceConnectionState {
  readonly actionsRequired?: "None" | "Recreate";
  readonly description?: string;
  readonly status?: "Pending" | "Approved" | "Rejected" | "Disconnected";
}

/** Properties of a private endpoint connection. */
export interface PrivateEndpointConnectionProperties {
  readonly privateEndpoint?: PrivateEndpoint;
  readonly privateLinkServiceConnectionState: PrivateLinkServiceConnectionState;
  readonly provisioningState?: string;
}

/** A private endpoint connection. */
export interface PrivateEndpointConnection {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: PrivateEndpointConnectionProperties;
  readonly type?: string;
}

/** A list of private endpoint connections. */
export interface PrivateEndpointConnectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly PrivateEndpointConnection[];
}

/** Properties of a private link resource. */
export interface PrivateLinkResourceProperties {
  readonly groupId?: string;
  readonly requiredMembers?: readonly string[];
}

/** A resource that supports private link capabilities. */
export interface PrivateLinkResource {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: PrivateLinkResourceProperties;
  readonly type?: string;
}

/** A list of private link resources. */
export interface PrivateLinkResourceListResult {
  readonly nextLink?: string;
  readonly value?: readonly PrivateLinkResource[];
}

/** AppConfiguration error object. */
export interface ErrorModel {
  readonly code?: string;
  readonly message?: string;
}

/** Query parameters accepted by paged list operations. */
export interface SkipTokenParams {
  readonly skipToken?: string;
}

/** Constructor options for {@link AppConfigurationClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-11-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Single-flight async token provider, used when `token` is absent. */
  tokenProvider?: () => Promise<string>;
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
const DEFAULT_API_VERSION = "2019-11-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, secrets: readonly (string | undefined)[]): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (text.length > MAX_BODY_CHARS) {
    throw new ApiError("Response body too large", 0, undefined);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(redactSecrets("Malformed JSON response", secrets), 200, undefined);
    }
    return text;
  }
  try {
    return sanitizeJson(parsed);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid JSON payload";
    throw new ApiError(redactSecrets(message, secrets), ok ? 200 : 0, undefined);
  }
}

/**
 * Typed client for the Azure App Configuration management API.
 *
 * @example
 * const client = new AppConfigurationClient({ token: process.env.AZURE_TOKEN });
 * const operations = await client.listOperations();
 */
export class AppConfigurationClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly origin: string;
  private readonly tokens: TokenSource;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL).toString().replace(/\/$/, "");
    this.origin = new URL(this.baseUrl).origin;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.tokens = new TokenSource(options.token, options.tokenProvider);
    this.headers = options.headers === undefined ? {} : mergeHeaders(options.headers);
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/[\\\u0000-\u001f]/.test(path)) {
      throw new Error("Invalid characters in request path");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin || url.username !== "" || url.password !== "") {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const key of Object.keys(query ?? {})) {
      assertSafeQueryKey(key);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.AppConfiguration/operations` - list provider operations. */
  async listOperations(params: SkipTokenParams = {}, options: RequestOptions = {}): Promise<OperationDefinitionListResult> {
    return this.send<OperationDefinitionListResult>(
      "GET",
      "/providers/Microsoft.AppConfiguration/operations",
      { query: { "$skipToken": params.skipToken }, signal: options.signal }
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.AppConfiguration/checkNameAvailability`. */
  async checkNameAvailability(
    subscriptionId: string,
    body: CheckNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<NameAvailabilityStatus> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.AppConfiguration/checkNameAvailability",
      { subscriptionId }
    );
    return this.send<NameAvailabilityStatus>("POST", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AppConfiguration/configurationStores`. */
  async listConfigurationStores(
    subscriptionId: string,
    params: SkipTokenParams = {},
    options: RequestOptions = {}
  ): Promise<ConfigurationStoreListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.AppConfiguration/configurationStores",
      { subscriptionId }
    );
    return this.send<ConfigurationStoreListResult>("GET", path, {
      query: { "$skipToken": params.skipToken },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores`. */
  async listConfigurationStoresByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params: SkipTokenParams = {},
    options: RequestOptions = {}
  ): Promise<ConfigurationStoreListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores",
      { subscriptionId, resourceGroupName }
    );
    return this.send<ConfigurationStoreListResult>("GET", path, {
      query: { "$skipToken": params.skipToken },
      signal: options.signal,
    });
  }

  /** `GET .../configurationStores/{configStoreName}` - get one configuration store. */
  async getConfigurationStore(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    options: RequestOptions = {}
  ): Promise<ConfigurationStore> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}",
      { subscriptionId, resourceGroupName, configStoreName }
    );
    return this.send<ConfigurationStore>("GET", path, { signal: options.signal });
  }

  /** `PUT .../configurationStores/{configStoreName}` - create a configuration store. */
  async createConfigurationStore(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    body: ConfigurationStore,
    options: RequestOptions = {}
  ): Promise<ConfigurationStore> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}",
      { subscriptionId, resourceGroupName, configStoreName }
    );
    return this.send<ConfigurationStore>("PUT", path, { body, signal: options.signal });
  }

  /** `PATCH .../configurationStores/{configStoreName}` - update a configuration store. */
  async updateConfigurationStore(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    body: ConfigurationStoreUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ConfigurationStore> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}",
      { subscriptionId, resourceGroupName, configStoreName }
    );
    return this.send<ConfigurationStore>("PATCH", path, { body, signal: options.signal });
  }

  /** `DELETE .../configurationStores/{configStoreName}` - delete a configuration store. */
  async deleteConfigurationStore(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}",
      { subscriptionId, resourceGroupName, configStoreName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `POST .../configurationStores/{configStoreName}/ListKeys`. */
  async listKeys(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    params: SkipTokenParams = {},
    options: RequestOptions = {}
  ): Promise<ApiKeyListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/ListKeys",
      { subscriptionId, resourceGroupName, configStoreName }
    );
    return this.send<ApiKeyListResult>("POST", path, {
      query: { "$skipToken": params.skipToken },
      signal: options.signal,
    });
  }

  /** `POST .../configurationStores/{configStoreName}/RegenerateKey`. */
  async regenerateKey(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    body: RegenerateKeyParameters,
    options: RequestOptions = {}
  ): Promise<ApiKey> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/RegenerateKey",
      { subscriptionId, resourceGroupName, configStoreName }
    );
    return this.send<ApiKey>("POST", path, { body, signal: options.signal });
  }

  /** `POST .../configurationStores/{configStoreName}/listKeyValue`. */
  async listKeyValue(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    body: ListKeyValueParameters,
    options: RequestOptions = {}
  ): Promise<KeyValue> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/listKeyValue",
      { subscriptionId, resourceGroupName, configStoreName }
    );
    return this.send<KeyValue>("POST", path, { body, signal: options.signal });
  }

  /** `GET .../configurationStores/{configStoreName}/privateEndpointConnections`. */
  async listPrivateEndpointConnections(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnectionListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/privateEndpointConnections",
      { subscriptionId, resourceGroupName, configStoreName }
    );
    return this.send<PrivateEndpointConnectionListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../privateEndpointConnections/{privateEndpointConnectionName}`. */
  async getPrivateEndpointConnection(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    privateEndpointConnectionName: string,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/privateEndpointConnections/{privateEndpointConnectionName}",
      { subscriptionId, resourceGroupName, configStoreName, privateEndpointConnectionName }
    );
    return this.send<PrivateEndpointConnection>("GET", path, { signal: options.signal });
  }

  /** `PUT .../privateEndpointConnections/{privateEndpointConnectionName}`. */
  async createOrUpdatePrivateEndpointConnection(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    privateEndpointConnectionName: string,
    body: PrivateEndpointConnection,
    options: RequestOptions = {}
  ): Promise<PrivateEndpointConnection> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/privateEndpointConnections/{privateEndpointConnectionName}",
      { subscriptionId, resourceGroupName, configStoreName, privateEndpointConnectionName }
    );
    return this.send<PrivateEndpointConnection>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE .../privateEndpointConnections/{privateEndpointConnectionName}`. */
  async deletePrivateEndpointConnection(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    privateEndpointConnectionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/privateEndpointConnections/{privateEndpointConnectionName}",
      { subscriptionId, resourceGroupName, configStoreName, privateEndpointConnectionName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../configurationStores/{configStoreName}/privateLinkResources`. */
  async listPrivateLinkResources(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    options: RequestOptions = {}
  ): Promise<PrivateLinkResourceListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/privateLinkResources",
      { subscriptionId, resourceGroupName, configStoreName }
    );
    return this.send<PrivateLinkResourceListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../privateLinkResources/{groupName}`. */
  async getPrivateLinkResource(
    subscriptionId: string,
    resourceGroupName: string,
    configStoreName: string,
    groupName: string,
    options: RequestOptions = {}
  ): Promise<PrivateLinkResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/privateLinkResources/{groupName}",
      { subscriptionId, resourceGroupName, configStoreName, groupName }
    );
    return this.send<PrivateLinkResource>("GET", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText =
      options.body === undefined ? undefined : JSON.stringify(sanitizeJson(options.body));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const token = await this.tokens.get();
        const secrets = [...this.tokens.secrets(), token];
        const headers = new Headers(mergeHeaders(this.headers));
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${token}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, secrets);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, secrets),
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
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(redactSecrets(message, this.tokens.secrets()));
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

/** Convenience factory mirroring `new AppConfigurationClient(options)`. */
export function createClient(options: ClientOptions = {}): AppConfigurationClient {
  return new AppConfigurationClient(options);
}
