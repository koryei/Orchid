/**
 * Zero-dependency TypeScript SDK for the Azure Network ServiceEndpointPolicy API
 * (`apisguru-apis-azure.com-network-serviceendpointpolicy-2018-08-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies",
    operationId: "ServiceEndpointPolicies_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies",
    operationId: "serviceEndpointPolicies_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
    operationId: "ServiceEndpointPolicies_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
    operationId: "ServiceEndpointPolicies_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
    operationId: "ServiceEndpointPolicies_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
    operationId: "ServiceEndpointPolicies_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions",
    operationId: "ServiceEndpointPolicyDefinitions_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
    operationId: "ServiceEndpointPolicyDefinitions_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
    operationId: "ServiceEndpointPolicyDefinitions_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
    operationId: "ServiceEndpointPolicyDefinitions_CreateOrUpdate",
  },
];

/** Default API version sent as the required `api-version` query parameter. */
export const API_VERSION = "2018-08-01";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Service Endpoint policy definition resource. */
export interface ServiceEndpointPolicyDefinitionPropertiesFormat {
  description?: string;
  provisioningState?: string;
  service?: string;
  serviceResources?: string[];
}

/** Service Endpoint policy definitions. */
export interface ServiceEndpointPolicyDefinition {
  id?: string;
  etag?: string;
  name?: string;
  properties?: ServiceEndpointPolicyDefinitionPropertiesFormat;
}

/** Service Endpoint Policy resource. */
export interface ServiceEndpointPolicyPropertiesFormat {
  provisioningState?: string;
  resourceGuid?: string;
  serviceEndpointPolicyDefinitions?: ServiceEndpointPolicyDefinition[];
  subnets?: SubnetReference[];
}

/** A read-only reference to a subnet attached to a service endpoint policy. */
export interface SubnetReference {
  id?: string;
}

/** Service End point policy resource. */
export interface ServiceEndpointPolicy {
  id?: string;
  location?: string;
  name?: string;
  type?: string;
  etag?: string;
  tags?: Record<string, string>;
  properties?: ServiceEndpointPolicyPropertiesFormat;
}

/** Response for ListServiceEndpointPolicies API service call. */
export interface ServiceEndpointPolicyListResult {
  nextLink?: string;
  value?: ServiceEndpointPolicy[];
}

/** Response for ListServiceEndpointPolicyDefinition API service call. */
export interface ServiceEndpointPolicyDefinitionListResult {
  nextLink?: string;
  value?: ServiceEndpointPolicyDefinition[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version`, defaults to {@link API_VERSION}. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** Overrides the client `api-version` for this call. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.getServiceEndpointPolicy}. */
export interface GetServiceEndpointPolicyParams extends RequestOptions {
  /** Expands referenced resources. */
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

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network ServiceEndpointPolicy API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const policies = await client.listServiceEndpointPolicies("subid");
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
    this.apiVersion = options.apiVersion ?? API_VERSION;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` all service endpoint policies in a subscription. */
  async listServiceEndpointPolicies(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies",
      { subscriptionId }
    );
    return this.request<ServiceEndpointPolicyListResult>("GET", path, this.versionQuery(options), undefined, options);
  }

  /** `GET` all service endpoint policies in a resource group. */
  async listServiceEndpointPoliciesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies",
      { subscriptionId, resourceGroupName }
    );
    return this.request<ServiceEndpointPolicyListResult>("GET", path, this.versionQuery(options), undefined, options);
  }

  /** `GET` one service endpoint policy. */
  async getServiceEndpointPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    params: GetServiceEndpointPolicyParams = {}
  ): Promise<ServiceEndpointPolicy> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName }
    );
    return this.request<ServiceEndpointPolicy>(
      "GET",
      path,
      { ...this.versionQuery(params), "$expand": params.expand },
      undefined,
      params
    );
  }

  /** `PUT` create or update a service endpoint policy. */
  async createOrUpdateServiceEndpointPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    body: ServiceEndpointPolicy,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName }
    );
    return this.request<ServiceEndpointPolicy>("PUT", path, this.versionQuery(options), body, options);
  }

  /** `PATCH` update service endpoint policy tags. */
  async updateServiceEndpointPolicyTags(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName }
    );
    return this.request<ServiceEndpointPolicy>("PATCH", path, this.versionQuery(options), body, options);
  }

  /** `DELETE` a service endpoint policy. */
  async deleteServiceEndpointPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName }
    );
    await this.request<unknown>("DELETE", path, this.versionQuery(options), undefined, options);
  }

  /** `GET` all service endpoint policy definitions of a policy. */
  async listServiceEndpointPolicyDefinitions(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinitionListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions",
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName }
    );
    return this.request<ServiceEndpointPolicyDefinitionListResult>(
      "GET",
      path,
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `GET` one service endpoint policy definition. */
  async getServiceEndpointPolicyDefinition(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    serviceEndpointPolicyDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName, serviceEndpointPolicyDefinitionName }
    );
    return this.request<ServiceEndpointPolicyDefinition>(
      "GET",
      path,
      this.versionQuery(options),
      undefined,
      options
    );
  }

  /** `PUT` create or update a service endpoint policy definition. */
  async createOrUpdateServiceEndpointPolicyDefinition(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    serviceEndpointPolicyDefinitionName: string,
    body: ServiceEndpointPolicyDefinition,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName, serviceEndpointPolicyDefinitionName }
    );
    return this.request<ServiceEndpointPolicyDefinition>(
      "PUT",
      path,
      this.versionQuery(options),
      body,
      options
    );
  }

  /** `DELETE` a service endpoint policy definition. */
  async deleteServiceEndpointPolicyDefinition(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    serviceEndpointPolicyDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName, serviceEndpointPolicyDefinitionName }
    );
    await this.request<unknown>("DELETE", path, this.versionQuery(options), undefined, options);
  }

  private versionQuery(options: RequestOptions): Record<string, QueryValue> {
    return { "api-version": options.apiVersion ?? this.apiVersion };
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
        const parsed = parseBody(text, response.ok, response.status);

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
