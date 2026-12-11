/**
 * Zero-dependency TypeScript SDK for the Azure API Management Gateway resource
 * provider (api-version 2022-04-01-preview).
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
const GATEWAYS = `${SERVICE_BASE}/gateways`;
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

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** The Resource definition shared by every API Management entity. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Gateway details. */
export interface GatewayContract extends Resource {
  readonly properties?: {
    readonly description?: string;
    readonly locationData?: { readonly name?: string; readonly city?: string; readonly countryOrRegion?: string };
    readonly provisioningState?: string;
    readonly targetResource?: { readonly id?: string };
  };
}

/** Paged collection of Gateway entities. */
export interface GatewayCollection {
  readonly nextLink?: string;
  readonly value?: readonly GatewayContract[];
}

/** Gateway keys contract. */
export interface GatewayKeysContract {
  readonly primary?: string;
  readonly secondary?: string;
}

/** Gateway token request contract. */
export interface GatewayTokenRequestContract {
  readonly expiry: string;
  readonly keyType: "primary" | "secondary";
}

/** Gateway token contract. */
export interface GatewayTokenContract {
  readonly value?: string;
}

/** Gateway key regeneration request contract. */
export interface GatewayKeyRegenerationRequestContract {
  readonly keyType: "primary" | "secondary";
}

/** Gateway hostname configuration details. */
export interface GatewayHostnameConfigurationContract extends Resource {
  readonly properties?: {
    readonly certificateId?: string;
    readonly hostname?: string;
    readonly http2Enabled?: boolean;
    readonly negotiateClientCertificate?: boolean;
    readonly tls10Enabled?: boolean;
    readonly tls11Enabled?: boolean;
  };
}

/** Paged collection of hostname configurations. */
export interface GatewayHostnameConfigurationCollection {
  readonly nextLink?: string;
  readonly value?: readonly GatewayHostnameConfigurationContract[];
}

/** Association contract for the gateway API. */
export interface AssociationContract {
  readonly properties?: { readonly provisioningState?: string };
}

/** API contract (subset used by the gateway API association). */
export interface ApiContract extends Resource {
  readonly properties?: {
    readonly apiRevision?: string;
    readonly displayName?: string;
    readonly path?: string;
    readonly serviceUrl?: string;
    readonly subscriptionRequired?: boolean;
  };
}

/** Paged collection of API entities. */
export interface ApiCollection {
  readonly nextLink?: string;
  readonly value?: readonly ApiContract[];
}

/** Gateway certificate authority details. */
export interface GatewayCertificateAuthorityContract extends Resource {
  readonly properties?: { readonly isTrusted?: boolean };
}

/** Paged collection of certificate authorities. */
export interface GatewayCertificateAuthorityCollection {
  readonly nextLink?: string;
  readonly value?: readonly GatewayCertificateAuthorityContract[];
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error Response. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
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
  readonly ifMatch?: string;
}

/** Parameters identifying an API Management service instance. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters identifying a single gateway entity. */
export interface GatewayParams extends ServiceParams {
  readonly gatewayId: string;
}

/** Parameters identifying a gateway hostname configuration. */
export interface HostnameParams extends GatewayParams {
  readonly hcId: string;
}

/** Parameters identifying an API associated with a gateway. */
export interface GatewayApiParams extends GatewayParams {
  readonly apiId: string;
}

/** Parameters identifying a certificate authority assignment. */
export interface AuthorityParams extends GatewayParams {
  readonly certificateId: string;
}

/** Optional paging/filter parameters for the gateway list operation. */
export interface GatewayListParams extends ServiceParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Optional paging/filter parameters for the hostname configuration list operation. */
export interface HostnameListParams extends GatewayParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Optional paging/filter parameters for the gateway API list operation. */
export interface GatewayApiListParams extends GatewayParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Optional paging/filter parameters for the certificate authority list operation. */
export interface AuthorityListParams extends GatewayParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Mutating gateway request payload. */
export interface GatewayUpsertParams extends GatewayParams {
  readonly body: GatewayContract;
}

/** Partial gateway update payload. */
export interface GatewayUpdateParams extends GatewayParams {
  readonly body: GatewayContract;
}

/** Mutating hostname configuration request payload. */
export interface HostnameUpsertParams extends HostnameParams {
  readonly body: GatewayHostnameConfigurationContract;
}

/** Mutating gateway API association payload. */
export interface GatewayApiUpsertParams extends GatewayApiParams {
  readonly body?: AssociationContract;
}

/** Mutating certificate authority payload. */
export interface AuthorityUpsertParams extends AuthorityParams {
  readonly body: GatewayCertificateAuthorityContract;
}

