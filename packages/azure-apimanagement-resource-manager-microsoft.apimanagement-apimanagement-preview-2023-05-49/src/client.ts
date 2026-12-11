/**
 * Zero-dependency TypeScript SDK for the Azure API Management Product
 * resource provider (`Microsoft.ApiManagement` `2023-05-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ApiError, HttpClient } from "./http";
import type {
  ApiCollection,
  ApiContract,
  ClientOptions,
  EndpointSpec,
  GroupCollection,
  GroupContract,
  LinkWrite,
  PageQuery,
  PathValue,
  PolicyCollection,
  PolicyContract,
  PolicyWrite,
  ProductApiLinkCollection,
  ProductApiLinkContract,
  ProductCollection,
  ProductContract,
  ProductGroupLinkCollection,
  ProductGroupLinkContract,
  ProductScope,
  ProductWrite,
  QueryValue,
  RequestOptions,
  ServiceScope,
  SubscriptionCollection,
  TagCollection,
  TagContract,
  WikiCollection,
  WikiContract,
  WikiWrite,
} from "./types";

export { ApiError };

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const SERVICE = `${SUBSCRIPTIONS}/providers/Microsoft.ApiManagement/service/{serviceName}`;
const PRODUCTS = `${SERVICE}/products`;
const PRODUCT = `${PRODUCTS}/{productId}`;
const PRODUCT_APIS = `${PRODUCT}/apis`;
const PRODUCT_APIS_ID = `${PRODUCT_APIS}/{apiId}`;
const PRODUCT_GROUPS = `${PRODUCT}/groups`;
const PRODUCT_GROUPS_ID = `${PRODUCT_GROUPS}/{groupId}`;
const PRODUCT_POLICIES = `${PRODUCT}/policies`;
const PRODUCT_POLICY = `${PRODUCT_POLICIES}/{policyId}`;
const PRODUCT_SUBSCRIPTIONS = `${PRODUCT}/subscriptions`;
const PRODUCT_TAGS = `${PRODUCT}/tags`;
const PRODUCT_TAG = `${PRODUCT_TAGS}/{tagId}`;
const PRODUCT_WIKIS = `${PRODUCT}/wikis`;
const PRODUCT_WIKI = `${PRODUCT_WIKIS}/default`;
const PRODUCT_API_LINKS = `${PRODUCT}/apiLinks`;
const PRODUCT_API_LINK = `${PRODUCT_API_LINKS}/{apiLinkId}`;
const PRODUCT_GROUP_LINKS = `${PRODUCT}/groupLinks`;
const PRODUCT_GROUP_LINK = `${PRODUCT_GROUP_LINKS}/{groupLinkId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PRODUCTS, operationId: "Product_ListByService" },
  { method: "DELETE", path: PRODUCT, operationId: "Product_Delete" },
  { method: "GET", path: PRODUCT, operationId: "Product_Get" },
  { method: "HEAD", path: PRODUCT, operationId: "Product_GetEntityTag" },
  { method: "PATCH", path: PRODUCT, operationId: "Product_Update" },
  { method: "PUT", path: PRODUCT, operationId: "Product_CreateOrUpdate" },
  { method: "GET", path: PRODUCT_APIS, operationId: "ProductApi_ListByProduct" },
  { method: "DELETE", path: PRODUCT_APIS_ID, operationId: "ProductApi_Delete" },
  { method: "HEAD", path: PRODUCT_APIS_ID, operationId: "ProductApi_CheckEntityExists" },
  { method: "PUT", path: PRODUCT_APIS_ID, operationId: "ProductApi_CreateOrUpdate" },
  { method: "GET", path: PRODUCT_GROUPS, operationId: "ProductGroup_ListByProduct" },
  { method: "DELETE", path: PRODUCT_GROUPS_ID, operationId: "ProductGroup_Delete" },
  { method: "HEAD", path: PRODUCT_GROUPS_ID, operationId: "ProductGroup_CheckEntityExists" },
  { method: "PUT", path: PRODUCT_GROUPS_ID, operationId: "ProductGroup_CreateOrUpdate" },
  { method: "GET", path: PRODUCT_SUBSCRIPTIONS, operationId: "ProductSubscriptions_List" },
  { method: "GET", path: PRODUCT_POLICIES, operationId: "ProductPolicy_ListByProduct" },
  { method: "DELETE", path: PRODUCT_POLICY, operationId: "ProductPolicy_Delete" },
  { method: "GET", path: PRODUCT_POLICY, operationId: "ProductPolicy_Get" },
  { method: "HEAD", path: PRODUCT_POLICY, operationId: "ProductPolicy_GetEntityTag" },
  { method: "PUT", path: PRODUCT_POLICY, operationId: "ProductPolicy_CreateOrUpdate" },
  { method: "GET", path: PRODUCT_TAGS, operationId: "Tag_ListByProduct" },
  { method: "DELETE", path: PRODUCT_TAG, operationId: "Tag_DetachFromProduct" },
  { method: "GET", path: PRODUCT_TAG, operationId: "Tag_GetByProduct" },
  { method: "HEAD", path: PRODUCT_TAG, operationId: "Tag_GetEntityStateByProduct" },
  { method: "PUT", path: PRODUCT_TAG, operationId: "Tag_AssignToProduct" },
  { method: "HEAD", path: PRODUCT_WIKI, operationId: "ProductWiki_GetEntityTag" },
  { method: "GET", path: PRODUCT_WIKI, operationId: "ProductWiki_Get" },
  { method: "PUT", path: PRODUCT_WIKI, operationId: "ProductWiki_CreateOrUpdate" },
  { method: "PATCH", path: PRODUCT_WIKI, operationId: "ProductWiki_Update" },
  { method: "DELETE", path: PRODUCT_WIKI, operationId: "ProductWiki_Delete" },
  { method: "GET", path: PRODUCT_WIKIS, operationId: "ProductWikis_list" },
  { method: "GET", path: PRODUCT_API_LINKS, operationId: "ProductApiLink_ListByProduct" },
  { method: "GET", path: PRODUCT_API_LINK, operationId: "ProductApiLink_Get" },
  { method: "PUT", path: PRODUCT_API_LINK, operationId: "ProductApiLink_CreateOrUpdate" },
  { method: "DELETE", path: PRODUCT_API_LINK, operationId: "ProductApiLink_Delete" },
  { method: "GET", path: PRODUCT_GROUP_LINKS, operationId: "ProductGroupLink_ListByProduct" },
  { method: "GET", path: PRODUCT_GROUP_LINK, operationId: "ProductGroupLink_Get" },
  { method: "PUT", path: PRODUCT_GROUP_LINK, operationId: "ProductGroupLink_CreateOrUpdate" },
  { method: "DELETE", path: PRODUCT_GROUP_LINK, operationId: "ProductGroupLink_Delete" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-05-01-preview";

function scopePath(params: ServiceScope): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function productPath(params: ProductScope): Record<string, PathValue> {
  return { ...scopePath(params), productId: params.productId };
}

function pageQuery(params: PageQuery): Record<string, QueryValue> {
  return { $filter: params.filter, $top: params.top, $skip: params.skip };
}

function withPolicy(params: ProductScope & { readonly policyId?: string }): Record<string, PathValue> {
  return { ...productPath(params), policyId: params.policyId ?? "policy" };
}

/**
 * Typed client for the Azure API Management Product provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.listProducts({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly http: HttpClient;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.http = new HttpClient({
      baseUrl: this.baseUrl,
      apiVersion: options.apiVersion ?? DEFAULT_API_VERSION,
      accessToken: options.accessToken,
      headers: options.headers ?? {},
      timeoutMs: options.timeoutMs ?? 15_000,
      maxRetries: options.maxRetries ?? 2,
      baseDelayMs: options.baseDelayMs ?? 50,
      fetchFn: options.fetch ?? globalThis.fetch,
    });
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    return this.http.buildUrl(pathTemplate, pathParams, query);
  }

  private async call<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    init: { readonly body?: unknown; readonly headers?: Record<string, string | undefined> } = {}
  ): Promise<T> {
    const result = await this.http.send(method, pathTemplate, pathParams, query, { ...options, ...init });
    return result.data as T;
  }

  private async void(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    init: { readonly body?: unknown; readonly headers?: Record<string, string | undefined> } = {}
  ): Promise<void> {
    await this.http.send(method, pathTemplate, pathParams, query, { ...options, ...init });
  }

  private async head(
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions
  ): Promise<string | null> {
    const result = await this.http.send("HEAD", pathTemplate, pathParams, {}, options);
    return result.etag;
  }

  /** `GET .../products` — lists a collection of products. */
  listProducts(
    params: ServiceScope & PageQuery & { readonly expandGroups?: boolean; readonly tags?: string },
    options: RequestOptions = {}
  ): Promise<ProductCollection> {
    return this.call<ProductCollection>("GET", PRODUCTS, scopePath(params), {
      ...pageQuery(params),
      expandGroups: params.expandGroups,
      tags: params.tags,
    }, options);
  }

  /** `DELETE .../products/{productId}` — deletes a product. */
  deleteProduct(
    params: ProductScope & { readonly ifMatch: string; readonly deleteSubscriptions?: boolean },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.void("DELETE", PRODUCT, productPath(params), { deleteSubscriptions: params.deleteSubscriptions }, options, {
      headers: { "If-Match": params.ifMatch },
    });
  }

  /** `GET .../products/{productId}` — gets a product by identifier. */
  getProduct(params: ProductScope, options: RequestOptions = {}): Promise<ProductContract> {
    return this.call<ProductContract>("GET", PRODUCT, productPath(params), {}, options);
  }

  /** `HEAD .../products/{productId}` — gets the entity state (ETag) version. */
  getProductEntityTag(params: ProductScope, options: RequestOptions = {}): Promise<string | null> {
    return this.head(PRODUCT, productPath(params), options);
  }

  /** `PATCH .../products/{productId}` — updates an existing product. */
  updateProduct(
    params: ProductScope & { readonly ifMatch: string },
    body: ProductWrite,
    options: RequestOptions = {}
  ): Promise<ProductContract> {
    return this.call<ProductContract>("PATCH", PRODUCT, productPath(params), {}, options, {
      body: { properties: body },
      headers: { "If-Match": params.ifMatch },
    });
  }

  /** `PUT .../products/{productId}` — creates or updates a product. */
  createOrUpdateProduct(
    params: ProductScope & { readonly ifMatch?: string },
    body: ProductWrite,
    options: RequestOptions = {}
  ): Promise<ProductContract> {
    return this.call<ProductContract>("PUT", PRODUCT, productPath(params), {}, options, {
      body: { properties: body },
      headers: { "If-Match": params.ifMatch },
    });
  }

  /** `GET .../products/{productId}/apis` — lists APIs associated with a product. */
  listProductApis(params: ProductScope & PageQuery, options: RequestOptions = {}): Promise<ApiCollection> {
    return this.call<ApiCollection>("GET", PRODUCT_APIS, productPath(params), pageQuery(params), options);
  }

  /** `DELETE .../products/{productId}/apis/{apiId}` — removes an API from a product. */
  deleteProductApi(params: ProductScope & { readonly apiId: string }, options: RequestOptions = {}): Promise<void> {
    return this.void("DELETE", PRODUCT_APIS_ID, { ...productPath(params), apiId: params.apiId }, {}, options);
  }

  /** `HEAD .../products/{productId}/apis/{apiId}` — checks the API is in the product. */
  checkProductApiExists(
    params: ProductScope & { readonly apiId: string },
    options: RequestOptions = {}
  ): Promise<string | null> {
    return this.head(PRODUCT_APIS_ID, { ...productPath(params), apiId: params.apiId }, options);
  }

  /** `PUT .../products/{productId}/apis/{apiId}` — adds an API to a product. */
  addApiToProduct(params: ProductScope & { readonly apiId: string }, options: RequestOptions = {}): Promise<ApiContract> {
    return this.call<ApiContract>("PUT", PRODUCT_APIS_ID, { ...productPath(params), apiId: params.apiId }, {}, options);
  }

  /** `GET .../products/{productId}/groups` — lists groups associated with a product. */
  listProductGroups(params: ProductScope & PageQuery, options: RequestOptions = {}): Promise<GroupCollection> {
    return this.call<GroupCollection>("GET", PRODUCT_GROUPS, productPath(params), pageQuery(params), options);
  }

  /** `DELETE .../products/{productId}/groups/{groupId}` — removes a group from a product. */
  deleteProductGroup(
    params: ProductScope & { readonly groupId: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.void("DELETE", PRODUCT_GROUPS_ID, { ...productPath(params), groupId: params.groupId }, {}, options);
  }

  /** `HEAD .../products/{productId}/groups/{groupId}` — checks the group is in the product. */
  checkProductGroupExists(
    params: ProductScope & { readonly groupId: string },
    options: RequestOptions = {}
  ): Promise<string | null> {
    return this.head(PRODUCT_GROUPS_ID, { ...productPath(params), groupId: params.groupId }, options);
  }

  /** `PUT .../products/{productId}/groups/{groupId}` — associates a group with a product. */
  addGroupToProduct(
    params: ProductScope & { readonly groupId: string },
    options: RequestOptions = {}
  ): Promise<GroupContract> {
    return this.call<GroupContract>(
      "PUT",
      PRODUCT_GROUPS_ID,
      { ...productPath(params), groupId: params.groupId },
      {},
      options
    );
  }

  /** `GET .../products/{productId}/subscriptions` — lists product subscriptions. */
  listProductSubscriptions(params: ProductScope & PageQuery, options: RequestOptions = {}): Promise<SubscriptionCollection> {
    return this.call<SubscriptionCollection>(
      "GET",
      PRODUCT_SUBSCRIPTIONS,
      productPath(params),
      pageQuery(params),
      options
    );
  }

  /** `GET .../products/{productId}/policies` — gets the product policy configuration. */
  listProductPolicies(params: ProductScope, options: RequestOptions = {}): Promise<PolicyCollection> {
    return this.call<PolicyCollection>("GET", PRODUCT_POLICIES, productPath(params), {}, options);
  }

  /** `DELETE .../products/{productId}/policies/{policyId}` — deletes a product policy. */
  deleteProductPolicy(
    params: ProductScope & { readonly policyId?: string; readonly ifMatch: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.void("DELETE", PRODUCT_POLICY, withPolicy(params), {}, options, {
      headers: { "If-Match": params.ifMatch },
    });
  }

  /** `GET .../products/{productId}/policies/{policyId}` — gets a product policy. */
  getProductPolicy(
    params: ProductScope & { readonly policyId?: string; readonly format?: "xml" | "rawxml" },
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.call<PolicyContract>("GET", PRODUCT_POLICY, withPolicy(params), { format: params.format }, options);
  }

  /** `HEAD .../products/{productId}/policies/{policyId}` — gets the policy ETag. */
  getProductPolicyEntityTag(
    params: ProductScope & { readonly policyId?: string },
    options: RequestOptions = {}
  ): Promise<string | null> {
    return this.head(PRODUCT_POLICY, withPolicy(params), options);
  }

  /** `PUT .../products/{productId}/policies/{policyId}` — creates or updates a product policy. */
  createOrUpdateProductPolicy(
    params: ProductScope & { readonly policyId?: string; readonly ifMatch?: string },
    body: PolicyWrite,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.call<PolicyContract>("PUT", PRODUCT_POLICY, withPolicy(params), {}, options, {
      body,
      headers: { "If-Match": params.ifMatch },
    });
  }

  /** `GET .../products/{productId}/tags` — lists tags associated with a product. */
  listProductTags(params: ProductScope & PageQuery, options: RequestOptions = {}): Promise<TagCollection> {
    return this.call<TagCollection>("GET", PRODUCT_TAGS, productPath(params), pageQuery(params), options);
  }

  /** `DELETE .../products/{productId}/tags/{tagId}` — detaches a tag from a product. */
  detachTagFromProduct(params: ProductScope & { readonly tagId: string }, options: RequestOptions = {}): Promise<void> {
    return this.void("DELETE", PRODUCT_TAG, { ...productPath(params), tagId: params.tagId }, {}, options);
  }

  /** `GET .../products/{productId}/tags/{tagId}` — gets a tag associated with a product. */
  getProductTag(params: ProductScope & { readonly tagId: string }, options: RequestOptions = {}): Promise<TagContract> {
    return this.call<TagContract>("GET", PRODUCT_TAG, { ...productPath(params), tagId: params.tagId }, {}, options);
  }

  /** `HEAD .../products/{productId}/tags/{tagId}` — gets the tag entity state version. */
  getProductTagEntityState(
    params: ProductScope & { readonly tagId: string },
    options: RequestOptions = {}
  ): Promise<string | null> {
    return this.head(PRODUCT_TAG, { ...productPath(params), tagId: params.tagId }, options);
  }

  /** `PUT .../products/{productId}/tags/{tagId}` — assigns a tag to a product. */
  assignTagToProduct(
    params: ProductScope & { readonly tagId: string },
    options: RequestOptions = {}
  ): Promise<TagContract> {
    return this.call<TagContract>("PUT", PRODUCT_TAG, { ...productPath(params), tagId: params.tagId }, {}, options);
  }

  /** `HEAD .../products/{productId}/wikis/default` — gets the wiki entity state version. */
  getProductWikiEntityTag(params: ProductScope, options: RequestOptions = {}): Promise<string | null> {
    return this.head(PRODUCT_WIKI, productPath(params), options);
  }

  /** `GET .../products/{productId}/wikis/default` — gets the product wiki. */
  getProductWiki(params: ProductScope, options: RequestOptions = {}): Promise<WikiContract> {
    return this.call<WikiContract>("GET", PRODUCT_WIKI, productPath(params), {}, options);
  }

  /** `PUT .../products/{productId}/wikis/default` — creates or updates the product wiki. */
  createOrUpdateProductWiki(
    params: ProductScope & { readonly ifMatch?: string },
    body: WikiWrite,
    options: RequestOptions = {}
  ): Promise<WikiContract> {
    return this.call<WikiContract>("PUT", PRODUCT_WIKI, productPath(params), {}, options, {
      body,
      headers: { "If-Match": params.ifMatch },
    });
  }

  /** `PATCH .../products/{productId}/wikis/default` — updates the product wiki. */
  updateProductWiki(
    params: ProductScope & { readonly ifMatch: string },
    body: WikiWrite,
    options: RequestOptions = {}
  ): Promise<WikiContract> {
    return this.call<WikiContract>("PATCH", PRODUCT_WIKI, productPath(params), {}, options, {
      body,
      headers: { "If-Match": params.ifMatch },
    });
  }

  /** `DELETE .../products/{productId}/wikis/default` — deletes the product wiki. */
  deleteProductWiki(params: ProductScope & { readonly ifMatch: string }, options: RequestOptions = {}): Promise<void> {
    return this.void("DELETE", PRODUCT_WIKI, productPath(params), {}, options, {
      headers: { "If-Match": params.ifMatch },
    });
  }

  /** `GET .../products/{productId}/wikis` — lists the wikis of a product. */
  listProductWikis(params: ProductScope & PageQuery, options: RequestOptions = {}): Promise<WikiCollection> {
    return this.call<WikiCollection>("GET", PRODUCT_WIKIS, productPath(params), pageQuery(params), options);
  }

  /** `GET .../products/{productId}/apiLinks` — lists API links of a product. */
  listProductApiLinks(params: ProductScope & PageQuery, options: RequestOptions = {}): Promise<ProductApiLinkCollection> {
    return this.call<ProductApiLinkCollection>("GET", PRODUCT_API_LINKS, productPath(params), pageQuery(params), options);
  }

  /** `GET .../products/{productId}/apiLinks/{apiLinkId}` — gets a product API link. */
  getProductApiLink(
    params: ProductScope & { readonly apiLinkId: string },
    options: RequestOptions = {}
  ): Promise<ProductApiLinkContract> {
    return this.call<ProductApiLinkContract>(
      "GET",
      PRODUCT_API_LINK,
      { ...productPath(params), apiLinkId: params.apiLinkId },
      {},
      options
    );
  }

  /** `PUT .../products/{productId}/apiLinks/{apiLinkId}` — creates or updates a product API link. */
  createOrUpdateProductApiLink(
    params: ProductScope & { readonly apiLinkId: string },
    body: LinkWrite,
    options: RequestOptions = {}
  ): Promise<ProductApiLinkContract> {
    return this.call<ProductApiLinkContract>(
      "PUT",
      PRODUCT_API_LINK,
      { ...productPath(params), apiLinkId: params.apiLinkId },
      {},
      options,
      { body: { properties: body } }
    );
  }

  /** `DELETE .../products/{productId}/apiLinks/{apiLinkId}` — deletes a product API link. */
  deleteProductApiLink(
    params: ProductScope & { readonly apiLinkId: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.void("DELETE", PRODUCT_API_LINK, { ...productPath(params), apiLinkId: params.apiLinkId }, {}, options);
  }

  /** `GET .../products/{productId}/groupLinks` — lists group links of a product. */
  listProductGroupLinks(
    params: ProductScope & PageQuery,
    options: RequestOptions = {}
  ): Promise<ProductGroupLinkCollection> {
    return this.call<ProductGroupLinkCollection>(
      "GET",
      PRODUCT_GROUP_LINKS,
      productPath(params),
      pageQuery(params),
      options
    );
  }

  /** `GET .../products/{productId}/groupLinks/{groupLinkId}` — gets a product group link. */
  getProductGroupLink(
    params: ProductScope & { readonly groupLinkId: string },
    options: RequestOptions = {}
  ): Promise<ProductGroupLinkContract> {
    return this.call<ProductGroupLinkContract>(
      "GET",
      PRODUCT_GROUP_LINK,
      { ...productPath(params), groupLinkId: params.groupLinkId },
      {},
      options
    );
  }

  /** `PUT .../products/{productId}/groupLinks/{groupLinkId}` — creates or updates a product group link. */
  createOrUpdateProductGroupLink(
    params: ProductScope & { readonly groupLinkId: string },
    body: LinkWrite,
    options: RequestOptions = {}
  ): Promise<ProductGroupLinkContract> {
    return this.call<ProductGroupLinkContract>(
      "PUT",
      PRODUCT_GROUP_LINK,
      { ...productPath(params), groupLinkId: params.groupLinkId },
      {},
      options,
      { body: { properties: body } }
    );
  }

  /** `DELETE .../products/{productId}/groupLinks/{groupLinkId}` — deletes a product group link. */
  deleteProductGroupLink(
    params: ProductScope & { readonly groupLinkId: string },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.void(
      "DELETE",
      PRODUCT_GROUP_LINK,
      { ...productPath(params), groupLinkId: params.groupLinkId },
      {},
      options
    );
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

export type {
  ApiCollection,
  ApiContract,
  ArmResource,
  ClientOptions,
  EndpointSpec,
  ErrorFieldContract,
  ErrorResponse,
  FetchLike,
  GroupCollection,
  GroupContract,
  LinkWrite,
  PageQuery,
  Paged,
  PathValue,
  PolicyCollection,
  PolicyContract,
  PolicyWrite,
  ProductApiLinkCollection,
  ProductApiLinkContract,
  ProductCollection,
  ProductContract,
  ProductGroupLinkCollection,
  ProductGroupLinkContract,
  ProductProperties,
  ProductScope,
  ProductWrite,
  QueryValue,
  RequestOptions,
  ServiceScope,
  SubscriptionCollection,
  SubscriptionContract,
  SubscriptionState,
  TagCollection,
  TagContract,
  WikiCollection,
  WikiContract,
  WikiDocumentContract,
  WikiWrite,
} from "./types";
