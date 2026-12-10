/**
 * Zero-dependency TypeScript SDK for the Azure Network Service Endpoint
 * Policies API (api-version 2019-06-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTION_POLICIES =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies";
const GROUP_POLICIES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies";
const POLICY_PATH = `${GROUP_POLICIES}/{serviceEndpointPolicyName}`;
const DEFINITIONS_PATH = `${POLICY_PATH}/serviceEndpointPolicyDefinitions`;
const DEFINITION_PATH = `${DEFINITIONS_PATH}/{serviceEndpointPolicyDefinitionName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTION_POLICIES, operationId: "ServiceEndpointPolicies_List" },
  { method: "GET", path: GROUP_POLICIES, operationId: "ServiceEndpointPolicies_ListByResourceGroup" },
  { method: "DELETE", path: POLICY_PATH, operationId: "ServiceEndpointPolicies_Delete" },
  { method: "GET", path: POLICY_PATH, operationId: "ServiceEndpointPolicies_Get" },
  { method: "PATCH", path: POLICY_PATH, operationId: "ServiceEndpointPolicies_Update" },
  { method: "PUT", path: POLICY_PATH, operationId: "ServiceEndpointPolicies_CreateOrUpdate" },
  { method: "GET", path: DEFINITIONS_PATH, operationId: "ServiceEndpointPolicyDefinitions_ListByResourceGroup" },
  { method: "DELETE", path: DEFINITION_PATH, operationId: "ServiceEndpointPolicyDefinitions_Delete" },
  { method: "GET", path: DEFINITION_PATH, operationId: "ServiceEndpointPolicyDefinitions_Get" },
  { method: "PUT", path: DEFINITION_PATH, operationId: "ServiceEndpointPolicyDefinitions_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Common Azure resource representation. */
export interface AzureResource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Reference to another subresource. */
export interface SubResource {
  readonly id?: string;
}

/** A subnet reference returned by the service. */
export interface Subnet extends SubResource {
  readonly etag?: string;
  readonly name?: string;
}

/** Service Endpoint policy definition resource. */
export interface ServiceEndpointPolicyDefinitionPropertiesFormat {
  readonly description?: string;
  readonly provisioningState?: string;
  readonly service?: string;
  readonly serviceResources?: readonly string[];
}

/** Service Endpoint policy definitions. */
export interface ServiceEndpointPolicyDefinition extends SubResource {
  readonly etag?: string;
  readonly name?: string;
  readonly properties?: ServiceEndpointPolicyDefinitionPropertiesFormat;
}

/** Service Endpoint Policy resource. */
export interface ServiceEndpointPolicyPropertiesFormat {
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
  readonly serviceEndpointPolicyDefinitions?: readonly ServiceEndpointPolicyDefinition[];
  readonly subnets?: readonly Subnet[];
}

/** Service End point policy resource. */
export interface ServiceEndpointPolicy extends AzureResource {
  readonly etag?: string;
  readonly properties?: ServiceEndpointPolicyPropertiesFormat;
}

/** Response for ListServiceEndpointPolicies API service call. */
export interface ServiceEndpointPolicyListResult {
  readonly nextLink?: string;
  readonly value?: readonly ServiceEndpointPolicy[];
}

/** Response for ListServiceEndpointPolicyDefinition API service call. */
export interface ServiceEndpointPolicyDefinitionListResult {
  readonly nextLink?: string;
  readonly value?: readonly ServiceEndpointPolicyDefinition[];
}

/** Tags object for patch operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
  readonly expand?: string;
}

/** Path parameters for the service endpoint policy routes. */
export interface PolicyParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceEndpointPolicyName: string;
}

/** Path parameters for the resource-group scoped list route. */
export interface ResourceGroupParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
}

/** Path parameters for the service endpoint policy definition routes. */
export interface DefinitionParams extends PolicyParams {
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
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

/**
 * Typed client for the Azure Network Service Endpoint Policies API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const policies = await client.listServiceEndpointPolicies("00000000-0000-0000-0000-000000000000");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies`. */
  async listServiceEndpointPolicies(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyListResult> {
    return this.request<ServiceEndpointPolicyListResult>(
      "GET",
      SUBSCRIPTION_POLICIES,
      { subscriptionId },
      {},
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies`. */
  async listServiceEndpointPoliciesByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyListResult> {
    return this.request<ServiceEndpointPolicyListResult>(
      "GET",
      GROUP_POLICIES,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      {},
      options
    );
  }

  /** `DELETE .../serviceEndpointPolicies/{serviceEndpointPolicyName}`. */
  async deleteServiceEndpointPolicy(params: PolicyParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>("DELETE", POLICY_PATH, policyPathParams(params), {}, options);
  }

  /** `GET .../serviceEndpointPolicies/{serviceEndpointPolicyName}`. */
  async getServiceEndpointPolicy(
    params: PolicyParams,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    return this.request<ServiceEndpointPolicy>("GET", POLICY_PATH, policyPathParams(params), {}, options);
  }

  /** `PATCH .../serviceEndpointPolicies/{serviceEndpointPolicyName}`. */
  async updateServiceEndpointPolicy(
    params: PolicyParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    return this.request<ServiceEndpointPolicy>(
      "PATCH",
      POLICY_PATH,
      policyPathParams(params),
      {},
      options,
      body
    );
  }

  /** `PUT .../serviceEndpointPolicies/{serviceEndpointPolicyName}`. */
  async createOrUpdateServiceEndpointPolicy(
    params: PolicyParams,
    body: ServiceEndpointPolicy,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    return this.request<ServiceEndpointPolicy>(
      "PUT",
      POLICY_PATH,
      policyPathParams(params),
      {},
      options,
      body
    );
  }

  /** `GET .../serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions`. */
  async listServiceEndpointPolicyDefinitions(
    params: PolicyParams,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinitionListResult> {
    return this.request<ServiceEndpointPolicyDefinitionListResult>(
      "GET",
      DEFINITIONS_PATH,
      policyPathParams(params),
      {},
      options
    );
  }

  /** `DELETE .../serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}`. */
  async deleteServiceEndpointPolicyDefinition(
    params: DefinitionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("DELETE", DEFINITION_PATH, definitionPathParams(params), {}, options);
  }

  /** `GET .../serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}`. */
  async getServiceEndpointPolicyDefinition(
    params: DefinitionParams,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinition> {
    return this.request<ServiceEndpointPolicyDefinition>(
      "GET",
      DEFINITION_PATH,
      definitionPathParams(params),
      {},
      options
    );
  }

  /** `PUT .../serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}`. */
  async createOrUpdateServiceEndpointPolicyDefinition(
    params: DefinitionParams,
    body: ServiceEndpointPolicyDefinition,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinition> {
    return this.request<ServiceEndpointPolicyDefinition>(
      "PUT",
      DEFINITION_PATH,
      definitionPathParams(params),
      {},
      options,
      body
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      ...(options.expand === undefined ? {} : { $expand: options.expand }),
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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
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
        const parsed = parseBody(text, response.ok, response.status);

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

function policyPathParams(params: PolicyParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceEndpointPolicyName: params.serviceEndpointPolicyName,
  };
}

function definitionPathParams(params: DefinitionParams): Record<string, PathValue> {
  return {
    ...policyPathParams(params),
    serviceEndpointPolicyDefinitionName: params.serviceEndpointPolicyDefinitionName,
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