/** Token generation payload. */
export interface GenerateTokenParams extends GatewayParams {
  readonly body: GatewayTokenRequestContract;
}

/** Key regeneration payload. */
export interface RegenerateKeyParams extends GatewayParams {
  readonly body: GatewayKeyRegenerationRequestContract;
}

/** Envelope returned by the entity-tag (HEAD) operation. */
export interface EntityTagResult {
  readonly etag: string | null;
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
const DEFAULT_API_VERSION = "2022-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Hard limits that keep hostile payloads from exhausting the process. */
const MAX_PATH_PARAM_LENGTH = 1024;
const MAX_PAYLOAD_DEPTH = 32;
const MAX_PAYLOAD_NODES = 10_000;

/** Keys that can rewrite an object prototype when merged or assigned. */
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

/** Traversal, separator, origin-override and control characters in a path value. */
const UNSAFE_PATH_PATTERN = /(?:\.\.|\/|\\|@|\?|#|%|[\u0000-\u001f\u007f])/;

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME_PATTERN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Header values must never contain CR, LF or other control characters. */
const HEADER_VALUE_PATTERN = /[\u0000-\u0008\u000a-\u001f\u007f]/;

/** Query parameter names accepted by this API surface. */
const QUERY_KEY_PATTERN = /^[A-Za-z0-9$_.-]+$/;

/** One decoded HTTP response with the interesting metadata preserved. */
interface ResponseEnvelope<T> {
  readonly status: number;
  readonly etag: string | null;
  readonly data: T;
}

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (HEADER_VALUE_PATTERN.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0 || raw.length > MAX_PATH_PARAM_LENGTH || UNSAFE_PATH_PATTERN.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw.slice(0, 64)}`);
  }
  return encodeURIComponent(raw);
}

function sanitizeQueryKey(key: string): string {
  if (FORBIDDEN_KEYS.has(key) || !QUERY_KEY_PATTERN.test(key)) {
    throw new Error(`Unsafe query parameter: ${key.slice(0, 64)}`);
  }
  return key;
}

/**
 * Walk a request payload iteratively (no recursion, so a deeply nested document
 * can never overflow the stack) and reject prototype-polluting keys, excessive
 * nesting and oversized documents.
 */
function assertSafePayload(payload: unknown): void {
  const stack: { value: unknown; depth: number }[] = [{ value: payload, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new Error("Unsafe payload: too many nodes");
    }
    if (entry.depth > MAX_PAYLOAD_DEPTH) {
      throw new Error("Unsafe payload: nesting too deep");
    }
    const value = entry.value;
    if (value === null || typeof value !== "object") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
      continue;
    }
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Unsafe payload: forbidden key ${key}`);
      }
      stack.push({ value: child, depth: entry.depth + 1 });
    }
  }
}

/** Remove any secret material from a message before it can reach a log or error. */
function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let safe = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      safe = safe.split(secret).join("[redacted]");
    }
  }
  return safe;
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

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function gatewayPathParams(params: GatewayParams): Record<string, PathValue> {
  return { ...servicePathParams(params), gatewayId: params.gatewayId };
}

function optionalQuery(entries: Record<string, QueryValue>): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined && value !== null) {
      query[sanitizeQueryKey(key)] = value;
    }
  }
  return query;
}

function listQuery(params: { filter?: string; top?: number; skip?: number }): Record<string, QueryValue> {
  return optionalQuery({ "$filter": params.filter, "$top": params.top, "$skip": params.skip });
}

