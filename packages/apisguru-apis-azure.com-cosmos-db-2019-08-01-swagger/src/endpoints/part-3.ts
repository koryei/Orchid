import { ACCOUNT_PATH, type EndpointRow } from "./shared";

/** Operations for account keys, MongoDB resources and percentile metrics. */
export const PART_3: readonly EndpointRow[] = [
  { method: "POST", path: `${ACCOUNT_PATH}/listConnectionStrings`, operationId: "DatabaseAccounts_ListConnectionStrings" },
  { method: "POST", path: `${ACCOUNT_PATH}/listKeys`, operationId: "DatabaseAccounts_ListKeys" },
  { method: "GET", path: `${ACCOUNT_PATH}/metricDefinitions`, operationId: "DatabaseAccounts_ListMetricDefinitions" },
  { method: "GET", path: `${ACCOUNT_PATH}/metrics`, operationId: "DatabaseAccounts_ListMetrics" },
  { method: "GET", path: `${ACCOUNT_PATH}/mongodbDatabases`, operationId: "MongoDBResources_ListMongoDBDatabases" },
  {
    method: "DELETE",
    path: `${ACCOUNT_PATH}/mongodbDatabases/{databaseName}`,
    operationId: "MongoDBResources_DeleteMongoDBDatabase",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/mongodbDatabases/{databaseName}`,
    operationId: "MongoDBResources_GetMongoDBDatabase",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/mongodbDatabases/{databaseName}`,
    operationId: "MongoDBResources_CreateUpdateMongoDBDatabase",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/mongodbDatabases/{databaseName}/collections`,
    operationId: "MongoDBResources_ListMongoDBCollections",
  },
  {
    method: "DELETE",
    path: `${ACCOUNT_PATH}/mongodbDatabases/{databaseName}/collections/{collectionName}`,
    operationId: "MongoDBResources_DeleteMongoDBCollection",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/mongodbDatabases/{databaseName}/collections/{collectionName}`,
    operationId: "MongoDBResources_GetMongoDBCollection",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/mongodbDatabases/{databaseName}/collections/{collectionName}`,
    operationId: "MongoDBResources_CreateUpdateMongoDBCollection",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/mongodbDatabases/{databaseName}/collections/{collectionName}/throughputSettings/default`,
    operationId: "MongoDBResources_GetMongoDBCollectionThroughput",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/mongodbDatabases/{databaseName}/collections/{collectionName}/throughputSettings/default`,
    operationId: "MongoDBResources_UpdateMongoDBCollectionThroughput",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/mongodbDatabases/{databaseName}/throughputSettings/default`,
    operationId: "MongoDBResources_GetMongoDBDatabaseThroughput",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/mongodbDatabases/{databaseName}/throughputSettings/default`,
    operationId: "MongoDBResources_UpdateMongoDBDatabaseThroughput",
  },
  { method: "POST", path: `${ACCOUNT_PATH}/offlineRegion`, operationId: "DatabaseAccounts_OfflineRegion" },
  { method: "POST", path: `${ACCOUNT_PATH}/onlineRegion`, operationId: "DatabaseAccounts_OnlineRegion" },
  { method: "GET", path: `${ACCOUNT_PATH}/percentile/metrics`, operationId: "Percentile_ListMetrics" },
  { method: "GET", path: `${ACCOUNT_PATH}/readonlykeys`, operationId: "DatabaseAccounts_GetReadOnlyKeys" },
  { method: "POST", path: `${ACCOUNT_PATH}/readonlykeys`, operationId: "DatabaseAccounts_ListReadOnlyKeys" },
  { method: "POST", path: `${ACCOUNT_PATH}/regenerateKey`, operationId: "DatabaseAccounts_RegenerateKey" },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/region/{region}/databases/{databaseRid}/collections/{collectionRid}/metrics`,
    operationId: "CollectionRegion_ListMetrics",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/region/{region}/databases/{databaseRid}/collections/{collectionRid}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`,
    operationId: "PartitionKeyRangeIdRegion_ListMetrics",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/region/{region}/databases/{databaseRid}/collections/{collectionRid}/partitions/metrics`,
    operationId: "CollectionPartitionRegion_ListMetrics",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/region/{region}/metrics`,
    operationId: "DatabaseAccountRegion_ListMetrics",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/sourceRegion/{sourceRegion}/targetRegion/{targetRegion}/percentile/metrics`,
    operationId: "PercentileSourceTarget_ListMetrics",
  },
];
