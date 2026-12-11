/** One OpenAPI operation as a compact table row: `[method, path, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/**
 * Common prefix of every vault-scoped path in the Recovery Services
 * Site Recovery specification (2016-08-10).
 */
export const VAULT =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{resourceName}";
