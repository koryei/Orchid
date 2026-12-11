/**
 * Zero-dependency TypeScript SDK for the Azure API Management Product
 * resource provider
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-46`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Opaque resource identifier shared by every Azure ARM resource. */
export interface ArmResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** A paged ARM collection. */
export interface Paged<T> {
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** Product profile properties. */
export interface ProductProperties {
  readonly approvalRequired?: boolean;
  readonly description?: string;
  readonly displayName?: string;
  readonly state?: "notPublished" | "published";
  readonly subscriptionRequired?: boolean;
  readonly subscriptionsLimit?: number;
  readonly terms?: string;
}

/** Product details. */
export interface ProductContract extends ArmResource {
  readonly properties?: ProductProperties;
}

/** Writable product fields (create, update and patch). */
export interface ProductWrite {
  readonly displayName?: string;
  readonly description?: string;
  readonly state?: "notPublished" | "published";
  readonly subscriptionRequired?: boolean;
  readonly approvalRequired?: boolean;
  readonly subscriptionsLimit?: number;
  readonly terms?: string;
}

/** Api details. */
export interface ApiContract extends ArmResource {
  readonly properties?: {
    readonly apiRevision?: string;
    readonly apiVersion?: string;
    readonly description?: string;
    readonly displayName?: string;
    readonly path: string;
    readonly protocols?: readonly ("http" | "https")[];
    readonly serviceUrl?: string;
    readonly subscriptionRequired?: boolean;
    readonly type?: "http" | "soap";
  };
}

/** Group contract details. */
export interface GroupContract extends ArmResource {
  readonly properties?: {
    readonly builtIn?: boolean;
    readonly description?: string;
    readonly displayName?: string;
    readonly externalId?: string;
    readonly type?: "custom" | "system" | "external";
  };
}

/** Policy contract details. */
export interface PolicyContract extends ArmResource {
  readonly properties?: {
    readonly format?: "xml" | "xml-link" | "rawxml" | "rawxml-link";
    readonly value?: string;
  };
}

/** Writable policy fields. */
export interface PolicyWrite {
  readonly format?: "xml" | "xml-link" | "rawxml" | "rawxml-link";
  readonly value: string;
}

/** Subscription lifecycle states. */
export type SubscriptionState = "suspended" | "active" | "expired" | "submitted" | "rejected" | "cancelled";

/** Subscription details. */
export interface SubscriptionContract extends ArmResource {
  readonly properties?: {
    readonly allowTracing?: boolean;
    readonly createdDate?: string;
    readonly displayName?: string;
    readonly endDate?: string;
    readonly ownerId?: string;
    readonly scope?: string;
    readonly startDate?: string;
    readonly state?: SubscriptionState;
    readonly stateComment?: string;
  };
}

/** Tag contract details. */
export interface TagContract extends ArmResource {
  readonly properties?: {
    readonly displayName?: string;
  };
}

/** Wiki contract details. */
export interface WikiContract extends ArmResource {
  readonly properties?: {
    readonly documents?: readonly { readonly documentationId?: string; readonly title?: string }[];
  };
}

/** Writable wiki fields. */
export interface WikiWrite {
  readonly documents?: readonly { readonly documentationId?: string; readonly title?: string }[];
}

/** Product-to-API link details. */
export interface ProductApiLinkContract extends ArmResource {
  readonly properties?: { readonly apiId?: string };
}

/** Product-to-group link details. */
export interface ProductGroupLinkContract extends ArmResource {
  readonly properties?: { readonly groupId?: string };
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error response describing why an operation failed. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly details?: readonly ErrorFieldContract[];
    readonly message?: string;
  };
}

/** Paged product list representation. */
export type ProductCollection = Paged<ProductContract>;
/** Paged api list representation. */
export type ApiCollection = Paged<ApiContract>;
/** Paged group list representation. */
export type GroupCollection = Paged<GroupContract>;
/** List policy operation response. */
export type PolicyCollection = Paged<PolicyContract>;
/** Paged subscription list representation. */
export type SubscriptionCollection = Paged<SubscriptionContract>;
/** Paged tag list representation. */
export type TagCollection = Paged<TagContract>;
/** Paged wiki list representation. */
export type WikiCollection = Paged<WikiContract>;
/** Paged product api link list representation. */
export type ProductApiLinkCollection = Paged<ProductApiLinkContract>;
/** Paged product group link list representation. */
export type ProductGroupLinkCollection = Paged<ProductGroupLinkContract>;

