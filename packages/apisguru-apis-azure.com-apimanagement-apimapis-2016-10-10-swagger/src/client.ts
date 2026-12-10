/**
 * Zero-dependency TypeScript SDK for the Azure API Management API entity service
 * (`apisguru-apis-azure.com-apimanagement-apimapis-2016-10-10-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const APIS_PATH = `${SERVICE_BASE}/apis`;
const API_PATH = `${APIS_PATH}/{apiId}`;
const OPERATIONS_PATH = `${API_PATH}/operations`;
const OPERATION_PATH = `${OPERATIONS_PATH}/{operationId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: APIS_PATH, operationId: "Apis_ListByService" },
  { method: "DELETE", path: API_PATH, operationId: "Apis_Delete" },
  { method: "GET", path: API_PATH, operationId: "Apis_Get" },
  { method: "PATCH", path: API_PATH, operationId: "Apis_Update" },
  { method: "PUT", path: API_PATH, operationId: "Apis_CreateOrUpdate" },
  { method: "GET", path: OPERATIONS_PATH, operationId: "ApiOperations_ListByApis" },
  { method: "DELETE", path: OPERATION_PATH, operationId: "ApiOperations_Delete" },
  { method: "GET", path: OPERATION_PATH, operationId: "ApiOperations_Get" },
  { method: "PATCH", path: OPERATION_PATH, operationId: "ApiOperations_Update" },
  { method: "PUT", path: OPERATION_PATH, operationId: "ApiOperations_CreateOrUpdate" },
  { method: "DELETE", path: `${OPERATION_PATH}/policy`, operationId: "ApiOperationsPolicy_Delete" },
  { method: "GET", path: `${OPERATION_PATH}/policy`, operationId: "ApiOperationsPolicy_Get" },
  { method: "PUT", path: `${OPERATION_PATH}/policy`, operationId: "ApiOperationsPolicy_CreateOrUpdate" },
  { method: "DELETE", path: `${API_PATH}/policy`, operationId: "ApiPolicy_Delete" },
  { method: "GET", path: `${API_PATH}/policy`, operationId: "ApiPolicy_Get" },
  { method: "PUT", path: `${API_PATH}/policy`, operationId: "ApiPolicy_CreateOrUpdate" },
  { method: "GET", path: `${API_PATH}/products`, operationId: "ApiProducts_ListByApis" },
  { method: "GET", path: `${API_PATH}?export=true`, operationId: "ApiExport_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Protocol on which the operations in an API can be invoked. */
export type ApiProtocolContract = "Http" | "Https";

/** Type of API. */
export type ApiTypeContract = "Http" | "Soap";

/** API OAuth2 authentication settings. */
export interface OAuth2AuthenticationSettingsContract {
  readonly authorizationServerId?: string;
  readonly scope?: string;
}

/** API authentication settings. */
export interface AuthenticationSettingsContract {
  readonly oAuth2?: OAuth2AuthenticationSettingsContract;
}

/** Subscription key parameter names. */
export interface SubscriptionKeyParameterNamesContract {
  readonly header?: string;
  readonly query?: string;
}

/** API base contract details. */
export interface ApiEntityBaseContract {
  readonly authenticationSettings?: AuthenticationSettingsContract;
  readonly description?: string;
  readonly subscriptionKeyParameterNames?: SubscriptionKeyParameterNamesContract;
  readonly type?: ApiTypeContract;
}

/** API details. */
export interface ApiContract extends ApiEntityBaseContract {
  readonly id?: string;
  readonly name: string;
  readonly path: string;
  readonly protocols: readonly ApiProtocolContract[];
  readonly serviceUrl: string;
}

/** API update contract details. */
export interface ApiUpdateContract extends ApiEntityBaseContract {
  readonly id?: string;
  readonly name?: string;
  readonly path?: string;
  readonly protocols?: readonly ApiProtocolContract[];
  readonly serviceUrl?: string;
}

/** Paged API list representation. */
export interface ApiCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly ApiContract[];
}

/** The response model for the export API output operation. */
export interface ApiExportResult {
  readonly content?: string;
  readonly requestId?: string;
  readonly statusCode?: "Continue" | "OK" | "Created" | "Accepted" | "NotFound" | "Conflict";
}

/** Operation parameter details. */
export interface ParameterContract {
  readonly defaultValue?: string;
  readonly description?: string;
  readonly name: string;
  readonly required?: boolean;
  readonly type: string;
  readonly values?: readonly string[];
}

