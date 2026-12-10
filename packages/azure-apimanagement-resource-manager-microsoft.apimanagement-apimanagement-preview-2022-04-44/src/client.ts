/**
 * Zero-dependency TypeScript SDK for the Azure API Management product service
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-44`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PRODUCTS = `${SERVICE}/products`;
const PRODUCT = `${PRODUCTS}/{productId}`;
const APIS = `${PRODUCT}/apis`;
const API = `${APIS}/{apiId}`;
const GROUPS = `${PRODUCT}/groups`;
const GROUP = `${GROUPS}/{groupId}`;
const SUBSCRIPTIONS = `${PRODUCT}/subscriptions`;
const POLICIES = `${PRODUCT}/policies`;
const POLICY = `${POLICIES}/{policyId}`;
const TAGS = `${PRODUCT}/tags`;
const TAG = `${TAGS}/{tagId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PRODUCTS, operationId: "Product_ListByService" },
  { method: "GET", path: PRODUCT, operationId: "Product_Get" },
  { method: "HEAD", path: PRODUCT, operationId: "Product_GetEntityTag" },
  { method: "PUT", path: PRODUCT, operationId: "Product_CreateOrUpdate" },
  { method: "PATCH", path: PRODUCT, operationId: "Product_Update" },
  { method: "DELETE", path: PRODUCT, operationId: "Product_Delete" },
  { method: "GET", path: APIS, operationId: "ProductApi_ListByProduct" },
  { method: "HEAD", path: API, operationId: "ProductApi_CheckEntityExists" },
  { method: "PUT", path: API, operationId: "ProductApi_CreateOrUpdate" },
  { method: "DELETE", path: API, operationId: "ProductApi_Delete" },
  { method: "GET", path: GROUPS, operationId: "ProductGroup_ListByProduct" },
  { method: "HEAD", path: GROUP, operationId: "ProductGroup_CheckEntityExists" },
  { method: "PUT", path: GROUP, operationId: "ProductGroup_CreateOrUpdate" },
  { method: "DELETE", path: GROUP, operationId: "ProductGroup_Delete" },
  { method: "GET", path: SUBSCRIPTIONS, operationId: "ProductSubscriptions_List" },
  { method: "GET", path: POLICIES, operationId: "ProductPolicy_ListByProduct" },
  { method: "HEAD", path: POLICY, operationId: "ProductPolicy_GetEntityTag" },
  { method: "GET", path: POLICY, operationId: "ProductPolicy_Get" },
  { method: "PUT", path: POLICY, operationId: "ProductPolicy_CreateOrUpdate" },
  { method: "DELETE", path: POLICY, operationId: "ProductPolicy_Delete" },
  { method: "GET", path: TAGS, operationId: "Tag_ListByProduct" },
  { method: "HEAD", path: TAG, operationId: "Tag_GetEntityStateByProduct" },
  { method: "GET", path: TAG, operationId: "Tag_GetByProduct" },
  { method: "PUT", path: TAG, operationId: "Tag_AssignToProduct" },
  { method: "DELETE", path: TAG, operationId: "Tag_DetachFromProduct" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Format of a policy document. */
export type PolicyFormat = "xml" | "rawxml" | "xml-link" | "rawxml-link";

/** The single policy identifier accepted by the policy routes. */
export type PolicyId = "policy";

/** State of a product. */
export type ProductState = "notPublished" | "published";

/** State of a subscription. */
export type SubscriptionState = "suspended" | "active" | "expired" | "submitted" | "rejected" | "cancelled";

/** Group type. */
export type GroupType = "custom" | "system" | "external";

/** Common Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Product entity base parameters. */
export interface ProductProperties {
  readonly approvalRequired?: boolean;
  readonly description?: string;
  readonly displayName?: string;
  readonly state?: ProductState;
  readonly subscriptionRequired?: boolean;
  readonly subscriptionsLimit?: number;
  readonly terms?: string;
}

/** Product details. */
export interface ProductContract extends Resource {
  readonly properties?: ProductProperties;
}

/** Body accepted by the product create/update operations. */
export interface ProductParameters {
  readonly properties?: ProductProperties;
}

/** Body accepted by the product update operation. */
export interface ProductUpdateParameters {
  readonly properties?: ProductProperties;
}

