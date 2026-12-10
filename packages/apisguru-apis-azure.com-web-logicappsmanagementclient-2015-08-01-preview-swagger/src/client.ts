/**
 * Zero-dependency TypeScript SDK for the Azure Logic Apps Management Client
 * (`apisguru-apis-azure.com-web-logicappsmanagementclient-2015-08-01-preview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}/listConnectionKeys",
    operationId: "Connections_ListConnectionKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections/{connectionName}/listConsentLinks",
    operationId: "Connections_ListConsentLinks",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic JSON object as used by the ARM `Object` schema. */
export type JsonObject = Record<string, unknown>;

/** Base ARM resource shape shared by most entities. */
export interface Resource {
  readonly id?: string;
  readonly kind?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Principal type used by consent flows. */
export type PrincipalType = "ActiveDirectory" | "Connection" | "MicrosoftAccount";

/** Connection parameter type discriminator. */
export type ConnectionParameterType =
  | "string"
  | "securestring"
  | "secureobject"
  | "int"
  | "bool"
  | "object"
  | "array"
  | "oauthSetting"
  | "connection";

/** Status of a consent link. */
export type LinkState = "Unauthenticated" | "Authenticated" | "Error";

/** OAuth parameter definition of a connection provider. */
export interface ApiOAuthSettingsParameter {
  readonly options?: JsonObject;
  readonly uiDefinition?: JsonObject;
  readonly value?: string;
}

/** OAuth settings of a connection provider. */
export interface ApiOAuthSettings {
  readonly clientId?: string;
  readonly clientSecret?: string;
  readonly customParameters?: Record<string, ApiOAuthSettingsParameter>;
  readonly identityProvider?: string;
  readonly properties?: JsonObject;
  readonly redirectUrl?: string;
  readonly scopes?: readonly string[];
}

/** A connection provider parameter. */
export interface ConnectionParameter {
  readonly defaultValue?: JsonObject;
  readonly oAuthSettings?: ApiOAuthSettings;
  readonly type?: ConnectionParameterType;
  readonly uiDefinition?: JsonObject;
}

/** Back end service URL per hosting environment. */
export interface HostingEnvironmentServiceDescriptions {
  readonly hostId?: string;
  readonly hostingEnvironmentId?: string;
  readonly serviceUrl?: string;
  readonly useInternalRouting?: boolean;
}

/** API definitions with backend urls. */
export interface BackendServiceDefinition extends Resource {
  readonly properties?: {
    readonly hostingEnvironmentServiceUrls?: readonly HostingEnvironmentServiceDescriptions[];
    readonly serviceUrl?: string;
  };
}

/** API policy container. */
export interface ApiPolicies extends Resource {
  readonly properties?: { readonly content?: string };
}

/** General API information. */
export interface GeneralApiInformation extends Resource {
  readonly properties?: {
    readonly connectionDisplayName?: string;
    readonly connectionPortalUrl?: JsonObject;
    readonly description?: string;
    readonly displayName?: string;
    readonly iconUrl?: string;
    readonly termsOfUseUrl?: string;
  };
}

/** API Management entity describing a managed API. */
export interface ApiEntity extends Resource {
  readonly properties?: {
    readonly apiDefinitionUrl?: string;
    readonly backendService?: BackendServiceDefinition;
    readonly capabilities?: readonly string[];
    readonly changedTime?: string;
    readonly connectionParameters?: Record<string, ConnectionParameter>;
    readonly createdTime?: string;
    readonly generalInformation?: GeneralApiInformation;
    readonly metadata?: JsonObject;
    readonly name?: string;
    readonly path?: string;
    readonly policies?: ApiPolicies;
    readonly protocols?: readonly string[];
    readonly runtimeUrls?: readonly string[];
  };
}

/** Collection of managed APIs. */
export interface ApisCollection {
  readonly nextLink?: string;
  readonly value?: readonly ApiEntity[];
}

/** Resource error attached to a connection status. */
export interface ConnectionError extends Resource {
  readonly properties?: { readonly code?: string; readonly message?: string };
}

/** Status of a connection. */
export interface ConnectionStatus extends Resource {
  readonly properties?: {
    readonly error?: ConnectionError;
    readonly status?: string;
    readonly target?: string;
  };
}

/** ARM marketplace plan. */
export interface ArmPlan {
  readonly name?: string;
  readonly product?: string;
  readonly promotionCode?: string;
  readonly publisher?: string;
  readonly version?: string;
}

/** SKU description of a scalable resource. */
export interface SkuDescription {
  readonly capacity?: number;
  readonly family?: string;
  readonly name?: string;
  readonly size?: string;
  readonly tier?: string;
}

/** Message envelope for an expanded parent API entity. */
export interface ResponseMessageEnvelopeApiEntity {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly plan?: ArmPlan;
  readonly properties?: ApiEntity;
  readonly sku?: SkuDescription;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Expanded parent object for the connection's API. */
export interface ExpandedParentApiEntity extends Resource {
  readonly properties?: {
    readonly entity?: ResponseMessageEnvelopeApiEntity;
    readonly id?: string;
  };
}

/** Custom login setting value. */
export interface CustomLoginSettingValue extends Resource {
  readonly properties?: { readonly option?: string };
}

/** Custom login setting values. */
export interface ParameterCustomLoginSettingValues extends Resource {
  readonly properties?: {
    readonly customParameters?: Record<string, CustomLoginSettingValue>;
  };
}

/** API Connection resource. */
export interface Connection extends Resource {
  readonly properties?: {
    readonly api?: ExpandedParentApiEntity;
    readonly changedTime?: string;
    readonly createdTime?: string;
    readonly customParameterValues?: Record<string, ParameterCustomLoginSettingValues>;
    readonly displayName?: string;
    readonly firstExpirationTime?: string;
    readonly keywords?: readonly string[];
    readonly metadata?: JsonObject;
    readonly name?: string;
    readonly nonSecretParameterValues?: Record<string, JsonObject>;
    readonly parameterValues?: Record<string, JsonObject>;
    readonly statuses?: readonly ConnectionStatus[];
    readonly tenantId?: string;
  };
}

/** Collection of connections. */
export interface ConnectionCollection {
  readonly nextLink?: string;
  readonly value?: readonly Connection[];
}

/** Secrets returned for a connection. */
export interface ConnectionSecrets {
  readonly connectionKey?: string;
  readonly parameterValues?: Record<string, JsonObject>;
}

/** Confirm consent code request payload. */
export interface ConfirmConsentCodeInput extends Resource {
  readonly properties?: {
    readonly code?: string;
    readonly objectId?: string;
    readonly principalType?: PrincipalType;
    readonly tenantId?: string;
  };
}

/** List connection keys request payload. */
export interface ListConnectionKeysInput extends Resource {
  readonly properties?: { readonly validityTimeSpan?: string };
}

/** One consent link input parameter. */
export interface ConsentLinkInputParameter {
  readonly objectId?: string;
  readonly parameterName?: string;
  readonly principalType?: PrincipalType;
  readonly redirectUrl?: string;
  readonly tenantId?: string;
}

/** Consent links request payload. */
export interface ConsentLinkInput extends Resource {
  readonly properties?: { readonly parameters?: readonly ConsentLinkInputParameter[] };
}

/** A single consent link. */
export interface ConsentLink {
  readonly displayName?: string;
  readonly firstPartyLoginUri?: string;
  readonly link?: string;
  readonly status?: LinkState;
}

/** Collection of consent links. */
export interface ConsentLinkPayload {
  readonly value?: readonly ConsentLink[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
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
  signal?: AbortSignal;
}

/** Options accepted by `ManagedApis_List`. */
export interface ManagedApisListParams {
  subscriptionId: string;
  location: string;
  apiVersion?: string;
}

/** Options accepted by `ManagedApis_Get`. */
export interface ManagedApisGetParams extends ManagedApisListParams {
  apiName: string;
  export?: boolean;
}

/** Options accepted by `Connections_List`. */
export interface ConnectionsListParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
  top?: number;
  filter?: string;
}

/** Options accepted by connection-scoped operations. */
export interface ConnectionParams {
  subscriptionId: string;
  resourceGroupName: string;
  connectionName: string;
  apiVersion?: string;
}

/** Path parameters shared by subscription + resource group scoped routes. */
interface ResourceGroupScope {
  subscriptionId: string;
  resourceGroupName: string;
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
const DEFAULT_API_VERSION = "2015-08-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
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
 * Typed client for the Azure Logic Apps Management Client.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const apis = await client.managedApisList({ subscriptionId: "s", location: "westus" });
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

