/**
 * Zero-dependency TypeScript SDK for the Azure API Management Global Policy API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-39`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const POLICIES = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const POLICY = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: POLICIES, operationId: "Policy_ListByService" },
  { method: "HEAD", path: POLICY, operationId: "Policy_GetEntityTag" },
  { method: "GET", path: POLICY, operationId: "Policy_Get" },
  { method: "PUT", path: POLICY, operationId: "Policy_CreateOrUpdate" },
  { method: "DELETE", path: POLICY, operationId: "Policy_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scalar value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query object of scalar values. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Path template values keyed by the OpenAPI template name. */
export type PathParams = Readonly<Record<string, string | number>>;

/** JSON object shape shared by the loosely typed OpenAPI payloads. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Error body returned by the management API on failure. */
export interface ErrorResponse extends JsonObject {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

/** A global policy configuration. */
export interface PolicyContract extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PolicyContractProperties;
}

/** Properties of a {@link PolicyContract}. */
export interface PolicyContractProperties extends JsonObject {
  readonly value?: string;
  readonly format?: string;
}

/** Paginated collection of policies. */
export interface PolicyCollection extends JsonObject {
  readonly value?: readonly PolicyContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Base URL of the Azure Resource Manager endpoint. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default `api-version` of this API revision. */
export const DEFAULT_API_VERSION = "2023-03-01-preview";

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2023-03-01-preview`. */
  apiVersion?: string;
  /** Azure AD access token sent as a bearer `Authorization` header. */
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

/** Identifies the API Management service. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Identifies one policy inside a service. */
export interface PolicyIdParams extends ServiceParams {
  readonly policyId: string;
}

/** Parameters for `GET .../policies`. */
export type PoliciesListParams = ServiceParams;

/** Parameters for `HEAD .../policies/{policyId}`. */
export type PolicyGetEntityTagParams = PolicyIdParams;

/** Parameters for `GET .../policies/{policyId}`. */
export interface PolicyGetParams extends PolicyIdParams {
  /** Export format of the policy (`rawxml`, `rawxml-link`, `xml`, `xml-link`). */
  readonly format?: string;
}

/** Parameters for `PUT .../policies/{policyId}`. */
export interface PolicyCreateOrUpdateParams extends PolicyIdParams {
  /** ETag of the current policy; omit to create. */
  readonly ifMatch?: string;
  /** Policy contents to apply. */
  readonly body: PolicyContract;
}

/** Parameters for `DELETE .../policies/{policyId}`. */
export interface PolicyDeleteParams extends PolicyIdParams {
  /** ETag of the policy that must match for the delete to succeed. */
  readonly ifMatch: string;
}

/** Result of a policy read including the response ETag. */
export interface PolicyResult {
  readonly etag: string | null;
  readonly policy: PolicyContract | undefined;
}

/** Result of an entity-tag probe. */
export interface EntityTagResult {
  readonly etag: string | null;
  readonly status: number;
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

interface CallParams {
  readonly path: PathParams;
  readonly query?: QueryParams;
  readonly headers?: Readonly<Record<string, string | undefined>>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

interface RawResponse {
  readonly text: string;
  readonly etag: string | null;
  readonly status: number;
}

function isPresent(value: QueryValue): boolean {
  return value !== undefined && value !== null && value !== "";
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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

function appendQuery(url: URL, query: QueryParams | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (isPresent(value)) {
      url.searchParams.set(key, String(value));
    }
  }
}

/**
 * Typed client for the Azure API Management global policy API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const { value } = await client.policiesListByService({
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
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: PathParams, query?: QueryParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = fillPath(path.startsWith("/") ? path : `/${path}`, pathParams);
    const url = new URL(`${base}${filled}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, { "api-version": this.apiVersion, ...query });
    return url;
  }

  /** `GET .../policies` — list all global policy definitions of the service. */
  async policiesListByService(
    params: PoliciesListParams,
    options: RequestOptions = {}
  ): Promise<PolicyCollection> {
    return this.requestJson<PolicyCollection>("GET", POLICIES, {
      path: this.servicePath(params),
      signal: options.signal,
    });
  }

  /** `HEAD .../policies/{policyId}` — get the entity tag of a policy. */
  async policyGetEntityTag(
    params: PolicyGetEntityTagParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const response = await this.send("HEAD", this.buildUrl(POLICY, this.policyPath(params)), {
      path: this.policyPath(params),
      signal: options.signal,
    });
    return { etag: response.etag, status: response.status };
  }

  /** `GET .../policies/{policyId}` — get a global policy definition. */
  async policyGet(
    params: PolicyGetParams,
    options: RequestOptions = {}
  ): Promise<PolicyResult> {
    const pathParams = this.policyPath(params);
    const response = await this.send("GET", this.buildUrl(POLICY, pathParams, { format: params.format }), {
      path: pathParams,
      signal: options.signal,
    });
    return { etag: response.etag, policy: this.parseJson<PolicyContract>(response.text) };
  }

  /** `PUT .../policies/{policyId}` — create or update a global policy. */
  async policyCreateOrUpdate(
    params: PolicyCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<PolicyResult> {
    const pathParams = this.policyPath(params);
    const response = await this.send("PUT", this.buildUrl(POLICY, pathParams), {
      path: pathParams,
      headers: { "If-Match": params.ifMatch },
      body: params.body,
      signal: options.signal,
    });
    return { etag: response.etag, policy: this.parseJson<PolicyContract>(response.text) };
  }

  /** `DELETE .../policies/{policyId}` — delete a global policy. */
  async policyDelete(
    params: PolicyDeleteParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const pathParams = this.policyPath(params);
    await this.send("DELETE", this.buildUrl(POLICY, pathParams), {
      path: pathParams,
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  private servicePath(params: ServiceParams): PathParams {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private policyPath(params: PolicyIdParams): PathParams {
    return { ...this.servicePath(params), policyId: params.policyId };
  }

  private parseJson<T>(text: string): T | undefined {
    if (text.length === 0) {
      return undefined;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", 200, text);
    }
  }

  private async requestJson<T>(method: string, path: string, params: CallParams): Promise<T> {
    const url = this.buildUrl(path, params.path, params.query);
    const response = await this.send(method, url, params);
    const parsed = this.parseJson<T>(response.text);
    return (parsed ?? ({} as T)) as T;
  }

  private buildHeaders(hasBody: boolean, extra: Readonly<Record<string, string | undefined>>): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    for (const [key, value] of Object.entries(extra)) {
      if (value !== undefined) {
        headers.set(key, sanitizeHeaderValue(value));
      }
    }
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  private async send(method: string, url: URL, params: CallParams): Promise<RawResponse> {
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const hasBody = params.body !== undefined;
        const init: RequestInit = {
          method,
          headers: this.buildHeaders(hasBody, params.headers ?? {}),
          signal: controller.signal,
        };
        if (hasBody) {
          init.body = JSON.stringify(params.body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (response.ok) {
          return { text, etag: response.headers.get("ETag"), status: response.status };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parseBody(text)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        params.signal?.removeEventListener("abort", forwardAbort);
      }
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
