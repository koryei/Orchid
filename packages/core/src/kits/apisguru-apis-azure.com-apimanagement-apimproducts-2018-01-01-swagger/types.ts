import type {
  ClientLimits,
  FetchLike,
  PolicyContract,
  ProductContract,
  ProductUpdateParameters,
} from "./models";

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions extends ClientLimits {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2018-01-01`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /**
   * Supplies the bearer token per request. Concurrent callers share one
   * in-flight refresh so a token refresh never races against itself.
   */
  tokenProvider?: () => string | Promise<string>;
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
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Parameters shared by every call of this service. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters identifying a single product. */
export interface ProductParams extends ServiceParams {
  /** Identifier of the product. */
  readonly productId: string;
}

/** Parameters identifying an API associated with a product. */
export interface ProductApiParams extends ProductParams {
  /** Identifier of the API. */
  readonly apiId: string;
}

/** Parameters identifying a group associated with a product. */
export interface ProductGroupParams extends ProductParams {
  /** Identifier of the group. */
  readonly groupId: string;
}

/** Parameters identifying a policy of a product. */
export interface ProductPolicyParams extends ProductParams {
  /** Identifier of the policy (always `policy`). */
  readonly policyId: "policy";
}

/** OData paging options shared by the list operations. */
export interface PagingParams {
  /** OData filter expression. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
}

/** Parameters of the `Product_ListByService` operation. */
export interface ListProductsParams extends ServiceParams, PagingParams {
  /** When true, the response contains the groups with visibility to the product. */
  readonly expandGroups?: boolean;
}

/** Parameters of the `ProductApi_ListByProduct` operation. */
export type ListProductApisParams = ProductParams & PagingParams;

/** Parameters of the `ProductGroup_ListByProduct` operation. */
export type ListProductGroupsParams = ProductParams & PagingParams;

/** Parameters of the `ProductSubscriptions_List` operation. */
export type ListProductSubscriptionsParams = ProductParams & PagingParams;

/** Parameters of the `Product_GetEntityTag` operation. */
export type GetProductEntityTagParams = ProductParams;

/** Parameters of the `Product_Get` operation. */
export type GetProductParams = ProductParams;

/** Parameters of the `Product_Delete` operation. */
export interface DeleteProductParams extends ProductParams {
  /** ETag of the entity (`*` for unconditional delete). */
  readonly ifMatch: string;
  /** Delete existing subscriptions associated with the product. */
  readonly deleteSubscriptions?: boolean;
}

/** Parameters of the `Product_Update` operation. */
export interface UpdateProductParams extends ProductParams {
  /** ETag of the entity (`*` for unconditional update). */
  readonly ifMatch: string;
  /** Update parameters. */
  readonly body: ProductUpdateParameters;
}

/** Parameters of the `Product_CreateOrUpdate` operation. */
export interface CreateOrUpdateProductParams extends ProductParams {
  /** ETag of the entity; required only when updating. */
  readonly ifMatch?: string;
  /** Create or update parameters. */
  readonly body: ProductContract;
}

/** Parameters of the `ProductApi_CheckEntityExists` operation. */
export type CheckProductApiParams = ProductApiParams;

/** Parameters of the `ProductApi_Delete` operation. */
export type DeleteProductApiParams = ProductApiParams;

/** Parameters of the `ProductApi_CreateOrUpdate` operation. */
export type CreateProductApiParams = ProductApiParams;

/** Parameters of the `ProductGroup_CheckEntityExists` operation. */
export type CheckProductGroupParams = ProductGroupParams;

/** Parameters of the `ProductGroup_Delete` operation. */
export type DeleteProductGroupParams = ProductGroupParams;

/** Parameters of the `ProductGroup_CreateOrUpdate` operation. */
export type CreateProductGroupParams = ProductGroupParams;

/** Parameters of the `ProductPolicy_Get` operation. */
export type GetProductPolicyParams = ProductPolicyParams;

/** Parameters of the `ProductPolicy_GetEntityTag` operation. */
export type GetProductPolicyEntityTagParams = ProductPolicyParams;

/** Parameters of the `ProductPolicy_Delete` operation. */
export interface DeleteProductPolicyParams extends ProductPolicyParams {
  /** ETag of the entity (`*` for unconditional delete). */
  readonly ifMatch: string;
}

/** Parameters of the `ProductPolicy_CreateOrUpdate` operation. */
export interface CreateOrUpdateProductPolicyParams extends ProductPolicyParams {
  /** ETag of the entity; required only when updating. */
  readonly ifMatch?: string;
  /** The policy contents to apply. */
  readonly body: PolicyContract;
}
