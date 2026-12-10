/**
 * Zero-dependency TypeScript SDK for the Azure API Management Gateway service
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-32`).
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
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways",
    operationId: "Gateway_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}",
    operationId: "Gateway_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}",
    operationId: "Gateway_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}",
    operationId: "Gateway_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}",
    operationId: "Gateway_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}",
    operationId: "Gateway_Delete",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/listKeys",
    operationId: "Gateway_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/regenerateKey",
    operationId: "Gateway_RegenerateKey",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/generateToken",
    operationId: "Gateway_GenerateToken",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/hostnameConfigurations",
    operationId: "GatewayHostnameConfiguration_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/hostnameConfigurations/{hcId}",
    operationId: "GatewayHostnameConfiguration_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/hostnameConfigurations/{hcId}",
    operationId: "GatewayHostnameConfiguration_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/hostnameConfigurations/{hcId}",
    operationId: "GatewayHostnameConfiguration_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/hostnameConfigurations/{hcId}",
    operationId: "GatewayHostnameConfiguration_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/apis",
    operationId: "GatewayApi_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/apis/{apiId}",
    operationId: "GatewayApi_GetEntityTag",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/apis/{apiId}",
    operationId: "GatewayApi_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/apis/{apiId}",
    operationId: "GatewayApi_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/certificateAuthorities",
    operationId: "GatewayCertificateAuthority_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/certificateAuthorities/{certificateId}",
    operationId: "GatewayCertificateAuthority_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/certificateAuthorities/{certificateId}",
    operationId: "GatewayCertificateAuthority_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/certificateAuthorities/{certificateId}",
    operationId: "GatewayCertificateAuthority_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/gateways/{gatewayId}/certificateAuthorities/{certificateId}",
    operationId: "GatewayCertificateAuthority_Delete",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated gateway routes. */
export type PathValue = string | number | boolean;

/** Gateway resource representation. */
export interface GatewayContract {
  readonly properties?: GatewayPropertiesContract;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Gateway properties. */
export interface GatewayPropertiesContract {
  readonly description?: string;
  readonly locationData?: ResourceLocationDataContract;
}

/** Resource location data contract. */
export interface ResourceLocationDataContract {
  readonly name: string;
  readonly city?: string;
  readonly district?: string;
  readonly countryOrRegion?: string;
}

/** Paged collection of gateways. */
export interface GatewayCollection {
  readonly value?: readonly GatewayContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Gateway keys contract. */
export interface GatewayKeysContract {
  readonly primary?: string;
  readonly secondary?: string;
}

/** Gateway key regeneration request contract. */
export interface GatewayKeyRegenerationRequestContract {
  readonly keyType: string;
}

/** Gateway token request contract. */
export interface GatewayTokenRequestContract {
  readonly keyType: string;
  readonly expiry: string;
}

/** Gateway token contract. */
export interface GatewayTokenContract {
  readonly value?: string;
}

/** Gateway hostname configuration contract. */
export interface GatewayHostnameConfigurationContract {
  readonly properties?: GatewayHostnameConfigurationProperties;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Gateway hostname configuration properties. */
export interface GatewayHostnameConfigurationProperties {
  readonly hostname?: string;
  readonly certificateId?: string;
  readonly negotiateClientCertificate?: boolean;
  readonly tls10Enabled?: boolean;
  readonly tls11Enabled?: boolean;
  readonly http2Enabled?: boolean;
}

/** Paged collection of gateway hostname configurations. */
export interface GatewayHostnameConfigurationCollection {
  readonly value?: readonly GatewayHostnameConfigurationContract[];
  readonly nextLink?: string;
}

/** API contract summary returned by the gateway API association routes. */
export interface ApiContract {
  readonly properties?: ApiContractProperties;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** API contract properties. */
export interface ApiContractProperties {
  readonly displayName?: string;
  readonly apiRevision?: string;
  readonly description?: string;
  readonly serviceUrl?: string;
  readonly path: string;
  readonly protocols?: readonly string[];
}

/** Paged collection of APIs. */
export interface ApiCollection {
  readonly value?: readonly ApiContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Gateway/API association contract. */
export interface AssociationContract {
  readonly properties?: AssociationContractProperties;
}

/** Gateway/API association properties. */
export interface AssociationContractProperties {
  readonly provisioningState?: string;
}

/** Gateway certificate authority contract. */
export interface GatewayCertificateAuthorityContract {
  readonly properties?: GatewayCertificateAuthorityContractProperties;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Gateway certificate authority properties. */
export interface GatewayCertificateAuthorityContractProperties {
  readonly isTrusted?: boolean;
}

/** Paged collection of gateway certificate authorities. */
export interface GatewayCertificateAuthorityCollection {
  readonly value?: readonly GatewayCertificateAuthorityContract[];
  readonly nextLink?: string;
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
  signal?: AbortSignal;
  apiVersion?: string;
  /** `If-Match` entity tag used by conditional write operations. */
  ifMatch?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters for routes addressing a single gateway. */
export interface GatewayParams extends ServiceParams {
  gatewayId: string;
}

/** Parameters for routes addressing a gateway hostname configuration. */
export interface GatewayHostnameConfigurationParams extends GatewayParams {
  hcId: string;
}

/** Parameters for routes addressing a gateway API association. */
export interface GatewayApiParams extends GatewayParams {
  apiId: string;
}

/** Parameters for routes addressing a gateway certificate authority. */
export interface GatewayCertificateAuthorityParams extends GatewayParams {
  certificateId: string;
}

/** Parameters for paged gateway listings. */
export interface GatewayListParams extends ServiceParams {
  $filter?: string;
  $top?: number;
  $skip?: number;
}

/** Parameters for paged hostname configuration listings. */
export interface GatewayHostnameConfigurationListParams extends GatewayParams {
  $filter?: string;
  $top?: number;
  $skip?: number;
}

/** Parameters for paged gateway API listings. */
export interface GatewayApiListParams extends GatewayParams {
  $filter?: string;
  $top?: number;
  $skip?: number;
}

/** Parameters for paged gateway certificate authority listings. */
export interface GatewayCertificateAuthorityListParams extends GatewayParams {
  $filter?: string;
  $top?: number;
  $skip?: number;
}

/** Response returned by entity-tag (`HEAD`) probes. */
export interface EntityTagResult {
  readonly etag?: string;
}

/** Response returned by write operations carrying an `ETag` header. */
export interface EntityTagged<T> {
  readonly etag?: string;
  readonly body: T;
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
const DEFAULT_API_VERSION = "2021-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const GATEWAY_BASE = `${SERVICE_BASE}/gateways/{gatewayId}`;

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

