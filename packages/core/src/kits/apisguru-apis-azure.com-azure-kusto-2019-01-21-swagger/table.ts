/**
 * The OpenAPI operation table shared by the SDK client and the MCP server.
 *
 * Every row is `<METHOD> <path> <operationId>`, so one operation costs one
 * short entry and everything else - the endpoint manifest and the MCP tool
 * catalogue - is derived from the rows.
 */

/** One OpenAPI operation exposed by this package. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Compact row: `[method, path template, operationId]`. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const KUSTO = "/providers/Microsoft.Kusto";
const CLUSTER = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}${KUSTO}/clusters/{clusterName}`;
const DATABASE = `${CLUSTER}/databases/{databaseName}`;

/** 100% of the operations defined in the Kusto OpenAPI document. */
const OPERATIONS: readonly EndpointRow[] = [
  ["GET", `${KUSTO}/operations`, "Operations_List"],
  ["GET", `${SUBSCRIPTION}${KUSTO}/clusters`, "Clusters_List"],
  ["POST", `${SUBSCRIPTION}${KUSTO}/locations/{location}/checkNameAvailability`, "Clusters_CheckNameAvailability"],
  ["GET", `${SUBSCRIPTION}${KUSTO}/skus`, "Clusters_ListSkus"],
  ["GET", `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}${KUSTO}/clusters`, "Clusters_ListByResourceGroup"],
  ["DELETE", CLUSTER, "Clusters_Delete"],
  ["GET", CLUSTER, "Clusters_Get"],
  ["PATCH", CLUSTER, "Clusters_Update"],
  ["PUT", CLUSTER, "Clusters_CreateOrUpdate"],
  ["POST", `${CLUSTER}/checkNameAvailability`, "Databases_CheckNameAvailability"],
  ["GET", `${CLUSTER}/databases`, "Databases_ListByCluster"],
  ["DELETE", DATABASE, "Databases_Delete"],
  ["GET", DATABASE, "Databases_Get"],
  ["PATCH", DATABASE, "Databases_Update"],
  ["PUT", DATABASE, "Databases_CreateOrUpdate"],
  ["POST", `${DATABASE}/addPrincipals`, "Databases_AddPrincipals"],
  ["POST", `${DATABASE}/checkNameAvailability`, "DataConnections_CheckNameAvailability"],
  ["POST", `${DATABASE}/dataConnectionValidation`, "DataConnections_dataConnectionValidation"],
  ["GET", `${DATABASE}/dataConnections`, "DataConnections_ListByDatabase"],
  ["DELETE", `${DATABASE}/dataConnections/{dataConnectionName}`, "DataConnections_Delete"],
  ["GET", `${DATABASE}/dataConnections/{dataConnectionName}`, "DataConnections_Get"],
  ["PATCH", `${DATABASE}/dataConnections/{dataConnectionName}`, "DataConnections_Update"],
  ["PUT", `${DATABASE}/dataConnections/{dataConnectionName}`, "DataConnections_CreateOrUpdate"],
  ["POST", `${DATABASE}/listPrincipals`, "Databases_ListPrincipals"],
  ["POST", `${DATABASE}/removePrincipals`, "Databases_RemovePrincipals"],
  ["GET", `${CLUSTER}/skus`, "Clusters_ListSkusByResource"],
  ["POST", `${CLUSTER}/start`, "Clusters_Start"],
  ["POST", `${CLUSTER}/stop`, "Clusters_Stop"],
];

/** Every operation, expanded into method, path and operationId. */
export const ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** The `{name}` path parameters of a template, in order of appearance. */
export function pathParams(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** A snake_case MCP tool name derived from an operationId. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}