/** Operation request/response representation details. */
export interface RepresentationContract {
  readonly contentType: string;
  readonly sample?: string;
}

/** Operation request details. */
export interface RequestContract {
  readonly description?: string;
  readonly headers?: readonly ParameterContract[];
  readonly queryParameters?: readonly ParameterContract[];
  readonly representations?: readonly RepresentationContract[];
}

/** Operation response details. */
export interface ResultContract {
  readonly description?: string;
  readonly representations?: readonly RepresentationContract[];
  readonly statusCode: number;
}

/** API operation entity base contract. */
export interface OperationEntityBaseContract {
  readonly description?: string;
  readonly request?: RequestContract;
  readonly responses?: readonly ResultContract[];
  readonly templateParameters?: readonly ParameterContract[];
}

/** API operation details. */
export interface OperationContract extends OperationEntityBaseContract {
  readonly id?: string;
  readonly method: string;
  readonly name: string;
  readonly urlTemplate: string;
}

/** API operation update contract details. */
export interface OperationUpdateContract extends OperationEntityBaseContract {
  readonly id?: string;
  readonly method?: string;
  readonly name?: string;
  readonly urlTemplate?: string;
}

/** Paged operation list representation. */
export interface OperationCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly OperationContract[];
}

/** Product profile. */
export interface ProductContract {
  readonly approvalRequired?: boolean;
  readonly description?: string;
  readonly id?: string;
  readonly name: string;
  readonly state?: "NotPublished" | "Published";
  readonly subscriptionRequired?: boolean;
  readonly subscriptionsLimit?: number;
  readonly terms?: string;
}

/** Paged products list representation. */
export interface ProductCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly ProductContract[];
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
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

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters for the API entity routes. */
export interface ApiParams extends ServiceParams {
  readonly apiId: string;
}

/** Parameters for the API operation routes. */
export interface OperationParams extends ApiParams {
  readonly operationId: string;
}

/** OData paging parameters accepted by the list operations. */
export interface ListOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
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
const DEFAULT_API_VERSION = "2016-10-10";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";
const POLICY_CONTENT_TYPE = "application/vnd.ms-azure-apim.policy+xml";

type ResponseType = "json" | "text";

interface RequestConfig {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly contentType?: string;
  readonly responseType?: ResponseType;
  readonly options: RequestOptions;
}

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

