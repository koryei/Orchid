/**
 * Zero-dependency TypeScript SDK for the Azure Network Service Endpoint
 * Policy resource provider
 * (`apisguru-apis-azure.com-network-serviceendpointpolicy-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_SCOPE = "/subscriptions/{subscriptionId}";
const POLICY_COLLECTION =
  `${SUBSCRIPTION_SCOPE}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies`;
const POLICY_ITEM = `${POLICY_COLLECTION}/{serviceEndpointPolicyName}`;
const DEFINITION_COLLECTION = `${POLICY_ITEM}/serviceEndpointPolicyDefinitions`;
const DEFINITION_ITEM = `${DEFINITION_COLLECTION}/{serviceEndpointPolicyDefinitionName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${SUBSCRIPTION_SCOPE}/providers/Microsoft.Network/ServiceEndpointPolicies`,
    operationId: "ServiceEndpointPolicies_List",
  },
  {
    method: "GET",
    path: POLICY_COLLECTION,
    operationId: "ServiceEndpointPolicies_ListByResourceGroup",
  },
  { method: "DELETE", path: POLICY_ITEM, operationId: "ServiceEndpointPolicies_Delete" },
  { method: "GET", path: POLICY_ITEM, operationId: "ServiceEndpointPolicies_Get" },
  { method: "PATCH", path: POLICY_ITEM, operationId: "ServiceEndpointPolicies_Update" },
  { method: "PUT", path: POLICY_ITEM, operationId: "ServiceEndpointPolicies_CreateOrUpdate" },
  {
    method: "GET",
    path: DEFINITION_COLLECTION,
    operationId: "ServiceEndpointPolicyDefinitions_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: DEFINITION_ITEM,
    operationId: "ServiceEndpointPolicyDefinitions_Delete",
  },
  { method: "GET", path: DEFINITION_ITEM, operationId: "ServiceEndpointPolicyDefinitions_Get" },
  {
    method: "PUT",
    path: DEFINITION_ITEM,
    operationId: "ServiceEndpointPolicyDefinitions_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The current provisioning state of a Network resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** Common Azure resource envelope fields. */
