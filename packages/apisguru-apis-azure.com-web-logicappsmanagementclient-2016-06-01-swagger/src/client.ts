/**
 * Zero-dependency TypeScript SDK for the Azure Logic Apps Management API
 * (`Microsoft.Web`, api-version `2016-06-01`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  assertSafeBaseUrl,
  assertSafeStructure,
  redactSecrets,
  safeHeader,
  safePathValue,
} from "./security";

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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/connectionGateways",
    operationId: "ConnectionGateways_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/customApis",
    operationId: "CustomApis_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/connectionGatewayInstallations",
    operationId: "ConnectionGatewayInstallations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/connectionGatewayInstallations/{gatewayId}",
    operationId: "ConnectionGatewayInstallations_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/extractApiDefinitionFromWsdl",
    operationId: "CustomApis_ExtractApiDefinitionFromWsdl",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/listWsdlInterfaces",
    operationId: "CustomApis_ListWsdlInterfaces",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/managedApis",
    operationId: "ManagedApis_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/managedApis/{apiName}",
    operationId: "ManagedApis_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways",
    operationId: "ConnectionGateways_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways/{connectionGatewayName}",
    operationId: "ConnectionGateways_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways/{connectionGatewayName}",
    operationId: "ConnectionGateways_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways/{connectionGatewayName}",
    operationId: "ConnectionGateways_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways/{connectionGatewayName}",
    operationId: "ConnectionGateways_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections",
    operationId: "Connections_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}",
    operationId: "Connections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}",
    operationId: "Connections_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}",
    operationId: "Connections_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}",
    operationId: "Connections_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}/confirmConsentCode",
    operationId: "Connections_ConfirmConsentCode",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}/listConsentLinks",
    operationId: "Connections_ListConsentLinks",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis",
    operationId: "CustomApis_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}",
    operationId: "CustomApis_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}",
    operationId: "CustomApis_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}",
    operationId: "CustomApis_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}",
    operationId: "CustomApis_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}/move",
    operationId: "CustomApis_Move",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource envelope shared by every response model. */
