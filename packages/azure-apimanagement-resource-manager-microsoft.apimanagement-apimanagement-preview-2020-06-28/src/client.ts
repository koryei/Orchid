/**
 * Zero-dependency TypeScript SDK for the Azure API Management Gateway API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-28`).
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
const HOSTNAME_CONFIGURATIONS = `${GATEWAY}/hostnameConfigurations`;
const HOSTNAME_CONFIGURATION = `${HOSTNAME_CONFIGURATIONS}/{hcId}`;
const GATEWAY_APIS = `${GATEWAY}/apis`;
const GATEWAY_API = `${GATEWAY_APIS}/{apiId}`;
const CERTIFICATE_AUTHORITIES = `${GATEWAY}/certificateAuthorities`;
const CERTIFICATE_AUTHORITY = `${CERTIFICATE_AUTHORITIES}/{certificateId}`;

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
  { method: "GET", path: HOSTNAME_CONFIGURATIONS, operationId: "GatewayHostnameConfiguration_ListByService" },
  { method: "HEAD", path: HOSTNAME_CONFIGURATION, operationId: "GatewayHostnameConfiguration_GetEntityTag" },
  { method: "GET", path: HOSTNAME_CONFIGURATION, operationId: "GatewayHostnameConfiguration_Get" },
  { method: "PUT", path: HOSTNAME_CONFIGURATION, operationId: "GatewayHostnameConfiguration_CreateOrUpdate" },
  { method: "DELETE", path: HOSTNAME_CONFIGURATION, operationId: "GatewayHostnameConfiguration_Delete" },
  { method: "GET", path: GATEWAY_APIS, operationId: "GatewayApi_ListByService" },
  { method: "HEAD", path: GATEWAY_API, operationId: "GatewayApi_GetEntityTag" },
  { method: "PUT", path: GATEWAY_API, operationId: "GatewayApi_CreateOrUpdate" },
  { method: "DELETE", path: GATEWAY_API, operationId: "GatewayApi_Delete" },
  { method: "GET", path: CERTIFICATE_AUTHORITIES, operationId: "GatewayCertificateAuthority_ListByService" },
  { method: "HEAD", path: CERTIFICATE_AUTHORITY, operationId: "GatewayCertificateAuthority_GetEntityTag" },
  { method: "GET", path: CERTIFICATE_AUTHORITY, operationId: "GatewayCertificateAuthority_Get" },
  { method: "PUT", path: CERTIFICATE_AUTHORITY, operationId: "GatewayCertificateAuthority_CreateOrUpdate" },
  { method: "DELETE", path: CERTIFICATE_AUTHORITY, operationId: "GatewayCertificateAuthority_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loosely typed JSON payload returned by the Azure management plane. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Azure resource envelope shared by every management-plane entity. */
export interface ResourceContract extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Gateway entity as described by `definitions.json#/definitions/GatewayContract`. */
export interface GatewayContract extends ResourceContract {
  readonly properties?: JsonObject;
}

/** Hostname configuration attached to a gateway. */
export interface GatewayHostnameConfigurationContract extends ResourceContract {
  readonly properties?: JsonObject;
}

/** Certificate authority assigned to a gateway. */
export interface GatewayCertificateAuthorityContract extends ResourceContract {
  readonly properties?: JsonObject;
}

/** API entity associated with a gateway. */
export interface ApiContract extends ResourceContract {
  readonly properties?: JsonObject;
}

/** Gateway keys returned by `Gateway_ListKeys`. */
export interface GatewayKeysContract extends JsonObject {
  readonly primary?: string;
  readonly secondary?: string;
}

/** Shared access token returned by `Gateway_GenerateToken`. */
export interface GatewayTokenContract extends JsonObject {
  readonly value?: string;
  readonly expiresOn?: string;
}

/** Body accepted by `Gateway_RegenerateKey`. */
export interface GatewayKeyRegenerationRequestContract extends JsonObject {
  readonly keyType?: string;
}

/** Body accepted by `Gateway_GenerateToken`. */
export interface GatewayTokenRequestContract extends JsonObject {
  readonly keyType?: string;
  readonly expiry?: string;
}

/** Entity tag returned by every `HEAD` operation. */
export interface EntityTag {
  readonly etag: string | undefined;
}

