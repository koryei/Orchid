/**
 * Domain types of the Azure Data Lake Analytics catalog SDK.
 *
 * The models mirror the OpenAPI definitions, and the operation interfaces
 * describe the typed method surface installed from the endpoint table.
 */
import type { EndpointSpec } from "./endpoints";

export type { EndpointSpec };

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

/** Constructor options for {@link CatalogTransport}. */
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

/** The list-returning operations, keyed by method name. */
export interface ListMethods {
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
export interface GetMethods {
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
export interface PreviewMethods {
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
export interface BodyMethods {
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
export interface CatalogOperations extends ListMethods, GetMethods, PreviewMethods, BodyMethods {}
