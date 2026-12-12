/**
 * Request pipeline of the Azure API Management "Products" SDK: the endpoint
 * table, the path builders and one generic request function with a retry loop.
 */
import {
  ApiError,
  ValidationError,
  type EndpointSpec,
  type FetchLike,
  type QueryValue,
} from "./models";
import type {
  ApiCollection,
  ApiContract,
  GroupCollection,
  GroupContract,
  PolicyCollection,
  PolicyContract,
  ProductCollection,
  ProductContract,
  SubscriptionCollection,
} from "./models";
import {
  apiIdSegment,
  entityIdSegment,
  parseBody,
  queryValue,
  redactSecrets,
  reject,
  sanitizeHeader,
  segment,
  serializeBody,
  serviceSegment,
  sleep,
} from "./security";
import type {
  CheckProductApiParams,
  CheckProductGroupParams,
  ClientOptions,
  CreateOrUpdateProductParams,
  CreateOrUpdateProductPolicyParams,
  CreateProductApiParams,
  CreateProductGroupParams,
  DeleteProductApiParams,
  DeleteProductGroupParams,
  DeleteProductParams,
  DeleteProductPolicyParams,
  GetProductEntityTagParams,
  GetProductParams,
  GetProductPolicyEntityTagParams,
  GetProductPolicyParams,
  ListProductApisParams,
  ListProductGroupsParams,
  ListProductSubscriptionsParams,
  ListProductsParams,
  ProductApiParams,
  ProductGroupParams,
  ProductParams,
  ProductPolicyParams,
  RequestOptions,
  ServiceParams,
  UpdateProductParams,
} from "./types";

const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const SERVICE = `${BASE}/providers/Microsoft.ApiManagement/service/{serviceName}`;
const PRODUCTS = `${SERVICE}/products`;
const PRODUCT = `${PRODUCTS}/{productId}`;
const PRODUCT_APIS = `${PRODUCT}/apis`;
const PRODUCT_API = `${PRODUCT_APIS}/{apiId}`;
const PRODUCT_GROUPS = `${PRODUCT}/groups`;
const PRODUCT_GROUP = `${PRODUCT_GROUPS}/{groupId}`;
const PRODUCT_POLICIES = `${PRODUCT}/policies`;
const PRODUCT_POLICY = `${PRODUCT_POLICIES}/{policyId}`;
const PRODUCT_SUBSCRIPTIONS = `${PRODUCT}/subscriptions`;

/** One row per OpenAPI operation: `[method, path, operationId]`. */
type Row = readonly [string, string, string];

/** Every operation of the OpenAPI document, in document order. */
export const ROWS: readonly Row[] = [
  ["GET", PRODUCTS, "Product_ListByService"],
  ["DELETE", PRODUCT, "Product_Delete"],
  ["GET", PRODUCT, "Product_Get"],
  ["HEAD", PRODUCT, "Product_GetEntityTag"],
  ["PATCH", PRODUCT, "Product_Update"],
  ["PUT", PRODUCT, "Product_CreateOrUpdate"],
  ["GET", PRODUCT_APIS, "ProductApi_ListByProduct"],
  ["DELETE", PRODUCT_API, "ProductApi_Delete"],
  ["HEAD", PRODUCT_API, "ProductApi_CheckEntityExists"],
  ["PUT", PRODUCT_API, "ProductApi_CreateOrUpdate"],
  ["GET", PRODUCT_GROUPS, "ProductGroup_ListByProduct"],
  ["DELETE", PRODUCT_GROUP, "ProductGroup_Delete"],
  ["HEAD", PRODUCT_GROUP, "ProductGroup_CheckEntityExists"],
  ["PUT", PRODUCT_GROUP, "ProductGroup_CreateOrUpdate"],
  ["GET", PRODUCT_POLICIES, "ProductPolicy_ListByProduct"],
  ["DELETE", PRODUCT_POLICY, "ProductPolicy_Delete"],
  ["GET", PRODUCT_POLICY, "ProductPolicy_Get"],
  ["HEAD", PRODUCT_POLICY, "ProductPolicy_GetEntityTag"],
  ["PUT", PRODUCT_POLICY, "ProductPolicy_CreateOrUpdate"],
  ["GET", PRODUCT_SUBSCRIPTIONS, "ProductSubscriptions_List"],
];

