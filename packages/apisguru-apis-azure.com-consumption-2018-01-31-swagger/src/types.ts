/**
 * Compile-time-only model, parameter and operation types of the SDK.
 *
 * Nothing in this file is emitted at runtime: every declaration erases, so it
 * never contributes to the minified bundle.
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

/** Grain of the reservation summary aggregation. */
export type Datagrain = "daily" | "monthly";

/** Category of what a budget tracks. */
export type CategoryType = "Cost" | "Usage";

/** Time grain covered by a budget. */
export type TimeGrainType = "Monthly" | "Quarterly" | "Annually";

/** Comparison operator of a budget notification. */
export type OperatorType = "EqualTo" | "GreaterThan" | "GreaterThanOrEqualTo";

/** The Resource model definition shared by consumption resources. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The Resource model definition without tags. */
export interface ProxyResource {
  readonly eTag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The details of an error. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** Error response indicating that the service could not process the request. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** One page of a paged collection. */
export interface Page<T> {
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** The properties of the reservation details. */
export interface ReservationDetailsProperties {
  readonly instanceId?: string;
  readonly reservationId?: string;
  readonly reservationOrderId?: string;
  readonly reservedHours?: number;
  readonly skuName?: string;
  readonly totalReservedQuantity?: number;
  readonly usageDate?: string;
  readonly usedHours?: number;
}

/** Reservation details resource. */
export interface ReservationDetails extends Resource {
  readonly properties?: ReservationDetailsProperties;
}

/** Result of listing reservation details. */
export type ReservationDetailsListResult = Page<ReservationDetails>;

/** The properties of the reservation summaries. */
export interface ReservationSummariesProperties {
  readonly avgUtilizationPercentage?: number;
  readonly maxUtilizationPercentage?: number;
  readonly minUtilizationPercentage?: number;
  readonly reservationId?: string;
  readonly reservationOrderId?: string;
  readonly reservedHours?: number;
  readonly skuName?: string;
  readonly usageDate?: string;
  readonly usedHours?: number;
}

/** Reservation summaries resource. */
export interface ReservationSummaries extends Resource {
  readonly properties?: ReservationSummariesProperties;
}

/** Result of listing reservation summaries. */
export type ReservationSummariesListResult = Page<ReservationSummaries>;

/** A Consumption REST API operation. */
export interface Operation {
  readonly display?: {
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** Result of listing consumption operations. */
export type OperationListResult = Page<Operation>;

/** The properties of a marketplace usage detail. */
export interface MarketplaceProperties {
  readonly accountName?: string;
  readonly additionalProperties?: string;
  readonly billingPeriodId?: string;
  readonly consumedQuantity?: number;
  readonly consumedService?: string;
  readonly costCenter?: string;
  readonly currency?: string;
  readonly departmentName?: string;
  readonly instanceId?: string;
  readonly instanceName?: string;
  readonly isEstimated?: boolean;
  readonly meterId?: string;
  readonly offerName?: string;
  readonly orderNumber?: string;
  readonly planName?: string;
  readonly pretaxCost?: number;
  readonly publisherName?: string;
  readonly resourceGroup?: string;
  readonly resourceRate?: number;
  readonly subscriptionGuid?: string;
  readonly subscriptionName?: string;
  readonly unitOfMeasure?: string;
  readonly usageEnd?: string;
  readonly usageStart?: string;
}

/** A marketplace resource. */
export interface Marketplace extends Resource {
  readonly properties?: MarketplaceProperties;
}

/** Result of listing marketplaces. */
export interface MarketplacesListResult extends Page<Marketplace> {
  readonly value?: readonly Marketplace[];
}

/** The properties of the meter detail. */
export interface MeterDetails {
  readonly meterCategory?: string;
  readonly meterLocation?: string;
  readonly meterName?: string;
  readonly meterSubCategory?: string;
  readonly pretaxStandardRate?: number;
  readonly totalIncludedQuantity?: number;
  readonly unit?: string;
}

/** The properties of the price sheet. */
export interface PriceSheetProperties {
  readonly billingPeriodId?: string;
  readonly currencyCode?: string;
  readonly includedQuantity?: number;
  readonly meterDetails?: MeterDetails;
  readonly meterId?: string;
  readonly partNumber?: string;
  readonly unitOfMeasure?: string;
  readonly unitPrice?: number;
}

/** Price sheet model holding the price sheet entries. */
export interface PriceSheetModel {
  readonly nextLink?: string;
  readonly pricesheets?: readonly PriceSheetProperties[];
}

/** A price sheet resource. */
export interface PriceSheetResult extends Resource {
  readonly properties?: PriceSheetModel;
}

/** The properties of the usage detail. */
export interface UsageDetailProperties {
  readonly accountName?: string;
  readonly additionalProperties?: string;
  readonly billableQuantity?: number;
  readonly billingPeriodId?: string;
  readonly consumedService?: string;
  readonly costCenter?: string;
  readonly currency?: string;
  readonly departmentName?: string;
  readonly instanceId?: string;
  readonly instanceLocation?: string;
  readonly instanceName?: string;
  readonly invoiceId?: string;
  readonly isEstimated?: boolean;
  readonly meterDetails?: MeterDetails;
  readonly meterId?: string;
  readonly pretaxCost?: number;
  readonly product?: string;
  readonly subscriptionGuid?: string;
  readonly subscriptionName?: string;
  readonly usageEnd?: string;
  readonly usageQuantity?: number;
  readonly usageStart?: string;
}

/** A usage detail resource. */
export interface UsageDetail extends Resource {
  readonly properties?: UsageDetailProperties;
}

/** Result of listing usage details. */
export interface UsageDetailsListResult extends Page<UsageDetail> {
  readonly value?: readonly UsageDetail[];
}

/** The current amount of cost tracked for a budget. */
export interface CurrentSpend {
  readonly amount?: number;
  readonly unit?: string;
}

/** Filters that may be applied to a budget. */
export interface Filters {
  readonly meters?: readonly string[];
  readonly resourceGroups?: readonly string[];
  readonly resources?: readonly string[];
}

/** The notification associated with a budget. */
export interface Notification {
  readonly contactEmails?: readonly string[];
  readonly contactGroups?: readonly string[];
  readonly contactRoles?: readonly string[];
  readonly enabled?: boolean;
  readonly operator?: OperatorType;
  readonly threshold?: number;
}

/** The start and end date for a budget. */
export interface BudgetTimePeriod {
  readonly endDate?: string;
  readonly startDate?: string;
}

/** The properties of the budget. */
export interface BudgetProperties {
  readonly amount?: number;
  readonly category?: CategoryType;
  readonly currentSpend?: CurrentSpend;
  readonly filters?: Filters;
  readonly notifications?: Record<string, Notification>;
  readonly timeGrain?: TimeGrainType;
  readonly timePeriod?: BudgetTimePeriod;
}

/** A budget resource. */
export interface Budget extends ProxyResource {
  readonly properties?: BudgetProperties;
}

/** Result of listing budgets. */
export interface BudgetsListResult extends Page<Budget> {
  readonly value?: readonly Budget[];
}

/** Constructor options for `OrchidClient`. */
export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Common query parameters accepted by paged list operations. */
export interface ListOptions {
  apiVersion?: string;
  filter?: string;
  expand?: string;
  top?: number;
  skiptoken?: string;
}

/** Options accepted by the reservation details list operations. */
export interface ReservationDetailsParams extends ListOptions {
  reservationOrderId: string;
  reservationId?: string;
  filter: string;
}

/** Options accepted by the reservation summaries list operations. */
export interface ReservationSummariesParams extends ListOptions {
  reservationOrderId: string;
  reservationId?: string;
  grain: Datagrain;
}

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by the billing-period and subscription list operations. */
export interface SubscriptionListParams extends ListOptions {
  subscriptionId: string;
  billingPeriodName?: string;
}

/** Options accepted by the per-budget operations. */
export interface BudgetParams {
  subscriptionId: string;
  resourceGroupName?: string;
  budgetName: string;
  apiVersion?: string;
}

/** Options accepted by `Budgets_CreateOrUpdate*`. */
export interface BudgetCreateOrUpdateParams extends BudgetParams {
  body: Budget;
}

/**
 * Operation names generated from the OpenAPI `operationId`s: the resource is
 * lower-camel cased and the action appended (`Budgets_Get` -> `budgetsGet`).
 */
export type OperationName =
  | "reservationsDetailsListByReservationOrder"
  | "reservationsSummariesListByReservationOrder"
  | "reservationsDetailsListByReservationOrderAndReservation"
  | "reservationsSummariesListByReservationOrderAndReservation"
  | "operationsList"
  | "marketplacesListByBillingPeriod"
  | "priceSheetGetByBillingPeriod"
  | "usageDetailsListByBillingPeriod"
  | "budgetsList"
  | "budgetsDelete"
  | "budgetsGet"
  | "budgetsCreateOrUpdate"
  | "marketplacesList"
  | "priceSheetGet"
  | "usageDetailsList"
  | "budgetsListByResourceGroupName"
  | "budgetsDeleteByResourceGroupName"
  | "budgetsGetByResourceGroupName"
  | "budgetsCreateOrUpdateByResourceGroupName";

/** Params tuple and result type of every operation. */
export interface OperationTypes {
  reservationsDetailsListByReservationOrder: [ReservationDetailsParams, ReservationDetailsListResult];
  reservationsSummariesListByReservationOrder: [ReservationSummariesParams, ReservationSummariesListResult];
  reservationsDetailsListByReservationOrderAndReservation: [ReservationDetailsParams, ReservationDetailsListResult];
  reservationsSummariesListByReservationOrderAndReservation: [ReservationSummariesParams, ReservationSummariesListResult];
  operationsList: [OperationsListParams, OperationListResult];
  marketplacesListByBillingPeriod: [SubscriptionListParams, MarketplacesListResult];
  priceSheetGetByBillingPeriod: [SubscriptionListParams, PriceSheetResult];
  usageDetailsListByBillingPeriod: [SubscriptionListParams, UsageDetailsListResult];
  budgetsList: [SubscriptionListParams, BudgetsListResult];
  budgetsDelete: [BudgetParams, void];
  budgetsGet: [BudgetParams, Budget];
  budgetsCreateOrUpdate: [BudgetCreateOrUpdateParams, Budget];
  marketplacesList: [SubscriptionListParams, MarketplacesListResult];
  priceSheetGet: [SubscriptionListParams, PriceSheetResult];
  usageDetailsList: [SubscriptionListParams, UsageDetailsListResult];
  budgetsListByResourceGroupName: [BudgetParams, BudgetsListResult];
  budgetsDeleteByResourceGroupName: [BudgetParams, void];
  budgetsGetByResourceGroupName: [BudgetParams, Budget];
  budgetsCreateOrUpdateByResourceGroupName: [BudgetCreateOrUpdateParams, Budget];
}
