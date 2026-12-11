/**
 * Operation manifest of the Azure Cosmos DB Resource Provider API.
 *
 * Every OpenAPI `(METHOD, path)` pair is one short row; the SDK client and the
 * MCP server both build their surfaces from this single table, so 100% parity
 * is structural rather than hand-maintained.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const DOCDB = "/providers/Microsoft.DocumentDB";
const SUB = "/subscriptions/{subscriptionId}";
const RG = "/resourceGroups/{resourceGroupName}";
const ACCOUNT = `${SUB}${RG}${DOCDB}/databaseAccounts/{accountName}`;
const CASS_KSP = `${ACCOUNT}/apis/cassandra/keyspaces`;
const CASS_KSP_ONE = `${CASS_KSP}/{keyspaceName}`;
const CASS_TBL = `${CASS_KSP_ONE}/tables`;
const CASS_TBL_ONE = `${CASS_TBL}/{tableName}`;
const GREMLIN_DB = `${ACCOUNT}/apis/gremlin/databases`;
const GREMLIN_DB_ONE = `${GREMLIN_DB}/{databaseName}`;
const GREMLIN_GRAPH = `${GREMLIN_DB_ONE}/graphs`;
const GREMLIN_GRAPH_ONE = `${GREMLIN_GRAPH}/{graphName}`;
const MONGO_DB = `${ACCOUNT}/apis/mongodb/databases`;
const MONGO_DB_ONE = `${MONGO_DB}/{databaseName}`;
const MONGO_COLL = `${MONGO_DB_ONE}/collections`;
const MONGO_COLL_ONE = `${MONGO_COLL}/{collectionName}`;
const SQL_DB = `${ACCOUNT}/apis/sql/databases`;
const SQL_DB_ONE = `${SQL_DB}/{databaseName}`;
const SQL_CONT = `${SQL_DB_ONE}/containers`;
const SQL_CONT_ONE = `${SQL_CONT}/{containerName}`;
const TABLE = `${ACCOUNT}/apis/table/tables`;
const TABLE_ONE = `${TABLE}/{tableName}`;
const DB_RID = `${ACCOUNT}/databases/{databaseRid}`;
const COLL_RID = `${DB_RID}/collections/{collectionRid}`;
const REGION = `${ACCOUNT}/region/{region}`;
const THROUGHPUT = "/settings/throughput";

/** 100% of the operations defined in the Cosmos DB OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "HEAD", path: `${DOCDB}/databaseAccountNames/{accountName}`, operationId: "DatabaseAccounts_CheckNameExists" },
  { method: "GET", path: `${DOCDB}/operations`, operationId: "Operations_List" },
  { method: "GET", path: `${SUB}${DOCDB}/databaseAccounts`, operationId: "DatabaseAccounts_List" },
  { method: "GET", path: `${SUB}${RG}${DOCDB}/databaseAccounts`, operationId: "DatabaseAccounts_ListByResourceGroup" },
  { method: "DELETE", path: ACCOUNT, operationId: "DatabaseAccounts_Delete" },
  { method: "GET", path: ACCOUNT, operationId: "DatabaseAccounts_Get" },
  { method: "PATCH", path: ACCOUNT, operationId: "DatabaseAccounts_Patch" },
  { method: "PUT", path: ACCOUNT, operationId: "DatabaseAccounts_CreateOrUpdate" },
  { method: "GET", path: CASS_KSP, operationId: "DatabaseAccounts_ListCassandraKeyspaces" },
  { method: "DELETE", path: CASS_KSP_ONE, operationId: "DatabaseAccounts_DeleteCassandraKeyspace" },
  { method: "GET", path: CASS_KSP_ONE, operationId: "DatabaseAccounts_GetCassandraKeyspace" },
  { method: "PUT", path: CASS_KSP_ONE, operationId: "DatabaseAccounts_CreateUpdateCassandraKeyspace" },
  { method: "GET", path: `${CASS_KSP_ONE}${THROUGHPUT}`, operationId: "DatabaseAccounts_GetCassandraKeyspaceThroughput" },
  { method: "PUT", path: `${CASS_KSP_ONE}${THROUGHPUT}`, operationId: "DatabaseAccounts_UpdateCassandraKeyspaceThroughput" },
  { method: "GET", path: CASS_TBL, operationId: "DatabaseAccounts_ListCassandraTables" },
  { method: "DELETE", path: CASS_TBL_ONE, operationId: "DatabaseAccounts_DeleteCassandraTable" },
  { method: "GET", path: CASS_TBL_ONE, operationId: "DatabaseAccounts_GetCassandraTable" },
  { method: "PUT", path: CASS_TBL_ONE, operationId: "DatabaseAccounts_CreateUpdateCassandraTable" },
  { method: "GET", path: `${CASS_TBL_ONE}${THROUGHPUT}`, operationId: "DatabaseAccounts_GetCassandraTableThroughput" },
  { method: "PUT", path: `${CASS_TBL_ONE}${THROUGHPUT}`, operationId: "DatabaseAccounts_UpdateCassandraTableThroughput" },
  { method: "GET", path: GREMLIN_DB, operationId: "DatabaseAccounts_ListGremlinDatabases" },
  { method: "DELETE", path: GREMLIN_DB_ONE, operationId: "DatabaseAccounts_DeleteGremlinDatabase" },
  { method: "GET", path: GREMLIN_DB_ONE, operationId: "DatabaseAccounts_GetGremlinDatabase" },
  { method: "PUT", path: GREMLIN_DB_ONE, operationId: "DatabaseAccounts_CreateUpdateGremlinDatabase" },
  { method: "GET", path: GREMLIN_GRAPH, operationId: "DatabaseAccounts_ListGremlinGraphs" },
  { method: "DELETE", path: GREMLIN_GRAPH_ONE, operationId: "DatabaseAccounts_DeleteGremlinGraph" },
  { method: "GET", path: GREMLIN_GRAPH_ONE, operationId: "DatabaseAccounts_GetGremlinGraph" },
  { method: "PUT", path: GREMLIN_GRAPH_ONE, operationId: "DatabaseAccounts_CreateUpdateGremlinGraph" },
  { method: "GET", path: `${GREMLIN_GRAPH_ONE}${THROUGHPUT}`, operationId: "DatabaseAccounts_GetGremlinGraphThroughput" },
  { method: "PUT", path: `${GREMLIN_GRAPH_ONE}${THROUGHPUT}`, operationId: "DatabaseAccounts_UpdateGremlinGraphThroughput" },
  { method: "GET", path: `${GREMLIN_DB_ONE}${THROUGHPUT}`, operationId: "DatabaseAccounts_GetGremlinDatabaseThroughput" },
  { method: "PUT", path: `${GREMLIN_DB_ONE}${THROUGHPUT}`, operationId: "DatabaseAccounts_UpdateGremlinDatabaseThroughput" },
  { method: "GET", path: MONGO_DB, operationId: "DatabaseAccounts_ListMongoDBDatabases" },
  { method: "DELETE", path: MONGO_DB_ONE, operationId: "DatabaseAccounts_DeleteMongoDBDatabase" },
  { method: "GET", path: MONGO_DB_ONE, operationId: "DatabaseAccounts_GetMongoDBDatabase" },
  { method: "PUT", path: MONGO_DB_ONE, operationId: "DatabaseAccounts_CreateUpdateMongoDBDatabase" },
  { method: "GET", path: MONGO_COLL, operationId: "DatabaseAccounts_ListMongoDBCollections" },
  { method: "DELETE", path: MONGO_COLL_ONE, operationId: "DatabaseAccounts_DeleteMongoDBCollection" },
  { method: "GET", path: MONGO_COLL_ONE, operationId: "DatabaseAccounts_GetMongoDBCollection" },
  { method: "PUT", path: MONGO_COLL_ONE, operationId: "DatabaseAccounts_CreateUpdateMongoDBCollection" },
  { method: "GET", path: `${MONGO_COLL_ONE}${THROUGHPUT}`, operationId: "DatabaseAccounts_GetMongoDBCollectionThroughput" },
  { method: "PUT", path: `${MONGO_COLL_ONE}${THROUGHPUT}`, operationId: "DatabaseAccounts_UpdateMongoDBCollectionThroughput" },
  { method: "GET", path: `${MONGO_DB_ONE}${THROUGHPUT}`, operationId: "DatabaseAccounts_GetMongoDBDatabaseThroughput" },
  { method: "PUT", path: `${MONGO_DB_ONE}${THROUGHPUT}`, operationId: "DatabaseAccounts_UpdateMongoDBDatabaseThroughput" },
  { method: "GET", path: SQL_DB, operationId: "DatabaseAccounts_ListSqlDatabases" },
  { method: "DELETE", path: SQL_DB_ONE, operationId: "DatabaseAccounts_DeleteSqlDatabase" },
  { method: "GET", path: SQL_DB_ONE, operationId: "DatabaseAccounts_GetSqlDatabase" },
  { method: "PUT", path: SQL_DB_ONE, operationId: "DatabaseAccounts_CreateUpdateSqlDatabase" },
  { method: "GET", path: SQL_CONT, operationId: "DatabaseAccounts_ListSqlContainers" },
  { method: "DELETE", path: SQL_CONT_ONE, operationId: "DatabaseAccounts_DeleteSqlContainer" },
  { method: "GET", path: SQL_CONT_ONE, operationId: "DatabaseAccounts_GetSqlContainer" },
  { method: "PUT", path: SQL_CONT_ONE, operationId: "DatabaseAccounts_CreateUpdateSqlContainer" },
  { method: "GET", path: `${SQL_CONT_ONE}${THROUGHPUT}`, operationId: "DatabaseAccounts_GetSqlContainerThroughput" },
  { method: "PUT", path: `${SQL_CONT_ONE}${THROUGHPUT}`, operationId: "DatabaseAccounts_UpdateSqlContainerThroughput" },
  { method: "GET", path: `${SQL_DB_ONE}${THROUGHPUT}`, operationId: "DatabaseAccounts_GetSqlDatabaseThroughput" },
  { method: "PUT", path: `${SQL_DB_ONE}${THROUGHPUT}`, operationId: "DatabaseAccounts_UpdateSqlDatabaseThroughput" },
  { method: "GET", path: TABLE, operationId: "DatabaseAccounts_ListTables" },
  { method: "DELETE", path: TABLE_ONE, operationId: "DatabaseAccounts_DeleteTable" },
  { method: "GET", path: TABLE_ONE, operationId: "DatabaseAccounts_GetTable" },
  { method: "PUT", path: TABLE_ONE, operationId: "DatabaseAccounts_CreateUpdateTable" },
  { method: "GET", path: `${TABLE_ONE}${THROUGHPUT}`, operationId: "DatabaseAccounts_GetTableThroughput" },
  { method: "PUT", path: `${TABLE_ONE}${THROUGHPUT}`, operationId: "DatabaseAccounts_UpdateTableThroughput" },
  { method: "GET", path: `${COLL_RID}/metricDefinitions`, operationId: "Collection_ListMetricDefinitions" },
  { method: "GET", path: `${COLL_RID}/metrics`, operationId: "Collection_ListMetrics" },
  { method: "GET", path: `${COLL_RID}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`, operationId: "PartitionKeyRangeId_ListMetrics" },
  { method: "GET", path: `${COLL_RID}/partitions/metrics`, operationId: "CollectionPartition_ListMetrics" },
  { method: "GET", path: `${COLL_RID}/partitions/usages`, operationId: "CollectionPartition_ListUsages" },
  { method: "GET", path: `${COLL_RID}/usages`, operationId: "Collection_ListUsages" },
  { method: "GET", path: `${DB_RID}/metricDefinitions`, operationId: "Database_ListMetricDefinitions" },
  { method: "GET", path: `${DB_RID}/metrics`, operationId: "Database_ListMetrics" },
  { method: "GET", path: `${DB_RID}/usages`, operationId: "Database_ListUsages" },
  { method: "POST", path: `${ACCOUNT}/failoverPriorityChange`, operationId: "DatabaseAccounts_FailoverPriorityChange" },
  { method: "POST", path: `${ACCOUNT}/listConnectionStrings`, operationId: "DatabaseAccounts_ListConnectionStrings" },
  { method: "POST", path: `${ACCOUNT}/listKeys`, operationId: "DatabaseAccounts_ListKeys" },
  { method: "GET", path: `${ACCOUNT}/metricDefinitions`, operationId: "DatabaseAccounts_ListMetricDefinitions" },
  { method: "GET", path: `${ACCOUNT}/metrics`, operationId: "DatabaseAccounts_ListMetrics" },
  { method: "POST", path: `${ACCOUNT}/offlineRegion`, operationId: "DatabaseAccounts_OfflineRegion" },
  { method: "POST", path: `${ACCOUNT}/onlineRegion`, operationId: "DatabaseAccounts_OnlineRegion" },
  { method: "GET", path: `${ACCOUNT}/percentile/metrics`, operationId: "Percentile_ListMetrics" },
  { method: "GET", path: `${ACCOUNT}/readonlykeys`, operationId: "DatabaseAccounts_GetReadOnlyKeys" },
  { method: "POST", path: `${ACCOUNT}/readonlykeys`, operationId: "DatabaseAccounts_ListReadOnlyKeys" },
  { method: "POST", path: `${ACCOUNT}/regenerateKey`, operationId: "DatabaseAccounts_RegenerateKey" },
  { method: "GET", path: `${REGION}/databases/{databaseRid}/collections/{collectionRid}/metrics`, operationId: "CollectionRegion_ListMetrics" },
  { method: "GET", path: `${REGION}/databases/{databaseRid}/collections/{collectionRid}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`, operationId: "PartitionKeyRangeIdRegion_ListMetrics" },
  { method: "GET", path: `${REGION}/databases/{databaseRid}/collections/{collectionRid}/partitions/metrics`, operationId: "CollectionPartitionRegion_ListMetrics" },
  { method: "GET", path: `${REGION}/metrics`, operationId: "DatabaseAccountRegion_ListMetrics" },
  { method: "GET", path: `${ACCOUNT}/sourceRegion/{sourceRegion}/targetRegion/{targetRegion}/percentile/metrics`, operationId: "PercentileSourceTarget_ListMetrics" },
  { method: "GET", path: `${ACCOUNT}/targetRegion/{targetRegion}/percentile/metrics`, operationId: "PercentileTarget_ListMetrics" },
  { method: "GET", path: `${ACCOUNT}/usages`, operationId: "DatabaseAccounts_ListUsages" },
];

/** Path parameter names of a path template, in order of appearance. */
export function pathParamNames(template: string): readonly string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)]
    .map((match) => (match[1] ?? "").trim())
    .filter((name) => name.length > 0);
}

/** Look up one operation by its `operationId`. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
}
