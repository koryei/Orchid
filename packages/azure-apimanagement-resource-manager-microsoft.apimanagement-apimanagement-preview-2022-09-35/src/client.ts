/**
 * Zero-dependency TypeScript SDK for the Azure API Management Policy API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-35`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const POLICY_ITEM = `${SERVICE_ROOT}/{policyId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVICE_ROOT, operationId: "Policy_ListByService" },
  { method: "HEAD", path: POLICY_ITEM, operationId: "Policy_GetEntityTag" },
  { method: "GET", path: POLICY_ITEM, operationId: "Policy_Get" },
  { method: "PUT", path: POLICY_ITEM, operationId: "Policy_CreateOrUpdate" },
  { method: "DELETE", path: POLICY_ITEM, operationId: "Policy_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path template variables shared by every policy operation. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path variables for operations targeting a single policy. */
export interface PolicyScope extends ServiceScope {
  policyId: string;
}

/** Policy definition payload (`PolicyContract.properties`). */
export interface PolicyProperties {
  value: string;
  format?: string;
}

/** An API Management policy contract. */
export interface PolicyContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: PolicyProperties;
}

/** Paged collection of policy contracts. */
export interface PolicyCollection {
  value?: PolicyContract[];
  count?: number;
  nextLink?: string;
}

/** Result of `Policy_GetEntityTag` (the ETag response header). */
export interface EntityTag {
  etag: string | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root; defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** API version query value (`api-version`); defaults to `2022-09-01-preview`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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

/** Options for the paged list call. */
export interface ListOptions extends RequestOptions {
  /** OData filter expression forwarded as `$filter`. */
  filter?: string;
  /** Maximum number of items returned per page. */
  top?: number;
  /** Continuation link returned by a previous page. */
  nextLink?: string;
}

/** Parameters for `Policy_Get`. */
export interface GetPolicyParams extends PolicyScope, RequestOptions {
  /** Export format (`rawxml`, `rawxml-link`, `xml`, `xml-link`). */
  format?: string;
}

/** Parameters for `Policy_CreateOrUpdate`. */
export interface CreateOrUpdatePolicyParams extends PolicyScope, RequestOptions {
  /** Policy contents to apply. */
  body: PolicyContract;
  /** Optimistic concurrency ETag (`If-Match`). */
  ifMatch?: string;
}

/** Parameters for `Policy_Delete`. */
export interface DeletePolicyParams extends PolicyScope, RequestOptions {
  /** Required `If-Match` ETag of the policy to delete. */
  ifMatch: string;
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
const DEFAULT_API_VERSION = "2022-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_SEGMENTS = new Set<string>([".", ".."]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (UNSAFE_SEGMENTS.has(value) || /[\\/]/.test(value)) {
    throw new Error(`Invalid path parameter (traversal blocked): ${name}`);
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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return sanitizePathSegment(key, value);
  });
}

function scopeOf(scope: ServiceScope): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
  };
}

/**
 * Typed client for the Azure API Management Policy API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const policies = await client.listPolicies({ subscriptionId, resourceGroupName, serviceName });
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  /** `GET .../policies` (Policy_ListByService) — lists global policy definitions. */
  async listPolicies(scope: ServiceScope, options: ListOptions = {}): Promise<PolicyCollection> {
    const query: Record<string, QueryValue> = {
      "api-version": this.apiVersion,
      $filter: options.filter,
      $top: options.top,
    };
    let path = fillPath(SERVICE_ROOT, scopeOf(scope));
    if (options.nextLink !== undefined) {
      const next = new URL(options.nextLink);
      if (next.origin !== new URL(this.baseUrl).origin) {
        throw new Error("URL origin mismatch (SSRF blocked)");
      }
      path = `${next.pathname}${next.search}`;
    }
    return this.request<PolicyCollection>("GET", path, query, {}, options);
  }

  /** `HEAD .../policies/{policyId}` (Policy_GetEntityTag) — returns the current ETag. */
  async getPolicyEntityTag(scope: PolicyScope, options: RequestOptions = {}): Promise<EntityTag> {
    const path = fillPath(POLICY_ITEM, { ...scopeOf(scope), policyId: scope.policyId });
    const response = await this.requestRaw("HEAD", path, { "api-version": this.apiVersion }, {}, options);
    return { etag: response.headers.get("ETag") ?? response.headers.get("etag") };
  }

  /** `GET .../policies/{policyId}` (Policy_Get) — reads a single policy definition. */
  async getPolicy(params: GetPolicyParams, options: RequestOptions = {}): Promise<PolicyContract> {
    const path = fillPath(POLICY_ITEM, { ...scopeOf(params), policyId: params.policyId });
    return this.request<PolicyContract>(
      "GET",
      path,
      { "api-version": this.apiVersion, format: params.format },
      {},
      { signal: params.signal ?? options.signal }
    );
  }

  /** `PUT .../policies/{policyId}` (Policy_CreateOrUpdate) — creates or updates a policy. */
  async createOrUpdatePolicy(
    params: CreateOrUpdatePolicyParams,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    const path = fillPath(POLICY_ITEM, { ...scopeOf(params), policyId: params.policyId });
    return this.request<PolicyContract>(
      "PUT",
      path,
      { "api-version": this.apiVersion },
      { "If-Match": params.ifMatch, body: params.body },
      { signal: params.signal ?? options.signal }
    );
  }

  /** `DELETE .../policies/{policyId}` (Policy_Delete) — removes a policy. */
  async deletePolicy(params: DeletePolicyParams, options: RequestOptions = {}): Promise<void> {
    const path = fillPath(POLICY_ITEM, { ...scopeOf(params), policyId: params.policyId });
    await this.request<undefined>(
      "DELETE",
      path,
      { "api-version": this.apiVersion },
      { "If-Match": params.ifMatch },
      { signal: params.signal ?? options.signal }
    );
  }

  /** Execute a request and decode its JSON body. */
  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    extra: { "If-Match"?: string; body?: unknown },
    options: RequestOptions
  ): Promise<T> {
    const response = await this.requestRaw(method, path, query, extra, options);
    const text = await response.text();
    const parsed = parseBody(text, response.ok);
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
    }
    return parsed as T;
  }

  /** Execute a request with retries, timeout and abort propagation. */
  private async requestRaw(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    extra: { "If-Match"?: string; body?: unknown },
    options: RequestOptions
  ): Promise<Response> {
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
        if (extra["If-Match"] !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(extra["If-Match"]));
        }
        let payload: string | undefined;
        if (extra.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(extra.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });

        if (response.ok || !RETRYABLE_STATUS.has(response.status) || attempt >= this.maxRetries) {
          return response;
        }
        await response.text();
        await sleep(this.retryDelay(response, attempt));
      } catch (error) {
        lastError = error;
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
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
