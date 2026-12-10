/**
 * Zero-dependency TypeScript SDK for the Azure Network Application Gateway API
 * (`apisguru-apis-azure.com-network-applicationgateway-2018-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const GATEWAYS = `${RESOURCE_GROUP}/providers/Microsoft.Network/applicationGateways`;
const GATEWAY = `${GATEWAYS}/{applicationGatewayName}`;
const SSL_OPTIONS = `${SUBSCRIPTION}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default`;
const SSL_POLICIES = `${SSL_OPTIONS}/predefinedPolicies`;
const SSL_POLICY = `${SSL_POLICIES}/{predefinedPolicyName}`;
const WAF_RULE_SETS = `${SUBSCRIPTION}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets`;
const ALL_GATEWAYS = `${SUBSCRIPTION}/providers/Microsoft.Network/applicationGateways`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SSL_OPTIONS, operationId: "ApplicationGateways_ListAvailableSslOptions" },
  { method: "GET", path: SSL_POLICIES, operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies" },
  { method: "GET", path: SSL_POLICY, operationId: "ApplicationGateways_GetSslPredefinedPolicy" },
  { method: "GET", path: WAF_RULE_SETS, operationId: "ApplicationGateways_ListAvailableWafRuleSets" },
  { method: "GET", path: ALL_GATEWAYS, operationId: "ApplicationGateways_ListAll" },
  { method: "GET", path: GATEWAYS, operationId: "ApplicationGateways_List" },
  { method: "DELETE", path: GATEWAY, operationId: "ApplicationGateways_Delete" },
  { method: "GET", path: GATEWAY, operationId: "ApplicationGateways_Get" },
  { method: "PATCH", path: GATEWAY, operationId: "ApplicationGateways_UpdateTags" },
  { method: "PUT", path: GATEWAY, operationId: "ApplicationGateways_CreateOrUpdate" },
  { method: "POST", path: `${GATEWAY}/backendhealth`, operationId: "ApplicationGateways_BackendHealth" },
  { method: "POST", path: `${GATEWAY}/start`, operationId: "ApplicationGateways_Start" },
  { method: "POST", path: `${GATEWAY}/stop`, operationId: "ApplicationGateways_Stop" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** An Azure resource envelope as returned by the management API. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: Record<string, unknown>;
}

/** Application gateway resource. */
export type ApplicationGateway = AzureResource;

/** Paged list of application gateways. */
export interface ApplicationGatewayListResult {
  readonly value?: readonly ApplicationGateway[];
  readonly nextLink?: string;
}

/** Available SSL options for configuring an SSL policy. */
export type ApplicationGatewayAvailableSslOptions = AzureResource;

/** Paged list of available SSL predefined policies. */
export interface ApplicationGatewayAvailableSslPredefinedPolicies {
  readonly value?: readonly AzureResource[];
  readonly nextLink?: string;
}

/** A single SSL predefined policy. */
export type ApplicationGatewaySslPredefinedPolicy = AzureResource;

/** Result of the available WAF rule sets query. */
export interface ApplicationGatewayAvailableWafRuleSetsResult {
  readonly value?: readonly AzureResource[];
}

/** Backend health of an application gateway. */
export interface ApplicationGatewayBackendHealth {
  readonly backendAddressPools?: readonly Record<string, unknown>[];
}

/** Tags object used by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Subscription-scoped path parameters. */
export interface ScopeParams {
  readonly subscriptionId: string;
}

/** Resource-group-scoped path parameters. */
export interface GroupScopeParams extends ScopeParams {
  readonly resourceGroupName: string;
}

/** Application-gateway-scoped path parameters. */
export interface GatewayParams extends GroupScopeParams {
  readonly applicationGatewayName: string;
}

/** Predefined-policy-scoped path parameters. */
export interface PredefinedPolicyParams extends ScopeParams {
  readonly predefinedPolicyName: string;
}

