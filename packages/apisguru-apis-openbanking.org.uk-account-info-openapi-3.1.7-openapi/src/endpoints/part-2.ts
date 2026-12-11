import type { EndpointRow } from "./types";

/** Statement, transaction and resource collection operations. */
export const ENDPOINTS_PART_2: readonly EndpointRow[] = [
  {
    method: "GET",
    path: "/accounts/{AccountId}/statements/{StatementId}",
    operationId: "GetAccountsAccountIdStatementsStatementId",
    summary: "Get Statements",
  },
  {
    method: "GET",
    path: "/accounts/{AccountId}/statements/{StatementId}/file",
    operationId: "GetAccountsAccountIdStatementsStatementIdFile",
    summary: "Get Statements",
  },
  {
    method: "GET",
    path: "/accounts/{AccountId}/statements/{StatementId}/transactions",
    operationId: "GetAccountsAccountIdStatementsStatementIdTransactions",
    summary: "Get Transactions",
  },
  {
    method: "GET",
    path: "/accounts/{AccountId}/transactions",
    operationId: "GetAccountsAccountIdTransactions",
    summary: "Get Transactions",
    query: ["fromBookingDateTime", "toBookingDateTime"],
  },
  {
    method: "GET",
    path: "/balances",
    operationId: "GetBalances",
    summary: "Get Balances",
  },
  {
    method: "GET",
    path: "/beneficiaries",
    operationId: "GetBeneficiaries",
    summary: "Get Beneficiaries",
  },
  {
    method: "GET",
    path: "/direct-debits",
    operationId: "GetDirectDebits",
    summary: "Get Direct Debits",
  },
  {
    method: "GET",
    path: "/offers",
    operationId: "GetOffers",
    summary: "Get Offers",
  },
  {
    method: "GET",
    path: "/party",
    operationId: "GetParty",
    summary: "Get Parties",
  },
  {
    method: "GET",
    path: "/products",
    operationId: "GetProducts",
    summary: "Get Products",
  },
  {
    method: "GET",
    path: "/scheduled-payments",
    operationId: "GetScheduledPayments",
    summary: "Get Scheduled Payments",
  },
  {
    method: "GET",
    path: "/standing-orders",
    operationId: "GetStandingOrders",
    summary: "Get Standing Orders",
  },
  {
    method: "GET",
    path: "/statements",
    operationId: "GetStatements",
    summary: "Get Statements",
    query: ["fromStatementDateTime", "toStatementDateTime"],
  },
  {
    method: "GET",
    path: "/transactions",
    operationId: "GetTransactions",
    summary: "Get Transactions",
    query: ["fromBookingDateTime", "toBookingDateTime"],
  },
];
