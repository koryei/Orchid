/**
 * Zero-dependency TypeScript SDK for the Azure Data Lake Analytics Catalog API.
 * Web Standards only (`fetch`, `URL`, `Headers`, `AbortController`); every
 * caller-supplied value is validated by `./security` before it goes on the wire.
 * Every operation is one row of a table and one generated prototype method, so
 * the minified bundle stays small while the typed surface stays complete.
 */
import { ABORTED, aborted, backoff } from "./abort";
import {
  MAX_DEPTH,
  assertAccountName,
  assertBaseUrl,
  assertHeaderName,
  assertHeaderValue,
  assertPathSegment,
  assertSafeKeys,
  assertSafePath,
  truncate,
} from "./security";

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

/** One catalog operation: path template and OpenAPI operationId. */
type Row = readonly [string, string];

/** Every operation of the catalog, in OpenAPI document order. */
const ROWS: readonly Row[] = [
  [D, "Catalog_ListDatabases"],
  [DN, "Catalog_GetDatabase"],
  [ASM, "Catalog_ListAssemblies"],
  [`${ASM}/{assemblyName}`, "Catalog_GetAssembly"],
  [CRED, "Catalog_ListCredentials"],
  [`${CRED}/{credentialName}`, "Catalog_GetCredential"],
  [EXT, "Catalog_ListExternalDataSources"],
  [`${EXT}/{externalDataSourceName}`, "Catalog_GetExternalDataSource"],
  [SC, "Catalog_ListSchemas"],
  [SN, "Catalog_GetSchema"],
  [PROC, "Catalog_ListProcedures"],
  [`${PROC}/{procedureName}`, "Catalog_GetProcedure"],
  [TABLES, "Catalog_ListTables"],
  [TN, "Catalog_GetTable"],
  [PART, "Catalog_ListTablePartitions"],
  [`${PART}/{partitionName}`, "Catalog_GetTablePartition"],
  [STAT, "Catalog_ListTableStatistics"],
  [`${STAT}/{statisticsName}`, "Catalog_GetTableStatistic"],
  [TTYPE, "Catalog_ListTableTypes"],
  [`${TTYPE}/{tableTypeName}`, "Catalog_GetTableType"],
  [TVF, "Catalog_ListTableValuedFunctions"],
  [`${TVF}/{tableValuedFunctionName}`, "Catalog_GetTableValuedFunction"],
  [`${SN}/types`, "Catalog_ListTypes"],
  [VIEWS, "Catalog_ListViews"],
  [`${VIEWS}/{viewName}`, "Catalog_GetView"],
  [`${DN}/secrets`, "Catalog_DeleteAllSecrets"],
  [SEC, "Catalog_DeleteSecret"],
  [SEC, "Catalog_GetSecret"],
  [SEC, "Catalog_UpdateSecret"],
  [SEC, "Catalog_CreateSecret"],
];

/** HTTP verb of an operation, derived from its operationId. */
function verb(op: string): string {
  return op.includes("Delete") ? "DELETE" : op.includes("Update") ? "PATCH" : op.includes("Create") ? "PUT" : "GET";
}

