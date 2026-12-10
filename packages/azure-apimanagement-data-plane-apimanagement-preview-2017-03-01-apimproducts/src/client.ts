/**
 * Zero-dependency TypeScript SDK for the Azure API Management Product entity
 * service (`azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimproducts`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PRODUCTS_PATH = "/products";
const PRODUCT_PATH = `${PRODUCTS_PATH}/{productId}`;
const PRODUCT_APIS_PATH = `${PRODUCT_PATH}/apis`;
const PRODUCT_API_PATH = `${PRODUCT_APIS_PATH}/{apiId}`;
const PRODUCT_GROUPS_PATH = `${PRODUCT_PATH}/groups`;
const PRODUCT_GROUP_PATH = `${PRODUCT_GROUPS_PATH}/{groupId}`;
const PRODUCT_POLICIES_PATH = `${PRODUCT_PATH}/policies`;
const PRODUCT_POLICY_PATH = `${PRODUCT_POLICIES_PATH}/{policyId}`;
const PRODUCT_SUBSCRIPTIONS_PATH = `${PRODUCT_PATH}/subscriptions`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PRODUCTS_PATH, operationId: "Product_List" },
  { method: "DELETE", path: PRODUCT_PATH, operationId: "Product_Delete" },
  { method: "GET", path: PRODUCT_PATH, operationId: "Product_Get" },
  { method: "PATCH", path: PRODUCT_PATH, operationId: "Product_Update" },
  { method: "PUT", path: PRODUCT_PATH, operationId: "Product_CreateOrUpdate" },
  { method: "GET", path: PRODUCT_APIS_PATH, operationId: "ProductApi_ListByProduct" },
  { method: "DELETE", path: PRODUCT_API_PATH, operationId: "ProductApi_Delete" },
  { method: "PUT", path: PRODUCT_API_PATH, operationId: "ProductApi_CreateOrUpdate" },
  { method: "GET", path: PRODUCT_GROUPS_PATH, operationId: "ProductGroup_ListByProduct" },
  { method: "DELETE", path: PRODUCT_GROUP_PATH, operationId: "ProductGroup_Delete" },
  { method: "PUT", path: PRODUCT_GROUP_PATH, operationId: "ProductGroup_CreateOrUpdate" },
  { method: "GET", path: PRODUCT_POLICIES_PATH, operationId: "ProductPolicy_ListByProduct" },
  { method: "DELETE", path: PRODUCT_POLICY_PATH, operationId: "ProductPolicy_Delete" },
  { method: "GET", path: PRODUCT_POLICY_PATH, operationId: "ProductPolicy_Get" },
  { method: "PUT", path: PRODUCT_POLICY_PATH, operationId: "ProductPolicy_CreateOrUpdate" },
  { method: "GET", path: PRODUCT_SUBSCRIPTIONS_PATH, operationId: "ProductSubscriptions_List" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Product publication state. */
export type ProductState = "notPublished" | "published";

/** Product entity base parameters. */
export interface ProductEntityBaseParameters {
  readonly approvalRequired?: boolean;
  readonly description?: string;
  readonly state?: ProductState;
  readonly subscriptionRequired?: boolean;
  readonly subscriptionsLimit?: number;
  readonly terms?: string;
}

/** Product details. */
export interface ProductContract extends ProductEntityBaseParameters {
  readonly id?: string;
  readonly name: string;
}

/** Parameters supplied to the Update Product operation. */
export interface ProductUpdateParameters extends ProductEntityBaseParameters {
  readonly name?: string;
}

/** Paged Products list representation. */
export interface ProductCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly ProductContract[];
}

/** API entity base contract details. */
export interface ApiEntityBaseContract {
  readonly apiRevision?: string;
  readonly description?: string;
  readonly isCurrent?: boolean;
  readonly isOnline?: boolean;
  readonly type?: "http" | "soap";
}

/** API contract details. */
export interface ApiContract extends ApiEntityBaseContract {
  readonly id?: string;
  readonly name?: string;
  readonly path: string;
  readonly protocols?: readonly ("http" | "https")[];
  readonly serviceUrl?: string;
}

/** Paged Api list representation. */
export interface ApiCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly ApiContract[];
}

/** Group type. */
export type GroupType = "custom" | "system" | "external";