  /** `GET .../service/{serviceName}/gateways` — lists gateways registered with the service. */
  async gatewayListByService(
    params: GatewayListParams,
    options: RequestOptions = {}
  ): Promise<GatewayCollection> {
    return this.request<GatewayCollection>(
      "GET",
      `${SERVICE_BASE}/gateways`,
      this.servicePath(params),
      { $filter: params.$filter, $top: params.$top, $skip: params.$skip },
      options
    );
  }

  /** `HEAD .../gateways/{gatewayId}` — returns the current entity tag of the gateway. */
  async gatewayGetEntityTag(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    return this.requestEntityTag("HEAD", GATEWAY_BASE, { gatewayId: params.gatewayId }, params, options);
  }

  /** `GET .../gateways/{gatewayId}` — gets the details of the gateway. */
  async gatewayGet(params: GatewayParams, options: RequestOptions = {}): Promise<GatewayContract> {
    return this.request<GatewayContract>(
      "GET",
      GATEWAY_BASE,
      { ...this.servicePath(params), gatewayId: params.gatewayId },
      {},
      options
    );
  }

  /** `PUT .../gateways/{gatewayId}` — creates or updates a gateway. */
  async gatewayCreateOrUpdate(
    params: GatewayParams,
    body: GatewayContract,
    options: RequestOptions = {}
  ): Promise<GatewayContract> {
    return this.request<GatewayContract>(
      "PUT",
      GATEWAY_BASE,
      { ...this.servicePath(params), gatewayId: params.gatewayId },
      {},
      options,
      body
    );
  }

  /** `PATCH .../gateways/{gatewayId}` — updates the details of a gateway. */
  async gatewayUpdate(
    params: GatewayParams,
    body: GatewayContract,
    options: RequestOptions = {}
  ): Promise<GatewayContract> {
    return this.request<GatewayContract>(
      "PATCH",
      GATEWAY_BASE,
      { ...this.servicePath(params), gatewayId: params.gatewayId },
      {},
      options,
      body
    );
  }

  /** `DELETE .../gateways/{gatewayId}` — deletes the gateway. */
  async gatewayDelete(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      GATEWAY_BASE,
      { ...this.servicePath(params), gatewayId: params.gatewayId },
      {},
      options
    );
  }