/** Subscription scope every operation is nested under. */
export interface ServiceScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** OData `$filter` / `$top` / `$skip` paging options. */
export interface ListOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management-plane root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version, defaults to `2020-06-01-preview`. */
  apiVersion?: string;
  /** Azure AD OAuth2 bearer token sent as `Authorization`. */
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
const DEFAULT_API_VERSION = "2020-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAMETER = /\{([A-Za-z0-9_]+)\}/g;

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
 * Typed client for the Azure API Management Gateway API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const gateways = await client.gatewaysList({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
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

  /** Expand a path template and attach the `api-version` plus OData query parameters. */
  buildUrl(
    template: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const path = template.replace(PATH_PARAMETER, (_match: string, name: string): string => {
      const value = Object.prototype.hasOwnProperty.call(pathParams, name) ? pathParams[name] : undefined;
      if (typeof value !== "string" || value.length === 0) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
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

  /** `GET` gateways collection. */
  gatewaysList(scope: ServiceScope, list: ListOptions = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.send<JsonObject>("GET", GATEWAYS, scopeParams(scope), listQuery(list), undefined, undefined, options);
  }

  /** `HEAD` a single gateway (returns its entity tag). */
  gatewayGetEntityTag(scope: ServiceScope, gatewayId: string, options: RequestOptions = {}): Promise<EntityTag> {
    return this.send<EntityTag>("HEAD", GATEWAY, gatewayParams(scope, gatewayId), {}, undefined, undefined, options);
  }

  /** `GET` a single gateway. */
  gatewayGet(scope: ServiceScope, gatewayId: string, options: RequestOptions = {}): Promise<GatewayContract> {
    return this.send<GatewayContract>("GET", GATEWAY, gatewayParams(scope, gatewayId), {}, undefined, undefined, options);
  }

  /** `PUT` (create or replace) a gateway. */
  gatewayCreateOrUpdate(
    scope: ServiceScope,
    gatewayId: string,
    body: GatewayContract,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<GatewayContract> {
    return this.send<GatewayContract>("PUT", GATEWAY, gatewayParams(scope, gatewayId), {}, body, ifMatch, options);
  }

  /** `PATCH` an existing gateway. */
  gatewayUpdate(
    scope: ServiceScope,
    gatewayId: string,
    body: GatewayContract,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<GatewayContract> {
    return this.send<GatewayContract>("PATCH", GATEWAY, gatewayParams(scope, gatewayId), {}, body, ifMatch, options);
  }

  /** `DELETE` a gateway. */
  gatewayDelete(
    scope: ServiceScope,
    gatewayId: string,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>("DELETE", GATEWAY, gatewayParams(scope, gatewayId), {}, undefined, ifMatch, options);
  }

  /** `POST` the gateway keys. */
  gatewayListKeys(scope: ServiceScope, gatewayId: string, options: RequestOptions = {}): Promise<GatewayKeysContract> {
    return this.send<GatewayKeysContract>(
      "POST",
      `${GATEWAY}/listKeys`,
      gatewayParams(scope, gatewayId),
      {},
      undefined,
      undefined,
      options
    );
  }

  /** `POST` and invalidate the existing gateway keys. */
  gatewayRegenerateKey(
    scope: ServiceScope,
    gatewayId: string,
    body: GatewayKeyRegenerationRequestContract,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "POST",
      `${GATEWAY}/regenerateKey`,
      gatewayParams(scope, gatewayId),
      {},
      body,
      undefined,
      options
    );
  }

  /** `POST` a shared access authorization token for the gateway. */
  gatewayGenerateToken(
    scope: ServiceScope,
    gatewayId: string,
    body: GatewayTokenRequestContract,
    options: RequestOptions = {}
  ): Promise<GatewayTokenContract> {
    return this.send<GatewayTokenContract>(
      "POST",
      `${GATEWAY}/generateToken`,
      gatewayParams(scope, gatewayId),
      {},
      body,
      undefined,
      options
    );
  }

  /** `GET` hostname configurations of a gateway. */
  gatewayHostnameConfigurationsList(
    scope: ServiceScope,
    gatewayId: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      HOSTNAME_CONFIGURATIONS,
      gatewayParams(scope, gatewayId),
      listQuery(list),
      undefined,
      undefined,
      options
    );
  }

  /** `HEAD` one hostname configuration (returns its entity tag). */
  gatewayHostnameConfigurationGetEntityTag(
    scope: ServiceScope,
    gatewayId: string,
    hcId: string,
    options: RequestOptions = {}
  ): Promise<EntityTag> {
    return this.send<EntityTag>(
      "HEAD",
      HOSTNAME_CONFIGURATION,
      hostnameParams(scope, gatewayId, hcId),
      {},
      undefined,
      undefined,
      options
    );
  }

  /** `GET` one hostname configuration. */
  gatewayHostnameConfigurationGet(
    scope: ServiceScope,
    gatewayId: string,
    hcId: string,
    options: RequestOptions = {}
  ): Promise<GatewayHostnameConfigurationContract> {
    return this.send<GatewayHostnameConfigurationContract>(
      "GET",
      HOSTNAME_CONFIGURATION,
      hostnameParams(scope, gatewayId, hcId),
      {},
      undefined,
      undefined,
      options
    );
  }

  /** `PUT` (create or update) a hostname configuration. */
  gatewayHostnameConfigurationCreateOrUpdate(
    scope: ServiceScope,
    gatewayId: string,
    hcId: string,
    body: GatewayHostnameConfigurationContract,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<GatewayHostnameConfigurationContract> {
    return this.send<GatewayHostnameConfigurationContract>(
      "PUT",
      HOSTNAME_CONFIGURATION,
      hostnameParams(scope, gatewayId, hcId),
      {},
      body,
      ifMatch,
      options
    );
  }

  /** `DELETE` a hostname configuration. */
  gatewayHostnameConfigurationDelete(
    scope: ServiceScope,
    gatewayId: string,
    hcId: string,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "DELETE",
      HOSTNAME_CONFIGURATION,
      hostnameParams(scope, gatewayId, hcId),
      {},
      undefined,
      ifMatch,
      options
    );
  }

  /** `GET` the APIs associated with a gateway. */
  gatewayApisList(
    scope: ServiceScope,
    gatewayId: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      GATEWAY_APIS,
      gatewayParams(scope, gatewayId),
      listQuery(list),
      undefined,
      undefined,
      options
    );
  }

  /** `HEAD` one gateway API association (returns its entity tag). */
  gatewayApiGetEntityTag(
    scope: ServiceScope,
    gatewayId: string,
    apiId: string,
    options: RequestOptions = {}
  ): Promise<EntityTag> {
    return this.send<EntityTag>(
      "HEAD",
      GATEWAY_API,
      apiParams(scope, gatewayId, apiId),
      {},
      undefined,
      undefined,
      options
    );
  }

  /** `PUT` an API association onto a gateway. */
  gatewayApiCreateOrUpdate(
    scope: ServiceScope,
    gatewayId: string,
    apiId: string,
    body: JsonObject = {},
    options: RequestOptions = {}
  ): Promise<ApiContract> {
    return this.send<ApiContract>(
      "PUT",
      GATEWAY_API,
      apiParams(scope, gatewayId, apiId),
      {},
      body,
      undefined,
      options
    );
  }

  /** `DELETE` an API association from a gateway. */
  gatewayApiDelete(
    scope: ServiceScope,
    gatewayId: string,
    apiId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>("DELETE", GATEWAY_API, apiParams(scope, gatewayId, apiId), {}, undefined, undefined, options);
  }

  /** `GET` the certificate authorities of a gateway. */
  gatewayCertificateAuthoritiesList(
    scope: ServiceScope,
    gatewayId: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send<JsonObject>(
      "GET",
      CERTIFICATE_AUTHORITIES,
      gatewayParams(scope, gatewayId),
      listQuery(list),
      undefined,
      undefined,
      options
    );
  }

  /** `HEAD` one gateway certificate authority (returns its entity tag). */
  gatewayCertificateAuthorityGetEntityTag(
    scope: ServiceScope,
    gatewayId: string,
    certificateId: string,
    options: RequestOptions = {}
  ): Promise<EntityTag> {
    return this.send<EntityTag>(
      "HEAD",
      CERTIFICATE_AUTHORITY,
      certificateParams(scope, gatewayId, certificateId),
      {},
      undefined,
      undefined,
      options
    );
  }

  /** `GET` one gateway certificate authority. */
  gatewayCertificateAuthorityGet(
    scope: ServiceScope,
    gatewayId: string,
    certificateId: string,
    options: RequestOptions = {}
  ): Promise<GatewayCertificateAuthorityContract> {
    return this.send<GatewayCertificateAuthorityContract>(
      "GET",
      CERTIFICATE_AUTHORITY,
      certificateParams(scope, gatewayId, certificateId),
      {},
      undefined,
      undefined,
      options
    );
  }

  /** `PUT` a certificate authority onto a gateway. */
  gatewayCertificateAuthorityCreateOrUpdate(
    scope: ServiceScope,
    gatewayId: string,
    certificateId: string,
    body: GatewayCertificateAuthorityContract,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<GatewayCertificateAuthorityContract> {
    return this.send<GatewayCertificateAuthorityContract>(
      "PUT",
      CERTIFICATE_AUTHORITY,
      certificateParams(scope, gatewayId, certificateId),
      {},
      body,
      ifMatch,
      options
    );
  }

  /** `DELETE` a certificate authority from a gateway. */
  gatewayCertificateAuthorityDelete(
    scope: ServiceScope,
    gatewayId: string,
    certificateId: string,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>(
      "DELETE",
      CERTIFICATE_AUTHORITY,
      certificateParams(scope, gatewayId, certificateId),
      {},
      undefined,
      ifMatch,
      options
    );
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    ifMatch: string | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(ifMatch));
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = method === "HEAD" ? "" : await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          if (method === "HEAD") {
            return { etag: response.headers.get("ETag") ?? undefined } as T;
          }
          return parsed as T;
        }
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

function scopeParams(scope: ServiceScope): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
  };
}

function gatewayParams(scope: ServiceScope, gatewayId: string): Record<string, string> {
  return { ...scopeParams(scope), gatewayId };
}

function hostnameParams(scope: ServiceScope, gatewayId: string, hcId: string): Record<string, string> {
  return { ...gatewayParams(scope, gatewayId), hcId };
}

function apiParams(scope: ServiceScope, gatewayId: string, apiId: string): Record<string, string> {
  return { ...gatewayParams(scope, gatewayId), apiId };
}

function certificateParams(scope: ServiceScope, gatewayId: string, certificateId: string): Record<string, string> {
  return { ...gatewayParams(scope, gatewayId), certificateId };
}

function listQuery(list: ListOptions): Record<string, QueryValue> {
  return { $filter: list.filter, $top: list.top, $skip: list.skip };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
