/**
 * Zero-dependency TypeScript SDK for Amazon Honeycode (2020-03-01).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation of the OpenAPI document is exposed as a typed method and listed in
 * {@link SDK_ENDPOINTS}. Hostile input is neutralised before it reaches the wire
 * by the helpers imported from `./security`.
 */

import {
  assertNoPrototypePollution,
  assertNoScheme,
  assertNoTraversal,
  assertPayloadBudget,
  assertSafeNumber,
  redactSecrets,
  safeStringify,
} from "./security";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link HoneycodeClient}. */
export interface HoneycodeClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  maxPayloadChars?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class HoneycodeApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "HoneycodeApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const SERVICE_NAME = "honeycode";
export const DEFAULT_BASE_URL = `https://honeycode.${DEFAULT_REGION}.amazonaws.com`;

/** Identifier of a workbook, table, column, row owner, app, screen or automation. */
export type ResourceId = string;
/** Identifier of a row, shaped `row:<uuid>/<uuid>`. */
export type RowId = string;
/** Idempotency token, 32 to 64 characters. */
export type ClientRequestToken = string;
/** Opaque pagination token, at most 1024 characters. */
export type PaginationToken = string;
/** Formula string beginning with `=`. */
export type Formula = string;
/** Batch item identifier, at most 64 characters. */
export type BatchItemId = string;
/** Workbook cursor returned by mutating operations. */
export type WorkbookCursor = number;

/** A cell value submitted to the service. */
export interface CellInput {
  fact?: string;
  facts?: string[];
}

/** A map of column id to the cell value to write. */
export type RowDataInput = Record<string, CellInput>;

/** One row to create in a batch create request. */
export interface CreateRowData {
  batchItemId: BatchItemId;
  cellsToCreate: RowDataInput;
}

/** One row to update in a batch update request. */
export interface UpdateRowData {
  rowId: RowId;
  cellsToUpdate: RowDataInput;
}

/** Filter formula plus the optional context row it evaluates against. */
export interface Filter {
  formula: Formula;
  contextRowId?: RowId;
}

/** One row to upsert in a batch upsert request. */
export interface UpsertRowData {
  batchItemId: BatchItemId;
  filter: Filter;
  cellsToUpdate: RowDataInput;
}

/** A batch item that the service rejected. */
export interface FailedBatchItem {
  id?: BatchItemId;
  errorMessage?: string;
}

/** One cell of a table row as returned by the service. */
export interface Cell {
  formula?: Formula;
  format?: string;
  rawValue?: string;
  formattedValue?: string;
  formattedValues?: string[];
}

/** One row of a table as returned by the service. */
export interface TableRow {
  rowId?: RowId;
  cells?: Cell[];
}

/** Result of {@link HoneycodeClient.batchCreateTableRows}. */
export interface BatchCreateTableRowsResult extends JsonObject {
  workbookCursor?: WorkbookCursor;
  createdRows?: Record<string, RowId>;
  failedBatchItems?: FailedBatchItem[];
}

/** Result of {@link HoneycodeClient.batchDeleteTableRows}. */
export interface BatchDeleteTableRowsResult extends JsonObject {
  workbookCursor?: WorkbookCursor;
  failedBatchItems?: FailedBatchItem[];
}

/** Result of {@link HoneycodeClient.batchUpdateTableRows}. */
export interface BatchUpdateTableRowsResult extends JsonObject {
  workbookCursor?: WorkbookCursor;
  failedBatchItems?: FailedBatchItem[];
}

/** Outcome of a single upsert row operation. */
export interface UpsertRowsResult {
  rowIds?: RowId[];
  upsertAction?: "UPDATED" | "APPENDED";
}

/** Result of {@link HoneycodeClient.batchUpsertTableRows}. */
export interface BatchUpsertTableRowsResult extends JsonObject {
  rows?: Record<string, UpsertRowsResult>;
  workbookCursor?: WorkbookCursor;
  failedBatchItems?: FailedBatchItem[];
}

