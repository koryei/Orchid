/**
 * Zero-dependency TypeScript SDK for the Azure Data Lake Analytics catalog
 * service (`apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * Every operation is one row of the `ROWS` table; the typed methods are
 * declared on the merged `OrchidClient` interface and dispatched at runtime by
 * a single generic function, which keeps the shipped bundle small.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const DATABASES_PATH = "/catalog/usql/databases";
const DATABASE_PATH = `${DATABASES_PATH}/{databaseName}`;
const SCHEMAS_PATH = `${DATABASE_PATH}/schemas`;
const SCHEMA_PATH = `${SCHEMAS_PATH}/{schemaName}`;
const TABLES_PATH = `${SCHEMA_PATH}/tables`;
const TABLE_PATH = `${TABLES_PATH}/{tableName}`;
const TABLE_PARTITIONS_PATH = `${TABLE_PATH}/partitions`;
const TABLE_PARTITION_PATH = `${TABLE_PARTITIONS_PATH}/{partitionName}`;
const TABLE_STATISTICS_PATH = `${TABLE_PATH}/statistics`;
const TABLE_STATISTICS_ITEM_PATH = `${TABLE_STATISTICS_PATH}/{statisticsName}`;
const CREDENTIALS_PATH = `${DATABASE_PATH}/credentials`;
const CREDENTIAL_PATH = `${CREDENTIALS_PATH}/{credentialName}`;
const SECRETS_PATH = `${DATABASE_PATH}/secrets`;
const SECRET_PATH = `${SECRETS_PATH}/{secretName}`;
const EXTERNAL_DATA_SOURCES_PATH = `${DATABASE_PATH}/externaldatasources`;
const EXTERNAL_DATA_SOURCE_PATH = `${EXTERNAL_DATA_SOURCES_PATH}/{externalDataSourceName}`;
const PACKAGES_PATH = `${SCHEMA_PATH}/packages`;
const PACKAGE_PATH = `${PACKAGES_PATH}/{packageName}`;
const PROCEDURES_PATH = `${SCHEMA_PATH}/procedures`;
const PROCEDURE_PATH = `${PROCEDURES_PATH}/{procedureName}`;
const TABLE_TYPES_PATH = `${SCHEMA_PATH}/tabletypes`;
const TABLE_TYPE_PATH = `${TABLE_TYPES_PATH}/{tableTypeName}`;
const TABLE_VALUED_FUNCTIONS_PATH = `${SCHEMA_PATH}/tablevaluedfunctions`;
const TABLE_VALUED_FUNCTION_PATH = `${TABLE_VALUED_FUNCTIONS_PATH}/{tableValuedFunctionName}`;
const VIEWS_PATH = `${SCHEMA_PATH}/views`;
const VIEW_PATH = `${VIEWS_PATH}/{viewName}`;
const ACL_PATH = "/catalog/usql/acl";
const DATABASE_ACL_PATH = `${DATABASE_PATH}/acl`;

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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated catalog routes. */
export type PathValue = string | number | boolean;

/** Access control list entry type. */
export type AclType = "UserObj" | "GroupObj" | "Other" | "User" | "Group";

/** Access control list permission type. */
export type PermissionType = "None" | "Use" | "Create" | "Drop" | "Alter" | "Write" | "All";

/** A Data Lake Analytics catalog access control list (ACL) entry. */
export interface Acl {
  readonly aceType?: AclType;
  readonly permission?: PermissionType;
  readonly principalId?: string;
}

/** A Data Lake Analytics catalog access control list (ACL). */
export interface AclList extends CatalogItemList {
  readonly value?: readonly Acl[];
}

/** The parameters used to create or update an ACL entry. */
export interface AclCreateOrUpdateParameters {
  readonly aceType: AclType;
  readonly principalId: string;
  readonly permission: PermissionType;
}

/** The parameters used to delete an ACL entry. */
export interface AclDeleteParameters {
  readonly aceType: AclType;
  readonly principalId: string;
}

