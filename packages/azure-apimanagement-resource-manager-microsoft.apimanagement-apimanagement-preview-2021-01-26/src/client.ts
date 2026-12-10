/**
 * Zero-dependency TypeScript SDK for the Azure API Management Gateway service
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-26`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const GATEWAYS = `${SERVICE}/gateways`;
const GATEWAY = `${GATEWAYS}/{gatewayId}`;
const HOSTNAMES = `${GATEWAY}/hostnameConfigurations`;
const HOSTNAME = `${HOSTNAMES}/{hcId}`;
const GATEWAY_APIS = `${GATEWAY}/apis`;
const GATEWAY_API = `${GATEWAY_APIS}/{apiId}`;
const AUTHORITIES = `${GATEWAY}/certificateAuthorities`;
const AUTHORITY = `${AUTHORITIES}/{certificateId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: GATEWAYS, operationId: "Gateway_ListByService" },
  { method: "HEAD", path: GATEWAY, operationId: "Gateway_GetEntityTag" },
  { method: "GET", path: GATEWAY, operationId: "Gateway_Get" },
  { method: "PUT", path: GATEWAY, operationId: "Gateway_CreateOrUpdate" },
  { method: "PATCH", path: GATEWAY, operationId: "Gateway_Update" },
  { method: "DELETE", path: GATEWAY, operationId: "Gateway_Delete" },
  { method: "POST", path: `${GATEWAY}/listKeys`, operationId: "Gateway_ListKeys" },
  { method: "POST", path: `${GATEWAY}/regenerateKey`, operationId: "Gateway_RegenerateKey" },
  { method: "POST", path: `${GATEWAY}/generateToken`, operationId: "Gateway_GenerateToken" },
  { method: "GET", path: HOSTNAMES, operationId: "GatewayHostnameConfiguration_ListByService" },
  { method: "HEAD", path: HOSTNAME, operationId: "GatewayHostnameConfiguration_GetEntityTag" },
  { method: "GET", path: HOSTNAME, operationId: "GatewayHostnameConfiguration_Get" },
  { method: "PUT", path: HOSTNAME, operationId: "GatewayHostnameConfiguration_CreateOrUpdate" },
  { method: "DELETE", path: HOSTNAME, operationId: "GatewayHostnameConfiguration_Delete" },
  { method: "GET", path: GATEWAY_APIS, operationId: "GatewayApi_ListByService" },
  { method: "HEAD", path: GATEWAY_API, operationId: "GatewayApi_GetEntityTag" },
  { method: "PUT", path: GATEWAY_API, operationId: "GatewayApi_CreateOrUpdate" },
  { method: "DELETE", path: GATEWAY_API, operationId: "GatewayApi_Delete" },
  { method: "GET", path: AUTHORITIES, operationId: "GatewayCertificateAuthority_ListByService" },
  { method: "HEAD", path: AUTHORITY, operationId: "GatewayCertificateAuthority_GetEntityTag" },
  { method: "GET", path: AUTHORITY, operationId: "GatewayCertificateAuthority_Get" },
  { method: "PUT", path: AUTHORITY, operationId: "GatewayCertificateAuthority_CreateOrUpdate" },
  { method: "DELETE", path: AUTHORITY, operationId: "GatewayCertificateAuthority_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a templated path parameter. */
export type PathValue = string | number;

/** Resource payload sent to create/update operations. */
export type ResourceBody = Record<string, unknown>;

/** Gateway details. */
export interface GatewayContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly properties?: Record<string, unknown>;
}

/** Paged gateway list. */
export interface GatewayCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly GatewayContract[];
}

/** Gateway keys. */
export interface GatewayKeysContract {
  readonly primary?: string;
  readonly secondary?: string;
  readonly keyName?: string;
}

/** Shared access token issued for a gateway. */
export interface GatewayTokenContract {
  readonly value?: string;
  readonly expiresOn?: string;
}

/** Gateway hostname configuration details. */
export interface GatewayHostnameConfigurationContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, unknown>;
}

/** Paged gateway hostname configuration list. */
export interface GatewayHostnameConfigurationCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly GatewayHostnameConfigurationContract[];
}

/** API entity associated with a gateway. */
export interface ApiContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, unknown>;
}

/** Paged API list. */
export interface ApiCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly ApiContract[];
}

/** Certificate authority assignment details. */
export interface GatewayCertificateAuthorityContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Record<string, unknown>;
}

/** Paged certificate authority list. */
export interface GatewayCertificateAuthorityCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly GatewayCertificateAuthorityContract[];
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

/** Parameters for the gateway entity routes. */
export interface GatewayParams extends ServiceParams {
  readonly gatewayId: string;
}

