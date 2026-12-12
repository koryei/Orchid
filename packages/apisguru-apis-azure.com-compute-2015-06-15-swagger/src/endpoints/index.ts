import { PART_1, type EndpointRow } from "./part-1";

export type { EndpointRow };

const ARM = "/subscriptions/{subscriptionId}";
const COMPUTE = `${ARM}/providers/Microsoft.Compute`;
const RESOURCE_GROUP = `${ARM}/resourceGroups/{resourceGroupName}`;

/** Shared path prefixes addressed by the first character of a row path. */
export const BASES: Record<string, string> = {
  A: COMPUTE,
  L: `${COMPUTE}/locations/{location}`,
  I: `${COMPUTE}/locations/{location}/publishers/{publisherName}/artifacttypes`,
  R: `${RESOURCE_GROUP}/providers/Microsoft.Compute`,
  S: `${RESOURCE_GROUP}/providers/Microsoft.Compute/virtualMachineScaleSets/{vmScaleSetName}`,
  V: `${RESOURCE_GROUP}/providers/Microsoft.Compute/virtualMachines/{vmName}`,
};

/** Every operation of the Compute API, in OpenAPI document order. */
export const ROWS: readonly EndpointRow[] = PART_1.map(
  ([method, path, operationId, name]) => [method, BASES[path[0] ?? ""] + path.slice(1), operationId, name] as const
);
