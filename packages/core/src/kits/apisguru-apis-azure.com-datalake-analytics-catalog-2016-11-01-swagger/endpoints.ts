/**
 * Endpoint table of the Azure Data Lake Analytics catalog service.
 *
 * Every OpenAPI operation is one short row, so the SDK and the MCP server are
 * both generated from this single table instead of one hand-written method per
 * endpoint.
 */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const DATABASES_PATH = "/catalog/usql/databases";
export const DATABASE_PATH = `${DATABASES_PATH}/{databaseName}`;
export const SCHEMAS_PATH = `${DATABASE_PATH}/schemas`;
export const SCHEMA_PATH = `${SCHEMAS_PATH}/{schemaName}`;
export const TABLES_PATH = `${SCHEMA_PATH}/tables`;
export const TABLE_PATH = `${TABLES_PATH}/{tableName}`;
export const TABLE_PARTITIONS_PATH = `${TABLE_PATH}/partitions`;
export const TABLE_PARTITION_PATH = `${TABLE_PARTITIONS_PATH}/{partitionName}`;
export const TABLE_STATISTICS_PATH = `${TABLE_PATH}/statistics`;
export const TABLE_STATISTICS_ITEM_PATH = `${TABLE_STATISTICS_PATH}/{statisticsName}`;
export const CREDENTIALS_PATH = `${DATABASE_PATH}/credentials`;
export const CREDENTIAL_PATH = `${CREDENTIALS_PATH}/{credentialName}`;
export const SECRETS_PATH = `${DATABASE_PATH}/secrets`;
export const SECRET_PATH = `${SECRETS_PATH}/{secretName}`;
export const EXTERNAL_DATA_SOURCES_PATH = `${DATABASE_PATH}/externaldatasources`;
export const EXTERNAL_DATA_SOURCE_PATH = `${EXTERNAL_DATA_SOURCES_PATH}/{externalDataSourceName}`;
export const PACKAGES_PATH = `${SCHEMA_PATH}/packages`;
export const PACKAGE_PATH = `${PACKAGES_PATH}/{packageName}`;
export const PROCEDURES_PATH = `${SCHEMA_PATH}/procedures`;
export const PROCEDURE_PATH = `${PROCEDURES_PATH}/{procedureName}`;
export const TABLE_TYPES_PATH = `${SCHEMA_PATH}/tabletypes`;
export const TABLE_TYPE_PATH = `${TABLE_TYPES_PATH}/{tableTypeName}`;
export const TABLE_VALUED_FUNCTIONS_PATH = `${SCHEMA_PATH}/tablevaluedfunctions`;
export const TABLE_VALUED_FUNCTION_PATH = `${TABLE_VALUED_FUNCTIONS_PATH}/{tableValuedFunctionName}`;
export const VIEWS_PATH = `${SCHEMA_PATH}/views`;
export const VIEW_PATH = `${VIEWS_PATH}/{viewName}`;
export const ACL_PATH = "/catalog/usql/acl";
export const DATABASE_ACL_PATH = `${DATABASE_PATH}/acl`;

/**
 * One operation row: HTTP method, path template, OpenAPI operationId, method
 * name, argument shape and an optional fixed query value.
 *
 * Argument shapes, all read positionally as path parameters, then list or
 * preview options, then body, then `cascade`, then call options:
 * `L` list options, `G` path parameters, `PL` path plus list, `TL` path plus
 * table list, `PV` path plus preview, `B` body, `PB` path plus body,
 * `PBC` path plus body plus `cascade`.
 */
export type Operation = readonly [
  method: string,
  path: string,
  operationId: string,
  name: string,
  shape: string,
  fixed?: string,
];