/** Result of {@link HoneycodeClient.describeTableDataImportJob}. */
export interface DescribeTableDataImportJobResult extends JsonObject {
  jobStatus?: "SUBMITTED" | "IN_PROGRESS" | "COMPLETED" | "FAILED";
  message?: string;
  errorCode?: string;
}

/** A single data cell of a screen result set. */
export interface DataItem {
  overrideFormat?: string;
  rawValue?: string;
  formattedValue?: string;
}

/** One row of a screen result set. */
export interface ResultRow {
  rowId?: RowId;
  dataItems?: DataItem[];
}

/** One result set of a screen, keyed by block name. */
export interface ResultSet {
  headers?: Array<{ name?: string; format?: string }>;
  rows?: ResultRow[];
}

/** Result of {@link HoneycodeClient.getScreenData}. */
export interface GetScreenDataResult extends JsonObject {
  results?: Record<string, ResultSet>;
  workbookCursor?: WorkbookCursor;
  nextToken?: PaginationToken;
}

/** Result of {@link HoneycodeClient.invokeScreenAutomation}. */
export interface InvokeScreenAutomationResult extends JsonObject {
  workbookCursor?: WorkbookCursor;
}

/** One column of a table. */
export interface TableColumn {
  tableColumnId?: ResourceId;
  tableColumnName?: string;
  format?: string;
}

/** Result of {@link HoneycodeClient.listTableColumns}. */
export interface ListTableColumnsResult extends JsonObject {
  tableColumns?: TableColumn[];
  nextToken?: PaginationToken;
  workbookCursor?: WorkbookCursor;
}

/** Result of {@link HoneycodeClient.listTableRows}. */
export interface ListTableRowsResult extends JsonObject {
  columnIds?: ResourceId[];
  rows?: TableRow[];
  rowIdsNotFound?: RowId[];
  nextToken?: PaginationToken;
  workbookCursor?: WorkbookCursor;
}

/** One table of a workbook. */
export interface Table {
  tableId?: ResourceId;
  tableName?: string;
}

/** Result of {@link HoneycodeClient.listTables}. */
export interface ListTablesResult extends JsonObject {
  tables?: Table[];
  nextToken?: PaginationToken;
  workbookCursor?: WorkbookCursor;
}

/** Result of {@link HoneycodeClient.listTagsForResource}. */
export interface ListTagsForResourceResult extends JsonObject {
  tags?: Record<string, string>;
}

/** Result of {@link HoneycodeClient.tagResource}. */
export interface TagResourceResult extends JsonObject {
  [key: string]: unknown;
}

/** Result of {@link HoneycodeClient.queryTableRows}. */
export interface QueryTableRowsResult extends JsonObject {
  columnIds?: ResourceId[];
  rows?: TableRow[];
  nextToken?: PaginationToken;
  workbookCursor?: WorkbookCursor;
}

/** Result of {@link HoneycodeClient.startTableDataImportJob}. */
export interface StartTableDataImportJobResult extends JsonObject {
  jobId?: string;
  jobStatus?: "SUBMITTED" | "IN_PROGRESS" | "COMPLETED" | "FAILED";
}

/** Result of {@link HoneycodeClient.untagResource}. */
export interface UntagResourceResult extends JsonObject {
  [key: string]: unknown;
}

/** Input of {@link HoneycodeClient.batchCreateTableRows}. */
export interface BatchCreateTableRowsInput extends JsonObject {
  workbookId: ResourceId;
  tableId: ResourceId;
  rowsToCreate: CreateRowData[];
  clientRequestToken?: ClientRequestToken;
}

/** Input of {@link HoneycodeClient.batchDeleteTableRows}. */
export interface BatchDeleteTableRowsInput extends JsonObject {
  workbookId: ResourceId;
  tableId: ResourceId;
  rowIds: RowId[];
  clientRequestToken?: ClientRequestToken;
}

