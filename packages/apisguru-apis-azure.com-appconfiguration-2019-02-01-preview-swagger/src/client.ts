/**
 * Zero-dependency TypeScript SDK for the Azure App Configuration management
 * plane (`apisguru-apis-azure.com-appconfiguration-2019-02-01-preview-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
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
];

/** Web-Standard fetch subset the SDK depends on. */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The provisioning state of a configuration store. */
export type ProvisioningState = "Creating" | "Updating" | "Deleting" | "Succeeded" | "Failed" | "Canceled";

/** An Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The properties of a configuration store. */
export interface ConfigurationStoreProperties {
  readonly creationDate?: string;
  readonly endpoint?: string;
  readonly provisioningState?: ProvisioningState;
}

/** The configuration store along with all resource properties. */
export interface ConfigurationStore extends Resource {
  readonly properties?: ConfigurationStoreProperties;
}

/** The properties for updating a configuration store. */
export type ConfigurationStorePropertiesUpdateParameters = Record<string, never>;

/** The parameters for updating a configuration store. */
export interface ConfigurationStoreUpdateParameters {
  readonly properties?: ConfigurationStorePropertiesUpdateParameters;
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
  readonly type: "Microsoft.AppConfiguration/configurationStores";
}

/** The result of a request to check the availability of a resource name. */
export interface NameAvailabilityStatus {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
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

/** The result of a request to retrieve a key-value from the configuration store. */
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

/** AppConfiguration error object. */
export interface ErrorDefinition {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root; defaults to the OpenAPI server. */
  baseUrl?: string;
  /** Default `api-version` query parameter. */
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
  readonly signal?: AbortSignal;
}

/** Options shared by every operation. */
export interface CommonParams {
  readonly apiVersion?: string;
}

/** Options for `Operations_List`. */
export interface OperationsListParams extends CommonParams {
  readonly skipToken?: string;
}

/** Options for `Operations_CheckNameAvailability`. */
export interface CheckNameAvailabilityParams extends CommonParams {
  readonly subscriptionId: string;
  readonly body: CheckNameAvailabilityParameters;
}

/** Options for `ConfigurationStores_List`. */
export interface ConfigurationStoresListParams extends CommonParams {
  readonly subscriptionId: string;
  readonly skipToken?: string;
}

/** Options for `ConfigurationStores_ListByResourceGroup`. */
export interface ConfigurationStoresListByResourceGroupParams extends CommonParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly skipToken?: string;
}

/** Options addressing one configuration store resource. */
export interface ConfigurationStoreParams extends CommonParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly configStoreName: string;
}

/** Options for `ConfigurationStores_Create` (PUT). */
export interface ConfigurationStoreCreateParams extends ConfigurationStoreParams {
  readonly body: ConfigurationStore;
}

/** Options for `ConfigurationStores_Update` (PATCH). */
export interface ConfigurationStoreUpdateParams extends ConfigurationStoreParams {
  readonly body: ConfigurationStoreUpdateParameters;
}

/** Options for `ConfigurationStores_ListKeys`. */
export interface ConfigurationStoresListKeysParams extends ConfigurationStoreParams {
  readonly skipToken?: string;
}

/** Options for `ConfigurationStores_RegenerateKey`. */
export interface RegenerateKeyParams extends ConfigurationStoreParams {
  readonly body: RegenerateKeyParameters;
}

/** Options for `ConfigurationStores_ListKeyValue`. */
export interface ListKeyValueParams extends ConfigurationStoreParams {
  readonly body: ListKeyValueParameters;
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
const DEFAULT_API_VERSION = "2019-02-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const STORE_ROOT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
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
 * Typed client for the Azure App Configuration management plane.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const stores = await client.configurationStoresList({ subscriptionId: sub });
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

  /** `GET /providers/Microsoft.AppConfiguration/operations` */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationDefinitionListResult> {
    return this.request<OperationDefinitionListResult>(
      "GET",
      "/providers/Microsoft.AppConfiguration/operations",
      { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.AppConfiguration/checkNameAvailability` */
  async operationsCheckNameAvailability(
    params: CheckNameAvailabilityParams,
    options: RequestOptions = {}
  ): Promise<NameAvailabilityStatus> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.AppConfiguration/checkNameAvailability";
    return this.request<NameAvailabilityStatus>(
      "POST",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AppConfiguration/configurationStores` */
  async configurationStoresList(
    params: ConfigurationStoresListParams,
    options: RequestOptions = {}
  ): Promise<ConfigurationStoreListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.AppConfiguration/configurationStores`;
    return this.request<ConfigurationStoreListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores` */
  async configurationStoresListByResourceGroup(
    params: ConfigurationStoresListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ConfigurationStoreListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}/providers/Microsoft.AppConfiguration/configurationStores`;
    return this.request<ConfigurationStoreListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      undefined,
      options
    );
  }

  /** `DELETE .../configurationStores/{configStoreName}` */
  async configurationStoresDelete(
    params: ConfigurationStoreParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.storePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../configurationStores/{configStoreName}` */
  async configurationStoresGet(
    params: ConfigurationStoreParams,
    options: RequestOptions = {}
  ): Promise<ConfigurationStore> {
    return this.request<ConfigurationStore>(
      "GET",
      this.storePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../configurationStores/{configStoreName}` */
  async configurationStoresUpdate(
    params: ConfigurationStoreUpdateParams,
    options: RequestOptions = {}
  ): Promise<ConfigurationStore> {
    return this.request<ConfigurationStore>(
      "PATCH",
      this.storePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../configurationStores/{configStoreName}` */
  async configurationStoresCreate(
    params: ConfigurationStoreCreateParams,
    options: RequestOptions = {}
  ): Promise<ConfigurationStore> {
    return this.request<ConfigurationStore>(
      "PUT",
      this.storePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../configurationStores/{configStoreName}/ListKeys` */
  async configurationStoresListKeys(
    params: ConfigurationStoresListKeysParams,
    options: RequestOptions = {}
  ): Promise<ApiKeyListResult> {
    return this.request<ApiKeyListResult>(
      "POST",
      `${this.storePath(params)}/ListKeys`,
      { "api-version": params.apiVersion ?? this.apiVersion, $skipToken: params.skipToken },
      undefined,
      options
    );
  }

  /** `POST .../configurationStores/{configStoreName}/RegenerateKey` */
  async configurationStoresRegenerateKey(
    params: RegenerateKeyParams,
    options: RequestOptions = {}
  ): Promise<ApiKey> {
    return this.request<ApiKey>(
      "POST",
      `${this.storePath(params)}/RegenerateKey`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../configurationStores/{configStoreName}/listKeyValue` */
  async configurationStoresListKeyValue(
    params: ListKeyValueParams,
    options: RequestOptions = {}
  ): Promise<KeyValue> {
    return this.request<KeyValue>(
      "POST",
      `${this.storePath(params)}/listKeyValue`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private storePath(params: ConfigurationStoreParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.AppConfiguration/configurationStores/${encodeSegment(params.configStoreName, "configStoreName")}`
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
