/**
 * Endpoint table part 2 of 2.
 */
import type { EndpointRow } from "./types.js";

export const ENDPOINTS_PART_2 = [
  ["POST", "/users/{id}/institutions", "createUserInstitution"],
  ["GET", "/users/{id}/labels", "listUserLabels"],
  ["GET", "/users/{id}/saved_searches", "listUserSavedSearches"],
  ["GET", "/users/{id}/transaction_accounts", "listUserTransactionAccounts"],
  ["GET", "/users/{id}/transactions", "listUserTransactions"],
  ["GET", "/users/{id}/trend_analysis", "getUserTrendAnalysis"],
] as const satisfies readonly EndpointRow[];
