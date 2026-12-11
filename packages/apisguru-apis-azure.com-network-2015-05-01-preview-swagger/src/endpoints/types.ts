/**
 * Shared shapes for the table-driven endpoint catalogue.
 *
 * Every operation of the OpenAPI document is described by one short tuple
 * `[method, path, operationId]`. The SDK manifest and the MCP tool catalogue
 * are both derived from that table with a loop, which keeps the gzipped
 * bundle small and guarantees 100% endpoint parity by construction.
 */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Compact table row: `[METHOD, path template, operationId]`. */
export type EndpointTuple = readonly [method: string, path: string, operationId: string];

/** Root of every path in the Azure Network resource provider API. */
export const SUBSCRIPTION_ROOT = "/subscriptions/{subscriptionId}";

/** Subscription-scoped resource group root. */
export const RESOURCE_GROUP_ROOT = `${SUBSCRIPTION_ROOT}/resourceGroups/{resourceGroupName}`;

/** Resource-group scoped Microsoft.Network provider root. */
export const NETWORK_ROOT = `${RESOURCE_GROUP_ROOT}/providers/Microsoft.Network`;

/** Extract the ordered `{name}` placeholders of a path template. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  const pattern = /\{([^{}]+)\}/g;
  let match = pattern.exec(template);
  while (match !== null) {
    const name = match[1];
    if (name !== undefined) {
      const trimmed = name.trim();
      if (!names.includes(trimmed)) {
        names.push(trimmed);
      }
    }
    match = pattern.exec(template);
  }
  return names;
}

/** Expand a compact tuple table into {@link EndpointRow} objects. */
export function toRows(tuples: readonly EndpointTuple[]): EndpointRow[] {
  return tuples.map(([method, path, operationId]) => ({ method, path, operationId }));
}
