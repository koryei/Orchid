import type { EndpointRow } from "./types";

/** Account access consents and account level operations. */
export const ENDPOINTS_PART_1: readonly EndpointRow[] = [
  {
    method: "POST",
    path: "/account-access-consents",
    operationId: "CreateAccountAccessConsents",
    summary: "Create Account Access Consents",
    body: true,
  },
  {
    method: "DELETE",
    path: "/account-access-consents/{ConsentId}",
    operationId: "DeleteAccountAccessConsentsConsentId",
    summary: "Delete Account Access Consents",
  },
  {
    method: "GET",
    path: "/account-access-consents/{ConsentId}",
    operationId: "GetAccountAccessConsentsConsentId",
    summary: "Get Account Access Consents",
  },
  {
    method: "GET",
    path: "/accounts",
    operationId: "GetAccounts",
    summary: "Get Accounts",
  },
  {
    method: "GET",
    path: "/accounts/{AccountId}",
    operationId: "GetAccountsAccountId",
    summary: "Get Accounts",
  },
  {
    method: "GET",
    path: "/accounts/{AccountId}/balances",
    operationId: "GetAccountsAccountIdBalances",
    summary: "Get Balances",
  },
  {
    method: "GET",
    path: "/accounts/{AccountId}/beneficiaries",
    operationId: "GetAccountsAccountIdBeneficiaries",
    summary: "Get Beneficiaries",
  },
  {
    method: "GET",
    path: "/accounts/{AccountId}/direct-debits",
    operationId: "GetAccountsAccountIdDirectDebits",
    summary: "Get Direct Debits",
  },
  {
    method: "GET",
    path: "/accounts/{AccountId}/offers",
    operationId: "GetAccountsAccountIdOffers",
    summary: "Get Offers",
  },
  {
    method: "GET",
    path: "/accounts/{AccountId}/parties",
    operationId: "GetAccountsAccountIdParties",
    summary: "Get Parties",
  },
  {
    method: "GET",
    path: "/accounts/{AccountId}/party",
    operationId: "GetAccountsAccountIdParty",
    summary: "Get Parties",
  },
  {
    method: "GET",
    path: "/accounts/{AccountId}/product",
    operationId: "GetAccountsAccountIdProduct",
    summary: "Get Products",
  },
  {
    method: "GET",
    path: "/accounts/{AccountId}/scheduled-payments",
    operationId: "GetAccountsAccountIdScheduledPayments",
    summary: "Get Scheduled Payments",
  },
  {
    method: "GET",
    path: "/accounts/{AccountId}/standing-orders",
    operationId: "GetAccountsAccountIdStandingOrders",
    summary: "Get Standing Orders",
  },
  {
    method: "GET",
    path: "/accounts/{AccountId}/statements",
    operationId: "GetAccountsAccountIdStatements",
    summary: "Get Statements",
    query: ["fromStatementDateTime", "toStatementDateTime"],
  },
];
