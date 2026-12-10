/**
 * Zero-dependency TypeScript SDK for the Azure Network Service Endpoint Policy API
 * (`apisguru-apis-azure.com-network-serviceendpointpolicy-2019-07-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

const COLLECTION =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies";
const RESOURCE_GROUP_COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies";
const POLICY = `${RESOURCE_GROUP_COLLECTION}/{serviceEndpointPolicyName}`;
const DEFINITION_COLLECTION = `${POLICY}/serviceEndpointPolicyDefinitions`;
const DEFINITION = `${DEFINITION_COLLECTION}/{serviceEndpointPolicyDefinitionName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: COLLECTION, operationId: "ServiceEndpointPolicies_List" },
  {
    method: "GET",
    path: RESOURCE_GROUP_COLLECTION,
    operationId: "ServiceEndpointPolicies_ListByResourceGroup",
  },
  { method: "DELETE", path: POLICY, operationId: "ServiceEndpointPolicies_Delete" },
  { method: "GET", path: POLICY, operationId: "ServiceEndpointPolicies_Get" },
  { method: "PATCH", path: POLICY, operationId: "ServiceEndpointPolicies_Update" },
  { method: "PUT", path: POLICY, operationId: "ServiceEndpointPolicies_CreateOrUpdate" },
  {
    method: "GET",
    path: DEFINITION_COLLECTION,
    operationId: "ServiceEndpointPolicyDefinitions_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: DEFINITION,
    operationId: "ServiceEndpointPolicyDefinitions_Delete",
  },
  { method: "GET", path: DEFINITION, operationId: "ServiceEndpointPolicyDefinitions_Get" },
  { method: "PUT", path: DEFINITION, operationId: "ServiceEndpointPolicyDefinitions_CreateOrUpdate" },
];

/** Provisioning state of a service endpoint policy resource. */
export type ProvisioningState = "Succeeded" | "Updating" | "Deleting" | "Failed";

/** A service endpoint policy definition resource. */
export interface ServiceEndpointPolicyDefinition {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: {
    readonly description?: string;
    readonly provisioningState?: ProvisioningState | string;
    readonly service?: string;
    readonly serviceResources?: readonly string[];
  };
}

/** A service endpoint policy resource. */
export interface ServiceEndpointPolicy {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: {
    readonly provisioningState?: ProvisioningState | string;
    readonly resourceGuid?: string;
    readonly serviceEndpointPolicyDefinitions?: readonly ServiceEndpointPolicyDefinition[];
    readonly subnets?: readonly { readonly id?: string }[];
  };
}

/** Paged response of `ServiceEndpointPolicies_List*`. */
export interface ServiceEndpointPolicyListResult {
  readonly value?: readonly ServiceEndpointPolicy[];
  readonly nextLink?: string;
}