export interface ResourceBase {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Properties of a service endpoint policy definition. */
export interface ServiceEndpointPolicyDefinitionPropertiesFormat {
  readonly description?: string;
  readonly provisioningState?: ProvisioningState;
  readonly service?: string;
  readonly serviceResources?: readonly string[];
}

/** Service endpoint policy definition resource. */
export interface ServiceEndpointPolicyDefinition extends ResourceBase {
  readonly etag?: string;
  readonly properties?: ServiceEndpointPolicyDefinitionPropertiesFormat;
}

/** Response for the list service endpoint policy definitions call. */
export interface ServiceEndpointPolicyDefinitionListResult {
  readonly nextLink?: string;
  readonly value?: readonly ServiceEndpointPolicyDefinition[];
}

/** Properties of a service endpoint policy. */
export interface ServiceEndpointPolicyPropertiesFormat {
  readonly provisioningState?: ProvisioningState;
  readonly resourceGuid?: string;
  readonly serviceEndpointPolicyDefinitions?: readonly ServiceEndpointPolicyDefinition[];
  readonly subnets?: readonly SubnetReference[];
}

/** Reference to a subnet attached to a service endpoint policy. */
export interface SubnetReference {
  readonly id?: string;
  readonly name?: string;
}

/** Service endpoint policy resource. */
export interface ServiceEndpointPolicy extends ResourceBase {
  readonly etag?: string;
  readonly properties?: ServiceEndpointPolicyPropertiesFormat;
}

/** Response for the list service endpoint policies call. */
export interface ServiceEndpointPolicyListResult {
  readonly nextLink?: string;
  readonly value?: readonly ServiceEndpointPolicy[];
}

/** Tags object accepted by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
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

/** Options shared by every operation of this API. */
export interface ScopeParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the subscription-wide list operation. */
export type ServiceEndpointPoliciesListParams = ScopeParams;

/** Options accepted by the resource-group scoped list operation. */
export interface ServiceEndpointPoliciesListByResourceGroupParams extends ScopeParams {
  resourceGroupName: string;
}

/** Options accepted by the single policy operations. */
export interface ServiceEndpointPolicyParams extends ServiceEndpointPoliciesListByResourceGroupParams {
  serviceEndpointPolicyName: string;
}

/** Options accepted by the GET policy operation (`$expand` supported). */
export interface ServiceEndpointPolicyGetParams extends ServiceEndpointPolicyParams {
  expand?: string;
}

/** Options accepted by the policy list-by-resource-group (definitions) operation. */
export type DefinitionsListParams = ServiceEndpointPolicyParams;

/** Options accepted by the single definition operations. */
export interface ServiceEndpointPolicyDefinitionParams extends ServiceEndpointPolicyParams {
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
const DEFAULT_API_VERSION = "2019-08-01";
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
  if (/\.\.|^[./\\]/.test(value)) {
    throw new Error(`Invalid path parameter (traversal blocked): ${label}`);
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

/**
 * Typed client for the Azure Network Service Endpoint Policy provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const policies = await client.serviceEndpointPoliciesList({ subscriptionId: sub });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies` */
  async serviceEndpointPoliciesList(
    params: ServiceEndpointPoliciesListParams,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.Network/ServiceEndpointPolicies";
    return this.request<ServiceEndpointPolicyListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies` */
  async serviceEndpointPoliciesListByResourceGroup(
    params: ServiceEndpointPoliciesListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyListResult> {
    return this.request<ServiceEndpointPolicyListResult>(
      "GET",
      this.collectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../serviceEndpointPolicies/{serviceEndpointPolicyName}` */
  async serviceEndpointPoliciesGet(
    params: ServiceEndpointPolicyGetParams,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    return this.request<ServiceEndpointPolicy>(
      "GET",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, "$expand": params.expand },
      undefined,
      options
    );
  }

  /** `PUT .../serviceEndpointPolicies/{serviceEndpointPolicyName}` */
  async serviceEndpointPoliciesCreateOrUpdate(
    params: ServiceEndpointPolicyParams,
    body: ServiceEndpointPolicy,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    return this.request<ServiceEndpointPolicy>(
      "PUT",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../serviceEndpointPolicies/{serviceEndpointPolicyName}` */
  async serviceEndpointPoliciesUpdate(
    params: ServiceEndpointPolicyParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    return this.request<ServiceEndpointPolicy>(
      "PATCH",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../serviceEndpointPolicies/{serviceEndpointPolicyName}` */
  async serviceEndpointPoliciesDelete(
    params: ServiceEndpointPolicyParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions` */
  async serviceEndpointPolicyDefinitionsListByResourceGroup(
    params: DefinitionsListParams,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinitionListResult> {
    return this.request<ServiceEndpointPolicyDefinitionListResult>(
      "GET",
      `${this.policyPath(params)}/serviceEndpointPolicyDefinitions`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}` */
  async serviceEndpointPolicyDefinitionsGet(
    params: ServiceEndpointPolicyDefinitionParams,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinition> {
    return this.request<ServiceEndpointPolicyDefinition>(
      "GET",
      this.definitionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}` */
  async serviceEndpointPolicyDefinitionsCreateOrUpdate(
    params: ServiceEndpointPolicyDefinitionParams,
    body: ServiceEndpointPolicyDefinition,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinition> {
    return this.request<ServiceEndpointPolicyDefinition>(
      "PUT",
      this.definitionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}` */
  async serviceEndpointPolicyDefinitionsDelete(
    params: ServiceEndpointPolicyDefinitionParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.definitionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private collectionPath(params: ServiceEndpointPoliciesListByResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Network/serviceEndpointPolicies"
    );
  }

  private policyPath(params: ServiceEndpointPolicyParams): string {
    return `${this.collectionPath(params)}/${encodeSegment(
      params.serviceEndpointPolicyName,
      "serviceEndpointPolicyName"
    )}`;
  }

  private definitionPath(params: ServiceEndpointPolicyDefinitionParams): string {
    return `${this.policyPath(params)}/serviceEndpointPolicyDefinitions/${encodeSegment(
      params.serviceEndpointPolicyDefinitionName,
      "serviceEndpointPolicyDefinitionName"
    )}`;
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
