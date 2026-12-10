/**
 * Zero-dependency TypeScript SDK for the Azure API Management Gateway API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-34`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const GATEWAY_COLLECTION = `${SERVICE_ROOT}/gateways`;
const GATEWAY_ROOT = `${GATEWAY_COLLECTION}/{gatewayId}`;
const HOSTNAME_ROOT = `${GATEWAY_ROOT}/hostnameConfigurations`;
const HOSTNAME = `${HOSTNAME_ROOT}/{hcId}`;
const GATEWAY_API_ROOT = `${GATEWAY_ROOT}/apis`;
const GATEWAY_API = `${GATEWAY_API_ROOT}/{apiId}`;
const CERTIFICATE_AUTHORITY_ROOT = `${GATEWAY_ROOT}/certificateAuthorities`;
const CERTIFICATE_AUTHORITY = `${CERTIFICATE_AUTHORITY_ROOT}/{certificateId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: GATEWAY_COLLECTION, operationId: "Gateway_ListByService" },
  { method: "HEAD", path: GATEWAY_ROOT, operationId: "Gateway_GetEntityTag" },
  { method: "GET", path: GATEWAY_ROOT, operationId: "Gateway_Get" },
  { method: "PUT", path: GATEWAY_ROOT, operationId: "Gateway_CreateOrUpdate" },
  { method: "PATCH", path: GATEWAY_ROOT, operationId: "Gateway_Update" },
  { method: "DELETE", path: GATEWAY_ROOT, operationId: "Gateway_Delete" },
  { method: "POST", path: `${GATEWAY_ROOT}/listKeys`, operationId: "Gateway_ListKeys" },
  { method: "POST", path: `${GATEWAY_ROOT}/regenerateKey`, operationId: "Gateway_RegenerateKey" },
  { method: "POST", path: `${GATEWAY_ROOT}/generateToken`, operationId: "Gateway_GenerateToken" },
  { method: "GET", path: HOSTNAME_ROOT, operationId: "GatewayHostnameConfiguration_ListByService" },
  { method: "HEAD", path: HOSTNAME, operationId: "GatewayHostnameConfiguration_GetEntityTag" },
  { method: "GET", path: HOSTNAME, operationId: "GatewayHostnameConfiguration_Get" },
  { method: "PUT", path: HOSTNAME, operationId: "GatewayHostnameConfiguration_CreateOrUpdate" },
  { method: "DELETE", path: HOSTNAME, operationId: "GatewayHostnameConfiguration_Delete" },
  { method: "GET", path: GATEWAY_API_ROOT, operationId: "GatewayApi_ListByService" },
  { method: "HEAD", path: GATEWAY_API, operationId: "GatewayApi_GetEntityTag" },
  { method: "PUT", path: GATEWAY_API, operationId: "GatewayApi_CreateOrUpdate" },
  { method: "DELETE", path: GATEWAY_API, operationId: "GatewayApi_Delete" },
  { method: "GET", path: CERTIFICATE_AUTHORITY_ROOT, operationId: "GatewayCertificateAuthority_ListByService" },
  { method: "HEAD", path: CERTIFICATE_AUTHORITY, operationId: "GatewayCertificateAuthority_GetEntityTag" },
  { method: "GET", path: CERTIFICATE_AUTHORITY, operationId: "GatewayCertificateAuthority_Get" },
  { method: "PUT", path: CERTIFICATE_AUTHORITY, operationId: "GatewayCertificateAuthority_CreateOrUpdate" },
  { method: "DELETE", path: CERTIFICATE_AUTHORITY, operationId: "GatewayCertificateAuthority_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters shared by every operation of the service. */
export interface ScopeParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Path parameters addressing a single gateway. */
export interface GatewayParams extends ScopeParams {
  readonly gatewayId: string;
}

/** Path parameters addressing a gateway hostname configuration. */
export interface HostnameParams extends GatewayParams {
  readonly hcId: string;
}

/** Path parameters addressing an API associated with a gateway. */
export interface GatewayApiParams extends GatewayParams {
  readonly apiId: string;
}

/** Path parameters addressing a certificate authority of a gateway. */
export interface CertificateAuthorityParams extends GatewayParams {
  readonly certificateId: string;
}

/** OData collection query parameters. */
export interface ListQuery {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly ifMatch?: string;
}

/** Per-call options for operations where `If-Match` is mandatory. */
export type IfMatchOptions = RequestOptions & { readonly ifMatch: string };