/** Input of {@link HoneycodeClient.batchUpdateTableRows}. */
export interface BatchUpdateTableRowsInput extends JsonObject {
  workbookId: ResourceId;
  tableId: ResourceId;
  rowsToUpdate: UpdateRowData[];
  clientRequestToken?: ClientRequestToken;
}

/** Input of {@link HoneycodeClient.batchUpsertTableRows}. */
export interface BatchUpsertTableRowsInput extends JsonObject {
  workbookId: ResourceId;
  tableId: ResourceId;
  rowsToUpsert: UpsertRowData[];
  clientRequestToken?: ClientRequestToken;
}

/** Input of {@link HoneycodeClient.describeTableDataImportJob}. */
export interface DescribeTableDataImportJobInput extends JsonObject {
  workbookId: ResourceId;
  tableId: ResourceId;
  jobId: string;
}

/** Input of {@link HoneycodeClient.getScreenData}. */
export interface GetScreenDataInput extends JsonObject {
  workbookId: ResourceId;
  appId: ResourceId;
  screenId: ResourceId;
  variables?: Record<string, { rawValue: string }>;
  maxResults?: number;
  nextToken?: PaginationToken;
}

/** Input of {@link HoneycodeClient.invokeScreenAutomation}. */
export interface InvokeScreenAutomationInput extends JsonObject {
  workbookId: ResourceId;
  appId: ResourceId;
  screenId: ResourceId;
  automationId: ResourceId;
  variables?: Record<string, { rawValue: string }>;
  rowId?: RowId;
  clientRequestToken?: ClientRequestToken;
}

/** Input of {@link HoneycodeClient.listTableColumns}. */
export interface ListTableColumnsInput extends JsonObject {
  workbookId: ResourceId;
  tableId: ResourceId;
  nextToken?: PaginationToken;
}

/** Input of {@link HoneycodeClient.listTableRows}. */
export interface ListTableRowsInput extends JsonObject {
  workbookId: ResourceId;
  tableId: ResourceId;
  rowIds?: RowId[];
  maxResults?: number;
  nextToken?: PaginationToken;
}

/** Input of {@link HoneycodeClient.listTables}. */
export interface ListTablesInput extends JsonObject {
  workbookId: ResourceId;
  maxResults?: number;
  nextToken?: PaginationToken;
}

/** Input of {@link HoneycodeClient.listTagsForResource}. */
export interface ListTagsForResourceInput extends JsonObject {
  resourceArn: string;
}

/** Input of {@link HoneycodeClient.tagResource}. */
export interface TagResourceInput extends JsonObject {
  resourceArn: string;
  tags: Record<string, string>;
}

/** Input of {@link HoneycodeClient.queryTableRows}. */
export interface QueryTableRowsInput extends JsonObject {
  workbookId: ResourceId;
  tableId: ResourceId;
  filterFormula: Filter;
  maxResults?: number;
  nextToken?: PaginationToken;
}

/** Import source description for {@link HoneycodeClient.startTableDataImportJob}. */
export interface ImportDataSource {
  dataSourceConfig?: { dataSourceUrl?: string };
}

/** Options that shape how an import is parsed and applied. */
export interface ImportOptions {
  destinationOptions?: { columnMap?: Record<string, { columnIndex?: number }> };
  delimitedTextOptions?: {
    delimiter: string;
    hasHeaderRow?: boolean;
    ignoreEmptyRows?: boolean;
    dataCharacterEncoding?: string;
  };
}

/** Input of {@link HoneycodeClient.startTableDataImportJob}. */
export interface StartTableDataImportJobInput extends JsonObject {
  workbookId: ResourceId;
  tableId: ResourceId;
  dataSource: ImportDataSource;
  dataFormat: "DELIMITED_TEXT";
  importOptions: ImportOptions;
  clientRequestToken: ClientRequestToken;
}