/** Path parameters shared by every operation of this service. */
export interface ServiceScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Path parameters of a product-scoped operation. */
export interface ProductScope extends ServiceScope {
  readonly productId: string;
}

/** OData paging query parameters. */
export interface PageQuery {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  readonly baseUrl?: string;
  readonly apiVersion?: string;
  readonly accessToken?: string | (() => string | Promise<string>);
  readonly headers?: Record<string, string>;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly fetch?: FetchLike;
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

const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const SERVICE = `${SUBSCRIPTIONS}/providers/Microsoft.ApiManagement/service/{serviceName}`;
const PRODUCTS = `${SERVICE}/products`;
const PRODUCT = `${PRODUCTS}/{productId}`;
const PRODUCT_APIS = `${PRODUCT}/apis`;
const PRODUCT_APIS_ID = `${PRODUCT_APIS}/{apiId}`;
const PRODUCT_GROUPS = `${PRODUCT}/groups`;
const PRODUCT_GROUPS_ID = `${PRODUCT_GROUPS}/{groupId}`;
const PRODUCT_SUBSCRIPTIONS = `${PRODUCT}/subscriptions`;
const PRODUCT_POLICIES = `${PRODUCT}/policies`;
const PRODUCT_POLICY = `${PRODUCT_POLICIES}/{policyId}`;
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
  { method: "HEAD", path: PRODUCT, operationId: "Product_GetEntityTag" },
  { method: "GET", path: PRODUCT, operationId: "Product_Get" },
  { method: "PUT", path: PRODUCT, operationId: "Product_CreateOrUpdate" },
  { method: "PATCH", path: PRODUCT, operationId: "Product_Update" },
  { method: "DELETE", path: PRODUCT, operationId: "Product_Delete" },
  { method: "GET", path: PRODUCT_APIS, operationId: "ProductApi_ListByProduct" },
  { method: "HEAD", path: PRODUCT_APIS_ID, operationId: "ProductApi_CheckEntityExists" },
  { method: "PUT", path: PRODUCT_APIS_ID, operationId: "ProductApi_CreateOrUpdate" },
  { method: "DELETE", path: PRODUCT_APIS_ID, operationId: "ProductApi_Delete" },
  { method: "GET", path: PRODUCT_GROUPS, operationId: "ProductGroup_ListByProduct" },
  { method: "HEAD", path: PRODUCT_GROUPS_ID, operationId: "ProductGroup_CheckEntityExists" },
  { method: "PUT", path: PRODUCT_GROUPS_ID, operationId: "ProductGroup_CreateOrUpdate" },
  { method: "DELETE", path: PRODUCT_GROUPS_ID, operationId: "ProductGroup_Delete" },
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
const DEFAULT_API_VERSION = "2022-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Reject header values containing CRLF so callers cannot inject headers. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject traversal sequences and encode a single path segment. */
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

/**
 * Typed client for the Azure API Management Product provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.listProducts({ subscriptionId, resourceGroupName, serviceName });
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

  /** `GET .../products` — lists a collection of products. */
  listProducts(
    params: ServiceScope & PageQuery & { readonly expandGroups?: boolean; readonly tags?: string },
    options: RequestOptions = {}
  ): Promise<ProductCollection> {
    return this.call<ProductCollection>(
      "GET",
      PRODUCTS,
      scopePath(params),
      { ...pageQuery(params), expandGroups: params.expandGroups, tags: params.tags },
      options
    );
  }

  /** `HEAD .../products/{productId}` — gets the entity state (ETag) version. */
  getProductEntityTag(params: ProductScope, options: RequestOptions = {}): Promise<string | null> {
    return this.head(PRODUCT, productPath(params), options);
  }

