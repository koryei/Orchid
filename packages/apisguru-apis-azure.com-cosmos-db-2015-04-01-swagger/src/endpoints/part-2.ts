import { ACCOUNT, type EndpointRow } from "./prefix";

/** Gremlin database/graph operations and MongoDB database/collection operations. */
export const PART_2: readonly EndpointRow[] = [
  ["GET", `${ACCOUNT}/apis/gremlin/databases`, "DatabaseAccounts_ListGremlinDatabases"],
  ["DELETE", `${ACCOUNT}/apis/gremlin/databases/{databaseName}`, "DatabaseAccounts_DeleteGremlinDatabase"],
  ["GET", `${ACCOUNT}/apis/gremlin/databases/{databaseName}`, "DatabaseAccounts_GetGremlinDatabase"],
  [
    "PUT",
    `${ACCOUNT}/apis/gremlin/databases/{databaseName}`,
    "DatabaseAccounts_CreateUpdateGremlinDatabase",
  ],
  [
    "GET",
    `${ACCOUNT}/apis/gremlin/databases/{databaseName}/graphs`,
    "DatabaseAccounts_ListGremlinGraphs",
  ],
  [
    "DELETE",
    `${ACCOUNT}/apis/gremlin/databases/{databaseName}/graphs/{graphName}`,
    "DatabaseAccounts_DeleteGremlinGraph",
  ],
  [
    "GET",
    `${ACCOUNT}/apis/gremlin/databases/{databaseName}/graphs/{graphName}`,
    "DatabaseAccounts_GetGremlinGraph",
  ],
  [
    "PUT",
    `${ACCOUNT}/apis/gremlin/databases/{databaseName}/graphs/{graphName}`,
    "DatabaseAccounts_CreateUpdateGremlinGraph",
  ],
  [
    "GET",
    `${ACCOUNT}/apis/gremlin/databases/{databaseName}/graphs/{graphName}/settings/throughput`,
    "DatabaseAccounts_GetGremlinGraphThroughput",
  ],
  [
    "PUT",
    `${ACCOUNT}/apis/gremlin/databases/{databaseName}/graphs/{graphName}/settings/throughput`,
    "DatabaseAccounts_UpdateGremlinGraphThroughput",
  ],
  [
    "GET",
    `${ACCOUNT}/apis/gremlin/databases/{databaseName}/settings/throughput`,
    "DatabaseAccounts_GetGremlinDatabaseThroughput",
  ],
  [
    "PUT",
    `${ACCOUNT}/apis/gremlin/databases/{databaseName}/settings/throughput`,
    "DatabaseAccounts_UpdateGremlinDatabaseThroughput",
  ],
  ["GET", `${ACCOUNT}/apis/mongodb/databases`, "DatabaseAccounts_ListMongoDBDatabases"],
  ["DELETE", `${ACCOUNT}/apis/mongodb/databases/{databaseName}`, "DatabaseAccounts_DeleteMongoDBDatabase"],
  ["GET", `${ACCOUNT}/apis/mongodb/databases/{databaseName}`, "DatabaseAccounts_GetMongoDBDatabase"],
  [
    "PUT",
    `${ACCOUNT}/apis/mongodb/databases/{databaseName}`,
    "DatabaseAccounts_CreateUpdateMongoDBDatabase",
  ],
  [
    "GET",
    `${ACCOUNT}/apis/mongodb/databases/{databaseName}/collections`,
    "DatabaseAccounts_ListMongoDBCollections",
  ],
  [
    "DELETE",
    `${ACCOUNT}/apis/mongodb/databases/{databaseName}/collections/{collectionName}`,
    "DatabaseAccounts_DeleteMongoDBCollection",
  ],
  [
    "GET",
    `${ACCOUNT}/apis/mongodb/databases/{databaseName}/collections/{collectionName}`,
    "DatabaseAccounts_GetMongoDBCollection",
  ],
  [
    "PUT",
    `${ACCOUNT}/apis/mongodb/databases/{databaseName}/collections/{collectionName}`,
    "DatabaseAccounts_CreateUpdateMongoDBCollection",
  ],
  [
    "GET",
    `${ACCOUNT}/apis/mongodb/databases/{databaseName}/collections/{collectionName}/settings/throughput`,
    "DatabaseAccounts_GetMongoDBCollectionThroughput",
  ],
  [
    "PUT",
    `${ACCOUNT}/apis/mongodb/databases/{databaseName}/collections/{collectionName}/settings/throughput`,
    "DatabaseAccounts_UpdateMongoDBCollectionThroughput",
  ],
  [
    "GET",
    `${ACCOUNT}/apis/mongodb/databases/{databaseName}/settings/throughput`,
    "DatabaseAccounts_GetMongoDBDatabaseThroughput",
  ],
  [
    "PUT",
    `${ACCOUNT}/apis/mongodb/databases/{databaseName}/settings/throughput`,
    "DatabaseAccounts_UpdateMongoDBDatabaseThroughput",
  ],
];
