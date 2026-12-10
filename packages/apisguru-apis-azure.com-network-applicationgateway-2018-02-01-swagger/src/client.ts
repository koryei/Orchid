/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (ApplicationGateway, 2018-02-01).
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

/** A decoded JSON object payload. */
export type JsonRecord = Record<string, unknown>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  apiVersion?: string;
}

/** Parameters shared by every subscription-scoped operation. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Parameters for resource-group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters for application gateway scoped operations. */
export interface GatewayParams extends ResourceGroupParams {
  applicationGatewayName: string;
}

/** Parameters for the SSL predefined policy lookup. */
export interface PredefinedPolicyParams extends SubscriptionParams {
  predefinedPolicyName: string;
}

/** Parameters for the backend health probe. */
export interface BackendHealthParams extends GatewayParams {
  /** Expands BackendAddressPool and BackendHttpSettings referenced in backend health. */
  expand?: string;
}

/** Parameters for the tags update operation. */
export interface UpdateTagsParams extends GatewayParams {
  tags: Record<string, string>;
}

/** Parameters for the create-or-update operation. */
export interface CreateOrUpdateParams extends GatewayParams {
  body: JsonRecord;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version sent as `api-version` (default `2018-02-01`). */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2018-02-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Reject CRLF sequences so headers cannot be injected. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode a path segment, rejecting traversal attempts. */
function sanitizePathParam(value: string): string {
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Network Management API (ApplicationGateway).
 *
 * @example
 * const client = new OrchidClient({ fetch });
 * const gateways = await client.list({ subscriptionId: "sub", resourceGroupName: "rg1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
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
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` available SSL options for configuring SSL policy. */
  async listAvailableSslOptions(params: SubscriptionParams, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "GET",
      SDK_ENDPOINTS[0]?.path ?? "",
      { subscriptionId: params.subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `GET` all SSL predefined policies. */
  async listAvailableSslPredefinedPolicies(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "GET",
      SDK_ENDPOINTS[1]?.path ?? "",
      { subscriptionId: params.subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `GET` the SSL predefined policy with the given name. */
  async getSslPredefinedPolicy(params: PredefinedPolicyParams, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "GET",
      SDK_ENDPOINTS[2]?.path ?? "",
      { subscriptionId: params.subscriptionId, predefinedPolicyName: params.predefinedPolicyName },
      {},
      undefined,
      options
    );
  }

  /** `GET` all available web application firewall rule sets. */
  async listAvailableWafRuleSets(params: SubscriptionParams, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "GET",
      SDK_ENDPOINTS[3]?.path ?? "",
      { subscriptionId: params.subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `GET` all application gateways in a subscription. */
  async listAll(params: SubscriptionParams, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "GET",
      SDK_ENDPOINTS[4]?.path ?? "",
      { subscriptionId: params.subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `GET` all application gateways in a resource group. */
  async list(params: ResourceGroupParams, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "GET",
      SDK_ENDPOINTS[5]?.path ?? "",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      {},
      undefined,
      options
    );
  }

  /** `DELETE` the specified application gateway. */
  async delete(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      SDK_ENDPOINTS[6]?.path ?? "",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        applicationGatewayName: params.applicationGatewayName,
      },
      {},
      undefined,
      options
    );
  }

  /** `GET` the specified application gateway. */
  async get(params: GatewayParams, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "GET",
      SDK_ENDPOINTS[7]?.path ?? "",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        applicationGatewayName: params.applicationGatewayName,
      },
      {},
      undefined,
      options
    );
  }

  /** `PATCH` the tags of the specified application gateway. */
  async updateTags(params: UpdateTagsParams, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "PATCH",
      SDK_ENDPOINTS[8]?.path ?? "",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        applicationGatewayName: params.applicationGatewayName,
      },
      {},
      { tags: params.tags },
      options
    );
  }

  /** `PUT` create or update the specified application gateway. */
  async createOrUpdate(params: CreateOrUpdateParams, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "PUT",
      SDK_ENDPOINTS[9]?.path ?? "",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        applicationGatewayName: params.applicationGatewayName,
      },
      {},
      params.body,
      options
    );
  }

  /** `POST` get the backend health of the specified application gateway. */
  async backendHealth(params: BackendHealthParams, options: RequestOptions = {}): Promise<JsonRecord> {
    return this.request<JsonRecord>(
      "POST",
      SDK_ENDPOINTS[10]?.path ?? "",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        applicationGatewayName: params.applicationGatewayName,
      },
      { "$expand": params.expand },
      undefined,
      options
    );
  }

  /** `POST` start the specified application gateway. */
  async start(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      SDK_ENDPOINTS[11]?.path ?? "",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        applicationGatewayName: params.applicationGatewayName,
      },
      {},
      undefined,
      options
    );
  }

  /** `POST` stop the specified application gateway. */
  async stop(params: GatewayParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      SDK_ENDPOINTS[12]?.path ?? "",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        applicationGatewayName: params.applicationGatewayName,
      },
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    if (!pathTemplate) {
      throw new Error(`Unknown endpoint for ${method}`);
    }
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.status);

        if (response.ok) {
          return parsed as T;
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