  /** `GET .../products/{productId}` — gets a product by identifier. */
  getProduct(params: ProductScope, options: RequestOptions = {}): Promise<ProductContract> {
    return this.call<ProductContract>("GET", PRODUCT, productPath(params), {}, options);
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

  /** `DELETE .../products/{productId}` — deletes a product. */
  async deleteProduct(
    params: ProductScope & { readonly ifMatch: string; readonly deleteSubscriptions?: boolean },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send(
      "DELETE",
      PRODUCT,
      productPath(params),
      { deleteSubscriptions: params.deleteSubscriptions },
      options,
      { headers: { "If-Match": params.ifMatch } }
    );
  }

  /** `GET .../products/{productId}/apis` — lists APIs associated with a product. */
  listProductApis(params: ProductScope & PageQuery, options: RequestOptions = {}): Promise<ApiCollection> {
    return this.call<ApiCollection>("GET", PRODUCT_APIS, productPath(params), pageQuery(params), options);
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
    return this.call<ApiContract>(
      "PUT",
      PRODUCT_APIS_ID,
      { ...productPath(params), apiId: params.apiId },
      {},
      options
    );
  }

  /** `DELETE .../products/{productId}/apis/{apiId}` — removes an API from a product. */
  async deleteProductApi(params: ProductScope & { readonly apiId: string }, options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", PRODUCT_APIS_ID, { ...productPath(params), apiId: params.apiId }, {}, options);
  }

  /** `GET .../products/{productId}/groups` — lists groups associated with a product. */
  listProductGroups(params: ProductScope & PageQuery, options: RequestOptions = {}): Promise<GroupCollection> {
    return this.call<GroupCollection>("GET", PRODUCT_GROUPS, productPath(params), pageQuery(params), options);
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

  /** `DELETE .../products/{productId}/groups/{groupId}` — removes a group from a product. */
  async deleteProductGroup(
    params: ProductScope & { readonly groupId: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", PRODUCT_GROUPS_ID, { ...productPath(params), groupId: params.groupId }, {}, options);
  }

  /** `GET .../products/{productId}/subscriptions` — lists product subscriptions. */
  listProductSubscriptions(
    params: ProductScope & PageQuery,
    options: RequestOptions = {}
  ): Promise<SubscriptionCollection> {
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

  /** `HEAD .../products/{productId}/policies/{policyId}` — gets the policy ETag. */
  getProductPolicyEntityTag(
    params: ProductScope & { readonly policyId?: "policy" },
    options: RequestOptions = {}
  ): Promise<string | null> {
    return this.head(PRODUCT_POLICY, { ...productPath(params), policyId: params.policyId ?? "policy" }, options);
  }

  /** `GET .../products/{productId}/policies/{policyId}` — gets a product policy. */
  getProductPolicy(
    params: ProductScope & { readonly policyId?: "policy"; readonly format?: "xml" | "rawxml" | "rawxml-link" },
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.call<PolicyContract>(
      "GET",
      PRODUCT_POLICY,
      { ...productPath(params), policyId: params.policyId ?? "policy" },
      { format: params.format },
      options
    );
  }

  /** `PUT .../products/{productId}/policies/{policyId}` — creates or updates a product policy. */
  createOrUpdateProductPolicy(
    params: ProductScope & { readonly policyId?: "policy"; readonly ifMatch?: string },
    body: PolicyWrite,
    options: RequestOptions = {}
  ): Promise<PolicyContract> {
    return this.call<PolicyContract>(
      "PUT",
      PRODUCT_POLICY,
      { ...productPath(params), policyId: params.policyId ?? "policy" },
      {},
      options,
      { body, headers: { "If-Match": params.ifMatch } }
    );
  }

  /** `DELETE .../products/{productId}/policies/{policyId}` — deletes a product policy. */
  async deleteProductPolicy(
    params: ProductScope & { readonly policyId?: "policy"; readonly ifMatch: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send(
      "DELETE",
      PRODUCT_POLICY,
      { ...productPath(params), policyId: params.policyId ?? "policy" },
      {},
      options,
      { headers: { "If-Match": params.ifMatch } }
    );
  }

  /** `GET .../products/{productId}/tags` — lists tags associated with a product. */
  listProductTags(params: ProductScope & PageQuery, options: RequestOptions = {}): Promise<TagCollection> {
    return this.call<TagCollection>("GET", PRODUCT_TAGS, productPath(params), pageQuery(params), options);
  }

  /** `HEAD .../products/{productId}/tags/{tagId}` — gets the tag entity state version. */
  getProductTagEntityState(
    params: ProductScope & { readonly tagId: string },
    options: RequestOptions = {}
  ): Promise<string | null> {
    return this.head(PRODUCT_TAG, { ...productPath(params), tagId: params.tagId }, options);
  }

  /** `GET .../products/{productId}/tags/{tagId}` — gets a tag associated with a product. */
  getProductTag(params: ProductScope & { readonly tagId: string }, options: RequestOptions = {}): Promise<TagContract> {
    return this.call<TagContract>("GET", PRODUCT_TAG, { ...productPath(params), tagId: params.tagId }, {}, options);
  }

  /** `PUT .../products/{productId}/tags/{tagId}` — assigns a tag to a product. */
  assignTagToProduct(
    params: ProductScope & { readonly tagId: string },
    options: RequestOptions = {}
  ): Promise<TagContract> {
    return this.call<TagContract>("PUT", PRODUCT_TAG, { ...productPath(params), tagId: params.tagId }, {}, options);
  }

  /** `DELETE .../products/{productId}/tags/{tagId}` — detaches a tag from a product. */
  async detachTagFromProduct(
    params: ProductScope & { readonly tagId: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", PRODUCT_TAG, { ...productPath(params), tagId: params.tagId }, {}, options);
  }

  /** `HEAD .../products/{productId}/wikis/default` — gets the wiki ETag. */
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
  async deleteProductWiki(
    params: ProductScope & { readonly ifMatch: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", PRODUCT_WIKI, productPath(params), {}, options, {
      headers: { "If-Match": params.ifMatch },
    });
  }

  /** `GET .../products/{productId}/wikis` — lists product wikis. */
  listProductWikis(params: ProductScope & PageQuery, options: RequestOptions = {}): Promise<WikiCollection> {
    return this.call<WikiCollection>("GET", PRODUCT_WIKIS, productPath(params), pageQuery(params), options);
  }

  /** `GET .../products/{productId}/apiLinks` — lists product api links. */
  listProductApiLinks(params: ProductScope & PageQuery, options: RequestOptions = {}): Promise<ProductApiLinkCollection> {
    return this.call<ProductApiLinkCollection>(
      "GET",
      PRODUCT_API_LINKS,
      productPath(params),
      pageQuery(params),
      options
    );
  }

  /** `GET .../products/{productId}/apiLinks/{apiLinkId}` — gets a product api link. */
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

  /** `PUT .../products/{productId}/apiLinks/{apiLinkId}` — creates or updates a product api link. */
  createOrUpdateProductApiLink(
    params: ProductScope & { readonly apiLinkId: string },
    body: ProductApiLinkContract,
    options: RequestOptions = {}
  ): Promise<ProductApiLinkContract> {
    return this.call<ProductApiLinkContract>(
      "PUT",
      PRODUCT_API_LINK,
      { ...productPath(params), apiLinkId: params.apiLinkId },
      {},
      options,
      { body }
    );
  }

  /** `DELETE .../products/{productId}/apiLinks/{apiLinkId}` — deletes a product api link. */
  async deleteProductApiLink(
    params: ProductScope & { readonly apiLinkId: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", PRODUCT_API_LINK, { ...productPath(params), apiLinkId: params.apiLinkId }, {}, options);
  }

  /** `GET .../products/{productId}/groupLinks` — lists product group links. */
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
    body: ProductGroupLinkContract,
    options: RequestOptions = {}
  ): Promise<ProductGroupLinkContract> {
    return this.call<ProductGroupLinkContract>(
      "PUT",
      PRODUCT_GROUP_LINK,
      { ...productPath(params), groupLinkId: params.groupLinkId },
      {},
      options,
      { body }
    );
  }

  /** `DELETE .../products/{productId}/groupLinks/{groupLinkId}` — deletes a product group link. */
  async deleteProductGroupLink(
    params: ProductScope & { readonly groupLinkId: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send(
      "DELETE",
      PRODUCT_GROUP_LINK,
      { ...productPath(params), groupLinkId: params.groupLinkId },
      {},
      options
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async send(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    init: { readonly body?: unknown; readonly headers?: Record<string, string | undefined> } = {}
  ): Promise<{ readonly data: unknown; readonly status: number; readonly etag: string | null }> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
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
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        const requestInit: RequestInit = {
          method,
          headers,
          signal: controller.signal,
          ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
        };

        const response = await this.fetchFn(url, requestInit);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return { data: parsed, status: response.status, etag: response.headers.get("ETag") };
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

  private async call<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    init: { readonly body?: unknown; readonly headers?: Record<string, string | undefined> } = {}
  ): Promise<T> {
    const result = await this.send(method, pathTemplate, pathParams, query, options, init);
    return result.data as T;
  }

  private async head(
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions
  ): Promise<string | null> {
    const result = await this.send("HEAD", pathTemplate, pathParams, {}, options);
    return result.etag;
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