/** 100% of the operations defined in the Data Lake Analytics Catalog OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([path, operationId]) => ({
  method: verb(operationId),
  path,
  operationId,
}));

export interface CatalogItem {
  readonly computeAccountName?: string;
  readonly version?: string;
}

export interface CatalogItemList {
  readonly count?: number;
  readonly nextLink?: string;
}

export interface CatalogList<T> extends CatalogItemList {
  readonly value?: readonly T[];
}

export interface DdlName {
  readonly firstPart?: string;
  readonly secondPart?: string;
  readonly server?: string;
  readonly thirdPart?: string;
}

export interface EntityId {
  readonly name?: DdlName;
  readonly version?: string;
}

export interface ExternalTable {
  readonly dataSource?: EntityId;
  readonly tableName?: string;
}

export interface TypeFieldInfo {
  readonly name?: string;
  readonly type?: string;
}

export interface USqlDirectedColumn {
  readonly descending?: boolean;
  readonly name?: string;
}

export interface USqlDistributionInfo {
  readonly count?: number;
  readonly dynamicCount?: number;
  readonly keys?: readonly USqlDirectedColumn[];
  readonly type?: number;
}

export type USqlAssemblyFileType = "Assembly" | "Resource";

export interface USqlAssemblyFileInfo {
  readonly contentPath?: string;
  readonly originalPath?: string;
  readonly type?: USqlAssemblyFileType;
}

export interface USqlAssemblyDependencyInfo {
  readonly entityId?: EntityId;
}

export interface USqlAssembly extends CatalogItem {
  readonly assemblyName?: string;
  readonly clrName?: string;
  readonly databaseName?: string;
  readonly dependencies?: readonly USqlAssemblyDependencyInfo[];
  readonly files?: readonly USqlAssemblyFileInfo[];
  readonly isUserDefined?: boolean;
  readonly isVisible?: boolean;
}

export interface USqlAssemblyClr extends CatalogItem {
  readonly assemblyClrName?: string;
  readonly clrName?: string;
  readonly databaseName?: string;
}

export interface USqlCredential extends CatalogItem {
  readonly credentialName?: string;
  readonly databaseName?: string;
  readonly identity?: string;
  readonly userName?: string;
}

export interface USqlDatabase extends CatalogItem {
  readonly databaseName?: string;
}

export interface USqlExternalDataSource extends CatalogItem {
  readonly databaseName?: string;
  readonly externalDataSourceName?: string;
  readonly provider?: string;
  readonly providerString?: string;
  readonly pushdownTypes?: readonly string[];
}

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

export interface USqlProcedure extends CatalogItem {
  readonly databaseName?: string;
  readonly definition?: string;
  readonly procName?: string;
  readonly schemaName?: string;
}

export interface USqlSchema extends CatalogItem {
  readonly databaseName?: string;
  readonly schemaName?: string;
}

export interface USqlSecret extends CatalogItem {
  readonly creationTime?: string;
  readonly databaseName?: string;
  readonly password?: string;
  readonly secretName?: string;
  readonly uri?: string;
}

export interface USqlTableColumn {
  readonly name?: string;
  readonly type?: string;
}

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

export interface USqlTablePartition extends CatalogItem {
  readonly createDate?: string;
  readonly databaseName?: string;
  readonly indexId?: number;
  readonly label?: readonly string[];
  readonly parentName?: DdlName;
  readonly partitionName?: string;
  readonly schemaName?: string;
}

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

export interface USqlTableType extends USqlType {
  readonly columns?: readonly TypeFieldInfo[];
}

export interface USqlTableValuedFunction extends CatalogItem {
  readonly databaseName?: string;
  readonly definition?: string;
  readonly schemaName?: string;
  readonly tvfName?: string;
}

export interface USqlView extends CatalogItem {
  readonly databaseName?: string;
  readonly definition?: string;
  readonly schemaName?: string;
  readonly viewName?: string;
}

export type USqlDatabaseList = CatalogList<USqlDatabase>;
export type USqlAssemblyList = CatalogList<USqlAssemblyClr>;
export type USqlCredentialList = CatalogList<USqlCredential>;
export type USqlExternalDataSourceList = CatalogList<USqlExternalDataSource>;
export type USqlSchemaList = CatalogList<USqlSchema>;
export type USqlProcedureList = CatalogList<USqlProcedure>;
export type USqlTableList = CatalogList<USqlTable>;
export type USqlTablePartitionList = CatalogList<USqlTablePartition>;
export type USqlTableStatisticsList = CatalogList<USqlTableStatistics>;
export type USqlTableTypeList = CatalogList<USqlTableType>;
export type USqlTableValuedFunctionList = CatalogList<USqlTableValuedFunction>;
export type USqlTypeList = CatalogList<USqlType>;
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

/** Supplies an OAuth2 access token, possibly refreshing it. */
export type TokenProvider = () => Promise<string>;

