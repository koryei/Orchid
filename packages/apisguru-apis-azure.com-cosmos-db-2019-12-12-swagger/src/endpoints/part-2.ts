import { ACCOUNT } from "./prefixes";
import type { EndpointRow } from "../types";

const GD = `${ACCOUNT}/gremlinDatabases`;
const GDN = `${GD}/{databaseName}`;
const GG = `${GDN}/graphs`;
const GGN = `${GG}/{graphName}`;
const MD = `${ACCOUNT}/mongodbDatabases`;
const MDN = `${MD}/{databaseName}`;
const MC = `${MDN}/collections`;
const MCN = `${MC}/{collectionName}`;
const REG = `${ACCOUNT}/region/{region}`;
const COL = `${REG}/databases/{databaseRid}/collections/{collectionRid}`;

export const PART_2: EndpointRow[] = [
  ["GET", GD, "GremlinResources_ListGremlinDatabases"],
  ["DELETE", GDN, "GremlinResources_DeleteGremlinDatabase"],
  ["GET", GDN, "GremlinResources_GetGremlinDatabase"],
  ["PUT", GDN, "GremlinResources_CreateUpdateGremlinDatabase"],
  ["GET", GG, "GremlinResources_ListGremlinGraphs"],
  ["DELETE", GGN, "GremlinResources_DeleteGremlinGraph"],
  ["GET", GGN, "GremlinResources_GetGremlinGraph"],
  ["PUT", GGN, "GremlinResources_CreateUpdateGremlinGraph"],
  ["GET", `${GGN}/throughputSettings/default`, "GremlinResources_GetGremlinGraphThroughput"],
  ["PUT", `${GGN}/throughputSettings/default`, "GremlinResources_UpdateGremlinGraphThroughput"],
  ["GET", `${GDN}/throughputSettings/default`, "GremlinResources_GetGremlinDatabaseThroughput"],
  ["PUT", `${GDN}/throughputSettings/default`, "GremlinResources_UpdateGremlinDatabaseThroughput"],
  ["POST", `${ACCOUNT}/listConnectionStrings`, "DatabaseAccounts_ListConnectionStrings"],
  ["POST", `${ACCOUNT}/listKeys`, "DatabaseAccounts_ListKeys"],
  ["GET", `${ACCOUNT}/metricDefinitions`, "DatabaseAccounts_ListMetricDefinitions"],
  ["GET", `${ACCOUNT}/metrics`, "DatabaseAccounts_ListMetrics"],
  ["GET", MD, "MongoDBResources_ListMongoDBDatabases"],
  ["DELETE", MDN, "MongoDBResources_DeleteMongoDBDatabase"],
  ["GET", MDN, "MongoDBResources_GetMongoDBDatabase"],
  ["PUT", MDN, "MongoDBResources_CreateUpdateMongoDBDatabase"],
  ["GET", MC, "MongoDBResources_ListMongoDBCollections"],
  ["DELETE", MCN, "MongoDBResources_DeleteMongoDBCollection"],
  ["GET", MCN, "MongoDBResources_GetMongoDBCollection"],
  ["PUT", MCN, "MongoDBResources_CreateUpdateMongoDBCollection"],
  ["GET", `${MCN}/throughputSettings/default`, "MongoDBResources_GetMongoDBCollectionThroughput"],
  ["PUT", `${MCN}/throughputSettings/default`, "MongoDBResources_UpdateMongoDBCollectionThroughput"],
  ["GET", `${MDN}/throughputSettings/default`, "MongoDBResources_GetMongoDBDatabaseThroughput"],
  ["PUT", `${MDN}/throughputSettings/default`, "MongoDBResources_UpdateMongoDBDatabaseThroughput"],
  ["POST", `${ACCOUNT}/offlineRegion`, "DatabaseAccounts_OfflineRegion"],
  ["POST", `${ACCOUNT}/onlineRegion`, "DatabaseAccounts_OnlineRegion"],
  ["GET", `${ACCOUNT}/percentile/metrics`, "Percentile_ListMetrics"],
  ["GET", `${ACCOUNT}/readonlykeys`, "DatabaseAccounts_GetReadOnlyKeys"],
  ["POST", `${ACCOUNT}/readonlykeys`, "DatabaseAccounts_ListReadOnlyKeys"],
  ["POST", `${ACCOUNT}/regenerateKey`, "DatabaseAccounts_RegenerateKey"],
  ["GET", `${COL}/metrics`, "CollectionRegion_ListMetrics"],
  ["GET", `${COL}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`, "PartitionKeyRangeIdRegion_ListMetrics"],
  ["GET", `${COL}/partitions/metrics`, "CollectionPartitionRegion_ListMetrics"],
  ["GET", `${REG}/metrics`, "DatabaseAccountRegion_ListMetrics"],
  ["GET", `${ACCOUNT}/sourceRegion/{sourceRegion}/targetRegion/{targetRegion}/percentile/metrics`, "PercentileSourceTarget_ListMetrics"],
];