  /** `GET .../locations/{location}/managedApis` — list managed APIs. */
  async managedApisList(
    params: ManagedApisListParams,
    options: RequestOptions = {}
  ): Promise<ApisCollection> {
    return this.request<ApisCollection>(
      "GET",
      this.locationPath(params) + "/managedApis",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../locations/{location}/managedApis/{apiName}` — get a managed API. */
  async managedApisGet(
    params: ManagedApisGetParams,
    options: RequestOptions = {}
  ): Promise<ApiEntity> {
    return this.request<ApiEntity>(
      "GET",
      `${this.locationPath(params)}/managedApis/${encodeSegment(params.apiName, "apiName")}`,
      { "api-version": params.apiVersion ?? this.apiVersion, export: params.export },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Web/connections` — list connections. */
  async connectionsList(
    params: ConnectionsListParams,
    options: RequestOptions = {}
  ): Promise<ConnectionCollection> {
    return this.request<ConnectionCollection>(
      "GET",
      this.connectionsPath(params),
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        $top: params.top,
        $filter: params.filter,
      },
      undefined,
      options
    );
  }

  /** `GET .../connections/{connectionName}` — get a connection. */
  async connectionsGet(params: ConnectionParams, options: RequestOptions = {}): Promise<Connection> {
    return this.request<Connection>(
      "GET",
      this.connectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../connections/{connectionName}` — create or update a connection. */
  async connectionsCreateOrUpdate(
    params: ConnectionParams,
    body: Connection,
    options: RequestOptions = {}
  ): Promise<Connection> {
    return this.request<Connection>(
      "PUT",
      this.connectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../connections/{connectionName}` — delete a connection. */
  async connectionsDelete(params: ConnectionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>(
      "DELETE",
      this.connectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../connections/{connectionName}/confirmConsentCode` — confirm a consent code. */
  async connectionsConfirmConsentCode(
    params: ConnectionParams,
    body: ConfirmConsentCodeInput,
    options: RequestOptions = {}
  ): Promise<Connection> {
    return this.request<Connection>(
      "POST",
      `${this.connectionPath(params)}/confirmConsentCode`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../connections/{connectionName}/listConnectionKeys` — list connection keys. */
  async connectionsListConnectionKeys(
    params: ConnectionParams,
    body: ListConnectionKeysInput,
    options: RequestOptions = {}
  ): Promise<ConnectionSecrets> {
    return this.request<ConnectionSecrets>(
      "POST",
      `${this.connectionPath(params)}/listConnectionKeys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `POST .../connections/{connectionName}/listConsentLinks` — list consent links. */
  async connectionsListConsentLinks(
    params: ConnectionParams,
    body: ConsentLinkInput,
    options: RequestOptions = {}
  ): Promise<ConsentLinkPayload> {
    return this.request<ConsentLinkPayload>(
      "POST",
      `${this.connectionPath(params)}/listConsentLinks`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  private locationPath(params: ManagedApisListParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/providers/Microsoft.Web/locations/${encodeSegment(params.location, "location")}`
    );
  }

  private connectionsPath(params: ResourceGroupScope): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Web/connections"
    );
  }

  private connectionPath(params: ConnectionParams): string {
    return `${this.connectionsPath(params)}/${encodeSegment(params.connectionName, "connectionName")}`;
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
