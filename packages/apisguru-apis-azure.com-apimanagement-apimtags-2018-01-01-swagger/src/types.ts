/**
 * Public types of the Tag SDK: the OpenAPI contracts, the request parameter
 * shapes and the error type every call can throw.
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
/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** The Resource definition shared by every API Management entity. */
export interface ResourceContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}
/** Tag contract properties. */
export interface TagContractProperties {
  readonly displayName: string;
}
/** Tag Contract details. */
export interface TagContract extends ResourceContract {
  readonly properties?: TagContractProperties;
}
/** Paged Tag list representation. */
export interface TagCollection {
  readonly nextLink?: string;
  readonly value?: readonly TagContract[];
}
/** Parameters supplied to Create/Update Tag operations. */
export interface TagCreateUpdateParameters {
  readonly properties?: TagContractProperties;
}
/** Parameters supplied to the Create TagDescription operation. */
export interface TagDescriptionBaseProperties {
  readonly description?: string;
  readonly externalDocsDescription?: string;
  readonly externalDocsUrl?: string;
}
/** TagDescription contract Properties. */
export interface TagDescriptionContractProperties extends TagDescriptionBaseProperties {
  readonly displayName?: string;
}
/** Contract details of a tag description. */
export interface TagDescriptionContract extends ResourceContract {
  readonly properties?: TagDescriptionContractProperties;
}
/** Paged TagDescription list representation. */
export interface TagDescriptionCollection {
  readonly nextLink?: string;
  readonly value?: readonly TagDescriptionContract[];
}
/** Parameters supplied to the Create TagDescription operation. */
export interface TagDescriptionCreateParameters {
  readonly properties?: TagDescriptionBaseProperties;
}
/** Product profile as embedded in a tag resource. */
export interface TagProductContract {
  readonly id?: string;
  readonly name: string;
  readonly approvalRequired?: boolean;
  readonly description?: string;
  readonly state?: "notPublished" | "published";
  readonly subscriptionRequired?: boolean;
  readonly subscriptionsLimit?: number;
  readonly terms?: string;
}
/** API entity as embedded in a tag resource. */
export interface TagApiContract {
  readonly id?: string;
  readonly name?: string;
  readonly path?: string;
  readonly protocols?: readonly string[];
  readonly serviceUrl?: string;
  readonly apiRevision?: string;
  readonly apiRevisionDescription?: string;
  readonly apiVersion?: string;
  readonly apiVersionDescription?: string;
  readonly apiVersionSetId?: string;
  readonly description?: string;
  readonly isCurrent?: boolean;
  readonly isOnline?: boolean;
  readonly type?: "http" | "soap";
}
/** Operation entity as embedded in a tag resource. */
export interface TagOperationContract {
  readonly id?: string;
  readonly apiName?: string;
  readonly apiRevision?: string;
  readonly apiVersion?: string;
  readonly description?: string;
  readonly method?: string;
  readonly name?: string;
  readonly urlTemplate?: string;
}
/** Contract defining the Tag property in the Tag Resource Contract. */
export interface TagResourceTag {
  readonly id?: string;
  readonly name?: string;
}
/** TagResource contract properties. */
export interface TagResourceContract {
  readonly tag: TagResourceTag;
  readonly api?: TagApiContract;
  readonly operation?: TagOperationContract;
  readonly product?: TagProductContract;
}
/** Paged TagResource list representation. */
export interface TagResourceCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly TagResourceContract[];
}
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
/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string | (() => string | Promise<string>);
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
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
/** Parameters for the API-scoped routes. */
export interface ApiParams extends ServiceParams {
  readonly apiId: string;
}
/** Parameters for the operation-scoped routes. */
export interface OperationParams extends ApiParams {
  readonly operationId: string;
}
/** Parameters for the product-scoped routes. */
export interface ProductParams extends ServiceParams {
  readonly productId: string;
}
/** Parameters for the service-level tag routes. */
export interface TagParams extends ServiceParams {
  readonly tagId: string;
}
/** Parameters for a tag attached to an operation. */
export interface OperationTagParams extends OperationParams {
  readonly tagId: string;
}
/** Parameters for a tag attached to an API. */
export interface ApiTagParams extends ApiParams {
  readonly tagId: string;
}
/** Parameters for a tag description of an API. */
export interface ApiTagDescriptionParams extends ApiParams {
  readonly tagId: string;
}
/** Parameters for a tag attached to a product. */
export interface ProductTagParams extends ProductParams {
  readonly tagId: string;
}
/** OData paging parameters accepted by the list operations. */
export interface ListOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}
/** OData paging parameters accepted by `operationListByTags`. */
export interface OperationByTagsListOptions extends ListOptions {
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
