/**
 * Zero-dependency TypeScript SDK for the Azure API Management Products REST API
 * (`apisguru-apis-azure.com-apimanagement-apimproducts-2016-10-10-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PRODUCTS_PATH = `${SERVICE_PREFIX}/products`;
const PRODUCT_ITEM_PATH = `${SERVICE_PREFIX}/products/{productId}`;
const PRODUCT_APIS_PATH = `${SERVICE_PREFIX}/products/{productId}/apis`;
const PRODUCT_API_ITEM_PATH = `${SERVICE_PREFIX}/products/{productId}/apis/{apiId}`;
const PRODUCT_GROUPS_PATH = `${SERVICE_PREFIX}/products/{productId}/groups`;
const PRODUCT_GROUP_ITEM_PATH = `${SERVICE_PREFIX}/products/{productId}/groups/{groupId}`;
const PRODUCT_POLICY_PATH = `${SERVICE_PREFIX}/products/{productId}/policy`;
const PRODUCT_SUBSCRIPTIONS_PATH = `${SERVICE_PREFIX}/products/{productId}/subscriptions`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PRODUCTS_PATH, operationId: "Products_ListByService" },
  { method: "DELETE", path: PRODUCT_ITEM_PATH, operationId: "Products_Delete" },
  { method: "GET", path: PRODUCT_ITEM_PATH, operationId: "Products_Get" },
  { method: "PATCH", path: PRODUCT_ITEM_PATH, operationId: "Products_Update" },
  { method: "PUT", path: PRODUCT_ITEM_PATH, operationId: "Products_CreateOrUpdate" },
  { method: "GET", path: PRODUCT_APIS_PATH, operationId: "ProductApis_ListByProducts" },
  { method: "DELETE", path: PRODUCT_API_ITEM_PATH, operationId: "ProductApis_Delete" },
  { method: "PUT", path: PRODUCT_API_ITEM_PATH, operationId: "ProductApis_Create" },
  { method: "GET", path: PRODUCT_GROUPS_PATH, operationId: "ProductGroups_ListByProducts" },
  { method: "DELETE", path: PRODUCT_GROUP_ITEM_PATH, operationId: "ProductGroups_Delete" },
  { method: "PUT", path: PRODUCT_GROUP_ITEM_PATH, operationId: "ProductGroups_Create" },
  { method: "DELETE", path: PRODUCT_POLICY_PATH, operationId: "ProductPolicy_Delete" },
  { method: "GET", path: PRODUCT_POLICY_PATH, operationId: "ProductPolicy_Get" },
  { method: "PUT", path: PRODUCT_POLICY_PATH, operationId: "ProductPolicy_CreateOrUpdate" },
  { method: "GET", path: PRODUCT_SUBSCRIPTIONS_PATH, operationId: "ProductSubscriptions_ListByProducts" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Product publication state. */
export type ProductState = "NotPublished" | "Published";

/** Subscription state as reported by the service. */
export type SubscriptionState =
  | "Suspended"
  | "Active"
  | "Expired"
  | "Submitted"
  | "Rejected"
  | "Cancelled";

/** API protocol. */
export type ApiProtocol = "Http" | "Https";

/** API type. */
export type ApiType = "Http" | "Soap";

/** Group type. */
export type GroupType = "Custom" | "System" | "External";

/** Product profile. */
export interface ProductContract {
  readonly approvalRequired?: boolean;
  readonly description?: string;
  readonly id?: string;
  readonly name: string;
  readonly state?: ProductState;
  readonly subscriptionRequired?: boolean;
  readonly subscriptionsLimit?: number;
  readonly terms?: string;
}

/** Parameters supplied to the Update Product operation. */
export interface ProductUpdateParameters {
  readonly approvalRequired?: boolean;
  readonly description?: string;
  readonly name?: string;
  readonly state?: ProductState;
  readonly subscriptionRequired?: boolean;
  readonly subscriptionsLimit?: number;
  readonly terms?: string;
}

/** Paged Products list representation. */
export interface ProductCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly ProductContract[];
}

/** API entity associated with a product. */
export interface ApiContract {
  readonly id?: string;
  readonly name: string;
  readonly path: string;
  readonly protocols: readonly ApiProtocol[];
  readonly serviceUrl: string;
  readonly description?: string;
  readonly type?: ApiType;
}

/** Paged Api list representation. */
export interface ApiCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly ApiContract[];
}

/** Developer group entity. */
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