/** Developer group. */
export interface GroupContract {
  readonly builtIn?: boolean;
  readonly description?: string;
  readonly externalId?: string;
  readonly id?: string;
  readonly name: string;
  readonly type?: GroupType;
}

/** Paged Group list representation. */
export interface GroupCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly GroupContract[];
}

/** Policy contract properties. */
export interface PolicyContract {
  readonly id?: string;
  readonly policyContent: string;
}

/** The response of the list policy operation. */
export interface PolicyCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly PolicyContract[];
}

/** Subscription state. */
export type SubscriptionState = "suspended" | "active" | "expired" | "submitted" | "rejected" | "cancelled";

/** Subscription details. */
export interface SubscriptionContract {
  readonly createdDate?: string;
  readonly endDate?: string;
  readonly expirationDate?: string;
  readonly id?: string;
  readonly name?: string;
  readonly notificationDate?: string;
  readonly primaryKey: string;
  readonly productId: string;
  readonly secondaryKey: string;
  readonly startDate?: string;
  readonly state: SubscriptionState;
  readonly stateComment?: string;
  readonly userId: string;
}

/** Paged Subscriptions list representation. */
export interface SubscriptionCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly SubscriptionContract[];
}

/** Property-level error contract. */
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

/** OData paging parameters accepted by the list operations. */
export interface ListOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Parameters of the single-product operations. */
export interface ProductIdParams {
  readonly productId: string;
}

/** Parameters of the product API association operations. */
export interface ProductApiParams extends ProductIdParams {
  readonly apiId: string;
}

/** Parameters of the product group association operations. */
export interface ProductGroupParams extends ProductIdParams {
  readonly groupId: string;
}

/** Parameters of the product policy operations. */
export interface ProductPolicyParams extends ProductIdParams {
  readonly policyId: string;
}

/** Parameters of the product list operation. */
export interface ProductListParams extends ListOptions {
  readonly expandGroups?: boolean;
}

/** Parameters of the product delete operation. */
export interface ProductDeleteParams extends ProductIdParams {
  readonly deleteSubscriptions?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Credential sent in the `Authorization` header (APIM subscription key). */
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
const DEFAULT_API_VERSION = "2017-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";

type PathValue = string | number | boolean;

interface RequestConfig {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly options: RequestOptions;
}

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

function listQuery(options: ListOptions): Record<string, QueryValue> {
  return { $filter: options.filter, $top: options.top, $skip: options.skip };
}

/**
 * Typed client for the Azure API Management Product entity service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.APIM_KEY });
 * const products = await client.productList({ top: 10 });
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

  /** `GET /products` — lists a collection of products in the service instance. */
  async productList(list: ProductListParams = {}, options: RequestOptions = {}): Promise<ProductCollection> {
    return this.request<ProductCollection>("GET", PRODUCTS_PATH, {
      query: { ...listQuery(list), expandGroups: list.expandGroups },
      options,
    });
  }