/** Input of {@link HoneycodeClient.untagResource}. */
export interface UntagResourceInput extends JsonObject {
  resourceArn: string;
  tagKeys: string[];
}

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "BatchCreateTableRows",
  "BatchDeleteTableRows",
  "BatchUpdateTableRows",
  "BatchUpsertTableRows",
  "DescribeTableDataImportJob",
  "GetScreenData",
  "InvokeScreenAutomation",
  "ListTableColumns",
  "ListTableRows",
  "ListTables",
  "ListTagsForResource",
  "TagResource",
  "QueryTableRows",
  "StartTableDataImportJob",
  "UntagResource",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Path templates of every operation, with `{parameter}` placeholders. */
export const PATHS = {
  batchCreateTableRows: "/workbooks/{workbookId}/tables/{tableId}/rows/batchcreate",
  batchDeleteTableRows: "/workbooks/{workbookId}/tables/{tableId}/rows/batchdelete",
  batchUpdateTableRows: "/workbooks/{workbookId}/tables/{tableId}/rows/batchupdate",
  batchUpsertTableRows: "/workbooks/{workbookId}/tables/{tableId}/rows/batchupsert",
  describeTableDataImportJob: "/workbooks/{workbookId}/tables/{tableId}/import/{jobId}",
  getScreenData: "/screendata",
  invokeScreenAutomation:
    "/workbooks/{workbookId}/apps/{appId}/screens/{screenId}/automations/{automationId}",
  listTableColumns: "/workbooks/{workbookId}/tables/{tableId}/columns",
  listTableRows: "/workbooks/{workbookId}/tables/{tableId}/rows/list",
  listTables: "/workbooks/{workbookId}/tables",
  listTagsForResource: "/tags/{resourceArn}",
  tagResource: "/tags/{resourceArn}",
  queryTableRows: "/workbooks/{workbookId}/tables/{tableId}/rows/query",
  startTableDataImportJob: "/workbooks/{workbookId}/tables/{tableId}/import",
  untagResource: "/tags/{resourceArn}#tagKeys",
} as const;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "POST", path: PATHS.batchCreateTableRows, operationId: "BatchCreateTableRows" },
  { method: "POST", path: PATHS.batchDeleteTableRows, operationId: "BatchDeleteTableRows" },
  { method: "POST", path: PATHS.batchUpdateTableRows, operationId: "BatchUpdateTableRows" },
  { method: "POST", path: PATHS.batchUpsertTableRows, operationId: "BatchUpsertTableRows" },
  { method: "GET", path: PATHS.describeTableDataImportJob, operationId: "DescribeTableDataImportJob" },
  { method: "POST", path: PATHS.getScreenData, operationId: "GetScreenData" },
  { method: "POST", path: PATHS.invokeScreenAutomation, operationId: "InvokeScreenAutomation" },
  { method: "GET", path: PATHS.listTableColumns, operationId: "ListTableColumns" },
  { method: "POST", path: PATHS.listTableRows, operationId: "ListTableRows" },
  { method: "GET", path: PATHS.listTables, operationId: "ListTables" },
  { method: "GET", path: PATHS.listTagsForResource, operationId: "ListTagsForResource" },
  { method: "POST", path: PATHS.tagResource, operationId: "TagResource" },
  { method: "POST", path: PATHS.queryTableRows, operationId: "QueryTableRows" },
  { method: "POST", path: PATHS.startTableDataImportJob, operationId: "StartTableDataImportJob" },
  { method: "DELETE", path: PATHS.untagResource, operationId: "UntagResource" },
];

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** A query parameter value; arrays are serialized as repeated keys. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | undefined;

type QueryParams = Record<string, QueryValue>;

