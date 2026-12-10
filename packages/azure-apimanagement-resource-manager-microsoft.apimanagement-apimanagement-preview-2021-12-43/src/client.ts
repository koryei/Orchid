/**
 * Zero-dependency TypeScript SDK for the Azure API Management Product
 * resource provider (`azure-apimanagement-resource-manager-...-preview-2021-12-43`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const PRODUCTS = `${SERVICE_BASE}/products`;
const PRODUCT = `${PRODUCTS}/{productId}`;
const PRODUCT_APIS = `${PRODUCT}/apis`;
const PRODUCT_API = `${PRODUCT_APIS}/{apiId}`;
const PRODUCT_GROUPS = `${PRODUCT}/groups`;
const PRODUCT_GROUP = `${PRODUCT_GROUPS}/{groupId}`;
const PRODUCT_SUBSCRIPTIONS = `${PRODUCT}/subscriptions`;
const PRODUCT_POLICIES = `${PRODUCT}/policies`;
const PRODUCT_POLICY = `${PRODUCT_POLICIES}/{policyId}`;
const PRODUCT_TAGS = `${PRODUCT}/tags`;
const PRODUCT_TAG = `${PRODUCT_TAGS}/{tagId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PRODUCTS, operationId: "Product_ListByService" },
  { method: "HEAD", path: PRODUCT, operationId: "Product_GetEntityTag" },
  { method: "GET", path: PRODUCT, operationId: "Product_Get" },
  { method: "PUT", path: PRODUCT, operationId: "Product_CreateOrUpdate" },
  { method: "PATCH", path: PRODUCT, operationId: "Product_Update" },
  { method: "DELETE", path: PRODUCT, operationId: "Product_Delete" },
  { method: "GET", path: PRODUCT_APIS, operationId: "ProductApi_ListByProduct" },
  { method: "HEAD", path: PRODUCT_API, operationId: "ProductApi_CheckEntityExists" },
  { method: "PUT", path: PRODUCT_API, operationId: "ProductApi_CreateOrUpdate" },
  { method: "DELETE", path: PRODUCT_API, operationId: "ProductApi_Delete" },
  { method: "GET", path: PRODUCT_GROUPS, operationId: "ProductGroup_ListByProduct" },
  { method: "HEAD", path: PRODUCT_GROUP, operationId: "ProductGroup_CheckEntityExists" },
  { method: "PUT", path: PRODUCT_GROUP, operationId: "ProductGroup_CreateOrUpdate" },
  { method: "DELETE", path: PRODUCT_GROUP, operationId: "ProductGroup_Delete" },
  { method: "GET", path: PRODUCT_SUBSCRIPTIONS, operationId: "ProductSubscriptions_List" },
  { method: "GET", path: PRODUCT_POLICIES, operationId: "ProductPolicy_ListByProduct" },
  { method: "HEAD", path: PRODUCT_POLICY, operationId: "ProductPolicy_GetEntityTag" },
  { method: "GET", path: PRODUCT_POLICY, operationId: "ProductPolicy_Get" },
  { method: "PUT", path: PRODUCT_POLICY, operationId: "ProductPolicy_CreateOrUpdate" },
  { method: "DELETE", path: PRODUCT_POLICY, operationId: "ProductPolicy_Delete" },
  { method: "GET", path: PRODUCT_TAGS, operationId: "Tag_ListByProduct" },
  { method: "HEAD", path: PRODUCT_TAG, operationId: "Tag_GetEntityStateByProduct" },
  { method: "GET", path: PRODUCT_TAG, operationId: "Tag_GetByProduct" },
  { method: "PUT", path: PRODUCT_TAG, operationId: "Tag_AssignToProduct" },
  { method: "DELETE", path: PRODUCT_TAG, operationId: "Tag_DetachFromProduct" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Product state. */
export type ProductState = "notPublished" | "published";

/** Policy export format. */
export type PolicyExportFormat = "xml" | "xml-link" | "rawxml" | "rawxml-link";

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Product entity contract. */
export interface ProductContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly displayName?: string;
    readonly description?: string;
    readonly terms?: string;
    readonly subscriptionRequired?: boolean;
    readonly approvalRequired?: boolean;
    readonly subscriptionsLimit?: number;
    readonly state?: ProductState;
  };
}