/** Entity tag returned by `HEAD` operations. */
export interface EntityTag {
  readonly etag: string | null;
}

/** Geographic location metadata of a gateway resource. */
export interface ResourceLocationData {
  readonly name?: string;
  readonly city?: string;
  readonly district?: string;
  readonly country?: string;
  readonly region?: string;
}

/** Gateway resource properties. */
export interface GatewayProperties {
  readonly description?: string;
  readonly provisioningState?: string;
  readonly resourceId?: string;
  readonly locationData?: ResourceLocationData;
}

/** Gateway resource body. */
export interface GatewayContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: GatewayProperties;
}

/** Gateway keys returned by the `listKeys` operation. */
export interface GatewayKeysContract {
  readonly primary?: string;
  readonly secondary?: string;
}

/** Key regeneration request body. */
export interface GatewayKeyRegenerationRequestContract {
  readonly keyType?: string;
}

/** Shared access token request body. */
export interface GatewayTokenRequestContract {
  readonly keyType?: string;
  readonly expiry?: string;
}

/** Shared access token response body. */
export interface GatewayTokenContract {
  readonly value?: string;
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

/** Gateway hostname configuration body. */
export interface GatewayHostnameConfigurationContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: GatewayHostnameConfigurationProperties;
}

/** API association body. */
export interface AssociationContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: { readonly provisioningState?: string };
}

/** API resource body. */
export interface ApiContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly displayName?: string;
    readonly description?: string;
    readonly path?: string;
    readonly serviceUrl?: string;
    readonly protocol?: string;
    readonly apiRevision?: string;
    readonly apiVersion?: string;
    readonly isCurrent?: boolean;
    readonly isOnline?: boolean;
    readonly subscriptionRequired?: boolean;
  };
}

/** Gateway certificate authority properties. */
export interface GatewayCertificateAuthorityProperties {
  readonly isTrusted?: boolean;
}

/** Gateway certificate authority body. */
export interface GatewayCertificateAuthorityContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: GatewayCertificateAuthorityProperties;
}

/** Paged collection envelope. */
export interface Collection<T> {
  readonly value?: readonly T[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Collection of gateways. */
export type GatewayCollection = Collection<GatewayContract>;

/** Collection of gateway hostname configurations. */
export type GatewayHostnameConfigurationCollection = Collection<GatewayHostnameConfigurationContract>;

/** Collection of APIs. */
export type ApiCollection = Collection<ApiContract>;

/** Collection of gateway certificate authorities. */
export type GatewayCertificateAuthorityCollection = Collection<GatewayCertificateAuthorityContract>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value (default `2022-09-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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
const DEFAULT_API_VERSION = "2022-09-01-preview";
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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole: string, key: string): string => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function scopeValues(params: ScopeParams): Record<string, string> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function gatewayValues(params: GatewayParams): Record<string, string> {
  return { ...scopeValues(params), gatewayId: params.gatewayId };
}

function hostnameValues(params: HostnameParams): Record<string, string> {
  return { ...gatewayValues(params), hcId: params.hcId };
}

function gatewayApiValues(params: GatewayApiParams): Record<string, string> {
  return { ...gatewayValues(params), apiId: params.apiId };
}

function certificateAuthorityValues(params: CertificateAuthorityParams): Record<string, string> {
  return { ...gatewayValues(params), certificateId: params.certificateId };
}

function listQuery(params: ListQuery): Record<string, QueryValue> {
  return { $filter: params.filter, $top: params.top, $skip: params.skip };
}

/**
 * Typed client for the Azure API Management Gateway API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const gateways = await client.listGateways({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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
  buildUrl(path: string, values: Record<string, string> = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const url = new URL(`${base}${fill(path, values)}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../gateways` — lists gateways registered with the service. */
  async listGateways(params: ScopeParams & ListQuery, options: RequestOptions = {}): Promise<GatewayCollection> {
    return this.request<GatewayCollection>(
      "GET",
      GATEWAY_COLLECTION,
      scopeValues(params),
      listQuery(params),
      undefined,
      options
    );
  }

  /** `HEAD .../gateways/{gatewayId}` — entity tag of a gateway. */
  async getGatewayEntityTag(params: GatewayParams, options: RequestOptions = {}): Promise<EntityTag> {
    return this.requestEntityTag(GATEWAY_ROOT, gatewayValues(params), options);
  }

  /** `GET .../gateways/{gatewayId}` — details of a gateway. */
  async getGateway(params: GatewayParams, options: RequestOptions = {}): Promise<GatewayContract> {
    return this.request<GatewayContract>("GET", GATEWAY_ROOT, gatewayValues(params), {}, undefined, options);
  }

  /** `PUT .../gateways/{gatewayId}` — creates or updates a gateway. */
  async createOrUpdateGateway(
    params: GatewayParams,
    body: GatewayContract,
    options: RequestOptions = {}
  ): Promise<GatewayContract> {
    return this.request<GatewayContract>("PUT", GATEWAY_ROOT, gatewayValues(params), {}, body, options);
  }

  /** `PATCH .../gateways/{gatewayId}` — updates a gateway. */
  async updateGateway(
    params: GatewayParams,
    body: GatewayContract,
    options: IfMatchOptions
  ): Promise<GatewayContract> {
    return this.request<GatewayContract>("PATCH", GATEWAY_ROOT, gatewayValues(params), {}, body, options);
  }

  /** `DELETE .../gateways/{gatewayId}` — deletes a gateway. */
  async deleteGateway(params: GatewayParams, options: IfMatchOptions): Promise<void> {
    await this.request<undefined>("DELETE", GATEWAY_ROOT, gatewayValues(params), {}, undefined, options);
  }

  /** `POST .../gateways/{gatewayId}/listKeys` — retrieves gateway keys. */
  async listGatewayKeys(params: GatewayParams, options: RequestOptions = {}): Promise<GatewayKeysContract> {
    return this.request<GatewayKeysContract>(
      "POST",
      `${GATEWAY_ROOT}/listKeys`,
      gatewayValues(params),
      {},
      undefined,
      options
    );
  }

  /** `POST .../gateways/{gatewayId}/regenerateKey` — regenerates a gateway key. */
  async regenerateGatewayKey(
    params: GatewayParams,
    body: GatewayKeyRegenerationRequestContract,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${GATEWAY_ROOT}/regenerateKey`,
      gatewayValues(params),
      {},
      body,
      options
    );
  }

