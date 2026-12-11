import { ACCOUNT_PATH, type EndpointRow } from "./shared";

/** Operations for SQL databases, containers, stored procedures, triggers and UDFs. */
export const PART_4: readonly EndpointRow[] = [
  { method: "GET", path: `${ACCOUNT_PATH}/sqlDatabases`, operationId: "SqlResources_ListSqlDatabases" },
  {
    method: "DELETE",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}`,
    operationId: "SqlResources_DeleteSqlDatabase",
  },
  { method: "GET", path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}`, operationId: "SqlResources_GetSqlDatabase" },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}`,
    operationId: "SqlResources_CreateUpdateSqlDatabase",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/containers`,
    operationId: "SqlResources_ListSqlContainers",
  },
  {
    method: "DELETE",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/containers/{containerName}`,
    operationId: "SqlResources_DeleteSqlContainer",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/containers/{containerName}`,
    operationId: "SqlResources_GetSqlContainer",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/containers/{containerName}`,
    operationId: "SqlResources_CreateUpdateSqlContainer",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/containers/{containerName}/storedProcedures`,
    operationId: "SqlResources_ListSqlStoredProcedures",
  },
  {
    method: "DELETE",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/containers/{containerName}/storedProcedures/{storedProcedureName}`,
    operationId: "SqlResources_DeleteSqlStoredProcedure",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/containers/{containerName}/storedProcedures/{storedProcedureName}`,
    operationId: "SqlResources_GetSqlStoredProcedure",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/containers/{containerName}/storedProcedures/{storedProcedureName}`,
    operationId: "SqlResources_CreateUpdateSqlStoredProcedure",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/containers/{containerName}/throughputSettings/default`,
    operationId: "SqlResources_GetSqlContainerThroughput",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/containers/{containerName}/throughputSettings/default`,
    operationId: "SqlResources_UpdateSqlContainerThroughput",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/containers/{containerName}/triggers`,
    operationId: "SqlResources_ListSqlTriggers",
  },
  {
    method: "DELETE",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/containers/{containerName}/triggers/{triggerName}`,
    operationId: "SqlResources_DeleteSqlTrigger",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/containers/{containerName}/triggers/{triggerName}`,
    operationId: "SqlResources_GetSqlTrigger",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/containers/{containerName}/triggers/{triggerName}`,
    operationId: "SqlResources_CreateUpdateSqlTrigger",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/containers/{containerName}/userDefinedFunctions`,
    operationId: "SqlResources_ListSqlUserDefinedFunctions",
  },
  {
    method: "DELETE",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/containers/{containerName}/userDefinedFunctions/{userDefinedFunctionName}`,
    operationId: "SqlResources_DeleteSqlUserDefinedFunction",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/containers/{containerName}/userDefinedFunctions/{userDefinedFunctionName}`,
    operationId: "SqlResources_GetSqlUserDefinedFunction",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/containers/{containerName}/userDefinedFunctions/{userDefinedFunctionName}`,
    operationId: "SqlResources_CreateUpdateSqlUserDefinedFunction",
  },
  {
    method: "GET",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/throughputSettings/default`,
    operationId: "SqlResources_GetSqlDatabaseThroughput",
  },
  {
    method: "PUT",
    path: `${ACCOUNT_PATH}/sqlDatabases/{databaseName}/throughputSettings/default`,
    operationId: "SqlResources_UpdateSqlDatabaseThroughput",
  },
];