/** Constructor options for {@link CatalogClient}. */
export interface ClientOptions {
  baseUrl?: string;
  accountName?: string;
  apiVersion?: string;
  token?: string;
  tokenProvider?: TokenProvider;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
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

/** Typed surface of {@link CatalogClient}, one method per OpenAPI operation. */
export interface CatalogClient {
  listDatabases(params?: ListParams, options?: RequestOptions): Promise<USqlDatabaseList>;
  getDatabase(databaseName: string, options?: RequestOptions): Promise<USqlDatabase>;
  listAssemblies(databaseName: string, params?: ListParams, options?: RequestOptions): Promise<USqlAssemblyList>;
  getAssembly(databaseName: string, assemblyName: string, options?: RequestOptions): Promise<USqlAssembly>;
  listCredentials(databaseName: string, params?: ListParams, options?: RequestOptions): Promise<USqlCredentialList>;
  getCredential(databaseName: string, credentialName: string, options?: RequestOptions): Promise<USqlCredential>;
  listExternalDataSources(
    databaseName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<USqlExternalDataSourceList>;
  getExternalDataSource(
    databaseName: string,
    externalDataSourceName: string,
    options?: RequestOptions
  ): Promise<USqlExternalDataSource>;
  listSchemas(databaseName: string, params?: ListParams, options?: RequestOptions): Promise<USqlSchemaList>;
  getSchema(databaseName: string, schemaName: string, options?: RequestOptions): Promise<USqlSchema>;
  listProcedures(
    databaseName: string,
    schemaName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<USqlProcedureList>;
  getProcedure(
    databaseName: string,
    schemaName: string,
    procedureName: string,
    options?: RequestOptions
  ): Promise<USqlProcedure>;
  listTables(databaseName: string, schemaName: string, params?: ListParams, options?: RequestOptions): Promise<USqlTableList>;
  getTable(databaseName: string, schemaName: string, tableName: string, options?: RequestOptions): Promise<USqlTable>;
  listTablePartitions(
    databaseName: string,
    schemaName: string,
    tableName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<USqlTablePartitionList>;
  getTablePartition(
    databaseName: string,
    schemaName: string,
    tableName: string,
    partitionName: string,
    options?: RequestOptions
  ): Promise<USqlTablePartition>;
  listTableStatistics(
    databaseName: string,
    schemaName: string,
    tableName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<USqlTableStatisticsList>;
  getTableStatistic(
    databaseName: string,
    schemaName: string,
    tableName: string,
    statisticsName: string,
    options?: RequestOptions
  ): Promise<USqlTableStatistics>;
  listTableTypes(
    databaseName: string,
    schemaName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<USqlTableTypeList>;
  getTableType(
    databaseName: string,
    schemaName: string,
    tableTypeName: string,
    options?: RequestOptions
  ): Promise<USqlTableType>;
  listTableValuedFunctions(
    databaseName: string,
    schemaName: string,
    params?: ListParams,
    options?: RequestOptions
  ): Promise<USqlTableValuedFunctionList>;
  getTableValuedFunction(
    databaseName: string,
    schemaName: string,
    tableValuedFunctionName: string,
    options?: RequestOptions
  ): Promise<USqlTableValuedFunction>;
  listTypes(databaseName: string, schemaName: string, params?: ListParams, options?: RequestOptions): Promise<USqlTypeList>;
  listViews(databaseName: string, schemaName: string, params?: ListParams, options?: RequestOptions): Promise<USqlViewList>;
  getView(
    databaseName: string,
    schemaName: string,
    viewName: string,
    options?: RequestOptions
  ): Promise<USqlView>;
  deleteAllSecrets(databaseName: string, options?: RequestOptions): Promise<void>;
  deleteSecret(databaseName: string, secretName: string, options?: RequestOptions): Promise<void>;
  getSecret(databaseName: string, secretName: string, options?: RequestOptions): Promise<USqlSecret>;
  updateSecret(
    databaseName: string,
    secretName: string,
    body: CatalogSecretParameters,
    options?: RequestOptions
  ): Promise<USqlSecret>;
  createSecret(
    databaseName: string,
    secretName: string,
    body: CatalogSecretParameters,
    options?: RequestOptions
  ): Promise<USqlSecret>;
}

const SUFFIX = "azuredatalakeanalytics.net";
const VERSION = "2015-10-01-preview";
const CONTROL = /[\u0000-\u001f\u007f]/;
const MAX_RESPONSE_CHARS = 8 * 1024 * 1024;
const MAX_QUERY_CHARS = 4096;
const RETRY_AFTER_CAP_MS = 2000;
const REDACTED = "[REDACTED]";

/** Maximum nesting depth accepted for request bodies and MCP tool inputs. */
export const MAX_INPUT_DEPTH: number = MAX_DEPTH;

/** Path parameter values, in template order. */
type Values = readonly (string | undefined)[];

function num(value: number | undefined, fallback: number, name: string, min: number): number {
  if (value === undefined) return fallback;
  if (!Number.isFinite(value) || value < min) throw new Error(`Invalid ${name}`);
  return value;
}

/** Fill a path template, validating and percent-encoding every segment. */
function fill(template: string, values: Values): string {
  let index = 0;
  return assertSafePath(
    template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = assertPathSegment(key, values[index]);
      index += 1;
      return encodeURIComponent(value);
    })
  );
}

function queryValue(key: string, value: string): string {
  if (value.length > MAX_QUERY_CHARS) throw new Error(`Query parameter too long: ${key}`);
  if (CONTROL.test(value)) throw new Error(`Invalid control character in query parameter: ${key}`);
  return value;
}

function paging(key: string, value: number | undefined): number | undefined {
  if (value === undefined) return undefined;
  if (!Number.isSafeInteger(value) || value < 0) throw new Error(`Invalid paging value for ${key}`);
  return value;
}

/** OData list parameter names and the `ListParams` field each one maps to. */
const ODATA: readonly (readonly [string, keyof ListParams])[] = [
  ["$filter", "filter"],
  ["$expand", "expand"],
  ["$select", "select"],
  ["$orderby", "orderby"],
];

/** Map OData list params onto their `$`-prefixed query names, dropping empties. */
function toQuery(params: ListParams = {}): Record<string, QueryValue> {
  assertSafeKeys(params);
  const out: Record<string, QueryValue> = {};
  for (const [key, field] of ODATA) {
    const value = params[field];
    if (typeof value === "string" && value !== "") out[key] = queryValue(key, value);
  }
  out.$top = paging("$top", params.top);
  out.$skip = paging("$skip", params.skip);
  out.$count = params.count;
  return out;
}

/** Parse a response body with a size cap, never trusting its shape. */
function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) return undefined;
  if (text.length > MAX_RESPONSE_CHARS) throw new ApiError("Response body too large", ok ? 200 : 0, undefined);
  try {
    return JSON.parse(text);
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, text.slice(0, 512));
    return text.slice(0, 512);
  }
}

/** Remove credentials from any text that can reach a log or an error message. */
function redact(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length > 0) out = out.split(secret).join(REDACTED);
  }
  out = out.replace(/(Bearer\s+)[^\s"',;]+/gi, `$1${REDACTED}`);
  out = out.replace(/("(?:password|token|access_token|refresh_token|secret)"\s*:\s*)"[^"]*"/gi, `$1"${REDACTED}"`);
  return truncate(out, 500);
}

function secretBody(body: CatalogSecretParameters): CatalogSecretParameters {
  assertSafeKeys(body);
  if (typeof body.password !== "string" || body.password.length === 0) throw new Error("Missing secret password");
  if (body.uri !== undefined && typeof body.uri !== "string") throw new Error("Invalid secret uri");
  return { password: body.password, uri: body.uri };
}

function signalOf(value: unknown): AbortSignal | undefined {
  return typeof value === "object" && value !== null ? (value as RequestOptions).signal : undefined;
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
  private readonly headers: Readonly<Record<string, string>>;
  private readonly provider: TokenProvider | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private tokenValue: string | undefined;
  private pendingRefresh: Promise<void> | undefined;

  constructor(options: ClientOptions = {}) {
    const account = options.accountName === undefined ? undefined : assertAccountName(options.accountName);
    const rawBase = options.baseUrl ?? (account === undefined ? `https://${SUFFIX}` : `https://${account}.${SUFFIX}`);
    this.baseUrl = assertBaseUrl(rawBase).href.replace(/\/$/, "");
    this.apiVersion = queryValue("api-version", options.apiVersion ?? VERSION);
    this.tokenValue = options.token === undefined ? undefined : assertHeaderValue(options.token);
    this.provider = options.tokenProvider;
    const sanitized: Record<string, string> = {};
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      sanitized[assertHeaderName(key)] = assertHeaderValue(value);
    }
    this.headers = Object.freeze(sanitized);
    this.timeoutMs = num(options.timeoutMs, 15_000, "timeoutMs", 1);
    this.maxRetries = num(options.maxRetries, 2, "maxRetries", 0);
    this.baseDelayMs = num(options.baseDelayMs, 50, "baseDelayMs", 0);
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = assertBaseUrl(this.baseUrl);
    const url = new URL(base.href);
    url.pathname = `${base.pathname.replace(/\/$/, "")}${assertSafePath(path)}`;
    url.hash = "";
    if (!/^https?:$/.test(url.protocol)) throw new Error(`Unsupported protocol: ${url.protocol}`);
    if (url.origin !== base.origin || url.host !== base.host) throw new Error("URL origin mismatch (SSRF blocked)");
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Dispatch one table row from the positional arguments of its method. */
  dispatch(row: number, args: readonly unknown[]): Promise<unknown> {
    const [template, op] = ROWS[row]!;
    const values: string[] = [];
    let index = 0;
    while (typeof args[index] === "string") {
      values.push(args[index] as string);
      index += 1;
    }
    const rest = args.slice(index);
    const path = fill(template, values);
    const method = verb(op);
    if (op.startsWith("Catalog_List")) {
      return this.send(method, path, toQuery((rest[0] as ListParams | undefined) ?? {}), undefined, signalOf(rest[1]));
    }
    if (method === "PUT" || method === "PATCH") {
      return this.send(method, path, undefined, secretBody(rest[0] as CatalogSecretParameters), signalOf(rest[1]));
    }
    return this.send(method, path, undefined, undefined, signalOf(rest[0]));
  }

  /** Resolve the current token, coalescing concurrent refreshes into one call. */
  private async currentToken(): Promise<string | undefined> {
    if (this.provider === undefined) return this.tokenValue;
    if (this.tokenValue !== undefined) return this.tokenValue;
    if (this.pendingRefresh === undefined) {
      this.pendingRefresh = this.provider()
        .then((value) => {
          this.tokenValue = assertHeaderValue(value);
        })
        .finally(() => {
          this.pendingRefresh = undefined;
        });
    }
    await this.pendingRefresh;
    return this.tokenValue;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<unknown> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const secrets: readonly (string | undefined)[] = [this.tokenValue];

    for (let attempt = 0; ; attempt += 1) {
      if (aborted(signal)) throw new Error(ABORTED);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
      try {
        const token = await this.currentToken();
        const headers = new Headers(this.headers);
        headers.set("Accept", "application/json");
        if (payload !== undefined) headers.set("Content-Type", "application/json");
        if (token !== undefined) headers.set("Authorization", `Bearer ${assertHeaderValue(token)}`);

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) return parsed;
        const status = response.status;
        const retryable = status === 429 || (status > 501 && status < 505);
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? 0) * 1000;
          const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : this.baseDelayMs * (attempt + 1);
          await backoff(Math.min(wait, RETRY_AFTER_CAP_MS), signal);
          continue;
        }
        throw new ApiError(`HTTP ${status} for ${method} ${redact(path, secrets)}`, status, parsed);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (aborted(signal)) throw new Error(ABORTED);
        if (attempt < this.maxRetries) {
          await backoff(this.baseDelayMs * (attempt + 1), signal);
          continue;
        }
        throw new Error(redact(error instanceof Error ? error.message : "Request failed", secrets));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
    }
  }
}

const proto = CatalogClient.prototype as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
ROWS.forEach(([, op], row) => {
  const name = op.slice(8);
  proto[name[0]!.toLowerCase() + name.slice(1)] = function (this: CatalogClient, ...args: unknown[]) {
    return this.dispatch(row, args);
  };
});

/** Convenience factory mirroring `new CatalogClient(options)`. */
export function createClient(options: ClientOptions = {}): CatalogClient {
  return new CatalogClient(options);
}
