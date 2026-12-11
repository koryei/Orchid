/**
 * Type surface of the Azure Reservation SDK: OpenAPI schemas, parameter
 * objects and transport options. Types erase at build time.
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

/** Currency amount used by reservation pricing payloads. */
export interface Price {
  readonly amount?: number;
  readonly currencyCode?: string;
}

/** Billing plan of a reservation. */
export type ReservationBillingPlan = "Upfront" | "Monthly";

/** Term of a reservation. */
export type ReservationTerm = "P1Y" | "P3Y";

/** Type of the reserved resource. */
export type ReservedResourceType =
  | "VirtualMachines"
  | "SqlDatabases"
  | "SuseLinux"
  | "CosmosDb"
  | "RedHat"
  | "SqlDataWarehouse"
  | "VMwareCloudSimple"
  | "RedHatOsa";

/** How the reservation discount is applied. */
export type AppliedScopeType = "Single" | "Shared";

/** Instance size flexibility switch. */
export type InstanceFlexibility = "On" | "Off";

/** Status of a payment transaction. */
export type PaymentStatus = "Succeeded" | "Failed" | "Scheduled" | "Cancelled";

/** Error codes returned by the Reservation resource provider. */
export type ErrorResponseCode =
  | "NotSpecified"
  | "InternalServerError"
  | "ServerTimeout"
  | "AuthorizationFailed"
  | "BadRequest"
  | "ClientCertificateThumbprintNotSet"
  | "InvalidRequestContent"
  | "OperationFailed"
  | "HttpMethodNotSupported"
  | "InvalidRequestUri"
  | "MissingTenantId"
  | "InvalidTenantId"
  | "InvalidReservationOrderId"
  | "InvalidReservationId"
  | "ReservationIdNotInReservationOrder"
  | "ReservationOrderNotFound"
  | "InvalidSubscriptionId"
  | "InvalidAccessToken"
  | "InvalidLocationId"
  | "UnauthenticatedRequestsThrottled"
  | "InvalidHealthCheckType"
  | "Forbidden"
  | "BillingScopeIdCannotBeChanged"
  | "AppliedScopesNotAssociatedWithCommerceAccount"
  | "PatchValuesSameAsExisting"
  | "RoleAssignmentCreationFailed"
  | "ReservationOrderCreationFailed"
  | "ReservationOrderNotEnabled"
  | "CapacityUpdateScopesFailed"
  | "UnsupportedReservationTerm"
  | "ReservationOrderIdAlreadyExists"
  | "RiskCheckFailed"
  | "CreateQuoteFailed"
  | "ActivateQuoteFailed"
  | "NonsupportedAccountId"
  | "PaymentInstrumentNotFound"
  | "MissingAppliedScopesForSingle"
  | "NoValidReservationsToReRate"
  | "ReRateOnlyAllowedForEA"
  | "OperationCannotBePerformedInCurrentState"
  | "InvalidSingleAppliedScopesCount"
  | "InvalidFulfillmentRequestParameters"
  | "NotSupportedCountry"
  | "InvalidRefundQuantity"
  | "PurchaseError"
  | "BillingCustomerInputError"
  | "BillingPaymentInstrumentSoftError"
  | "BillingPaymentInstrumentHardError"
  | "BillingTransientError"
  | "BillingError"
  | "FulfillmentConfigurationError"
  | "FulfillmentOutOfStockError"
  | "FulfillmentTransientError"
  | "FulfillmentError"
  | "CalculatePriceFailed";

/** Status code of a reservation in its lifecycle. */
export type ReservationStatusCode =
  | "None"
  | "Pending"
  | "Active"
  | "PurchaseError"
  | "PaymentInstrumentError"
  | "Split"
  | "Merged"
  | "Expired"
  | "Succeeded";

/** Detailed error information returned by the service. */
export interface ExtendedErrorInfo {
  readonly code?: ErrorResponseCode;
  readonly message?: string;
}

/** Top-level error envelope. */
export interface ErrorResponse {
  readonly error?: ExtendedErrorInfo;
}

/** Status information of a reservation operation. */
export interface ExtendedStatusInfo {
  readonly message?: string;
  readonly statusCode?: ReservationStatusCode;
}

/** One payment of a reservation order billing plan. */
export interface PaymentDetail {
  readonly billingAccount?: string;
  readonly billingCurrencyTotal?: Price;
  readonly dueDate?: string;
  readonly extendedStatusInfo?: ExtendedStatusInfo;
  readonly paymentDate?: string;
  readonly pricingCurrencyTotal?: Price;
  readonly status?: PaymentStatus;
}