export interface ResourceDefinition {
  etag?: string;
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

/** Azure list envelope. */
export interface Collection<T> {
  value?: T[];
}

/** Reference to a gateway installation. */
export interface ConnectionGatewayReference {
  id?: string;
  type?: string;
  location?: string;
  name?: string;
}

/** A connection gateway definition. */
export interface ConnectionGatewayDefinition extends ResourceDefinition {
  properties?: {
    backendUri?: string;
    connectionGatewayInstallation?: ConnectionGatewayReference;
    contactInformation?: string[];
    description?: string;
    displayName?: string;
    machineName?: string;
    status?: Record<string, unknown>;
  };
}

/** A connection gateway installation definition. */
export interface ConnectionGatewayInstallationDefinition extends ResourceDefinition {
  properties?: {
    backendUri?: string;
    connectionGateway?: ConnectionGatewayReference;
    contactInformation?: string[];
    description?: string;
    displayName?: string;
    machineName?: string;
    status?: Record<string, unknown>;
  };
}

/** An API connection definition. */
export interface ApiConnectionDefinition extends ResourceDefinition {
  properties?: {
    api?: Record<string, unknown>;
    changedTime?: string;
    createdTime?: string;
    customParameterValues?: Record<string, string>;
    displayName?: string;
    nonSecretParameterValues?: Record<string, string>;
    parameterValues?: Record<string, string>;
    statuses?: ConnectionStatusDefinition[];
    testLinks?: ApiConnectionTestLink[];
  };
}

/** Status of an API connection. */
export interface ConnectionStatusDefinition {
  error?: Record<string, unknown>;
  status?: string;
  target?: string;
}

/** Test link of an API connection. */
export interface ApiConnectionTestLink {
  method?: string;
  requestUri?: string;
}

/** A custom API definition. */
export interface CustomApiDefinition extends ResourceDefinition {
  properties?: {
    apiDefinitions?: { modifiedSwaggerUrl?: string; originalSwaggerUrl?: string };
    apiType?: ApiType;
    brandColor?: string;
    capabilities?: string[];
    description?: string;
    displayName?: string;
    iconUri?: string;
    runtimeUrls?: string[];
    swagger?: Record<string, unknown>;
    wsdlDefinition?: WsdlDefinition;
  };
}

/** A managed API definition. */
export interface ManagedApiDefinition extends ResourceDefinition {
  properties?: Record<string, unknown>;
}

/** API type discriminator. */
export type ApiType = "NotSpecified" | "Rest" | "Soap";

/** WSDL import method discriminator. */
export type WsdlImportMethod = "NotSpecified" | "SoapToRest" | "SoapPassThrough";

/** WSDL service description. */
export interface WsdlService {
  qualifiedName: string;
  endpointQualifiedNames?: string[];
}

/** WSDL definition payload. */
export interface WsdlDefinition {
  content?: string;
  importMethod?: WsdlImportMethod;
  service?: WsdlService;
  url?: string;
}

/** Consent code confirmation payload. */
export interface ConfirmConsentCodeDefinition {
  code?: string;
  objectId?: string;
  tenantId?: string;
}

/** One consent link parameter. */
export interface ConsentLinkParameterDefinition {
  objectId?: string;
  parameterName?: string;
  redirectUrl?: string;
  tenantId?: string;
}

/** Consent links request payload. */
export interface ListConsentLinksDefinition {
  parameters?: ConsentLinkParameterDefinition[];
}

/** One consent link. */
export interface ConsentLinkDefinition {
  displayName?: string;
  firstPartyLoginUri?: string;
  link?: string;
  status?: "Unauthenticated" | "Authenticated" | "Error";
}

/** Reference used when moving a custom API. */
export interface CustomApiReference {
  id?: string;
  type?: string;
  name?: string;
}

export type ConnectionGatewayDefinitionCollection = Collection<ConnectionGatewayDefinition>;
export type ConnectionGatewayInstallationDefinitionCollection =
  Collection<ConnectionGatewayInstallationDefinition>;
export type ApiConnectionDefinitionCollection = Collection<ApiConnectionDefinition>;
export type CustomApiDefinitionCollection = Collection<CustomApiDefinition>;
export type ManagedApiDefinitionCollection = Collection<ManagedApiDefinition>;
export type ConsentLinkCollection = Collection<ConsentLinkDefinition>;
export type WsdlServiceCollection = Collection<WsdlService>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure API version, defaults to `2016-06-01`. */
  apiVersion?: string;
  /** OAuth2 access token sent as an `Authorization: Bearer` header. */
  bearerToken?: string;
  /**
   * Async OAuth token source. Concurrent callers share exactly one refresh
   * (single-flight mutex) so a token never races or leaks across requests.
   */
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
  signal?: AbortSignal;
}

/** Subscription-scoped parameters. */
export interface ScopedRequest extends RequestOptions {
  subscriptionId: string;
}

/** Resource-group-scoped parameters. */
export interface ResourceGroupRequest extends ScopedRequest {
  resourceGroupName: string;
}

/** Location-scoped parameters. */
export interface LocationRequest extends ScopedRequest {
  location: string;
}

/** OData paging parameters. */
export interface PagedRequest {
  top?: number;
  skipToken?: string;
}

/** OData filter parameter. */
export interface FilteredRequest {
  filter?: string;
}

