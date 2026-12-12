/**
 * Zero-dependency TypeScript SDK for the Azure Consumption Management API
 * (`apisguru-apis-azure.com-consumption-2018-10-01-swagger`).
 *
 * The retrying, origin-locked request engine lives in `@factory/core`; this
 * module only declares the endpoint manifest and one thin method per row.
 */
import {
  ApiError,
  ConsumptionTransport,
  type CallOptions,
  type EndpointSpec,
  type FetchLike,
  type Query,
  type QueryValue,
  type RequestOptions,
  type TransportOptions,
} from "@factory/core/kits/apisguru-apis-azure.com-consumption-2018-10-01-swagger/transport";

export { ApiError, ConsumptionTransport };
export type { CallOptions, EndpointSpec, FetchLike, Query, QueryValue, RequestOptions };

/** Constructor options for {@link OrchidClient}. */
export type ClientOptions = TransportOptions;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/tenants", operationId: "Tenants_Get" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/charges", operationId: "Charges_ListForBillingPeriodByDepartment" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.Consumption/charges", operationId: "Charges_ListByDepartment" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/charges", operationId: "Charges_ListForBillingPeriodByEnrollmentAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/charges", operationId: "Charges_ListByEnrollmentAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances", operationId: "Balances_GetForBillingPeriodByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_ListForBillingPeriodByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_ListForBillingPeriodByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances", operationId: "Balances_GetByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_ListByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_ListByBillingAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_ListForBillingPeriodByDepartment" },
  { method: "GET", path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_ListForBillingPeriodByDepartment" },
  { method: "GET", path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_ListByDepartment" },
  { method: "GET", path: "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_ListByDepartment" },
  { method: "GET", path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_ListForBillingPeriodByEnrollmentAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_ListForBillingPeriodByEnrollmentAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_ListByEnrollmentAccount" },
  { method: "GET", path: "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_ListByEnrollmentAccount" },
  { method: "GET", path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails", operationId: "ReservationsDetails_ListByReservationOrder" },
  { method: "GET", path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries", operationId: "ReservationsSummaries_ListByReservationOrder" },
  { method: "GET", path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails", operationId: "ReservationsDetails_ListByReservationOrderAndReservation" },
  { method: "GET", path: "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries", operationId: "ReservationsSummaries_ListByReservationOrderAndReservation" },
  { method: "GET", path: "/providers/Microsoft.Consumption/operations", operationId: "Operations_List" },
  { method: "GET", path: "/providers/Microsoft.CostManagement/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/tags", operationId: "Tags_Get" },
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost", operationId: "AggregatedCost_GetForBillingPeriodByManagementGroup" },
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_ListForBillingPeriodByManagementGroup" },
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_ListForBillingPeriodByManagementGroup" },
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost", operationId: "AggregatedCost_GetByManagementGroup" },
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_ListByManagementGroup" },
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_ListByManagementGroup" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_ListByBillingPeriod" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default", operationId: "PriceSheet_GetByBillingPeriod" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_ListByBillingPeriod" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets", operationId: "Budgets_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}", operationId: "Budgets_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}", operationId: "Budgets_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}", operationId: "Budgets_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts", operationId: "Forecasts_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/marketplaces", operationId: "Marketplaces_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default", operationId: "PriceSheet_Get" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations", operationId: "ReservationRecommendations_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/usageDetails", operationId: "UsageDetails_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets", operationId: "Budgets_ListByResourceGroupName" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}", operationId: "Budgets_DeleteByResourceGroupName" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}", operationId: "Budgets_GetByResourceGroupName" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}", operationId: "Budgets_CreateOrUpdateByResourceGroupName" },
];

/** Generic resource envelope shared by most Consumption responses. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tags?: Record<string, string>;
}

/** Resource carrying an untyped ARM `properties` bag. */
interface WithProperties extends Resource {
  readonly properties?: Record<string, unknown>;
}

/** Generic paged list envelope. */
export interface ListResult<Item> {
  readonly value?: readonly Item[];
  readonly nextLink?: string;
}

/** Balance resource. */
export type Balance = WithProperties;
/** Charge summary resource. */
export type ChargeSummary = WithProperties;
/** Marketplace usage record. */
export type Marketplace = WithProperties;
/** Usage detail record. */
export type UsageDetail = WithProperties;
/** Reservation detail record. */
export type ReservationDetail = WithProperties;
/** Reservation summary record. */
export type ReservationSummary = WithProperties;
/** Tenant detail resource. */
export type Tenant = WithProperties;
/** Aggregated cost resource. */
export type ManagementGroupAggregatedCostResult = WithProperties;
/** Forecast resource. */
export type Forecast = WithProperties;
/** Price sheet resource. */
export type PriceSheetResult = WithProperties;