  /** `POST .../gateways/{gatewayId}/generateToken` — shared access token for the gateway. */
  async generateGatewayToken(
    params: GatewayParams,
    body: GatewayTokenRequestContract,
    options: RequestOptions = {}
  ): Promise<GatewayTokenContract> {
    return this.request<GatewayTokenContract>(
      "POST",
      `${GATEWAY_ROOT}/generateToken`,
      gatewayValues(params),
      {},
      body,
      options
    );
  }

  /** `GET .../hostnameConfigurations` — hostname configurations of a gateway. */
  async listGatewayHostnameConfigurations(
    params: GatewayParams & ListQuery,
    options: RequestOptions = {}
  ): Promise<GatewayHostnameConfigurationCollection> {
    return this.request<GatewayHostnameConfigurationCollection>(
      "GET",
      HOSTNAME_ROOT,
      gatewayValues(params),
      listQuery(params),
      undefined,
      options
    );
  }

  /** `HEAD .../hostnameConfigurations/{hcId}` — entity tag of a hostname configuration. */
  async getGatewayHostnameConfigurationEntityTag(
    params: HostnameParams,
    options: RequestOptions = {}
  ): Promise<EntityTag> {
    return this.requestEntityTag(HOSTNAME, hostnameValues(params), options);
  }