  /** `POST .../gateways/{gatewayId}/listKeys` — retrieves gateway keys. */
  async gatewayListKeys(
    params: GatewayParams,
    options: RequestOptions = {}
  ): Promise<GatewayKeysContract> {
    return this.request<GatewayKeysContract>(
      "POST",
      `${GATEWAY_BASE}/listKeys`,
      { ...this.servicePath(params), gatewayId: params.gatewayId },
      {},
      options
    );
  }

  /** `POST .../gateways/{gatewayId}/regenerateKey` — regenerates a gateway key. */
  async gatewayRegenerateKey(
    params: GatewayParams,
    body: GatewayKeyRegenerationRequestContract,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "POST",
      `${GATEWAY_BASE}/regenerateKey`,
      { ...this.servicePath(params), gatewayId: params.gatewayId },
      {},
      options,
      body
    );
  }

  /** `POST .../gateways/{gatewayId}/generateToken` — gets a shared access authorization token. */
  async gatewayGenerateToken(
    params: GatewayParams,
    body: GatewayTokenRequestContract,
    options: RequestOptions = {}
  ): Promise<GatewayTokenContract> {
    return this.request<GatewayTokenContract>(
      "POST",
      `${GATEWAY_BASE}/generateToken`,
      { ...this.servicePath(params), gatewayId: params.gatewayId },
      {},
      options,
      body
    );
  }

  /** `GET .../gateways/{gatewayId}/hostnameConfigurations` — lists hostname configurations. */
  async gatewayHostnameConfigurationListByService(
    params: GatewayHostnameConfigurationListParams,
    options: RequestOptions = {}
  ): Promise<GatewayHostnameConfigurationCollection> {
    return this.request<GatewayHostnameConfigurationCollection>(
      "GET",
      `${GATEWAY_BASE}/hostnameConfigurations`,
      { ...this.servicePath(params), gatewayId: params.gatewayId },
      { $filter: params.$filter, $top: params.$top, $skip: params.$skip },
      options
    );
  }

  /** `HEAD .../hostnameConfigurations/{hcId}` — returns the entity tag of a hostname configuration. */
  async gatewayHostnameConfigurationGetEntityTag(
    params: GatewayHostnameConfigurationParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    return this.requestEntityTag(
      "HEAD",
      `${GATEWAY_BASE}/hostnameConfigurations/{hcId}`,
      { gatewayId: params.gatewayId, hcId: params.hcId },
      params,
      options
    );
  }

  /** `GET .../hostnameConfigurations/{hcId}` — gets a hostname configuration. */
  async gatewayHostnameConfigurationGet(
    params: GatewayHostnameConfigurationParams,
    options: RequestOptions = {}
  ): Promise<GatewayHostnameConfigurationContract> {
    return this.request<GatewayHostnameConfigurationContract>(
      "GET",
      `${GATEWAY_BASE}/hostnameConfigurations/{hcId}`,
      { ...this.servicePath(params), gatewayId: params.gatewayId, hcId: params.hcId },
      {},
      options
    );
  }

  /** `PUT .../hostnameConfigurations/{hcId}` — creates or updates a hostname configuration. */
  async gatewayHostnameConfigurationCreateOrUpdate(
    params: GatewayHostnameConfigurationParams,
    body: GatewayHostnameConfigurationContract,
    options: RequestOptions = {}
  ): Promise<GatewayHostnameConfigurationContract> {
    return this.request<GatewayHostnameConfigurationContract>(
      "PUT",
      `${GATEWAY_BASE}/hostnameConfigurations/{hcId}`,
      { ...this.servicePath(params), gatewayId: params.gatewayId, hcId: params.hcId },
      {},
      options,
      body
    );
  }

  /** `DELETE .../hostnameConfigurations/{hcId}` — deletes a hostname configuration. */
  async gatewayHostnameConfigurationDelete(
    params: GatewayHostnameConfigurationParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      `${GATEWAY_BASE}/hostnameConfigurations/{hcId}`,
      { ...this.servicePath(params), gatewayId: params.gatewayId, hcId: params.hcId },
      {},
      options
    );
  }

  /** `GET .../gateways/{gatewayId}/apis` — lists APIs associated with the gateway. */
  async gatewayApiListByService(
    params: GatewayApiListParams,
    options: RequestOptions = {}
  ): Promise<ApiCollection> {
    return this.request<ApiCollection>(
      "GET",
      `${GATEWAY_BASE}/apis`,
      { ...this.servicePath(params), gatewayId: params.gatewayId },
      { $filter: params.$filter, $top: params.$top, $skip: params.$skip },
      options
    );
  }

