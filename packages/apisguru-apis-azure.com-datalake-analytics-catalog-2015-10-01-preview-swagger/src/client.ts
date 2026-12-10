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

/** 100% of the operations defined in the Data Lake Analytics Catalog OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/catalog/usql/databases", operationId: "Catalog_ListDatabases" },
  { method: "GET", path: "/catalog/usql/databases/{databaseName}", operationId: "Catalog_GetDatabase" },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/assemblies",
    operationId: "Catalog_ListAssemblies",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/assemblies/{assemblyName}",
    operationId: "Catalog_GetAssembly",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/credentials",
    operationId: "Catalog_ListCredentials",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/credentials/{credentialName}",
    operationId: "Catalog_GetCredential",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/externaldatasources",
    operationId: "Catalog_ListExternalDataSources",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/externaldatasources/{externalDataSourceName}",
    operationId: "Catalog_GetExternalDataSource",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/schemas",
    operationId: "Catalog_ListSchemas",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}",
    operationId: "Catalog_GetSchema",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/procedures",
    operationId: "Catalog_ListProcedures",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/procedures/{procedureName}",
    operationId: "Catalog_GetProcedure",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables",
    operationId: "Catalog_ListTables",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}",
    operationId: "Catalog_GetTable",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/partitions",
    operationId: "Catalog_ListTablePartitions",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/partitions/{partitionName}",
    operationId: "Catalog_GetTablePartition",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/statistics",
    operationId: "Catalog_ListTableStatistics",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/statistics/{statisticsName}",
    operationId: "Catalog_GetTableStatistic",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tabletypes",
    operationId: "Catalog_ListTableTypes",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tabletypes/{tableTypeName}",
    operationId: "Catalog_GetTableType",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tablevaluedfunctions",
    operationId: "Catalog_ListTableValuedFunctions",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tablevaluedfunctions/{tableValuedFunctionName}",
    operationId: "Catalog_GetTableValuedFunction",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/types",
    operationId: "Catalog_ListTypes",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/views",
    operationId: "Catalog_ListViews",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/views/{viewName}",
    operationId: "Catalog_GetView",
  },
  {
    method: "DELETE",
    path: "/catalog/usql/databases/{databaseName}/secrets",
    operationId: "Catalog_DeleteAllSecrets",
  },
  {
    method: "DELETE",
    path: "/catalog/usql/databases/{databaseName}/secrets/{secretName}",
    operationId: "Catalog_DeleteSecret",
  },
  {
    method: "GET",
    path: "/catalog/usql/databases/{databaseName}/secrets/{secretName}",
    operationId: "Catalog_GetSecret",
  },
  {
    method: "PATCH",
    path: "/catalog/usql/databases/{databaseName}/secrets/{secretName}",
    operationId: "Catalog_UpdateSecret",
  },
  {
    method: "PUT",
    path: "/catalog/usql/databases/{databaseName}/secrets/{secretName}",
    operationId: "Catalog_CreateSecret",
  },
];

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

const DEFAULT_DNS_SUFFIX = "azuredatalakeanalytics.net";
const DEFAULT_API_VERSION = "2015-10-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
}

function toQuery(params: ListParams | undefined): Record<string, QueryValue> {
  return {
    "$filter": params?.filter,
    "$top": params?.top,
    "$skip": params?.skip,
    "$expand": params?.expand,
    "$select": params?.select,
    "$orderby": params?.orderby,
    "$count": params?.count,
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
      (options.accountName === undefined
        ? `https://${DEFAULT_DNS_SUFFIX}`
        : `https://${options.accountName}.${DEFAULT_DNS_SUFFIX}`);
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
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
    return this.send<USqlDatabaseList>("GET", "/catalog/usql/databases", {
      query: toQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /catalog/usql/databases/{databaseName}` - get one database. */
  getDatabase(databaseName: string, options: RequestOptions = {}): Promise<USqlDatabase> {
    return this.send<USqlDatabase>("GET", fillPath("/catalog/usql/databases/{databaseName}", { databaseName }), {
      signal: options.signal,
    });
  }

  /** `GET /catalog/usql/databases/{databaseName}/assemblies` - list assemblies. */
  listAssemblies(
    databaseName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlAssemblyList> {
    const path = fillPath("/catalog/usql/databases/{databaseName}/assemblies", { databaseName });
    return this.send<USqlAssemblyList>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET /catalog/usql/databases/{databaseName}/assemblies/{assemblyName}` - get one assembly. */
  getAssembly(
    databaseName: string,
    assemblyName: string,
    options: RequestOptions = {}
  ): Promise<USqlAssembly> {
    const path = fillPath("/catalog/usql/databases/{databaseName}/assemblies/{assemblyName}", {
      databaseName,
      assemblyName,
    });
    return this.send<USqlAssembly>("GET", path, { signal: options.signal });
  }

  /** `GET /catalog/usql/databases/{databaseName}/credentials` - list credentials. */
  listCredentials(
    databaseName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlCredentialList> {
    const path = fillPath("/catalog/usql/databases/{databaseName}/credentials", { databaseName });
    return this.send<USqlCredentialList>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET /catalog/usql/databases/{databaseName}/credentials/{credentialName}` - get one credential. */
  getCredential(
    databaseName: string,
    credentialName: string,
    options: RequestOptions = {}
  ): Promise<USqlCredential> {
    const path = fillPath("/catalog/usql/databases/{databaseName}/credentials/{credentialName}", {
      databaseName,
      credentialName,
    });
    return this.send<USqlCredential>("GET", path, { signal: options.signal });
  }

  /** `GET /catalog/usql/databases/{databaseName}/externaldatasources` - list external data sources. */
  listExternalDataSources(
    databaseName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlExternalDataSourceList> {
    const path = fillPath("/catalog/usql/databases/{databaseName}/externaldatasources", { databaseName });
    return this.send<USqlExternalDataSourceList>("GET", path, {
      query: toQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /catalog/usql/databases/{databaseName}/externaldatasources/{externalDataSourceName}`. */
  getExternalDataSource(
    databaseName: string,
    externalDataSourceName: string,
    options: RequestOptions = {}
  ): Promise<USqlExternalDataSource> {
    const path = fillPath(
      "/catalog/usql/databases/{databaseName}/externaldatasources/{externalDataSourceName}",
      { databaseName, externalDataSourceName }
    );
    return this.send<USqlExternalDataSource>("GET", path, { signal: options.signal });
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas` - list schemas. */
  listSchemas(
    databaseName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlSchemaList> {
    const path = fillPath("/catalog/usql/databases/{databaseName}/schemas", { databaseName });
    return this.send<USqlSchemaList>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}` - get one schema. */
  getSchema(databaseName: string, schemaName: string, options: RequestOptions = {}): Promise<USqlSchema> {
    const path = fillPath("/catalog/usql/databases/{databaseName}/schemas/{schemaName}", {
      databaseName,
      schemaName,
    });
    return this.send<USqlSchema>("GET", path, { signal: options.signal });
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/procedures`. */
  listProcedures(
    databaseName: string,
    schemaName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlProcedureList> {
    const path = fillPath("/catalog/usql/databases/{databaseName}/schemas/{schemaName}/procedures", {
      databaseName,
      schemaName,
    });
    return this.send<USqlProcedureList>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/procedures/{procedureName}`. */
  getProcedure(
    databaseName: string,
    schemaName: string,
    procedureName: string,
    options: RequestOptions = {}
  ): Promise<USqlProcedure> {
    const path = fillPath(
      "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/procedures/{procedureName}",
      { databaseName, schemaName, procedureName }
    );
    return this.send<USqlProcedure>("GET", path, { signal: options.signal });
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables`. */
  listTables(
    databaseName: string,
    schemaName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlTableList> {
    const path = fillPath("/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables", {
      databaseName,
      schemaName,
    });
    return this.send<USqlTableList>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}`. */
  getTable(
    databaseName: string,
    schemaName: string,
    tableName: string,
    options: RequestOptions = {}
  ): Promise<USqlTable> {
    const path = fillPath(
      "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}",
      { databaseName, schemaName, tableName }
    );
    return this.send<USqlTable>("GET", path, { signal: options.signal });
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/partitions`. */
  listTablePartitions(
    databaseName: string,
    schemaName: string,
    tableName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlTablePartitionList> {
    const path = fillPath(
      "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/partitions",
      { databaseName, schemaName, tableName }
    );
    return this.send<USqlTablePartitionList>("GET", path, {
      query: toQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/partitions/{partitionName}`. */
  getTablePartition(
    databaseName: string,
    schemaName: string,
    tableName: string,
    partitionName: string,
    options: RequestOptions = {}
  ): Promise<USqlTablePartition> {
    const path = fillPath(
      "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/partitions/{partitionName}",
      { databaseName, schemaName, tableName, partitionName }
    );
    return this.send<USqlTablePartition>("GET", path, { signal: options.signal });
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/statistics`. */
  listTableStatistics(
    databaseName: string,
    schemaName: string,
    tableName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlTableStatisticsList> {
    const path = fillPath(
      "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/statistics",
      { databaseName, schemaName, tableName }
    );
    return this.send<USqlTableStatisticsList>("GET", path, {
      query: toQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/statistics/{statisticsName}`. */
  getTableStatistic(
    databaseName: string,
    schemaName: string,
    tableName: string,
    statisticsName: string,
    options: RequestOptions = {}
  ): Promise<USqlTableStatistics> {
    const path = fillPath(
      "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/statistics/{statisticsName}",
      { databaseName, schemaName, tableName, statisticsName }
    );
    return this.send<USqlTableStatistics>("GET", path, { signal: options.signal });
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tabletypes`. */
  listTableTypes(
    databaseName: string,
    schemaName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlTableTypeList> {
    const path = fillPath("/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tabletypes", {
      databaseName,
      schemaName,
    });
    return this.send<USqlTableTypeList>("GET", path, {
      query: toQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tabletypes/{tableTypeName}`. */
  getTableType(
    databaseName: string,
    schemaName: string,
    tableTypeName: string,
    options: RequestOptions = {}
  ): Promise<USqlTableType> {
    const path = fillPath(
      "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tabletypes/{tableTypeName}",
      { databaseName, schemaName, tableTypeName }
    );
    return this.send<USqlTableType>("GET", path, { signal: options.signal });
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tablevaluedfunctions`. */
  listTableValuedFunctions(
    databaseName: string,
    schemaName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlTableValuedFunctionList> {
    const path = fillPath(
      "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tablevaluedfunctions",
      { databaseName, schemaName }
    );
    return this.send<USqlTableValuedFunctionList>("GET", path, {
      query: toQuery(params),
      signal: options.signal,
    });
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/tablevaluedfunctions/{tableValuedFunctionName}`. */
  getTableValuedFunction(
    databaseName: string,
    schemaName: string,
    tableValuedFunctionName: string,
    options: RequestOptions = {}
  ): Promise<USqlTableValuedFunction> {
    const path = fillPath(
      "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tablevaluedfunctions/{tableValuedFunctionName}",
      { databaseName, schemaName, tableValuedFunctionName }
    );
    return this.send<USqlTableValuedFunction>("GET", path, { signal: options.signal });
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/types`. */
  listTypes(
    databaseName: string,
    schemaName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlTypeList> {
    const path = fillPath("/catalog/usql/databases/{databaseName}/schemas/{schemaName}/types", {
      databaseName,
      schemaName,
    });
    return this.send<USqlTypeList>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/views`. */
  listViews(
    databaseName: string,
    schemaName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<USqlViewList> {
    const path = fillPath("/catalog/usql/databases/{databaseName}/schemas/{schemaName}/views", {
      databaseName,
      schemaName,
    });
    return this.send<USqlViewList>("GET", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET /catalog/usql/databases/{databaseName}/schemas/{schemaName}/views/{viewName}`. */
  getView(
    databaseName: string,
    schemaName: string,
    viewName: string,
    options: RequestOptions = {}
  ): Promise<USqlView> {
    const path = fillPath(
      "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/views/{viewName}",
      { databaseName, schemaName, viewName }
    );
    return this.send<USqlView>("GET", path, { signal: options.signal });
  }

  /** `DELETE /catalog/usql/databases/{databaseName}/secrets` - delete every secret in a database. */
  async deleteAllSecrets(databaseName: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/catalog/usql/databases/{databaseName}/secrets", { databaseName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `DELETE /catalog/usql/databases/{databaseName}/secrets/{secretName}` - delete one secret. */
  async deleteSecret(databaseName: string, secretName: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/catalog/usql/databases/{databaseName}/secrets/{secretName}", {
      databaseName,
      secretName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /catalog/usql/databases/{databaseName}/secrets/{secretName}` - get one secret. */
  getSecret(databaseName: string, secretName: string, options: RequestOptions = {}): Promise<USqlSecret> {
    const path = fillPath("/catalog/usql/databases/{databaseName}/secrets/{secretName}", {
      databaseName,
      secretName,
    });
    return this.send<USqlSecret>("GET", path, { signal: options.signal });
  }

  /** `PATCH /catalog/usql/databases/{databaseName}/secrets/{secretName}` - modify a secret. */
  updateSecret(
    databaseName: string,
    secretName: string,
    body: CatalogSecretParameters,
    options: RequestOptions = {}
  ): Promise<USqlSecret> {
    const path = fillPath("/catalog/usql/databases/{databaseName}/secrets/{secretName}", {
      databaseName,
      secretName,
    });
    return this.send<USqlSecret>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /catalog/usql/databases/{databaseName}/secrets/{secretName}` - create a secret. */
  createSecret(
    databaseName: string,
    secretName: string,
    body: CatalogSecretParameters,
    options: RequestOptions = {}
  ): Promise<USqlSecret> {
    const path = fillPath("/catalog/usql/databases/{databaseName}/secrets/{secretName}", {
      databaseName,
      secretName,
    });
    return this.send<USqlSecret>("PUT", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new CatalogClient(options)`. */
export function createClient(options: ClientOptions = {}): CatalogClient {
  return new CatalogClient(options);
}