  /** `DELETE /products/{productId}` — deletes the specified product. */
  async productDelete(
    params: ProductDeleteParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", PRODUCT_PATH, {
      pathParams: { productId: params.productId },
      query: { deleteSubscriptions: params.deleteSubscriptions },
      headers: { "If-Match": ifMatch },
      options,
    });
  }

  /** `GET /products/{productId}` — gets the details of the specified product. */
  async productGet(params: ProductIdParams, options: RequestOptions = {}): Promise<ProductContract> {
    return this.request<ProductContract>("GET", PRODUCT_PATH, {
      pathParams: { productId: params.productId },
      options,
    });
  }

  /** `PATCH /products/{productId}` — updates the specified product. */
  async productUpdate(
    params: ProductIdParams,
    body: ProductUpdateParameters,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PATCH", PRODUCT_PATH, {
      pathParams: { productId: params.productId },
      headers: { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `PUT /products/{productId}` — creates or updates a product. */
  async productCreateOrUpdate(
    params: ProductIdParams,
    body: ProductContract,
    options: RequestOptions = {}
  ): Promise<ProductContract> {
    return this.request<ProductContract>("PUT", PRODUCT_PATH, {
      pathParams: { productId: params.productId },
      body,
      options,
    });
  }

  /** `GET /products/{productId}/apis` — lists the APIs associated with a product. */
  async productApiListByProduct(
    params: ProductIdParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<ApiCollection> {
    return this.request<ApiCollection>("GET", PRODUCT_APIS_PATH, {
      pathParams: { productId: params.productId },
      query: listQuery(list),
      options,
    });
  }

  /** `DELETE /products/{productId}/apis/{apiId}` — removes an API from a product. */
  async productApiDelete(params: ProductApiParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", PRODUCT_API_PATH, {
      pathParams: { productId: params.productId, apiId: params.apiId },
      options,
    });
  }

  /** `PUT /products/{productId}/apis/{apiId}` — adds an API to a product. */
  async productApiCreateOrUpdate(params: ProductApiParams, options: RequestOptions = {}): Promise<ApiContract> {
    return this.request<ApiContract>("PUT", PRODUCT_API_PATH, {
      pathParams: { productId: params.productId, apiId: params.apiId },
      options,
    });
  }

  /** `GET /products/{productId}/groups` — lists the groups associated with a product. */
  async productGroupListByProduct(
    params: ProductIdParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<GroupCollection> {
    return this.request<GroupCollection>("GET", PRODUCT_GROUPS_PATH, {
      pathParams: { productId: params.productId },
      query: listQuery(list),
      options,
    });
  }

  /** `DELETE /products/{productId}/groups/{groupId}` — deletes a group association. */
  async productGroupDelete(params: ProductGroupParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", PRODUCT_GROUP_PATH, {
      pathParams: { productId: params.productId, groupId: params.groupId },
      options,
    });
  }

  /** `PUT /products/{productId}/groups/{groupId}` — adds a group association. */
  async productGroupCreateOrUpdate(
    params: ProductGroupParams,
    options: RequestOptions = {}
  ): Promise<GroupContract> {
    return this.request<GroupContract>("PUT", PRODUCT_GROUP_PATH, {
      pathParams: { productId: params.productId, groupId: params.groupId },
      options,
    });
  }

  /** `GET /products/{productId}/policies` — gets the policy configuration at the product level. */
  async productPolicyListByProduct(
    params: ProductIdParams,
    options: RequestOptions = {}
  ): Promise<PolicyCollection> {
    return this.request<PolicyCollection>("GET", PRODUCT_POLICIES_PATH, {
      pathParams: { productId: params.productId },
      options,
    });
  }

  /** `DELETE /products/{productId}/policies/{policyId}` — deletes the product policy. */
  async productPolicyDelete(
    params: ProductPolicyParams,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", PRODUCT_POLICY_PATH, {
      pathParams: { productId: params.productId, policyId: params.policyId },
      headers: { "If-Match": ifMatch },
      options,
    });
  }

  /** `GET /products/{productId}/policies/{policyId}` — gets the product policy. */
  async productPolicyGet(params: ProductPolicyParams, options: RequestOptions = {}): Promise<PolicyContract> {
    return this.request<PolicyContract>("GET", PRODUCT_POLICY_PATH, {
      pathParams: { productId: params.productId, policyId: params.policyId },
      options,
    });
  }

  /** `PUT /products/{productId}/policies/{policyId}` — creates or updates the product policy. */
  async productPolicyCreateOrUpdate(
    params: ProductPolicyParams,
    policy: PolicyContract,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.request<PolicyContract>("PUT", PRODUCT_POLICY_PATH, {
      pathParams: { productId: params.productId, policyId: params.policyId },
      body: policy,
      options,
    });
  }

  /** `GET /products/{productId}/subscriptions` — lists subscriptions to a product. */
  async productSubscriptionsList(
    params: ProductIdParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<SubscriptionCollection> {
    return this.request<SubscriptionCollection>("GET", PRODUCT_SUBSCRIPTIONS_PATH, {
      pathParams: { productId: params.productId },
      query: listQuery(list),
      options,
    });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(method: string, pathTemplate: string, config: RequestConfig): Promise<T> {
    const options = config.options;
    const url = this.buildUrl(pathTemplate, config.pathParams ?? {}, {
      ...(config.query ?? {}),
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
        headers.set("Accept", JSON_CONTENT_TYPE);
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(token));
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          headers.set("Content-Type", JSON_CONTENT_TYPE);
          body = JSON.stringify(config.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