  /** `HEAD .../apis/{apiId}` — returns the entity tag of a gateway API association. */
  async gatewayApiGetEntityTag(
    params: GatewayApiParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    return this.requestEntityTag(
      "HEAD",
      `${GATEWAY_BASE}/apis/{apiId}`,
      { gatewayId: params.gatewayId, apiId: params.apiId },
      params,
      options
    );
  }

  /** `PUT .../apis/{apiId}` — adds an API to the gateway. */
  async gatewayApiCreateOrUpdate(
    params: GatewayApiParams,
    body: AssociationContract,
    options: RequestOptions = {}
  ): Promise<ApiContract> {
    return this.request<ApiContract>(
      "PUT",
      `${GATEWAY_BASE}/apis/{apiId}`,
      { ...this.servicePath(params), gatewayId: params.gatewayId, apiId: params.apiId },
      {},
      options,
      body
    );
  }

  /** `DELETE .../apis/{apiId}` — deletes an API from the gateway. */
  async gatewayApiDelete(params: GatewayApiParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      `${GATEWAY_BASE}/apis/{apiId}`,
      { ...this.servicePath(params), gatewayId: params.gatewayId, apiId: params.apiId },
      {},
      options
    );
  }

  /** `GET .../gateways/{gatewayId}/certificateAuthorities` — lists certificate authorities. */
  async gatewayCertificateAuthorityListByService(
    params: GatewayCertificateAuthorityListParams,
    options: RequestOptions = {}
  ): Promise<GatewayCertificateAuthorityCollection> {
    return this.request<GatewayCertificateAuthorityCollection>(
      "GET",
      `${GATEWAY_BASE}/certificateAuthorities`,
      { ...this.servicePath(params), gatewayId: params.gatewayId },
      { $filter: params.$filter, $top: params.$top, $skip: params.$skip },
      options
    );
  }

  /** `HEAD .../certificateAuthorities/{certificateId}` — returns the entity tag of an assignment. */
  async gatewayCertificateAuthorityGetEntityTag(
    params: GatewayCertificateAuthorityParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    return this.requestEntityTag(
      "HEAD",
      `${GATEWAY_BASE}/certificateAuthorities/{certificateId}`,
      { gatewayId: params.gatewayId, certificateId: params.certificateId },
      params,
      options
    );
  }

  /** `GET .../certificateAuthorities/{certificateId}` — gets an assigned certificate authority. */
  async gatewayCertificateAuthorityGet(
    params: GatewayCertificateAuthorityParams,
    options: RequestOptions = {}
  ): Promise<GatewayCertificateAuthorityContract> {
    return this.request<GatewayCertificateAuthorityContract>(
      "GET",
      `${GATEWAY_BASE}/certificateAuthorities/{certificateId}`,
      { ...this.servicePath(params), gatewayId: params.gatewayId, certificateId: params.certificateId },
      {},
      options
    );
  }

  /** `PUT .../certificateAuthorities/{certificateId}` — assigns a certificate authority. */
  async gatewayCertificateAuthorityCreateOrUpdate(
    params: GatewayCertificateAuthorityParams,
    body: GatewayCertificateAuthorityContract,
    options: RequestOptions = {}
  ): Promise<GatewayCertificateAuthorityContract> {
    return this.request<GatewayCertificateAuthorityContract>(
      "PUT",
      `${GATEWAY_BASE}/certificateAuthorities/{certificateId}`,
      { ...this.servicePath(params), gatewayId: params.gatewayId, certificateId: params.certificateId },
      {},
      options,
      body
    );
  }

  /** `DELETE .../certificateAuthorities/{certificateId}` — removes a certificate authority. */
  async gatewayCertificateAuthorityDelete(
    params: GatewayCertificateAuthorityParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      `${GATEWAY_BASE}/certificateAuthorities/{certificateId}`,
      { ...this.servicePath(params), gatewayId: params.gatewayId, certificateId: params.certificateId },
      {},
      options
    );
  }

  private servicePath(params: ServiceParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private async requestEntityTag(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    params: ServiceParams,
    options: RequestOptions
  ): Promise<EntityTagResult> {
    const url = this.buildUrl(pathTemplate, { ...this.servicePath(params), ...pathParams }, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const response = await this.send(method, url, options, undefined);
    const etag = response.headers.get("ETag");
    return etag === null ? {} : { etag };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async send(
    method: string,
    url: URL,
    options: RequestOptions,
    body: unknown
  ): Promise<Response> {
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
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseBody(text, false, response.status);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${url.pathname}`);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const response = await this.send(method, url, options, body);
    const text = await response.text();
    return parseBody(text, true, response.status) as T;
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
