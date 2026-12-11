import { ACCOUNT, type EndpointRow } from "./prefix";

/** SQL database/container operations and Azure Table operations. */
export const PART_3: readonly EndpointRow[] = [
  ["GET", `${ACCOUNT}/apis/sql/databases`, "DatabaseAccounts_ListSqlDatabases"],
  ["DELETE", `${ACCOUNT}/apis/sql/databases/{databaseName}`, "DatabaseAccounts_DeleteSqlDatabase"],
  ["GET", `${ACCOUNT}/apis/sql/databases/{databaseName}`, "DatabaseAccounts_GetSqlDatabase"],
  ["PUT", `${ACCOUNT}/apis/sql/databases/{databaseName}`, "DatabaseAccounts_CreateUpdateSqlDatabase"],
  ["GET", `${ACCOUNT}/apis/sql/databases/{databaseName}/containers`, "DatabaseAccounts_ListSqlContainers"],
  [
    "DELETE",
    `${ACCOUNT}/apis/sql/databases/{databaseName}/containers/{containerName}`,
    "DatabaseAccounts_DeleteSqlContainer",
  ],
  [
    "GET",
    `${ACCOUNT}/apis/sql/databases/{databaseName}/containers/{containerName}`,
    "DatabaseAccounts_GetSqlContainer",
  ],
  [
    "PUT",
    `${ACCOUNT}/apis/sql/databases/{databaseName}/containers/{containerName}`,
    "DatabaseAccounts_CreateUpdateSqlContainer",
  ],
  [
    "GET",
    `${ACCOUNT}/apis/sql/databases/{databaseName}/containers/{containerName}/settings/throughput`,
    "DatabaseAccounts_GetSqlContainerThroughput",
  ],
  [
    "PUT",
    `${ACCOUNT}/apis/sql/databases/{databaseName}/containers/{containerName}/settings/throughput`,
    "DatabaseAccounts_UpdateSqlContainerThroughput",
  ],
  [
    "GET",
    `${ACCOUNT}/apis/sql/databases/{databaseName}/settings/throughput`,
    "DatabaseAccounts_GetSqlDatabaseThroughput",
  ],
  [
    "PUT",
    `${ACCOUNT}/apis/sql/databases/{databaseName}/settings/throughput`,
    "DatabaseAccounts_UpdateSqlDatabaseThroughput",
  ],
  ["GET", `${ACCOUNT}/apis/table/tables`, "DatabaseAccounts_ListTables"],
  ["DELETE", `${ACCOUNT}/apis/table/tables/{tableName}`, "DatabaseAccounts_DeleteTable"],
  ["GET", `${ACCOUNT}/apis/table/tables/{tableName}`, "DatabaseAccounts_GetTable"],
  ["PUT", `${ACCOUNT}/apis/table/tables/{tableName}`, "DatabaseAccounts_CreateUpdateTable"],
  [
    "GET",
    `${ACCOUNT}/apis/table/tables/{tableName}/settings/throughput`,
    "DatabaseAccounts_GetTableThroughput",
  ],
  [
    "PUT",
    `${ACCOUNT}/apis/table/tables/{tableName}/settings/throughput`,
    "DatabaseAccounts_UpdateTableThroughput",
  ],
];
