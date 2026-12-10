/**
 * Zero-dependency TypeScript SDK for the Azure API Management data-plane
 * "ApiManagement" API (2017-03-01 preview).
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
  { method: "GET", path: "/policies", operationId: "Policy_List" },
  { method: "GET", path: "/policies/{policyId}", operationId: "Policy_Get" },
  { method: "PUT", path: "/policies/{policyId}", operationId: "Policy_CreateOrUpdate" },
  { method: "DELETE", path: "/policies/{policyId}", operationId: "Policy_Delete" },
  { method: "GET", path: "/policySnippets", operationId: "PolicySnippets_List" },
  { method: "GET", path: "/regions", operationId: "Regions_List" },
];

/** Default API version of the OpenAPI document. */
export const DEFAULT_API_VERSION = "2017-03-01";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Policy scope filter, mirrors the `PolicyScopeContract` enum. */
export type PolicyScope = "Tenant" | "Product" | "Api" | "Operation" | "All";

/** Policy contract properties. */
export interface PolicyContract {
  readonly id?: string;
  readonly policyContent: string;
}

/** Paged collection of policy contracts. */
export interface PolicyCollection {
  readonly value?: readonly PolicyContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Policy snippet contract. */
export interface PolicySnippetContract {
  readonly name?: string;
  readonly content?: string;
  readonly toolTip?: string;
  readonly scope?: number;
}

/** Collection of policy snippets. */
export interface PolicySnippetsCollection {
  readonly value?: readonly PolicySnippetContract[];
}

/** Region profile. */
export interface RegionContract {
  readonly name?: string;
  readonly isMasterRegion?: boolean;
  readonly isDeleted?: boolean;
}

/** Lists Regions operation response details. */
export interface RegionListResult {
  readonly value?: readonly RegionContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Property-level error contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
  readonly details?: readonly ErrorFieldContract[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2017-03-01`). */
  apiVersion?: string;
  /** Credential sent in the `Authorization` header (the spec's `apim_key`). */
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

/** Parameters shared by the policy listing operations. */
export interface ScopeQueryParams {
  /** Policy scope. */
  readonly scope?: PolicyScope;
}

/** Parameters of `Policy_Get`. */
export interface GetPolicyParams {
  /** The identifier of the Policy. */
  readonly policyId: string;
}

/** Parameters of `Policy_CreateOrUpdate`. */
export interface CreateOrUpdatePolicyParams extends GetPolicyParams {
  /** The policy contents to apply. */
  readonly body: PolicyContract;
}

/** Parameters of `Policy_Delete`. */
export interface DeletePolicyParams extends GetPolicyParams {
  /** Entity state (Etag) of the policy; `*` applies unconditionally. */
  readonly ifMatch: string;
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

const DEFAULT_BASE_URL = "https://azure.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const POLICY_SCOPES: readonly PolicyScope[] = ["Tenant", "Product", "Api", "Operation", "All"];

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePath(value: string): string {
  if (/[?#\\]/.test(value) || value.includes("..") || /\s/.test(value)) {
    throw new Error(`Unsafe path segment: ${value}`);
  }
  return value;
}

function assertPolicyId(policyId: string): string {
  if (policyId.trim().length === 0) {
    throw new Error("Invalid policyId: must be non-empty");
  }
  return encodeURIComponent(policyId);
}

function assertScope(scope: PolicyScope | undefined): PolicyScope | undefined {
  if (scope !== undefined && !POLICY_SCOPES.includes(scope)) {
    throw new Error(`Invalid scope: ${scope}`);
  }
  return scope;
}

function assertIfMatch(ifMatch: string): string {
  if (ifMatch.trim().length === 0) {
    throw new Error("Invalid If-Match: must be non-empty");
  }
  return ifMatch;
}

function assertPolicyContent(body: PolicyContract): PolicyContract {
  if (typeof body.policyContent !== "string" || body.policyContent.trim().length === 0) {
    throw new Error("Invalid policyContent: must be a non-empty string");
  }
  return body;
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
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure API Management data-plane API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: key });
 * const policies = await client.listPolicies({ scope: "Tenant" });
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
    const url = new URL(`${base}${sanitizePath(path.startsWith("/") ? path : `/${path}`)}`);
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

  /** `GET /policies` */
  async listPolicies(params: ScopeQueryParams = {}, options: RequestOptions = {}): Promise<PolicyCollection> {
    const scope = assertScope(params.scope);
    return this.request<PolicyCollection>("GET", "/policies", { scope }, options);
  }

  /** `GET /policies/{policyId}` */
  async getPolicy(params: GetPolicyParams, options: RequestOptions = {}): Promise<PolicyContract> {
    const path = `/policies/${assertPolicyId(params.policyId)}`;
    return this.request<PolicyContract>("GET", path, {}, options);
  }

  /** `PUT /policies/{policyId}` */
  async createOrUpdatePolicy(
    params: CreateOrUpdatePolicyParams,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    const path = `/policies/${assertPolicyId(params.policyId)}`;
    return this.request<PolicyContract>("PUT", path, {}, options, assertPolicyContent(params.body));
  }

  /** `DELETE /policies/{policyId}` */
  async deletePolicy(params: DeletePolicyParams, options: RequestOptions = {}): Promise<void> {
    const path = `/policies/${assertPolicyId(params.policyId)}`;
    await this.request<undefined>("DELETE", path, {}, options, undefined, {
      "If-Match": assertIfMatch(params.ifMatch),
    });
  }

  /** `GET /policySnippets` */
  async listPolicySnippets(
    params: ScopeQueryParams = {},
    options: RequestOptions = {}
  ): Promise<PolicySnippetsCollection> {
    const scope = assertScope(params.scope);
    return this.request<PolicySnippetsCollection>("GET", "/policySnippets", { scope }, options);
  }

  /** `GET /regions` */
  async listRegions(options: RequestOptions = {}): Promise<RegionListResult> {
    return this.request<RegionListResult>("GET", "/regions", {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": options.apiVersion ?? this.apiVersion });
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
          headers.set("Authorization", sanitizeHeaderValue(this.accessToken));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok, response.status);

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
