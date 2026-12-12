/**
 * Complete operation catalogue of the Azure Billing management API
 * (`2018-11-01-preview`), transcribed from the published OpenAPI document.
 *
 * Every `(METHOD, path)` pair of `specs/valid/apisguru-apis-azure.com-billing-2018-11-01-preview-swagger.json`
 * appears exactly once in {@link SDK_ENDPOINTS}, together with the query-string
 * and request-body metadata used by the MCP server to build strict Zod schemas.
 */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ACCOUNTS = "/providers/Microsoft.Billing/billingAccounts";
const ACCOUNT = `${ACCOUNTS}/{billingAccountName}`;
const PROFILE = `${ACCOUNT}/billingProfiles/{billingProfileName}`;
const SECTION = `${ACCOUNT}/invoiceSections/{invoiceSectionName}`;
const CUSTOMER = `${ACCOUNT}/customers/{customerName}`;
const SUBSCRIPTION = `${SECTION}/billingSubscriptions/{billingSubscriptionName}`;
const PRODUCT = `${SECTION}/products/{productName}`;
const SECTION_ROLES = `${SECTION}/providers/Microsoft.Billing/billingRoleAssignments`;
const PROFILE_ROLES = `${PROFILE}/providers/Microsoft.Billing/billingRoleAssignments`;
const ACCOUNT_ROLES = `${ACCOUNT}/providers/Microsoft.Billing/billingRoleAssignments`;
const TRANSFERS = `${SECTION}/transfers`;
const RECIPIENT = "/providers/Microsoft.Billing/transfers";
const SUBSCRIPTIONS_ROOT = "/subscriptions/{subscriptionId}/providers/Microsoft.Billing";

function endpoint(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path, operationId };
}

