import type { EndpointRow } from "../table.js";

const B = "/providers/Microsoft.Billing";
const C = "/providers/Microsoft.Consumption";

export const PART_1: readonly EndpointRow[] = [
  ["GET", `${B}/billingAccounts/{billingAccountId}/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}${C}/charges`, "Charges_ListForBillingPeriodByDepartment"],
  ["GET", `${B}/billingAccounts/{billingAccountId}/departments/{departmentId}${C}/charges`, "Charges_ListByDepartment"],
  ["GET", `${B}/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}${C}/charges`, "Charges_ListForBillingPeriodByEnrollmentAccount"],
  ["GET", `${B}/billingAccounts/{billingAccountId}/enrollmentAccounts/{enrollmentAccountId}${C}/charges`, "Charges_ListByEnrollmentAccount"],
  ["GET", `${B}/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}${C}/balances`, "Balances_GetForBillingPeriodByBillingAccount"],
  ["GET", `${B}/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}${C}/marketplaces`, "Marketplaces_ListForBillingPeriodByBillingAccount"],
  ["GET", `${B}/billingAccounts/{billingAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}${C}/usageDetails`, "UsageDetails_ListForBillingPeriodByBillingAccount"],
  ["GET", `${B}/billingAccounts/{billingAccountId}${C}/balances`, "Balances_GetByBillingAccount"],
  ["GET", `${B}/billingAccounts/{billingAccountId}${C}/marketplaces`, "Marketplaces_ListByBillingAccount"],
  ["GET", `${B}/billingAccounts/{billingAccountId}${C}/usageDetails`, "UsageDetails_ListByBillingAccount"],
  ["GET", `${B}/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}${C}/marketplaces`, "Marketplaces_ListForBillingPeriodByDepartment"],
  ["GET", `${B}/departments/{departmentId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}${C}/usageDetails`, "UsageDetails_ListForBillingPeriodByDepartment"],
  ["GET", `${B}/departments/{departmentId}${C}/marketplaces`, "Marketplaces_ListByDepartment"],
  ["GET", `${B}/departments/{departmentId}${C}/usageDetails`, "UsageDetails_ListByDepartment"],
  ["GET", `${B}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}${C}/marketplaces`, "Marketplaces_ListForBillingPeriodByEnrollmentAccount"],
  ["GET", `${B}/enrollmentAccounts/{enrollmentAccountId}/providers/Microsoft.Billing/billingPeriods/{billingPeriodName}${C}/usageDetails`, "UsageDetails_ListForBillingPeriodByEnrollmentAccount"],
  ["GET", `${B}/enrollmentAccounts/{enrollmentAccountId}${C}/marketplaces`, "Marketplaces_ListByEnrollmentAccount"],
  ["GET", `${B}/enrollmentAccounts/{enrollmentAccountId}${C}/usageDetails`, "UsageDetails_ListByEnrollmentAccount"],
  ["GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationDetails", "ReservationsDetails_ListByReservationOrder"],
  ["GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/providers/Microsoft.Consumption/reservationSummaries", "ReservationsSummaries_ListByReservationOrder"],
  ["GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationDetails", "ReservationsDetails_ListByReservationOrderAndReservation"],
  ["GET", "/providers/Microsoft.Capacity/reservationorders/{reservationOrderId}/reservations/{reservationId}/providers/Microsoft.Consumption/reservationSummaries", "ReservationsSummaries_ListByReservationOrderAndReservation"],
];
