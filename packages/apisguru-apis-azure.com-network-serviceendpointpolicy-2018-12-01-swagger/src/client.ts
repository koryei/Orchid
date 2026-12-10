/**
 * Zero-dependency TypeScript SDK for the Azure Network Service Endpoint Policy
 * API (`apisguru-apis-azure.com-network-serviceendpointpolicy-2018-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_POLICIES = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies";
const RESOURCE_GROUP_POLICIES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies";
const POLICY =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}";
const POLICY_DEFINITIONS = `${POLICY}/serviceEndpointPolicyDefinitions`;
const POLICY_DEFINITION = `${POLICY_DEFINITIONS}/{serviceEndpointPolicyDefinitionName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_POLICIES, operationId: "ServiceEndpointPolicies_List" },
  { method: "GET", path: RESOURCE_GROUP_POLICIES, operationId: "ServiceEndpointPolicies_ListByResourceGroup" },
  { method: "DELETE", path: POLICY, operationId: "ServiceEndpointPolicies_Delete" },
  { method: "GET", path: POLICY, operationId: "ServiceEndpointPolicies_Get" },
  { method: "PATCH", path: POLICY, operationId: "ServiceEndpointPolicies_Update" },
  { method: "PUT", path: POLICY, operationId: "ServiceEndpointPolicies_CreateOrUpdate" },
  { method: "GET", path: POLICY_DEFINITIONS, operationId: "ServiceEndpointPolicyDefinitions_ListByResourceGroup" },
  { method: "DELETE", path: POLICY_DEFINITION, operationId: "ServiceEndpointPolicyDefinitions_Delete" },
  { method: "GET", path: POLICY_DEFINITION, operationId: "ServiceEndpointPolicyDefinitions_Get" },
  { method: "PUT", path: POLICY_DEFINITION, operationId: "ServiceEndpointPolicyDefinitions_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Tags object accepted by the PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Service Endpoint policy definition resource. */
export interface ServiceEndpointPolicyDefinition {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly description?: string;
    readonly provisioningState?: string;
    readonly service?: string;
    readonly serviceResources?: readonly string[];
  };
}

/** Service End point policy resource. */
export interface ServiceEndpointPolicy {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly provisioningState?: string;
    readonly resourceGuid?: string;
    readonly serviceEndpointPolicyDefinitions?: readonly ServiceEndpointPolicyDefinition[];
    readonly subnets?: readonly unknown[];
  };
}

/** Response for the ListServiceEndpointPolicies API service call. */
export interface ServiceEndpointPolicyListResult {
  readonly nextLink?: string;
  readonly value?: readonly ServiceEndpointPolicy[];
}

/** Response for the ListServiceEndpointPolicyDefinition API service call. */
export interface ServiceEndpointPolicyDefinitionListResult {
  readonly nextLink?: string;
  readonly value?: readonly ServiceEndpointPolicyDefinition[];
}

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

/** Options accepted by subscription-wide list operations. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by resource-group scoped list operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Options accepted by the service endpoint policy operations. */
export interface PolicyParams extends ResourceGroupParams {
  serviceEndpointPolicyName: string;
}

/** Options accepted by `ServiceEndpointPolicies_Get`. */
export interface PolicyGetParams extends PolicyParams {
  expand?: string;
}

/** Options accepted by the service endpoint policy definition operations. */
export interface DefinitionParams extends PolicyParams {
  serviceEndpointPolicyDefinitionName: string;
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
const DEFAULT_API_VERSION = "2018-12-01";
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

function subscriptionPath(subscriptionId: string): string {
  return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}`;
}

function resourceGroupPath(params: ResourceGroupParams): string {
  return (
    `${subscriptionPath(params.subscriptionId)}` +
    `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
    "/providers/Microsoft.Network/serviceEndpointPolicies"
  );
}

function policyPath(params: PolicyParams): string {
  return `${resourceGroupPath(params)}/${encodeSegment(params.serviceEndpointPolicyName, "serviceEndpointPolicyName")}`;
}

function definitionPath(params: DefinitionParams): string {
  return (
    `${policyPath(params)}` +
    `/serviceEndpointPolicyDefinitions/${encodeSegment(
      params.serviceEndpointPolicyDefinitionName,
      "serviceEndpointPolicyDefinitionName"
    )}`
  );
}

/**
 * Typed client for the Azure Network Service Endpoint Policy API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const policies = await client.serviceEndpointPoliciesList({ subscriptionId: "subid" });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies`. */
  async serviceEndpointPoliciesList(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyListResult> {
    return this.request<ServiceEndpointPolicyListResult>(
      "GET",
      `${subscriptionPath(params.subscriptionId)}/providers/Microsoft.Network/ServiceEndpointPolicies`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies`. */
  async serviceEndpointPoliciesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyListResult> {
    return this.request<ServiceEndpointPolicyListResult>(
      "GET",
      resourceGroupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../serviceEndpointPolicies/{serviceEndpointPolicyName}`. */
  async serviceEndpointPoliciesGet(
    params: PolicyGetParams,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    return this.request<ServiceEndpointPolicy>(
      "GET",
      policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../serviceEndpointPolicies/{serviceEndpointPolicyName}`. */
  async serviceEndpointPoliciesCreateOrUpdate(
    params: PolicyParams & { body: ServiceEndpointPolicy },
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    return this.request<ServiceEndpointPolicy>(
      "PUT",
      policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../serviceEndpointPolicies/{serviceEndpointPolicyName}`. */
  async serviceEndpointPoliciesUpdate(
    params: PolicyParams & { body: TagsObject },
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    return this.request<ServiceEndpointPolicy>(
      "PATCH",
      policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../serviceEndpointPolicies/{serviceEndpointPolicyName}`. */
  async serviceEndpointPoliciesDelete(params: PolicyParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../serviceEndpointPolicyDefinitions`. */
  async serviceEndpointPolicyDefinitionsListByResourceGroup(
    params: PolicyParams,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinitionListResult> {
    return this.request<ServiceEndpointPolicyDefinitionListResult>(
      "GET",
      `${policyPath(params)}/serviceEndpointPolicyDefinitions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}`. */
  async serviceEndpointPolicyDefinitionsGet(
    params: DefinitionParams,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinition> {
    return this.request<ServiceEndpointPolicyDefinition>(
      "GET",
      definitionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}`. */
  async serviceEndpointPolicyDefinitionsCreateOrUpdate(
    params: DefinitionParams & { body: ServiceEndpointPolicyDefinition },
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinition> {
    return this.request<ServiceEndpointPolicyDefinition>(
      "PUT",
      definitionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}`. */
  async serviceEndpointPolicyDefinitionsDelete(
    params: DefinitionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      definitionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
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