/** 100% of the operations defined in the Billing OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  endpoint("GET", ACCOUNTS, "BillingAccounts_List"),
  endpoint("GET", ACCOUNT, "BillingAccounts_Get"),
  endpoint("PATCH", ACCOUNT, "BillingAccounts_Update"),
  endpoint("GET", `${ACCOUNT}/agreements`, "Agreements_ListByBillingAccountName"),
  endpoint("GET", `${ACCOUNT}/agreements/{agreementName}`, "Agreements_Get"),
  endpoint("GET", `${ACCOUNT}/billingProfiles`, "BillingProfiles_ListByBillingAccountName"),
  endpoint("POST", `${ACCOUNT}/billingProfiles`, "BillingProfiles_Create"),
  endpoint("GET", PROFILE, "BillingProfiles_Get"),
  endpoint("PUT", PROFILE, "BillingProfiles_Update"),
  endpoint("GET", `${PROFILE}/availableBalance/default`, "AvailableBalances_GetByBillingProfile"),
  endpoint(
    "GET",
    `${PROFILE}/billingSubscriptions`,
    "BillingSubscriptions_ListByBillingProfileName"
  ),
  endpoint("GET", `${PROFILE}/invoiceSections`, "InvoiceSections_ListByBillingProfileName"),
  endpoint("GET", `${PROFILE}/invoices`, "Invoices_ListByBillingProfile"),
  endpoint("GET", `${PROFILE}/invoices/{invoiceName}`, "Invoices_Get"),
  endpoint("GET", `${PROFILE}/paymentMethods`, "PaymentMethods_ListByBillingProfileName"),
  endpoint("GET", `${PROFILE}/policies/default`, "Policies_GetByBillingProfileName"),
  endpoint("PUT", `${PROFILE}/policies/default`, "Policies_Update"),
  endpoint(
    "GET",
    `${PROFILE}/providers/Microsoft.Billing/billingPermissions`,
    "BillingPermissions_ListByBillingProfile"
  ),
  endpoint(
    "GET",
    PROFILE_ROLES,
    "BillingRoleAssignments_ListByBillingProfileName"
  ),
  endpoint(
    "DELETE",
    `${PROFILE_ROLES}/{billingRoleAssignmentName}`,
    "BillingRoleAssignments_DeleteByBillingProfileName"
  ),
  endpoint(
    "GET",
    `${PROFILE_ROLES}/{billingRoleAssignmentName}`,
    "BillingRoleAssignments_GetByBillingProfileName"
  ),
  endpoint(
    "GET",
    `${PROFILE}/providers/Microsoft.Billing/billingRoleDefinitions`,
    "BillingRoleDefinitions_ListByBillingProfileName"
  ),
  endpoint(
    "GET",
    `${PROFILE}/providers/Microsoft.Billing/billingRoleDefinitions/{billingRoleDefinitionName}`,
    "BillingRoleDefinitions_GetByBillingProfileName"
  ),
  endpoint(
    "POST",
    `${PROFILE}/providers/Microsoft.Billing/createBillingRoleAssignment`,
    "BillingRoleAssignments_AddByBillingProfileName"
  ),
  endpoint("GET", `${PROFILE}/transactions`, "Transactions_ListByBillingProfileName"),
  endpoint("GET", `${ACCOUNT}/billingSubscriptions`, "BillingSubscriptions_ListByBillingAccountName"),
  endpoint("GET", `${ACCOUNT}/customers`, "Customers_ListByBillingAccountName"),
  endpoint("GET", CUSTOMER, "Customers_Get"),
  endpoint(
    "GET",
    `${CUSTOMER}/billingSubscriptions`,
    "BillingSubscriptions_ListByCustomerName"
  ),
  endpoint(
    "GET",
    `${CUSTOMER}/billingSubscriptions/{billingSubscriptionName}`,
    "BillingSubscriptions_GetByCustomerName"
  ),
  endpoint(
    "GET",
    `${CUSTOMER}/providers/Microsoft.Billing/billingPermissions`,
    "BillingPermissions_ListByCustomers"
  ),
  endpoint("GET", `${CUSTOMER}/transactions`, "Transactions_ListByCustomerName"),
  endpoint("GET", `${ACCOUNT}/departments`, "Departments_ListByBillingAccountName"),
  endpoint("GET", `${ACCOUNT}/departments/{departmentName}`, "Departments_Get"),
  endpoint("GET", `${ACCOUNT}/enrollmentAccounts`, "EnrollmentAccounts_ListByBillingAccountName"),
  endpoint(
    "GET",
    `${ACCOUNT}/enrollmentAccounts/{enrollmentAccountName}`,
    "EnrollmentAccounts_GetByEnrollmentAccountId"
  ),
  endpoint("GET", `${ACCOUNT}/invoiceSections`, "InvoiceSections_ListByBillingAccountName"),
  endpoint("POST", `${ACCOUNT}/invoiceSections`, "InvoiceSections_Create"),
  endpoint("GET", SECTION, "InvoiceSections_Get"),
  endpoint("PUT", SECTION, "InvoiceSections_Update"),
  endpoint(
    "GET",
    `${SECTION}/billingSubscriptions`,
    "BillingSubscriptions_ListByInvoiceSectionName"
  ),
  endpoint("GET", SUBSCRIPTION, "BillingSubscriptions_Get"),
  endpoint("POST", `${SUBSCRIPTION}/transfer`, "BillingSubscriptions_Transfer"),
  endpoint(
    "POST",
    `${SUBSCRIPTION}/validateTransferEligibility`,
    "BillingSubscriptions_ValidateTransfer"
  ),
  endpoint("POST", `${SECTION}/elevate`, "InvoiceSections_ElevateToBillingProfile"),
  endpoint("POST", `${SECTION}/initiateTransfer`, "Transfers_Initiate"),
  endpoint("GET", `${SECTION}/products`, "Products_ListByInvoiceSectionName"),
  endpoint("GET", PRODUCT, "Products_Get"),
  endpoint("POST", `${PRODUCT}/transfer`, "Products_Transfer"),
  endpoint(
    "POST",
    `${PRODUCT}/updateAutoRenew`,
    "Products_UpdateAutoRenewByInvoiceSectionName"
  ),
  endpoint("POST", `${PRODUCT}/validateTransferEligibility`, "Products_ValidateTransfer"),
  endpoint(
    "GET",
    `${SECTION}/providers/Microsoft.Billing/billingPermissions`,
    "BillingPermissions_ListByInvoiceSections"
  ),
  endpoint("GET", SECTION_ROLES, "BillingRoleAssignments_ListByInvoiceSectionName"),
  endpoint(
    "DELETE",
    `${SECTION_ROLES}/{billingRoleAssignmentName}`,
    "BillingRoleAssignments_DeleteByInvoiceSectionName"
  ),
  endpoint(
    "GET",
    `${SECTION_ROLES}/{billingRoleAssignmentName}`,
    "BillingRoleAssignments_GetByInvoiceSectionName"
  ),
  endpoint(
    "GET",
    `${SECTION}/providers/Microsoft.Billing/billingRoleDefinitions`,
    "BillingRoleDefinitions_ListByInvoiceSectionName"
  ),
  endpoint(
    "GET",
    `${SECTION}/providers/Microsoft.Billing/billingRoleDefinitions/{billingRoleDefinitionName}`,
    "BillingRoleDefinitions_GetByInvoiceSectionName"
  ),
  endpoint(
    "POST",
    `${SECTION}/providers/Microsoft.Billing/createBillingRoleAssignment`,
    "BillingRoleAssignments_AddByInvoiceSectionName"
  ),
  endpoint("GET", `${SECTION}/transactions`, "Transactions_ListByInvoiceSectionName"),
  endpoint("GET", TRANSFERS, "Transfers_List"),
  endpoint("DELETE", `${TRANSFERS}/{transferName}`, "Transfers_Cancel"),
  endpoint("GET", `${TRANSFERS}/{transferName}`, "Transfers_Get"),
  endpoint("GET", `${ACCOUNT}/invoices`, "Invoices_ListByBillingAccountName"),
  endpoint(
    "POST",
    `${ACCOUNT}/invoices/{invoiceName}/pricesheet/default/download`,
    "PriceSheet_Download"
  ),
  endpoint(
    "GET",
    `${ACCOUNT}/listInvoiceSectionsWithCreateSubscriptionPermission`,
    "InvoiceSections_ListByCreateSubscriptionPermission"
  ),
  endpoint("GET", `${ACCOUNT}/paymentMethods`, "PaymentMethods_ListByBillingAccountName"),
  endpoint("GET", `${ACCOUNT}/products`, "Products_ListByBillingAccountName"),
  endpoint(
    "POST",
    `${ACCOUNT}/products/{productName}/updateAutoRenew`,
    "Products_UpdateAutoRenewByBillingAccountName"
  ),
  endpoint(
    "GET",
    `${ACCOUNT}/providers/Microsoft.Billing/billingPermissions`,
    "BillingPermissions_ListByBillingAccount"
  ),
  endpoint("GET", ACCOUNT_ROLES, "BillingRoleAssignments_ListByBillingAccountName"),
  endpoint(
    "DELETE",
    `${ACCOUNT_ROLES}/{billingRoleAssignmentName}`,
    "BillingRoleAssignments_DeleteByBillingAccountName"
  ),
  endpoint(
    "GET",
    `${ACCOUNT_ROLES}/{billingRoleAssignmentName}`,
    "BillingRoleAssignments_GetByBillingAccount"
  ),
  endpoint(
    "GET",
    `${ACCOUNT}/providers/Microsoft.Billing/billingRoleDefinitions`,
    "BillingRoleDefinitions_ListByBillingAccountName"
  ),
  endpoint(
    "GET",
    `${ACCOUNT}/providers/Microsoft.Billing/billingRoleDefinitions/{billingRoleDefinitionName}`,
    "BillingRoleDefinitions_GetByBillingAccountName"
  ),
  endpoint(
    "POST",
    `${ACCOUNT}/providers/Microsoft.Billing/createBillingRoleAssignment`,
    "BillingRoleAssignments_AddByBillingAccountName"
  ),
  endpoint("GET", `${ACCOUNT}/transactions`, "Transactions_ListByBillingAccountName"),
  endpoint("GET", "/providers/Microsoft.Billing/operations", "Operations_List"),
  endpoint("GET", RECIPIENT, "RecipientTransfers_List"),
  endpoint("GET", `${RECIPIENT}/{transferName}/`, "RecipientTransfers_Get"),
  endpoint("POST", `${RECIPIENT}/{transferName}/acceptTransfer`, "RecipientTransfers_Accept"),
  endpoint("POST", `${RECIPIENT}/{transferName}/declineTransfer`, "RecipientTransfers_Decline"),
  endpoint("POST", "/providers/Microsoft.Billing/validateAddress", "Addresses_Validate"),
  endpoint(
    "GET",
    `${SUBSCRIPTIONS_ROOT}/billingAccounts/default/lineOfCredit/default`,
    "LineOfCredits_Get"
  ),
  endpoint(
    "PUT",
    `${SUBSCRIPTIONS_ROOT}/billingAccounts/default/lineOfCredit/default`,
    "LineOfCredits_Update"
  ),
  endpoint("GET", `${SUBSCRIPTIONS_ROOT}/billingProperty`, "BillingProperty_Get"),
];

const PATH_PARAMETER = /\{([^}]+)\}/g;

/** Path-parameter names of a templated path such as `/a/{name}/b`, in order. */
export function pathParamsOf(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(PATH_PARAMETER)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Optional/required query-string parameters per operation (api-version excluded). */
export const ENDPOINT_QUERY: Readonly<Record<string, readonly string[]>> = {
  BillingAccounts_List: ["$expand"],
  BillingAccounts_Get: ["$expand"],
  Agreements_ListByBillingAccountName: ["$expand"],
  Agreements_Get: ["$expand"],
  BillingProfiles_ListByBillingAccountName: ["$expand"],
  BillingProfiles_Get: ["$expand"],
  Invoices_ListByBillingProfile: ["periodStartDate", "periodEndDate"],
  Transactions_ListByBillingProfileName: ["startDate", "endDate", "$filter"],
  Customers_ListByBillingAccountName: ["$filter", "$skiptoken"],
  Customers_Get: ["$expand"],
  Transactions_ListByCustomerName: ["startDate", "endDate", "$filter"],
  Departments_ListByBillingAccountName: ["$expand", "$filter"],
  Departments_Get: ["$expand", "$filter"],
  EnrollmentAccounts_ListByBillingAccountName: ["$expand", "$filter"],
  EnrollmentAccounts_GetByEnrollmentAccountId: ["$expand", "$filter"],
  InvoiceSections_ListByBillingAccountName: ["$expand"],
  InvoiceSections_Get: ["$expand"],
  Products_ListByInvoiceSectionName: ["$filter"],
  Transactions_ListByInvoiceSectionName: ["startDate", "endDate", "$filter"],
  Invoices_ListByBillingAccountName: ["periodStartDate", "periodEndDate"],
  InvoiceSections_ListByCreateSubscriptionPermission: ["$expand"],
  Products_ListByBillingAccountName: ["$filter"],
  Transactions_ListByBillingAccountName: ["startDate", "endDate", "$filter"],
};

/** Query-string parameters marked `required: true` in the OpenAPI document. */
export const ENDPOINT_REQUIRED_QUERY: Readonly<Record<string, readonly string[]>> = {
  Invoices_ListByBillingProfile: ["periodStartDate", "periodEndDate"],
  Transactions_ListByBillingProfileName: ["startDate", "endDate"],
  Transactions_ListByCustomerName: ["startDate", "endDate"],
  Transactions_ListByInvoiceSectionName: ["startDate", "endDate"],
  Invoices_ListByBillingAccountName: ["periodStartDate", "periodEndDate"],
  Transactions_ListByBillingAccountName: ["startDate", "endDate"],
};

/** Operations accepting a JSON request body. */
export const ENDPOINT_HAS_BODY: ReadonlySet<string> = new Set([
  "BillingAccounts_Update",
  "BillingProfiles_Create",
  "BillingProfiles_Update",
  "Policies_Update",
  "BillingRoleAssignments_AddByBillingProfileName",
  "InvoiceSections_Create",
  "InvoiceSections_Update",
  "BillingSubscriptions_Transfer",
  "BillingSubscriptions_ValidateTransfer",
  "Transfers_Initiate",
  "Products_Transfer",
  "Products_UpdateAutoRenewByInvoiceSectionName",
  "Products_ValidateTransfer",
  "BillingRoleAssignments_AddByInvoiceSectionName",
  "Products_UpdateAutoRenewByBillingAccountName",
  "BillingRoleAssignments_AddByBillingAccountName",
  "RecipientTransfers_Accept",
  "Addresses_Validate",
  "LineOfCredits_Update",
]);

/** Look up an endpoint by its OpenAPI `operationId`. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
}
