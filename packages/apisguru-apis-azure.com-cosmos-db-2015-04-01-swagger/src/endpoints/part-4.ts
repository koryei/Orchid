import { ACCOUNT, type EndpointRow } from "./prefix";

/** Collection/database metrics, usages, failover, keys and region operations. */
export const PART_4: readonly EndpointRow[] = [
  [
    "GET",
    `${ACCOUNT}/databases/{databaseRid}/collections/{collectionRid}/metricDefinitions`,
    "Collection_ListMetricDefinitions",
  ],
  ["GET", `${ACCOUNT}/databases/{databaseRid}/collections/{collectionRid}/metrics`, "Collection_ListMetrics"],
  [
    "GET",
    `${ACCOUNT}/databases/{databaseRid}/collections/{collectionRid}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`,
    "PartitionKeyRangeId_ListMetrics",
  ],
  [
    "GET",
    `${ACCOUNT}/databases/{databaseRid}/collections/{collectionRid}/partitions/metrics`,
    "CollectionPartition_ListMetrics",
  ],
  [
    "GET",
    `${ACCOUNT}/databases/{databaseRid}/collections/{collectionRid}/partitions/usages`,
    "CollectionPartition_ListUsages",
  ],
  ["GET", `${ACCOUNT}/databases/{databaseRid}/collections/{collectionRid}/usages`, "Collection_ListUsages"],
  ["GET", `${ACCOUNT}/databases/{databaseRid}/metricDefinitions`, "Database_ListMetricDefinitions"],
  ["GET", `${ACCOUNT}/databases/{databaseRid}/metrics`, "Database_ListMetrics"],
  ["GET", `${ACCOUNT}/databases/{databaseRid}/usages`, "Database_ListUsages"],
  ["POST", `${ACCOUNT}/failoverPriorityChange`, "DatabaseAccounts_FailoverPriorityChange"],
  ["POST", `${ACCOUNT}/listConnectionStrings`, "DatabaseAccounts_ListConnectionStrings"],
  ["POST", `${ACCOUNT}/listKeys`, "DatabaseAccounts_ListKeys"],
  ["GET", `${ACCOUNT}/metricDefinitions`, "DatabaseAccounts_ListMetricDefinitions"],
  ["GET", `${ACCOUNT}/metrics`, "DatabaseAccounts_ListMetrics"],
  ["POST", `${ACCOUNT}/offlineRegion`, "DatabaseAccounts_OfflineRegion"],
  ["POST", `${ACCOUNT}/onlineRegion`, "DatabaseAccounts_OnlineRegion"],
  ["GET", `${ACCOUNT}/percentile/metrics`, "Percentile_ListMetrics"],
  ["GET", `${ACCOUNT}/readonlykeys`, "DatabaseAccounts_GetReadOnlyKeys"],
  ["POST", `${ACCOUNT}/readonlykeys`, "DatabaseAccounts_ListReadOnlyKeys"],
  ["POST", `${ACCOUNT}/regenerateKey`, "DatabaseAccounts_RegenerateKey"],
  [
    "GET",
    `${ACCOUNT}/region/{region}/databases/{databaseRid}/collections/{collectionRid}/metrics`,
    "CollectionRegion_ListMetrics",
  ],
  [
    "GET",
    `${ACCOUNT}/region/{region}/databases/{databaseRid}/collections/{collectionRid}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`,
    "PartitionKeyRangeIdRegion_ListMetrics",
  ],
  [
    "GET",
    `${ACCOUNT}/region/{region}/databases/{databaseRid}/collections/{collectionRid}/partitions/metrics`,
    "CollectionPartitionRegion_ListMetrics",
  ],
  ["GET", `${ACCOUNT}/region/{region}/metrics`, "DatabaseAccountRegion_ListMetrics"],
  [
    "GET",
    `${ACCOUNT}/sourceRegion/{sourceRegion}/targetRegion/{targetRegion}/percentile/metrics`,
    "PercentileSourceTarget_ListMetrics",
  ],
  ["GET", `${ACCOUNT}/targetRegion/{targetRegion}/percentile/metrics`, "PercentileTarget_ListMetrics"],
  ["GET", `${ACCOUNT}/usages`, "DatabaseAccounts_ListUsages"],
];
