/** Endpoint table: one short row per OpenAPI operation. */
import type { EndpointSpec, HttpMethod, OperationDescriptor } from "./models";

/**
 * Shape of one endpoint row: method, OpenAPI path template, SDK method name,
 * and `q` when the operation takes a query string.
 */
export type Route = readonly [HttpMethod, string, string, string?];

/** Every operation of the Balance Platform Service v2 document. */
export const ROUTES = [
  ["POST", "/accountHolders", "createAccountHolder"],
  ["GET", "/accountHolders/{id}", "getAccountHolder"],
  ["PATCH", "/accountHolders/{id}", "updateAccountHolder"],
  ["GET", "/accountHolders/{id}/balanceAccounts", "getAllBalanceAccountsOfAccountHolder", "q"],
  ["GET", "/accountHolders/{id}/taxForms", "getTaxForm", "q"],
  ["POST", "/balanceAccounts", "createBalanceAccount"],
  ["GET", "/balanceAccounts/{balanceAccountId}/sweeps", "getAllSweepsForBalanceAccount", "q"],
  ["POST", "/balanceAccounts/{balanceAccountId}/sweeps", "createSweep"],
  ["DELETE", "/balanceAccounts/{balanceAccountId}/sweeps/{sweepId}", "deleteSweep"],
  ["GET", "/balanceAccounts/{balanceAccountId}/sweeps/{sweepId}", "getSweep"],
  ["PATCH", "/balanceAccounts/{balanceAccountId}/sweeps/{sweepId}", "updateSweep"],
  ["GET", "/balanceAccounts/{id}", "getBalanceAccount"],
  ["PATCH", "/balanceAccounts/{id}", "updateBalanceAccount"],
  [
    "GET",
    "/balanceAccounts/{id}/paymentInstruments",
    "getPaymentInstrumentsLinkedToBalanceAccount",
    "q",
  ],
  ["GET", "/balancePlatforms/{id}", "getBalancePlatform"],
  ["GET", "/balancePlatforms/{id}/accountHolders", "getAllAccountHoldersUnderBalancePlatform", "q"],
  ["GET", "/cardorders", "listCardOrders", "q"],
  ["GET", "/cardorders/{id}/items", "getCardOrderItems", "q"],
  ["GET", "/grantAccounts/{id}", "getGrantAccount"],
  ["GET", "/grantOffers", "getAllAvailableGrantOffers", "q"],
  ["GET", "/grantOffers/{grantOfferId}", "getGrantOffer"],
  ["GET", "/networkTokens/{networkTokenId}", "getNetworkToken"],
  ["PATCH", "/networkTokens/{networkTokenId}", "updateNetworkToken"],
  ["POST", "/paymentInstrumentGroups", "createPaymentInstrumentGroup"],
  ["GET", "/paymentInstrumentGroups/{id}", "getPaymentInstrumentGroup"],
  [
    "GET",
    "/paymentInstrumentGroups/{id}/transactionRules",
    "getAllTransactionRulesForPaymentInstrumentGroup",
  ],
  ["POST", "/paymentInstruments", "createPaymentInstrument"],
  ["POST", "/paymentInstruments/reveal", "revealDataOfPaymentInstrument"],
  ["GET", "/paymentInstruments/{id}", "getPaymentInstrument"],
  ["PATCH", "/paymentInstruments/{id}", "updatePaymentInstrument"],
  ["GET", "/paymentInstruments/{id}/networkTokens", "listNetworkTokens"],
  ["GET", "/paymentInstruments/{id}/reveal", "getPanOfPaymentInstrument"],
  ["GET", "/paymentInstruments/{id}/transactionRules", "getAllTransactionRulesForPaymentInstrument"],
  ["POST", "/pins/change", "changeCardPin"],
  ["POST", "/pins/reveal", "revealCardPin"],
  ["GET", "/publicKey", "getPublicKey", "q"],
  ["POST", "/transactionRules", "createTransactionRule"],
  ["DELETE", "/transactionRules/{transactionRuleId}", "deleteTransactionRule"],
  ["GET", "/transactionRules/{transactionRuleId}", "getTransactionRule"],
  ["PATCH", "/transactionRules/{transactionRuleId}", "updateTransactionRule"],
  ["POST", "/transferRoutes/calculate", "calculateTransferRoutes"],
  ["POST", "/validateBankAccountIdentification", "validateBankAccountIdentification"],
] as const satisfies readonly Route[];

/** Names of the SDK methods generated from {@link ROUTES}. */
export type SdkMethodName = (typeof ROUTES)[number][2];

/** Every (method, path) pair exposed by this SDK, in OpenAPI declaration order. */
export const SDK_OPERATIONS: readonly OperationDescriptor[] = ROUTES.map(
  ([method, path, sdkMethod]) => ({
    method,
    path,
    sdkMethod,
    operationId: `${method.toLowerCase()}${path.replace(/[{}]/g, "").replace(/\//g, "-")}`,
  })
);

/** Minimal `{ method, path, operationId }` manifest required by every Orchid SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = SDK_OPERATIONS.map(
  ({ method, path, operationId }) => ({ method, path, operationId })
);

/** Path parameter names of one path template, in declaration order. */
export function pathParamNames(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => String(match[1]));
}

/** Finds the route row that implements `sdkMethod`. */
export function routeFor(sdkMethod: string): Route | undefined {
  return ROUTES.find((row) => row[2] === sdkMethod);
}
