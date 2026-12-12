/** Shared model types and error classes of the Azure API Management SDK. */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Product publication state. */
export type ProductState = "notPublished" | "published";

/** Policy content format. */
export type PolicyContentFormat = "xml" | "xml-link" | "rawxml" | "rawxml-link";

/** Subscription state. */
export type SubscriptionState =
  | "suspended"
  | "active"
  | "expired"
  | "submitted"
  | "rejected"
  | "cancelled";

/** The Resource definition shared by API Management entities. */
export interface ResourceContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Product entity base parameters. */
export interface ProductEntityBaseParameters {
  readonly approvalRequired?: boolean;
  readonly description?: string;
  readonly state?: ProductState;
  readonly subscriptionRequired?: boolean;
  readonly subscriptionsLimit?: number;
  readonly terms?: string;
}

/** Product profile. */
export interface ProductContractProperties extends ProductEntityBaseParameters {
  readonly displayName?: string;
}

/** Product details. */
export interface ProductContract extends ResourceContract {
  readonly properties?: ProductContractProperties;
}

/** Paged Products list representation. */
export interface ProductCollection {
  readonly nextLink?: string;
  readonly value?: readonly ProductContract[];
}

/** Parameters supplied to the Update Product operation. */
export interface ProductUpdateProperties extends ProductEntityBaseParameters {
  readonly displayName?: string;
}

/** Product Update parameters. */
export interface ProductUpdateParameters {
  readonly properties?: ProductUpdateProperties;
}

/** Common API fields returned by the Api Management API. */
export interface ApiContractProperties {
  readonly apiRevision?: string;
  readonly apiRevisionDescription?: string;
  readonly apiVersion?: string;
  readonly apiVersionDescription?: string;
  readonly apiVersionSetId?: string;
  readonly description?: string;
  readonly isCurrent?: boolean;
  readonly isOnline?: boolean;
  readonly displayName?: string;
  readonly path?: string;
  readonly protocols?: readonly string[];
  readonly serviceUrl?: string;
  readonly type?: string;
}

/** API details. */
export interface ApiContract extends ResourceContract {
  readonly properties?: ApiContractProperties;
}

/** Paged Api list representation. */
export interface ApiCollection {
  readonly nextLink?: string;
  readonly value?: readonly ApiContract[];
}

/** Group contract properties. */
export interface GroupContractProperties {
  readonly builtIn?: boolean;
  readonly description?: string;
  readonly displayName?: string;
  readonly externalId?: string;
  readonly type?: string;
}

/** Contract details of a group. */
export interface GroupContract extends ResourceContract {
  readonly properties?: GroupContractProperties;
}

/** Paged Group list representation. */
export interface GroupCollection {
  readonly nextLink?: string;
  readonly value?: readonly GroupContract[];
}

/** Policy contract properties. */
export interface PolicyContractProperties {
  readonly contentFormat?: PolicyContentFormat;
  readonly policyContent?: string;
}

/** Policy Contract details. */
export interface PolicyContract extends ResourceContract {
  readonly properties?: PolicyContractProperties;
}

/** The response of the list policy operation. */
export interface PolicyCollection {
  readonly nextLink?: string;
  readonly value?: readonly PolicyContract[];
}

/** Subscription details. */
export interface SubscriptionContractProperties {
  readonly createdDate?: string;
  readonly displayName?: string;
  readonly endDate?: string;
  readonly expirationDate?: string;
  readonly notificationDate?: string;
  readonly primaryKey?: string;
  readonly productId?: string;
  readonly secondaryKey?: string;
  readonly startDate?: string;
  readonly state?: SubscriptionState;
  readonly stateComment?: string;
  readonly userId?: string;
}

/** Subscription details entity. */
export interface SubscriptionContract extends ResourceContract {
  readonly properties?: SubscriptionContractProperties;
}

/** Paged Subscriptions list representation. */
export interface SubscriptionCollection {
  readonly nextLink?: string;
  readonly value?: readonly SubscriptionContract[];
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

/** Error response returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Hard limits applied to untrusted input before it reaches the network. */
export interface ClientLimits {
  /** Maximum serialized JSON body size in bytes (default 1048576). */
  readonly maxBodyBytes?: number;
  /** Maximum nesting depth of a JSON body (default 32). */
  readonly maxDepth?: number;
  /** Maximum serialized query/path parameter length (default 2048). */
  readonly maxParamLength?: number;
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

/** Error thrown when hostile or out-of-spec input is rejected before sending. */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}
