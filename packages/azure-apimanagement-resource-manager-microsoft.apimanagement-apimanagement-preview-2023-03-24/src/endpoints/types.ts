/**
 * Shared types and helpers for the table-driven endpoint manifest.
 *
 * Every OpenAPI operation is one short row `[method, tail, operationId]`, where
 * `tail` is appended to {@link API_PREFIX}. Keep this module dependency free so
 * it never grows the SDK bundle.
 */

/** Path prefix shared by every operation of the workspace API. */
export const API_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/workspaces";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Compact table row: HTTP method, path tail (after the prefix), operation id. */
export type EndpointRow = readonly [method: string, tail: string, operationId: string];

/** Expands a compact row into the full endpoint descriptor. */
export function toEndpointSpec(row: EndpointRow): EndpointSpec {
  return { method: row[0].toUpperCase(), path: `${API_PREFIX}${row[1]}`, operationId: row[2] };
}

/** Unique `{placeholder}` names of a path template, in declaration order. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** `WorkspaceApi_Get` becomes `workspace_api_get`, the MCP tool naming convention. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}
