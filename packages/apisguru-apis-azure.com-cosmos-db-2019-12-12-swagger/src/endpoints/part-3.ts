import { ACCOUNT } from "./prefixes";
import type { EndpointRow } from "../types";

const SD = `${ACCOUNT}/sqlDatabases`;
const SDN = `${SD}/{databaseName}`;
const SC = `${SDN}/containers`;
const SCN = `${SC}/{containerName}`;
const SP = `${SCN}/storedProcedures`;
const SPN = `${SP}/{storedProcedureName}`;
const TR = `${SCN}/triggers`;
const TRN = `${TR}/{triggerName}`;
const UDF = `${SCN}/userDefinedFunctions`;
const UDFN = `${UDF}/{userDefinedFunctionName}`;
const TB = `${ACCOUNT}/tables`;
const TBN = `${TB}/{tableName}`;

export const PART_3: EndpointRow[] = [
  ["GET", SD, "SqlResources_ListSqlDatabases"],
  ["DELETE", SDN, "SqlResources_DeleteSqlDatabase"],
  ["GET", SDN, "SqlResources_GetSqlDatabase"],
  ["PUT", SDN, "SqlResources_CreateUpdateSqlDatabase"],
  ["GET", SC, "SqlResources_ListSqlContainers"],
  ["DELETE", SCN, "SqlResources_DeleteSqlContainer"],
  ["GET", SCN, "SqlResources_GetSqlContainer"],
  ["PUT", SCN, "SqlResources_CreateUpdateSqlContainer"],
  ["GET", SP, "SqlResources_ListSqlStoredProcedures"],
  ["DELETE", SPN, "SqlResources_DeleteSqlStoredProcedure"],
  ["GET", SPN, "SqlResources_GetSqlStoredProcedure"],
  ["PUT", SPN, "SqlResources_CreateUpdateSqlStoredProcedure"],
  ["GET", `${SCN}/throughputSettings/default`, "SqlResources_GetSqlContainerThroughput"],
  ["PUT", `${SCN}/throughputSettings/default`, "SqlResources_UpdateSqlContainerThroughput"],
  ["GET", TR, "SqlResources_ListSqlTriggers"],
  ["DELETE", TRN, "SqlResources_DeleteSqlTrigger"],
  ["GET", TRN, "SqlResources_GetSqlTrigger"],
  ["PUT", TRN, "SqlResources_CreateUpdateSqlTrigger"],
  ["GET", UDF, "SqlResources_ListSqlUserDefinedFunctions"],
  ["DELETE", UDFN, "SqlResources_DeleteSqlUserDefinedFunction"],
  ["GET", UDFN, "SqlResources_GetSqlUserDefinedFunction"],
  ["PUT", UDFN, "SqlResources_CreateUpdateSqlUserDefinedFunction"],
  ["GET", `${SDN}/throughputSettings/default`, "SqlResources_GetSqlDatabaseThroughput"],
  ["PUT", `${SDN}/throughputSettings/default`, "SqlResources_UpdateSqlDatabaseThroughput"],
  ["GET", TB, "TableResources_ListTables"],
  ["DELETE", TBN, "TableResources_DeleteTable"],
  ["GET", TBN, "TableResources_GetTable"],
  ["PUT", TBN, "TableResources_CreateUpdateTable"],
  ["GET", `${TBN}/throughputSettings/default`, "TableResources_GetTableThroughput"],
  ["PUT", `${TBN}/throughputSettings/default`, "TableResources_UpdateTableThroughput"],
  ["GET", `${ACCOUNT}/targetRegion/{targetRegion}/percentile/metrics`, "PercentileTarget_ListMetrics"],
  ["GET", `${ACCOUNT}/usages`, "DatabaseAccounts_ListUsages"],
];
