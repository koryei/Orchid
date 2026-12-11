/**
 * Compact route table for the Service Fabric resource provider.
 *
 * Every row is `[method, path template, operationId]` and covers exactly one
 * `(METHOD, path)` pair of the OpenAPI document. `SDK_ENDPOINTS` and the
 * generated client methods are derived from these rows, so the long path
 * templates exist only once in the source.
 */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** 100% of the operations defined in the OpenAPI document. */
export const ROWS: readonly EndpointRow[] = [
  ["GET", "/providers/Microsoft.ServiceFabric/operations", "Operations_List"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters", "Clusters_List"],
  [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions",
    "ClusterVersions_List",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}",
    "ClusterVersions_Get",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions",
    "ClusterVersions_ListByEnvironment",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}",
    "ClusterVersions_GetByEnvironment",
  ],
  [
    "DELETE",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
    "Clusters_Delete",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
    "Clusters_Get",
  ],
  [
    "PATCH",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
    "Clusters_Update",
  ],
  [
    "PUT",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
    "Clusters_Create",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters",
    "Clusters_ListByResourceGroup",
  ],
];

/** Lowercase the first character of a word. */
function lower(word: string): string {
  return word.charAt(0).toLowerCase() + word.slice(1);
}

/** Camel-case method name of an operation id (`Clusters_Get` -> `clustersGet`). */
export function methodName(operationId: string): string {
  const [head = "", ...rest] = operationId.split("_");
  return lower(head) + rest.map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("");
}
