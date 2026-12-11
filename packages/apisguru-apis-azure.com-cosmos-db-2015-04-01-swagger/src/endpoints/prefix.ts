/** One row of the OpenAPI operation table: `[METHOD, path template, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** `/subscriptions/{subscriptionId}` */
export const SUB = "/subscriptions/{subscriptionId}";

/** Resource-group scoped Cosmos DB account collection. */
export const RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts";

/** A single Cosmos DB account. */
export const ACCOUNT = `${RG}/{accountName}`;