  /** `GET .../hostnameConfigurations/{hcId}` — details of a hostname configuration. */
  async getGatewayHostnameConfiguration(
    params: HostnameParams,
    options: RequestOptions = {}
  ): Promise<GatewayHostnameConfigurationContract> {
    return this.request<GatewayHostnameConfigurationContract>(
      "GET",
      HOSTNAME,
      hostnameValues(params),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../hostnameConfigurations/{hcId}` — creates or updates a hostname configuration. */
  async createOrUpdateGatewayHostnameConfiguration(
    params: HostnameParams,
    body: GatewayHostnameConfigurationContract,
    options: RequestOptions = {}
  ): Promise<GatewayHostnameConfigurationContract> {
    return this.request<GatewayHostnameConfigurationContract>(
      "PUT",
      HOSTNAME,
      hostnameValues(params),
      {},
      body,
      options
    );
  }

  /** `DELETE .../hostnameConfigurations/{hcId}` — removes a hostname configuration. */
  async deleteGatewayHostnameConfiguration(params: HostnameParams, options: IfMatchOptions): Promise<void> {
    await this.request<undefined>("DELETE", HOSTNAME, hostnameValues(params), {}, undefined, options);
  }

  /** `GET .../gateways/{gatewayId}/apis` — APIs associated with a gateway. */
  async listGatewayApis(
    params: GatewayParams & ListQuery,
    options: RequestOptions = {}
  ): Promise<ApiCollection> {
    return this.request<ApiCollection>(
      "GET",
      GATEWAY_API_ROOT,
      gatewayValues(params),
      listQuery(params),
      undefined,
      options
    );
  }

  /** `HEAD .../apis/{apiId}` — entity tag of an API association. */
  async getGatewayApiEntityTag(params: GatewayApiParams, options: RequestOptions = {}): Promise<EntityTag> {
    return this.requestEntityTag(GATEWAY_API, gatewayApiValues(params), options);
  }

  /** `PUT .../apis/{apiId}` — adds an API to the gateway. */
  async createOrUpdateGatewayApi(
    params: GatewayApiParams,
    body: AssociationContract,
    options: RequestOptions = {}
  ): Promise<ApiContract> {
    return this.request<ApiContract>("PUT", GATEWAY_API, gatewayApiValues(params), {}, body, options);
  }

  /** `DELETE .../apis/{apiId}` — removes an API from the gateway. */
  async deleteGatewayApi(params: GatewayApiParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", GATEWAY_API, gatewayApiValues(params), {}, undefined, options);
  }

  /** `GET .../certificateAuthorities` — certificate authorities of a gateway. */
  async listGatewayCertificateAuthorities(
    params: GatewayParams & ListQuery,
    options: RequestOptions = {}
  ): Promise<GatewayCertificateAuthorityCollection> {
    return this.request<GatewayCertificateAuthorityCollection>(
      "GET",
      CERTIFICATE_AUTHORITY_ROOT,
      gatewayValues(params),
      listQuery(params),
      undefined,
      options
    );
  }

  /** `HEAD .../certificateAuthorities/{certificateId}` — entity tag of a certificate authority. */
  async getGatewayCertificateAuthorityEntityTag(
    params: CertificateAuthorityParams,
    options: RequestOptions = {}
  ): Promise<EntityTag> {
    return this.requestEntityTag(CERTIFICATE_AUTHORITY, certificateAuthorityValues(params), options);
  }

  /** `GET .../certificateAuthorities/{certificateId}` — details of a certificate authority. */
  async getGatewayCertificateAuthority(
    params: CertificateAuthorityParams,
    options: RequestOptions = {}
  ): Promise<GatewayCertificateAuthorityContract> {
    return this.request<GatewayCertificateAuthorityContract>(
      "GET",
      CERTIFICATE_AUTHORITY,
      certificateAuthorityValues(params),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../certificateAuthorities/{certificateId}` — assigns a certificate authority. */
  async createOrUpdateGatewayCertificateAuthority(
    params: CertificateAuthorityParams,
    body: GatewayCertificateAuthorityContract,
    options: RequestOptions = {}
  ): Promise<GatewayCertificateAuthorityContract> {
    return this.request<GatewayCertificateAuthorityContract>(
      "PUT",
      CERTIFICATE_AUTHORITY,
      certificateAuthorityValues(params),
      {},
      body,
      options
    );
  }

  /** `DELETE .../certificateAuthorities/{certificateId}` — removes a certificate authority. */
  async deleteGatewayCertificateAuthority(
    params: CertificateAuthorityParams,
    options: IfMatchOptions
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      CERTIFICATE_AUTHORITY,
      certificateAuthorityValues(params),
      {},
      undefined,
      options
    );
  }

  private async requestEntityTag(
    path: string,
    values: Record<string, string>,
    options: RequestOptions
  ): Promise<EntityTag> {
    const response = await this.send("HEAD", this.buildUrl(path, values), undefined, options);
    return { etag: response.headers.get("ETag") };
  }

  private async request<T>(
    method: string,
    path: string,
    values: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, this.buildUrl(path, values, query), body, options);
    if (response.status === 204) {
      return undefined as unknown as T;
    }
    const text = await response.text();
    if (text.length === 0) {
      return undefined as unknown as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", response.status, text);
    }
  }

  private async send(method: string, url: URL, body: unknown, options: RequestOptions): Promise<Response> {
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
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${this.accessToken}`);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        if (response.ok) {
          return response;
        }
        const parsed = parseBody(await response.text());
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
