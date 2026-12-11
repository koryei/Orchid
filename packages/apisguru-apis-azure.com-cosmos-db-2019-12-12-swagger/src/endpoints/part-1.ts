import { ACCOUNT, ARM_BASE } from "./prefixes";
import type { EndpointRow } from "../types";

const CK = `${ACCOUNT}/cassandraKeyspaces`;
const CKN = `${CK}/{keyspaceName}`;
const CT = `${CKN}/tables`;
const CTN = `${CT}/{tableName}`;
const COL = `${ACCOUNT}/databases/{databaseRid}/collections/{collectionRid}`;
const DB = `${ACCOUNT}/databases/{databaseRid}`;

export const PART_1: EndpointRow[] = [
  ["HEAD", "/providers/Microsoft.DocumentDB/databaseAccountNames/{accountName}", "DatabaseAccounts_CheckNameExists"],
  ["GET", "/providers/Microsoft.DocumentDB/operations", "Operations_List"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.DocumentDB/databaseAccounts", "DatabaseAccounts_List"],
  ["GET", ARM_BASE, "DatabaseAccounts_ListByResourceGroup"],
  ["DELETE", ACCOUNT, "DatabaseAccounts_Delete"],
  ["GET", ACCOUNT, "DatabaseAccounts_Get"],
  ["PATCH", ACCOUNT, "DatabaseAccounts_Update"],
  ["PUT", ACCOUNT, "DatabaseAccounts_CreateOrUpdate"],
  ["GET", CK, "CassandraResources_ListCassandraKeyspaces"],
  ["DELETE", CKN, "CassandraResources_DeleteCassandraKeyspace"],
  ["GET", CKN, "CassandraResources_GetCassandraKeyspace"],
  ["PUT", CKN, "CassandraResources_CreateUpdateCassandraKeyspace"],
  ["GET", CT, "CassandraResources_ListCassandraTables"],
  ["DELETE", CTN, "CassandraResources_DeleteCassandraTable"],
  ["GET", CTN, "CassandraResources_GetCassandraTable"],
  ["PUT", CTN, "CassandraResources_CreateUpdateCassandraTable"],
  ["GET", `${CTN}/throughputSettings/default`, "CassandraResources_GetCassandraTableThroughput"],
  ["PUT", `${CTN}/throughputSettings/default`, "CassandraResources_UpdateCassandraTableThroughput"],
  ["GET", `${CKN}/throughputSettings/default`, "CassandraResources_GetCassandraKeyspaceThroughput"],
  ["PUT", `${CKN}/throughputSettings/default`, "CassandraResources_UpdateCassandraKeyspaceThroughput"],
  ["GET", `${COL}/metricDefinitions`, "Collection_ListMetricDefinitions"],
  ["GET", `${COL}/metrics`, "Collection_ListMetrics"],
  ["GET", `${COL}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`, "PartitionKeyRangeId_ListMetrics"],
  ["GET", `${COL}/partitions/metrics`, "CollectionPartition_ListMetrics"],
  ["GET", `${COL}/partitions/usages`, "CollectionPartition_ListUsages"],
  ["GET", `${COL}/usages`, "Collection_ListUsages"],
  ["GET", `${DB}/metricDefinitions`, "Database_ListMetricDefinitions"],
  ["GET", `${DB}/metrics`, "Database_ListMetrics"],
  ["GET", `${DB}/usages`, "Database_ListUsages"],
  ["POST", `${ACCOUNT}/failoverPriorityChange`, "DatabaseAccounts_FailoverPriorityChange"],
];
