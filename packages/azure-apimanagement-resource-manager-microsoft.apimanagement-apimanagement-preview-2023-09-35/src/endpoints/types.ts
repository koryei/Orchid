/** One OpenAPI operation as a compact `[method, pathSuffix, operationId]` row. */
export type EndpointRow = readonly [method: string, pathSuffix: string, operationId: string];

/**
 * Resource path shared by every operation of the API Management document.
 * Rows store only the suffix after this prefix.
 */
export const API_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** Matches one `{name}` path template placeholder. */
export const PATH_PARAM = /\{([^{}]+)\}/g;
