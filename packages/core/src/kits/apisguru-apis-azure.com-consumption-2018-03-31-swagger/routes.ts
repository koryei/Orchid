/**
 * Route table and path expansion for the Azure Consumption SDK.
 *
 * Every endpoint is one short row of `ROUTES`, and the shared provider path
 * fragments are declared once, so the SDK manifest, the client methods and the
 * MCP tools are all generated from the same source of truth.
 */

// Shared path fragments: every endpoint is composed from these once, keeping the
// bundle small while still producing the exact OpenAPI path strings.
const BA = "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}";
const BP = "/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}";
const CU = "/providers/Microsoft.Consumption";
const DE = "/providers/Microsoft.Billing/departments/{departmentId}";
const EA = "/providers/Microsoft.Billing/enrollmentAccounts/{enrollmentAccountId}";
const RO = "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}";
const RS = "/reservations/{reservationId}";
const SU = "/subscriptions/{subscriptionId}";
const RG = "/resourceGroups/{resourceGroupName}";
const CM = "/providers/Microsoft.CostManagement/billingAccounts/{billingAccountId}";
const BN = "/{budgetName}";

/** One route row: HTTP method, OpenAPI path template and operationId. */
export type Route = readonly [string, string, string];

/**
 * The single source of truth for every operation: the HTTP method, the OpenAPI
 * path and the OpenAPI operationId. The SDK method name is derived from the
 * operationId, so `SDK_ENDPOINTS` and the runtime client methods are both
 * generated from these rows and nothing is written twice.
 */
export const ROUTES: readonly Route[] = [
  ["GET", `${BA}${BP}${CU}/balances`, "GetBalancesByBillingAccount_ByBillingPeriod"],
  ["GET", `${BA}${BP}${CU}/marketplaces`, "MarketplacesByBillingAccount_ListByBillingPeriod"],
  ["GET", `${BA}${BP}${CU}/usageDetails`, "UsageDetailsByBillingAccount_ListByBillingPeriod"],
  ["GET", `${BA}${CU}/balances`, "GetBalancesByBillingAccount"],
  ["GET", `${BA}${CU}/costTags`, "CostTags_Get"],
  ["PUT", `${BA}${CU}/costTags`, "CostTags_CreateOrUpdate"],
  ["GET", `${BA}${CU}/marketplaces`, "MarketplacesByBillingAccount_List"],
  ["GET", `${BA}${CU}/usageDetails`, "UsageDetailsByBillingAccount_List"],
  ["GET", `${DE}${BP}${CU}/marketplaces`, "MarketplacesByDepartment_ListByBillingPeriod"],
  ["GET", `${DE}${BP}${CU}/usageDetails`, "UsageDetailsByDepartment_ListByBillingPeriod"],
  ["GET", `${DE}${CU}/marketplaces`, "MarketplacesByDepartment_List"],
  ["GET", `${DE}${CU}/usageDetails`, "UsageDetailsByDepartment_List"],
  ["GET", `${EA}${BP}${CU}/marketplaces`, "MarketplacesByEnrollmentAccounts_ListByBillingPeriod"],
  ["GET", `${EA}${BP}${CU}/usageDetails`, "UsageDetailsByEnrollmentAccount_ListByBillingPeriod"],
  ["GET", `${EA}${CU}/marketplaces`, "MarketplacesByEnrollmentAccounts_List"],
  ["GET", `${EA}${CU}/usageDetails`, "UsageDetailsByEnrollmentAccount_List"],
  ["GET", `${RO}${CU}/reservationDetails`, "ReservationsDetails_ListByReservationOrder"],
  ["GET", `${RO}${CU}/reservationSummaries`, "ReservationsSummaries_ListByReservationOrder"],
  ["GET", `${RO}${RS}${CU}/reservationDetails`, "ReservationsDetails_ListByReservationOrderAndReservation"],
  ["GET", `${RO}${RS}${CU}/reservationSummaries`, "ReservationsSummaries_ListByReservationOrderAndReservation"],
  ["GET", `${CU}/operations`, "Operations_List"],
  ["GET", `${CM}${CU}/tags`, "Tags_Get"],
  ["GET", `${SU}${BP}${CU}/marketplaces`, "Marketplaces_ListByBillingPeriod"],
  ["GET", `${SU}${BP}${CU}/pricesheets/default`, "PriceSheet_GetByBillingPeriod"],
  ["GET", `${SU}${BP}${CU}/usageDetails`, "UsageDetails_ListByBillingPeriod"],
  ["GET", `${SU}${CU}/budgets`, "Budgets_List"],
  ["DELETE", `${SU}${CU}/budgets${BN}`, "Budgets_Delete"],
  ["GET", `${SU}${CU}/budgets${BN}`, "Budgets_Get"],
  ["PUT", `${SU}${CU}/budgets${BN}`, "Budgets_CreateOrUpdate"],
  ["GET", `${SU}${CU}/marketplaces`, "Marketplaces_List"],
  ["GET", `${SU}${CU}/pricesheets/default`, "PriceSheet_Get"],
  ["GET", `${SU}${CU}/reservationRecommendations`, "ReservationRecommendations_List"],
  ["GET", `${SU}${CU}/usageDetails`, "UsageDetails_List"],
  ["GET", `${SU}${RG}${CU}/budgets`, "Budgets_ListByResourceGroupName"],
  ["DELETE", `${SU}${RG}${CU}/budgets${BN}`, "Budgets_DeleteByResourceGroupName"],
  ["GET", `${SU}${RG}${CU}/budgets${BN}`, "Budgets_GetByResourceGroupName"],
  ["PUT", `${SU}${RG}${CU}/budgets${BN}`, "Budgets_CreateOrUpdateByResourceGroupName"],
];

/** Longest accepted single request parameter value. */
const MAX_PARAM_LENGTH = 4096;

/**
 * SDK method name of an operation: the operationId without separator
 * underscores, lower-cased at the front (`Operations_List` -> `operationsList`).
 */
export function methodName(operationId: string): string {
  const joined = operationId.replace(/_/g, "");
  return joined.charAt(0).toLowerCase() + joined.slice(1);
}

/** Substitute `{name}` placeholders with required, percent-encoded path values. */
export function fillPath(template: string, params: Record<string, unknown>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    if (value.length > MAX_PARAM_LENGTH) {
      throw new Error(`Path parameter too long: ${key}`);
    }
    if (/[\u0000-\u001f\u007f]/.test(value)) {
      throw new Error(`Control character in path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}[] = ROUTES.map(([method, path, operationId]) => ({ method, path, operationId }));