/** Every operation of the OpenAPI document, in manifest order. */
export const ROWS: readonly Operation[] = [
  ["GET", ACL_PATH, "Catalog_ListAcls", "catalogListAcls", "L"],
  ["GET", DATABASES_PATH, "Catalog_ListDatabases", "catalogListDatabases", "L"],
  ["GET", DATABASE_PATH, "Catalog_GetDatabase", "catalogGetDatabase", "G"],
  ["GET", DATABASE_ACL_PATH, "Catalog_ListAclsByDatabase", "catalogListAclsByDatabase", "PL"],
  ["GET", `${DATABASE_PATH}/assemblies`, "Catalog_ListAssemblies", "catalogListAssemblies", "PL"],
  ["GET", `${DATABASE_PATH}/assemblies/{assemblyName}`, "Catalog_GetAssembly", "catalogGetAssembly", "G"],
  ["GET", CREDENTIALS_PATH, "Catalog_ListCredentials", "catalogListCredentials", "PL"],
  ["GET", CREDENTIAL_PATH, "Catalog_GetCredential", "catalogGetCredential", "G"],
  ["PATCH", CREDENTIAL_PATH, "Catalog_UpdateCredential", "catalogUpdateCredential", "PB"],
  ["POST", CREDENTIAL_PATH, "Catalog_DeleteCredential", "catalogDeleteCredential", "PBC"],
  ["PUT", CREDENTIAL_PATH, "Catalog_CreateCredential", "catalogCreateCredential", "PB"],
  ["GET", EXTERNAL_DATA_SOURCES_PATH, "Catalog_ListExternalDataSources", "catalogListExternalDataSources", "PL"],
  ["GET", EXTERNAL_DATA_SOURCE_PATH, "Catalog_GetExternalDataSource", "catalogGetExternalDataSource", "G"],
  ["GET", SCHEMAS_PATH, "Catalog_ListSchemas", "catalogListSchemas", "PL"],
  ["GET", SCHEMA_PATH, "Catalog_GetSchema", "catalogGetSchema", "G"],
  ["GET", PACKAGES_PATH, "Catalog_ListPackages", "catalogListPackages", "PL"],
  ["GET", PACKAGE_PATH, "Catalog_GetPackage", "catalogGetPackage", "G"],
  ["GET", PROCEDURES_PATH, "Catalog_ListProcedures", "catalogListProcedures", "PL"],
  ["GET", PROCEDURE_PATH, "Catalog_GetProcedure", "catalogGetProcedure", "G"],
  ["GET", `${SCHEMA_PATH}/statistics`, "Catalog_ListTableStatisticsByDatabaseAndSchema", "catalogListTableStatisticsByDatabaseAndSchema", "PL"],
  ["GET", TABLES_PATH, "Catalog_ListTables", "catalogListTables", "TL"],
  ["GET", TABLE_PATH, "Catalog_GetTable", "catalogGetTable", "G"],
  ["GET", TABLE_PARTITIONS_PATH, "Catalog_ListTablePartitions", "catalogListTablePartitions", "PL"],
  ["GET", TABLE_PARTITION_PATH, "Catalog_GetTablePartition", "catalogGetTablePartition", "G"],
  ["GET", `${TABLE_PARTITION_PATH}/previewrows`, "Catalog_PreviewTablePartition", "catalogPreviewTablePartition", "PV"],
  ["GET", `${TABLE_PATH}/previewrows`, "Catalog_PreviewTable", "catalogPreviewTable", "PV"],
  ["GET", TABLE_STATISTICS_PATH, "Catalog_ListTableStatistics", "catalogListTableStatistics", "PL"],
  ["GET", TABLE_STATISTICS_ITEM_PATH, "Catalog_GetTableStatistic", "catalogGetTableStatistic", "G"],
  ["GET", `${TABLE_PATH}/tablefragments`, "Catalog_ListTableFragments", "catalogListTableFragments", "PL"],
  ["GET", TABLE_TYPES_PATH, "Catalog_ListTableTypes", "catalogListTableTypes", "PL"],
  ["GET", TABLE_TYPE_PATH, "Catalog_GetTableType", "catalogGetTableType", "G"],
  ["GET", TABLE_VALUED_FUNCTIONS_PATH, "Catalog_ListTableValuedFunctions", "catalogListTableValuedFunctions", "PL"],
  ["GET", TABLE_VALUED_FUNCTION_PATH, "Catalog_GetTableValuedFunction", "catalogGetTableValuedFunction", "G"],
  ["GET", `${SCHEMA_PATH}/types`, "Catalog_ListTypes", "catalogListTypes", "PL"],
  ["GET", VIEWS_PATH, "Catalog_ListViews", "catalogListViews", "PL"],
  ["GET", VIEW_PATH, "Catalog_GetView", "catalogGetView", "G"],
  ["DELETE", SECRETS_PATH, "Catalog_DeleteAllSecrets", "catalogDeleteAllSecrets", "G"],
  ["DELETE", SECRET_PATH, "Catalog_DeleteSecret", "catalogDeleteSecret", "G"],
  ["GET", SECRET_PATH, "Catalog_GetSecret", "catalogGetSecret", "G"],
  ["PATCH", SECRET_PATH, "Catalog_UpdateSecret", "catalogUpdateSecret", "PB"],
  ["PUT", SECRET_PATH, "Catalog_CreateSecret", "catalogCreateSecret", "PB"],
  ["GET", `${DATABASE_PATH}/statistics`, "Catalog_ListTableStatisticsByDatabase", "catalogListTableStatisticsByDatabase", "PL"],
  ["GET", `${DATABASE_PATH}/tables`, "Catalog_ListTablesByDatabase", "catalogListTablesByDatabase", "TL"],
  ["GET", `${DATABASE_PATH}/tablevaluedfunctions`, "Catalog_ListTableValuedFunctionsByDatabase", "catalogListTableValuedFunctionsByDatabase", "PL"],
  ["GET", `${DATABASE_PATH}/views`, "Catalog_ListViewsByDatabase", "catalogListViewsByDatabase", "PL"],
  ["POST", ACL_PATH, "Catalog_GrantAcl", "catalogGrantAcl", "B", "GRANTACE"],
  ["POST", ACL_PATH, "Catalog_RevokeAcl", "catalogRevokeAcl", "B", "REVOKEACE"],
  ["POST", DATABASE_ACL_PATH, "Catalog_GrantAclToDatabase", "catalogGrantAclToDatabase", "PB", "GRANTACE"],
  ["POST", DATABASE_ACL_PATH, "Catalog_RevokeAclFromDatabase", "catalogRevokeAclFromDatabase", "PB", "REVOKEACE"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));