interface InvokeRequest {
  operationId: string;
  method: string;
  path: string;
  pathParams?: Record<string, string>;
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/**
 * Substitutes every `{name}` placeholder of `template` with the matching
 * percent-encoded parameter, refusing templates with a missing value and values
 * that would escape their segment (dot segments, absolute URLs).
 */
export function fillPath(template: string, params: Record<string, string> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    const checked = assertNoTraversal(assertNoScheme(name, value));
    return encodeURIComponent(checked);
  });
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.username.length > 0 || base.password.length > 0) {
    throw new Error("Refusing a base URL that carries credentials");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Query keys that carry a page size and must therefore be numbers 1..100. */
const NUMERIC_QUERY_KEYS = new Set(["maxResults"]);

function assertQueryKey(key: string): void {
  if (key === "__proto__" || key === "constructor" || key === "prototype") {
    throw new Error("Refusing prototype-polluting query parameter");
  }
  if (/[\r\n\u0000]/.test(key)) {
    throw new Error(`Invalid CRLF sequence in query parameter ${key}`);
  }
}

function appendQuery(url: string, query?: QueryParams): string {
  if (query === undefined) {
    return url;
  }
  const parsed = new URL(url);
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) {
      continue;
    }
    assertQueryKey(key);
    if (Array.isArray(value)) {
      for (const item of value) {
        parsed.searchParams.append(key, String(item));
      }
      continue;
    }
    if (NUMERIC_QUERY_KEYS.has(key)) {
      if (typeof value !== "number") {
        throw new Error(`Invalid numeric value for ${key}`);
      }
      parsed.searchParams.set(key, String(assertSafeNumber(key, value, 1, 100)));
      continue;
    }
    if (typeof value === "number") {
      parsed.searchParams.set(key, String(assertSafeNumber(key, value, 1, 100)));
      continue;
    }
    parsed.searchParams.set(key, String(value));
  }
  return parsed.toString();
}

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Deeply copies `value`, redacting credential-shaped strings on the way. */
function redactDeep(value: unknown, depth = 0): unknown {
  if (depth > 16) {
    return "[truncated]";
  }
  if (typeof value === "string") {
    return redactSecrets(value);
  }
  if (Array.isArray(value)) {
    return (value as unknown[]).map((item) => redactDeep(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value as Record<string, unknown>)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        continue;
      }
      out[key] = redactDeep(inner, depth + 1);
    }
    return out;
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function assertNoCrlf(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header ${name}`);
  }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid control character in header ${name}`);
  }
  return value;
}

function assertHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  if (name.toLowerCase() === "host" || name.toLowerCase() === "content-length") {
    throw new Error(`Refusing to override the ${name} header`);
  }
  return name;
}

