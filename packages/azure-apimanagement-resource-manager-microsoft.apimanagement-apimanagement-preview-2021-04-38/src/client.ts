/**
 * Zero-dependency TypeScript SDK for the Azure API Management Product API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-38`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PRODUCTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products";
const PRODUCT = `${PRODUCTS}/{productId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PRODUCTS, operationId: "Product_ListByService" },
  { method: "HEAD", path: PRODUCT, operationId: "Product_GetEntityTag" },
  { method: "GET", path: PRODUCT, operationId: "Product_Get" },
  { method: "PUT", path: PRODUCT, operationId: "Product_CreateOrUpdate" },
  { method: "PATCH", path: PRODUCT, operationId: "Product_Update" },
  { method: "DELETE", path: PRODUCT, operationId: "Product_Delete" },
  { method: "GET", path: `${PRODUCT}/apis`, operationId: "ProductApi_ListByProduct" },
  { method: "HEAD", path: `${PRODUCT}/apis/{apiId}`, operationId: "ProductApi_CheckEntityExists" },
  { method: "PUT", path: `${PRODUCT}/apis/{apiId}`, operationId: "ProductApi_CreateOrUpdate" },
  { method: "DELETE", path: `${PRODUCT}/apis/{apiId}`, operationId: "ProductApi_Delete" },
  { method: "GET", path: `${PRODUCT}/groups`, operationId: "ProductGroup_ListByProduct" },
  { method: "HEAD", path: `${PRODUCT}/groups/{groupId}`, operationId: "ProductGroup_CheckEntityExists" },
  { method: "PUT", path: `${PRODUCT}/groups/{groupId}`, operationId: "ProductGroup_CreateOrUpdate" },
  { method: "DELETE", path: `${PRODUCT}/groups/{groupId}`, operationId: "ProductGroup_Delete" },
  { method: "GET", path: `${PRODUCT}/subscriptions`, operationId: "ProductSubscriptions_List" },
  { method: "GET", path: `${PRODUCT}/policies`, operationId: "ProductPolicy_ListByProduct" },
  { method: "HEAD", path: `${PRODUCT}/policies/{policyId}`, operationId: "ProductPolicy_GetEntityTag" },
  { method: "GET", path: `${PRODUCT}/policies/{policyId}`, operationId: "ProductPolicy_Get" },
  { method: "PUT", path: `${PRODUCT}/policies/{policyId}`, operationId: "ProductPolicy_CreateOrUpdate" },
  { method: "DELETE", path: `${PRODUCT}/policies/{policyId}`, operationId: "ProductPolicy_Delete" },
  { method: "GET", path: `${PRODUCT}/tags`, operationId: "Tag_ListByProduct" },
  { method: "HEAD", path: `${PRODUCT}/tags/{tagId}`, operationId: "Tag_GetEntityStateByProduct" },
  { method: "GET", path: `${PRODUCT}/tags/{tagId}`, operationId: "Tag_GetByProduct" },
  { method: "PUT", path: `${PRODUCT}/tags/{tagId}`, operationId: "Tag_AssignToProduct" },
  { method: "DELETE", path: `${PRODUCT}/tags/{tagId}`, operationId: "Tag_DetachFromProduct" },
];

/** Default API version sent as the `api-version` query parameter. */
export const DEFAULT_API_VERSION = "2021-04-01-preview";
/** Default management-plane origin from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameter bag. */
export type Query = Record<string, QueryValue>;

/** JSON object accepted as a request payload. */
export type RequestBody = Record<string, unknown>;

/** Path parameters shared by every operation of this API. */
export interface CallParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  productId?: string;
  apiId?: string;
  groupId?: string;
  policyId?: string;
  tagId?: string;
}

/** Query parameters accepted by list operations. */
export type ListQuery = {
  $filter?: string;
  $top?: number;
  $skip?: number;
  tags?: string;
  expandGroups?: boolean;
};

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** `If-Match` header value for conditional writes. */
  ifMatch?: string;
  /** `If-None-Match` header value for conditional reads. */
  ifNoneMatch?: string;
  /** Overrides the client API version. */
  apiVersion?: string;
}