/** Options for `POST .../backendhealth`. */
export interface BackendHealthParams extends GatewayParams {
  /** Expands BackendAddressPool and BackendHttpSettings referenced in backend health. */
  readonly expand?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure API version, defaults to `2018-01-01`. */
  apiVersion?: string;
  /** Static OAuth2 bearer token (Azure AD `user_impersonation`). */
  bearerToken?: string;
  /** Async bearer token provider, called per request when set. */
  tokenProvider?: () => string | Promise<string>;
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
const DEFAULT_API_VERSION = "2018-01-01";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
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
 * Typed client for the Azure Network Application Gateway API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const gateway = await client.get({ subscriptionId, resourceGroupName, applicationGatewayName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly bearerToken: string | undefined;
  private readonly tokenProvider: (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.bearerToken = options.bearerToken;
    this.tokenProvider = options.tokenProvider;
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
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` available SSL options (`ApplicationGateways_ListAvailableSslOptions`). */
  async listAvailableSslOptions(
    params: ScopeParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableSslOptions | undefined> {
    return (await this.send("GET", SSL_OPTIONS, { subscriptionId: params.subscriptionId }, {}, undefined, options)) as
      | ApplicationGatewayAvailableSslOptions
      | undefined;
  }

  /** `GET` available SSL predefined policies (`ApplicationGateways_ListAvailableSslPredefinedPolicies`). */
  async listAvailableSslPredefinedPolicies(
    params: ScopeParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableSslPredefinedPolicies | undefined> {
    return (await this.send("GET", SSL_POLICIES, { subscriptionId: params.subscriptionId }, {}, undefined, options)) as
      | ApplicationGatewayAvailableSslPredefinedPolicies
      | undefined;
  }

  /** `GET` one SSL predefined policy by name (`ApplicationGateways_GetSslPredefinedPolicy`). */
  async getSslPredefinedPolicy(
    params: PredefinedPolicyParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewaySslPredefinedPolicy | undefined> {
    const pathParams = {
      subscriptionId: params.subscriptionId,
      predefinedPolicyName: params.predefinedPolicyName,
    };
    return (await this.send("GET", SSL_POLICY, pathParams, {}, undefined, options)) as
      | ApplicationGatewaySslPredefinedPolicy
      | undefined;
  }

  /** `GET` available WAF rule sets (`ApplicationGateways_ListAvailableWafRuleSets`). */
  async listAvailableWafRuleSets(
    params: ScopeParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableWafRuleSetsResult | undefined> {
    return (await this.send("GET", WAF_RULE_SETS, { subscriptionId: params.subscriptionId }, {}, undefined, options)) as
      | ApplicationGatewayAvailableWafRuleSetsResult
      | undefined;
  }

  /** `GET` all application gateways in a subscription (`ApplicationGateways_ListAll`). */
  async listAll(
    params: ScopeParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult | undefined> {
    return (await this.send("GET", ALL_GATEWAYS, { subscriptionId: params.subscriptionId }, {}, undefined, options)) as
      | ApplicationGatewayListResult
      | undefined;
  }

  /** `GET` all application gateways in a resource group (`ApplicationGateways_List`). */
  async list(
    params: GroupScopeParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult | undefined> {
    const pathParams = {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
    };
    return (await this.send("GET", GATEWAYS, pathParams, {}, undefined, options)) as
      | ApplicationGatewayListResult
      | undefined;
  }

  /** `GET` one application gateway (`ApplicationGateways_Get`). */
  async get(params: GatewayParams, options: RequestOptions = {}): Promise<ApplicationGateway | undefined> {
    return (await this.send("GET", GATEWAY, gatewayPathParams(params), {}, undefined, options)) as
      | ApplicationGateway
      | undefined;
  }

  /** `DELETE` one application gateway (`ApplicationGateways_Delete`). */
  async remove(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", GATEWAY, gatewayPathParams(params), {}, undefined, options);
  }

  /** `PATCH` application gateway tags (`ApplicationGateways_UpdateTags`). */
  async updateTags(
    params: GatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway | undefined> {
    return (await this.send("PATCH", GATEWAY, gatewayPathParams(params), {}, body, options)) as
      | ApplicationGateway
      | undefined;
  }

  /** `PUT` create or update an application gateway (`ApplicationGateways_CreateOrUpdate`). */
  async createOrUpdate(
    params: GatewayParams,
    body: ApplicationGateway,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway | undefined> {
    return (await this.send("PUT", GATEWAY, gatewayPathParams(params), {}, body, options)) as
      | ApplicationGateway
      | undefined;
  }

  /** `POST` backend health of an application gateway (`ApplicationGateways_BackendHealth`). */
  async backendHealth(
    params: BackendHealthParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayBackendHealth | undefined> {
    return (await this.send(
      "POST",
      `${GATEWAY}/backendhealth`,
      gatewayPathParams(params),
      { $expand: params.expand },
      undefined,
      options
    )) as ApplicationGatewayBackendHealth | undefined;
  }

  /** `POST` start an application gateway (`ApplicationGateways_Start`). */
  async start(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.send("POST", `${GATEWAY}/start`, gatewayPathParams(params), {}, undefined, options);
  }

  /** `POST` stop an application gateway (`ApplicationGateways_Stop`). */
  async stop(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    await this.send("POST", `${GATEWAY}/stop`, gatewayPathParams(params), {}, undefined, options);
  }

  private async send(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<unknown> {
    const path = fillPath(pathTemplate, pathParams);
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
        const token = await this.resolveToken();
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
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
          return parsed;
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

  private async resolveToken(): Promise<string | undefined> {
    if (this.tokenProvider) {
      return this.tokenProvider();
    }
    return this.bearerToken;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

function gatewayPathParams(params: GatewayParams): Record<string, string> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    applicationGatewayName: params.applicationGatewayName,
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
