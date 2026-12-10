/**
 * Zero-dependency TypeScript SDK for the Azure API Management client
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-37`),
 * API version `2021-12-01-preview`.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const POLICY_PATH = `${SERVICE_PATH}/{policyId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVICE_PATH, operationId: "Policy_ListByService" },
  { method: "HEAD", path: POLICY_PATH, operationId: "Policy_GetEntityTag" },
  { method: "GET", path: POLICY_PATH, operationId: "Policy_Get" },
  { method: "PUT", path: POLICY_PATH, operationId: "Policy_CreateOrUpdate" },
  { method: "DELETE", path: POLICY_PATH, operationId: "Policy_Delete" },
];

/** Default Azure Resource Manager endpoint from the OpenAPI `servers` block. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default API version of this preview API. */
export const DEFAULT_API_VERSION = "2021-12-01-preview";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Policy export format accepted by `GET .../policies/{policyId}`. */
export type PolicyExportFormat = "xml" | "rawxml" | "xml-link" | "rawxml-link";

/** Properties of a global policy definition. */
export interface PolicyContractProperties {
  readonly value: string;
  readonly format?: string;
}

/** Global policy definition returned by the API Management service. */
export interface PolicyContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: PolicyContractProperties;
}

/** Paginated collection of policy definitions. */
export interface PolicyCollection {
  readonly value?: readonly PolicyContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Path parameters addressing an API Management service. */
export interface ServicePathParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters addressing a single global policy. */
export interface PolicyPathParams extends ServicePathParams {
  policyId: string;
}

/** Parameters accepted by {@link OrchidClient.listPolicies}. */
export interface ListPoliciesParams extends ServicePathParams {
  /** OData filter, e.g. `name eq 'policy'`. */
  filter?: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.getPolicy}. */
export interface GetPolicyParams extends PolicyPathParams {
  /** Export format of the policy document. */
  format?: PolicyExportFormat;
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.getPolicyEntityTag}. */
export interface GetPolicyEntityTagParams extends PolicyPathParams {
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.createOrUpdatePolicy}. */
export interface CreateOrUpdatePolicyParams extends PolicyPathParams {
  /** Policy contents to apply. */
  body: PolicyContract;
  /** ETag of the entity; omit to create unconditionally. */
  ifMatch?: string;
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.deletePolicy}. */
export interface DeletePolicyParams extends PolicyPathParams {
  /** ETag of the entity, required by the API. */
  ifMatch: string;
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Azure Resource Manager endpoint. */
  baseUrl?: string;
  /** Default `api-version` query parameter. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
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

function segment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function servicePath(params: ServicePathParams): string {
  return `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/resourceGroups/${segment(
    params.resourceGroupName,
    "resourceGroupName"
  )}/providers/Microsoft.ApiManagement/service/${segment(params.serviceName, "serviceName")}/policies`;
}

function policyPath(params: PolicyPathParams): string {
  return `${servicePath(params)}/${segment(params.policyId, "policyId")}`;
}

/**
 * Typed client for the Azure API Management global policy API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const policies = await client.listPolicies({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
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

  /** `GET .../policies` — lists the global policy definitions of the service. */
  async listPolicies(
    params: ListPoliciesParams,
    options: RequestOptions = {}
  ): Promise<PolicyCollection> {
    return this.request<PolicyCollection>(
      "GET",
      servicePath(params),
      {
        $filter: params.filter,
        $top: params.top,
        $skip: params.skip,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      {},
      options
    );
  }

  /** `HEAD .../policies/{policyId}` — returns the entity state (ETag) version. */
  async getPolicyEntityTag(
    params: GetPolicyEntityTagParams,
    options: RequestOptions = {}
  ): Promise<{ etag: string | null }> {
    const etag = await this.requestEtag(
      "HEAD",
      policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
    return { etag };
  }

  /** `GET .../policies/{policyId}` — returns the global policy definition. */
  async getPolicy(params: GetPolicyParams, options: RequestOptions = {}): Promise<PolicyContract> {
    return this.request<PolicyContract>(
      "GET",
      policyPath(params),
      { format: params.format, "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      {},
      options
    );
  }

  /** `PUT .../policies/{policyId}` — creates or updates the global policy. */
  async createOrUpdatePolicy(
    params: CreateOrUpdatePolicyParams,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.request<PolicyContract>(
      "PUT",
      policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch },
      options
    );
  }

  /** `DELETE .../policies/{policyId}` — deletes the global policy configuration. */
  async deletePolicy(params: DeletePolicyParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>(
      "DELETE",
      policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      { "If-Match": params.ifMatch },
      options
    );
  }

  private async requestEtag(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<string | null> {
    const url = this.buildUrl(path, query);
    const response = await this.send(method, url, undefined, {}, options);
    return response.headers.get("ETag");
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    extraHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const response = await this.send(method, url, body, extraHeaders, options);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async send(
    method: string,
    url: URL,
    body: unknown,
    extraHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<Response> {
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
        for (const [key, value] of Object.entries(extraHeaders)) {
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

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });

        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseBody(text, false);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