/** Parameters for the gateway hostname configuration routes. */
export interface HostnameParams extends GatewayParams {
  readonly hcId: string;
}

/** Parameters for the gateway API association routes. */
export interface GatewayApiParams extends GatewayParams {
  readonly apiId: string;
}

/** Parameters for the gateway certificate authority routes. */
export interface CertificateParams extends GatewayParams {
  readonly certificateId: string;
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
const DEFAULT_API_VERSION = "2021-01-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";

type ResponseType = "json" | "text" | "none";

interface RequestConfig {
  readonly pathParams: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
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
  if (responseType === "none" || text.length === 0) {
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

function serviceParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function gatewayParams(params: GatewayParams): Record<string, PathValue> {
  return { ...serviceParams(params), gatewayId: params.gatewayId };
}

function listQuery(options: ListOptions): Record<string, QueryValue> {
  return { $filter: options.filter, $top: options.top, $skip: options.skip };
}

/**
 * Typed client for the Azure API Management Gateway service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const gateways = await client.gatewayListByService({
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

  /** `GET .../gateways` — lists a collection of gateways registered with the service. */
  async gatewayListByService(
    params: ServiceParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<GatewayCollection> {
    return this.request<GatewayCollection>("GET", GATEWAYS, {
      pathParams: serviceParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `HEAD .../gateways/{gatewayId}` — gets the entity state (Etag) version of a gateway. */
  async gatewayGetEntityTag(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("HEAD", GATEWAY, {
      pathParams: gatewayParams(params),
      responseType: "none",
      options,
    });
  }

  /** `GET .../gateways/{gatewayId}` — gets the details of a gateway. */
  async gatewayGet(params: GatewayParams, options: RequestOptions = {}): Promise<GatewayContract> {
    return this.request<GatewayContract>("GET", GATEWAY, {
      pathParams: gatewayParams(params),
      options,
    });
  }

  /** `PUT .../gateways/{gatewayId}` — creates or updates a gateway. */
  async gatewayCreateOrUpdate(
    params: GatewayParams,
    body: ResourceBody,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<GatewayContract> {
    return this.request<GatewayContract>("PUT", GATEWAY, {
      pathParams: gatewayParams(params),
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `PATCH .../gateways/{gatewayId}` — updates the details of a gateway. */
  async gatewayUpdate(
    params: GatewayParams,
    body: ResourceBody,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<GatewayContract> {
    return this.request<GatewayContract>("PATCH", GATEWAY, {
      pathParams: gatewayParams(params),
      headers: { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `DELETE .../gateways/{gatewayId}` — deletes a specific gateway. */
  async gatewayDelete(params: GatewayParams, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", GATEWAY, {
      pathParams: gatewayParams(params),
      headers: { "If-Match": ifMatch },
      options,
    });
  }

  /** `POST .../gateways/{gatewayId}/listKeys` — retrieves gateway keys. */
  async gatewayListKeys(params: GatewayParams, options: RequestOptions = {}): Promise<GatewayKeysContract> {
    return this.request<GatewayKeysContract>("POST", `${GATEWAY}/listKeys`, {
      pathParams: gatewayParams(params),
      options,
    });
  }

  /** `POST .../gateways/{gatewayId}/regenerateKey` — regenerates a gateway key. */
  async gatewayRegenerateKey(
    params: GatewayParams,
    body: ResourceBody,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", `${GATEWAY}/regenerateKey`, {
      pathParams: gatewayParams(params),
      body,
      options,
    });
  }

  /** `POST .../gateways/{gatewayId}/generateToken` — gets a shared access token for the gateway. */
  async gatewayGenerateToken(
    params: GatewayParams,
    body: ResourceBody,
    options: RequestOptions = {}
  ): Promise<GatewayTokenContract> {
    return this.request<GatewayTokenContract>("POST", `${GATEWAY}/generateToken`, {
      pathParams: gatewayParams(params),
      body,
      options,
    });
  }

  /** `GET .../gateways/{gatewayId}/hostnameConfigurations` — lists hostname configurations. */
  async gatewayHostnameConfigurationListByService(
    params: GatewayParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<GatewayHostnameConfigurationCollection> {
    return this.request<GatewayHostnameConfigurationCollection>("GET", HOSTNAMES, {
      pathParams: gatewayParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `HEAD .../hostnameConfigurations/{hcId}` — checks that a hostname configuration exists. */
  async gatewayHostnameConfigurationGetEntityTag(
    params: HostnameParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("HEAD", HOSTNAME, {
      pathParams: { ...gatewayParams(params), hcId: params.hcId },
      responseType: "none",
      options,
    });
  }

  /** `GET .../hostnameConfigurations/{hcId}` — gets hostname configuration details. */
  async gatewayHostnameConfigurationGet(
    params: HostnameParams,
    options: RequestOptions = {}
  ): Promise<GatewayHostnameConfigurationContract> {
    return this.request<GatewayHostnameConfigurationContract>("GET", HOSTNAME, {
      pathParams: { ...gatewayParams(params), hcId: params.hcId },
      options,
    });
  }

  /** `PUT .../hostnameConfigurations/{hcId}` — creates or updates a hostname configuration. */
  async gatewayHostnameConfigurationCreateOrUpdate(
    params: HostnameParams,
    body: ResourceBody,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<GatewayHostnameConfigurationContract> {
    return this.request<GatewayHostnameConfigurationContract>("PUT", HOSTNAME, {
      pathParams: { ...gatewayParams(params), hcId: params.hcId },
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `DELETE .../hostnameConfigurations/{hcId}` — deletes a hostname configuration. */
  async gatewayHostnameConfigurationDelete(
    params: HostnameParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", HOSTNAME, {
      pathParams: { ...gatewayParams(params), hcId: params.hcId },
      headers: { "If-Match": ifMatch },
      options,
    });
  }

  /** `GET .../gateways/{gatewayId}/apis` — lists the APIs associated with a gateway. */
  async gatewayApiListByService(
    params: GatewayParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<ApiCollection> {
    return this.request<ApiCollection>("GET", GATEWAY_APIS, {
      pathParams: gatewayParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `HEAD .../gateways/{gatewayId}/apis/{apiId}` — checks that an API is associated. */
  async gatewayApiGetEntityTag(params: GatewayApiParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("HEAD", GATEWAY_API, {
      pathParams: { ...gatewayParams(params), apiId: params.apiId },
      responseType: "none",
      options,
    });
  }

  /** `PUT .../gateways/{gatewayId}/apis/{apiId}` — adds an API to the gateway. */
  async gatewayApiCreateOrUpdate(
    params: GatewayApiParams,
    body: ResourceBody = {},
    options: RequestOptions = {}
  ): Promise<ApiContract> {
    return this.request<ApiContract>("PUT", GATEWAY_API, {
      pathParams: { ...gatewayParams(params), apiId: params.apiId },
      body,
      options,
    });
  }

  /** `DELETE .../gateways/{gatewayId}/apis/{apiId}` — removes an API from the gateway. */
  async gatewayApiDelete(params: GatewayApiParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", GATEWAY_API, {
      pathParams: { ...gatewayParams(params), apiId: params.apiId },
      options,
    });
  }

  /** `GET .../gateways/{gatewayId}/certificateAuthorities` — lists certificate authorities. */
  async gatewayCertificateAuthorityListByService(
    params: GatewayParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<GatewayCertificateAuthorityCollection> {
    return this.request<GatewayCertificateAuthorityCollection>("GET", AUTHORITIES, {
      pathParams: gatewayParams(params),
      query: listQuery(list),
      options,
    });
  }

  /** `HEAD .../certificateAuthorities/{certificateId}` — checks a certificate assignment. */
  async gatewayCertificateAuthorityGetEntityTag(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("HEAD", AUTHORITY, {
      pathParams: { ...gatewayParams(params), certificateId: params.certificateId },
      responseType: "none",
      options,
    });
  }

  /** `GET .../certificateAuthorities/{certificateId}` — gets certificate authority details. */
  async gatewayCertificateAuthorityGet(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<GatewayCertificateAuthorityContract> {
    return this.request<GatewayCertificateAuthorityContract>("GET", AUTHORITY, {
      pathParams: { ...gatewayParams(params), certificateId: params.certificateId },
      options,
    });
  }

  /** `PUT .../certificateAuthorities/{certificateId}` — assigns a certificate authority. */
  async gatewayCertificateAuthorityCreateOrUpdate(
    params: CertificateParams,
    body: ResourceBody,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<GatewayCertificateAuthorityContract> {
    return this.request<GatewayCertificateAuthorityContract>("PUT", AUTHORITY, {
      pathParams: { ...gatewayParams(params), certificateId: params.certificateId },
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `DELETE .../certificateAuthorities/{certificateId}` — removes a certificate authority. */
  async gatewayCertificateAuthorityDelete(
    params: CertificateParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", AUTHORITY, {
      pathParams: { ...gatewayParams(params), certificateId: params.certificateId },
      headers: { "If-Match": ifMatch },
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
    const url = this.buildUrl(pathTemplate, config.pathParams, {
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
        headers.set("Accept", JSON_CONTENT_TYPE);
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          headers.set("Content-Type", JSON_CONTENT_TYPE);
          body = JSON.stringify(config.body);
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
