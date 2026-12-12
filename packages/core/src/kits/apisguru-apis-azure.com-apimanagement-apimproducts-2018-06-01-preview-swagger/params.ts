/** Parameters and client option types of the Azure API Management Products SDK. */

import type { FetchLike, PolicyContentFormat, ProductContractProperties, TokenProvider } from "./types";

/** Path parameters shared by every operation of this API. */
export interface ServicePathParams {
  resourceGroupName: string;
  serviceName: string;
  apiVersion?: string;
}
/** OData paging parameters shared by list operations. */
export interface PagingParams {
  filter?: string;
  top?: number;
  skip?: number;
}
/** Parameters accepted by product list operations. */
export interface ListProductsParams extends ServicePathParams, PagingParams {
  expandGroups?: boolean;
  tags?: string;
}
/** Parameters accepted by operations addressing a single product. */
export interface ProductParams extends ServicePathParams {
  productId: string;
  ifMatch?: string;
}
/** Parameters accepted by nested product collection operations. */
export interface ProductChildListParams extends ProductParams, PagingParams {}
/** Parameters accepted by operations addressing an API of a product. */
export interface ProductApiParams extends ProductParams {
  apiId: string;
}
/** Parameters accepted by operations addressing a group of a product. */
export interface ProductGroupParams extends ProductParams {
  groupId: string;
}
/** Parameters accepted by operations addressing a product policy. */
export interface ProductPolicyParams extends ProductParams {
  policyId: string;
}
/** Parameters accepted by operations addressing a tag of a product. */
export interface ProductTagParams extends ProductParams {
  tagId: string;
}
/** Product create/update request body. */
export interface ProductContractBody {
  properties?: ProductContractProperties;
}
/** Parameters accepted by {@link ProductClient.productDelete}. */
export interface DeleteProductParams extends ProductParams {
  deleteSubscriptions?: boolean;
}
/** Parameters accepted by {@link ProductClient.productUpdate}. */
export interface UpdateProductParams extends ProductParams {
  ifMatch: string;
  body: ProductContractBody;
}
/** Parameters accepted by {@link ProductClient.productCreateOrUpdate}. */
export interface CreateOrUpdateProductParams extends ProductParams {
  body: ProductContractBody;
}
/** Policy create/update request body. */
export interface PolicyContractBody {
  properties?: {
    contentFormat?: PolicyContentFormat;
    policyContent?: string;
  };
}
/** Parameters accepted by {@link ProductClient.productPolicyCreateOrUpdate}. */
export interface CreateOrUpdatePolicyParams extends ProductPolicyParams {
  body: PolicyContractBody;
}
/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}
/** Constructor options for {@link ProductClient}. */
export interface ClientOptions {
  baseUrl?: string;
  subscriptionId?: string;
  accessToken?: string;
  refreshToken?: TokenProvider;
  refreshOnStatus?: readonly number[];
  apiVersion?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  maxBodyDepth?: number;
  fetch?: FetchLike;
}
/** Loose parameter bag accepted by every generated SDK method. */
export interface AnyParams extends ServicePathParams {
  productId?: string;
  apiId?: string;
  groupId?: string;
  policyId?: string;
  tagId?: string;
  ifMatch?: string;
  filter?: string;
  top?: number;
  skip?: number;
  expandGroups?: boolean;
  tags?: string;
  deleteSubscriptions?: boolean;
  body?: unknown;
}
/** Payload returned by a generated SDK method. */
export interface AnyResult {
  id?: string;
  name?: string;
  nextLink?: string;
  value?: readonly unknown[];
  status?: number;
  etag?: string | null;
  properties?: {
    displayName?: string;
    policyContent?: string;
    contentFormat?: string;
    type?: string;
  };
}
/** Signature of every generated SDK method. */
export type ApiMethod = (params: AnyParams, options?: RequestOptions) => Promise<AnyResult>;
