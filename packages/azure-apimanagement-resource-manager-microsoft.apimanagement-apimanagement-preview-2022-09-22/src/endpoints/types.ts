/**
 * Shared shape of the endpoint table that drives both the SDK and the MCP server.
 *
 * Every OpenAPI operation is one short row: `[METHOD, pathSuffix, operationId]`.
 * The full path is {@link API_BASE_PATH} + suffix, which keeps the table small
 * and the bundle tiny while preserving exact OpenAPI parity.
 */

/** One OpenAPI operation: HTTP method, path suffix and operation id. */
export type EndpointRow = readonly [method: string, pathSuffix: string, operationId: string];

/**
 * ARM resource path shared by every operation of this API Management spec.
 * Individual rows append `/workspaces/...` suffixes to it.
 */
export const API_BASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** Extracts the names of the templated path parameters of a path template. */
export function pathParameterNames(pathTemplate: string): string[] {
  const names: string[] = [];
  for (const match of pathTemplate.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}