function withoutUndefined(input: JsonObject): JsonObject {
  const out: JsonObject = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Client for Amazon Honeycode.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class HoneycodeClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly maxPayloadChars: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: HoneycodeClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://honeycode.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    for (const [key, value] of Object.entries(this.defaultHeaders)) {
      assertHeaderName(key);
      assertNoCrlf(key, value);
    }
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.maxPayloadChars = config.maxPayloadChars ?? 1_048_576;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path template of one operation. */
  operationPath(operationId: OperationId): string {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    return endpoint === undefined ? "/" : endpoint.path;
  }

  private async invoke<T>(request: InvokeRequest): Promise<T> {
    const filled = fillPath(request.path, request.pathParams);
    const url = appendQuery(this.buildUrl(filled), request.query);
    if (request.body !== undefined) {
      assertNoPrototypePollution(request.body);
      assertPayloadBudget(request.body, this.maxPayloadChars);
    }
    const payload = request.body === undefined ? undefined : JSON.stringify(request.body);
    if (payload !== undefined && payload.length > this.maxPayloadChars) {
      throw new Error(`Payload exceeds ${this.maxPayloadChars} characters`);
    }
    const external = request.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.defaultHeaders)) {
          headers.set(assertHeaderName(key), assertNoCrlf(key, value));
        }
        for (const [key, value] of Object.entries(request.headers ?? {})) {
          headers.set(assertHeaderName(key), assertNoCrlf(key, value));
        }
        const response = await this.fetchImpl(url, {
          method: request.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new HoneycodeApiError(
          `HTTP ${response.status} for ${request.operationId}`,
          response.status,
          redactDeep(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof HoneycodeApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Creates one or more rows at the end of a table. */
  batchCreateTableRows(
    input: BatchCreateTableRowsInput,
    options?: RequestOptions
  ): Promise<BatchCreateTableRowsResult> {
    return this.invoke<BatchCreateTableRowsResult>({
      operationId: "BatchCreateTableRows",
      method: "POST",
      path: PATHS.batchCreateTableRows,
      pathParams: { workbookId: input.workbookId, tableId: input.tableId },
      body: withoutUndefined({
        rowsToCreate: input.rowsToCreate,
        clientRequestToken: input.clientRequestToken,
      }),
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes one or more rows from a table. */
  batchDeleteTableRows(
    input: BatchDeleteTableRowsInput,
    options?: RequestOptions
  ): Promise<BatchDeleteTableRowsResult> {
    return this.invoke<BatchDeleteTableRowsResult>({
      operationId: "BatchDeleteTableRows",
      method: "POST",
      path: PATHS.batchDeleteTableRows,
      pathParams: { workbookId: input.workbookId, tableId: input.tableId },
      body: withoutUndefined({
        rowIds: input.rowIds,
        clientRequestToken: input.clientRequestToken,
      }),
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates one or more rows of a table. */
  batchUpdateTableRows(
    input: BatchUpdateTableRowsInput,
    options?: RequestOptions
  ): Promise<BatchUpdateTableRowsResult> {
    return this.invoke<BatchUpdateTableRowsResult>({
      operationId: "BatchUpdateTableRows",
      method: "POST",
      path: PATHS.batchUpdateTableRows,
      pathParams: { workbookId: input.workbookId, tableId: input.tableId },
      body: withoutUndefined({
        rowsToUpdate: input.rowsToUpdate,
        clientRequestToken: input.clientRequestToken,
      }),
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Upserts one or more rows of a table, matching them by filter formula. */
  batchUpsertTableRows(
    input: BatchUpsertTableRowsInput,
    options?: RequestOptions
  ): Promise<BatchUpsertTableRowsResult> {
    return this.invoke<BatchUpsertTableRowsResult>({
      operationId: "BatchUpsertTableRows",
      method: "POST",
      path: PATHS.batchUpsertTableRows,
      pathParams: { workbookId: input.workbookId, tableId: input.tableId },
      body: withoutUndefined({
        rowsToUpsert: input.rowsToUpsert,
        clientRequestToken: input.clientRequestToken,
      }),
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Retrieves the status and details of a table data import job. */
  describeTableDataImportJob(
    input: DescribeTableDataImportJobInput,
    options?: RequestOptions
  ): Promise<DescribeTableDataImportJobResult> {
    return this.invoke<DescribeTableDataImportJobResult>({
      operationId: "DescribeTableDataImportJob",
      method: "GET",
      path: PATHS.describeTableDataImportJob,
      pathParams: {
        workbookId: input.workbookId,
        tableId: input.tableId,
        jobId: input.jobId,
      },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Retrieves data from a screen of a Honeycode app. */
  getScreenData(
    input: GetScreenDataInput,
    options?: RequestOptions
  ): Promise<GetScreenDataResult> {
    return this.invoke<GetScreenDataResult>({
      operationId: "GetScreenData",
      method: "POST",
      path: PATHS.getScreenData,
      body: withoutUndefined({
        workbookId: input.workbookId,
        appId: input.appId,
        screenId: input.screenId,
        variables: input.variables,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      }),
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Invokes an automation action defined on a screen. */
  invokeScreenAutomation(
    input: InvokeScreenAutomationInput,
    options?: RequestOptions
  ): Promise<InvokeScreenAutomationResult> {
    return this.invoke<InvokeScreenAutomationResult>({
      operationId: "InvokeScreenAutomation",
      method: "POST",
      path: PATHS.invokeScreenAutomation,
      pathParams: {
        workbookId: input.workbookId,
        appId: input.appId,
        screenId: input.screenId,
        automationId: input.automationId,
      },
      body: withoutUndefined({
        variables: input.variables,
        rowId: input.rowId,
        clientRequestToken: input.clientRequestToken,
      }),
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Lists every column of a table. */
  listTableColumns(
    input: ListTableColumnsInput,
    options?: RequestOptions
  ): Promise<ListTableColumnsResult> {
    return this.invoke<ListTableColumnsResult>({
      operationId: "ListTableColumns",
      method: "GET",
      path: PATHS.listTableColumns,
      pathParams: { workbookId: input.workbookId, tableId: input.tableId },
      query: { nextToken: input.nextToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Lists the rows of a table. */
  listTableRows(
    input: ListTableRowsInput,
    options?: RequestOptions
  ): Promise<ListTableRowsResult> {
    return this.invoke<ListTableRowsResult>({
      operationId: "ListTableRows",
      method: "POST",
      path: PATHS.listTableRows,
      pathParams: { workbookId: input.workbookId, tableId: input.tableId },
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      body: withoutUndefined({
        rowIds: input.rowIds,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      }),
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Lists every table of a workbook. */
  listTables(input: ListTablesInput, options?: RequestOptions): Promise<ListTablesResult> {
    return this.invoke<ListTablesResult>({
      operationId: "ListTables",
      method: "GET",
      path: PATHS.listTables,
      pathParams: { workbookId: input.workbookId },
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Lists the tags of an ARN-able resource. */
  listTagsForResource(
    input: ListTagsForResourceInput,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResult> {
    return this.invoke<ListTagsForResourceResult>({
      operationId: "ListTagsForResource",
      method: "GET",
      path: PATHS.listTagsForResource,
      pathParams: { resourceArn: input.resourceArn },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Adds tags to an ARN-able resource. */
  tagResource(
    input: TagResourceInput,
    options?: RequestOptions
  ): Promise<TagResourceResult> {
    return this.invoke<TagResourceResult>({
      operationId: "TagResource",
      method: "POST",
      path: PATHS.tagResource,
      pathParams: { resourceArn: input.resourceArn },
      body: { tags: input.tags },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Queries the rows of a table with a filter formula. */
  queryTableRows(
    input: QueryTableRowsInput,
    options?: RequestOptions
  ): Promise<QueryTableRowsResult> {
    return this.invoke<QueryTableRowsResult>({
      operationId: "QueryTableRows",
      method: "POST",
      path: PATHS.queryTableRows,
      pathParams: { workbookId: input.workbookId, tableId: input.tableId },
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      body: withoutUndefined({
        filterFormula: input.filterFormula,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      }),
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Starts an import job on a table. */
  startTableDataImportJob(
    input: StartTableDataImportJobInput,
    options?: RequestOptions
  ): Promise<StartTableDataImportJobResult> {
    return this.invoke<StartTableDataImportJobResult>({
      operationId: "StartTableDataImportJob",
      method: "POST",
      path: PATHS.startTableDataImportJob,
      pathParams: { workbookId: input.workbookId, tableId: input.tableId },
      body: {
        dataSource: input.dataSource,
        dataFormat: input.dataFormat,
        importOptions: input.importOptions,
        clientRequestToken: input.clientRequestToken,
      },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Removes tags from an ARN-able resource. */
  untagResource(
    input: UntagResourceInput,
    options?: RequestOptions
  ): Promise<UntagResourceResult> {
    return this.invoke<UntagResourceResult>({
      operationId: "UntagResource",
      method: "DELETE",
      path: PATHS.untagResource,
      pathParams: { resourceArn: input.resourceArn },
      query: { tagKeys: input.tagKeys },
      headers: options?.headers,
      signal: options?.signal,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: HoneycodeClientConfig = {}): HoneycodeClient {
  return new HoneycodeClient(config);
}

/** Serializes a value without throwing on cycles, used by the MCP server. */
export { safeStringify };
