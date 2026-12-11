/**
 * Zero-dependency TypeScript SDK for the Azure API Management Products API
 * (`apisguru-apis-azure.com-apimanagement-apimproducts-2018-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  DEFAULT_BASE_DELAY_MS,
  DEFAULT_MAX_RETRIES,
  DEFAULT_TIMEOUT_MS,
  RETRYABLE_STATUS,
  TimeoutError,
  isAborted,
  retryDelay,
  sleepWithSignal,
} from "./http";
import {
  SecurityError,
  assertSafeBodySize,
  assertSafeJson,
  assertSafeUrl,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizePathSegment,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PRODUCTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/products";
const PRODUCT_PATH = `${PRODUCTS_PATH}/{productId}`;
const PRODUCT_APIS_PATH = `${PRODUCT_PATH}/apis`;
const PRODUCT_API_PATH = `${PRODUCT_APIS_PATH}/{apiId}`;
const PRODUCT_GROUPS_PATH = `${PRODUCT_PATH}/groups`;
const PRODUCT_GROUP_PATH = `${PRODUCT_GROUPS_PATH}/{groupId}`;
const PRODUCT_POLICIES_PATH = `${PRODUCT_PATH}/policies`;
const PRODUCT_POLICY_PATH = `${PRODUCT_POLICIES_PATH}/{policyId}`;
const PRODUCT_SUBSCRIPTIONS_PATH = `${PRODUCT_PATH}/subscriptions`;
const PRODUCT_TAGS_PATH = `${PRODUCT_PATH}/tags`;
const PRODUCT_TAG_PATH = `${PRODUCT_TAGS_PATH}/{tagId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PRODUCTS_PATH, operationId: "Product_ListByService" },
  { method: "DELETE", path: PRODUCT_PATH, operationId: "Product_Delete" },
  { method: "GET", path: PRODUCT_PATH, operationId: "Product_Get" },
  { method: "HEAD", path: PRODUCT_PATH, operationId: "Product_GetEntityTag" },
  { method: "PATCH", path: PRODUCT_PATH, operationId: "Product_Update" },
  { method: "PUT", path: PRODUCT_PATH, operationId: "Product_CreateOrUpdate" },
  { method: "GET", path: PRODUCT_APIS_PATH, operationId: "ProductApi_ListByProduct" },
  { method: "DELETE", path: PRODUCT_API_PATH, operationId: "ProductApi_Delete" },
  { method: "HEAD", path: PRODUCT_API_PATH, operationId: "ProductApi_CheckEntityExists" },
  { method: "PUT", path: PRODUCT_API_PATH, operationId: "ProductApi_CreateOrUpdate" },
  { method: "GET", path: PRODUCT_GROUPS_PATH, operationId: "ProductGroup_ListByProduct" },
  { method: "DELETE", path: PRODUCT_GROUP_PATH, operationId: "ProductGroup_Delete" },
  { method: "HEAD", path: PRODUCT_GROUP_PATH, operationId: "ProductGroup_CheckEntityExists" },
  { method: "PUT", path: PRODUCT_GROUP_PATH, operationId: "ProductGroup_CreateOrUpdate" },
  { method: "GET", path: PRODUCT_POLICIES_PATH, operationId: "ProductPolicy_ListByProduct" },
  { method: "DELETE", path: PRODUCT_POLICY_PATH, operationId: "ProductPolicy_Delete" },
  { method: "GET", path: PRODUCT_POLICY_PATH, operationId: "ProductPolicy_Get" },
  { method: "HEAD", path: PRODUCT_POLICY_PATH, operationId: "ProductPolicy_GetEntityTag" },
  { method: "PUT", path: PRODUCT_POLICY_PATH, operationId: "ProductPolicy_CreateOrUpdate" },
  { method: "GET", path: PRODUCT_SUBSCRIPTIONS_PATH, operationId: "ProductSubscriptions_List" },
  { method: "GET", path: PRODUCT_TAGS_PATH, operationId: "Tag_ListByProduct" },
  { method: "DELETE", path: PRODUCT_TAG_PATH, operationId: "Tag_DetachFromProduct" },
  { method: "GET", path: PRODUCT_TAG_PATH, operationId: "Tag_GetByProduct" },
  { method: "HEAD", path: PRODUCT_TAG_PATH, operationId: "Tag_GetEntityStateByProduct" },
  { method: "PUT", path: PRODUCT_TAG_PATH, operationId: "Tag_AssignToProduct" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Supplies a fresh OAuth access token; may resolve asynchronously. */
