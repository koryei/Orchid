/**
 * Zero-dependency TypeScript SDK for the Azure Application Gateway management
 * API (`Microsoft.Network/applicationGateways`, api-version 2017-11-01).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default",
    operationId: "ApplicationGateways_ListAvailableSslOptions",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies",
    operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}",
    operationId: "ApplicationGateways_GetSslPredefinedPolicy",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets",
    operationId: "ApplicationGateways_ListAvailableWafRuleSets",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways",
    operationId: "ApplicationGateways_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
    operationId: "ApplicationGateways_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
    operationId: "ApplicationGateways_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
    operationId: "ApplicationGateways_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
    operationId: "ApplicationGateways_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
    operationId: "ApplicationGateways_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth",
    operationId: "ApplicationGateways_BackendHealth",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start",
    operationId: "ApplicationGateways_Start",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop",
    operationId: "ApplicationGateways_Stop",
  },
];

/** A JSON value as returned by the Azure Resource Manager REST API. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** A JSON object payload or response body. */
export interface JsonObject {
  readonly [key: string]: Json;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Tags object accepted by the PATCH operation. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to `2017-11-01`). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters addressing a subscription. */
export interface SubscriptionParams extends CommonParams {
  /** The subscription credentials which uniquely identify the subscription. */
  subscriptionId: string;
}

/** Parameters addressing a resource group inside a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  /** The name of the resource group. */
  resourceGroupName: string;
}

/** Parameters addressing a single application gateway. */
export interface GatewayParams extends ResourceGroupParams {
  /** The name of the application gateway. */
  applicationGatewayName: string;
}

/** Parameters of `ApplicationGateways_BackendHealth`. */
export interface BackendHealthParams extends GatewayParams {
  /** Expands BackendAddressPool and BackendHttpSettings referenced in backend health. */
  expand?: string;
}

/** Parameters of `ApplicationGateways_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends GatewayParams {
  /** Application gateway resource payload. */
  body: JsonObject;
}

