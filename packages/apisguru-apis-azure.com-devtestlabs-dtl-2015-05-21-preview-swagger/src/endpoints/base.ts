/** One OpenAPI operation, encoded as a compact `[method, path, operationId]` row. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** Lab collection scoped to a subscription. */
export const LABS_SUBSCRIPTION = "/subscriptions/{subscriptionId}/providers/Microsoft.DevTestLab/labs";

/** Lab collection scoped to a resource group. */
export const LABS_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DevTestLab/labs";

/** Extract `{param}` names from an OpenAPI path template, in order of appearance. */
export function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^{}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

/** `Operation_Foo` → `operation_foo`. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}
