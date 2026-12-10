/**
 * Zero-dependency TypeScript SDK for the Azure Network LoadBalancer API
 * (`apisguru-apis-azure.com-network-loadbalancer-2018-02-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers",
    operationId: "LoadBalancers_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers",
    operationId: "LoadBalancers_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
    operationId: "LoadBalancers_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
    operationId: "LoadBalancers_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
    operationId: "LoadBalancers_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}",
    operationId: "LoadBalancers_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools",
    operationId: "LoadBalancerBackendAddressPools_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}",
    operationId: "LoadBalancerBackendAddressPools_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations",
    operationId: "LoadBalancerFrontendIPConfigurations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}",
    operationId: "LoadBalancerFrontendIPConfigurations_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules",
    operationId: "InboundNatRules_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
    operationId: "InboundNatRules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
    operationId: "InboundNatRules_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}",
    operationId: "InboundNatRules_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules",
    operationId: "LoadBalancerLoadBalancingRules_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}",
    operationId: "LoadBalancerLoadBalancingRules_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/networkInterfaces",
    operationId: "LoadBalancerNetworkInterfaces_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes",
    operationId: "LoadBalancerProbes_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers/{loadBalancerName}/probes/{probeName}",
    operationId: "LoadBalancerProbes_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A path parameter substituted into an OpenAPI path template. */
export type PathValue = string | number | boolean;

/** Tags object used by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Any JSON-ish resource payload returned by the API. */
export type ResourcePayload = Record<string, unknown>;

