import { SDK_ENDPOINTS, type EndpointSpec } from "./client";

/** Endpoint manifest indexed by OpenAPI `operationId`. */
export const ENDPOINTS_BY_OPERATION_ID: Readonly<Record<string, EndpointSpec>> = Object.fromEntries(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Look up the endpoint descriptor for an OpenAPI operation id. */
export function endpointFor(operationId: string): EndpointSpec | undefined {
  return ENDPOINTS_BY_OPERATION_ID[operationId];
}