/** API entity properties. */
export interface ApiProperties {
  readonly apiRevision?: string;
  readonly apiVersion?: string;
  readonly description?: string;
  readonly displayName?: string;
  readonly isCurrent?: boolean;
  readonly isOnline?: boolean;
  readonly path?: string;
  readonly protocols?: readonly string[];
  readonly serviceUrl?: string;
  readonly subscriptionRequired?: boolean;
}

/** API details. */
export interface ApiContract extends Resource {
  readonly properties?: ApiProperties;
}

/** Group contract properties. */
export interface GroupProperties {
  readonly builtIn?: boolean;
  readonly description?: string;
  readonly displayName?: string;
  readonly externalId?: string;
  readonly type?: GroupType;
}

/** Group details. */
export interface GroupContract extends Resource {
  readonly properties?: GroupProperties;
}

/** Policy contract properties. */
export interface PolicyProperties {
  readonly format?: PolicyFormat;
  readonly value: string;
}

/** Policy details. */
export interface PolicyContract extends Resource {
  readonly properties?: PolicyProperties;
}

/** Subscription details. */
export interface SubscriptionProperties {
  readonly createdDate?: string;
  readonly displayName?: string;
  readonly endDate?: string;
  readonly expirationDate?: string;
  readonly ownerId?: string;
  readonly primaryKey?: string;
  readonly scope?: string;
  readonly secondaryKey?: string;
  readonly startDate?: string;
  readonly state?: SubscriptionState;
  readonly stateComment?: string;
}

/** Subscription details. */
export interface SubscriptionContract extends Resource {
  readonly properties?: SubscriptionProperties;
}

/** Tag contract properties. */
export interface TagProperties {
  readonly displayName: string;
}

/** Tag details. */
export interface TagContract extends Resource {
  readonly properties?: TagProperties;
}

/** Azure paged collection envelope. */
export interface Paged<T> {
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** Paged products list. */
export type ProductCollection = Paged<ProductContract>;
/** Paged APIs list. */
export type ApiCollection = Paged<ApiContract>;
/** Paged groups list. */
export type GroupCollection = Paged<GroupContract>;
/** Paged policies list. */
export type PolicyCollection = Paged<PolicyContract>;
/** Paged subscriptions list. */
export type SubscriptionCollection = Paged<SubscriptionContract>;
/** Paged tags list. */
export type TagCollection = Paged<TagContract>;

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

/** Error response envelope. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  readonly baseUrl?: string;
  /** Default `api-version` query parameter value. */
  readonly apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  readonly accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters for the product entity routes. */
export interface ProductParams extends ServiceParams {
  readonly productId: string;
}

/** Parameters for the product/API association routes. */
export interface ProductApiParams extends ProductParams {
  readonly apiId: string;
}

/** Parameters for the product/group association routes. */
export interface ProductGroupParams extends ProductParams {
  readonly groupId: string;
}

/** Parameters for the product policy routes. */
export interface ProductPolicyParams extends ProductParams {
  readonly policyId: PolicyId;
}

/** Parameters for the product tag routes. */
export interface ProductTagParams extends ProductParams {
  readonly tagId: string;
}

/** OData paging parameters accepted by the list operations. */
export interface ListOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly expandGroups?: boolean;
  readonly tags?: string;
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
const DEFAULT_API_VERSION = "2022-04-01-preview";
const JSON_CONTENT = "application/json";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);

type ResponseType = "json" | "text";

interface CallConfig {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly responseType?: ResponseType;
  readonly options?: RequestOptions;
}

function sanitizeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePath(value: PathValue): string {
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

function parseBody(text: string, ok: boolean, status: number, responseType: ResponseType): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (responseType === "text") {
    return text;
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

function servicePath(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function productPath(params: ProductParams): Record<string, PathValue> {
  return { ...servicePath(params), productId: params.productId };
}

function listQuery(list: ListOptions): Record<string, QueryValue> {
  return {
    $filter: list.filter,
    $top: list.top,
    $skip: list.skip,
    expandGroups: list.expandGroups,
    tags: list.tags,
  };
}

/**
 * Typed client for the Azure API Management product service.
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
      return sanitizePath(value);
    });
    const prefix = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${prefix}${relative}`);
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

  /** `GET .../products` — lists a collection of products in the specified service instance. */
  productListByService(
    params: ServiceParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<ProductCollection> {
    return this.call<ProductCollection>("GET", PRODUCTS, {
      pathParams: servicePath(params),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../products/{productId}` — gets the details of the product specified by its identifier. */
  productGet(params: ProductParams, options: RequestOptions = {}): Promise<ProductContract> {
    return this.call<ProductContract>("GET", PRODUCT, { pathParams: productPath(params), options });
  }

  /** `HEAD .../products/{productId}` — gets the entity state (ETag) version of the product. */
  productGetEntityTag(params: ProductParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("HEAD", PRODUCT, { pathParams: productPath(params), options });
  }

  /** `PUT .../products/{productId}` — creates or updates a product. */
  productCreateOrUpdate(
    params: ProductParams,
    body: ProductParameters,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<ProductContract> {
    return this.call<ProductContract>("PUT", PRODUCT, {
      pathParams: productPath(params),
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `PATCH .../products/{productId}` — updates existing product details. Requires If-Match. */
  productUpdate(
    params: ProductParams,
    body: ProductUpdateParameters,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<ProductContract> {
    return this.call<ProductContract>("PATCH", PRODUCT, {
      pathParams: productPath(params),
      headers: { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `DELETE .../products/{productId}` — deletes the specified product. Requires If-Match. */
  productDelete(
    params: ProductParams,
    ifMatch: string,
    deleteSubscriptions = false,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.call<void>("DELETE", PRODUCT, {
      pathParams: productPath(params),
      query: { deleteSubscriptions },
      headers: { "If-Match": ifMatch },
      options,
    });
  }

  /** `GET .../products/{productId}/apis` — lists the APIs associated with a product. */
  productApiListByProduct(
    params: ProductParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<ApiCollection> {
    return this.call<ApiCollection>("GET", APIS, {
      pathParams: productPath(params),
      query: listQuery(list),
      options,
    });
  }

  /** `HEAD .../products/{productId}/apis/{apiId}` — checks the API belongs to the product. */
  productApiCheckEntityExists(params: ProductApiParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("HEAD", API, {
      pathParams: { ...productPath(params), apiId: params.apiId },
      options,
    });
  }

  /** `PUT .../products/{productId}/apis/{apiId}` — adds an API to the product. */
  productApiCreateOrUpdate(params: ProductApiParams, options: RequestOptions = {}): Promise<ApiContract> {
    return this.call<ApiContract>("PUT", API, {
      pathParams: { ...productPath(params), apiId: params.apiId },
      options,
    });
  }

  /** `DELETE .../products/{productId}/apis/{apiId}` — deletes the API from the product. */
  productApiDelete(params: ProductApiParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", API, {
      pathParams: { ...productPath(params), apiId: params.apiId },
      options,
    });
  }

  /** `GET .../products/{productId}/groups` — lists the developer groups of a product. */
  productGroupListByProduct(
    params: ProductParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<GroupCollection> {
    return this.call<GroupCollection>("GET", GROUPS, {
      pathParams: productPath(params),
      query: listQuery(list),
      options,
    });
  }

  /** `HEAD .../products/{productId}/groups/{groupId}` — checks the group belongs to the product. */
  productGroupCheckEntityExists(params: ProductGroupParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("HEAD", GROUP, {
      pathParams: { ...productPath(params), groupId: params.groupId },
      options,
    });
  }

  /** `PUT .../products/{productId}/groups/{groupId}` — associates a group with the product. */
  productGroupCreateOrUpdate(params: ProductGroupParams, options: RequestOptions = {}): Promise<GroupContract> {
    return this.call<GroupContract>("PUT", GROUP, {
      pathParams: { ...productPath(params), groupId: params.groupId },
      options,
    });
  }

  /** `DELETE .../products/{productId}/groups/{groupId}` — removes the group from the product. */
  productGroupDelete(params: ProductGroupParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", GROUP, {
      pathParams: { ...productPath(params), groupId: params.groupId },
      options,
    });
  }

  /** `GET .../products/{productId}/subscriptions` — lists the subscriptions to a product. */
  productSubscriptionsList(
    params: ProductParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<SubscriptionCollection> {
    return this.call<SubscriptionCollection>("GET", SUBSCRIPTIONS, {
      pathParams: productPath(params),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../products/{productId}/policies` — gets the policy configuration at the product level. */
  productPolicyListByProduct(params: ProductParams, options: RequestOptions = {}): Promise<PolicyCollection> {
    return this.call<PolicyCollection>("GET", POLICIES, { pathParams: productPath(params), options });
  }

  /** `HEAD .../products/{productId}/policies/{policyId}` — gets the ETag of the product policy. */
  productPolicyGetEntityTag(params: ProductPolicyParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("HEAD", POLICY, {
      pathParams: { ...productPath(params), policyId: params.policyId },
      options,
    });
  }

  /** `GET .../products/{productId}/policies/{policyId}` — gets the product policy configuration. */
  productPolicyGet(
    params: ProductPolicyParams,
    format: PolicyFormat = "xml",
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.call<PolicyContract>("GET", POLICY, {
      pathParams: { ...productPath(params), policyId: params.policyId },
      query: { format },
      options,
    });
  }

  /** `PUT .../products/{productId}/policies/{policyId}` — creates or updates the product policy. */
  productPolicyCreateOrUpdate(
    params: ProductPolicyParams,
    body: PolicyContract,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.call<PolicyContract>("PUT", POLICY, {
      pathParams: { ...productPath(params), policyId: params.policyId },
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
      body,
      options,
    });
  }

  /** `DELETE .../products/{productId}/policies/{policyId}` — deletes the product policy. */
  productPolicyDelete(params: ProductPolicyParams, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", POLICY, {
      pathParams: { ...productPath(params), policyId: params.policyId },
      headers: { "If-Match": ifMatch },
      options,
    });
  }

  /** `GET .../products/{productId}/tags` — lists all tags associated with the product. */
  tagListByProduct(params: ProductParams, list: ListOptions = {}, options: RequestOptions = {}): Promise<TagCollection> {
    return this.call<TagCollection>("GET", TAGS, {
      pathParams: productPath(params),
      query: listQuery(list),
      options,
    });
  }

  /** `HEAD .../products/{productId}/tags/{tagId}` — gets the entity state version of the tag. */
  tagGetEntityStateByProduct(params: ProductTagParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("HEAD", TAG, {
      pathParams: { ...productPath(params), tagId: params.tagId },
      options,
    });
  }

  /** `GET .../products/{productId}/tags/{tagId}` — gets the tag associated with the product. */
  tagGetByProduct(params: ProductTagParams, options: RequestOptions = {}): Promise<TagContract> {
    return this.call<TagContract>("GET", TAG, {
      pathParams: { ...productPath(params), tagId: params.tagId },
      options,
    });
  }

  /** `PUT .../products/{productId}/tags/{tagId}` — assigns the tag to the product. */
  tagAssignToProduct(params: ProductTagParams, options: RequestOptions = {}): Promise<TagContract> {
    return this.call<TagContract>("PUT", TAG, {
      pathParams: { ...productPath(params), tagId: params.tagId },
      options,
    });
  }

  /** `DELETE .../products/{productId}/tags/{tagId}` — detaches the tag from the product. */
  tagDetachFromProduct(params: ProductTagParams, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", TAG, {
      pathParams: { ...productPath(params), tagId: params.tagId },
      options,
    });
  }

  private async call<T>(method: string, path: string, config: CallConfig = {}): Promise<T> {
    const options = config.options ?? {};
    const responseType: ResponseType = config.responseType ?? "json";
    const url = this.buildUrl(path, config.pathParams ?? {}, {
      ...(config.query ?? {}),
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeader(value));
        }
        headers.set("Accept", responseType === "text" ? "*/*" : JSON_CONTENT);
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(key, sanitizeHeader(value));
        }
        const token = typeof this.accessToken === "function" ? await this.accessToken() : this.accessToken;
        if (token) {
          headers.set("Authorization", sanitizeHeader(`Bearer ${token}`));
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          headers.set("Content-Type", JSON_CONTENT);
          body = JSON.stringify(config.body);
        }
        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.status, responseType);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.delay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || options.signal?.aborted === true || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }

  private delay(response: Response, attempt: number): number {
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