/**
 * Typed client for the Azure API Management Gateway resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const gateways = await client.gatewayListByService({ subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim" });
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
  private refreshInFlight: Promise<string | undefined> | null = null;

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
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Credentials are not allowed in the base URL");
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
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(sanitizeQueryKey(key), String(value));
      }
    }
    return url;
  }

  /** `GET .../gateways` — lists a collection of gateways registered with the service instance. */
  async gatewayListByService(params: GatewayListParams, options: RequestOptions = {}): Promise<GatewayCollection> {
    const response = await this.request<GatewayCollection>("GET", GATEWAYS, servicePathParams(params), listQuery(params), options);
    return response.data;
  }

  /** `HEAD .../gateways/{gatewayId}` — gets the entity state (ETag) version of the gateway. */
  async gatewayGetEntityTag(params: GatewayParams, options: RequestOptions = {}): Promise<EntityTagResult> {
    const response = await this.request<undefined>("HEAD", GATEWAY, gatewayPathParams(params), {}, options);
    return { etag: response.etag };
  }

  /** `GET .../gateways/{gatewayId}` — gets the details of the gateway. */
  async gatewayGet(params: GatewayParams, options: RequestOptions = {}): Promise<GatewayContract> {
    const response = await this.request<GatewayContract>("GET", GATEWAY, gatewayPathParams(params), {}, options);
    return response.data;
  }

  /** `PUT .../gateways/{gatewayId}` — creates or updates a gateway. */
  async gatewayCreateOrUpdate(params: GatewayUpsertParams, options: RequestOptions = {}): Promise<GatewayContract> {
    const response = await this.request<GatewayContract>(
      "PUT",
      GATEWAY,
      gatewayPathParams(params),
      {},
      options,
      params.body
    );
    return response.data;
  }

  /** `PATCH .../gateways/{gatewayId}` — updates the details of the gateway. */
  async gatewayUpdate(params: GatewayUpdateParams, options: RequestOptions = {}): Promise<GatewayContract> {
    const response = await this.request<GatewayContract>(
      "PATCH",
      GATEWAY,
      gatewayPathParams(params),
      {},
      options,
      params.body
    );
    return response.data;
  }

  /** `DELETE .../gateways/{gatewayId}` — deletes the specified gateway. */
  async gatewayDelete(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", GATEWAY, gatewayPathParams(params), {}, options);
  }

  /** `POST .../gateways/{gatewayId}/listKeys` — retrieves gateway keys. */
  async gatewayListKeys(params: GatewayParams, options: RequestOptions = {}): Promise<GatewayKeysContract> {
    const response = await this.request<GatewayKeysContract>(
      "POST",
      `${GATEWAY}/listKeys`,
      gatewayPathParams(params),
      {},
      options
    );
    return response.data;
  }

  /** `POST .../gateways/{gatewayId}/regenerateKey` — regenerates the specified gateway key. */
  async gatewayRegenerateKey(params: RegenerateKeyParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${GATEWAY}/regenerateKey`,
      gatewayPathParams(params),
      {},
      options,
      params.body
    );
  }

  /** `POST .../gateways/{gatewayId}/generateToken` — gets the shared access authorization token. */
  async gatewayGenerateToken(params: GenerateTokenParams, options: RequestOptions = {}): Promise<GatewayTokenContract> {
    const response = await this.request<GatewayTokenContract>(
      "POST",
      `${GATEWAY}/generateToken`,
      gatewayPathParams(params),
      {},
      options,
      params.body
    );
    return response.data;
  }

  /** `GET .../gateways/{gatewayId}/hostnameConfigurations` — lists hostname configurations. */
  async gatewayHostnameConfigurationListByService(
    params: HostnameListParams,
    options: RequestOptions = {}
  ): Promise<GatewayHostnameConfigurationCollection> {
    const response = await this.request<GatewayHostnameConfigurationCollection>(
      "GET",
      HOSTNAMES,
      gatewayPathParams(params),
      listQuery(params),
      options
    );
    return response.data;
  }

  /** `HEAD .../hostnameConfigurations/{hcId}` — checks the hostname configuration entity tag. */
  async gatewayHostnameConfigurationGetEntityTag(
    params: HostnameParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const response = await this.request<undefined>("HEAD", HOSTNAME, this.hostnamePathParams(params), {}, options);
    return { etag: response.etag };
  }

  /** `GET .../hostnameConfigurations/{hcId}` — gets the hostname configuration details. */
  async gatewayHostnameConfigurationGet(
    params: HostnameParams,
    options: RequestOptions = {}
  ): Promise<GatewayHostnameConfigurationContract> {
    const response = await this.request<GatewayHostnameConfigurationContract>(
      "GET",
      HOSTNAME,
      this.hostnamePathParams(params),
      {},
      options
    );
    return response.data;
  }

  /** `PUT .../hostnameConfigurations/{hcId}` — creates or updates a hostname configuration. */
  async gatewayHostnameConfigurationCreateOrUpdate(
    params: HostnameUpsertParams,
    options: RequestOptions = {}
  ): Promise<GatewayHostnameConfigurationContract> {
    const response = await this.request<GatewayHostnameConfigurationContract>(
      "PUT",
      HOSTNAME,
      this.hostnamePathParams(params),
      {},
      options,
      params.body
    );
    return response.data;
  }

  /** `DELETE .../hostnameConfigurations/{hcId}` — deletes the hostname configuration. */
  async gatewayHostnameConfigurationDelete(params: HostnameParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", HOSTNAME, this.hostnamePathParams(params), {}, options);
  }

  /** `GET .../gateways/{gatewayId}/apis` — lists the APIs associated with a gateway. */
  async gatewayApiListByService(
    params: GatewayApiListParams,
    options: RequestOptions = {}
  ): Promise<ApiCollection> {
    const response = await this.request<ApiCollection>(
      "GET",
      GATEWAY_APIS,
      gatewayPathParams(params),
      listQuery(params),
      options
    );
    return response.data;
  }

  /** `HEAD .../gateways/{gatewayId}/apis/{apiId}` — checks the gateway API entity tag. */
  async gatewayApiGetEntityTag(params: GatewayApiParams, options: RequestOptions = {}): Promise<EntityTagResult> {
    const response = await this.request<undefined>("HEAD", GATEWAY_API, this.gatewayApiPathParams(params), {}, options);
    return { etag: response.etag };
  }

  /** `PUT .../gateways/{gatewayId}/apis/{apiId}` — adds an API to the gateway. */
  async gatewayApiCreateOrUpdate(params: GatewayApiUpsertParams, options: RequestOptions = {}): Promise<ApiContract> {
    const response = await this.request<ApiContract>(
      "PUT",
      GATEWAY_API,
      this.gatewayApiPathParams(params),
      {},
      options,
      params.body
    );
    return response.data;
  }

  /** `DELETE .../gateways/{gatewayId}/apis/{apiId}` — deletes the API from the gateway. */
  async gatewayApiDelete(params: GatewayApiParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", GATEWAY_API, this.gatewayApiPathParams(params), {}, options);
  }

  /** `GET .../gateways/{gatewayId}/certificateAuthorities` — lists certificate authorities. */
  async gatewayCertificateAuthorityListByService(
    params: AuthorityListParams,
    options: RequestOptions = {}
  ): Promise<GatewayCertificateAuthorityCollection> {
    const response = await this.request<GatewayCertificateAuthorityCollection>(
      "GET",
      AUTHORITIES,
      gatewayPathParams(params),
      listQuery(params),
      options
    );
    return response.data;
  }

  /** `HEAD .../certificateAuthorities/{certificateId}` — checks the certificate assignment entity tag. */
  async gatewayCertificateAuthorityGetEntityTag(
    params: AuthorityParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const response = await this.request<undefined>("HEAD", AUTHORITY, this.authorityPathParams(params), {}, options);
    return { etag: response.etag };
  }

  /** `GET .../certificateAuthorities/{certificateId}` — gets the assigned certificate authority details. */
  async gatewayCertificateAuthorityGet(
    params: AuthorityParams,
    options: RequestOptions = {}
  ): Promise<GatewayCertificateAuthorityContract> {
    const response = await this.request<GatewayCertificateAuthorityContract>(
      "GET",
      AUTHORITY,
      this.authorityPathParams(params),
      {},
      options
    );
    return response.data;
  }

  /** `PUT .../certificateAuthorities/{certificateId}` — assigns a certificate as a certificate authority. */
  async gatewayCertificateAuthorityCreateOrUpdate(
    params: AuthorityUpsertParams,
    options: RequestOptions = {}
  ): Promise<GatewayCertificateAuthorityContract> {
    const response = await this.request<GatewayCertificateAuthorityContract>(
      "PUT",
      AUTHORITY,
      this.authorityPathParams(params),
      {},
      options,
      params.body
    );
    return response.data;
  }

  /** `DELETE .../certificateAuthorities/{certificateId}` — removes the certificate authority assignment. */
  async gatewayCertificateAuthorityDelete(params: AuthorityParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", AUTHORITY, this.authorityPathParams(params), {}, options);
  }

  private hostnamePathParams(params: HostnameParams): Record<string, PathValue> {
    return { ...gatewayPathParams(params), hcId: params.hcId };
  }

  private gatewayApiPathParams(params: GatewayApiParams): Record<string, PathValue> {
    return { ...gatewayPathParams(params), apiId: params.apiId };
  }

  private authorityPathParams(params: AuthorityParams): Record<string, PathValue> {
    return { ...gatewayPathParams(params), certificateId: params.certificateId };
  }

  /**
   * Resolve the bearer token, collapsing concurrent refreshes into a single
   * in-flight promise so a burst of requests cannot race the token endpoint.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken !== "function") {
      return this.accessToken;
    }
    if (this.refreshInFlight === null) {
      const pending = Promise.resolve()
        .then(() => (this.accessToken as () => string | Promise<string>)())
        .finally(() => {
          this.refreshInFlight = null;
        });
      this.refreshInFlight = pending;
    }
    return this.refreshInFlight;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<ResponseEnvelope<T>> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const hasBody = body !== undefined;
    if (hasBody) {
      assertSafePayload(body);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      let token: string | undefined;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }
        if (options.ifMatch) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);
        const etag = response.headers.get("ETag");

        if (response.ok) {
          return { status: response.status, etag, data: parsed as T };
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
        const message = redactSecrets(error instanceof Error ? error.message : String(error), [token]);
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(message);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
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