/** A Data Lake Analytics DDL name item. */
export interface DdlName {
  readonly firstPart?: string;
  readonly secondPart?: string;
  readonly server?: string;
  readonly thirdPart?: string;
}

/** A Data Lake Analytics catalog entity identifier object. */
export interface EntityId {
  readonly name?: DdlName;
  readonly version?: string;
}

/** Base catalog item contract. */
export interface CatalogItem {
  readonly computeAccountName?: string;
  readonly version?: string;
}

/** Base catalog item list contract. */
export interface CatalogItemList {
  readonly nextLink?: string;
}

/** OData paging parameters accepted by the list operations. */
export interface ListOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly select?: string;
  readonly orderby?: string;
  readonly count?: boolean;
}

/** A Data Lake Analytics catalog U-SQL database item. */
export interface USqlDatabase extends CatalogItem {
  readonly databaseName?: string;
}

/** A Data Lake Analytics catalog U-SQL database item list. */
export interface USqlDatabaseList extends CatalogItemList {
  readonly value?: readonly USqlDatabase[];
}

/** A Data Lake Analytics catalog U-SQL assembly file information item. */
export interface USqlAssemblyFileInfo {
  readonly contentPath?: string;
  readonly originalPath?: string;
  readonly type?: "Assembly" | "Resource" | "Nodeploy";
}

/** A Data Lake Analytics catalog U-SQL dependency information item. */
export interface USqlAssemblyDependencyInfo {
  readonly entityId?: EntityId;
}

/** A Data Lake Analytics catalog U-SQL assembly CLR item. */
export interface USqlAssemblyClr extends CatalogItem {
  readonly assemblyClrName?: string;
  readonly clrName?: string;
  readonly databaseName?: string;
}

/** A Data Lake Analytics catalog U-SQL assembly. */
export interface USqlAssembly extends CatalogItem {
  readonly assemblyName?: string;
  readonly clrName?: string;
  readonly databaseName?: string;
  readonly dependencies?: readonly USqlAssemblyDependencyInfo[];
  readonly files?: readonly USqlAssemblyFileInfo[];
  readonly isUserDefined?: boolean;
  readonly isVisible?: boolean;
}

/** A Data Lake Analytics catalog U-SQL assembly CLR item list. */
export interface USqlAssemblyList extends CatalogItemList {
  readonly value?: readonly USqlAssemblyClr[];
}

/** A Data Lake Analytics catalog U-SQL credential item. */
export interface USqlCredential extends CatalogItem {
  readonly credentialName?: string;
}

/** A Data Lake Analytics catalog U-SQL credential item list. */
export interface USqlCredentialList extends CatalogItemList {
  readonly value?: readonly USqlCredential[];
}

/** Data Lake Analytics catalog credential creation parameters. */
export interface DataLakeAnalyticsCatalogCredentialCreateParameters {
  readonly password: string;
  readonly uri: string;
  readonly userId: string;
}

/** Data Lake Analytics catalog credential deletion parameters. */
export interface DataLakeAnalyticsCatalogCredentialDeleteParameters {
  readonly password?: string;
}

/** Data Lake Analytics catalog credential update parameters. */
export interface DataLakeAnalyticsCatalogCredentialUpdateParameters {
  readonly newPassword?: string;
  readonly password?: string;
  readonly uri?: string;
  readonly userId?: string;
}

/** Data Lake Analytics catalog secret creation and update parameters. */
export interface DataLakeAnalyticsCatalogSecretCreateOrUpdateParameters {
  readonly password: string;
  readonly uri?: string;
}

/** A Data Lake Analytics catalog U-SQL external datasource item. */
export interface USqlExternalDataSource extends CatalogItem {
  readonly databaseName?: string;
  readonly externalDataSourceName?: string;
  readonly provider?: string;
  readonly providerString?: string;
  readonly pushdownTypes?: readonly string[];
}

/** A Data Lake Analytics catalog U-SQL external datasource item list. */
export interface USqlExternalDataSourceList extends CatalogItemList {
  readonly value?: readonly USqlExternalDataSource[];
}