/** Entity tag returned by every `HEAD` operation. */
export interface EntityTag {
  readonly status: number;
  readonly etag: string | null;
}

/** Constructor options for {@link ApiManagementClient}. */
export interface ClientOptions {
  /** Management-plane origin, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Bearer token (Azure Active Directory OAuth2 `user_impersonation`). */
  accessToken?: string;
  /** Default `api-version` query value. */
  apiVersion?: string;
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
const PATH_PARAM = /\{(\w+)\}/g;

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

function fillPath(template: string, params: CallParams): string {
  const values: Record<string, string | undefined> = {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
    productId: params.productId,
    apiId: params.apiId,
    groupId: params.groupId,
    policyId: params.policyId,
    tagId: params.tagId,
  };
  return template.replace(PATH_PARAM, (_match: string, key: string): string => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure API Management product surface.
 *
 * @example
 * const client = new ApiManagementClient({ accessToken: token });
 * const products = await client.listProducts({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class ApiManagementClient {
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
  buildUrl(template: string, params: CallParams, query: Query = {}, apiVersion?: string): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${fillPath(template, params)}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    url.searchParams.set("api-version", apiVersion ?? this.apiVersion);
    return url;
  }

  /** `GET {products}` (Product_ListByService). */
  listProducts(params: CallParams, query: ListQuery = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", PRODUCTS, params, { query, options });
  }

  /** `HEAD {product}` (Product_GetEntityTag). */
  getProductEntityTag(params: CallParams, options: RequestOptions = {}): Promise<EntityTag> {
    return this.requestEntityTag(PRODUCT, params, options);
  }

  /** `GET {product}` (Product_Get). */
  getProduct(params: CallParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", PRODUCT, params, { options });
  }

  /** `PUT {product}` (Product_CreateOrUpdate). */
  createOrUpdateProduct(
    params: CallParams,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PUT", PRODUCT, params, { body, options });
  }

  /** `PATCH {product}` (Product_Update). */
  updateProduct(params: CallParams, body: RequestBody, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PATCH", PRODUCT, params, { body, options });
  }

  /** `DELETE {product}` (Product_Delete). */
  deleteProduct(
    params: CallParams,
    query: { deleteSubscriptions?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("DELETE", PRODUCT, params, { query, options });
  }

  /** `GET {product}/apis` (ProductApi_ListByProduct). */
  listProductApis(params: CallParams, query: ListQuery = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `${PRODUCT}/apis`, params, { query, options });
  }

  /** `HEAD {product}/apis/{apiId}` (ProductApi_CheckEntityExists). */
  checkProductApiExists(params: CallParams, options: RequestOptions = {}): Promise<EntityTag> {
    return this.requestEntityTag(`${PRODUCT}/apis/{apiId}`, params, options);
  }

  /** `PUT {product}/apis/{apiId}` (ProductApi_CreateOrUpdate). */
  addApiToProduct(params: CallParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PUT", `${PRODUCT}/apis/{apiId}`, params, { options });
  }

  /** `DELETE {product}/apis/{apiId}` (ProductApi_Delete). */
  deleteApiFromProduct(params: CallParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", `${PRODUCT}/apis/{apiId}`, params, { options });
  }

  /** `GET {product}/groups` (ProductGroup_ListByProduct). */
  listProductGroups(params: CallParams, query: ListQuery = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `${PRODUCT}/groups`, params, { query, options });
  }

  /** `HEAD {product}/groups/{groupId}` (ProductGroup_CheckEntityExists). */
  checkProductGroupExists(params: CallParams, options: RequestOptions = {}): Promise<EntityTag> {
    return this.requestEntityTag(`${PRODUCT}/groups/{groupId}`, params, options);
  }

  /** `PUT {product}/groups/{groupId}` (ProductGroup_CreateOrUpdate). */
  addGroupToProduct(params: CallParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PUT", `${PRODUCT}/groups/{groupId}`, params, { options });
  }

  /** `DELETE {product}/groups/{groupId}` (ProductGroup_Delete). */
  deleteGroupFromProduct(params: CallParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", `${PRODUCT}/groups/{groupId}`, params, { options });
  }

  /** `GET {product}/subscriptions` (ProductSubscriptions_List). */
  listProductSubscriptions(
    params: CallParams,
    query: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", `${PRODUCT}/subscriptions`, params, { query, options });
  }

  /** `GET {product}/policies` (ProductPolicy_ListByProduct). */
  listProductPolicies(params: CallParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `${PRODUCT}/policies`, params, { options });
  }

  /** `HEAD {product}/policies/{policyId}` (ProductPolicy_GetEntityTag). */
  getProductPolicyEntityTag(params: CallParams, options: RequestOptions = {}): Promise<EntityTag> {
    return this.requestEntityTag(`${PRODUCT}/policies/{policyId}`, params, options);
  }

  /** `GET {product}/policies/{policyId}` (ProductPolicy_Get). */
  getProductPolicy(
    params: CallParams,
    query: { format?: string } = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", `${PRODUCT}/policies/{policyId}`, params, { query, options });
  }

  /** `PUT {product}/policies/{policyId}` (ProductPolicy_CreateOrUpdate). */
  createOrUpdateProductPolicy(
    params: CallParams,
    body: RequestBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("PUT", `${PRODUCT}/policies/{policyId}`, params, { body, options });
  }

  /** `DELETE {product}/policies/{policyId}` (ProductPolicy_Delete). */
  deleteProductPolicy(params: CallParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", `${PRODUCT}/policies/{policyId}`, params, { options });
  }

  /** `GET {product}/tags` (Tag_ListByProduct). */
  listProductTags(params: CallParams, query: ListQuery = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `${PRODUCT}/tags`, params, { query, options });
  }

  /** `HEAD {product}/tags/{tagId}` (Tag_GetEntityStateByProduct). */
  getProductTagEntityTag(params: CallParams, options: RequestOptions = {}): Promise<EntityTag> {
    return this.requestEntityTag(`${PRODUCT}/tags/{tagId}`, params, options);
  }

  /** `GET {product}/tags/{tagId}` (Tag_GetByProduct). */
  getProductTag(params: CallParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `${PRODUCT}/tags/{tagId}`, params, { options });
  }

