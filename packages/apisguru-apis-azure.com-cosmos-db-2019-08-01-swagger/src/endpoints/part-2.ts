import { ACCOUNT_PATH, type EndpointRow } from "./shared";

/** Operations for collection/database metrics, account actions and Gremlin resources. */
export const PART_2: readonly EndpointRow[] = [
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/databases/{databaseRid}/collections/{collectionRid}/metricDefinitions`,
    operationId: "Collection_ListMetricDefinitions",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/databases/{databaseRid}/collections/{collectionRid}/metrics`,
    operationId: "Collection_ListMetrics",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/databases/{databaseRid}/collections/{collectionRid}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`,
    operationId: "PartitionKeyRangeId_ListMetrics",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/databases/{databaseRid}/collections/{collectionRid}/partitions/metrics`,
    operationId: "CollectionPartition_ListMetrics",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/databases/{databaseRid}/collections/{collectionRid}/partitions/usages`,
    operationId: "CollectionPartition_ListUsages",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/databases/{databaseRid}/collections/{collectionRid}/usages`,
    operationId: "Collection_ListUsages",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/databases/{databaseRid}/metricDefinitions`,
    operationId: "Database_ListMetricDefinitions",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/databases/{databaseRid}/metrics`,
    operationId: "Database_ListMetrics",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/databases/{databaseRid}/usages`,
    operationId: "Database_ListUsages",
  },
  {
    method: "POST",
    path: `${ACCOUNT_PATH}/failoverPriorityChange`,
    operationId: "DatabaseAccounts_FailoverPriorityChange",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/gremlinDatabases`,
    operationId: "GremlinResources_ListGremlinDatabases",
  },
  {
    method: "DELETE",
    path: `${ACCOUNT_PATH}/gremlinDatabases/{databaseName}`,
    operationId: "GremlinResources_DeleteGremlinDatabase",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/gremlinDatabases/{databaseName}`,
    operationId: "GremlinResources_GetGremlinDatabase",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/gremlinDatabases/{databaseName}`,
    operationId: "GremlinResources_CreateUpdateGremlinDatabase",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/gremlinDatabases/{databaseName}/graphs`,
    operationId: "GremlinResources_ListGremlinGraphs",
  },
  {
    method: "DELETE",
    path: `${ACCOUNT_PATH}/gremlinDatabases/{databaseName}/graphs/{graphName}`,
    operationId: "GremlinResources_DeleteGremlinGraph",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/gremlinDatabases/{databaseName}/graphs/{graphName}`,
    operationId: "GremlinResources_GetGremlinGraph",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/gremlinDatabases/{databaseName}/graphs/{graphName}`,
    operationId: "GremlinResources_CreateUpdateGremlinGraph",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/gremlinDatabases/{databaseName}/graphs/{graphName}/throughputSettings/default`,
    operationId: "GremlinResources_GetGremlinGraphThroughput",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/gremlinDatabases/{databaseName}/graphs/{graphName}/throughputSettings/default`,
    operationId: "GremlinResources_UpdateGremlinGraphThroughput",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/gremlinDatabases/{databaseName}/throughputSettings/default`,
    operationId: "GremlinResources_GetGremlinDatabaseThroughput",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/gremlinDatabases/{databaseName}/throughputSettings/default`,
    operationId: "GremlinResources_UpdateGremlinDatabaseThroughput",
  },
];
