/**
 * Zero-dependency TypeScript SDK for the Azure API Management policy fragment
 * resource manager API (`2021-12-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyFragments";

const FRAGMENT_PATH = `${SERVICE_ROOT}/{id}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVICE_ROOT, operationId: "PolicyFragment_ListByService" },
  { method: "HEAD", path: FRAGMENT_PATH, operationId: "PolicyFragment_GetEntityTag" },
  { method: "GET", path: FRAGMENT_PATH, operationId: "PolicyFragment_Get" },
  { method: "PUT", path: FRAGMENT_PATH, operationId: "PolicyFragment_CreateOrUpdate" },
  { method: "DELETE", path: FRAGMENT_PATH, operationId: "PolicyFragment_Delete" },
  { method: "POST", path: `${FRAGMENT_PATH}/listReferences`, operationId: "PolicyFragment_ListReferences" },
];

/** The API version this SDK targets. */
export const API_VERSION = "2021-12-01-preview";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Scope identifying a policy fragment inside an API Management service. */
export interface FragmentScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Scope plus the fragment resource id. */
export interface FragmentRef extends FragmentScope {
  readonly id: string;
}

/** OData paging options shared by the list operations. */
export interface PagingParams {
  readonly top?: number;
  readonly skip?: number;
}

/** Parameters of `PolicyFragment_ListByService`. */
export interface ListByServiceParams extends FragmentScope, PagingParams {
  readonly filter?: string;
  readonly orderby?: string;
}

/** Parameters of `PolicyFragment_Get`. */
export interface GetParams extends FragmentRef {
  /** `Content-Type` used when serializing the returned policy fragment. */
  readonly format?: "xml" | "rawxml" | "rawxml-link";
}

/** Parameters of `PolicyFragment_CreateOrUpdate`. */
export interface CreateOrUpdateParams extends FragmentRef {
  readonly fragment: PolicyFragmentContract;
  readonly ifMatch?: string;
}

/** Parameters of `PolicyFragment_Delete`. */
export interface DeleteParams extends FragmentRef {
  readonly ifMatch: string;
}

/** Parameters of `PolicyFragment_ListReferences`. */
export interface ListReferencesParams extends FragmentRef, PagingParams {}

/** Policy fragment payload. */
export interface PolicyFragmentContract {
  readonly properties: {
    readonly description?: string;
    readonly value: string;
    readonly format?: "xml" | "rawxml" | "rawxml-link";
    readonly provisioningState?: string;
  };
}

/** Policy fragment as returned by the service. */
export interface PolicyFragmentResponse extends PolicyFragmentContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
}

/** Paged collection of policy fragments. */
export interface PolicyFragmentCollection {
  readonly value: readonly PolicyFragmentResponse[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Paged collection of resources referencing a policy fragment. */
export interface ResourceCollection {
  readonly value: readonly { readonly id?: string }[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used when a call does not provide one. */
  subscriptionId?: string;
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
  readonly signal?: AbortSignal;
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

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure API Management policy fragment API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const fragments = await client.listByService({ resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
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

  /** Expand `{name}` placeholders of an endpoint path. */
  private expand(path: string, params: Record<string, string>): string {
    return path.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeSegment(value);
    });
  }

  private scopeParams(scope: FragmentScope): Record<string, string> {
    const subscriptionId = scope.subscriptionId.length > 0 ? scope.subscriptionId : this.subscriptionId ?? "";
    return {
      subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
    };
  }

  /** `GET /policyFragments` — list every policy fragment of a service. */
  async listByService(
    params: ListByServiceParams,
    options: RequestOptions = {}
  ): Promise<PolicyFragmentCollection> {
    const path = this.expand(SERVICE_ROOT, this.scopeParams(params));
    return this.request<PolicyFragmentCollection>(
      "GET",
      path,
      { "$filter": params.filter, "$orderby": params.orderby, "$top": params.top, "$skip": params.skip },
      undefined,
      options
    );
  }

  /** `HEAD /policyFragments/{id}` — read the current `ETag` of a fragment. */
  async getEntityTag(params: FragmentRef, options: RequestOptions = {}): Promise<string> {
    const path = this.expand(FRAGMENT_PATH, { ...this.scopeParams(params), id: params.id });
    const response = await this.requestRaw("HEAD", path, {}, undefined, options);
    return response.headers.get("ETag") ?? "";
  }

  /** `GET /policyFragments/{id}` — read a single fragment. */
  async get(params: GetParams, options: RequestOptions = {}): Promise<PolicyFragmentResponse> {
    const path = this.expand(FRAGMENT_PATH, { ...this.scopeParams(params), id: params.id });
    return this.request<PolicyFragmentResponse>(
      "GET",
      path,
      { format: params.format },
      undefined,
      options
    );
  }

  /** `PUT /policyFragments/{id}` — create or update a fragment. */
  async createOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<PolicyFragmentResponse> {
    const path = this.expand(FRAGMENT_PATH, { ...this.scopeParams(params), id: params.id });
    return this.request<PolicyFragmentResponse>(
      "PUT",
      path,
      {},
      params.fragment,
      options,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  /** `DELETE /policyFragments/{id}` — remove a fragment. */
  async delete(params: DeleteParams, options: RequestOptions = {}): Promise<void> {
    const path = this.expand(FRAGMENT_PATH, { ...this.scopeParams(params), id: params.id });
    await this.requestRaw("DELETE", path, {}, undefined, options, { "If-Match": params.ifMatch });
  }

  /** `POST /policyFragments/{id}/listReferences` — policies referencing a fragment. */
  async listReferences(
    params: ListReferencesParams,
    options: RequestOptions = {}
  ): Promise<ResourceCollection> {
    const path = this.expand(`${FRAGMENT_PATH}/listReferences`, {
      ...this.scopeParams(params),
      id: params.id,
    });
    return this.request<ResourceCollection>(
      "POST",
      path,
      { "$top": params.top, "$skip": params.skip },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const response = await this.requestRaw(method, path, query, body, options, extraHeaders);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async requestRaw(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<Response> {
    const url = this.buildUrl(path, { "api-version": API_VERSION, ...query });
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
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseBody(text, false);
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