/** Budget resource. */
export interface Budget extends WithProperties {
  readonly eTag?: string;
}

/** Tag resource. */
export interface TagsResult extends WithProperties {
  readonly eTag?: string;
}

/** Reservation recommendation record. */
export interface ReservationRecommendation extends WithProperties {
  readonly sku?: string;
  readonly location?: string;
}

/** Consumption REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: Record<string, unknown>;
}

/**
 * Typed client for the Azure Consumption Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const budgets = await client.budgetsList("subscription-id");
 */
export class OrchidClient extends ConsumptionTransport {
  /** `Tenants_Get` — gets a Tenant Properties. */
  tenantsGet(billingAccountId: string, billingProfileId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Tenant>> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/billingProfiles/{billingProfileId}/providers/Microsoft.Consumption/tenants", { pathParams: { billingAccountId, billingProfileId }, query, ...options });
  }

  /** `Charges_ListForBillingPeriodByDepartment` — lists charges by departmentId and billing period. */
  chargesListForBillingPeriodByDepartment(billingAccountId: string, departmentId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ChargeSummary> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/charges", { pathParams: { billingAccountId, departmentId, billingPeriodName }, query, ...options });
  }

  /** `Charges_ListByDepartment` — lists charges by departmentId. */
  chargesListByDepartment(billingAccountId: string, departmentId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<ChargeSummary>> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.Consumption/charges", { pathParams: { billingAccountId, departmentId }, query, ...options });
  }

  /** `Charges_ListForBillingPeriodByEnrollmentAccount` — lists charges by enrollmentAccountId and billing period. */
  chargesListForBillingPeriodByEnrollmentAccount(billingAccountId: string, enrollmentAccountId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ChargeSummary> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/charges", { pathParams: { billingAccountId, enrollmentAccountId, billingPeriodName }, query, ...options });
  }

  /** `Charges_ListByEnrollmentAccount` — lists charges by enrollmentAccountId. */
  chargesListByEnrollmentAccount(billingAccountId: string, enrollmentAccountId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<ChargeSummary>> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/charges", { pathParams: { billingAccountId, enrollmentAccountId }, query, ...options });
  }

