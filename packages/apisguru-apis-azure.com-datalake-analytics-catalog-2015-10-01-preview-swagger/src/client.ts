/**
 * Zero-dependency TypeScript SDK for the Azure Data Lake Analytics Catalog API
 * (`apisguru-apis-azure.com-datalake-analytics-catalog-2015-10-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const D = "/catalog/usql/databases";
const DN = `${D}/{databaseName}`;
const SC = `${DN}/schemas`;
const SN = `${SC}/{schemaName}`;
const TN = `${SN}/tables/{tableName}`;
const SEC = `${DN}/secrets/{secretName}`;
const ASM = `${DN}/assemblies`;
const CRED = `${DN}/credentials`;
const EXT = `${DN}/externaldatasources`;
const PROC = `${SN}/procedures`;
const TABLES = `${SN}/tables`;
const PART = `${TN}/partitions`;
const STAT = `${TN}/statistics`;
const TTYPE = `${SN}/tabletypes`;
const TVF = `${SN}/tablevaluedfunctions`;
const VIEWS = `${SN}/views`;
const GET = "GET";

const ROUTES: readonly (readonly [string, string, string])[] = [
  [GET, D, "Catalog_ListDatabases"],
  [GET, DN, "Catalog_GetDatabase"],
  [GET, ASM, "Catalog_ListAssemblies"],
  [GET, `${ASM}/{assemblyName}`, "Catalog_GetAssembly"],
  [GET, CRED, "Catalog_ListCredentials"],
  [GET, `${CRED}/{credentialName}`, "Catalog_GetCredential"],
  [GET, EXT, "Catalog_ListExternalDataSources"],
  [GET, `${EXT}/{externalDataSourceName}`, "Catalog_GetExternalDataSource"],
  [GET, SC, "Catalog_ListSchemas"],
  [GET, SN, "Catalog_GetSchema"],
  [GET, PROC, "Catalog_ListProcedures"],
  [GET, `${PROC}/{procedureName}`, "Catalog_GetProcedure"],
  [GET, TABLES, "Catalog_ListTables"],
  [GET, TN, "Catalog_GetTable"],
  [GET, PART, "Catalog_ListTablePartitions"],
  [GET, `${PART}/{partitionName}`, "Catalog_GetTablePartition"],
  [GET, STAT, "Catalog_ListTableStatistics"],
  [GET, `${STAT}/{statisticsName}`, "Catalog_GetTableStatistic"],
  [GET, TTYPE, "Catalog_ListTableTypes"],
  [GET, `${TTYPE}/{tableTypeName}`, "Catalog_GetTableType"],
  [GET, TVF, "Catalog_ListTableValuedFunctions"],
  [GET, `${TVF}/{tableValuedFunctionName}`, "Catalog_GetTableValuedFunction"],
  [GET, `${SN}/types`, "Catalog_ListTypes"],
  [GET, VIEWS, "Catalog_ListViews"],
  [GET, `${VIEWS}/{viewName}`, "Catalog_GetView"],
  ["DELETE", `${DN}/secrets`, "Catalog_DeleteAllSecrets"],
  ["DELETE", SEC, "Catalog_DeleteSecret"],
  [GET, SEC, "Catalog_GetSecret"],
  ["PATCH", SEC, "Catalog_UpdateSecret"],
  ["PUT", SEC, "Catalog_CreateSecret"],
];

/** 100% of the operations defined in the Data Lake Analytics Catalog OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** A Data Lake Analytics catalog item. */
export interface CatalogItem {
  readonly computeAccountName?: string;
  readonly version?: string;
}

/** A Data Lake Analytics catalog item list. */
export interface CatalogItemList {
  readonly count?: number;
  readonly nextLink?: string;
}

