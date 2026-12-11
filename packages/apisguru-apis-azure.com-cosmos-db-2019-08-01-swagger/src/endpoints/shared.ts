/**
 * Shared table primitives for the Cosmos DB resource-provider endpoint catalogue.
 */

/** One OpenAPI operation: HTTP method, templated path and operation id. */
export interface EndpointRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Common prefix of every per-account resource path in the Cosmos DB ARM API. */
export const ACCOUNT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}";