/** Parameters of `ApplicationGateways_UpdateTags`. */
export interface UpdateTagsParams extends GatewayParams {
  /** Tags object for patch operations. */
  body: TagsObject;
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
const DEFAULT_API_VERSION = "2017-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const NETWORK_NAMESPACE = "/providers/Microsoft.Network";

function segment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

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

function parseBody(text: string): Json {
  if (text.length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as Json;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure Application Gateway management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const gateways = await client.listApplicationGateways({ subscriptionId: sub, resourceGroupName: rg });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly baseHeaders: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.baseHeaders = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** `GET .../applicationGatewayAvailableSslOptions/default` — lists available SSL options. */
  async listAvailableSslOptions(params: SubscriptionParams): Promise<JsonObject> {
    const path = `${this.subscriptionPath(params)}${NETWORK_NAMESPACE}/applicationGatewayAvailableSslOptions/default`;
    return this.json<JsonObject>("GET", path, this.query(params), undefined, params.signal);
  }

  /** `GET .../applicationGatewayAvailableSslOptions/default/predefinedPolicies` — lists SSL predefined policies. */
  async listAvailableSslPredefinedPolicies(params: SubscriptionParams): Promise<JsonObject> {
    const path = `${this.subscriptionPath(params)}${NETWORK_NAMESPACE}/applicationGatewayAvailableSslOptions/default/predefinedPolicies`;
    return this.json<JsonObject>("GET", path, this.query(params), undefined, params.signal);
  }

  /** `GET .../predefinedPolicies/{predefinedPolicyName}` — gets one SSL predefined policy. */
  async getSslPredefinedPolicy(
    params: SubscriptionParams & { predefinedPolicyName: string }
  ): Promise<JsonObject> {
    const name = segment(params.predefinedPolicyName, "predefinedPolicyName");
    const path = `${this.subscriptionPath(params)}${NETWORK_NAMESPACE}/applicationGatewayAvailableSslOptions/default/predefinedPolicies/${name}`;
    return this.json<JsonObject>("GET", path, this.query(params), undefined, params.signal);
  }

  /** `GET .../applicationGatewayAvailableWafRuleSets` — lists available WAF rule sets. */
  async listAvailableWafRuleSets(params: SubscriptionParams): Promise<JsonObject> {
    const path = `${this.subscriptionPath(params)}${NETWORK_NAMESPACE}/applicationGatewayAvailableWafRuleSets`;
    return this.json<JsonObject>("GET", path, this.query(params), undefined, params.signal);
  }

  /** `GET .../applicationGateways` (subscription scope) — lists all gateways in a subscription. */
  async listAllApplicationGateways(params: SubscriptionParams): Promise<JsonObject> {
    const path = `${this.subscriptionPath(params)}${NETWORK_NAMESPACE}/applicationGateways`;
    return this.json<JsonObject>("GET", path, this.query(params), undefined, params.signal);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../applicationGateways` — lists gateways in a group. */
  async listApplicationGateways(params: ResourceGroupParams): Promise<JsonObject> {
    const path = `${this.groupPath(params)}/applicationGateways`;
    return this.json<JsonObject>("GET", path, this.query(params), undefined, params.signal);
  }

  /** `GET .../applicationGateways/{applicationGatewayName}` — gets one gateway. */
  async getApplicationGateway(params: GatewayParams): Promise<JsonObject> {
    return this.json<JsonObject>(
      "GET",
      this.gatewayPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `PUT .../applicationGateways/{applicationGatewayName}` — creates or updates a gateway. */
  async createOrUpdateApplicationGateway(params: CreateOrUpdateParams): Promise<JsonObject> {
    return this.json<JsonObject>(
      "PUT",
      this.gatewayPath(params),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `PATCH .../applicationGateways/{applicationGatewayName}` — updates gateway tags. */
  async updateApplicationGatewayTags(params: UpdateTagsParams): Promise<JsonObject> {
    return this.json<JsonObject>(
      "PATCH",
      this.gatewayPath(params),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `DELETE .../applicationGateways/{applicationGatewayName}` — deletes a gateway. */
  async deleteApplicationGateway(params: GatewayParams): Promise<Json> {
    return this.json("DELETE", this.gatewayPath(params), this.query(params), undefined, params.signal);
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/backendhealth` — gets backend health. */
  async backendHealth(params: BackendHealthParams): Promise<Json> {
    return this.json(
      "POST",
      `${this.gatewayPath(params)}/backendhealth`,
      this.query(params, { $expand: params.expand }),
      undefined,
      params.signal
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/start` — starts a gateway. */
  async startApplicationGateway(params: GatewayParams): Promise<Json> {
    return this.json(
      "POST",
      `${this.gatewayPath(params)}/start`,
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `POST .../applicationGateways/{applicationGatewayName}/stop` — stops a gateway. */
  async stopApplicationGateway(params: GatewayParams): Promise<Json> {
    return this.json(
      "POST",
      `${this.gatewayPath(params)}/stop`,
      this.query(params),
      undefined,
      params.signal
    );
  }

  private subscriptionPath(params: SubscriptionParams): string {
    return `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}`;
  }

  private groupPath(params: ResourceGroupParams): string {
    return `${this.subscriptionPath(params)}/resourceGroups/${segment(
      params.resourceGroupName,
      "resourceGroupName"
    )}${NETWORK_NAMESPACE}`;
  }

  private gatewayPath(params: GatewayParams): string {
    return `${this.groupPath(params)}/applicationGateways/${segment(
      params.applicationGatewayName,
      "applicationGatewayName"
    )}`;
  }

  private query(
    params: CommonParams,
    extra: Record<string, QueryValue> = {}
  ): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion, ...extra };
  }

  private async json<T extends Json = Json>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const response = await this.send(method, path, query, body, signal);
    return parseBody(await response.text()) as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.baseHeaders)) {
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
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: Json = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as Json;
          } catch {
            parsed = text;
          }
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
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

/** Lower-cased response headers, useful for LRO polling. */
export function responseHeaders(response: Response): Record<string, string> {
  const out: Record<string, string> = {};
  response.headers.forEach((value, key) => {
    out[key.toLowerCase()] = value;
  });
  return out;
}
