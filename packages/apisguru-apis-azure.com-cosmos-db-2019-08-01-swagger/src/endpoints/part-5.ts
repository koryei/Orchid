import { ACCOUNT_PATH, type EndpointRow } from "./shared";

/** Operations for Table resources, target-region percentiles and account usages. */
export const PART_5: readonly EndpointRow[] = [
  { method: "GET", path: `${ACCOUNT_PATH}/tables`, operationId: "TableResources_ListTables" },
  { method: "DELETE", path: `${ACCOUNT_PATH}/tables/{tableName}`, operationId: "TableResources_DeleteTable" },
  { method: "GET", path: `${ACCOUNT_PATH}/tables/{tableName}`, operationId: "TableResources_GetTable" },
  { method: "PUT", path: `${ACCOUNT_PATH}/tables/{tableName}`, operationId: "TableResources_CreateUpdateTable" },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/tables/{tableName}/throughputSettings/default`,
    operationId: "TableResources_GetTableThroughput",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/tables/{tableName}/throughputSettings/default`,
    operationId: "TableResources_UpdateTableThroughput",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/targetRegion/{targetRegion}/percentile/metrics`,
    operationId: "PercentileTarget_ListMetrics",
  },
  { method: "GET", path: `${ACCOUNT_PATH}/usages`, operationId: "DatabaseAccounts_ListUsages" },
];
