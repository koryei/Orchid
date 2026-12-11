import { ACCOUNT_PATH, type EndpointRow } from "./shared";

/** Operations of the account-level and Cassandra resource groups. */
export const PART_1: readonly EndpointRow[] = [
  {
    method: "HEAD",
    path: "/providers/Microsoft.DocumentDB/databaseAccountNames/{accountName}",
    operationId: "DatabaseAccounts_CheckNameExists",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.DocumentDB/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.DocumentDB/databaseAccounts",
    operationId: "DatabaseAccounts_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts",
    operationId: "DatabaseAccounts_ListByResourceGroup",
  },
  { method: "DELETE", path: ACCOUNT_PATH, operationId: "DatabaseAccounts_Delete" },
  { method: "GET", path: ACCOUNT_PATH, operationId: "DatabaseAccounts_Get" },
  { method: "PATCH", path: ACCOUNT_PATH, operationId: "DatabaseAccounts_Update" },
  { method: "PUT", path: ACCOUNT_PATH, operationId: "DatabaseAccounts_CreateOrUpdate" },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/cassandraKeyspaces`,
    operationId: "CassandraResources_ListCassandraKeyspaces",
  },
  {
    method: "DELETE",
    path: `${ACCOUNT_PATH}/cassandraKeyspaces/{keyspaceName}`,
    operationId: "CassandraResources_DeleteCassandraKeyspace",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/cassandraKeyspaces/{keyspaceName}`,
    operationId: "CassandraResources_GetCassandraKeyspace",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/cassandraKeyspaces/{keyspaceName}`,
    operationId: "CassandraResources_CreateUpdateCassandraKeyspace",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/cassandraKeyspaces/{keyspaceName}/tables`,
    operationId: "CassandraResources_ListCassandraTables",
  },
  {
    method: "DELETE",
    path: `${ACCOUNT_PATH}/cassandraKeyspaces/{keyspaceName}/tables/{tableName}`,
    operationId: "CassandraResources_DeleteCassandraTable",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/cassandraKeyspaces/{keyspaceName}/tables/{tableName}`,
    operationId: "CassandraResources_GetCassandraTable",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/cassandraKeyspaces/{keyspaceName}/tables/{tableName}`,
    operationId: "CassandraResources_CreateUpdateCassandraTable",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/cassandraKeyspaces/{keyspaceName}/tables/{tableName}/throughputSettings/default`,
    operationId: "CassandraResources_GetCassandraTableThroughput",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/cassandraKeyspaces/{keyspaceName}/tables/{tableName}/throughputSettings/default`,
    operationId: "CassandraResources_UpdateCassandraTableThroughput",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/cassandraKeyspaces/{keyspaceName}/throughputSettings/default`,
    operationId: "CassandraResources_GetCassandraKeyspaceThroughput",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/cassandraKeyspaces/{keyspaceName}/throughputSettings/default`,
    operationId: "CassandraResources_UpdateCassandraKeyspaceThroughput",
  },
];
