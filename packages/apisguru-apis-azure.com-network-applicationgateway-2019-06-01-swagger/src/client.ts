/**
 * Zero-dependency TypeScript SDK for the Azure Application Gateway REST API (2019-06-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface JsonObject {
  [key: string]: unknown;
}

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export interface Resource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

export interface ResourceId {
  id?: string;
}

export type ApplicationGatewayOperationalState = "Stopped" | "Starting" | "Running" | "Stopping";

export interface ApplicationGatewaySku extends JsonObject {
  name?: string;
  tier?: string;
  capacity?: number;
}

export interface ApplicationGatewayProperties extends JsonObject {
  provisioningState?: string;
  operationalState?: ApplicationGatewayOperationalState;
  resourceGuid?: string;
  sku?: ApplicationGatewaySku;
}

export interface ApplicationGatewayIdentity extends JsonObject {
  type?: string;
  principalId?: string;
  tenantId?: string;
}

export interface ApplicationGateway extends Resource {
  etag?: string;
  identity?: ApplicationGatewayIdentity;
  properties?: ApplicationGatewayProperties;
  zones?: string[];
}

export interface ApplicationGatewayListResult {
  value?: ApplicationGateway[];
  nextLink?: string;
}

export interface ApplicationGatewaySslOptions extends Resource {
  properties?: JsonObject;
}

export interface ApplicationGatewaySslPredefinedPolicy extends Resource {
  properties?: JsonObject;
}

export interface ApplicationGatewaySslPredefinedPolicies {
  value?: ApplicationGatewaySslPredefinedPolicy[];
  nextLink?: string;
}

export interface ApplicationGatewayWafRuleSetsResult {
  value?: JsonObject[];
}

export interface ApplicationGatewayBackendHealth extends JsonObject {
  backendAddressPools?: JsonObject[];
}

export interface ApplicationGatewayBackendHealthOnDemand extends JsonObject {
  backendAddressPool?: JsonObject;
  backendHealthHttpSettings?: JsonObject;
}

export interface TagsObject {
  tags?: Record<string, string>;
}

export interface ApplicationGatewayOnDemandProbe extends JsonObject {
  protocol?: "Http" | "Https";
  host?: string;
  path?: string;
  timeout?: number;
  pickHostNameFromBackendHttpSettings?: boolean;
  backendAddressPool?: ResourceId;
  backendHttpSettings?: ResourceId;
  match?: JsonObject;
}

export interface ErrorDetail {
  code?: string;
  message?: string;
  target?: string;
}

export interface ErrorResponse {
  error?: {
    code?: string;
    message?: string;
    target?: string;
    details?: ErrorDetail[];
    innerError?: string;
  };
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface ApplicationGatewayScope extends ResourceGroupScope {
  applicationGatewayName: string;
}

export interface SslPredefinedPolicyScope extends SubscriptionScope {
  predefinedPolicyName: string;
}

export interface BackendHealthParams extends ApplicationGatewayScope {
  expand?: string;
}

export interface BackendHealthOnDemandParams extends ApplicationGatewayScope {
  expand?: string;
  body: ApplicationGatewayOnDemandProbe;
}

export interface UpdateTagsParams extends ApplicationGatewayScope {
  body: TagsObject;
}

export interface CreateOrUpdateParams extends ApplicationGatewayScope {
  body: ApplicationGateway;
}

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

interface OperationMeta {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly pathParams: readonly string[];
  readonly queryParams: readonly string[];
}

const OPERATIONS = {
  listAvailableRequestHeaders: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableRequestHeaders",
    operationId: "ApplicationGateways_ListAvailableRequestHeaders",
    pathParams: ["subscriptionId"],
    queryParams: [],
  },
  listAvailableResponseHeaders: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableResponseHeaders",
    operationId: "ApplicationGateways_ListAvailableResponseHeaders",
    pathParams: ["subscriptionId"],
    queryParams: [],
  },
  listAvailableServerVariables: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableServerVariables",
    operationId: "ApplicationGateways_ListAvailableServerVariables",
    pathParams: ["subscriptionId"],
    queryParams: [],
  },
  listAvailableSslOptions: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default",
    operationId: "ApplicationGateways_ListAvailableSslOptions",
    pathParams: ["subscriptionId"],
    queryParams: [],
  },
  listAvailableSslPredefinedPolicies: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies",
    operationId: "ApplicationGateways_ListAvailableSslPredefinedPolicies",
    pathParams: ["subscriptionId"],
    queryParams: [],
  },
  getSslPredefinedPolicy: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}",
    operationId: "ApplicationGateways_GetSslPredefinedPolicy",
    pathParams: ["subscriptionId", "predefinedPolicyName"],
    queryParams: [],
  },
  listAvailableWafRuleSets: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets",
    operationId: "ApplicationGateways_ListAvailableWafRuleSets",
    pathParams: ["subscriptionId"],
    queryParams: [],
  },
  listAll: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways",
    operationId: "ApplicationGateways_ListAll",
    pathParams: ["subscriptionId"],
    queryParams: [],
  },
  list: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
    operationId: "ApplicationGateways_List",
    pathParams: ["subscriptionId", "resourceGroupName"],
    queryParams: [],
  },
  remove: {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
    operationId: "ApplicationGateways_Delete",
    pathParams: ["subscriptionId", "resourceGroupName", "applicationGatewayName"],
    queryParams: [],
  },
  get: {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
    operationId: "ApplicationGateways_Get",
    pathParams: ["subscriptionId", "resourceGroupName", "applicationGatewayName"],
    queryParams: [],
  },
  updateTags: {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
    operationId: "ApplicationGateways_UpdateTags",
    pathParams: ["subscriptionId", "resourceGroupName", "applicationGatewayName"],
    queryParams: [],
  },
  createOrUpdate: {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
    operationId: "ApplicationGateways_CreateOrUpdate",
    pathParams: ["subscriptionId", "resourceGroupName", "applicationGatewayName"],
    queryParams: [],
  },
  backendHealth: {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth",
    operationId: "ApplicationGateways_BackendHealth",
    pathParams: ["subscriptionId", "resourceGroupName", "applicationGatewayName"],
    queryParams: ["$expand"],
  },
  backendHealthOnDemand: {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/getBackendHealthOnDemand",
    operationId: "ApplicationGateways_BackendHealthOnDemand",
    pathParams: ["subscriptionId", "resourceGroupName", "applicationGatewayName"],
    queryParams: ["$expand"],
  },
  start: {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start",
    operationId: "ApplicationGateways_Start",
    pathParams: ["subscriptionId", "resourceGroupName", "applicationGatewayName"],
    queryParams: [],
  },
  stop: {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop",
    operationId: "ApplicationGateways_Stop",
    pathParams: ["subscriptionId", "resourceGroupName", "applicationGatewayName"],
    queryParams: [],
  },
} as const satisfies Record<string, OperationMeta>;

export type OperationName = keyof typeof OPERATIONS;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = Object.values(OPERATIONS).map((operation) => ({
  method: operation.method,
  path: operation.path,
  operationId: operation.operationId,
}));

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-06-01";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("\\") || /[\r\n\u0000]/.test(raw) || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ApplicationGatewayClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private async call<T>(
    operation: OperationMeta,
    params: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<T> {
    const pathParams: Record<string, string> = {};
    for (const key of operation.pathParams) {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      pathParams[key] = String(value);
    }
    const query: Record<string, string | number | undefined> = {};
    for (const key of operation.queryParams) {
      query[key] = params[key];
    }
    return this.request<T>(operation.method, buildPath(operation.path, pathParams), query, body);
  }

  /** Lists all available request headers. */
  async listAvailableRequestHeaders(params: SubscriptionScope): Promise<string[] | undefined> {
    return this.call<string[] | undefined>(OPERATIONS.listAvailableRequestHeaders, {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
    });
  }

  /** Lists all available response headers. */
  async listAvailableResponseHeaders(params: SubscriptionScope): Promise<string[] | undefined> {
    return this.call<string[] | undefined>(OPERATIONS.listAvailableResponseHeaders, {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
    });
  }

  /** Lists all available server variables. */
  async listAvailableServerVariables(params: SubscriptionScope): Promise<string[] | undefined> {
    return this.call<string[] | undefined>(OPERATIONS.listAvailableServerVariables, {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
    });
  }

  /** Lists available Ssl options for configuring Ssl policy. */
  async listAvailableSslOptions(params: SubscriptionScope): Promise<ApplicationGatewaySslOptions | undefined> {
    return this.call<ApplicationGatewaySslOptions | undefined>(OPERATIONS.listAvailableSslOptions, {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
    });
  }

  /** Lists all SSL predefined policies for configuring Ssl policy. */
  async listAvailableSslPredefinedPolicies(
    params: SubscriptionScope
  ): Promise<ApplicationGatewaySslPredefinedPolicies | undefined> {
    return this.call<ApplicationGatewaySslPredefinedPolicies | undefined>(
      OPERATIONS.listAvailableSslPredefinedPolicies,
      { subscriptionId: requireValue("subscriptionId", params.subscriptionId) }
    );
  }

  /** Gets Ssl predefined policy with the specified policy name. */
  async getSslPredefinedPolicy(
    params: SslPredefinedPolicyScope
  ): Promise<ApplicationGatewaySslPredefinedPolicy | undefined> {
    return this.call<ApplicationGatewaySslPredefinedPolicy | undefined>(OPERATIONS.getSslPredefinedPolicy, {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
      predefinedPolicyName: requireValue("predefinedPolicyName", params.predefinedPolicyName),
    });
  }

  /** Lists all available web application firewall rule sets. */
  async listAvailableWafRuleSets(params: SubscriptionScope): Promise<ApplicationGatewayWafRuleSetsResult | undefined> {
    return this.call<ApplicationGatewayWafRuleSetsResult | undefined>(OPERATIONS.listAvailableWafRuleSets, {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
    });
  }

  /** Gets all the application gateways in a subscription. */
  async listAll(params: SubscriptionScope): Promise<ApplicationGatewayListResult | undefined> {
    return this.call<ApplicationGatewayListResult | undefined>(OPERATIONS.listAll, {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
    });
  }

  /** Lists all application gateways in a resource group. */
  async list(params: ResourceGroupScope): Promise<ApplicationGatewayListResult | undefined> {
    return this.call<ApplicationGatewayListResult | undefined>(OPERATIONS.list, {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
    });
  }

  /** Deletes the specified application gateway. */
  async delete(params: ApplicationGatewayScope): Promise<void> {
    await this.call<void>(OPERATIONS.remove, {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      applicationGatewayName: requireValue("applicationGatewayName", params.applicationGatewayName),
    });
  }

  /** Gets the specified application gateway. */
  async get(params: ApplicationGatewayScope): Promise<ApplicationGateway | undefined> {
    return this.call<ApplicationGateway | undefined>(OPERATIONS.get, {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      applicationGatewayName: requireValue("applicationGatewayName", params.applicationGatewayName),
    });
  }

  /** Updates the specified application gateway tags. */
  async updateTags(params: UpdateTagsParams): Promise<ApplicationGateway | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.call<ApplicationGateway | undefined>(
      OPERATIONS.updateTags,
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
        applicationGatewayName: requireValue("applicationGatewayName", params.applicationGatewayName),
      },
      params.body
    );
  }

  /** Creates or updates the specified application gateway. */
  async createOrUpdate(params: CreateOrUpdateParams): Promise<ApplicationGateway | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.call<ApplicationGateway | undefined>(
      OPERATIONS.createOrUpdate,
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
        applicationGatewayName: requireValue("applicationGatewayName", params.applicationGatewayName),
      },
      params.body
    );
  }

  /** Gets the backend health of the specified application gateway in a resource group. */
  async backendHealth(params: BackendHealthParams): Promise<ApplicationGatewayBackendHealth | undefined> {
    return this.call<ApplicationGatewayBackendHealth | undefined>(OPERATIONS.backendHealth, {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      applicationGatewayName: requireValue("applicationGatewayName", params.applicationGatewayName),
      $expand: params.expand,
    });
  }

  /** Gets the backend health for a given combination of backend pool and http setting. */
  async backendHealthOnDemand(
    params: BackendHealthOnDemandParams
  ): Promise<ApplicationGatewayBackendHealthOnDemand | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.call<ApplicationGatewayBackendHealthOnDemand | undefined>(
      OPERATIONS.backendHealthOnDemand,
      {
        subscriptionId: requireValue("subscriptionId", params.subscriptionId),
        resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
        applicationGatewayName: requireValue("applicationGatewayName", params.applicationGatewayName),
        $expand: params.expand,
      },
      params.body
    );
  }

  /** Starts the specified application gateway. */
  async start(params: ApplicationGatewayScope): Promise<void> {
    await this.call<void>(OPERATIONS.start, {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      applicationGatewayName: requireValue("applicationGatewayName", params.applicationGatewayName),
    });
  }

  /** Stops the specified application gateway in a resource group. */
  async stop(params: ApplicationGatewayScope): Promise<void> {
    await this.call<void>(OPERATIONS.stop, {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      applicationGatewayName: requireValue("applicationGatewayName", params.applicationGatewayName),
    });
  }
}

export function createClient(options: ClientOptions = {}): ApplicationGatewayClient {
  return new ApplicationGatewayClient(options);
}