/** Product update parameters. */
export interface ProductUpdateParameters {
  readonly properties?: ProductContract["properties"];
}

/** Paged collection of products. */
export interface ProductCollection {
  readonly value?: readonly ProductContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** API entity contract. */
export interface ApiContract {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: {
    readonly displayName?: string;
    readonly description?: string;
    readonly path?: string;
    readonly serviceUrl?: string;
    readonly isCurrent?: boolean;
  };
}

/** Paged collection of APIs. */
export interface ApiCollection {
  readonly value?: readonly ApiContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Group entity contract. */
export interface GroupContract {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: {
    readonly displayName?: string;
    readonly description?: string;
    readonly type?: "custom" | "system" | "external";
  };
}

/** Paged collection of groups. */
export interface GroupCollection {
  readonly value?: readonly GroupContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Subscription entity contract. */
export interface SubscriptionContract {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: {
    readonly displayName?: string;
    readonly scope?: string;
    readonly ownerId?: string;
    readonly state?: "suspended" | "active" | "expired" | "submitted" | "rejected";
    readonly productId?: string;
  };
}

/** Paged collection of subscriptions. */
export interface SubscriptionCollection {
  readonly value?: readonly SubscriptionContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Policy entity contract. */
export interface PolicyContract {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: {
    readonly value?: string;
    readonly format?: PolicyExportFormat;
  };
}

/** Paged collection of policies. */
export interface PolicyCollection {
  readonly value?: readonly PolicyContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Tag entity contract. */
export interface TagContract {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: {
    readonly displayName?: string;
  };
}

/** Paged collection of tags. */
export interface TagCollection {
  readonly value?: readonly TagContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Result of a HEAD probe: the entity state version carried in the `ETag` header. */
export interface EntityState {
  readonly status: number;
  readonly etag: string | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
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
  signal?: AbortSignal;
  apiVersion?: string;
  ifMatch?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters for routes scoped to a single product. */
export interface ProductParams extends ServiceParams {
  productId: string;
}

/** Parameters for product/API association routes. */
export interface ProductApiParams extends ProductParams {
  apiId: string;
}

/** Parameters for product/group association routes. */
export interface ProductGroupParams extends ProductParams {
  groupId: string;
}

/** Parameters for product policy routes. */
export interface ProductPolicyParams extends ProductParams {
  policyId: string;
}

/** Parameters for product tag routes. */
export interface ProductTagParams extends ProductParams {
  tagId: string;
}

/** OData style listing query shared by the collection operations. */
export interface ListQuery {
  filter?: string;
  top?: number;
  skip?: number;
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
const DEFAULT_API_VERSION = "2021-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const PATH_KEYS = [
  "subscriptionId",
  "resourceGroupName",
  "serviceName",
  "productId",
  "apiId",
  "groupId",
  "policyId",
  "tagId",
] as const;

type PathKey = (typeof PATH_KEYS)[number];
type PathSource = Partial<Record<PathKey, PathValue>>;
type PathParams = Record<string, PathValue>;
type QuerySource = Record<string, QueryValue>;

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

function pickPath(source: PathSource): PathParams {
  const out: PathParams = {};
  for (const key of PATH_KEYS) {
    const value = source[key];
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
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
 * Typed client for the Azure API Management Product resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const products = await client.productListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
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
    pathParams: PathParams = {},
    query: QuerySource = {}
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

  /** `GET .../products` — lists a collection of products in the service instance. */
  async productListByService(
    params: ServiceParams & ListQuery & { expandGroups?: boolean; tags?: string },
    options: RequestOptions = {}
  ): Promise<ProductCollection> {
    return this.request<ProductCollection>("GET", PRODUCTS, params, {
      "$filter": params.filter,
      "$top": params.top,
      "$skip": params.skip,
      expandGroups: params.expandGroups,
      tags: params.tags,
    }, options);
  }

  /** `HEAD .../products/{productId}` — gets the entity state (Etag) version of the product. */
  async productGetEntityTag(params: ProductParams, options: RequestOptions = {}): Promise<EntityState> {
    return this.head(PRODUCT, params, options);
  }

  /** `GET .../products/{productId}` — gets the details of the product. */
  async productGet(params: ProductParams, options: RequestOptions = {}): Promise<ProductContract> {
    return this.request<ProductContract>("GET", PRODUCT, params, {}, options);
  }

  /** `PUT .../products/{productId}` — creates or updates a product. */
  async productCreateOrUpdate(
    params: ProductParams,
    body: ProductContract,
    options: RequestOptions = {}
  ): Promise<ProductContract> {
    return this.request<ProductContract>("PUT", PRODUCT, params, {}, options, body);
  }

  /** `PATCH .../products/{productId}` — updates existing product details. */
  async productUpdate(
    params: ProductParams,
    body: ProductUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ProductContract> {
    return this.request<ProductContract>("PATCH", PRODUCT, params, {}, options, body);
  }

  /** `DELETE .../products/{productId}` — deletes a product. */
  async productDelete(
    params: ProductParams & { deleteSubscriptions?: boolean },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", PRODUCT, params, {
      deleteSubscriptions: params.deleteSubscriptions,
    }, options);
  }

  /** `GET .../products/{productId}/apis` — lists the APIs associated with a product. */
  async productApiListByProduct(
    params: ProductParams & ListQuery,
    options: RequestOptions = {}
  ): Promise<ApiCollection> {
    return this.request<ApiCollection>("GET", PRODUCT_APIS, params, {
      "$filter": params.filter,
      "$top": params.top,
      "$skip": params.skip,
    }, options);
  }

  /** `HEAD .../products/{productId}/apis/{apiId}` — checks the API is associated with the product. */
  async productApiCheckEntityExists(
    params: ProductApiParams,
    options: RequestOptions = {}
  ): Promise<EntityState> {
    return this.head(PRODUCT_API, params, options);
  }

  /** `PUT .../products/{productId}/apis/{apiId}` — adds an API to the product. */
  async productApiCreateOrUpdate(
    params: ProductApiParams,
    options: RequestOptions = {}
  ): Promise<ApiContract> {
    return this.request<ApiContract>("PUT", PRODUCT_API, params, {}, options);
  }

  /** `DELETE .../products/{productId}/apis/{apiId}` — deletes an API from the product. */
  async productApiDelete(params: ProductApiParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", PRODUCT_API, params, {}, options);
  }

  /** `GET .../products/{productId}/groups` — lists the groups associated with a product. */
  async productGroupListByProduct(
    params: ProductParams & ListQuery,
    options: RequestOptions = {}
  ): Promise<GroupCollection> {
    return this.request<GroupCollection>("GET", PRODUCT_GROUPS, params, {
      "$filter": params.filter,
      "$top": params.top,
      "$skip": params.skip,
    }, options);
  }

  /** `HEAD .../products/{productId}/groups/{groupId}` — checks the group is associated with the product. */
  async productGroupCheckEntityExists(
    params: ProductGroupParams,
    options: RequestOptions = {}
  ): Promise<EntityState> {
    return this.head(PRODUCT_GROUP, params, options);
  }

  /** `PUT .../products/{productId}/groups/{groupId}` — associates a group with the product. */
  async productGroupCreateOrUpdate(
    params: ProductGroupParams,
    options: RequestOptions = {}
  ): Promise<GroupContract> {
    return this.request<GroupContract>("PUT", PRODUCT_GROUP, params, {}, options);
  }

  /** `DELETE .../products/{productId}/groups/{groupId}` — removes the group association. */
  async productGroupDelete(params: ProductGroupParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", PRODUCT_GROUP, params, {}, options);
  }

  /** `GET .../products/{productId}/subscriptions` — lists subscriptions to the product. */
  async productSubscriptionsList(
    params: ProductParams & ListQuery,
    options: RequestOptions = {}
  ): Promise<SubscriptionCollection> {
    return this.request<SubscriptionCollection>("GET", PRODUCT_SUBSCRIPTIONS, params, {
      "$filter": params.filter,
      "$top": params.top,
      "$skip": params.skip,
    }, options);
  }

  /** `GET .../products/{productId}/policies` — gets the policy configuration at the product level. */
  async productPolicyListByProduct(
    params: ProductParams,
    options: RequestOptions = {}
  ): Promise<PolicyCollection> {
    return this.request<PolicyCollection>("GET", PRODUCT_POLICIES, params, {}, options);
  }

  /** `HEAD .../products/{productId}/policies/{policyId}` — gets the ETag of the product policy. */
  async productPolicyGetEntityTag(
    params: ProductPolicyParams,
    options: RequestOptions = {}
  ): Promise<EntityState> {
    return this.head(PRODUCT_POLICY, params, options);
  }

  /** `GET .../products/{productId}/policies/{policyId}` — gets the product policy configuration. */
  async productPolicyGet(
    params: ProductPolicyParams & { format?: PolicyExportFormat },
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.request<PolicyContract>("GET", PRODUCT_POLICY, params, {
      format: params.format,
    }, options);
  }

  /** `PUT .../products/{productId}/policies/{policyId}` — creates or updates the product policy. */
  async productPolicyCreateOrUpdate(
    params: ProductPolicyParams,
    body: PolicyContract,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.request<PolicyContract>("PUT", PRODUCT_POLICY, params, {}, options, body);
  }

  /** `DELETE .../products/{productId}/policies/{policyId}` — deletes the product policy. */
  async productPolicyDelete(
    params: ProductPolicyParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", PRODUCT_POLICY, params, {}, options);
  }

  /** `GET .../products/{productId}/tags` — lists all tags associated with the product. */
  async tagListByProduct(
    params: ProductParams & ListQuery,
    options: RequestOptions = {}
  ): Promise<TagCollection> {
    return this.request<TagCollection>("GET", PRODUCT_TAGS, params, {
      "$filter": params.filter,
      "$top": params.top,
      "$skip": params.skip,
    }, options);
  }

  /** `HEAD .../products/{productId}/tags/{tagId}` — gets the entity state version of the tag. */
  async tagGetEntityStateByProduct(
    params: ProductTagParams,
    options: RequestOptions = {}
  ): Promise<EntityState> {
    return this.head(PRODUCT_TAG, params, options);
  }

  /** `GET .../products/{productId}/tags/{tagId}` — gets the tag associated with the product. */
  async tagGetByProduct(params: ProductTagParams, options: RequestOptions = {}): Promise<TagContract> {
    return this.request<TagContract>("GET", PRODUCT_TAG, params, {}, options);
  }

  /** `PUT .../products/{productId}/tags/{tagId}` — assigns the tag to the product. */
  async tagAssignToProduct(params: ProductTagParams, options: RequestOptions = {}): Promise<TagContract> {
    return this.request<TagContract>("PUT", PRODUCT_TAG, params, {}, options);
  }

  /** `DELETE .../products/{productId}/tags/{tagId}` — detaches the tag from the product. */
  async tagDetachFromProduct(params: ProductTagParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", PRODUCT_TAG, params, {}, options);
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
    pathParams: PathSource,
    query: QuerySource,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const result = await this.execute(method, pathTemplate, pathParams, query, options, body);
    return parseBody(result.text, true, result.status) as T;
  }

  private async head(
    pathTemplate: string,
    pathParams: PathSource,
    options: RequestOptions
  ): Promise<EntityState> {
    const result = await this.execute("HEAD", pathTemplate, pathParams, {}, options);
    return { status: result.status, etag: result.etag };
  }

  private async execute(
    method: string,
    pathTemplate: string,
    pathParams: PathSource,
    query: QuerySource,
    options: RequestOptions,
    body?: unknown
  ): Promise<{ status: number; etag: string | null; text: string }> {
    const url = this.buildUrl(pathTemplate, pickPath(pathParams), {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    let attempt = 0;

    for (;;) {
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
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        const payload = body === undefined ? undefined : JSON.stringify(body);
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

        if (response.ok) {
          return { status: response.status, etag: response.headers.get("ETag"), text };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parseBody(text, false, response.status)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.baseDelayMs * attempt);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * attempt;
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
