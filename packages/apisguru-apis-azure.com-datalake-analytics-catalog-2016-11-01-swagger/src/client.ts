/**
 * Zero-dependency TypeScript SDK for the Azure Data Lake Analytics catalog
 * service (`apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: ACL_PATH, operationId: "Catalog_ListAcls" },
  { method: "GET", path: DATABASES_PATH, operationId: "Catalog_ListDatabases" },
  { method: "GET", path: DATABASE_PATH, operationId: "Catalog_GetDatabase" },
  { method: "GET", path: `${DATABASE_PATH}/acl`, operationId: "Catalog_ListAclsByDatabase" },
  { method: "GET", path: `${DATABASE_PATH}/assemblies`, operationId: "Catalog_ListAssemblies" },
  {
    method: "GET",
    path: `${DATABASE_PATH}/assemblies/{assemblyName}`,
    operationId: "Catalog_GetAssembly",
  },
  { method: "GET", path: CREDENTIALS_PATH, operationId: "Catalog_ListCredentials" },
  { method: "GET", path: CREDENTIAL_PATH, operationId: "Catalog_GetCredential" },
  { method: "PATCH", path: CREDENTIAL_PATH, operationId: "Catalog_UpdateCredential" },
  { method: "POST", path: CREDENTIAL_PATH, operationId: "Catalog_DeleteCredential" },
  { method: "PUT", path: CREDENTIAL_PATH, operationId: "Catalog_CreateCredential" },
  { method: "GET", path: EXTERNAL_DATA_SOURCES_PATH, operationId: "Catalog_ListExternalDataSources" },
  { method: "GET", path: EXTERNAL_DATA_SOURCE_PATH, operationId: "Catalog_GetExternalDataSource" },
  { method: "GET", path: SCHEMAS_PATH, operationId: "Catalog_ListSchemas" },
  { method: "GET", path: SCHEMA_PATH, operationId: "Catalog_GetSchema" },
  { method: "GET", path: PACKAGES_PATH, operationId: "Catalog_ListPackages" },
  { method: "GET", path: PACKAGE_PATH, operationId: "Catalog_GetPackage" },
  { method: "GET", path: PROCEDURES_PATH, operationId: "Catalog_ListProcedures" },
  { method: "GET", path: PROCEDURE_PATH, operationId: "Catalog_GetProcedure" },
  {
    method: "GET",
    path: `${SCHEMA_PATH}/statistics`,
    operationId: "Catalog_ListTableStatisticsByDatabaseAndSchema",
  },
  { method: "GET", path: TABLES_PATH, operationId: "Catalog_ListTables" },
  { method: "GET", path: TABLE_PATH, operationId: "Catalog_GetTable" },
  { method: "GET", path: TABLE_PARTITIONS_PATH, operationId: "Catalog_ListTablePartitions" },
  { method: "GET", path: TABLE_PARTITION_PATH, operationId: "Catalog_GetTablePartition" },
  {
    method: "GET",
    path: `${TABLE_PARTITION_PATH}/previewrows`,
    operationId: "Catalog_PreviewTablePartition",
  },
  { method: "GET", path: `${TABLE_PATH}/previewrows`, operationId: "Catalog_PreviewTable" },
  { method: "GET", path: TABLE_STATISTICS_PATH, operationId: "Catalog_ListTableStatistics" },
  { method: "GET", path: TABLE_STATISTICS_ITEM_PATH, operationId: "Catalog_GetTableStatistic" },
  { method: "GET", path: `${TABLE_PATH}/tablefragments`, operationId: "Catalog_ListTableFragments" },
  { method: "GET", path: TABLE_TYPES_PATH, operationId: "Catalog_ListTableTypes" },
  { method: "GET", path: TABLE_TYPE_PATH, operationId: "Catalog_GetTableType" },
  { method: "GET", path: TABLE_VALUED_FUNCTIONS_PATH, operationId: "Catalog_ListTableValuedFunctions" },
  {
    method: "GET",
    path: TABLE_VALUED_FUNCTION_PATH,
    operationId: "Catalog_GetTableValuedFunction",
  },
  { method: "GET", path: `${SCHEMA_PATH}/types`, operationId: "Catalog_ListTypes" },
  { method: "GET", path: VIEWS_PATH, operationId: "Catalog_ListViews" },
  { method: "GET", path: VIEW_PATH, operationId: "Catalog_GetView" },
  { method: "DELETE", path: SECRETS_PATH, operationId: "Catalog_DeleteAllSecrets" },
  { method: "DELETE", path: SECRET_PATH, operationId: "Catalog_DeleteSecret" },
  { method: "GET", path: SECRET_PATH, operationId: "Catalog_GetSecret" },
  { method: "PATCH", path: SECRET_PATH, operationId: "Catalog_UpdateSecret" },
  { method: "PUT", path: SECRET_PATH, operationId: "Catalog_CreateSecret" },
  {
    method: "GET",
    path: `${DATABASE_PATH}/statistics`,
    operationId: "Catalog_ListTableStatisticsByDatabase",
  },
  { method: "GET", path: `${DATABASE_PATH}/tables`, operationId: "Catalog_ListTablesByDatabase" },
  {
    method: "GET",
    path: `${DATABASE_PATH}/tablevaluedfunctions`,
    operationId: "Catalog_ListTableValuedFunctionsByDatabase",
  },
  { method: "GET", path: `${DATABASE_PATH}/views`, operationId: "Catalog_ListViewsByDatabase" },
  { method: "POST", path: ACL_PATH, operationId: "Catalog_GrantAcl" },
  { method: "POST", path: ACL_PATH, operationId: "Catalog_RevokeAcl" },
  { method: "POST", path: DATABASE_ACL_PATH, operationId: "Catalog_GrantAclToDatabase" },
  { method: "POST", path: DATABASE_ACL_PATH, operationId: "Catalog_RevokeAclFromDatabase" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated catalog routes. */