export type TokenProvider = () => string | Promise<string>;

/** Product publication state. */
export type ProductState = "notPublished" | "published";

/** Policy content format. */
export type PolicyContentFormat = "xml" | "xml-link" | "rawxml" | "rawxml-link";

/** Product entity base parameters. */
export interface ProductEntityBaseProperties {
  readonly approvalRequired?: boolean;
  readonly description?: string;
  readonly state?: ProductState;
  readonly subscriptionRequired?: boolean;
  readonly subscriptionsLimit?: number;
  readonly terms?: string;
}

/** Product profile. */
export interface ProductProfile {
  readonly displayName?: string;
}

/** Product contract properties. */
export interface ProductContractProperties extends ProductEntityBaseProperties, ProductProfile {}

/** Product details contract. */
export interface ProductContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ProductContractProperties;
}

/** Paged product list representation. */
export interface ProductCollection {
  readonly value?: readonly ProductContract[];
  readonly nextLink?: string;
}

/** Api version set of an API. */
export interface ApiVersionSetContract {
  readonly description?: string;
  readonly id?: string;
  readonly versionHeaderName?: string;
  readonly versionQueryName?: string;
  readonly versioningScheme?: "Segment" | "Query" | "Header";
}

/** API contract properties. */
export interface ApiContractProperties {
  readonly apiRevision?: string;
  readonly apiRevisionDescription?: string;
  readonly apiVersion?: string;
  readonly apiVersionDescription?: string;
  readonly apiVersionSetId?: string;
  readonly description?: string;
  readonly displayName?: string;
  readonly isCurrent?: boolean;
  readonly isOnline?: boolean;
  readonly path?: string;
  readonly protocols?: readonly string[];
  readonly serviceUrl?: string;
  readonly subscriptionRequired?: boolean;
  readonly type?: "http" | "soap";
  readonly apiVersionSet?: ApiVersionSetContract;
}

/** API details contract. */
export interface ApiContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: ApiContractProperties;
}

/** Paged API list representation. */
export interface ApiCollection {
  readonly value?: readonly ApiContract[];
  readonly nextLink?: string;
}

/** Group contract properties. */
export interface GroupContractProperties {
  readonly builtIn?: boolean;
  readonly description?: string;
  readonly displayName?: string;
  readonly externalId?: string;
  readonly type?: "custom" | "system" | "external";
}

/** Group contract details. */
export interface GroupContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: GroupContractProperties;
}

/** Paged group list representation. */
export interface GroupCollection {
  readonly value?: readonly GroupContract[];
  readonly nextLink?: string;
}

/** Policy contract properties. */
export interface PolicyContractProperties {
  readonly contentFormat?: PolicyContentFormat;
  readonly policyContent?: string;
}

/** Policy contract details. */
export interface PolicyContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PolicyContractProperties;
}

/** Paged policy list representation. */
export interface PolicyCollection {
  readonly value?: readonly PolicyContract[];
  readonly nextLink?: string;
}

/** Subscription contract properties. */
export interface SubscriptionContractProperties {
  readonly allowTracing?: boolean;
  readonly createdDate?: string;
  readonly displayName?: string;
  readonly endDate?: string;
  readonly expirationDate?: string;
  readonly notificationDate?: string;
  readonly ownerId?: string;
  readonly primaryKey?: string;
  readonly scope?: string;
  readonly secondaryKey?: string;
  readonly startDate?: string;
  readonly state?: "suspended" | "active" | "expired" | "submitted" | "rejected" | "cancelled";
  readonly stateComment?: string;
}