  /** `Balances_GetForBillingPeriodByBillingAccount` — balances for a billing period. */
  balancesGetForBillingPeriodByBillingAccount(billingAccountId: string, billingPeriodName: string, options: RequestOptions = {}): Promise<Balance> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/balances", { pathParams: { billingAccountId, billingPeriodName }, ...options });
  }

  /** `Marketplaces_ListForBillingPeriodByBillingAccount` — marketplaces by billing period. */
  marketplacesListForBillingPeriodByBillingAccount(billingAccountId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", { pathParams: { billingAccountId, billingPeriodName }, query, ...options });
  }

  /** `UsageDetails_ListForBillingPeriodByBillingAccount` — usage details by billing period. */
  usageDetailsListForBillingPeriodByBillingAccount(billingAccountId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", { pathParams: { billingAccountId, billingPeriodName }, query, ...options });
  }

  /** `Balances_GetByBillingAccount` — balances for a billing account. */
  balancesGetByBillingAccount(billingAccountId: string, options: RequestOptions = {}): Promise<Balance> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/balances", { pathParams: { billingAccountId }, ...options });
  }

  /** `Marketplaces_ListByBillingAccount` — marketplaces for a billing account. */
  marketplacesListByBillingAccount(billingAccountId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/marketplaces", { pathParams: { billingAccountId }, query, ...options });
  }

  /** `UsageDetails_ListByBillingAccount` — usage details for a billing account. */
  usageDetailsListByBillingAccount(billingAccountId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/usageDetails", { pathParams: { billingAccountId }, query, ...options });
  }

  /** `Marketplaces_ListForBillingPeriodByDepartment` — marketplaces by billing period and department. */
  marketplacesListForBillingPeriodByDepartment(departmentId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", { pathParams: { departmentId, billingPeriodName }, query, ...options });
  }

  /** `UsageDetails_ListForBillingPeriodByDepartment` — usage details by billing period and department. */
  usageDetailsListForBillingPeriodByDepartment(departmentId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", { pathParams: { departmentId, billingPeriodName }, query, ...options });
  }

  /** `Marketplaces_ListByDepartment` — marketplaces for a department. */
  marketplacesListByDepartment(departmentId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/marketplaces", { pathParams: { departmentId }, query, ...options });
  }

  /** `UsageDetails_ListByDepartment` — usage details for a department. */
  usageDetailsListByDepartment(departmentId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/providers/Microsoft.Billing/departments/{departmentId}/providers/Microsoft.Consumption/usageDetails", { pathParams: { departmentId }, query, ...options });
  }

  /** `Marketplaces_ListForBillingPeriodByEnrollmentAccount` — marketplaces by billing period and enrollment account. */
  marketplacesListForBillingPeriodByEnrollmentAccount(enrollmentAccountId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", { pathParams: { enrollmentAccountId, billingPeriodName }, query, ...options });
  }

  /** `UsageDetails_ListForBillingPeriodByEnrollmentAccount` — usage details by billing period and enrollment account. */
  usageDetailsListForBillingPeriodByEnrollmentAccount(enrollmentAccountId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", { pathParams: { enrollmentAccountId, billingPeriodName }, query, ...options });
  }

  /** `Marketplaces_ListByEnrollmentAccount` — marketplaces for an enrollment account. */
  marketplacesListByEnrollmentAccount(enrollmentAccountId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/marketplaces", { pathParams: { enrollmentAccountId }, query, ...options });
  }

  /** `UsageDetails_ListByEnrollmentAccount` — usage details for an enrollment account. */
  usageDetailsListByEnrollmentAccount(enrollmentAccountId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Consumption/usageDetails", { pathParams: { enrollmentAccountId }, query, ...options });
  }

  /** `ReservationsDetails_ListByReservationOrder` — reservation details for a reservation order. */
  reservationsDetailsListByReservationOrder(reservationOrderId: string, filter: string, options: RequestOptions = {}): Promise<ListResult<ReservationDetail>> {
    return this.request("GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails", { pathParams: { reservationOrderId }, query: { $filter: filter }, ...options });
  }

  /** `ReservationsSummaries_ListByReservationOrder` — reservation summaries for a reservation order. */
  reservationsSummariesListByReservationOrder(reservationOrderId: string, grain: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<ReservationSummary>> {
    return this.request("GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries", { pathParams: { reservationOrderId }, query: { grain, ...query }, ...options });
  }

  /** `ReservationsDetails_ListByReservationOrderAndReservation` — reservation details for one reservation. */
  reservationsDetailsListByReservationOrderAndReservation(reservationOrderId: string, reservationId: string, filter: string, options: RequestOptions = {}): Promise<ListResult<ReservationDetail>> {
    return this.request("GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails", { pathParams: { reservationOrderId, reservationId }, query: { $filter: filter }, ...options });
  }

  /** `ReservationsSummaries_ListByReservationOrderAndReservation` — reservation summaries for one reservation. */
  reservationsSummariesListByReservationOrderAndReservation(reservationOrderId: string, reservationId: string, grain: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<ReservationSummary>> {
    return this.request("GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries", { pathParams: { reservationOrderId, reservationId }, query: { grain, ...query }, ...options });
  }

  /** `Operations_List` — lists all available consumption REST API operations. */
  operationsList(): Promise<ListResult<Operation>> {
    return this.request("GET", "/providers/Microsoft.Consumption/operations");
  }

  /** `Tags_Get` — all available tag keys for a billing account. */
  tagsGet(billingAccountId: string): Promise<TagsResult> {
    return this.request("GET", "/providers/Microsoft.CostManagement/billingAccounts/{billingAccountId}/providers/Microsoft.Consumption/tags", { pathParams: { billingAccountId } });
  }

  /** `AggregatedCost_GetForBillingPeriodByManagementGroup` — aggregate cost by billing period. */
  aggregatedCostGetForBillingPeriodByManagementGroup(managementGroupId: string, billingPeriodName: string): Promise<ManagementGroupAggregatedCostResult> {
    return this.request("GET", "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/Microsoft.Consumption/aggregatedcost", { pathParams: { managementGroupId, billingPeriodName } });
  }

  /** `Marketplaces_ListForBillingPeriodByManagementGroup` — marketplaces by billing period and management group. */
  marketplacesListForBillingPeriodByManagementGroup(managementGroupId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", { pathParams: { managementGroupId, billingPeriodName }, query, ...options });
  }

  /** `UsageDetails_ListForBillingPeriodByManagementGroup` — usage details by billing period and management group. */
  usageDetailsListForBillingPeriodByManagementGroup(managementGroupId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", { pathParams: { managementGroupId, billingPeriodName }, query, ...options });
  }

  /** `AggregatedCost_GetByManagementGroup` — aggregate cost for the current billing period. */
  aggregatedCostGetByManagementGroup(managementGroupId: string, query: Query = {}, options: RequestOptions = {}): Promise<ManagementGroupAggregatedCostResult> {
    return this.request("GET", "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/aggregatedcost", { pathParams: { managementGroupId }, query, ...options });
  }

  /** `Marketplaces_ListByManagementGroup` — marketplaces for a management group. */
  marketplacesListByManagementGroup(managementGroupId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/marketplaces", { pathParams: { managementGroupId }, query, ...options });
  }

  /** `UsageDetails_ListByManagementGroup` — usage details for a management group. */
  usageDetailsListByManagementGroup(managementGroupId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/providers/Microsoft.Management/managementGroups/{managementGroupId}/providers/Microsoft.Consumption/usageDetails", { pathParams: { managementGroupId }, query, ...options });
  }

  /** `Marketplaces_ListByBillingPeriod` — marketplaces by billing period and subscription. */
  marketplacesListByBillingPeriod(subscriptionId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/marketplaces", { pathParams: { subscriptionId, billingPeriodName }, query, ...options });
  }

  /** `PriceSheet_GetByBillingPeriod` — price sheet by subscription and billing period. */
  priceSheetGetByBillingPeriod(subscriptionId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<PriceSheetResult> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/pricesheets/default", { pathParams: { subscriptionId, billingPeriodName }, query, ...options });
  }

  /** `UsageDetails_ListByBillingPeriod` — usage details by billing period. */
  usageDetailsListByBillingPeriod(subscriptionId: string, billingPeriodName: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}/providers/Microsoft.Consumption/usageDetails", { pathParams: { subscriptionId, billingPeriodName }, query, ...options });
  }

  /** `Budgets_List` — lists all budgets for a subscription. */
  budgetsList(subscriptionId: string): Promise<ListResult<Budget>> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets", { pathParams: { subscriptionId } });
  }

  /** `Budgets_Delete` — deletes a budget. */
  budgetsDelete(subscriptionId: string, budgetName: string): Promise<void> {
    return this.request("DELETE", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}", { pathParams: { subscriptionId, budgetName } });
  }

  /** `Budgets_Get` — gets a budget by name. */
  budgetsGet(subscriptionId: string, budgetName: string): Promise<Budget> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}", { pathParams: { subscriptionId, budgetName } });
  }

  /** `Budgets_CreateOrUpdate` — creates or updates a budget. */
  budgetsCreateOrUpdate(subscriptionId: string, budgetName: string, body: Budget): Promise<Budget> {
    return this.request("PUT", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/budgets/{budgetName}", { pathParams: { subscriptionId, budgetName }, body });
  }

  /** `Forecasts_List` — lists forecast charges by subscription. */
  forecastsList(subscriptionId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Forecast>> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/forecasts", { pathParams: { subscriptionId }, query, ...options });
  }

  /** `Marketplaces_List` — marketplaces for a subscription. */
  marketplacesList(subscriptionId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<Marketplace>> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/marketplaces", { pathParams: { subscriptionId }, query, ...options });
  }

  /** `PriceSheet_Get` — price sheet for a subscription. */
  priceSheetGet(subscriptionId: string, query: Query = {}, options: RequestOptions = {}): Promise<PriceSheetResult> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/pricesheets/default", { pathParams: { subscriptionId }, query, ...options });
  }

  /** `ReservationRecommendations_List` — reserved instance purchase recommendations. */
  reservationRecommendationsList(subscriptionId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<ReservationRecommendation>> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/reservationRecommendations", { pathParams: { subscriptionId }, query, ...options });
  }

  /** `UsageDetails_List` — usage details for a subscription. */
  usageDetailsList(subscriptionId: string, query: Query = {}, options: RequestOptions = {}): Promise<ListResult<UsageDetail>> {
    return this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Consumption/usageDetails", { pathParams: { subscriptionId }, query, ...options });
  }

  /** `Budgets_ListByResourceGroupName` — budgets of a resource group. */
  budgetsListByResourceGroupName(subscriptionId: string, resourceGroupName: string): Promise<ListResult<Budget>> {
    return this.request("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets", { pathParams: { subscriptionId, resourceGroupName } });
  }

  /** `Budgets_DeleteByResourceGroupName` — deletes a resource group budget. */
  budgetsDeleteByResourceGroupName(subscriptionId: string, resourceGroupName: string, budgetName: string): Promise<void> {
    return this.request("DELETE", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}", { pathParams: { subscriptionId, resourceGroupName, budgetName } });
  }

  /** `Budgets_GetByResourceGroupName` — gets a resource group budget. */
  budgetsGetByResourceGroupName(subscriptionId: string, resourceGroupName: string, budgetName: string): Promise<Budget> {
    return this.request("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}", { pathParams: { subscriptionId, resourceGroupName, budgetName } });
  }

  /** `Budgets_CreateOrUpdateByResourceGroupName` — creates or updates a resource group budget. */
  budgetsCreateOrUpdateByResourceGroupName(subscriptionId: string, resourceGroupName: string, budgetName: string, body: Budget): Promise<Budget> {
    return this.request("PUT", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Consumption/budgets/{budgetName}", { pathParams: { subscriptionId, resourceGroupName, budgetName }, body });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