/** A Data Lake Analytics catalog U-SQL schema item. */
export interface USqlSchema extends CatalogItem {
  readonly databaseName?: string;
  readonly schemaName?: string;
}

/** A Data Lake Analytics catalog U-SQL schema item list. */
export interface USqlSchemaList extends CatalogItemList {
  readonly value?: readonly USqlSchema[];
}

/** A Data Lake Analytics catalog U-SQL package item. */
export interface USqlPackage extends CatalogItem {
  readonly databaseName?: string;
  readonly definition?: string;
  readonly packageName?: string;
  readonly schemaName?: string;
}

/** A Data Lake Analytics catalog U-SQL package item list. */
export interface USqlPackageList extends CatalogItemList {
  readonly value?: readonly USqlPackage[];
}

/** A Data Lake Analytics catalog U-SQL procedure item. */
export interface USqlProcedure extends CatalogItem {
  readonly databaseName?: string;
  readonly definition?: string;
  readonly procName?: string;
  readonly schemaName?: string;
}

/** A Data Lake Analytics catalog U-SQL procedure item list. */
export interface USqlProcedureList extends CatalogItemList {
  readonly value?: readonly USqlProcedure[];
}

/** A Data Lake Analytics catalog U-SQL table column item. */
export interface USqlTableColumn {
  readonly name?: string;
  readonly type?: string;
}

/** A Data Lake Analytics catalog U-SQL directed column item. */
export interface USqlDirectedColumn {
  readonly descending?: boolean;
  readonly name?: string;
}

/** A Data Lake Analytics catalog U-SQL distribution information object. */
export interface USqlDistributionInfo {
  readonly count?: number;
  readonly dynamicCount?: number;
  readonly keys?: readonly USqlDirectedColumn[];
  readonly type?: number;
}

/** A Data Lake Analytics catalog U-SQL table index item. */
export interface USqlIndex {
  readonly columns?: readonly string[];
  readonly distributionInfo?: USqlDistributionInfo;
  readonly indexId?: number;
  readonly indexKeys?: readonly USqlDirectedColumn[];
  readonly isColumnstore?: boolean;
  readonly isUnique?: boolean;
  readonly name?: string;
  readonly partitionFunction?: string;
  readonly partitionKeyList?: readonly string[];
  readonly streamNames?: readonly string[];
}

/** A Data Lake Analytics catalog external table item. */
export interface ExternalTable {
  readonly dataSource?: EntityId;
  readonly tableName?: string;
}

/** A Data Lake Analytics catalog U-SQL table item. */
export interface USqlTable extends CatalogItem {
  readonly columnList?: readonly USqlTableColumn[];
  readonly databaseName?: string;
  readonly distributionInfo?: USqlDistributionInfo;
  readonly externalTable?: ExternalTable;
  readonly indexList?: readonly USqlIndex[];
  readonly partitionKeyList?: readonly string[];
  readonly schemaName?: string;
  readonly tableName?: string;
}

/** A Data Lake Analytics catalog U-SQL table item list. */
export interface USqlTableList extends CatalogItemList {
  readonly value?: readonly USqlTable[];
}

/** A Data Lake Analytics catalog U-SQL table partition item. */
export interface USqlTablePartition extends CatalogItem {
  readonly createDate?: string;
  readonly databaseName?: string;
  readonly indexId?: number;
  readonly label?: readonly string[];
  readonly parentName?: DdlName;
  readonly partitionName?: string;
  readonly schemaName?: string;
}

/** A Data Lake Analytics catalog U-SQL table partition item list. */
export interface USqlTablePartitionList extends CatalogItemList {
  readonly value?: readonly USqlTablePartition[];
}

/** A Data Lake Analytics catalog table or partition preview rows item. */
export interface USqlTablePreview {
  readonly rows?: readonly (readonly string[])[];
  readonly schema?: readonly USqlTableColumn[];
  readonly totalColumnCount?: number;
  readonly totalRowCount?: number;
  readonly truncated?: boolean;
}