/** Subscription details contract. */
export interface SubscriptionContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: SubscriptionContractProperties;
}

/** Paged subscription list representation. */
export interface SubscriptionCollection {
  readonly value?: readonly SubscriptionContract[];
  readonly nextLink?: string;
}

/** Tag contract properties. */
export interface TagContractProperties {
  readonly displayName?: string;
}

/** Tag contract details. */
export interface TagContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: TagContractProperties;
}

/** Paged tag list representation. */
export interface TagCollection {
  readonly value?: readonly TagContract[];
  readonly nextLink?: string;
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

/** Error response. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Normalized result for operations with no JSON payload. */
export interface OperationResult {
  readonly status: number;
  readonly etag: string | null;
}

/** Path parameters shared by every operation of this API. */
export interface ServicePathParams {
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
  /** Version of the API to be used with the client request. */
  apiVersion?: string;
}

/** OData paging parameters shared by list operations. */
export interface PagingParams {
  /** OData filter expression. */
  filter?: string;
  /** Number of records to return (minimum 1). */
  top?: number;
  /** Number of records to skip (minimum 0). */
  skip?: number;
}

/** Parameters accepted by product list operations. */
export interface ListProductsParams extends ServicePathParams, PagingParams {
  /** When true the response contains an array of groups visible to the product. */
  expandGroups?: boolean;
  /** Products which are part of a specific tag. */
  tags?: string;
}

/** Parameters accepted by operations addressing a single product. */
export interface ProductParams extends ServicePathParams {
  /** Product identifier, unique in the service instance. */
  productId: string;
  /** ETag of the entity, required for delete and update. */
  ifMatch?: string;
}

/** Parameters accepted by nested product collection operations. */
export interface ProductChildListParams extends ProductParams, PagingParams {}

/** Parameters accepted by operations addressing an API of a product. */
export interface ProductApiParams extends ProductParams {
  /** API revision identifier. */
  apiId: string;
}

/** Parameters accepted by operations addressing a group of a product. */
export interface ProductGroupParams extends ProductParams {
  /** Group identifier. */
  groupId: string;
}

/** Parameters accepted by operations addressing a product policy. */
export interface ProductPolicyParams extends ProductParams {
  /** The identifier of the policy (`policy`). */
  policyId: string;
}

/** Parameters accepted by operations addressing a tag of a product. */
export interface ProductTagParams extends ProductParams {
  /** Tag identifier. */
  tagId: string;
}

/** Product create/update request body. */
export interface ProductContractBody {
  readonly properties?: ProductContractProperties;
}

/** Parameters accepted by {@link ProductClient.productDelete}. */
export interface DeleteProductParams extends ProductParams {
  /** Delete existing subscriptions associated with the product or not. */
  deleteSubscriptions?: boolean;
}

/** Parameters accepted by {@link ProductClient.productUpdate}. */
export interface UpdateProductParams extends ProductParams {
  /** ETag of the entity. */
  ifMatch: string;
  /** Update parameters. */
  body: ProductContractBody;
}

/** Parameters accepted by {@link ProductClient.productCreateOrUpdate}. */
export interface CreateOrUpdateProductParams extends ProductParams {
  /** Create or update parameters. */
  body: ProductContractBody;
}

/** Policy create/update request body. */
export interface PolicyContractBody {
  readonly properties?: PolicyContractProperties;
}

/** Parameters accepted by {@link ProductClient.productPolicyCreateOrUpdate}. */
export interface CreateOrUpdatePolicyParams extends ProductPolicyParams {
  /** The policy contents to apply. */
  body: PolicyContractBody;
}

/** Constructor options for {@link ProductClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /**
   * Single-flight OAuth refresh hook. Called at most once for any number of
   * concurrent requests that observe an expired token; every waiter reuses the
   * same resolved token.
   */
  refreshToken?: TokenProvider;
  /** Status codes that trigger a token refresh before retrying (default `401`). */
  refreshOnStatus?: readonly number[];
  /** Default `api-version` query value (default `2018-06-01-preview`). */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum JSON body nesting depth accepted (default 32). */
  maxBodyDepth?: number;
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
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-01-preview";
const DEFAULT_REFRESH_ON_STATUS: readonly number[] = [401];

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

interface RequestInput {
  readonly method: string;
  readonly path: string;
  readonly query: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure API Management Products API.
 *
 * @example
 * const client = new ProductClient({ subscriptionId, accessToken });
 * const page = await client.productListByService({ resourceGroupName: "rg1", serviceName: "apimService1" });
 */
export class ProductClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly refreshTokenFn: TokenProvider | undefined;
  private readonly refreshOnStatus: ReadonlySet<number>;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxBodyDepth: number;
  private readonly fetchFn: FetchLike;
  private accessToken: string | undefined;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.accessToken = options.accessToken;
    this.refreshTokenFn = options.refreshToken;
    this.refreshOnStatus = new Set<number>(options.refreshOnStatus ?? DEFAULT_REFRESH_ON_STATUS);
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.baseDelayMs = options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS;
    this.maxBodyDepth = options.maxBodyDepth ?? 32;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Currently held bearer token, if any. */
  get currentToken(): string | undefined {
    return this.accessToken;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const url = assertSafeUrl(this.baseUrl, path);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      return value === undefined ? match : sanitizePathSegment(key, value);
    });
  }

  /**
   * Obtain a token through the refresh hook, collapsing every concurrent
   * caller onto a single in-flight refresh (OAuth refresh mutex).
   */
  async refreshAccessToken(): Promise<string> {
    if (this.refreshTokenFn === undefined) {
      return this.accessToken ?? "";
    }
    if (this.refreshInFlight !== null) {
      return this.refreshInFlight;
    }
    const pending = Promise.resolve(this.refreshTokenFn()).then((token) => {
      this.accessToken = token;
      return token;
    });
    this.refreshInFlight = pending;
    try {
      return await pending;
    } finally {
      if (this.refreshInFlight === pending) {
        this.refreshInFlight = null;
      }
    }
  }

  private values(params: ProductParams): Record<string, string> {
    return {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      productId: params.productId,
    };
  }

  private extraValues(params: ProductParams, key: string, value: string): Record<string, string> {
    return { ...this.values(params), [key]: value };
  }

  private pagingQuery(params: ServicePathParams & PagingParams): Record<string, QueryValue> {
    return {
      "$filter": params.filter,
      "$top": params.top,
      "$skip": params.skip,
      "api-version": params.apiVersion ?? this.apiVersion,
    };
  }

  private versionQuery(params: ServicePathParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  /** `GET .../products` (`Product_ListByService`) — lists a collection of products. */
  async productListByService(
    params: ListProductsParams,
    options: RequestOptions = {}
  ): Promise<ProductCollection> {
    return this.request<ProductCollection>({
      method: "GET",
      path: this.resolvePath(PRODUCTS_PATH, {
        subscriptionId: this.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
      }),
      query: {
        ...this.pagingQuery(params),
        expandGroups: params.expandGroups,
        tags: params.tags,
      },
      options,
    });
  }

  /** `DELETE .../products/{productId}` (`Product_Delete`) — deletes a product. */
  async productDelete(
    params: DeleteProductParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    if (params.ifMatch === undefined) {
      throw new Error("If-Match header is required for productDelete");
    }
    return this.request<OperationResult>({
      method: "DELETE",
      path: this.resolvePath(PRODUCT_PATH, this.values(params)),
      query: { ...this.versionQuery(params), deleteSubscriptions: params.deleteSubscriptions },
      headers: { "If-Match": params.ifMatch },
      options,
    });
  }

  /** `GET .../products/{productId}` (`Product_Get`) — gets the product details. */
  async productGet(params: ProductParams, options: RequestOptions = {}): Promise<ProductContract> {
    return this.request<ProductContract>({
      method: "GET",
      path: this.resolvePath(PRODUCT_PATH, this.values(params)),
      query: this.versionQuery(params),
      options,
    });
  }

  /** `HEAD .../products/{productId}` (`Product_GetEntityTag`) — gets the ETag. */
  async productGetEntityTag(
    params: ProductParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request<OperationResult>({
      method: "HEAD",
      path: this.resolvePath(PRODUCT_PATH, this.values(params)),
      query: this.versionQuery(params),
      options,
    });
  }

  /** `PATCH .../products/{productId}` (`Product_Update`) — updates a product. */
  async productUpdate(
    params: UpdateProductParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request<OperationResult>({
      method: "PATCH",
      path: this.resolvePath(PRODUCT_PATH, this.values(params)),
      query: this.versionQuery(params),
      headers: { "If-Match": params.ifMatch },
      body: params.body,
      options,
    });
  }

  /** `PUT .../products/{productId}` (`Product_CreateOrUpdate`) — creates or updates. */
  async productCreateOrUpdate(
    params: CreateOrUpdateProductParams,
    options: RequestOptions = {}
  ): Promise<ProductContract> {
    const headers: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      headers["If-Match"] = params.ifMatch;
    }
    return this.request<ProductContract>({
      method: "PUT",
      path: this.resolvePath(PRODUCT_PATH, this.values(params)),
      query: this.versionQuery(params),
      headers,
      body: params.body,
      options,
    });
  }

  /** `GET .../products/{productId}/apis` (`ProductApi_ListByProduct`) — lists product APIs. */
  async productApiListByProduct(
    params: ProductChildListParams,
    options: RequestOptions = {}
  ): Promise<ApiCollection> {
    return this.request<ApiCollection>({
      method: "GET",
      path: this.resolvePath(PRODUCT_APIS_PATH, this.values(params)),
      query: this.pagingQuery(params),
      options,
    });
  }

  /** `DELETE .../products/{productId}/apis/{apiId}` (`ProductApi_Delete`). */
  async productApiDelete(
    params: ProductApiParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request<OperationResult>({
      method: "DELETE",
      path: this.resolvePath(PRODUCT_API_PATH, this.extraValues(params, "apiId", params.apiId)),
      query: this.versionQuery(params),
      options,
    });
  }

  /** `HEAD .../products/{productId}/apis/{apiId}` (`ProductApi_CheckEntityExists`). */
  async productApiCheckEntityExists(
    params: ProductApiParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request<OperationResult>({
      method: "HEAD",
      path: this.resolvePath(PRODUCT_API_PATH, this.extraValues(params, "apiId", params.apiId)),
      query: this.versionQuery(params),
      options,
    });
  }

  /** `PUT .../products/{productId}/apis/{apiId}` (`ProductApi_CreateOrUpdate`). */
  async productApiCreateOrUpdate(
    params: ProductApiParams,
    options: RequestOptions = {}
  ): Promise<ApiContract> {
    return this.request<ApiContract>({
      method: "PUT",
      path: this.resolvePath(PRODUCT_API_PATH, this.extraValues(params, "apiId", params.apiId)),
      query: this.versionQuery(params),
      options,
    });
  }

  /** `GET .../products/{productId}/groups` (`ProductGroup_ListByProduct`). */
  async productGroupListByProduct(
    params: ProductChildListParams,
    options: RequestOptions = {}
  ): Promise<GroupCollection> {
    return this.request<GroupCollection>({
      method: "GET",
      path: this.resolvePath(PRODUCT_GROUPS_PATH, this.values(params)),
      query: this.pagingQuery(params),
      options,
    });
  }

  /** `DELETE .../products/{productId}/groups/{groupId}` (`ProductGroup_Delete`). */
  async productGroupDelete(
    params: ProductGroupParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request<OperationResult>({
      method: "DELETE",
      path: this.resolvePath(PRODUCT_GROUP_PATH, this.extraValues(params, "groupId", params.groupId)),
      query: this.versionQuery(params),
      options,
    });
  }

  /** `HEAD .../products/{productId}/groups/{groupId}` (`ProductGroup_CheckEntityExists`). */
  async productGroupCheckEntityExists(
    params: ProductGroupParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request<OperationResult>({
      method: "HEAD",
      path: this.resolvePath(PRODUCT_GROUP_PATH, this.extraValues(params, "groupId", params.groupId)),
      query: this.versionQuery(params),
      options,
    });
  }

  /** `PUT .../products/{productId}/groups/{groupId}` (`ProductGroup_CreateOrUpdate`). */
  async productGroupCreateOrUpdate(
    params: ProductGroupParams,
    options: RequestOptions = {}
  ): Promise<GroupContract> {
    return this.request<GroupContract>({
      method: "PUT",
      path: this.resolvePath(PRODUCT_GROUP_PATH, this.extraValues(params, "groupId", params.groupId)),
      query: this.versionQuery(params),
      options,
    });
  }

  /** `GET .../products/{productId}/policies` (`ProductPolicy_ListByProduct`). */
  async productPolicyListByProduct(
    params: ProductParams,
    options: RequestOptions = {}
  ): Promise<PolicyCollection> {
    return this.request<PolicyCollection>({
      method: "GET",
      path: this.resolvePath(PRODUCT_POLICIES_PATH, this.values(params)),
      query: this.versionQuery(params),
      options,
    });
  }

  /** `DELETE .../products/{productId}/policies/{policyId}` (`ProductPolicy_Delete`). */
  async productPolicyDelete(
    params: ProductPolicyParams & { ifMatch: string },
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request<OperationResult>({
      method: "DELETE",
      path: this.resolvePath(
        PRODUCT_POLICY_PATH,
        this.extraValues(params, "policyId", params.policyId)
      ),
      query: this.versionQuery(params),
      headers: { "If-Match": params.ifMatch },
      options,
    });
  }

  /** `GET .../products/{productId}/policies/{policyId}` (`ProductPolicy_Get`). */
  async productPolicyGet(
    params: ProductPolicyParams,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.request<PolicyContract>({
      method: "GET",
      path: this.resolvePath(
        PRODUCT_POLICY_PATH,
        this.extraValues(params, "policyId", params.policyId)
      ),
      query: this.versionQuery(params),
      options,
    });
  }

  /** `HEAD .../products/{productId}/policies/{policyId}` (`ProductPolicy_GetEntityTag`). */
  async productPolicyGetEntityTag(
    params: ProductPolicyParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request<OperationResult>({
      method: "HEAD",
      path: this.resolvePath(
        PRODUCT_POLICY_PATH,
        this.extraValues(params, "policyId", params.policyId)
      ),
      query: this.versionQuery(params),
      options,
    });
  }

  /** `PUT .../products/{productId}/policies/{policyId}` (`ProductPolicy_CreateOrUpdate`). */
  async productPolicyCreateOrUpdate(
    params: CreateOrUpdatePolicyParams,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    const headers: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      headers["If-Match"] = params.ifMatch;
    }
    return this.request<PolicyContract>({
      method: "PUT",
      path: this.resolvePath(
        PRODUCT_POLICY_PATH,
        this.extraValues(params, "policyId", params.policyId)
      ),
      query: this.versionQuery(params),
      headers,
      body: params.body,
      options,
    });
  }

  /** `GET .../products/{productId}/subscriptions` (`ProductSubscriptions_List`). */
  async productSubscriptionsList(
    params: ProductChildListParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionCollection> {
    return this.request<SubscriptionCollection>({
      method: "GET",
      path: this.resolvePath(PRODUCT_SUBSCRIPTIONS_PATH, this.values(params)),
      query: this.pagingQuery(params),
      options,
    });
  }

  /** `GET .../products/{productId}/tags` (`Tag_ListByProduct`). */
  async tagListByProduct(
    params: ProductChildListParams,
    options: RequestOptions = {}
  ): Promise<TagCollection> {
    return this.request<TagCollection>({
      method: "GET",
      path: this.resolvePath(PRODUCT_TAGS_PATH, this.values(params)),
      query: this.pagingQuery(params),
      options,
    });
  }

  /** `DELETE .../products/{productId}/tags/{tagId}` (`Tag_DetachFromProduct`). */
  async tagDetachFromProduct(
    params: ProductTagParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request<OperationResult>({
      method: "DELETE",
      path: this.resolvePath(PRODUCT_TAG_PATH, this.extraValues(params, "tagId", params.tagId)),
      query: this.versionQuery(params),
      options,
    });
  }

  /** `GET .../products/{productId}/tags/{tagId}` (`Tag_GetByProduct`). */
  async tagGetByProduct(
    params: ProductTagParams,
    options: RequestOptions = {}
  ): Promise<TagContract> {
    return this.request<TagContract>({
      method: "GET",
      path: this.resolvePath(PRODUCT_TAG_PATH, this.extraValues(params, "tagId", params.tagId)),
      query: this.versionQuery(params),
      options,
    });
  }

  /** `HEAD .../products/{productId}/tags/{tagId}` (`Tag_GetEntityStateByProduct`). */
  async tagGetEntityStateByProduct(
    params: ProductTagParams,
    options: RequestOptions = {}
  ): Promise<OperationResult> {
    return this.request<OperationResult>({
      method: "HEAD",
      path: this.resolvePath(PRODUCT_TAG_PATH, this.extraValues(params, "tagId", params.tagId)),
      query: this.versionQuery(params),
      options,
    });
  }

  /** `PUT .../products/{productId}/tags/{tagId}` (`Tag_AssignToProduct`). */
  async tagAssignToProduct(
    params: ProductTagParams,
    options: RequestOptions = {}
  ): Promise<TagContract> {
    return this.request<TagContract>({
      method: "PUT",
      path: this.resolvePath(PRODUCT_TAG_PATH, this.extraValues(params, "tagId", params.tagId)),
      query: this.versionQuery(params),
      options,
    });
  }

  private async request<T>(input: RequestInput): Promise<T> {
    const url = this.buildUrl(input.path, input.query);
    const callerSignal = input.options.signal;
    if (isAborted(callerSignal)) {
      throw new Error(`Request aborted: ${input.method} ${input.path}`);
    }
    let lastError: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        if (isAborted(callerSignal)) {
          controller.abort();
        }
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        for (const [key, value] of Object.entries(input.headers ?? {})) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let body: string | undefined;
        if (input.body !== undefined) {
          assertSafeJson(input.body, this.maxBodyDepth);
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(input.body);
          assertSafeBodySize(body);
        }

        const response = await this.fetchFn(url, {
          method: input.method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          const payload =
            parsed === undefined
              ? { status: response.status, etag: response.headers.get("ETag") }
              : parsed;
          return payload as T;
        }
        if (
          !refreshed &&
          this.refreshTokenFn !== undefined &&
          this.refreshOnStatus.has(response.status)
        ) {
          refreshed = true;
          await this.refreshAccessToken();
          attempt -= 1;
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleepWithSignal(
            retryDelay(response.headers.get("Retry-After"), attempt, this.baseDelayMs),
            callerSignal
          );
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${input.method} ${input.path}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (timedOut && !isAborted(callerSignal)) {
          lastError = new TimeoutError(this.timeoutMs);
          if (attempt < this.maxRetries) {
            await sleepWithSignal(this.baseDelayMs * (attempt + 1), callerSignal);
            continue;
          }
          throw lastError;
        }
        if (
          error instanceof ApiError ||
          error instanceof SecurityError ||
          isAborted(callerSignal)
        ) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleepWithSignal(this.baseDelayMs * (attempt + 1), callerSignal);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${input.method} ${input.path}`);
  }
}

/** Backwards-compatible alias of {@link ProductClient}. */
export const OrchidClient = ProductClient;
/** Instance type of {@link ProductClient}. */
export type OrchidClient = ProductClient;

/** Convenience factory mirroring `new ProductClient(options)`. */
export function createClient(options: ClientOptions = {}): ProductClient {
  return new ProductClient(options);
}
