/**
 * Zero-dependency TypeScript SDK for the Azure Logic Apps Management API
 * (`Microsoft.Web`, api-version `2016-06-01`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * The route table is the single source of truth: it feeds the exported
 * `SDK_ENDPOINTS` manifest and the generated typed methods, so every path
 * template is stored exactly once and the minified bundle stays tiny.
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

const SUB = "/subscriptions/{subscriptionId}";
const WEB = "/providers/Microsoft.Web";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const LOC = `${SUB}${WEB}/locations/{location}`;
const GW = `${RG}${WEB}/connectionGateways`;
const CONN = `${RG}${WEB}/connections`;
const API = `${RG}${WEB}/customApis`;
const GW_NAME = `${GW}/{connectionGatewayName}`;
const CONN_NAME = `${CONN}/{connectionName}`;
const API_NAME = `${API}/{apiName}`;

type Route = readonly [string, string, string];
type QueryMap = readonly (readonly [string, string])[];
type Operation = readonly [string, Route, QueryMap?];

const TOP: QueryMap = [["$top", "top"]];

/**
 * Every operation: `[methodName, [method, path, operationId], queryMap?]`.
 * `queryMap` maps an OData query key to the caller parameter it is read from.
 */
const ROUTES: readonly Operation[] = [
  ["connectionGatewaysList", ["GET", `${SUB}${WEB}/connectionGateways`, "ConnectionGateways_List"]],
  ["customApisList", ["GET", `${SUB}${WEB}/customApis`, "CustomApis_List"], [
    ...TOP,
    ["skiptoken", "skipToken"],
  ]],
  [
    "connectionGatewayInstallationsList",
    ["GET", `${LOC}/connectionGatewayInstallations`, "ConnectionGatewayInstallations_List"],
  ],
  [
    "connectionGatewayInstallationsGet",
    [
      "GET",
      `${LOC}/connectionGatewayInstallations/{gatewayId}`,
      "ConnectionGatewayInstallations_Get",
    ],
  ],
  [
    "customApisExtractApiDefinitionFromWsdl",
    ["POST", `${LOC}/extractApiDefinitionFromWsdl`, "CustomApis_ExtractApiDefinitionFromWsdl"],
  ],
  [
    "customApisListWsdlInterfaces",
    ["POST", `${LOC}/listWsdlInterfaces`, "CustomApis_ListWsdlInterfaces"],
  ],
  ["managedApisList", ["GET", `${LOC}/managedApis`, "ManagedApis_List"]],
  ["managedApisGet", ["GET", `${LOC}/managedApis/{apiName}`, "ManagedApis_Get"]],
  ["connectionGatewaysListByResourceGroup", ["GET", GW, "ConnectionGateways_ListByResourceGroup"]],
  ["connectionGatewaysDelete", ["DELETE", GW_NAME, "ConnectionGateways_Delete"]],
  ["connectionGatewaysGet", ["GET", GW_NAME, "ConnectionGateways_Get"]],
  ["connectionGatewaysUpdate", ["PATCH", GW_NAME, "ConnectionGateways_Update"]],
  ["connectionGatewaysCreateOrUpdate", ["PUT", GW_NAME, "ConnectionGateways_CreateOrUpdate"]],
  ["connectionsList", ["GET", CONN, "Connections_List"], [...TOP, ["$filter", "filter"]]],
  ["connectionsDelete", ["DELETE", CONN_NAME, "Connections_Delete"]],
  ["connectionsGet", ["GET", CONN_NAME, "Connections_Get"]],
  ["connectionsUpdate", ["PATCH", CONN_NAME, "Connections_Update"]],
  ["connectionsCreateOrUpdate", ["PUT", CONN_NAME, "Connections_CreateOrUpdate"]],
  [
    "connectionsConfirmConsentCode",
    ["POST", `${CONN_NAME}/confirmConsentCode`, "Connections_ConfirmConsentCode"],
  ],
  [
    "connectionsListConsentLinks",
    ["POST", `${CONN_NAME}/listConsentLinks`, "Connections_ListConsentLinks"],
  ],
  ["customApisListByResourceGroup", ["GET", API, "CustomApis_ListByResourceGroup"], [
    ...TOP,
    ["skiptoken", "skipToken"],
  ]],
  ["customApisDelete", ["DELETE", API_NAME, "CustomApis_Delete"]],
  ["customApisGet", ["GET", API_NAME, "CustomApis_Get"]],
  ["customApisUpdate", ["PATCH", API_NAME, "CustomApis_Update"]],
  ["customApisCreateOrUpdate", ["PUT", API_NAME, "CustomApis_CreateOrUpdate"]],
  ["customApisMove", ["POST", `${API_NAME}/move`, "CustomApis_Move"]],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(
  ([, [method, path, operationId]]) => ({ method, path, operationId })
);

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

/** Path parameters of the Logic Apps Management API. */
export interface PathParams {
  subscriptionId?: string;
  resourceGroupName?: string;
  location?: string;
  gatewayId?: string;
  apiName?: string;
  connectionName?: string;
  connectionGatewayName?: string;
}

/** Subscription-scoped parameters. */
export interface ScopedRequest extends RequestOptions, PathParams {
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
  pathParams?: Record<string, unknown>;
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
const RETRYABLE = [429, 502, 503, 504];
const UNSAFE_KEYS = ["__proto__", "constructor", "prototype"];
const ALLOWED_METHODS = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/;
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
 * The 26 operation methods are declared on the merged interface below (types
 * are erased) and installed on the prototype from {@link ROUTES} at runtime.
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
      throw new Error("Bad path template");
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = options.pathParams?.[name];
      if (value === undefined || value === null || value === "") {
        throw new Error(`Missing path param: ${name}`);
      }
      return safePathValue(name, String(value));
    });
    if (resolved.includes("{")) {
      throw new Error("Unresolved path param");
    }
    const url = new URL(`${base}${resolved}`);
    if (url.origin !== new URL(base).origin) {
      throw new Error("Origin mismatch (SSRF blocked)");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Bad protocol: ${url.protocol}`);
    }
    const query: Record<string, QueryValue> = { "api-version": this.apiVersion, ...options.query };
    for (const [key, value] of Object.entries(query)) {
      if (UNSAFE_KEYS.includes(key)) {
        throw new Error(`Unsafe query name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (text.length > MAX_QUERY_VALUE_LENGTH) {
          throw new Error(`Query value too long: ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Execute any operation with explicit method, path template and options. */
  async call<T = unknown>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const verb = method.toUpperCase();
    if (!ALLOWED_METHODS.test(verb)) {
      throw new Error(`Unsupported method: ${method}`);
    }
    if (options.body !== undefined) {
      assertSafeStructure(options.body);
    }
    return this.send<T>(verb, this.buildUrl(path, options), options.body, options);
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (
          response.status === 401 &&
          this.tokenProvider !== undefined &&
          attempt < this.maxRetries
        ) {
          this.token = undefined;
          continue;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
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

/** Typed signatures of every generated operation method. */
export interface OrchidClient {
  /** `ConnectionGateways_List` — lists all connection gateways in a subscription. */
  connectionGatewaysList(params: ScopedRequest): Promise<ConnectionGatewayDefinitionCollection>;
  /** `CustomApis_List` — lists all custom APIs in a subscription. */
  customApisList(params: ScopedRequest & PagedRequest): Promise<CustomApiDefinitionCollection>;
  /** `ConnectionGatewayInstallations_List` — lists installed gateways in a region. */
  connectionGatewayInstallationsList(
    params: LocationRequest
  ): Promise<ConnectionGatewayInstallationDefinitionCollection>;
  /** `ConnectionGatewayInstallations_Get` — gets one installed gateway in a region. */
  connectionGatewayInstallationsGet(
    params: LocationRequest & { gatewayId: string }
  ): Promise<ConnectionGatewayInstallationDefinition>;
  /** `CustomApis_ExtractApiDefinitionFromWsdl` — parses a WSDL into an API definition. */
  customApisExtractApiDefinitionFromWsdl(
    params: LocationRequest,
    body: WsdlDefinition
  ): Promise<Record<string, unknown>>;
  /** `CustomApis_ListWsdlInterfaces` — lists the interfaces contained in a WSDL. */
  customApisListWsdlInterfaces(
    params: LocationRequest,
    body: WsdlDefinition
  ): Promise<WsdlServiceCollection>;
  /** `ManagedApis_List` — lists managed APIs available in a region. */
  managedApisList(params: LocationRequest): Promise<ManagedApiDefinitionCollection>;
  /** `ManagedApis_Get` — gets one managed API. */
  managedApisGet(params: LocationRequest & { apiName: string }): Promise<ManagedApiDefinition>;
  /** `ConnectionGateways_ListByResourceGroup` — lists gateways in a resource group. */
  connectionGatewaysListByResourceGroup(
    params: ResourceGroupRequest
  ): Promise<ConnectionGatewayDefinitionCollection>;
  /** `ConnectionGateways_Delete` — deletes a connection gateway. */
  connectionGatewaysDelete(
    params: ResourceGroupRequest & { connectionGatewayName: string }
  ): Promise<void>;
  /** `ConnectionGateways_Get` — gets a connection gateway. */
  connectionGatewaysGet(
    params: ResourceGroupRequest & { connectionGatewayName: string }
  ): Promise<ConnectionGatewayDefinition>;
  /** `ConnectionGateways_Update` — updates a connection gateway's tags. */
  connectionGatewaysUpdate(
    params: ResourceGroupRequest & { connectionGatewayName: string },
    body: ConnectionGatewayDefinition
  ): Promise<ConnectionGatewayDefinition>;
  /** `ConnectionGateways_CreateOrUpdate` — creates or replaces a connection gateway. */
  connectionGatewaysCreateOrUpdate(
    params: ResourceGroupRequest & { connectionGatewayName: string },
    body: ConnectionGatewayDefinition
  ): Promise<ConnectionGatewayDefinition>;
  /** `Connections_List` — lists API connections in a resource group. */
  connectionsList(
    params: ResourceGroupRequest & PagedRequest & FilteredRequest
  ): Promise<ApiConnectionDefinitionCollection>;
  /** `Connections_Delete` — deletes an API connection. */
  connectionsDelete(params: ResourceGroupRequest & { connectionName: string }): Promise<void>;
  /** `Connections_Get` — gets an API connection. */
  connectionsGet(
    params: ResourceGroupRequest & { connectionName: string }
  ): Promise<ApiConnectionDefinition>;
  /** `Connections_Update` — updates an API connection's tags. */
  connectionsUpdate(
    params: ResourceGroupRequest & { connectionName: string },
    body: ApiConnectionDefinition
  ): Promise<ApiConnectionDefinition>;
  /** `Connections_CreateOrUpdate` — creates or replaces an API connection. */
  connectionsCreateOrUpdate(
    params: ResourceGroupRequest & { connectionName: string },
    body: ApiConnectionDefinition
  ): Promise<ApiConnectionDefinition>;
  /** `Connections_ConfirmConsentCode` — confirms the consent code of a connection. */
  connectionsConfirmConsentCode(
    params: ResourceGroupRequest & { connectionName: string },
    body: ConfirmConsentCodeDefinition
  ): Promise<ConfirmConsentCodeDefinition>;
  /** `Connections_ListConsentLinks` — lists the consent links of a connection. */
  connectionsListConsentLinks(
    params: ResourceGroupRequest & { connectionName: string },
    body: ListConsentLinksDefinition
  ): Promise<ConsentLinkCollection>;
  /** `CustomApis_ListByResourceGroup` — lists custom APIs in a resource group. */
  customApisListByResourceGroup(
    params: ResourceGroupRequest & PagedRequest
  ): Promise<CustomApiDefinitionCollection>;
  /** `CustomApis_Delete` — deletes a custom API. */
  customApisDelete(params: ResourceGroupRequest & { apiName: string }): Promise<void>;
  /** `CustomApis_Get` — gets a custom API. */
  customApisGet(params: ResourceGroupRequest & { apiName: string }): Promise<CustomApiDefinition>;
  /** `CustomApis_Update` — updates a custom API's tags. */
  customApisUpdate(
    params: ResourceGroupRequest & { apiName: string },
    body: CustomApiDefinition
  ): Promise<CustomApiDefinition>;
  /** `CustomApis_CreateOrUpdate` — creates or replaces a custom API. */
  customApisCreateOrUpdate(
    params: ResourceGroupRequest & { apiName: string },
    body: CustomApiDefinition
  ): Promise<CustomApiDefinition>;
  /** `CustomApis_Move` — moves a custom API to another resource group. */
  customApisMove(
    params: ResourceGroupRequest & { apiName: string },
    body: CustomApiReference
  ): Promise<void>;
}

type Method = (
  this: OrchidClient,
  params: PathParams & RequestOptions,
  body?: unknown
) => Promise<unknown>;

const PROTOTYPE = OrchidClient.prototype as unknown as Record<string, Method>;

for (const [name, [method, path], queryMap] of ROUTES) {
  PROTOTYPE[name] = function (params, body) {
    const source = params as unknown as Record<string, QueryValue>;
    const query: Record<string, QueryValue> = {};
    for (const [key, from] of queryMap ?? []) {
      query[key] = source[from];
    }
    return this.call(method, path, { pathParams: { ...source }, query, body, signal: params.signal });
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
