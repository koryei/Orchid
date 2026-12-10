/**
 * Zero-dependency TypeScript SDK for the Azure Network Service Endpoint
 * Policy API (`apisguru-apis-azure.com-network-serviceendpointpolicy-2019-02-01-swagger`).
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
    operationId: "ServiceEndpointPolicies_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
    operationId: "ServiceEndpointPolicies_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
    operationId: "ServiceEndpointPolicies_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
    operationId: "ServiceEndpointPolicies_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
    operationId: "ServiceEndpointPolicies_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions",
    operationId: "ServiceEndpointPolicyDefinitions_ListByResourceGroup",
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
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
    operationId: "ServiceEndpointPolicyDefinitions_Delete",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Service endpoint policy definition properties. */
export interface ServiceEndpointPolicyDefinitionProperties {
  readonly description?: string;
  readonly provisioningState?: string;
  readonly service?: string;
  readonly serviceResources?: readonly string[];
}

/** A single service endpoint policy definition. */
export interface ServiceEndpointPolicyDefinition {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: ServiceEndpointPolicyDefinitionProperties;
}

/** Service endpoint policy properties. */
export interface ServiceEndpointPolicyProperties {
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly serviceEndpointPolicyDefinitions?: readonly ServiceEndpointPolicyDefinition[];
  readonly subnets?: readonly { readonly id?: string }[];
}

/** A service endpoint policy resource. */
export interface ServiceEndpointPolicy {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: ServiceEndpointPolicyProperties;
}

/** Paged list of service endpoint policies. */
export interface ServiceEndpointPolicyListResult {
  readonly value?: readonly ServiceEndpointPolicy[];
  readonly nextLink?: string;
}

/** Paged list of service endpoint policy definitions. */
export interface ServiceEndpointPolicyDefinitionListResult {
  readonly value?: readonly ServiceEndpointPolicyDefinition[];
  readonly nextLink?: string;
}

/** Tags payload accepted by the PATCH update operation. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Identifies a service endpoint policy within a subscription/resource group. */
export interface PolicyParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceEndpointPolicyName: string;
  /** Client API version, defaults to `2019-02-01`. */
  apiVersion?: string;
}

/** Identifies a service endpoint policy definition. */
export interface PolicyDefinitionParams extends PolicyParams {
  serviceEndpointPolicyDefinitionName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth2 bearer token sent as `Authorization`. */
  token?: string;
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
const DEFAULT_API_VERSION = "2019-02-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const POLICY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}";
const DEFINITIONS_PATH = `${POLICY_PATH}/serviceEndpointPolicyDefinitions`;
const DEFINITION_PATH = `${DEFINITIONS_PATH}/{serviceEndpointPolicyDefinitionName}`;

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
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
 * Typed client for the Azure Network Service Endpoint Policy API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const policies = await client.listServiceEndpointPolicies("subid");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies` */
  async listServiceEndpointPolicies(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies",
      { subscriptionId }
    );
    return this.request<ServiceEndpointPolicyListResult>(
      "GET",
      path,
      { "api-version": DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies` */
  async listServiceEndpointPoliciesByResourceGroup(
    params: { subscriptionId: string; resourceGroupName: string; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName }
    );
    return this.request<ServiceEndpointPolicyListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `GET .../serviceEndpointPolicies/{serviceEndpointPolicyName}` */
  async getServiceEndpointPolicy(
    params: PolicyParams & { expand?: string },
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    const path = fillPath(POLICY_PATH, this.policyValues(params));
    return this.request<ServiceEndpointPolicy>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../serviceEndpointPolicies/{serviceEndpointPolicyName}` */
  async createOrUpdateServiceEndpointPolicy(
    params: PolicyParams,
    body: ServiceEndpointPolicy,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    const path = fillPath(POLICY_PATH, this.policyValues(params));
    return this.request<ServiceEndpointPolicy>(
      "PUT",
      path,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      body,
      options
    );
  }

  /** `PATCH .../serviceEndpointPolicies/{serviceEndpointPolicyName}` */
  async updateServiceEndpointPolicyTags(
    params: PolicyParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    const path = fillPath(POLICY_PATH, this.policyValues(params));
    return this.request<ServiceEndpointPolicy>(
      "PATCH",
      path,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      body,
      options
    );
  }

  /** `DELETE .../serviceEndpointPolicies/{serviceEndpointPolicyName}` */
  async deleteServiceEndpointPolicy(params: PolicyParams, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(POLICY_PATH, this.policyValues(params));
    await this.request<undefined>(
      "DELETE",
      path,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `GET .../serviceEndpointPolicies/{name}/serviceEndpointPolicyDefinitions` */
  async listServiceEndpointPolicyDefinitions(
    params: PolicyParams,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinitionListResult> {
    const path = fillPath(DEFINITIONS_PATH, this.policyValues(params));
    return this.request<ServiceEndpointPolicyDefinitionListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `GET .../serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}` */
  async getServiceEndpointPolicyDefinition(
    params: PolicyDefinitionParams,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinition> {
    const path = fillPath(DEFINITION_PATH, this.definitionValues(params));
    return this.request<ServiceEndpointPolicyDefinition>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `PUT .../serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}` */
  async createOrUpdateServiceEndpointPolicyDefinition(
    params: PolicyDefinitionParams,
    body: ServiceEndpointPolicyDefinition,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinition> {
    const path = fillPath(DEFINITION_PATH, this.definitionValues(params));
    return this.request<ServiceEndpointPolicyDefinition>(
      "PUT",
      path,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      body,
      options
    );
  }

  /** `DELETE .../serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}` */
  async deleteServiceEndpointPolicyDefinition(
    params: PolicyDefinitionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(DEFINITION_PATH, this.definitionValues(params));
    await this.request<undefined>(
      "DELETE",
      path,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** Follow an `x-ms-pageable` `nextLink` returned by a list operation. */
  async nextPage<T>(nextLink: string, options: RequestOptions = {}): Promise<T> {
    const url = new URL(nextLink);
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const query: Record<string, QueryValue> = {};
    url.searchParams.forEach((value, key) => {
      query[key] = value;
    });
    return this.request<T>("GET", url.pathname, query, undefined, options);
  }

  private policyValues(params: PolicyParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceEndpointPolicyName: params.serviceEndpointPolicyName,
    };
  }

  private definitionValues(params: PolicyDefinitionParams): Record<string, string> {
    return {
      ...this.policyValues(params),
      serviceEndpointPolicyDefinitionName: params.serviceEndpointPolicyDefinitionName,
    };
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
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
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
