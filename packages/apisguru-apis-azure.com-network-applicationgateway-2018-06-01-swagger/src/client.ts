/**
 * Zero-dependency TypeScript SDK for the Azure Network Application Gateway
 * management API (`apisguru-apis-azure.com-network-applicationgateway-2018-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_PREFIX = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const GATEWAY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}";
const SSL_OPTIONS_PATH = `${SUBSCRIPTION_PREFIX}/applicationGatewayAvailableSslOptions/default`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SSL_OPTIONS_PATH, operationId: "ApplicationGateways_ListAvailableSslOptions" },
  {
    method: "GET",
    path: `${SSL_OPTIONS_PATH}/predefinedPolicies`,
    operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
  },
  {
    method: "GET",
    path: `${SSL_OPTIONS_PATH}/predefinedPolicies/{predefinedPolicyName}`,
    operationId: "ApplicationGateways_GetSslPredefinedPolicy",
  },
  {
    method: "GET",
    path: `${SUBSCRIPTION_PREFIX}/applicationGatewayAvailableWafRuleSets`,
    operationId: "ApplicationGateways_ListAvailableWafRuleSets",
  },
  { method: "GET", path: `${SUBSCRIPTION_PREFIX}/applicationGateways`, operationId: "ApplicationGateways_ListAll" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
    operationId: "ApplicationGateways_List",
  },
  { method: "DELETE", path: GATEWAY_PATH, operationId: "ApplicationGateways_Delete" },
  { method: "GET", path: GATEWAY_PATH, operationId: "ApplicationGateways_Get" },
  { method: "PATCH", path: GATEWAY_PATH, operationId: "ApplicationGateways_UpdateTags" },
  { method: "PUT", path: GATEWAY_PATH, operationId: "ApplicationGateways_CreateOrUpdate" },
  { method: "POST", path: `${GATEWAY_PATH}/backendhealth`, operationId: "ApplicationGateways_BackendHealth" },
  { method: "POST", path: `${GATEWAY_PATH}/start`, operationId: "ApplicationGateways_Start" },
  { method: "POST", path: `${GATEWAY_PATH}/stop`, operationId: "ApplicationGateways_Stop" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object as returned by the ARM API. */
export type JsonObject = { readonly [key: string]: unknown };

/** Tags object used by the PATCH tag-update operation. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Common ARM resource envelope. */
export interface ResourceEnvelope extends JsonObject {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Response for ApplicationGatewayAvailableSslOptions API service call. */
export type ApplicationGatewayAvailableSslOptions = ResourceEnvelope;

/** Response for the SSL predefined policies list API service call. */
export interface ApplicationGatewayAvailableSslPredefinedPolicies {
  readonly nextLink?: string;
  readonly value?: readonly ResourceEnvelope[];
}

/** An Ssl predefined policy. */
export type ApplicationGatewaySslPredefinedPolicy = ResourceEnvelope;

/** Response for ApplicationGatewayAvailableWafRuleSets API service call. */
export interface ApplicationGatewayAvailableWafRuleSetsResult {
  readonly value?: readonly ResourceEnvelope[];
}

/** Response for ListApplicationGateways API service call. */
export interface ApplicationGatewayListResult {
  readonly nextLink?: string;
  readonly value?: readonly ResourceEnvelope[];
}

/** Application gateway resource. */
export type ApplicationGateway = ResourceEnvelope;

/** List of ApplicationGatewayBackendHealthPool resources. */
export type ApplicationGatewayBackendHealth = JsonObject;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

/** Options accepted by the subscription-scoped list operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group-scoped list operation. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the single application gateway operations. */
export interface ApplicationGatewayParams {
  subscriptionId: string;
  resourceGroupName: string;
  applicationGatewayName: string;
  apiVersion?: string;
}

/** Options accepted by the SSL predefined policy lookup. */
export interface PredefinedPolicyParams {
  subscriptionId: string;
  predefinedPolicyName: string;
  apiVersion?: string;
}

/** Options accepted by the backend health operation. */
export interface BackendHealthParams extends ApplicationGatewayParams {
  expand?: string;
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
const DEFAULT_API_VERSION = "2018-06-01";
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
 * Typed client for the Azure Network Application Gateway API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const gateways = await client.applicationGatewaysListAll({ subscriptionId: "sub" });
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

