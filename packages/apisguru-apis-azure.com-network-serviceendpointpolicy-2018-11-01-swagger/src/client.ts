/**
 * Zero-dependency TypeScript SDK for the Azure Network Service Endpoint Policy API
 * (`apisguru-apis-azure.com-network-serviceendpointpolicy-2018-11-01-swagger`).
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Common Azure resource envelope. */
export interface ResourceBase {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Service endpoint policy definition resource properties. */
export interface ServiceEndpointPolicyDefinitionPropertiesFormat {
  readonly description?: string;
  readonly provisioningState?: string;
  readonly service?: string;
  readonly serviceResources?: readonly string[];
}

/** A service endpoint policy definition. */
export interface ServiceEndpointPolicyDefinition {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ServiceEndpointPolicyDefinitionPropertiesFormat;
}

/** Service endpoint policy resource properties. */
export interface ServiceEndpointPolicyPropertiesFormat {
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly serviceEndpointPolicyDefinitions?: readonly ServiceEndpointPolicyDefinition[];
  readonly subnets?: readonly { readonly id?: string; readonly name?: string }[];
}

/** A service endpoint policy resource. */
export interface ServiceEndpointPolicy extends ResourceBase {
  readonly etag?: string;
  readonly properties?: ServiceEndpointPolicyPropertiesFormat;
}

/** Paged list of service endpoint policies. */
export interface ServiceEndpointPolicyListResult {
  readonly nextLink?: string;
  readonly value?: readonly ServiceEndpointPolicy[];
}

/** Paged list of service endpoint policy definitions. */
export interface ServiceEndpointPolicyDefinitionListResult {
  readonly nextLink?: string;
  readonly value?: readonly ServiceEndpointPolicyDefinition[];
}

/** Body accepted by the PATCH update operation. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query parameter value (default `2018-11-01`). */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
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

/** Options for the `$expand` query parameter of the GET operation. */
export interface GetServiceEndpointPolicyParams {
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
const DEFAULT_API_VERSION = "2018-11-01";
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
 * const client = new OrchidClient({ accessToken });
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
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand a path template such as `/subscriptions/{subscriptionId}` with URI-encoded values. */
  buildPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (match: string, name: string): string => {
      const value = params[name];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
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

  /** `GET` service endpoint policies of a subscription. */
  async listServiceEndpointPolicies(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyListResult> {
    return this.request<ServiceEndpointPolicyListResult>(
      "GET",
      SDK_ENDPOINTS[0]?.path ?? "",
      { subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `GET` service endpoint policies of a resource group. */
  async listServiceEndpointPoliciesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyListResult> {
    return this.request<ServiceEndpointPolicyListResult>(
      "GET",
      SDK_ENDPOINTS[1]?.path ?? "",
      { subscriptionId, resourceGroupName },
      {},
      undefined,
      options
    );
  }

  /** `DELETE` a service endpoint policy. */
  async deleteServiceEndpointPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      SDK_ENDPOINTS[2]?.path ?? "",
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName },
      {},
      undefined,
      options
    );
  }

  /** `GET` a service endpoint policy, optionally expanding referenced resources. */
  async getServiceEndpointPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    params: GetServiceEndpointPolicyParams = {},
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    return this.request<ServiceEndpointPolicy>(
      "GET",
      SDK_ENDPOINTS[3]?.path ?? "",
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName },
      { $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PATCH` the tags of a service endpoint policy. */
  async updateServiceEndpointPolicyTags(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    return this.request<ServiceEndpointPolicy>(
      "PATCH",
      SDK_ENDPOINTS[4]?.path ?? "",
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName },
      {},
      body,
      options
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
    return this.request<ServiceEndpointPolicy>(
      "PUT",
      SDK_ENDPOINTS[5]?.path ?? "",
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName },
      {},
      body,
      options
    );
  }

  /** `GET` the definitions of a service endpoint policy. */
  async listServiceEndpointPolicyDefinitions(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinitionListResult> {
    return this.request<ServiceEndpointPolicyDefinitionListResult>(
      "GET",
      SDK_ENDPOINTS[6]?.path ?? "",
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName },
      {},
      undefined,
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
    await this.request<undefined>(
      "DELETE",
      SDK_ENDPOINTS[7]?.path ?? "",
      {
        subscriptionId,
        resourceGroupName,
        serviceEndpointPolicyName,
        serviceEndpointPolicyDefinitionName,
      },
      {},
      undefined,
      options
    );
  }

  /** `GET` a service endpoint policy definition. */
  async getServiceEndpointPolicyDefinition(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    serviceEndpointPolicyDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinition> {
    return this.request<ServiceEndpointPolicyDefinition>(
      "GET",
      SDK_ENDPOINTS[8]?.path ?? "",
      {
        subscriptionId,
        resourceGroupName,
        serviceEndpointPolicyName,
        serviceEndpointPolicyDefinitionName,
      },
      {},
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
    return this.request<ServiceEndpointPolicyDefinition>(
      "PUT",
      SDK_ENDPOINTS[9]?.path ?? "",
      {
        subscriptionId,
        resourceGroupName,
        serviceEndpointPolicyName,
        serviceEndpointPolicyDefinitionName,
      },
      {},
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = this.buildPath(template, pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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