/** A Data Lake Analytics catalog U-SQL table statistics item. */
export interface USqlTableStatistics extends CatalogItem {
  readonly colNames?: readonly string[];
  readonly createTime?: string;
  readonly databaseName?: string;
  readonly filterDefinition?: string;
  readonly hasFilter?: boolean;
  readonly isAutoCreated?: boolean;
  readonly isUserCreated?: boolean;
  readonly schemaName?: string;
  readonly statDataPath?: string;
  readonly statisticsName?: string;
  readonly tableName?: string;
  readonly updateTime?: string;
  readonly userStatName?: string;
}

/** A Data Lake Analytics catalog U-SQL table statistics item list. */
export interface USqlTableStatisticsList extends CatalogItemList {
  readonly value?: readonly USqlTableStatistics[];
}

/** A Data Lake Analytics catalog U-SQL table fragment item. */
export interface USqlTableFragment {
  readonly createDate?: string;
  readonly fragmentId?: string;
  readonly indexId?: number;
  readonly parentId?: string;
  readonly rowCount?: number;
  readonly size?: number;
  readonly streamPath?: string;
}

/** A Data Lake Analytics catalog U-SQL table fragment item list. */
export interface USqlTableFragmentList extends CatalogItemList {
  readonly value?: readonly USqlTableFragment[];
}

/** A Data Lake Analytics catalog type field information item. */
export interface TypeFieldInfo {
  readonly name?: string;
  readonly type?: string;
}

/** A Data Lake Analytics catalog U-SQL type item. */
export interface USqlType extends CatalogItem {
  readonly cSharpName?: string;
  readonly databaseName?: string;
  readonly fullCSharpName?: string;
  readonly isAssemblyType?: boolean;
  readonly isComplexType?: boolean;
  readonly isNullable?: boolean;
  readonly isTableType?: boolean;
  readonly isUserDefined?: boolean;
  readonly principalId?: number;
  readonly schemaId?: number;
  readonly schemaName?: string;
  readonly systemTypeId?: number;
  readonly typeFamily?: string;
  readonly typeName?: string;
  readonly userTypeId?: number;
}

/** A Data Lake Analytics catalog U-SQL table type item. */
export interface USqlTableType extends USqlType {
  readonly columns?: readonly TypeFieldInfo[];
}

/** A Data Lake Analytics catalog U-SQL type item list. */
export interface USqlTypeList extends CatalogItemList {
  readonly value?: readonly USqlType[];
}

/** A Data Lake Analytics catalog U-SQL table type item list. */
export interface USqlTableTypeList extends CatalogItemList {
  readonly value?: readonly USqlTableType[];
}

/** A Data Lake Analytics catalog U-SQL table valued function item. */
export interface USqlTableValuedFunction extends CatalogItem {
  readonly databaseName?: string;
  readonly definition?: string;
  readonly schemaName?: string;
  readonly tvfName?: string;
}

/** A Data Lake Analytics catalog U-SQL table valued function item list. */
export interface USqlTableValuedFunctionList extends CatalogItemList {
  readonly value?: readonly USqlTableValuedFunction[];
}

/** A Data Lake Analytics catalog U-SQL view item. */
export interface USqlView extends CatalogItem {
  readonly databaseName?: string;
  readonly definition?: string;
  readonly schemaName?: string;
  readonly viewName?: string;
}

/** A Data Lake Analytics catalog U-SQL view item list. */
export interface USqlViewList extends CatalogItemList {
  readonly value?: readonly USqlView[];
}