/** Subscription details. */
export interface SubscriptionContract {
  readonly createdDate?: string;
  readonly endDate?: string;
  readonly expirationDate?: string;
  readonly id?: string;
  readonly name?: string;
  readonly notificationDate?: string;
  readonly primaryKey?: string;
  readonly productId?: string;
  readonly secondaryKey?: string;
  readonly startDate?: string;
  readonly state?: SubscriptionState;
  readonly stateComment?: string;
  readonly userId?: string;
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
export interface ErrorResponse {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Path parameters shared by every operation. */
export interface ServicePathParams {
  /** Subscription id; falls back to the client-level `subscriptionId` when omitted. */
  subscriptionId?: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters of the operations bound to a single product. */
export interface ProductPathParams extends ServicePathParams {
  productId: string;
}

/** Path parameters of the operations bound to one product API. */
export interface ProductApiPathParams extends ProductPathParams {
  apiId: string;
}

/** Path parameters of the operations bound to one product group. */
export interface ProductGroupPathParams extends ProductPathParams {
  groupId: string;
}

/** OData paging parameters shared by the list operations. */
export interface ListParams extends ServicePathParams {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Parameters of the product list operation. */
export interface ProductListParams extends ListParams {
  /** When true the response contains the groups with visibility to the product. */
  expandGroups?: boolean;
}

/** Parameters of the product read operation. */
export type ProductGetParams = ProductPathParams;

/** Parameters of the product delete operation. */
export interface ProductDeleteParams extends ProductPathParams {
  /** Delete the existing subscriptions attached to the product. */
  deleteSubscriptions?: boolean;
  /** Entity state (Etag) version; `*` applies the operation unconditionally. */
  ifMatch: string;
}

/** Parameters of the product update operation. */
export interface ProductUpdateParams extends ProductPathParams {
  ifMatch: string;
  body: ProductUpdateParameters;
}

/** Parameters of the product create/update operation. */
export interface ProductUpsertParams extends ProductPathParams {
  body: ProductContract;
}

/** Parameters of the product policy write operation. */
export interface ProductPolicyWriteParams extends ProductPathParams {
  ifMatch: string;
  /** Policy document in the `application/vnd.ms-azure-apim.policy+xml` format. */
  policy: string;
}

/** Parameters of the product policy delete operation. */
export interface ProductPolicyDeleteParams extends ProductPathParams {
  ifMatch: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Default `api-version` query parameter value. */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2016-10-10";
const JSON_CONTENT_TYPE = "application/json";
const POLICY_CONTENT_TYPE = "application/vnd.ms-azure-apim.policy+xml";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Payload sent with a request that carries a body. */
interface RequestPayload {
  readonly body: string;
  readonly contentType: string;
}

/** Internal knobs of the shared request pipeline. */
interface RequestSpec {
  readonly method: string;
  readonly template: string;
  readonly pathParams: Record<string, string>;
  readonly query?: Record<string, QueryValue>;
  readonly payload?: RequestPayload;
  readonly headers?: Record<string, string>;
  readonly accept?: string;
  readonly asText?: boolean;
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

/**
 * Typed client for the Azure API Management Products REST API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const products = await client.productsList({ resourceGroupName: "rg1", serviceName: "apim1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** Expand `{param}` placeholders of an endpoint path. */
  expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET .../products` — lists a collection of products in the service instance. */
  async productsList(
    params: ProductListParams,
    options: RequestOptions = {}
  ): Promise<ProductCollection> {
    return this.request<ProductCollection>({
      method: "GET",
      template: PRODUCTS_PATH,
      pathParams: this.servicePath(params),
      query: { $filter: params.filter, $top: params.top, $skip: params.skip, expandGroups: params.expandGroups },
    }, options);
  }

  /** `DELETE .../products/{productId}` — deletes the specified product. */
  async productDelete(params: ProductDeleteParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>({
      method: "DELETE",
      template: PRODUCT_ITEM_PATH,
      pathParams: this.productPath(params),
      query: { deleteSubscriptions: params.deleteSubscriptions },
      headers: { "If-Match": params.ifMatch },
    }, options);
  }

  /** `GET .../products/{productId}` — gets the details of the product. */
  async productGet(params: ProductGetParams, options: RequestOptions = {}): Promise<ProductContract> {
    return this.request<ProductContract>({
      method: "GET",
      template: PRODUCT_ITEM_PATH,
      pathParams: this.productPath(params),
    }, options);
  }

  /** `PATCH .../products/{productId}` — updates the specified product. */
  async productUpdate(params: ProductUpdateParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>({
      method: "PATCH",
      template: PRODUCT_ITEM_PATH,
      pathParams: this.productPath(params),
      headers: { "If-Match": params.ifMatch },
      payload: { body: JSON.stringify(params.body), contentType: JSON_CONTENT_TYPE },
    }, options);
  }

  /** `PUT .../products/{productId}` — creates or updates a product. */
  async productCreateOrUpdate(
    params: ProductUpsertParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>({
      method: "PUT",
      template: PRODUCT_ITEM_PATH,
      pathParams: this.productPath(params),
      payload: { body: JSON.stringify(params.body), contentType: JSON_CONTENT_TYPE },
    }, options);
  }

  /** `GET .../products/{productId}/apis` — lists the APIs associated with a product. */
  async productApisList(
    params: ListParams & { productId: string },
    options: RequestOptions = {}
  ): Promise<ApiCollection> {
    return this.request<ApiCollection>({
      method: "GET",
      template: PRODUCT_APIS_PATH,
      pathParams: this.productPath(params),
      query: { $filter: params.filter, $top: params.top, $skip: params.skip },
    }, options);
  }

  /** `DELETE .../products/{productId}/apis/{apiId}` — removes an API from a product. */
  async productApiDelete(params: ProductApiPathParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>({
      method: "DELETE",
      template: PRODUCT_API_ITEM_PATH,
      pathParams: this.productApiPath(params),
    }, options);
  }

  /** `PUT .../products/{productId}/apis/{apiId}` — adds an API to a product. */
  async productApiCreate(params: ProductApiPathParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>({
      method: "PUT",
      template: PRODUCT_API_ITEM_PATH,
      pathParams: this.productApiPath(params),
    }, options);
  }

  /** `GET .../products/{productId}/groups` — lists the groups associated with a product. */
  async productGroupsList(
    params: ListParams & { productId: string },
    options: RequestOptions = {}
  ): Promise<GroupCollection> {
    return this.request<GroupCollection>({
      method: "GET",
      template: PRODUCT_GROUPS_PATH,
      pathParams: this.productPath(params),
      query: { $filter: params.filter, $top: params.top, $skip: params.skip },
    }, options);
  }

  /** `DELETE .../products/{productId}/groups/{groupId}` — disassociates a group from a product. */
  async productGroupDelete(
    params: ProductGroupPathParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>({
      method: "DELETE",
      template: PRODUCT_GROUP_ITEM_PATH,
      pathParams: this.productGroupPath(params),
    }, options);
  }

  /** `PUT .../products/{productId}/groups/{groupId}` — associates a group with a product. */
  async productGroupCreate(
    params: ProductGroupPathParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>({
      method: "PUT",
      template: PRODUCT_GROUP_ITEM_PATH,
      pathParams: this.productGroupPath(params),
    }, options);
  }

  /** `DELETE .../products/{productId}/policy` — deletes the product policy. */
  async productPolicyDelete(
    params: ProductPolicyDeleteParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>({
      method: "DELETE",
      template: PRODUCT_POLICY_PATH,
      pathParams: this.productPath(params),
      headers: { "If-Match": params.ifMatch },
    }, options);
  }

  /** `GET .../products/{productId}/policy` — gets the product policy document. */
  async productPolicyGet(
    params: ProductGetParams,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>({
      method: "GET",
      template: PRODUCT_POLICY_PATH,
      pathParams: this.productPath(params),
      accept: POLICY_CONTENT_TYPE,
      asText: true,
    }, options);
  }

  /** `PUT .../products/{productId}/policy` — creates or updates the product policy. */
  async productPolicyCreateOrUpdate(
    params: ProductPolicyWriteParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>({
      method: "PUT",
      template: PRODUCT_POLICY_PATH,
      pathParams: this.productPath(params),
      headers: { "If-Match": params.ifMatch },
      accept: POLICY_CONTENT_TYPE,
      payload: { body: params.policy, contentType: POLICY_CONTENT_TYPE },
    }, options);
  }

  /** `GET .../products/{productId}/subscriptions` — lists subscriptions to a product. */
  async productSubscriptionsList(
    params: ListParams & { productId: string },
    options: RequestOptions = {}
  ): Promise<SubscriptionCollection> {
    return this.request<SubscriptionCollection>({
      method: "GET",
      template: PRODUCT_SUBSCRIPTIONS_PATH,
      pathParams: this.productPath(params),
      query: { $filter: params.filter, $top: params.top, $skip: params.skip },
    }, options);
  }

  private servicePath(params: ServicePathParams): Record<string, string> {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined || subscriptionId.length === 0) {
      throw new Error("Missing path parameter: subscriptionId");
    }
    return {
      subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private productPath(params: ProductPathParams): Record<string, string> {
    return { ...this.servicePath(params), productId: params.productId };
  }

  private productApiPath(params: ProductApiPathParams): Record<string, string> {
    return { ...this.productPath(params), apiId: params.apiId };
  }

  private productGroupPath(params: ProductGroupPathParams): Record<string, string> {
    return { ...this.productPath(params), groupId: params.groupId };
  }

  private async request<T>(spec: RequestSpec, options: RequestOptions): Promise<T> {
    const path = this.expandPath(spec.template, spec.pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...(spec.query ?? {}) });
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
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", spec.accept ?? JSON_CONTENT_TYPE);

        const init: RequestInit = { method: spec.method, headers, signal: controller.signal };
        if (spec.payload !== undefined) {
          init.body = spec.payload.body;
          headers.set("Content-Type", spec.payload.contentType);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();

        if (response.ok) {
          if (spec.asText) {
            return text as T;
          }
          return parseBody(text, true) as T;
        }
        const parsed = parseBody(text, false);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${spec.method} ${path}`,
          response.status,
          parsed
        );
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
    throw new Error(`Request failed: ${spec.method} ${path}`);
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