/** Manifest of every operation: `{ method, path, operationId }`. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-01";
const DEFAULT_MAX_BODY_BYTES = 1_048_576;
const DEFAULT_MAX_DEPTH = 32;
const DEFAULT_MAX_PARAM_LENGTH = 2_048;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const TRAVERSAL_SEQUENCE = /(?:^|[./\\])(?:\.\.|%2e|%252e)/i;

type HeaderParams = Record<string, string>;

/**
 * Typed client for the Azure API Management "Products" API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listByService({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly maxBodyBytes: number;
  private readonly maxDepth: number;
  private readonly maxParamLength: number;
  private cachedToken: string | null = null;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxBodyBytes = options.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;
    this.maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH;
    this.maxParamLength = options.maxParamLength ?? DEFAULT_MAX_PARAM_LENGTH;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (TRAVERSAL_SEQUENCE.test(path) || /[\r\n\\]/.test(path)) {
      return reject("Invalid request path: traversal or control characters detected");
    }
    let base: URL;
    try {
      base = new URL(this.baseUrl);
    } catch {
      return reject("Invalid baseUrl: not an absolute URL");
    }
    const localhost = base.hostname === "localhost" || base.hostname === "127.0.0.1";
    if (base.protocol !== "https:" && !(base.protocol === "http:" && localhost)) {
      return reject(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      return reject("Invalid baseUrl: embedded credentials are not allowed");
    }
    if (base.search.length > 0 || base.hash.length > 0) {
      return reject("Invalid baseUrl: query strings and fragments are not allowed");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${relative}`);
    if (url.origin !== base.origin) {
      return reject("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      const encoded = queryValue(key, value, this.maxParamLength);
      if (encoded !== null) {
        url.searchParams.set(key, encoded);
      }
    }
    return url;
  }

  private base(params: ServiceParams): string {
    const sub = segment(params.subscriptionId, "subscriptionId", 64);
    const rg = segment(params.resourceGroupName, "resourceGroupName", 90);
    return `${BASE.replace("{subscriptionId}", sub).replace(
      "{resourceGroupName}",
      rg
    )}/providers/Microsoft.ApiManagement/service/${serviceSegment(params.serviceName)}`;
  }

  /** Concrete collection path for the given API Management service. */
  productsPath(params: ServiceParams): string {
    return `${this.base(params)}/products`;
  }

  /** Concrete entity path for the given product. */
  productPath(params: ProductParams): string {
    return `${this.productsPath(params)}/${entityIdSegment(params.productId, "productId")}`;
  }

  /** Concrete collection path of the APIs of a product. */
  productApisPath(params: ProductParams): string {
    return `${this.productPath(params)}/apis`;
  }

  /** Concrete entity path of one API of a product. */
  productApiPath(params: ProductApiParams): string {
    return `${this.productApisPath(params)}/${apiIdSegment(params.apiId)}`;
  }

  /** Concrete collection path of the groups of a product. */
  productGroupsPath(params: ProductParams): string {
    return `${this.productPath(params)}/groups`;
  }

  /** Concrete entity path of one group of a product. */
  productGroupPath(params: ProductGroupParams): string {
    return `${this.productGroupsPath(params)}/${entityIdSegment(params.groupId, "groupId")}`;
  }

  /** Concrete collection path of the policies of a product. */
  productPoliciesPath(params: ProductParams): string {
    return `${this.productPath(params)}/policies`;
  }

  /** Concrete entity path of one policy of a product. */
  productPolicyPath(params: ProductPolicyParams): string {
    if (params.policyId !== "policy") {
      return reject("Invalid policyId: the only supported value is `policy`");
    }
    return `${this.productPoliciesPath(params)}/policy`;
  }

  /** Concrete collection path of the subscriptions of a product. */
  productSubscriptionsPath(params: ProductParams): string {
    return `${this.productPath(params)}/subscriptions`;
  }

  /**
   * Resolve the bearer token exactly once per refresh window: concurrent
   * callers share the same in-flight promise, so a refresh never races.
   */
  async resolveToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.accessToken;
    }
    if (this.cachedToken !== null) {
      return this.cachedToken;
    }
    if (this.pendingToken === null) {
      this.pendingToken = Promise.resolve()
        .then(() => this.tokenProvider?.() ?? "")
        .then((token) => {
          this.cachedToken = token;
          return token;
        })
        .catch((error: unknown) => {
          const message = error instanceof Error ? error.message : "token refresh failed";
          throw new Error(redactSecrets(`Token refresh failed: ${message}`));
        })
        .finally(() => {
          this.pendingToken = null;
        });
    }
    return this.pendingToken;
  }

  /** Drop the cached token so the next request refreshes it. */
  invalidateToken(): void {
    this.cachedToken = null;
  }

  /** `GET .../products` */
  async listByService(
    params: ListProductsParams,
    options: RequestOptions = {}
  ): Promise<ProductCollection> {
    return this.request<ProductCollection>(
      "GET",
      this.productsPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip, expandGroups: params.expandGroups },
      options
    );
  }

  /** `GET .../products/{productId}` */
  async get(params: GetProductParams, options: RequestOptions = {}): Promise<ProductContract> {
    return this.request<ProductContract>("GET", this.productPath(params), {}, options);
  }

  /** `HEAD .../products/{productId}` */
  async getEntityTag(params: GetProductEntityTagParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("HEAD", this.productPath(params), {}, options);
  }

  /** `DELETE .../products/{productId}` */
  async delete(params: DeleteProductParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.productPath(params),
      { deleteSubscriptions: params.deleteSubscriptions },
      options,
      undefined,
      { "If-Match": params.ifMatch }
    );
  }

  /** `PATCH .../products/{productId}` */
  async update(params: UpdateProductParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("PATCH", this.productPath(params), {}, options, params.body, {
      "If-Match": params.ifMatch,
    });
  }

  /** `PUT .../products/{productId}` */
  async createOrUpdate(
    params: CreateOrUpdateProductParams,
    options: RequestOptions = {}
  ): Promise<ProductContract> {
    return this.request<ProductContract>(
      "PUT",
      this.productPath(params),
      {},
      options,
      params.body,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  /** `GET .../products/{productId}/apis` */
  async listApis(params: ListProductApisParams, options: RequestOptions = {}): Promise<ApiCollection> {
    return this.request<ApiCollection>(
      "GET",
      this.productApisPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  /** `PUT .../products/{productId}/apis/{apiId}` */
  async addApi(params: CreateProductApiParams, options: RequestOptions = {}): Promise<ApiContract> {
    return this.request<ApiContract>("PUT", this.productApiPath(params), {}, options);
  }

  /** `HEAD .../products/{productId}/apis/{apiId}` */
  async checkApi(params: CheckProductApiParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("HEAD", this.productApiPath(params), {}, options);
  }

  /** `DELETE .../products/{productId}/apis/{apiId}` */
  async removeApi(params: DeleteProductApiParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.productApiPath(params), {}, options);
  }

  /** `GET .../products/{productId}/groups` */
  async listGroups(
    params: ListProductGroupsParams,
    options: RequestOptions = {}
  ): Promise<GroupCollection> {
    return this.request<GroupCollection>(
      "GET",
      this.productGroupsPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  /** `PUT .../products/{productId}/groups/{groupId}` */
  async addGroup(params: CreateProductGroupParams, options: RequestOptions = {}): Promise<GroupContract> {
    return this.request<GroupContract>("PUT", this.productGroupPath(params), {}, options);
  }

  /** `HEAD .../products/{productId}/groups/{groupId}` */
  async checkGroup(params: CheckProductGroupParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("HEAD", this.productGroupPath(params), {}, options);
  }

  /** `DELETE .../products/{productId}/groups/{groupId}` */
  async removeGroup(params: DeleteProductGroupParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.productGroupPath(params), {}, options);
  }

  /** `GET .../products/{productId}/policies` */
  async listPolicies(params: ProductParams, options: RequestOptions = {}): Promise<PolicyCollection> {
    return this.request<PolicyCollection>("GET", this.productPoliciesPath(params), {}, options);
  }

  /** `GET .../products/{productId}/policies/{policyId}` */
  async getPolicy(
    params: GetProductPolicyParams,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.request<PolicyContract>("GET", this.productPolicyPath(params), {}, options);
  }

  /** `HEAD .../products/{productId}/policies/{policyId}` */
  async getPolicyEntityTag(
    params: GetProductPolicyEntityTagParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("HEAD", this.productPolicyPath(params), {}, options);
  }

  /** `DELETE .../products/{productId}/policies/{policyId}` */
  async deletePolicy(params: DeleteProductPolicyParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.productPolicyPath(params), {}, options, undefined, {
      "If-Match": params.ifMatch,
    });
  }

  /** `PUT .../products/{productId}/policies/{policyId}` */
  async createOrUpdatePolicy(
    params: CreateOrUpdateProductPolicyParams,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.request<PolicyContract>(
      "PUT",
      this.productPolicyPath(params),
      {},
      options,
      params.body,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  /** `GET .../products/{productId}/subscriptions` */
  async listSubscriptions(
    params: ListProductSubscriptionsParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionCollection> {
    return this.request<SubscriptionCollection>(
      "GET",
      this.productSubscriptionsPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    headerParams: HeaderParams = {}
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...query });
    const payload = body === undefined ? undefined : serializeBody(body, this.maxBodyBytes, this.maxDepth);
    const token = await this.resolveToken();
    const secrets: readonly string[] = token === undefined ? [] : [token];
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          const [name, safe] = sanitizeHeader(key, value);
          headers.set(name, safe);
        }
        headers.set("Accept", "application/json");
        if (token !== undefined && token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeader("Authorization", token)[1]}`);
        }
        for (const [key, value] of Object.entries(headerParams)) {
          const [name, safe] = sanitizeHeader(key, value);
          headers.set(name, safe);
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
        const parsed = parseBody(text, response.ok, secrets);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`, secrets),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || error instanceof ValidationError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : "network failure";
        throw new Error(redactSecrets(`Request failed for ${method} ${path}: ${message}`, secrets));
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
    const raw = Number(response.headers.get("Retry-After") ?? "0");
    const retryAfter = Number.isFinite(raw) && raw > 0 ? Math.min(raw * 1000, 2_000) : 0;
    return retryAfter > 0 ? retryAfter : this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