/** A Data Lake Analytics catalog U-SQL secret item. */
export interface USqlSecret extends CatalogItem {
  readonly creationTime?: string;
  readonly databaseName?: string;
  readonly password?: string;
  readonly secretName?: string;
  readonly uri?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token, or a token provider shared through a single-flight refresh. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound applied to a server supplied `Retry-After` delay (default 2000). */
  maxRetryAfterMs?: number;
  /** Maximum accepted response body size in characters (default 8388608). */
  maxResponseBytes?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters for the preview operations. */
export interface PreviewOptions {
  readonly maxRows?: number;
  readonly maxColumns?: number;
}

/** Parameters for the table listing operations (`basic` switch). */
export interface TableListOptions extends ListOptions {
  readonly basic?: boolean;
}

/** Arguments consumed by the table driven dispatcher. */
export interface CallArgs {
  readonly list?: TableListOptions & PreviewOptions;
  readonly pathParams?: Record<string, PathValue>;
  readonly body?: unknown;
  readonly cascade?: boolean;
  readonly options?: RequestOptions;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** The list-returning operations, keyed by method name. */
interface ListMethods {
  catalogListAcls(list?: ListOptions, options?: RequestOptions): Promise<AclList>;
  catalogListDatabases(list?: ListOptions, options?: RequestOptions): Promise<USqlDatabaseList>;
  catalogListAclsByDatabase(databaseName: string, list?: ListOptions, options?: RequestOptions): Promise<AclList>;
  catalogListAssemblies(databaseName: string, list?: ListOptions, options?: RequestOptions): Promise<USqlAssemblyList>;
  catalogListCredentials(databaseName: string, list?: ListOptions, options?: RequestOptions): Promise<USqlCredentialList>;
  catalogListExternalDataSources(
    databaseName: string,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<USqlExternalDataSourceList>;
  catalogListSchemas(databaseName: string, list?: ListOptions, options?: RequestOptions): Promise<USqlSchemaList>;
  catalogListPackages(
    databaseName: string,
    schemaName: string,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<USqlPackageList>;
  catalogListProcedures(
    databaseName: string,
    schemaName: string,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<USqlProcedureList>;
  catalogListTableStatisticsByDatabaseAndSchema(
    databaseName: string,
    schemaName: string,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<USqlTableStatisticsList>;
  catalogListTables(
    databaseName: string,
    schemaName: string,
    list?: TableListOptions,
    options?: RequestOptions
  ): Promise<USqlTableList>;
  catalogListTablePartitions(
    databaseName: string,
    schemaName: string,
    tableName: string,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<USqlTablePartitionList>;
  catalogListTableStatistics(
    databaseName: string,
    schemaName: string,
    tableName: string,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<USqlTableStatisticsList>;
  catalogListTableFragments(
    databaseName: string,
    schemaName: string,
    tableName: string,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<USqlTableFragmentList>;
  catalogListTableTypes(
    databaseName: string,
    schemaName: string,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<USqlTableTypeList>;
  catalogListTableValuedFunctions(
    databaseName: string,
    schemaName: string,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<USqlTableValuedFunctionList>;
  catalogListTypes(databaseName: string, schemaName: string, list?: ListOptions, options?: RequestOptions): Promise<USqlTypeList>;
  catalogListViews(databaseName: string, schemaName: string, list?: ListOptions, options?: RequestOptions): Promise<USqlViewList>;
  catalogListTableStatisticsByDatabase(
    databaseName: string,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<USqlTableStatisticsList>;
  catalogListTablesByDatabase(
    databaseName: string,
    list?: TableListOptions,
    options?: RequestOptions
  ): Promise<USqlTableList>;
  catalogListTableValuedFunctionsByDatabase(
    databaseName: string,
    list?: ListOptions,
    options?: RequestOptions
  ): Promise<USqlTableValuedFunctionList>;
  catalogListViewsByDatabase(databaseName: string, list?: ListOptions, options?: RequestOptions): Promise<USqlViewList>;
}

/** The single-resource operations, keyed by method name. */
interface GetMethods {
  catalogGetDatabase(databaseName: string, options?: RequestOptions): Promise<USqlDatabase>;
  catalogGetAssembly(databaseName: string, assemblyName: string, options?: RequestOptions): Promise<USqlAssembly>;
  catalogGetCredential(databaseName: string, credentialName: string, options?: RequestOptions): Promise<USqlCredential>;
  catalogGetExternalDataSource(
    databaseName: string,
    externalDataSourceName: string,
    options?: RequestOptions
  ): Promise<USqlExternalDataSource>;
  catalogGetSchema(databaseName: string, schemaName: string, options?: RequestOptions): Promise<USqlSchema>;
  catalogGetPackage(databaseName: string, schemaName: string, packageName: string, options?: RequestOptions): Promise<USqlPackage>;
  catalogGetProcedure(
    databaseName: string,
    schemaName: string,
    procedureName: string,
    options?: RequestOptions
  ): Promise<USqlProcedure>;
  catalogGetTable(databaseName: string, schemaName: string, tableName: string, options?: RequestOptions): Promise<USqlTable>;
  catalogGetTablePartition(
    databaseName: string,
    schemaName: string,
    tableName: string,
    partitionName: string,
    options?: RequestOptions
  ): Promise<USqlTablePartition>;
  catalogGetTableStatistic(
    databaseName: string,
    schemaName: string,
    tableName: string,
    statisticsName: string,
    options?: RequestOptions
  ): Promise<USqlTableStatistics>;
  catalogGetTableType(
    databaseName: string,
    schemaName: string,
    tableTypeName: string,
    options?: RequestOptions
  ): Promise<USqlTableType>;
  catalogGetTableValuedFunction(
    databaseName: string,
    schemaName: string,
    tableValuedFunctionName: string,
    options?: RequestOptions
  ): Promise<USqlTableValuedFunction>;
  catalogGetView(databaseName: string, schemaName: string, viewName: string, options?: RequestOptions): Promise<USqlView>;
  catalogDeleteAllSecrets(databaseName: string, options?: RequestOptions): Promise<void>;
  catalogDeleteSecret(databaseName: string, secretName: string, options?: RequestOptions): Promise<void>;
  catalogGetSecret(databaseName: string, secretName: string, options?: RequestOptions): Promise<USqlSecret>;
}

/** The preview operations, keyed by method name. */
interface PreviewMethods {
  catalogPreviewTablePartition(
    databaseName: string,
    schemaName: string,
    tableName: string,
    partitionName: string,
    preview?: PreviewOptions,
    options?: RequestOptions
  ): Promise<USqlTablePreview>;
  catalogPreviewTable(
    databaseName: string,
    schemaName: string,
    tableName: string,
    preview?: PreviewOptions,
    options?: RequestOptions
  ): Promise<USqlTablePreview>;
}

/** The body-carrying operations, keyed by method name. */
interface BodyMethods {
  catalogUpdateCredential(
    databaseName: string,
    credentialName: string,
    body: DataLakeAnalyticsCatalogCredentialUpdateParameters,
    options?: RequestOptions
  ): Promise<void>;
  catalogDeleteCredential(
    databaseName: string,
    credentialName: string,
    body?: DataLakeAnalyticsCatalogCredentialDeleteParameters,
    cascade?: boolean,
    options?: RequestOptions
  ): Promise<void>;
  catalogCreateCredential(
    databaseName: string,
    credentialName: string,
    body: DataLakeAnalyticsCatalogCredentialCreateParameters,
    options?: RequestOptions
  ): Promise<void>;
  catalogUpdateSecret(
    databaseName: string,
    secretName: string,
    body: DataLakeAnalyticsCatalogSecretCreateOrUpdateParameters,
    options?: RequestOptions
  ): Promise<void>;
  catalogCreateSecret(
    databaseName: string,
    secretName: string,
    body: DataLakeAnalyticsCatalogSecretCreateOrUpdateParameters,
    options?: RequestOptions
  ): Promise<void>;
  catalogGrantAcl(body: AclCreateOrUpdateParameters, options?: RequestOptions): Promise<void>;
  catalogRevokeAcl(body: AclDeleteParameters, options?: RequestOptions): Promise<void>;
  catalogGrantAclToDatabase(
    databaseName: string,
    body: AclCreateOrUpdateParameters,
    options?: RequestOptions
  ): Promise<void>;
  catalogRevokeAclFromDatabase(
    databaseName: string,
    body: AclDeleteParameters,
    options?: RequestOptions
  ): Promise<void>;
}

/** The typed operation surface, all implemented by one dispatcher. */
export interface OrchidClient extends ListMethods, GetMethods, PreviewMethods, BodyMethods {}

const DEFAULT_BASE_URL = "https://azure.local";
const DEFAULT_API_VERSION = "2016-11-01";
const JSON_CONTENT_TYPE = "application/json";
const MAX_RESPONSE_BYTES = 8_388_608;
const MAX_PATH_PARAM_LENGTH = 512;
const MAX_BODY_DEPTH = 8;
const MAX_BODY_NODES = 10_000;
const PROTOTYPE_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const CONTROL_OR_SEPARATOR = /[\/\\\u0000-\u001f\u007f]/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_VALUE_BREAK = /[\r\n]/;
const HEADER_VALUE_CONTROL = /[\u0000-\u0008\u000a-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const REDACTED = "[REDACTED]";
const BEARER_PATTERN = /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi;
const PATH_PLACEHOLDER = /\{([^}]+)\}/g;

interface RequestConfig {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly options: RequestOptions;
}

const isRetryable = (status: number): boolean =>
  status === 429 || status === 502 || status === 503 || status === 504;

function sanitizeHeaderValue(value: string): string {
  if (HEADER_VALUE_BREAK.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (HEADER_VALUE_CONTROL.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0 || raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter length out of bounds");
  }
  let decoded = raw;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (decoded.includes("..")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  if (CONTROL_OR_SEPARATOR.test(decoded) || decoded.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function assertSafePayload(value: unknown): void {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const current = entry.value;
    nodes += 1;
    if (nodes > MAX_BODY_NODES) {
      throw new Error("Payload too large at body");
    }
    if (entry.depth > MAX_BODY_DEPTH) {
      throw new Error("Payload nesting too deep at body");
    }
    if (current === null || typeof current !== "object" || current instanceof Date) {
      continue;
    }
    for (const key of Object.keys(current as Record<string, unknown>)) {
      if (PROTOTYPE_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected at body.${key}`);
      }
      stack.push({ value: (current as Record<string, unknown>)[key], depth: entry.depth + 1 });
    }
  }
}

function redact(text: string, secret: string | undefined): string {
  let out = text.replace(BEARER_PATTERN, `$1${REDACTED}`);
  if (secret !== undefined && secret.length > 0) {
    out = out.split(secret).join(REDACTED);
  }
  return out;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function listQuery(extra?: TableListOptions & PreviewOptions): Record<string, QueryValue> {
  const list = extra ?? {};
  return {
    $filter: list.filter,
    $top: list.top,
    $skip: list.skip,
    $select: list.select,
    $orderby: list.orderby,
    $count: list.count,
    basic: list.basic,
    maxRows: list.maxRows,
    maxColumns: list.maxColumns,
  };
}

function redactError(error: unknown, secret: string | undefined): unknown {
  if (error instanceof ApiError) {
    const message = redact(error.message, secret);
    return message === error.message ? error : new ApiError(message, error.status, error.body);
  }
  if (error instanceof Error) {
    const message = redact(error.message, secret);
    if (message === error.message) {
      return error;
    }
    const clone = new Error(message);
    clone.name = error.name;
    return clone;
  }
  return error;
}

/**
 * Typed client for the Azure Data Lake Analytics catalog service.
 *
 * Path parameters are rejected when they contain traversal sequences (even
 * percent-encoded), requests are pinned to the configured origin (SSRF), header
 * values reject CRLF injection, request bodies reject prototype-pollution keys,
 * and error messages never echo bearer tokens.
 *
 * Token providers are resolved through a single-flight lock so that concurrent
 * requests never trigger more than one OAuth refresh at a time.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const databases = await client.catalogListDatabases({ top: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly maxResponseBytes: number;
  private readonly fetchFn: FetchLike;
  private tokenRefresh: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryAfterMs = options.maxRetryAfterMs ?? 2_000;
    this.maxResponseBytes = options.maxResponseBytes ?? MAX_RESPONSE_BYTES;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw new Error("Base URL must not embed credentials");
    }
    const resolved = pathTemplate.replace(PATH_PLACEHOLDER, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    if (CONTROL_CHARS.test(resolved)) {
      throw new Error("Invalid control character in request path");
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (PROTOTYPE_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected in query: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Dispatch one operation row: read the positional arguments in row order
   * (path parameters, list or preview options, body, `cascade`, call options)
   * and issue the request through the shared retrying transport.
   */
  call(row: Operation, args: readonly unknown[]): Promise<unknown> {
    const shape = row[4];
    const pathParams: Record<string, PathValue> = {};
    let index = 0;
    for (const slot of row[1].match(PATH_PLACEHOLDER) ?? []) {
      pathParams[slot.slice(1, -1)] = args[index++] as PathValue;
    }
    const hasList = shape === "L" || shape.endsWith("L");
    const list = hasList ? (args[index++] as (TableListOptions & PreviewOptions) | undefined) : undefined;
    const preview = shape === "PV" ? (args[index++] as PreviewOptions | undefined) : undefined;
    const merged = preview === undefined ? list : { ...list, ...preview };
    let body: unknown;
    let cascade: boolean | undefined;
    if (shape.includes("B")) {
      body = args[index++];
      if (shape === "PBC") {
        cascade = (args[index++] as boolean | undefined) ?? false;
      }
    }
    const options = (args[index] as RequestOptions | undefined) ?? {};
    const query: Record<string, QueryValue> = hasList || shape === "PV" ? listQuery(merged) : {};
    if (cascade !== undefined) {
      query["cascade"] = cascade;
    }
    if (row[5] !== undefined) {
      query["op"] = row[5];
    }
    return this.request(row[0], row[1], { pathParams, query, body, options });
  }

  /**
   * Resolve the bearer token, collapsing concurrent refreshes into one in-flight
   * provider call (single-flight OAuth refresh).
   */
  private async resolveToken(): Promise<string | undefined> {
    const source = this.accessToken;
    if (source === undefined) {
      return undefined;
    }
    if (typeof source !== "function") {
      return source;
    }
    if (this.tokenRefresh !== null) {
      return this.tokenRefresh;
    }
    const pending = (async (): Promise<string> => {
      try {
        return await source();
      } finally {
        this.tokenRefresh = null;
      }
    })();
    this.tokenRefresh = pending;
    return pending;
  }

  private async request<T>(method: string, pathTemplate: string, config: RequestConfig): Promise<T> {
    const options = config.options;
    const url = this.buildUrl(pathTemplate, config.pathParams ?? {}, {
      ...(config.query ?? {}),
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    if (config.body !== undefined) {
      assertSafePayload(config.body);
    }
    let lastError: unknown = null;
    let activeToken: string | undefined;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", JSON_CONTENT_TYPE);
        for (const [key, value] of Object.entries(config.headers ?? {})) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        const token = await this.resolveToken();
        activeToken = token;
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let body: string | undefined;
        if (config.body !== undefined) {
          headers.set("Content-Type", JSON_CONTENT_TYPE);
          body = JSON.stringify(config.body);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (text.length > this.maxResponseBytes) {
          throw new ApiError(`Response body exceeds ${this.maxResponseBytes} characters`, response.status, undefined);
        }
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = redactError(error, activeToken);
        if (options.signal?.aborted === true) {
          throw lastError;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw lastError;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, this.maxRetryAfterMs);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

for (const row of ROWS) {
  Object.defineProperty(OrchidClient.prototype, row[3], {
    value(this: OrchidClient, ...args: unknown[]): Promise<unknown> {
      return this.call(row, args);
    },
    writable: true,
    configurable: true,
  });
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
