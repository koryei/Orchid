/**
 * Shared TypeScript types for the Azure API Management Product SDK.
 *
 * Every contract mirrors the shapes described by the OpenAPI document
 * `Microsoft.ApiManagement` `2023-05-01-preview`.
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
  readonly displayName: string;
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

/** API details. */
export interface ApiContract extends ArmResource {
  readonly properties?: {
    readonly apiRevision?: string;
    readonly apiVersion?: string;
    readonly description?: string;
    readonly displayName?: string;
    readonly isCurrent?: boolean;
    readonly isOnline?: boolean;
    readonly path: string;
    readonly protocols?: readonly ("http" | "https")[];
    readonly serviceUrl?: string;
    readonly subscriptionRequired?: boolean;
    readonly type?: "http" | "soap" | "websocket" | "graphql" | "grpc";
  };
}

/** Group contract details. */
export interface GroupContract extends ArmResource {
  readonly properties?: {
    readonly builtIn?: boolean;
    readonly description?: string;
    readonly displayName: string;
    readonly externalId?: string;
    readonly type?: "custom" | "system" | "external";
  };
}

/** Policy contract details. */
export interface PolicyContract extends ArmResource {
  readonly properties?: {
    readonly format?: "xml" | "xml-link" | "rawxml" | "rawxml-link";
    readonly value: string;
  };
}

/** Writable policy fields. */
export interface PolicyWrite {
  readonly format?: "xml" | "xml-link" | "rawxml" | "rawxml-link";
  readonly value: string;
}

/** Subscription lifecycle states. */
export type SubscriptionState =
  | "suspended"
  | "active"
  | "expired"
  | "submitted"
  | "rejected"
  | "cancelled";

/** Subscription details. */
export interface SubscriptionContract extends ArmResource {
  readonly properties?: {
    readonly allowTracing?: boolean;
    readonly createdDate?: string;
    readonly displayName?: string;
    readonly endDate?: string;
    readonly expirationDate?: string;
    readonly ownerId?: string;
    readonly primaryKey?: string;
    readonly scope: string;
    readonly secondaryKey?: string;
    readonly startDate?: string;
    readonly state: SubscriptionState;
    readonly stateComment?: string;
  };
}

/** Tag contract details. */
export interface TagContract extends ArmResource {
  readonly properties?: {
    readonly displayName: string;
  };
}

/** A wiki documentation page. */
export interface WikiDocumentContract {
  readonly documentationId?: string;
  readonly mdContent?: string;
  readonly slug?: string;
  readonly title?: string;
}

/** Wiki contract details. */
export interface WikiContract extends ArmResource {
  readonly properties?: {
    readonly documents?: readonly WikiDocumentContract[];
  };
}

/** Writable wiki fields (create, update and patch). */
export interface WikiWrite {
  readonly documents?: readonly WikiDocumentContract[];
}

/** Product-to-API link details. */
export interface ProductApiLinkContract extends ArmResource {
  readonly properties?: {
    readonly apiId: string;
  };
}

/** Product-to-group link details. */
export interface ProductGroupLinkContract extends ArmResource {
  readonly properties?: {
    readonly groupId: string;
  };
}

/** Writable link payload shared by API and group links. */
export interface LinkWrite {
  readonly apiId?: string;
  readonly groupId?: string;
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
/** Paged API link list representation. */
export type ProductApiLinkCollection = Paged<ProductApiLinkContract>;
/** Paged group link list representation. */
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