  /** `GET .../applicationGatewayAvailableSslOptions/default` — list available SSL options. */
  async applicationGatewaysListAvailableSslOptions(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableSslOptions> {
    return this.request<ApplicationGatewayAvailableSslOptions>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../applicationGatewayAvailableSslOptions/default/predefinedPolicies` — list SSL predefined policies. */
  async applicationGatewaysListAvailableSslPredefinedPolicies(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableSslPredefinedPolicies> {
    return this.request<ApplicationGatewayAvailableSslPredefinedPolicies>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../predefinedPolicies/{predefinedPolicyName}` — get one SSL predefined policy. */
  async applicationGatewaysGetSslPredefinedPolicy(
    params: PredefinedPolicyParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewaySslPredefinedPolicy> {
    const path =
      `${this.subscriptionPath(params.subscriptionId)}` +
      "/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies" +
      `/${encodeSegment(params.predefinedPolicyName, "predefinedPolicyName")}`;
    return this.request<ApplicationGatewaySslPredefinedPolicy>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../applicationGatewayAvailableWafRuleSets` — list available WAF rule sets. */
  async applicationGatewaysListAvailableWafRuleSets(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayAvailableWafRuleSetsResult> {
    return this.request<ApplicationGatewayAvailableWafRuleSetsResult>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../applicationGateways` (subscription scope) — list all application gateways. */
  async applicationGatewaysListAll(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return this.request<ApplicationGatewayListResult>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}/providers/Microsoft.Network/applicationGateways`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../applicationGateways` — list gateways in a group. */
  async applicationGatewaysList(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayListResult> {
    return this.request<ApplicationGatewayListResult>(
      "GET",
      this.collectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../applicationGateways/{applicationGatewayName}` — get one application gateway. */
  async applicationGatewaysGet(
    params: ApplicationGatewayParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>(
      "GET",
      this.gatewayPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../applicationGateways/{applicationGatewayName}` — create or update a gateway. */
  async applicationGatewaysCreateOrUpdate(
    params: ApplicationGatewayParams,
    body: ApplicationGateway,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>(
      "PUT",
      this.gatewayPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../applicationGateways/{applicationGatewayName}` — update gateway tags. */
  async applicationGatewaysUpdateTags(
    params: ApplicationGatewayParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ApplicationGateway> {
    return this.request<ApplicationGateway>(
      "PATCH",
      this.gatewayPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../applicationGateways/{applicationGatewayName}` — delete a gateway. */
  async applicationGatewaysDelete(
    params: ApplicationGatewayParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.gatewayPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/backendhealth` — get backend health. */
  async applicationGatewaysBackendHealth(
    params: BackendHealthParams,
    options: RequestOptions = {}
  ): Promise<ApplicationGatewayBackendHealth> {
    return this.request<ApplicationGatewayBackendHealth>(
      "POST",
      `${this.gatewayPath(params)}/backendhealth`,
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/start` — start a gateway. */
  async applicationGatewaysStart(
    params: ApplicationGatewayParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.gatewayPath(params)}/start`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/stop` — stop a gateway. */
  async applicationGatewaysStop(
    params: ApplicationGatewayParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "POST",
      `${this.gatewayPath(params)}/stop`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private subscriptionPath(subscriptionId: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}`;
  }

  private collectionPath(params: ResourceGroupParams): string {
    return (
      `${this.subscriptionPath(params.subscriptionId)}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/applicationGateways"
    );
  }

  private gatewayPath(params: ApplicationGatewayParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(params.applicationGatewayName, "applicationGatewayName")}`;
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