/** Paged list envelope returned by the list operations. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API version query parameter (default `2018-02-01`). */
  apiVersion?: string;
  /** Static bearer token sent as `Authorization: Bearer <token>`. */
  authToken?: string;
  /** Async bearer token provider (resolved on every request). */
  getAuthToken?: () => Promise<string | undefined> | string | undefined;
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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure Network LoadBalancer API.
 *
 * @example
 * const client = new OrchidClient({ authToken: process.env.AZURE_TOKEN });
 * const lbs = await client.loadBalancersListAll("subid");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly authToken: string | undefined;
  private readonly getAuthToken: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.authToken = options.authToken;
    this.getAuthToken = options.getAuthToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const baseRaw = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const base = new URL(baseRaw);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.origin !== base.origin) {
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

  /**
   * Execute any operation of the API by its OpenAPI path template.
   *
   * This is the generic entry point used by the MCP tool handlers; every
   * `(method, path)` pair of the OpenAPI document is reachable through it.
   */
  callOperation<T = unknown>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(method, pathTemplate, pathParams, query, body, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/loadBalancers`. */
  loadBalancersListAll<T = ListResult<ResourcePayload>>(
    subscriptionId: PathValue,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("GET", endpointPath(0), { subscriptionId }, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/loadBalancers`. */
  loadBalancersList<T = ListResult<ResourcePayload>>(
    subscriptionId: PathValue,
    resourceGroupName: PathValue,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      endpointPath(1),
      { subscriptionId, resourceGroupName },
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}`. */
  loadBalancersDelete(
    subscriptionId: PathValue,
    resourceGroupName: PathValue,
    loadBalancerName: PathValue,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      endpointPath(2),
      { subscriptionId, resourceGroupName, loadBalancerName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}`. */
  loadBalancersGet<T = ResourcePayload>(
    subscriptionId: PathValue,
    resourceGroupName: PathValue,
    loadBalancerName: PathValue,
    params: { expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      endpointPath(3),
      { subscriptionId, resourceGroupName, loadBalancerName },
      { $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PATCH .../loadBalancers/{loadBalancerName}`. */
  loadBalancersUpdateTags<T = ResourcePayload>(
    subscriptionId: PathValue,
    resourceGroupName: PathValue,
    loadBalancerName: PathValue,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "PATCH",
      endpointPath(4),
      { subscriptionId, resourceGroupName, loadBalancerName },
      {},
      body,
      options
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}`. */
  loadBalancersCreateOrUpdate<T = ResourcePayload>(
    subscriptionId: PathValue,
    resourceGroupName: PathValue,
    loadBalancerName: PathValue,
    body: ResourcePayload,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "PUT",
      endpointPath(5),
      { subscriptionId, resourceGroupName, loadBalancerName },
      {},
      body,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools`. */
  loadBalancerBackendAddressPoolsList<T = ListResult<ResourcePayload>>(
    subscriptionId: PathValue,
    resourceGroupName: PathValue,
    loadBalancerName: PathValue,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      endpointPath(6),
      { subscriptionId, resourceGroupName, loadBalancerName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/backendAddressPools/{backendAddressPoolName}`. */
  loadBalancerBackendAddressPoolsGet<T = ResourcePayload>(
    subscriptionId: PathValue,
    resourceGroupName: PathValue,
    loadBalancerName: PathValue,
    backendAddressPoolName: PathValue,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      endpointPath(7),
      { subscriptionId, resourceGroupName, loadBalancerName, backendAddressPoolName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations`. */
  loadBalancerFrontendIPConfigurationsList<T = ListResult<ResourcePayload>>(
    subscriptionId: PathValue,
    resourceGroupName: PathValue,
    loadBalancerName: PathValue,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      endpointPath(8),
      { subscriptionId, resourceGroupName, loadBalancerName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/frontendIPConfigurations/{frontendIPConfigurationName}`. */
  loadBalancerFrontendIPConfigurationsGet<T = ResourcePayload>(
    subscriptionId: PathValue,
    resourceGroupName: PathValue,
    loadBalancerName: PathValue,
    frontendIPConfigurationName: PathValue,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      endpointPath(9),
      { subscriptionId, resourceGroupName, loadBalancerName, frontendIPConfigurationName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules`. */
  inboundNatRulesList<T = ListResult<ResourcePayload>>(
    subscriptionId: PathValue,
    resourceGroupName: PathValue,
    loadBalancerName: PathValue,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      endpointPath(10),
      { subscriptionId, resourceGroupName, loadBalancerName },
      {},
      undefined,
      options
    );
  }

  /** `DELETE .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`. */
  inboundNatRulesDelete(
    subscriptionId: PathValue,
    resourceGroupName: PathValue,
    loadBalancerName: PathValue,
    inboundNatRuleName: PathValue,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      endpointPath(11),
      { subscriptionId, resourceGroupName, loadBalancerName, inboundNatRuleName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`. */
  inboundNatRulesGet<T = ResourcePayload>(
    subscriptionId: PathValue,
    resourceGroupName: PathValue,
    loadBalancerName: PathValue,
    inboundNatRuleName: PathValue,
    params: { expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      endpointPath(12),
      { subscriptionId, resourceGroupName, loadBalancerName, inboundNatRuleName },
      { $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../loadBalancers/{loadBalancerName}/inboundNatRules/{inboundNatRuleName}`. */
  inboundNatRulesCreateOrUpdate<T = ResourcePayload>(
    subscriptionId: PathValue,
    resourceGroupName: PathValue,
    loadBalancerName: PathValue,
    inboundNatRuleName: PathValue,
    body: ResourcePayload,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "PUT",
      endpointPath(13),
      { subscriptionId, resourceGroupName, loadBalancerName, inboundNatRuleName },
      {},
      body,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules`. */
  loadBalancerLoadBalancingRulesList<T = ListResult<ResourcePayload>>(
    subscriptionId: PathValue,
    resourceGroupName: PathValue,
    loadBalancerName: PathValue,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      endpointPath(14),
      { subscriptionId, resourceGroupName, loadBalancerName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/loadBalancingRules/{loadBalancingRuleName}`. */
  loadBalancerLoadBalancingRulesGet<T = ResourcePayload>(
    subscriptionId: PathValue,
    resourceGroupName: PathValue,
    loadBalancerName: PathValue,
    loadBalancingRuleName: PathValue,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      endpointPath(15),
      { subscriptionId, resourceGroupName, loadBalancerName, loadBalancingRuleName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/networkInterfaces`. */
  loadBalancerNetworkInterfacesList<T = ListResult<ResourcePayload>>(
    subscriptionId: PathValue,
    resourceGroupName: PathValue,
    loadBalancerName: PathValue,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      endpointPath(16),
      { subscriptionId, resourceGroupName, loadBalancerName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes`. */
  loadBalancerProbesList<T = ListResult<ResourcePayload>>(
    subscriptionId: PathValue,
    resourceGroupName: PathValue,
    loadBalancerName: PathValue,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      endpointPath(17),
      { subscriptionId, resourceGroupName, loadBalancerName },
      {},
      undefined,
      options
    );
  }

  /** `GET .../loadBalancers/{loadBalancerName}/probes/{probeName}`. */
  loadBalancerProbesGet<T = ResourcePayload>(
    subscriptionId: PathValue,
    resourceGroupName: PathValue,
    loadBalancerName: PathValue,
    probeName: PathValue,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(
      "GET",
      endpointPath(18),
      { subscriptionId, resourceGroupName, loadBalancerName, probeName },
      {},
      undefined,
      options
    );
  }

  private async authHeader(): Promise<string | undefined> {
    if (this.getAuthToken) {
      const token = await this.getAuthToken();
      if (token) {
        return `Bearer ${token}`;
      }
    }
    return this.authToken ? `Bearer ${this.authToken}` : undefined;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    const authorization = await this.authHeader();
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
        if (authorization) {
          headers.set("Authorization", sanitizeHeaderValue(authorization));
        }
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

        if (response.ok) {
          return parseBody(text, true) as T;
        }
        const parsed = parseBody(text, false);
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

function endpointPath(index: number): string {
  const spec = SDK_ENDPOINTS[index];
  if (!spec) {
    throw new Error(`Missing SDK endpoint at index ${index}`);
  }
  return spec.path;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
