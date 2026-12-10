/**
 * Zero-dependency TypeScript SDK for the Azure API Management Global Policies API
 * (`apisguru-apis-azure.com-apimanagement-apimpolicies-2019-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies";
const ITEM = `${COLLECTION}/{policyId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: COLLECTION, operationId: "Policy_ListByService" },
  { method: "DELETE", path: ITEM, operationId: "Policy_Delete" },
  { method: "GET", path: ITEM, operationId: "Policy_Get" },
  { method: "HEAD", path: ITEM, operationId: "Policy_GetEntityTag" },
  { method: "PUT", path: ITEM, operationId: "Policy_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Format of the policy content. */
export type PolicyContentFormat = "xml" | "xml-link" | "rawxml" | "rawxml-link";

/** Export format accepted by the get operation. */
export type PolicyExportFormat = "xml" | "rawxml";

/** The identifier of the global policy (always `policy`). */
export type PolicyIdName = "policy";

/** Policy contract properties. */
export interface PolicyContractProperties {
  readonly format?: PolicyContentFormat;
  readonly value: string;
}

/** Policy Contract details. */
export interface PolicyContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PolicyContractProperties;
}

/** Paged list of policy contracts. */
export interface PolicyCollection {
  readonly nextLink?: string;
  readonly value?: readonly PolicyContract[];
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2019-01-01`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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
  readonly signal?: AbortSignal;
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Parameters shared by every call of this service. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters of the item-scoped operations. */
export interface PolicyParams extends ServiceParams {
  readonly policyId?: PolicyIdName;
}

/** Parameters of `Policy_ListByService`. */
export interface ListPoliciesParams extends ServiceParams {}

/** Parameters of `Policy_Get`. */
export interface GetPolicyParams extends PolicyParams {
  /** Policy export format (default `xml`). */
  readonly format?: PolicyExportFormat;
}

/** Parameters of `Policy_Delete`. */
export interface DeletePolicyParams extends PolicyParams {
  /** ETag of the entity, `*` for unconditional delete. */
  readonly ifMatch: string;
}

/** Parameters of `Policy_CreateOrUpdate`. */
export interface CreateOrUpdatePolicyParams extends PolicyParams {
  /** ETag of the entity, required when updating an existing policy. */
  readonly ifMatch?: string;
  /** The policy contents to apply. */
  readonly body: PolicyContract;
}

/** Result of a call that only carries an ETag header. */
export interface EntityState {
  readonly etag: string | null;
}

/** Result of a call carrying a body and an optional ETag header. */
export interface PolicyResult {
  readonly policy: PolicyContract;
  readonly etag: string | null;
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
const DEFAULT_API_VERSION = "2019-01-01";
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function serviceSegment(value: string): string {
  const encoded = segment(value, "serviceName");
  if (value.length > 50 || !SERVICE_NAME_PATTERN.test(value)) {
    throw new Error(`Invalid serviceName: ${value}`);
  }
  return encoded;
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

interface RawResponse {
  readonly status: number;
  readonly body: unknown;
  readonly etag: string | null;
}

/**
 * Typed client for the Azure API Management Global Policies API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listPolicies({ subscriptionId, resourceGroupName, serviceName });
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
    const origin = new URL(base).origin;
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

  /** Concrete collection path for the given service. */
  policiesPath(params: ServiceParams): string {
    return COLLECTION.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId"))
      .replace("{resourceGroupName}", segment(params.resourceGroupName, "resourceGroupName"))
      .replace("{serviceName}", serviceSegment(params.serviceName));
  }

  /** Concrete item path for the given service and policy identifier. */
  policyPath(params: PolicyParams): string {
    const policyId = params.policyId ?? "policy";
    if (policyId !== "policy") {
      throw new Error(`Invalid policyId: ${policyId}`);
    }
    return `${this.policiesPath(params)}/${segment(policyId, "policyId")}`;
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies` */
  async listPolicies(params: ListPoliciesParams, options: RequestOptions = {}): Promise<PolicyCollection> {
    const response = await this.request("GET", this.policiesPath(params), {}, options);
    return response.body as PolicyCollection;
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}` */
  async deletePolicy(params: DeletePolicyParams, options: RequestOptions = {}): Promise<void> {
    await this.request(
      "DELETE",
      this.policyPath(params),
      {},
      options,
      undefined,
      { "If-Match": params.ifMatch }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}` */
  async getPolicy(params: GetPolicyParams, options: RequestOptions = {}): Promise<PolicyResult> {
    const response = await this.request("GET", this.policyPath(params), { format: params.format }, options);
    return { policy: response.body as PolicyContract, etag: response.etag };
  }

  /** `HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}` */
  async getPolicyEntityTag(params: PolicyParams, options: RequestOptions = {}): Promise<EntityState> {
    const response = await this.request("HEAD", this.policyPath(params), {}, options);
    return { etag: response.etag };
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policies/{policyId}` */
  async createOrUpdatePolicy(
    params: CreateOrUpdatePolicyParams,
    options: RequestOptions = {}
  ): Promise<PolicyResult> {
    const headers: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      headers["If-Match"] = params.ifMatch;
    }
    const response = await this.request(
      "PUT",
      this.policyPath(params),
      {},
      options,
      params.body,
      headers
    );
    return { policy: response.body as PolicyContract, etag: response.etag };
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<RawResponse> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...query });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, body: parsed, etag: response.headers.get("ETag") };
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