/** Paged response of `ServiceEndpointPolicyDefinitions_ListByResourceGroup`. */
export interface ServiceEndpointPolicyDefinitionListResult {
  readonly value?: readonly ServiceEndpointPolicyDefinition[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2019-07-01`). */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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
  readonly signal?: AbortSignal;
  /** Overrides the client default `api-version` query value. */
  readonly apiVersion?: string;
}

/** Per-call options for `GET` operations supporting `$expand`. */
export interface GetOptions extends RequestOptions {
  /** Expands referenced resources. */
  readonly expand?: string;
}

/** Per-call options for Azure long-running operations. */
export interface LongRunningOptions extends RequestOptions {
  /** Polls the operation receipt until it reaches a terminal state (default false). */
  readonly waitForCompletion?: boolean;
  /** Maximum status polls when waiting (default 60). */
  readonly maxPolls?: number;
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
const DEFAULT_API_VERSION = "2019-07-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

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

function parseRetryAfter(value: string | null): number {
  if (value === null) {
    return 0;
  }
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
  }
  const date = Date.parse(value);
  if (Number.isFinite(date)) {
    return Math.min(Math.max(date - Date.now(), 0), MAX_RETRY_DELAY_MS);
  }
  return 0;
}

interface RawResponse {
  readonly status: number;
  readonly headers: Headers;
  readonly text: string;
}

/**
 * Typed client for the Azure Network Service Endpoint Policy API.
 *
 * @example
 * const client = new OrchidClient({ token });
 * const policies = await client.listServiceEndpointPolicies("subid");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Substitutes and percent-encodes `{placeholder}` path parameters. */
  buildPath(template: string, params: Readonly<Record<string, string>>): string {
    return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = params[name];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** Builds a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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
  async listServiceEndpointPolicies(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyListResult> {
    return this.request<ServiceEndpointPolicyListResult>(
      "GET",
      COLLECTION,
      { subscriptionId },
      {},
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies`. */
  async listServiceEndpointPoliciesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyListResult> {
    return this.request<ServiceEndpointPolicyListResult>(
      "GET",
      RESOURCE_GROUP_COLLECTION,
      { subscriptionId, resourceGroupName },
      {},
      options
    );
  }

  /** `GET .../serviceEndpointPolicies/{serviceEndpointPolicyName}`. */
  async getServiceEndpointPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    options: GetOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    return this.request<ServiceEndpointPolicy>(
      "GET",
      POLICY,
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName },
      { $expand: options.expand },
      options
    );
  }

  /** `PUT .../serviceEndpointPolicies/{serviceEndpointPolicyName}`. */
  async createOrUpdateServiceEndpointPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    body: ServiceEndpointPolicy,
    options: LongRunningOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    return this.requestLongRunning<ServiceEndpointPolicy>(
      "PUT",
      POLICY,
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName },
      {},
      options,
      body
    );
  }

  /** `PATCH .../serviceEndpointPolicies/{serviceEndpointPolicyName}` (tags only). */
  async updateServiceEndpointPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    tags: Readonly<Record<string, string>>,
    options: LongRunningOptions = {}
  ): Promise<ServiceEndpointPolicy> {
    return this.requestLongRunning<ServiceEndpointPolicy>(
      "PATCH",
      POLICY,
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName },
      {},
      options,
      { tags }
    );
  }

  /** `DELETE .../serviceEndpointPolicies/{serviceEndpointPolicyName}`. */
  async deleteServiceEndpointPolicy(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    options: LongRunningOptions = {}
  ): Promise<void> {
    await this.requestLongRunning<void>(
      "DELETE",
      POLICY,
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName },
      {},
      options
    );
  }

  /** `GET .../serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions`. */
  async listServiceEndpointPolicyDefinitions(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinitionListResult> {
    return this.request<ServiceEndpointPolicyDefinitionListResult>(
      "GET",
      DEFINITION_COLLECTION,
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName },
      {},
      options
    );
  }

  /** `GET .../serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}`. */
  async getServiceEndpointPolicyDefinition(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    serviceEndpointPolicyDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<ServiceEndpointPolicyDefinition> {
    return this.request<ServiceEndpointPolicyDefinition>(
      "GET",
      DEFINITION,
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName, serviceEndpointPolicyDefinitionName },
      {},
      options
    );
  }

  /** `PUT .../serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}`. */
  async createOrUpdateServiceEndpointPolicyDefinition(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    serviceEndpointPolicyDefinitionName: string,
    body: ServiceEndpointPolicyDefinition,
    options: LongRunningOptions = {}
  ): Promise<ServiceEndpointPolicyDefinition> {
    return this.requestLongRunning<ServiceEndpointPolicyDefinition>(
      "PUT",
      DEFINITION,
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName, serviceEndpointPolicyDefinitionName },
      {},
      options,
      body
    );
  }

  /** `DELETE .../serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}`. */
  async deleteServiceEndpointPolicyDefinition(
    subscriptionId: string,
    resourceGroupName: string,
    serviceEndpointPolicyName: string,
    serviceEndpointPolicyDefinitionName: string,
    options: LongRunningOptions = {}
  ): Promise<void> {
    await this.requestLongRunning<void>(
      "DELETE",
      DEFINITION,
      { subscriptionId, resourceGroupName, serviceEndpointPolicyName, serviceEndpointPolicyDefinitionName },
      {},
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    params: Readonly<Record<string, string>>,
    query: Readonly<Record<string, QueryValue>>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.resolve(template, params, query, options);
    const response = await this.send(method, url, body, options);
    return parseBody(response.text, true) as T;
  }

  private async requestLongRunning<T>(
    method: string,
    template: string,
    params: Readonly<Record<string, string>>,
    query: Readonly<Record<string, QueryValue>>,
    options: LongRunningOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.resolve(template, params, query, options);
    const response = await this.send(method, url, body, options);
    const parsed = parseBody(response.text, true) as T;
    if (!options.waitForCompletion || response.status !== 202) {
      return parsed;
    }
    const receipt =
      response.headers.get("Azure-AsyncOperation") ?? response.headers.get("Location");
    if (receipt === null) {
      return parsed;
    }
    return this.poll<T>(receipt, options);
  }

  private resolve(
    template: string,
    params: Readonly<Record<string, string>>,
    query: Readonly<Record<string, QueryValue>>,
    options: RequestOptions
  ): URL {
    const path = this.buildPath(template, params);
    return this.buildUrl(path, { ...query, "api-version": options.apiVersion ?? this.apiVersion });
  }

  private async poll<T>(receipt: string, options: LongRunningOptions): Promise<T> {
    const url = this.sameOrigin(receipt);
    const maxPolls = options.maxPolls ?? 60;
    for (let attempt = 0; attempt < maxPolls; attempt += 1) {
      const response = await this.send("GET", url, undefined, options);
      if (response.status === 202) {
        await sleep(parseRetryAfter(response.headers.get("Retry-After")) || this.baseDelayMs);
        continue;
      }
      return parseBody(response.text, true) as T;
    }
    throw new ApiError("Long-running operation did not complete", 408, receipt);
  }

  private sameOrigin(location: string): URL {
    const origin = new URL(this.baseUrl).origin;
    const url = new URL(location, origin);
    if (url.origin !== origin) {
      throw new Error("Refusing to poll cross-origin operation URL (SSRF blocked)");
    }
    return url;
  }

  private async send(
    method: string,
    url: URL,
    body: unknown,
    options: RequestOptions
  ): Promise<RawResponse> {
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
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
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
          return { status: response.status, headers: response.headers, text };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
          await sleep(retryAfter || this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parseBody(text, false)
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
