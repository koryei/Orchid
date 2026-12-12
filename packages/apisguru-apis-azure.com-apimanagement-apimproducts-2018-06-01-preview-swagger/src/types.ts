/**
 * Public types of the Azure API Management Products SDK.
 * Zero runtime code: types only, so they vanish from the bundle.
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
/** Supplies a fresh OAuth access token; may resolve asynchronously. */
export type TokenProvider = () => string | Promise<string>;
/** Product publication state. */
export type ProductState = "notPublished" | "published";
/** Policy content format. */
export type PolicyContentFormat = "xml" | "xml-link" | "rawxml" | "rawxml-link";

/** Product entity base parameters. */
export interface ProductEntityBaseProperties {
  approvalRequired?: boolean;
  description?: string;
  state?: ProductState;
  subscriptionRequired?: boolean;
  subscriptionsLimit?: number;
  terms?: string;
}
/** Product profile. */
export interface ProductProfile {
  displayName?: string;
}
/** Product contract properties. */
export interface ProductContractProperties extends ProductEntityBaseProperties, ProductProfile {}
/** Product details contract. */
export interface ProductContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: ProductContractProperties;
}
/** Paged product list representation. */
export interface ProductCollection {
  value?: readonly ProductContract[];
  nextLink?: string;
}
/** Api version set of an API. */
export interface ApiVersionSetContract {
  description?: string;
  id?: string;
  versionHeaderName?: string;
  versionQueryName?: string;
  versioningScheme?: "Segment" | "Query" | "Header";
}
/** API contract properties. */
export interface ApiContractProperties {
  apiRevision?: string;
  apiRevisionDescription?: string;
  apiVersion?: string;
  apiVersionDescription?: string;
  apiVersionSetId?: string;
  description?: string;
  displayName?: string;
  isCurrent?: boolean;
  isOnline?: boolean;
  path?: string;
  protocols?: readonly string[];
  serviceUrl?: string;
  subscriptionRequired?: boolean;
  type?: "http" | "soap";
  apiVersionSet?: ApiVersionSetContract;
}
/** API details contract. */
export interface ApiContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: ApiContractProperties;
}
/** Paged API list representation. */
export interface ApiCollection {
  value?: readonly ApiContract[];
  nextLink?: string;
}
/** Group contract properties. */
export interface GroupContractProperties {
  builtIn?: boolean;
  description?: string;
  displayName?: string;
  externalId?: string;
  type?: "custom" | "system" | "external";
}
/** Group contract details. */
export interface GroupContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: GroupContractProperties;
}
/** Paged group list representation. */
export interface GroupCollection {
  value?: readonly GroupContract[];
  nextLink?: string;
}
/** Policy contract properties. */
export interface PolicyContractProperties {
  contentFormat?: PolicyContentFormat;
  policyContent?: string;
}
/** Policy contract details. */
export interface PolicyContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: PolicyContractProperties;
}
/** Paged policy list representation. */
export interface PolicyCollection {
  value?: readonly PolicyContract[];
  nextLink?: string;
}
/** Subscription contract properties. */
export interface SubscriptionContractProperties {
  allowTracing?: boolean;
  createdDate?: string;
  displayName?: string;
  endDate?: string;
  expirationDate?: string;
  notificationDate?: string;
  ownerId?: string;
  primaryKey?: string;
  scope?: string;
  secondaryKey?: string;
  startDate?: string;
  state?: "suspended" | "active" | "expired" | "submitted" | "rejected" | "cancelled";
  stateComment?: string;
}
/** Subscription details contract. */
export interface SubscriptionContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: SubscriptionContractProperties;
}
/** Paged subscription list representation. */
export interface SubscriptionCollection {
  value?: readonly SubscriptionContract[];
  nextLink?: string;
}
/** Tag contract properties. */
export interface TagContractProperties {
  displayName?: string;
}
/** Tag contract details. */
export interface TagContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: TagContractProperties;
}
/** Paged tag list representation. */
export interface TagCollection {
  value?: readonly TagContract[];
  nextLink?: string;
}
/** Error field contract. */
export interface ErrorFieldContract {
  code?: string;
  message?: string;
  target?: string;
}
/** Error body contract. */
export interface ErrorBodyContract {
  code?: string;
  details?: readonly ErrorFieldContract[];
  message?: string;
}
/** Error response. */
export interface ErrorResponse {
  error?: ErrorBodyContract;
}
/** Normalized result for operations with no JSON payload. */
export interface OperationResult {
  status: number;
  etag: string | null;
}