/** Billing plan information of a reservation order. */
export interface ReservationOrderBillingPlanInformation {
  readonly nextPaymentDueDate?: string;
  readonly pricingCurrencyTotal?: Price;
  readonly startDate?: string;
  readonly transactions?: readonly PaymentDetail[];
}

/** SKU name of a reservation. */
export interface SkuName {
  readonly name?: string;
}

/** Merge properties of a reservation. */
export interface ReservationMergeProperties {
  readonly mergeDestination?: string;
  readonly mergeSources?: readonly string[];
}

/** Split properties of a reservation. */
export interface ReservationSplitProperties {
  readonly splitDestinations?: readonly string[];
  readonly splitSource?: string;
}

/** Renewal purchase properties returned by the service. */
export interface RenewPropertiesResponse {
  readonly billingCurrencyTotal?: Price;
  readonly pricingCurrencyTotal?: Price;
  readonly purchaseProperties?: PurchaseRequest;
}

/** Properties of a reservation resource. */
export interface ReservationProperties {
  readonly appliedScopeType?: AppliedScopeType;
  readonly appliedScopes?: readonly string[];
  readonly billingPlan?: ReservationBillingPlan;
  readonly billingScopeId?: string;
  readonly displayName?: string;
  readonly effectiveDateTime?: string;
  readonly expiryDate?: string;
  readonly extendedStatusInfo?: ExtendedStatusInfo;
  readonly instanceFlexibility?: InstanceFlexibility;
  readonly lastUpdatedDateTime?: string;
  readonly mergeProperties?: ReservationMergeProperties;
  readonly provisioningState?: string;
  readonly quantity?: number;
  readonly renew?: boolean;
  readonly renewDestination?: string;
  readonly renewProperties?: RenewPropertiesResponse;
  readonly renewSource?: string;
  readonly reservedResourceType?: ReservedResourceType;
  readonly skuDescription?: string;
  readonly splitProperties?: ReservationSplitProperties;
  readonly term?: ReservationTerm;
}

/** A reservation resource as returned by the service. */
export interface ReservationResponse {
  readonly etag?: number;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: ReservationProperties;
  readonly sku?: SkuName;
  readonly type?: string;
}

/** Properties of a reservation order. */
export interface ReservationOrderProperties {
  readonly billingPlan?: ReservationBillingPlan;
  readonly createdDateTime?: string;
  readonly displayName?: string;
  readonly expiryDate?: string;
  readonly originalQuantity?: number;
  readonly planInformation?: ReservationOrderBillingPlanInformation;
  readonly provisioningState?: string;
  readonly requestDateTime?: string;
  readonly reservations?: readonly ReservationResponse[];
  readonly term?: ReservationTerm;
}

/** A reservation order resource as returned by the service. */
export interface ReservationOrderResponse {
  readonly etag?: number;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ReservationOrderProperties;
  readonly type?: string;
}

/** Paged list of reservation orders. */
export interface ReservationOrderList {
  readonly nextLink?: string;
  readonly value?: readonly ReservationOrderResponse[];
}

/** Paged list of reservations. */
export interface ReservationList {
  readonly nextLink?: string;
  readonly value?: readonly ReservationResponse[];
}

/** Display metadata of a reservation provider operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One operation of the reservation provider. */
export interface OperationResponse {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
}

/** Paged list of provider operations. */
export interface OperationList {
  readonly nextLink?: string;
  readonly value?: readonly OperationResponse[];
}

/** Properties returned when calculating a purchase price. */
export interface CalculatePriceResponseProperties {
  readonly billingCurrencyTotal?: { readonly amount?: number; readonly currencyCode?: string };
  readonly isBillingPartnerManaged?: boolean;
  readonly paymentSchedule?: readonly PaymentDetail[];
  readonly pricingCurrencyTotal?: { readonly amount?: number; readonly currencyCode?: string };
  readonly reservationOrderId?: string;
  readonly skuDescription?: string;
  readonly skuTitle?: string;
}

/** Price calculation result for a prospective reservation order. */
export interface CalculatePriceResponse {
  readonly properties?: CalculatePriceResponseProperties;
}

/** Properties specific to each reserved resource type. */
export interface ReservedResourceProperties {
  readonly instanceFlexibility?: InstanceFlexibility;
}

/** Properties of a purchase request. */
export interface PurchaseRequestProperties {
  readonly appliedScopeType?: AppliedScopeType;
  readonly appliedScopes?: readonly string[];
  readonly billingPlan?: ReservationBillingPlan;
  readonly billingScopeId?: string;
  readonly displayName?: string;
  readonly quantity?: number;
  readonly renew?: boolean;
  readonly reservedResourceProperties?: ReservedResourceProperties;
  readonly reservedResourceType?: ReservedResourceType;
  readonly term?: ReservationTerm;
}

