/**
 * Zero-dependency TypeScript SDK for the Azure Network Service Endpoint Policy API
 * (`apisguru-apis-azure.com-network-serviceendpointpolicy-2018-10-01-swagger`).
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Key/value tags attached to an Azure resource. */
export interface ResourceTags {
  readonly [key: string]: string;
}

/** Properties of a service endpoint policy definition. */
export interface ServiceEndpointPolicyDefinitionPropertiesFormat {
  readonly description?: string;
  readonly provisioningState?: string;
  readonly service?: string;
  readonly serviceResources?: readonly string[];
}

/** A service endpoint policy definition resource. */
export interface ServiceEndpointPolicyDefinition {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: ServiceEndpointPolicyDefinitionPropertiesFormat;
}

/** A reference to another subresource (for example a subnet). */
export interface SubResource {
  readonly id?: string;
}

/** Properties of a service endpoint policy. */
export interface ServiceEndpointPolicyPropertiesFormat {
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly serviceEndpointPolicyDefinitions?: readonly ServiceEndpointPolicyDefinition[];
  readonly subnets?: readonly SubResource[];
}

/** A service endpoint policy resource. */
export interface ServiceEndpointPolicy {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: ResourceTags;
  readonly etag?: string;
  readonly properties?: ServiceEndpointPolicyPropertiesFormat;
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

/** Tags payload for patch operations. */
export interface TagsObject {
  readonly tags?: ResourceTags;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  readonly baseUrl?: string;
  /** Default Azure subscription id used when a call omits it. */
  readonly subscriptionId?: string;
  /** Azure API version query parameter, defaults to `2018-10-01`. */
  readonly apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  readonly accessToken?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Scope of an operation on a subscription. */
export interface SubscriptionParams {
  readonly subscriptionId?: string;
}

/** Scope of an operation on a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/**
 * Scope of an operation on a single service endpoint policy.
 *
 * `expand` is the `$expand` query parameter accepted by the GET operation.
 */
export interface ServiceEndpointPolicyParams extends ResourceGroupParams {
  readonly serviceEndpointPolicyName: string;
  readonly expand?: string;
}

/** Scope of an operation on a single service endpoint policy definition. */
export interface ServiceEndpointPolicyDefinitionParams extends ServiceEndpointPolicyParams {
  readonly serviceEndpointPolicyDefinitionName: string;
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

interface RequestSpec {
  readonly method: string;
  readonly path: string;
  readonly pathParams: Record<string, string | undefined>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-10-01";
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

function fillPath(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value === "") {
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
 * Typed client for the Azure Network Service Endpoint Policy API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const policies = await client.listServiceEndpointPolicies({});
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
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
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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

  /** `GET .../providers/Microsoft.Network/ServiceEndpointPolicies` — list in a subscription. */
  async listServiceEndpointPolicies(
    params: SubscriptionParams & RequestOptions = {}
  ): Promise<ServiceEndpointPolicyListResult> {
    return this.request<ServiceEndpointPolicyListResult>({
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies",
      pathParams: { subscriptionId: params.subscriptionId },
      signal: params.signal,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../serviceEndpointPolicies` — list in a group. */
  async listServiceEndpointPoliciesByResourceGroup(
    params: ResourceGroupParams & RequestOptions
  ): Promise<ServiceEndpointPolicyListResult> {
    return this.request<ServiceEndpointPolicyListResult>({
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies",
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
      },
      signal: params.signal,
    });
  }

  /** `DELETE` a service endpoint policy. */
  async deleteServiceEndpointPolicy(params: ServiceEndpointPolicyParams & RequestOptions): Promise<void> {
    return this.request<void>({
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      pathParams: this.policyPath(params),
      signal: params.signal,
    });
  }

  /** `GET` a service endpoint policy. */
  async getServiceEndpointPolicy(
    params: ServiceEndpointPolicyParams & RequestOptions
  ): Promise<ServiceEndpointPolicy> {
    return this.request<ServiceEndpointPolicy>({
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      pathParams: this.policyPath(params),
      query: { $expand: params.expand },
      signal: params.signal,
    });
  }

  /** `PATCH` the tags of a service endpoint policy. */
  async updateServiceEndpointPolicy(
    params: ServiceEndpointPolicyParams & RequestOptions,
    body: TagsObject
  ): Promise<ServiceEndpointPolicy> {
    return this.request<ServiceEndpointPolicy>({
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      pathParams: this.policyPath(params),
      body,
      signal: params.signal,
    });
  }

  /** `PUT` (create or replace) a service endpoint policy. */
  async createOrUpdateServiceEndpointPolicy(
    params: ServiceEndpointPolicyParams & RequestOptions,
    body: ServiceEndpointPolicy
  ): Promise<ServiceEndpointPolicy> {
    return this.request<ServiceEndpointPolicy>({
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      pathParams: this.policyPath(params),
      body,
      signal: params.signal,
    });
  }

  /** `GET` the definitions of a service endpoint policy. */
  async listServiceEndpointPolicyDefinitions(
    params: ServiceEndpointPolicyParams & RequestOptions
  ): Promise<ServiceEndpointPolicyDefinitionListResult> {
    return this.request<ServiceEndpointPolicyDefinitionListResult>({
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions",
      pathParams: this.policyPath(params),
      signal: params.signal,
    });
  }

  /** `DELETE` a service endpoint policy definition. */
  async deleteServiceEndpointPolicyDefinition(
    params: ServiceEndpointPolicyDefinitionParams & RequestOptions
  ): Promise<void> {
    return this.request<void>({
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      pathParams: this.definitionPath(params),
      signal: params.signal,
    });
  }

  /** `GET` a service endpoint policy definition. */
  async getServiceEndpointPolicyDefinition(
    params: ServiceEndpointPolicyDefinitionParams & RequestOptions
  ): Promise<ServiceEndpointPolicyDefinition> {
    return this.request<ServiceEndpointPolicyDefinition>({
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      pathParams: this.definitionPath(params),
      signal: params.signal,
    });
  }

  /** `PUT` (create or replace) a service endpoint policy definition. */
  async createOrUpdateServiceEndpointPolicyDefinition(
    params: ServiceEndpointPolicyDefinitionParams & RequestOptions,
    body: ServiceEndpointPolicyDefinition
  ): Promise<ServiceEndpointPolicyDefinition> {
    return this.request<ServiceEndpointPolicyDefinition>({
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      pathParams: this.definitionPath(params),
      body,
      signal: params.signal,
    });
  }

  private policyPath(params: ServiceEndpointPolicyParams): Record<string, string | undefined> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceEndpointPolicyName: params.serviceEndpointPolicyName,
    };
  }

  private definitionPath(
    params: ServiceEndpointPolicyDefinitionParams
  ): Record<string, string | undefined> {
    return {
      ...this.policyPath(params),
      serviceEndpointPolicyDefinitionName: params.serviceEndpointPolicyDefinitionName,
    };
  }

  private async request<T>(spec: RequestSpec): Promise<T> {
    const subscriptionId = spec.pathParams.subscriptionId ?? this.subscriptionId;
    const path = fillPath(spec.path, { ...spec.pathParams, subscriptionId });
    const url = this.buildUrl(path, spec.query);
    const hasBody = spec.body !== undefined;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method: spec.method, headers, signal: controller.signal };
        if (hasBody) {
          init.body = JSON.stringify(spec.body);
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
        throw new ApiError(
          `HTTP ${response.status} for ${spec.method} ${spec.path}`,
          response.status,
          parsed
        );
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
        spec.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${spec.method} ${spec.path}`);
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
