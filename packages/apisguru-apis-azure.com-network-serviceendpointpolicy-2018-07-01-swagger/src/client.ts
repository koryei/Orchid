/**
 * Zero-dependency TypeScript SDK for the Azure Network Service Endpoint Policies
 * API (`apisguru-apis-azure.com-network-serviceendpointpolicy-2018-07-01-swagger`).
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

/** Tags object used by PATCH operations. */
export interface TagsObject {
  tags?: Record<string, string>;
}

/** Service endpoint policy definition resource. */
export interface ServiceEndpointPolicyDefinition {
  id?: string;
  name?: string;
  etag?: string;
  properties?: {
    description?: string;
    provisioningState?: string;
    service?: string;
    serviceResources?: string[];
  };
}

/** Service endpoint policy resource. */
export interface ServiceEndpointPolicy {
  id?: string;
  location?: string;
  name?: string;
  type?: string;
  tags?: Record<string, string>;
  etag?: string;
  properties?: {
    provisioningState?: string;
    resourceGuid?: string;
    serviceEndpointPolicyDefinitions?: ServiceEndpointPolicyDefinition[];
  };
}

/** Paged list of service endpoint policies. */
export interface ServiceEndpointPolicyListResult {
  value?: ServiceEndpointPolicy[];
  nextLink?: string;
}

/** Paged list of service endpoint policy definitions. */
export interface ServiceEndpointPolicyDefinitionListResult {
  value?: ServiceEndpointPolicyDefinition[];
  nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used when a call does not supply one. */
  subscriptionId?: string;
  /** API version, defaults to `2018-07-01`. */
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

/** Path parameters identifying a resource group. */
export interface ResourceGroupParams {
  subscriptionId?: string;
  resourceGroupName: string;
}

/** Path parameters identifying a service endpoint policy. */
export interface PolicyPathParams extends ResourceGroupParams {
  serviceEndpointPolicyName: string;
}

/** Path parameters identifying a service endpoint policy definition. */
export interface DefinitionPathParams extends PolicyPathParams {
  serviceEndpointPolicyDefinitionName: string;
}

/** Parameters for `ServiceEndpointPolicies_Get`. */
export interface GetPolicyParams extends PolicyPathParams {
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
const DEFAULT_API_VERSION = "2018-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const POLICY_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}";
const DEFINITION_BASE = `${POLICY_BASE}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}`;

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

function fill(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Network service endpoint policies API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const policies = await client.listServiceEndpointPolicies();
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
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== origin.origin) {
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
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyListResult> {
    const sub = this.requireSubscription(subscriptionId);
    return this.request<ServiceEndpointPolicyListResult>(
      "GET",
      fill("/subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies", {
        subscriptionId: sub,
      }),
      {},
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies` */
  async listByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyListResult> {
    return this.request<ServiceEndpointPolicyListResult>(
      "GET",
      fill(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies",
        {
          subscriptionId: this.requireSubscription(params.subscriptionId),
          resourceGroupName: params.resourceGroupName,
        }
      ),
      {},
      options
    );
  }

  /** `GET .../serviceEndpointPolicies/{serviceEndpointPolicyName}` */
  async get(params: GetPolicyParams, options: RequestOptions = {}): Promise<ServiceEndpointPolicy> {
    return this.request<ServiceEndpointPolicy>(
      "GET",
      fill(POLICY_BASE, this.policyValues(params)),
      { "$expand": params.expand },
      options
    );
  }

  /** `PUT .../serviceEndpointPolicies/{serviceEndpointPolicyName}` */
  async createOrUpdate(
    params: PolicyPathParams,
    body: ServiceEndpointPolicy,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    return this.request<ServiceEndpointPolicy>(
      "PUT",
      fill(POLICY_BASE, this.policyValues(params)),
      {},
      options,
      body
    );
  }

  /** `PATCH .../serviceEndpointPolicies/{serviceEndpointPolicyName}` */
  async update(
    params: PolicyPathParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    return this.request<ServiceEndpointPolicy>(
      "PATCH",
      fill(POLICY_BASE, this.policyValues(params)),
      {},
      options,
      body
    );
  }

  /** `DELETE .../serviceEndpointPolicies/{serviceEndpointPolicyName}` */
  async delete(params: PolicyPathParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", fill(POLICY_BASE, this.policyValues(params)), {}, options);
  }

  /** `GET .../serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions` */
  async listDefinitions(
    params: PolicyPathParams,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinitionListResult> {
    return this.request<ServiceEndpointPolicyDefinitionListResult>(
      "GET",
      fill(`${POLICY_BASE}/serviceEndpointPolicyDefinitions`, this.policyValues(params)),
      {},
      options
    );
  }

  /** `GET .../serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}` */
  async getDefinition(
    params: DefinitionPathParams,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinition> {
    return this.request<ServiceEndpointPolicyDefinition>(
      "GET",
      fill(DEFINITION_BASE, this.definitionValues(params)),
      {},
      options
    );
  }

  /** `PUT .../serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}` */
  async createOrUpdateDefinition(
    params: DefinitionPathParams,
    body: ServiceEndpointPolicyDefinition,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinition> {
    return this.request<ServiceEndpointPolicyDefinition>(
      "PUT",
      fill(DEFINITION_BASE, this.definitionValues(params)),
      {},
      options,
      body
    );
  }

  /** `DELETE .../serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}` */
  async deleteDefinition(params: DefinitionPathParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", fill(DEFINITION_BASE, this.definitionValues(params)), {}, options);
  }

  private requireSubscription(subscriptionId?: string): string {
    const sub = subscriptionId ?? this.subscriptionId;
    if (sub === undefined || sub.length === 0) {
      throw new Error("Missing required subscriptionId");
    }
    return sub;
  }

  private policyValues(params: PolicyPathParams): Record<string, string> {
    return {
      subscriptionId: this.requireSubscription(params.subscriptionId),
      resourceGroupName: params.resourceGroupName,
      serviceEndpointPolicyName: params.serviceEndpointPolicyName,
    };
  }

  private definitionValues(params: DefinitionPathParams): Record<string, string> {
    return {
      ...this.policyValues(params),
      serviceEndpointPolicyDefinitionName: params.serviceEndpointPolicyDefinitionName,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
        });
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