/** Low-level request options accepted by {@link OrchidClient.call}. */
export interface CallOptions extends RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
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
const DEFAULT_API_VERSION = "2016-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ALLOWED_METHODS = new Set<string>([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
]);
const MAX_QUERY_VALUE_LENGTH = 8_192;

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
 * Typed client for the Azure Logic Apps Management API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: token });
 * const gateways = await client.connectionGatewaysList({ subscriptionId });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private token: string | undefined;
  private refreshInFlight: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.tokenProvider = options.tokenProvider;
    this.token = options.bearerToken;
    this.headers = options.headers ?? {};
    for (const [key, value] of Object.entries(this.headers)) {
      safeHeader(key, value);
    }
    if (this.token !== undefined) {
      safeHeader("Authorization", this.token);
    }
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL, expanding `{path}` parameters and query values. */
  buildUrl(path: string, options: Pick<CallOptions, "pathParams" | "query"> = {}): URL {
    const base = this.baseUrl;
    if (!path.startsWith("/") || /[\r\n\u0000]/.test(path)) {
      throw new Error("Path must be an absolute, CRLF-free template");
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = options.pathParams?.[name];
      if (value === undefined || value === null || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return safePathValue(name, String(value));
    });
    if (resolved.includes("{") || resolved.includes("}")) {
      throw new Error("Unresolved path parameter template");
    }
    const url = new URL(`${base}${resolved}`);
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const query: Record<string, QueryValue> = { "api-version": this.apiVersion, ...options.query };
    for (const [key, value] of Object.entries(query)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (text.length > MAX_QUERY_VALUE_LENGTH) {
          throw new Error(`Query parameter too long: ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Execute any operation with explicit method, path template and options. */
  async call<T = unknown>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const verb = method.toUpperCase();
    if (!ALLOWED_METHODS.has(verb)) {
      throw new Error(`Unsupported HTTP method: ${method}`);
    }
    if (options.body !== undefined) {
      assertSafeStructure(options.body);
    }
    const url = this.buildUrl(path, options);
    return this.send<T>(verb, url, options.body, options);
  }

  /** `ConnectionGateways_List` — lists all connection gateways in a subscription. */
  async connectionGatewaysList(
    params: ScopedRequest
  ): Promise<ConnectionGatewayDefinitionCollection> {
    return this.call<ConnectionGatewayDefinitionCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Web/connectionGateways",
      { pathParams: { subscriptionId: params.subscriptionId }, signal: params.signal }
    );
  }

  /** `CustomApis_List` — lists all custom APIs in a subscription. */
  async customApisList(
    params: ScopedRequest & PagedRequest
  ): Promise<CustomApiDefinitionCollection> {
    return this.call<CustomApiDefinitionCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Web/customApis",
      {
        pathParams: { subscriptionId: params.subscriptionId },
        query: { $top: params.top, skiptoken: params.skipToken },
        signal: params.signal,
      }
    );
  }

  /** `ConnectionGatewayInstallations_List` — lists installed gateways in a region. */
  async connectionGatewayInstallationsList(
    params: LocationRequest
  ): Promise<ConnectionGatewayInstallationDefinitionCollection> {
    return this.call<ConnectionGatewayInstallationDefinitionCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/connectionGatewayInstallations",
      {
        pathParams: { subscriptionId: params.subscriptionId, location: params.location },
        signal: params.signal,
      }
    );
  }

  /** `ConnectionGatewayInstallations_Get` — gets one installed gateway in a region. */
  async connectionGatewayInstallationsGet(
    params: LocationRequest & { gatewayId: string }
  ): Promise<ConnectionGatewayInstallationDefinition> {
    return this.call<ConnectionGatewayInstallationDefinition>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/connectionGatewayInstallations/{gatewayId}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          location: params.location,
          gatewayId: params.gatewayId,
        },
        signal: params.signal,
      }
    );
  }

  /** `CustomApis_ExtractApiDefinitionFromWsdl` — parses a WSDL into an API definition. */
  async customApisExtractApiDefinitionFromWsdl(
    params: LocationRequest,
    body: WsdlDefinition
  ): Promise<Record<string, unknown>> {
    return this.call<Record<string, unknown>>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/extractApiDefinitionFromWsdl",
      {
        pathParams: { subscriptionId: params.subscriptionId, location: params.location },
        body,
        signal: params.signal,
      }
    );
  }

  /** `CustomApis_ListWsdlInterfaces` — lists the interfaces contained in a WSDL. */
  async customApisListWsdlInterfaces(
    params: LocationRequest,
    body: WsdlDefinition
  ): Promise<WsdlServiceCollection> {
    return this.call<WsdlServiceCollection>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/listWsdlInterfaces",
      {
        pathParams: { subscriptionId: params.subscriptionId, location: params.location },
        body,
        signal: params.signal,
      }
    );
  }

  /** `ManagedApis_List` — lists managed APIs available in a region. */
  async managedApisList(params: LocationRequest): Promise<ManagedApiDefinitionCollection> {
    return this.call<ManagedApiDefinitionCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/managedApis",
      {
        pathParams: { subscriptionId: params.subscriptionId, location: params.location },
        signal: params.signal,
      }
    );
  }

  /** `ManagedApis_Get` — gets one managed API. */
  async managedApisGet(
    params: LocationRequest & { apiName: string }
  ): Promise<ManagedApiDefinition> {
    return this.call<ManagedApiDefinition>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Web/locations/{location}/managedApis/{apiName}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          location: params.location,
          apiName: params.apiName,
        },
        signal: params.signal,
      }
    );
  }

  /** `ConnectionGateways_ListByResourceGroup` — lists gateways in a resource group. */
  async connectionGatewaysListByResourceGroup(
    params: ResourceGroupRequest
  ): Promise<ConnectionGatewayDefinitionCollection> {
    return this.call<ConnectionGatewayDefinitionCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
        },
        signal: params.signal,
      }
    );
  }

  /** `ConnectionGateways_Delete` — deletes a connection gateway. */
  async connectionGatewaysDelete(
    params: ResourceGroupRequest & { connectionGatewayName: string }
  ): Promise<void> {
    await this.call<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways/{connectionGatewayName}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          connectionGatewayName: params.connectionGatewayName,
        },
        signal: params.signal,
      }
    );
  }

  /** `ConnectionGateways_Get` — gets a connection gateway. */
  async connectionGatewaysGet(
    params: ResourceGroupRequest & { connectionGatewayName: string }
  ): Promise<ConnectionGatewayDefinition> {
    return this.call<ConnectionGatewayDefinition>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways/{connectionGatewayName}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          connectionGatewayName: params.connectionGatewayName,
        },
        signal: params.signal,
      }
    );
  }

  /** `ConnectionGateways_Update` — updates a connection gateway's tags. */
  async connectionGatewaysUpdate(
    params: ResourceGroupRequest & { connectionGatewayName: string },
    body: ConnectionGatewayDefinition
  ): Promise<ConnectionGatewayDefinition> {
    return this.call<ConnectionGatewayDefinition>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways/{connectionGatewayName}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          connectionGatewayName: params.connectionGatewayName,
        },
        body,
        signal: params.signal,
      }
    );
  }

  /** `ConnectionGateways_CreateOrUpdate` — creates or replaces a connection gateway. */
  async connectionGatewaysCreateOrUpdate(
    params: ResourceGroupRequest & { connectionGatewayName: string },
    body: ConnectionGatewayDefinition
  ): Promise<ConnectionGatewayDefinition> {
    return this.call<ConnectionGatewayDefinition>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connectionGateways/{connectionGatewayName}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          connectionGatewayName: params.connectionGatewayName,
        },
        body,
        signal: params.signal,
      }
    );
  }

  /** `Connections_List` — lists API connections in a resource group. */
  async connectionsList(
    params: ResourceGroupRequest & PagedRequest & FilteredRequest
  ): Promise<ApiConnectionDefinitionCollection> {
    return this.call<ApiConnectionDefinitionCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
        },
        query: { $top: params.top, $filter: params.filter },
        signal: params.signal,
      }
    );
  }

  /** `Connections_Delete` — deletes an API connection. */
  async connectionsDelete(
    params: ResourceGroupRequest & { connectionName: string }
  ): Promise<void> {
    await this.call<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          connectionName: params.connectionName,
        },
        signal: params.signal,
      }
    );
  }

  /** `Connections_Get` — gets an API connection. */
  async connectionsGet(
    params: ResourceGroupRequest & { connectionName: string }
  ): Promise<ApiConnectionDefinition> {
    return this.call<ApiConnectionDefinition>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          connectionName: params.connectionName,
        },
        signal: params.signal,
      }
    );
  }

  /** `Connections_Update` — updates an API connection's tags. */
  async connectionsUpdate(
    params: ResourceGroupRequest & { connectionName: string },
    body: ApiConnectionDefinition
  ): Promise<ApiConnectionDefinition> {
    return this.call<ApiConnectionDefinition>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          connectionName: params.connectionName,
        },
        body,
        signal: params.signal,
      }
    );
  }

  /** `Connections_CreateOrUpdate` — creates or replaces an API connection. */
  async connectionsCreateOrUpdate(
    params: ResourceGroupRequest & { connectionName: string },
    body: ApiConnectionDefinition
  ): Promise<ApiConnectionDefinition> {
    return this.call<ApiConnectionDefinition>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          connectionName: params.connectionName,
        },
        body,
        signal: params.signal,
      }
    );
  }

  /** `Connections_ConfirmConsentCode` — confirms the consent code of a connection. */
  async connectionsConfirmConsentCode(
    params: ResourceGroupRequest & { connectionName: string },
    body: ConfirmConsentCodeDefinition
  ): Promise<ConfirmConsentCodeDefinition> {
    return this.call<ConfirmConsentCodeDefinition>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}/confirmConsentCode",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          connectionName: params.connectionName,
        },
        body,
        signal: params.signal,
      }
    );
  }

  /** `Connections_ListConsentLinks` — lists the consent links of a connection. */
  async connectionsListConsentLinks(
    params: ResourceGroupRequest & { connectionName: string },
    body: ListConsentLinksDefinition
  ): Promise<ConsentLinkCollection> {
    return this.call<ConsentLinkCollection>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}/listConsentLinks",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          connectionName: params.connectionName,
        },
        body,
        signal: params.signal,
      }
    );
  }

  /** `CustomApis_ListByResourceGroup` — lists custom APIs in a resource group. */
  async customApisListByResourceGroup(
    params: ResourceGroupRequest & PagedRequest
  ): Promise<CustomApiDefinitionCollection> {
    return this.call<CustomApiDefinitionCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
        },
        query: { $top: params.top, skiptoken: params.skipToken },
        signal: params.signal,
      }
    );
  }

  /** `CustomApis_Delete` — deletes a custom API. */
  async customApisDelete(params: ResourceGroupRequest & { apiName: string }): Promise<void> {
    await this.call<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          apiName: params.apiName,
        },
        signal: params.signal,
      }
    );
  }

  /** `CustomApis_Get` — gets a custom API. */
  async customApisGet(
    params: ResourceGroupRequest & { apiName: string }
  ): Promise<CustomApiDefinition> {
    return this.call<CustomApiDefinition>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          apiName: params.apiName,
        },
        signal: params.signal,
      }
    );
  }

  /** `CustomApis_Update` — updates a custom API's tags. */
  async customApisUpdate(
    params: ResourceGroupRequest & { apiName: string },
    body: CustomApiDefinition
  ): Promise<CustomApiDefinition> {
    return this.call<CustomApiDefinition>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          apiName: params.apiName,
        },
        body,
        signal: params.signal,
      }
    );
  }

  /** `CustomApis_CreateOrUpdate` — creates or replaces a custom API. */
  async customApisCreateOrUpdate(
    params: ResourceGroupRequest & { apiName: string },
    body: CustomApiDefinition
  ): Promise<CustomApiDefinition> {
    return this.call<CustomApiDefinition>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          apiName: params.apiName,
        },
        body,
        signal: params.signal,
      }
    );
  }

  /** `CustomApis_Move` — moves a custom API to another resource group. */
  async customApisMove(
    params: ResourceGroupRequest & { apiName: string },
    body: CustomApiReference
  ): Promise<void> {
    await this.call<void>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/customApis/{apiName}/move",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          apiName: params.apiName,
        },
        body,
        signal: params.signal,
      }
    );
  }

  /**
   * Resolve the bearer token.
   *
   * When a `tokenProvider` is configured every concurrent caller awaits the
   * same in-flight refresh promise, so exactly one refresh is ever performed
   * and no caller can observe a half-written token. Provider error messages are
   * never forwarded verbatim because they may embed credentials.
   */
  private async resolveToken(): Promise<string | undefined> {
    const provider = this.tokenProvider;
    if (provider === undefined) {
      return this.token;
    }
    if (this.token !== undefined) {
      return this.token;
    }
    if (this.refreshInFlight === undefined) {
      this.refreshInFlight = provider().then(
        (token) => {
          this.token = token;
          this.refreshInFlight = undefined;
          return token;
        },
        (error: unknown) => {
          this.refreshInFlight = undefined;
          const kind = error instanceof Error ? error.name : "Error";
          throw new Error(`OAuth token refresh failed (${kind})`);
        }
      );
    }
    return this.refreshInFlight;
  }

  /** Drop the cached token so the next request performs one shared refresh. */
  private invalidateToken(): void {
    this.token = undefined;
  }

  private redact(message: string): string {
    return redactSecrets(message, [this.token]);
  }

  private async send<T>(
    method: string,
    url: URL,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    let lastError: unknown = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (options.signal?.aborted) {
        controller.abort();
      }
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const token = await this.resolveToken();
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, safeHeader(key, value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined && token !== "") {
          headers.set("Authorization", `Bearer ${safeHeader("Authorization", token)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (
          response.status === 401 &&
          this.tokenProvider !== undefined &&
          attempt < this.maxRetries
        ) {
          this.invalidateToken();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${url.pathname}`),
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
        if (error instanceof Error) {
          throw new Error(this.redact(error.message));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method}`);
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
