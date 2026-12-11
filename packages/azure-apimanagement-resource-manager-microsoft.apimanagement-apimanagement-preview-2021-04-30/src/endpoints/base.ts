/** Shared path prefix of every Azure API Management operation. */
export const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** One OpenAPI operation: HTTP method, path template and operationId. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];