/** A paged catalog list carrying `value` entries. */
export interface CatalogList<T> extends CatalogItemList {
  readonly value?: readonly T[];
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

/** A Data Lake Analytics catalog external table item. */
export interface ExternalTable {
  readonly dataSource?: EntityId;
  readonly tableName?: string;
}

/** A Data Lake Analytics catalog type field information item. */
export interface TypeFieldInfo {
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

/** Kinds of files an assembly can carry. */
export type USqlAssemblyFileType = "Assembly" | "Resource";

/** A Data Lake Analytics catalog U-SQL assembly file information item. */
export interface USqlAssemblyFileInfo {
  readonly contentPath?: string;
  readonly originalPath?: string;
  readonly type?: USqlAssemblyFileType;
}

/** A Data Lake Analytics catalog U-SQL dependency information item. */
export interface USqlAssemblyDependencyInfo {
  readonly entityId?: EntityId;
}

/** A Data Lake Analytics catalog U-SQL Assembly. */
export interface USqlAssembly extends CatalogItem {
  readonly assemblyName?: string;
  readonly clrName?: string;
  readonly databaseName?: string;
  readonly dependencies?: readonly USqlAssemblyDependencyInfo[];
  readonly files?: readonly USqlAssemblyFileInfo[];
  readonly isUserDefined?: boolean;
  readonly isVisible?: boolean;
}

/** A Data Lake Analytics catalog U-SQL assembly CLR item. */
export interface USqlAssemblyClr extends CatalogItem {
  readonly assemblyClrName?: string;
  readonly clrName?: string;
  readonly databaseName?: string;
}

/** A Data Lake Analytics catalog U-SQL credential item. */
export interface USqlCredential extends CatalogItem {
  readonly credentialName?: string;
  readonly databaseName?: string;
  readonly identity?: string;
  readonly userName?: string;
}

/** A Data Lake Analytics catalog U-SQL database item. */
export interface USqlDatabase extends CatalogItem {
  readonly databaseName?: string;
}

/** A Data Lake Analytics catalog U-SQL external datasource item. */
export interface USqlExternalDataSource extends CatalogItem {
  readonly databaseName?: string;
  readonly externalDataSourceName?: string;
  readonly provider?: string;
  readonly providerString?: string;
  readonly pushdownTypes?: readonly string[];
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

/** A Data Lake Analytics catalog U-SQL procedure item. */
export interface USqlProcedure extends CatalogItem {
  readonly databaseName?: string;
  readonly definition?: string;
  readonly procName?: string;
  readonly schemaName?: string;
}

/** A Data Lake Analytics catalog U-SQL schema item. */
export interface USqlSchema extends CatalogItem {
  readonly databaseName?: string;
  readonly schemaName?: string;
}

/** A Data Lake Analytics catalog U-SQL secret item. */
export interface USqlSecret extends CatalogItem {
  readonly creationTime?: string;
  readonly databaseName?: string;
  readonly password?: string;
  readonly secretName?: string;
  readonly uri?: string;
}

/** A Data Lake Analytics catalog U-SQL table column item. */
export interface USqlTableColumn {
  readonly name?: string;
  readonly type?: string;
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

/** A Data Lake Analytics catalog U-SQL table valued function item. */
export interface USqlTableValuedFunction extends CatalogItem {
  readonly databaseName?: string;
  readonly definition?: string;
  readonly schemaName?: string;
  readonly tvfName?: string;
}

/** A Data Lake Analytics catalog U-SQL view item. */
export interface USqlView extends CatalogItem {
  readonly databaseName?: string;
  readonly definition?: string;
  readonly schemaName?: string;
  readonly viewName?: string;
}

/** Paged list of databases. */
export type USqlDatabaseList = CatalogList<USqlDatabase>;
/** Paged list of assemblies. */
export type USqlAssemblyList = CatalogList<USqlAssemblyClr>;
/** Paged list of credentials. */
export type USqlCredentialList = CatalogList<USqlCredential>;
/** Paged list of external data sources. */
export type USqlExternalDataSourceList = CatalogList<USqlExternalDataSource>;
/** Paged list of schemas. */
export type USqlSchemaList = CatalogList<USqlSchema>;
/** Paged list of procedures. */
export type USqlProcedureList = CatalogList<USqlProcedure>;
/** Paged list of tables. */
export type USqlTableList = CatalogList<USqlTable>;
/** Paged list of table partitions. */
export type USqlTablePartitionList = CatalogList<USqlTablePartition>;
/** Paged list of table statistics. */
export type USqlTableStatisticsList = CatalogList<USqlTableStatistics>;
/** Paged list of table types. */
export type USqlTableTypeList = CatalogList<USqlTableType>;
/** Paged list of table valued functions. */
export type USqlTableValuedFunctionList = CatalogList<USqlTableValuedFunction>;
/** Paged list of types. */
export type USqlTypeList = CatalogList<USqlType>;
/** Paged list of views. */
export type USqlViewList = CatalogList<USqlView>;

/** Parameters for creating or updating a catalog secret. */
export interface CatalogSecretParameters {
  readonly password: string;
  readonly uri?: string;
}

/** OData query parameters accepted by every catalog list operation. */
export interface ListParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly expand?: string;
  readonly select?: string;
  readonly orderby?: string;
  readonly count?: boolean;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link CatalogClient}. */
export interface ClientOptions {
  /** API root, defaults to the Data Lake Analytics catalog endpoint. */
  baseUrl?: string;
  /** Data Lake Analytics account name used to derive the default `baseUrl`. */
  accountName?: string;
  /** `api-version` query value, defaults to `2015-10-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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

const SUFFIX = "azuredatalakeanalytics.net";
const VERSION = "2015-10-01-preview";
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Path parameter values, in template order. */
type Values = readonly (string | undefined)[];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function header(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fill(template: string, values: Values): string {
  let index = 0;
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[index++];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value === "." || value === "..") {
      throw new Error("Path traversal segment rejected");
    }
    return encodeURIComponent(value);
  });
}

function toQuery(params: ListParams = {}): Record<string, QueryValue> {
  return {
    "$filter": params.filter,
    "$top": params.top,
    "$skip": params.skip,
    "$expand": params.expand,
    "$select": params.select,
    "$orderby": params.orderby,
    "$count": params.count,
  };
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Data Lake Analytics Catalog API.
 *
 * @example
 * const client = new CatalogClient({ accountName: "myaccount", token });
 * const databases = await client.listDatabases({ top: 10 });
 */
export class CatalogClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl =
      options.baseUrl ??
      (options.accountName === undefined ? `https://${SUFFIX}` : `https://${options.accountName}.${SUFFIX}`);
    this.apiVersion = options.apiVersion ?? VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (!/^https?:$/.test(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /catalog/usql/databases` - list the databases in the catalog. */
  listDatabases(params: ListParams = {}, options: RequestOptions = {}): Promise<USqlDatabaseList> {
    return this.read<USqlDatabaseList>(D, [], params, options.signal);
  }

  /** `GET /catalog/usql/databases/{databaseName}` - get one database. */
  getDatabase(databaseName: string, options: RequestOptions = {}): Promise<USqlDatabase> {
    return this.read<USqlDatabase>(DN, [databaseName], undefined, options.signal);
  }

  /** `GET /catalog/usql/databases/{databaseName}/assemblies` - list assemblies. */
  listAssemblies(
    databaseName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlAssemblyList> {
    return this.read<USqlAssemblyList>(ASM, [databaseName], params, options.signal);
  }

  /** `GET /catalog/usql/databases/{databaseName}/assemblies/{assemblyName}` - get one assembly. */
  getAssembly(
    databaseName: string,
    assemblyName: string,
    options: RequestOptions = {}
  ): Promise<USqlAssembly> {
    return this.read<USqlAssembly>(`${ASM}/{assemblyName}`, [databaseName, assemblyName], undefined, options.signal);
  }

  /** `GET /catalog/usql/databases/{databaseName}/credentials` - list credentials. */
  listCredentials(
    databaseName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlCredentialList> {
    return this.read<USqlCredentialList>(CRED, [databaseName], params, options.signal);
  }

  /** `GET /catalog/usql/databases/{databaseName}/credentials/{credentialName}` - get one credential. */
  getCredential(
    databaseName: string,
    credentialName: string,
    options: RequestOptions = {}
  ): Promise<USqlCredential> {
    return this.read<USqlCredential>(
      `${CRED}/{credentialName}`,
      [databaseName, credentialName],
      undefined,
      options.signal
    );
  }

  /** `GET /catalog/usql/databases/{databaseName}/externaldatasources` - list external data sources. */
  listExternalDataSources(
    databaseName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlExternalDataSourceList> {
    return this.read<USqlExternalDataSourceList>(EXT, [databaseName], params, options.signal);
  }

  /** `GET /catalog/usql/databases/{databaseName}/externaldatasources/{externalDataSourceName}`. */
  getExternalDataSource(
    databaseName: string,
    externalDataSourceName: string,
    options: RequestOptions = {}
  ): Promise<USqlExternalDataSource> {
    return this.read<USqlExternalDataSource>(
      `${EXT}/{externalDataSourceName}`,
      [databaseName, externalDataSourceName],
      undefined,
      options.signal
    );
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas` - list schemas. */
  listSchemas(
    databaseName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlSchemaList> {
    return this.read<USqlSchemaList>(SC, [databaseName], params, options.signal);
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}` - get one schema. */
  getSchema(databaseName: string, schemaName: string, options: RequestOptions = {}): Promise<USqlSchema> {
    return this.read<USqlSchema>(SN, [databaseName, schemaName], undefined, options.signal);
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/procedures`. */
  listProcedures(
    databaseName: string,
    schemaName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlProcedureList> {
    return this.read<USqlProcedureList>(PROC, [databaseName, schemaName], params, options.signal);
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/procedures/{procedureName}`. */
  getProcedure(
    databaseName: string,
    schemaName: string,
    procedureName: string,
    options: RequestOptions = {}
  ): Promise<USqlProcedure> {
    return this.read<USqlProcedure>(
      `${PROC}/{procedureName}`,
      [databaseName, schemaName, procedureName],
      undefined,
      options.signal
    );
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables`. */
  listTables(
    databaseName: string,
    schemaName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlTableList> {
    return this.read<USqlTableList>(TABLES, [databaseName, schemaName], params, options.signal);
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}`. */
  getTable(
    databaseName: string,
    schemaName: string,
    tableName: string,
    options: RequestOptions = {}
  ): Promise<USqlTable> {
    return this.read<USqlTable>(TN, [databaseName, schemaName, tableName], undefined, options.signal);
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/partitions`. */
  listTablePartitions(
    databaseName: string,
    schemaName: string,
    tableName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlTablePartitionList> {
    return this.read<USqlTablePartitionList>(
      PART,
      [databaseName, schemaName, tableName],
      params,
      options.signal
    );
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/partitions/{partitionName}`. */
  getTablePartition(
    databaseName: string,
    schemaName: string,
    tableName: string,
    partitionName: string,
    options: RequestOptions = {}
  ): Promise<USqlTablePartition> {
    return this.read<USqlTablePartition>(
      `${PART}/{partitionName}`,
      [databaseName, schemaName, tableName, partitionName],
      undefined,
      options.signal
    );
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/statistics`. */
  listTableStatistics(
    databaseName: string,
    schemaName: string,
    tableName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlTableStatisticsList> {
    return this.read<USqlTableStatisticsList>(
      STAT,
      [databaseName, schemaName, tableName],
      params,
      options.signal
    );
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/statistics/{statisticsName}`. */
  getTableStatistic(
    databaseName: string,
    schemaName: string,
    tableName: string,
    statisticsName: string,
    options: RequestOptions = {}
  ): Promise<USqlTableStatistics> {
    return this.read<USqlTableStatistics>(
      `${STAT}/{statisticsName}`,
      [databaseName, schemaName, tableName, statisticsName],
      undefined,
      options.signal
    );
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tabletypes`. */
  listTableTypes(
    databaseName: string,
    schemaName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlTableTypeList> {
    return this.read<USqlTableTypeList>(TTYPE, [databaseName, schemaName], params, options.signal);
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tabletypes/{tableTypeName}`. */
  getTableType(
    databaseName: string,
    schemaName: string,
    tableTypeName: string,
    options: RequestOptions = {}
  ): Promise<USqlTableType> {
    return this.read<USqlTableType>(
      `${TTYPE}/{tableTypeName}`,
      [databaseName, schemaName, tableTypeName],
      undefined,
      options.signal
    );
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tablevaluedfunctions`. */
  listTableValuedFunctions(
    databaseName: string,
    schemaName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlTableValuedFunctionList> {
    return this.read<USqlTableValuedFunctionList>(TVF, [databaseName, schemaName], params, options.signal);
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tablevaluedfunctions/{tableValuedFunctionName}`. */
  getTableValuedFunction(
    databaseName: string,
    schemaName: string,
    tableValuedFunctionName: string,
    options: RequestOptions = {}
  ): Promise<USqlTableValuedFunction> {
    return this.read<USqlTableValuedFunction>(
      `${TVF}/{tableValuedFunctionName}`,
      [databaseName, schemaName, tableValuedFunctionName],
      undefined,
      options.signal
    );
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/types`. */
  listTypes(
    databaseName: string,
    schemaName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlTypeList> {
    return this.read<USqlTypeList>(`${SN}/types`, [databaseName, schemaName], params, options.signal);
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/views`. */
  listViews(
    databaseName: string,
    schemaName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlViewList> {
    return this.read<USqlViewList>(VIEWS, [databaseName, schemaName], params, options.signal);
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/views/{viewName}`. */
  getView(
    databaseName: string,
    schemaName: string,
    viewName: string,
    options: RequestOptions = {}
  ): Promise<USqlView> {
    return this.read<USqlView>(
      `${VIEWS}/{viewName}`,
      [databaseName, schemaName, viewName],
      undefined,
      options.signal
    );
  }

  /** `DELETE /catalog/usql/databases/{databaseName}/secrets` - delete every secret in a database. */
  async deleteAllSecrets(databaseName: string, options: RequestOptions = {}): Promise<void> {
    await this.write<unknown>("DELETE", `${DN}/secrets`, [databaseName], undefined, options.signal);
  }

  /** `DELETE /catalog/usql/databases/{databaseName}/secrets/{secretName}` - delete one secret. */
  async deleteSecret(databaseName: string, secretName: string, options: RequestOptions = {}): Promise<void> {
    await this.write<unknown>("DELETE", SEC, [databaseName, secretName], undefined, options.signal);
  }

  /** `GET /catalog/usql/databases/{databaseName}/secrets/{secretName}` - get one secret. */
  getSecret(databaseName: string, secretName: string, options: RequestOptions = {}): Promise<USqlSecret> {
    return this.read<USqlSecret>(SEC, [databaseName, secretName], undefined, options.signal);
  }

  /** `PATCH /catalog/usql/databases/{databaseName}/secrets/{secretName}` - modify a secret. */
  updateSecret(
    databaseName: string,
    secretName: string,
    body: CatalogSecretParameters,
    options: RequestOptions = {}
  ): Promise<USqlSecret> {
    return this.write<USqlSecret>("PATCH", SEC, [databaseName, secretName], body, options.signal);
  }

  /** `PUT /catalog/usql/databases/{databaseName}/secrets/{secretName}` - create a secret. */
  createSecret(
    databaseName: string,
    secretName: string,
    body: CatalogSecretParameters,
    options: RequestOptions = {}
  ): Promise<USqlSecret> {
    return this.write<USqlSecret>("PUT", SEC, [databaseName, secretName], body, options.signal);
  }

  private read<T>(
    template: string,
    values: Values,
    params?: ListParams,
    signal?: AbortSignal
  ): Promise<T> {
    return this.send<T>(GET, template, values, params === undefined ? undefined : toQuery(params), undefined, signal);
  }

  private write<T>(
    method: string,
    template: string,
    values: Values,
    body?: unknown,
    signal?: AbortSignal
  ): Promise<T> {
    return this.send<T>(method, template, values, undefined, body, signal);
  }

  private async send<T>(
    method: string,
    template: string,
    values: Values,
    query?: Record<string, QueryValue>,
    body?: unknown,
    signal?: AbortSignal
  ): Promise<T> {
    const path = fill(template, values);
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(body);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, header(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${header(this.token)}`);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? 0) * 1000;
          await sleep(retryAfter > 0 ? Math.min(retryAfter, 2_000) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** Convenience factory mirroring `new CatalogClient(options)`. */
export function createClient(options: ClientOptions = {}): CatalogClient {
  return new CatalogClient(options);
}