/** Body sent when calculating or purchasing a reservation order. */
export interface PurchaseRequest {
  readonly location?: string;
  readonly properties?: PurchaseRequestProperties;
  readonly sku?: SkuName;
}

/** Merge sources of a merge request. */
export interface MergeProperties {
  readonly sources?: readonly string[];
}

/** Body of a merge request. */
export interface MergeRequest {
  readonly properties?: MergeProperties;
}

/** Properties of a patch request. */
export interface PatchProperties {
  readonly appliedScopeType?: AppliedScopeType;
  readonly appliedScopes?: readonly string[];
  readonly instanceFlexibility?: InstanceFlexibility;
  readonly name?: string;
  readonly renew?: boolean;
  readonly renewProperties?: { readonly purchaseProperties?: PurchaseRequest };
}

/** Body of a reservation patch request. */
export interface Patch {
  readonly properties?: PatchProperties;
}

/** Quantities and source reservation of a split request. */
export interface SplitProperties {
  readonly quantities?: readonly number[];
  readonly reservationId?: string;
}

/** Body of a split request. */
export interface SplitRequest {
  readonly properties?: SplitProperties;
}

/** One scope a reservation can be applied to. */
export interface ScopeProperties {
  readonly scope?: string;
  readonly valid?: boolean;
}

/** Scope list of a subscription. */
export interface SubscriptionScopeProperties {
  readonly scopes?: readonly ScopeProperties[];
}

/** Envelope returned by the available scopes operation. */
export interface Properties {
  readonly properties?: SubscriptionScopeProperties;
}

/** Paged list of reservation order ids applied to a subscription. */
export interface AppliedReservationList {
  readonly nextLink?: string;
  readonly value?: readonly string[];
}

/** Properties of the applied reservations resource. */
export interface AppliedReservationsProperties {
  readonly reservationOrderIds?: AppliedReservationList;
}

/** Applicable reservations of a subscription. */
export interface AppliedReservations {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AppliedReservationsProperties;
  readonly type?: string;
}

/** One sku restriction of the catalog. */
export interface SkuRestriction {
  readonly reasonCode?: string;
  readonly type?: string;
  readonly values?: readonly string[];
}

/** One sku property of the catalog. */
export interface SkuProperty {
  readonly name?: string;
  readonly value?: string;
}

/** One purchasable sku of the catalog. */
export interface Catalog {
  readonly billingPlans?: Readonly<Record<string, readonly ReservationBillingPlan[]>>;
  readonly locations?: readonly string[];
  readonly name?: string;
  readonly resourceType?: string;
  readonly restrictions?: readonly SkuRestriction[];
  readonly skuProperties?: readonly SkuProperty[];
  readonly terms?: readonly ReservationTerm[];
}

/** Constructor options for `OrchidClient`. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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
  signal?: AbortSignal;
}

/** Options accepted by operations without path parameters. */
export interface NoParams {
  apiVersion?: string;
}

/** Options accepted by `ReservationOrder_Get`. */
export interface ReservationOrderGetParams {
  reservationOrderId: string;
  expand?: string;
  apiVersion?: string;
}

/** Options accepted by `ReservationOrder_Purchase` and `Reservation_Merge`. */
export interface ReservationOrderIdParams {
  reservationOrderId: string;
  apiVersion?: string;
}

/** Options accepted by the reservation list operations. */
export interface ReservationOrderReservationsParams {
  reservationOrderId: string;
  apiVersion?: string;
}

/** Options accepted by `Reservation_Get`. */
export interface ReservationGetParams {
  reservationOrderId: string;
  reservationId: string;
  expand?: string;
  apiVersion?: string;
}

/** Options accepted by `Reservation_Update`, `Reservation_ListRevisions` and `Reservation_AvailableScopes`. */
export interface ReservationIdParams {
  reservationOrderId: string;
  reservationId: string;
  apiVersion?: string;
}

/** Options accepted by `GetAppliedReservationList`. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `GetCatalog`. */
export interface CatalogParams {
  subscriptionId: string;
  reservedResourceType: string;
  location?: string;
  apiVersion?: string;
}

/** Resolves the current OAuth bearer token, refreshing it when it expires. */
export type TokenProvider = () => Promise<string>;

/** Options of `createAuthenticatedFetch`. */
export interface AuthFetchOptions {
  /** Transport used for the real calls (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Token source shared by every concurrent call. */
  tokenProvider: TokenProvider;
  /** Extra attempts after a `401` (default 1). */
  maxAuthRetries?: number;
}

/** Fetch implementation that injects a bearer token and refreshes it on `401`. */
export type AuthenticatedFetch = FetchLike & {
  /** Number of token refreshes started so far. */
  refreshes(): number;
  /** Drop the cached token so the next call refreshes it. */
  invalidate(): void;
};