export type PathValue = string | number | boolean;

/** OData paging parameters accepted by the list operations. */
export interface ListOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly select?: string;
  readonly orderby?: string;
  readonly count?: boolean;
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

const DEFAULT_BASE_URL = "https://azure.local";
const DEFAULT_API_VERSION = "2016-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json";
const MAX_RESPONSE_BYTES = 8_388_608;
const MAX_PATH_PARAM_LENGTH = 512;
const MAX_BODY_DEPTH = 8;
const MAX_BODY_NODES = 10_000;
const PROTOTYPE_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const CONTROL_OR_SEPARATOR = /[\/\\\u0000-\u001f\u007f]/;
const REDACTED = "[REDACTED]";
const BEARER_PATTERN = /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi;

interface RequestConfig {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
  readonly options: RequestOptions;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (/[\u0000-\u0008\u000a-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function fullyDecode(value: string): string {
  let decoded = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      return decoded;
    }
    if (next === decoded) {
      return decoded;
    }
    decoded = next;
  }
  return decoded;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0 || raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter length out of bounds");
  }
  const decoded = fullyDecode(raw);
  if (decoded === "." || decoded === ".." || decoded.includes("..")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  if (CONTROL_OR_SEPARATOR.test(decoded)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  if (decoded.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter length out of bounds");
  }
  return encodeURIComponent(raw);
}

function assertSafePayload(value: unknown, path = "body"): void {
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
      throw new Error(`Payload too large at ${path}`);
    }
    if (entry.depth > MAX_BODY_DEPTH) {
      throw new Error(`Payload nesting too deep at ${path}`);
    }
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (current instanceof Date) {
      continue;
    }
    for (const key of Object.keys(current as Record<string, unknown>)) {
      if (PROTOTYPE_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected at ${path}.${key}`);
      }
      stack.push({
        value: (current as Record<string, unknown>)[key],
        depth: entry.depth + 1,
      });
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

function listQuery(options: ListOptions): Record<string, QueryValue> {
  return {
    $filter: options.filter,
    $top: options.top,
    $skip: options.skip,
    $select: options.select,
    $orderby: options.orderby,
    $count: options.count,
  };
}

function databaseParams(databaseName: string): Record<string, PathValue> {
  return { databaseName };
}

function schemaParams(databaseName: string, schemaName: string): Record<string, PathValue> {
  return { databaseName, schemaName };
}

function tableParams(
  databaseName: string,
  schemaName: string,
  tableName: string
): Record<string, PathValue> {
  return { databaseName, schemaName, tableName };
}

function redactError(error: unknown, secret: string | undefined): unknown {
  if (error instanceof ApiError) {
    const message = redact(error.message, secret);
    if (message === error.message) {
      return error;
    }
    return new ApiError(message, error.status, error.body);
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
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    if (/[\u0000-\u001f\u007f]/.test(resolved)) {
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

  /** `GET /catalog/usql/acl` — lists ACL entries for the catalog. */
  async catalogListAcls(list: ListOptions = {}, options: RequestOptions = {}): Promise<AclList> {
    return this.request<AclList>("GET", ACL_PATH, { query: listQuery(list), options });
  }

  /** `GET /catalog/usql/databases` — lists databases. */
  async catalogListDatabases(list: ListOptions = {}, options: RequestOptions = {}): Promise<USqlDatabaseList> {
    return this.request<USqlDatabaseList>("GET", DATABASES_PATH, { query: listQuery(list), options });
  }

  /** `GET /catalog/usql/databases/{databaseName}` — gets a database. */
  async catalogGetDatabase(databaseName: string, options: RequestOptions = {}): Promise<USqlDatabase> {
    return this.request<USqlDatabase>("GET", DATABASE_PATH, {
      pathParams: databaseParams(databaseName),
      options,
    });
  }

  /** `GET /catalog/usql/databases/{databaseName}/acl` — lists database ACL entries. */
  async catalogListAclsByDatabase(
    databaseName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<AclList> {
    return this.request<AclList>("GET", `${DATABASE_PATH}/acl`, {
      pathParams: databaseParams(databaseName),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../databases/{databaseName}/assemblies` — lists assemblies. */
  async catalogListAssemblies(
    databaseName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlAssemblyList> {
    return this.request<USqlAssemblyList>("GET", `${DATABASE_PATH}/assemblies`, {
      pathParams: databaseParams(databaseName),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../databases/{databaseName}/assemblies/{assemblyName}` — gets an assembly. */
  async catalogGetAssembly(
    databaseName: string,
    assemblyName: string,
    options: RequestOptions = {}
  ): Promise<USqlAssembly> {
    return this.request<USqlAssembly>("GET", `${DATABASE_PATH}/assemblies/{assemblyName}`, {
      pathParams: { ...databaseParams(databaseName), assemblyName },
      options,
    });
  }

  /** `GET .../databases/{databaseName}/credentials` — lists credentials. */
  async catalogListCredentials(
    databaseName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlCredentialList> {
    return this.request<USqlCredentialList>("GET", CREDENTIALS_PATH, {
      pathParams: databaseParams(databaseName),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../databases/{databaseName}/credentials/{credentialName}` — gets a credential. */
  async catalogGetCredential(
    databaseName: string,
    credentialName: string,
    options: RequestOptions = {}
  ): Promise<USqlCredential> {
    return this.request<USqlCredential>("GET", CREDENTIAL_PATH, {
      pathParams: { ...databaseParams(databaseName), credentialName },
      options,
    });
  }

  /** `PATCH .../credentials/{credentialName}` — updates a credential. */
  async catalogUpdateCredential(
    databaseName: string,
    credentialName: string,
    body: DataLakeAnalyticsCatalogCredentialUpdateParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PATCH", CREDENTIAL_PATH, {
      pathParams: { ...databaseParams(databaseName), credentialName },
      body,
      options,
    });
  }

  /** `POST .../credentials/{credentialName}` — deletes a credential. */
  async catalogDeleteCredential(
    databaseName: string,
    credentialName: string,
    body: DataLakeAnalyticsCatalogCredentialDeleteParameters = {},
    cascade = false,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", CREDENTIAL_PATH, {
      pathParams: { ...databaseParams(databaseName), credentialName },
      query: { cascade },
      body,
      options,
    });
  }

  /** `PUT .../credentials/{credentialName}` — creates a credential. */
  async catalogCreateCredential(
    databaseName: string,
    credentialName: string,
    body: DataLakeAnalyticsCatalogCredentialCreateParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PUT", CREDENTIAL_PATH, {
      pathParams: { ...databaseParams(databaseName), credentialName },
      body,
      options,
    });
  }

  /** `GET .../databases/{databaseName}/externaldatasources` — lists external data sources. */
  async catalogListExternalDataSources(
    databaseName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlExternalDataSourceList> {
    return this.request<USqlExternalDataSourceList>("GET", EXTERNAL_DATA_SOURCES_PATH, {
      pathParams: databaseParams(databaseName),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../externaldatasources/{externalDataSourceName}` — gets an external data source. */
  async catalogGetExternalDataSource(
    databaseName: string,
    externalDataSourceName: string,
    options: RequestOptions = {}
  ): Promise<USqlExternalDataSource> {
    return this.request<USqlExternalDataSource>("GET", EXTERNAL_DATA_SOURCE_PATH, {
      pathParams: { ...databaseParams(databaseName), externalDataSourceName },
      options,
    });
  }

  /** `GET .../databases/{databaseName}/schemas` — lists schemas. */
  async catalogListSchemas(
    databaseName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlSchemaList> {
    return this.request<USqlSchemaList>("GET", SCHEMAS_PATH, {
      pathParams: databaseParams(databaseName),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../databases/{databaseName}/schemas/{schemaName}` — gets a schema. */
  async catalogGetSchema(
    databaseName: string,
    schemaName: string,
    options: RequestOptions = {}
  ): Promise<USqlSchema> {
    return this.request<USqlSchema>("GET", SCHEMA_PATH, {
      pathParams: schemaParams(databaseName, schemaName),
      options,
    });
  }

  /** `GET .../schemas/{schemaName}/packages` — lists packages. */
  async catalogListPackages(
    databaseName: string,
    schemaName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlPackageList> {
    return this.request<USqlPackageList>("GET", PACKAGES_PATH, {
      pathParams: schemaParams(databaseName, schemaName),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../schemas/{schemaName}/packages/{packageName}` — gets a package. */
  async catalogGetPackage(
    databaseName: string,
    schemaName: string,
    packageName: string,
    options: RequestOptions = {}
  ): Promise<USqlPackage> {
    return this.request<USqlPackage>("GET", PACKAGE_PATH, {
      pathParams: { ...schemaParams(databaseName, schemaName), packageName },
      options,
    });
  }

  /** `GET .../schemas/{schemaName}/procedures` — lists procedures. */
  async catalogListProcedures(
    databaseName: string,
    schemaName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlProcedureList> {
    return this.request<USqlProcedureList>("GET", PROCEDURES_PATH, {
      pathParams: schemaParams(databaseName, schemaName),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../schemas/{schemaName}/procedures/{procedureName}` — gets a procedure. */
  async catalogGetProcedure(
    databaseName: string,
    schemaName: string,
    procedureName: string,
    options: RequestOptions = {}
  ): Promise<USqlProcedure> {
    return this.request<USqlProcedure>("GET", PROCEDURE_PATH, {
      pathParams: { ...schemaParams(databaseName, schemaName), procedureName },
      options,
    });
  }

  /** `GET .../schemas/{schemaName}/statistics` — lists statistics for a schema. */
  async catalogListTableStatisticsByDatabaseAndSchema(
    databaseName: string,
    schemaName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlTableStatisticsList> {
    return this.request<USqlTableStatisticsList>("GET", `${SCHEMA_PATH}/statistics`, {
      pathParams: schemaParams(databaseName, schemaName),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../schemas/{schemaName}/tables` — lists tables. */
  async catalogListTables(
    databaseName: string,
    schemaName: string,
    list: TableListOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlTableList> {
    return this.request<USqlTableList>("GET", TABLES_PATH, {
      pathParams: schemaParams(databaseName, schemaName),
      query: { ...listQuery(list), basic: list.basic },
      options,
    });
  }

  /** `GET .../schemas/{schemaName}/tables/{tableName}` — gets a table. */
  async catalogGetTable(
    databaseName: string,
    schemaName: string,
    tableName: string,
    options: RequestOptions = {}
  ): Promise<USqlTable> {
    return this.request<USqlTable>("GET", TABLE_PATH, {
      pathParams: tableParams(databaseName, schemaName, tableName),
      options,
    });
  }

  /** `GET .../tables/{tableName}/partitions` — lists table partitions. */
  async catalogListTablePartitions(
    databaseName: string,
    schemaName: string,
    tableName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlTablePartitionList> {
    return this.request<USqlTablePartitionList>("GET", TABLE_PARTITIONS_PATH, {
      pathParams: tableParams(databaseName, schemaName, tableName),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../partitions/{partitionName}` — gets a table partition. */
  async catalogGetTablePartition(
    databaseName: string,
    schemaName: string,
    tableName: string,
    partitionName: string,
    options: RequestOptions = {}
  ): Promise<USqlTablePartition> {
    return this.request<USqlTablePartition>("GET", TABLE_PARTITION_PATH, {
      pathParams: { ...tableParams(databaseName, schemaName, tableName), partitionName },
      options,
    });
  }

  /** `GET .../partitions/{partitionName}/previewrows` — previews partition rows. */
  async catalogPreviewTablePartition(
    databaseName: string,
    schemaName: string,
    tableName: string,
    partitionName: string,
    preview: PreviewOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlTablePreview> {
    return this.request<USqlTablePreview>("GET", `${TABLE_PARTITION_PATH}/previewrows`, {
      pathParams: { ...tableParams(databaseName, schemaName, tableName), partitionName },
      query: { maxRows: preview.maxRows, maxColumns: preview.maxColumns },
      options,
    });
  }

  /** `GET .../tables/{tableName}/previewrows` — previews table rows. */
  async catalogPreviewTable(
    databaseName: string,
    schemaName: string,
    tableName: string,
    preview: PreviewOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlTablePreview> {
    return this.request<USqlTablePreview>("GET", `${TABLE_PATH}/previewrows`, {
      pathParams: tableParams(databaseName, schemaName, tableName),
      query: { maxRows: preview.maxRows, maxColumns: preview.maxColumns },
      options,
    });
  }

  /** `GET .../tables/{tableName}/statistics` — lists table statistics. */
  async catalogListTableStatistics(
    databaseName: string,
    schemaName: string,
    tableName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlTableStatisticsList> {
    return this.request<USqlTableStatisticsList>("GET", TABLE_STATISTICS_PATH, {
      pathParams: tableParams(databaseName, schemaName, tableName),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../statistics/{statisticsName}` — gets table statistics. */
  async catalogGetTableStatistic(
    databaseName: string,
    schemaName: string,
    tableName: string,
    statisticsName: string,
    options: RequestOptions = {}
  ): Promise<USqlTableStatistics> {
    return this.request<USqlTableStatistics>("GET", TABLE_STATISTICS_ITEM_PATH, {
      pathParams: { ...tableParams(databaseName, schemaName, tableName), statisticsName },
      options,
    });
  }

  /** `GET .../tables/{tableName}/tablefragments` — lists table fragments. */
  async catalogListTableFragments(
    databaseName: string,
    schemaName: string,
    tableName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlTableFragmentList> {
    return this.request<USqlTableFragmentList>("GET", `${TABLE_PATH}/tablefragments`, {
      pathParams: tableParams(databaseName, schemaName, tableName),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../schemas/{schemaName}/tabletypes` — lists table types. */
  async catalogListTableTypes(
    databaseName: string,
    schemaName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlTableTypeList> {
    return this.request<USqlTableTypeList>("GET", TABLE_TYPES_PATH, {
      pathParams: schemaParams(databaseName, schemaName),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../tabletypes/{tableTypeName}` — gets a table type. */
  async catalogGetTableType(
    databaseName: string,
    schemaName: string,
    tableTypeName: string,
    options: RequestOptions = {}
  ): Promise<USqlTableType> {
    return this.request<USqlTableType>("GET", TABLE_TYPE_PATH, {
      pathParams: { ...schemaParams(databaseName, schemaName), tableTypeName },
      options,
    });
  }

  /** `GET .../schemas/{schemaName}/tablevaluedfunctions` — lists table valued functions. */
  async catalogListTableValuedFunctions(
    databaseName: string,
    schemaName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlTableValuedFunctionList> {
    return this.request<USqlTableValuedFunctionList>("GET", TABLE_VALUED_FUNCTIONS_PATH, {
      pathParams: schemaParams(databaseName, schemaName),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../tablevaluedfunctions/{tableValuedFunctionName}` — gets a table valued function. */
  async catalogGetTableValuedFunction(
    databaseName: string,
    schemaName: string,
    tableValuedFunctionName: string,
    options: RequestOptions = {}
  ): Promise<USqlTableValuedFunction> {
    return this.request<USqlTableValuedFunction>("GET", TABLE_VALUED_FUNCTION_PATH, {
      pathParams: { ...schemaParams(databaseName, schemaName), tableValuedFunctionName },
      options,
    });
  }

  /** `GET .../schemas/{schemaName}/types` — lists types. */
  async catalogListTypes(
    databaseName: string,
    schemaName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlTypeList> {
    return this.request<USqlTypeList>("GET", `${SCHEMA_PATH}/types`, {
      pathParams: schemaParams(databaseName, schemaName),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../schemas/{schemaName}/views` — lists views. */
  async catalogListViews(
    databaseName: string,
    schemaName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlViewList> {
    return this.request<USqlViewList>("GET", VIEWS_PATH, {
      pathParams: schemaParams(databaseName, schemaName),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../schemas/{schemaName}/views/{viewName}` — gets a view. */
  async catalogGetView(
    databaseName: string,
    schemaName: string,
    viewName: string,
    options: RequestOptions = {}
  ): Promise<USqlView> {
    return this.request<USqlView>("GET", VIEW_PATH, {
      pathParams: { ...schemaParams(databaseName, schemaName), viewName },
      options,
    });
  }

  /** `DELETE .../databases/{databaseName}/secrets` — deletes all secrets (deprecated). */
  async catalogDeleteAllSecrets(databaseName: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", SECRETS_PATH, {
      pathParams: databaseParams(databaseName),
      options,
    });
  }

  /** `DELETE .../databases/{databaseName}/secrets/{secretName}` — deletes a secret (deprecated). */
  async catalogDeleteSecret(
    databaseName: string,
    secretName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", SECRET_PATH, {
      pathParams: { ...databaseParams(databaseName), secretName },
      options,
    });
  }

  /** `GET .../databases/{databaseName}/secrets/{secretName}` — gets a secret (deprecated). */
  async catalogGetSecret(
    databaseName: string,
    secretName: string,
    options: RequestOptions = {}
  ): Promise<USqlSecret> {
    return this.request<USqlSecret>("GET", SECRET_PATH, {
      pathParams: { ...databaseParams(databaseName), secretName },
      options,
    });
  }

  /** `PATCH .../databases/{databaseName}/secrets/{secretName}` — updates a secret (deprecated). */
  async catalogUpdateSecret(
    databaseName: string,
    secretName: string,
    body: DataLakeAnalyticsCatalogSecretCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PATCH", SECRET_PATH, {
      pathParams: { ...databaseParams(databaseName), secretName },
      body,
      options,
    });
  }

  /** `PUT .../databases/{databaseName}/secrets/{secretName}` — creates a secret (deprecated). */
  async catalogCreateSecret(
    databaseName: string,
    secretName: string,
    body: DataLakeAnalyticsCatalogSecretCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PUT", SECRET_PATH, {
      pathParams: { ...databaseParams(databaseName), secretName },
      body,
      options,
    });
  }

  /** `GET .../databases/{databaseName}/statistics` — lists statistics for a database. */
  async catalogListTableStatisticsByDatabase(
    databaseName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlTableStatisticsList> {
    return this.request<USqlTableStatisticsList>("GET", `${DATABASE_PATH}/statistics`, {
      pathParams: databaseParams(databaseName),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../databases/{databaseName}/tables` — lists tables for a database. */
  async catalogListTablesByDatabase(
    databaseName: string,
    list: TableListOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlTableList> {
    return this.request<USqlTableList>("GET", `${DATABASE_PATH}/tables`, {
      pathParams: databaseParams(databaseName),
      query: { ...listQuery(list), basic: list.basic },
      options,
    });
  }

  /** `GET .../databases/{databaseName}/tablevaluedfunctions` — lists TVFs for a database. */
  async catalogListTableValuedFunctionsByDatabase(
    databaseName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlTableValuedFunctionList> {
    return this.request<USqlTableValuedFunctionList>("GET", `${DATABASE_PATH}/tablevaluedfunctions`, {
      pathParams: databaseParams(databaseName),
      query: listQuery(list),
      options,
    });
  }

  /** `GET .../databases/{databaseName}/views` — lists views for a database. */
  async catalogListViewsByDatabase(
    databaseName: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<USqlViewList> {
    return this.request<USqlViewList>("GET", `${DATABASE_PATH}/views`, {
      pathParams: databaseParams(databaseName),
      query: listQuery(list),
      options,
    });
  }

  /** `POST /catalog/usql/acl?op=GRANTACE` — grants an ACL entry. */
  async catalogGrantAcl(body: AclCreateOrUpdateParameters, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", ACL_PATH, {
      query: { op: "GRANTACE" },
      body,
      options,
    });
  }

  /** `POST /catalog/usql/acl?op=REVOKEACE` — revokes an ACL entry. */
  async catalogRevokeAcl(body: AclDeleteParameters, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", ACL_PATH, {
      query: { op: "REVOKEACE" },
      body,
      options,
    });
  }

  /** `POST .../databases/{databaseName}/acl?op=GRANTACE` — grants a database ACL entry. */
  async catalogGrantAclToDatabase(
    databaseName: string,
    body: AclCreateOrUpdateParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", DATABASE_ACL_PATH, {
      pathParams: databaseParams(databaseName),
      query: { op: "GRANTACE" },
      body,
      options,
    });
  }

  /** `POST .../databases/{databaseName}/acl?op=REVOKEACE` — revokes a database ACL entry. */
  async catalogRevokeAclFromDatabase(
    databaseName: string,
    body: AclDeleteParameters,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("POST", DATABASE_ACL_PATH, {
      pathParams: databaseParams(databaseName),
      query: { op: "REVOKEACE" },
      body,
      options,
    });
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