function parseBody(text: string, ok: boolean, status: number, responseType: ResponseType): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (responseType === "text") {
    return text;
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

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function apiPathParams(params: ApiParams): Record<string, PathValue> {
  return { ...servicePathParams(params), apiId: params.apiId };
}

function operationPathParams(params: OperationParams): Record<string, PathValue> {
  return { ...apiPathParams(params), operationId: params.operationId };
}

function listQuery(options: ListOptions): Record<string, QueryValue> {
  return { $filter: options.filter, $top: options.top, $skip: options.skip };
}

/**
 * Typed client for the Azure API Management API entity service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const apis = await client.apisListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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
      const value = pathParams[key];
      if (value === undefined) {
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

  /** `GET .../apis` — lists all APIs of the API Management service instance. */
  async apisListByService(
    params: ServiceParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<ApiCollection> {
    return this.request<ApiCollection>("GET", APIS_PATH, {
      pathParams: servicePathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `DELETE .../apis/{apiId}` — deletes the specified API. */
  async apisDelete(params: ApiParams, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", API_PATH, {
      pathParams: apiPathParams(params),
      headers: { "If-Match": ifMatch },
      options,
    });
  }

  /** `GET .../apis/{apiId}` — gets the details of the API specified by its identifier. */
  async apisGet(params: ApiParams, options: RequestOptions = {}): Promise<ApiContract> {
    return this.request<ApiContract>("GET", API_PATH, {
      pathParams: apiPathParams(params),
      options,
    });
  }

  /** `PATCH .../apis/{apiId}` — updates the specified API. */
  async apisUpdate(
    params: ApiParams,
    body: ApiUpdateContract,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PATCH", API_PATH, {
      pathParams: apiPathParams(params),
      headers: { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `PUT .../apis/{apiId}` — creates a new API or updates an existing one. */
  async apisCreateOrUpdate(
    params: ApiParams,
    body: ApiContract,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PUT", API_PATH, {
      pathParams: apiPathParams(params),
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `GET .../apis/{apiId}/operations` — lists the operations of the specified API. */
  async apiOperationsListByApis(
    params: ApiParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<OperationCollection> {
    return this.request<OperationCollection>("GET", OPERATIONS_PATH, {
      pathParams: apiPathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `DELETE .../operations/{operationId}` — deletes the specified operation. */
  async apiOperationsDelete(params: OperationParams, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", OPERATION_PATH, {
      pathParams: operationPathParams(params),
      headers: { "If-Match": ifMatch },
      options,
    });
  }

  /** `GET .../operations/{operationId}` — gets the details of the API operation. */
  async apiOperationsGet(params: OperationParams, options: RequestOptions = {}): Promise<OperationContract> {
    return this.request<OperationContract>("GET", OPERATION_PATH, {
      pathParams: operationPathParams(params),
      options,
    });
  }

  /** `PATCH .../operations/{operationId}` — updates the details of the operation. */
  async apiOperationsUpdate(
    params: OperationParams,
    body: OperationUpdateContract,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PATCH", OPERATION_PATH, {
      pathParams: operationPathParams(params),
      headers: { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `PUT .../operations/{operationId}` — creates a new operation or updates an existing one. */
  async apiOperationsCreateOrUpdate(
    params: OperationParams,
    body: OperationContract,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PUT", OPERATION_PATH, {
      pathParams: operationPathParams(params),
      body,
      options,
    });
  }

  /** `DELETE .../operations/{operationId}/policy` — deletes the operation policy configuration. */
  async apiOperationsPolicyDelete(
    params: OperationParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", `${OPERATION_PATH}/policy`, {
      pathParams: operationPathParams(params),
      headers: { "If-Match": ifMatch },
      options,
    });
  }

  /** `GET .../operations/{operationId}/policy` — gets the operation policy configuration. */
  async apiOperationsPolicyGet(params: OperationParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", `${OPERATION_PATH}/policy`, {
      pathParams: operationPathParams(params),
      responseType: "text",
      options,
    });
  }

  /** `PUT .../operations/{operationId}/policy` — creates or updates the operation policy configuration. */
  async apiOperationsPolicyCreateOrUpdate(
    params: OperationParams,
    policy: string,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PUT", `${OPERATION_PATH}/policy`, {
      pathParams: operationPathParams(params),
      headers: { "If-Match": ifMatch },
      body: policy,
      contentType: POLICY_CONTENT_TYPE,
      options,
    });
  }

  /** `DELETE .../apis/{apiId}/policy` — deletes the API policy configuration. */
  async apiPolicyDelete(params: ApiParams, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", `${API_PATH}/policy`, {
      pathParams: apiPathParams(params),
      headers: { "If-Match": ifMatch },
      options,
    });
  }

  /** `GET .../apis/{apiId}/policy` — gets the API policy configuration. */
  async apiPolicyGet(params: ApiParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", `${API_PATH}/policy`, {
      pathParams: apiPathParams(params),
      responseType: "text",
      options,
    });
  }

  /** `PUT .../apis/{apiId}/policy` — creates or updates the API policy configuration. */
  async apiPolicyCreateOrUpdate(
    params: ApiParams,
    policy: string,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PUT", `${API_PATH}/policy`, {
      pathParams: apiPathParams(params),
      headers: { "If-Match": ifMatch },
      body: policy,
      contentType: POLICY_CONTENT_TYPE,
      options,
    });
  }

  /** `GET .../apis/{apiId}/products` — lists all API associated products. */
  async apiProductsListByApis(
    params: ApiParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<ProductCollection> {
    return this.request<ProductCollection>("GET", `${API_PATH}/products`, {
      pathParams: apiPathParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../apis/{apiId}?export=true` — exports the API definition. */
  async apiExportGet(params: ApiParams, options: RequestOptions = {}): Promise<ApiExportResult> {
    return this.request<ApiExportResult>("GET", API_PATH, {
      pathParams: apiPathParams(params),
      query: { export: "true" },
      options,
    });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(method: string, pathTemplate: string, config: RequestConfig): Promise<T> {
    const options = config.options;
    const responseType: ResponseType = config.responseType ?? "json";
    const url = this.buildUrl(pathTemplate, config.pathParams ?? {}, {
      ...(config.query ?? {}),
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        headers.set("Accept", responseType === "text" ? "*/*" : JSON_CONTENT_TYPE);
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          const contentType = config.contentType ?? JSON_CONTENT_TYPE;
          headers.set("Content-Type", contentType);
          body = contentType === JSON_CONTENT_TYPE ? JSON.stringify(config.body) : String(config.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status, responseType);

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
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