  /** `PUT {product}/tags/{tagId}` (Tag_AssignToProduct). */
  assignTagToProduct(params: CallParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("PUT", `${PRODUCT}/tags/{tagId}`, params, { options });
  }

  /** `DELETE {product}/tags/{tagId}` (Tag_DetachFromProduct). */
  detachTagFromProduct(params: CallParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", `${PRODUCT}/tags/{tagId}`, params, { options });
  }

  private async requestEntityTag(
    template: string,
    params: CallParams,
    options: RequestOptions
  ): Promise<EntityTag> {
    const url = this.buildUrl(template, params, {}, options.apiVersion);
    const response = await this.send("HEAD", url, undefined, options);
    return { status: response.status, etag: response.headers.get("ETag") };
  }

  private async request<T>(
    method: string,
    template: string,
    params: CallParams,
    call: {
      query?: Query;
      body?: RequestBody;
      options?: RequestOptions;
    }
  ): Promise<T> {
    const options = call.options ?? {};
    const url = this.buildUrl(template, params, call.query ?? {}, options.apiVersion);
    const response = await this.send(method, url, call.body, options);
    const text = await response.text();
    return parseBody(text, response.ok, response.status) as T;
  }

  private async send(
    method: string,
    url: URL,
    body: RequestBody | undefined,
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        if (options.ifNoneMatch !== undefined) {
          headers.set("If-None-Match", sanitizeHeaderValue(options.ifNoneMatch));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok || !RETRYABLE_STATUS.has(response.status) || attempt === this.maxRetries) {
          if (!response.ok) {
            const text = await response.text();
            throw new ApiError(
              `HTTP ${response.status} for ${method} ${url.pathname}`,
              response.status,
              parseBody(text, false, response.status)
            );
          }
          return response;
        }
        await sleep(this.retryDelay(response, attempt));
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

/** Convenience factory mirroring `new ApiManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
