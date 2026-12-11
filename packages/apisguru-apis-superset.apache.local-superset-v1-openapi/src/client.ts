/**
 * Zero-dependency TypeScript SDK for the Superset REST API
 * (`apisguru-apis-superset.apache.local-superset-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData`, `Blob` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A JSON object payload. */
export type JsonObject = Record<string, unknown>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameters. */
export type Query = Record<string, QueryValue>;

/** Path-template parameters, substituted into `{name}` placeholders. */
export type PathParams = Record<string, string | number>;

/** How the response body is decoded. */
export type ResponseKind = "json" | "text" | "blob";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options shared by every SDK method. */
export interface CallOptions {
  /** Query-string parameters. */
  query?: Query;
  /** Path-template parameters (bound automatically by typed methods). */
  path?: PathParams;
  /** JSON request body. */
  body?: JsonObject;
  /** Multipart request body; mutually exclusive with `body`. */
  form?: FormData;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Envelope returned by collection endpoints. */
export interface ListResponse<T = JsonObject> {
  count?: number;
  ids?: string[];
  result?: T[];
  list_columns?: string[];
  order_columns?: string[];
  label_columns?: Record<string, string>;
  description_columns?: Record<string, string>;
  list_title?: string;
}

/** Envelope returned by single-item endpoints. */
export interface ItemResponse<T = JsonObject> {
  id?: string | number;
  result?: T;
  show_columns?: string[];
  show_title?: string;
  label_columns?: Record<string, string>;
  description_columns?: Record<string, string>;
}

/** Envelope returned by destructive endpoints. */
export interface MessageResponse {
  message?: string;
}

/** Related-column lookup payload. */
export interface RelatedResponse {
  count?: number;
  result?: { text?: string; value?: number }[];
}

/** Distinct-column lookup payload. */
export interface DistinctResponse {
  count?: number;
  result?: { text?: string }[];
}

/** Schema list payload. */
export interface SchemaListResponse {
  result?: string[];
}

/** SQL `SELECT *` payload. */
export interface SelectStarResponse {
  result?: string;
}

/** Favourite-star status payload. */
export interface FavoriteStatusResponse {
  result?: { id?: number; value?: boolean }[];
}

/** Async event stream payload. */
export interface AsyncEventResponse {
  result?: JsonObject[];
}

/** CSRF token payload. */
export interface CsrfTokenResponse {
  result?: string;
}

/** Login payload. */
export interface LoginResponse {
  access_token?: string;
  refresh_token?: string;
}

/** Token refresh payload. */
export interface RefreshResponse {
  access_token?: string;
}

/** One engine reported as available for a new database connection. */
export interface AvailableDatabase {
  name?: string;
  engine?: string;
  available_drivers?: string[];
  default_driver?: string;
  preferred?: boolean;
  sqlalchemy_uri_placeholder?: string;
  parameters?: JsonObject;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactText(message));
    this.name = "ApiError";
    this.status = status;
    this.body = redactValue(body);
  }
}

/** Default API root taken from the first `servers` entry of the document. */
export const DEFAULT_BASE_URL = "http://superset.apache.local/api/v1";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{(\w+)\}/g;

/**
 * Compact route table: one `METHOD path operationId` line per OpenAPI
 * operation. Kept as a single string so the operation ids are stored exactly
 * once in the bundle.
 */
const ROUTES = `DELETE /annotation_layer/ bulkDeleteAnnotationLayers
GET /annotation_layer/ listAnnotationLayers
POST /annotation_layer/ createAnnotationLayer
GET /annotation_layer/_info annotationLayerInfo
GET /annotation_layer/related/{column_name} annotationLayerRelated
DELETE /annotation_layer/{pk} deleteAnnotationLayer
GET /annotation_layer/{pk} getAnnotationLayer
PUT /annotation_layer/{pk} updateAnnotationLayer
DELETE /annotation_layer/{pk}/annotation/ bulkDeleteAnnotations
GET /annotation_layer/{pk}/annotation/ listAnnotations
POST /annotation_layer/{pk}/annotation/ createAnnotation
DELETE /annotation_layer/{pk}/annotation/{annotation_id} deleteAnnotation
GET /annotation_layer/{pk}/annotation/{annotation_id} getAnnotation
PUT /annotation_layer/{pk}/annotation/{annotation_id} updateAnnotation
GET /async_event/ listAsyncEvents
POST /cachekey/invalidate invalidateCache
DELETE /chart/ bulkDeleteCharts
GET /chart/ listCharts
POST /chart/ createChart
GET /chart/_info chartInfo
POST /chart/data getChartData
GET /chart/data/{cache_key} getChartDataByCacheKey
GET /chart/export/ exportCharts
GET /chart/favorite_status/ getChartFavoriteStatus
POST /chart/import/ importCharts
GET /chart/related/{column_name} chartRelated
DELETE /chart/{pk} deleteChart
GET /chart/{pk} getChart
PUT /chart/{pk} updateChart
GET /chart/{pk}/cache_screenshot/ cacheChartScreenshot
GET /chart/{pk}/data/ getChartDataByChart
GET /chart/{pk}/screenshot/{digest}/ getChartScreenshot
GET /chart/{pk}/thumbnail/{digest}/ getChartThumbnail
DELETE /css_template/ bulkDeleteCssTemplates
GET /css_template/ listCssTemplates
POST /css_template/ createCssTemplate
GET /css_template/_info cssTemplateInfo
GET /css_template/related/{column_name} cssTemplateRelated
DELETE /css_template/{pk} deleteCssTemplate
GET /css_template/{pk} getCssTemplate
PUT /css_template/{pk} updateCssTemplate
DELETE /dashboard/ bulkDeleteDashboards
GET /dashboard/ listDashboards
POST /dashboard/ createDashboard
GET /dashboard/_info dashboardInfo
GET /dashboard/export/ exportDashboards
GET /dashboard/favorite_status/ getDashboardFavoriteStatus
POST /dashboard/import/ importDashboards
GET /dashboard/related/{column_name} dashboardRelated
GET /dashboard/{id_or_slug} getDashboard
GET /dashboard/{id_or_slug}/charts getDashboardCharts
GET /dashboard/{id_or_slug}/datasets getDashboardDatasets
DELETE /dashboard/{pk} deleteDashboard
PUT /dashboard/{pk} updateDashboard
GET /dashboard/{pk}/thumbnail/{digest}/ getDashboardThumbnail
GET /database/ listDatabases
POST /database/ createDatabase
GET /database/_info databaseInfo
GET /database/available/ listAvailableDatabases
GET /database/export/ exportDatabases
POST /database/import/ importDatabases
POST /database/test_connection testDatabaseConnection
POST /database/validate_parameters validateDatabaseParameters
DELETE /database/{pk} deleteDatabase
GET /database/{pk} getDatabase
PUT /database/{pk} updateDatabase
GET /database/{pk}/function_names/ getDatabaseFunctionNames
GET /database/{pk}/related_objects/ getDatabaseRelatedObjects
GET /database/{pk}/schemas/ getDatabaseSchemas
GET /database/{pk}/select_star/{table_name}/ getDatabaseSelectStar
GET /database/{pk}/select_star/{table_name}/{schema_name}/ getDatabaseSelectStarForSchema
GET /database/{pk}/table/{table_name}/{schema_name}/ getDatabaseTableMetadata
DELETE /dataset/ bulkDeleteDatasets
GET /dataset/ listDatasets
POST /dataset/ createDataset
GET /dataset/_info datasetInfo
GET /dataset/distinct/{column_name} datasetDistinct
GET /dataset/export/ exportDatasets
POST /dataset/import/ importDatasets
GET /dataset/related/{column_name} datasetRelated
DELETE /dataset/{pk} deleteDataset
GET /dataset/{pk} getDataset
PUT /dataset/{pk} updateDataset
DELETE /dataset/{pk}/column/{column_id} deleteDatasetColumn
DELETE /dataset/{pk}/metric/{metric_id} deleteDatasetMetric
PUT /dataset/{pk}/refresh refreshDataset
GET /dataset/{pk}/related_objects getDatasetRelatedObjects
GET /log/ listLogs
POST /log/ createLog
GET /log/{pk} getLog
GET /menu/ getMenu
GET /openapi/{version}/_openapi getOpenApiSpec
GET /query/ listQueries
GET /query/distinct/{column_name} queryDistinct
GET /query/related/{column_name} queryRelated
GET /query/{pk} getQuery
DELETE /report/ bulkDeleteReportSchedules
GET /report/ listReportSchedules
POST /report/ createReportSchedule
GET /report/_info reportScheduleInfo
GET /report/related/{column_name} reportScheduleRelated
DELETE /report/{pk} deleteReportSchedule
GET /report/{pk} getReportSchedule
PUT /report/{pk} updateReportSchedule
GET /report/{pk}/log/ listReportScheduleLogs
GET /report/{pk}/log/{log_id} getReportScheduleLog
DELETE /saved_query/ bulkDeleteSavedQueries
GET /saved_query/ listSavedQueries
POST /saved_query/ createSavedQuery
GET /saved_query/_info savedQueryInfo
GET /saved_query/distinct/{column_name} savedQueryDistinct
GET /saved_query/export/ exportSavedQueries
POST /saved_query/import/ importSavedQueries
GET /saved_query/related/{column_name} savedQueryRelated
DELETE /saved_query/{pk} deleteSavedQuery
GET /saved_query/{pk} getSavedQuery
PUT /saved_query/{pk} updateSavedQuery
GET /security/csrf_token/ getCsrfToken
POST /security/login login
POST /security/refresh refreshAccessToken`;

const OPS: Record<string, readonly [string, string]> = {};
for (const line of ROUTES.split("\n")) {
  const [method = "", path = "", operationId = ""] = line.split(" ");
  if (!operationId || isDangerousKey(operationId)) {
    continue;
  }
  OPS[operationId] = [method, path];
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.entries(OPS).map(
  ([operationId, [method, path]]) => ({ method, path, operationId })
);

/** Operations that take a JSON request body as their first positional argument. */
const BODY_OPS =
  "createAnnotationLayer updateAnnotationLayer createAnnotation updateAnnotation invalidateCache createChart getChartData updateChart createCssTemplate updateCssTemplate createDashboard updateDashboard createDatabase updateDatabase testDatabaseConnection validateDatabaseParameters createDataset updateDataset createLog createReportSchedule updateReportSchedule createSavedQuery updateSavedQuery login".split(
    " "
  );

/** Operations that take a multipart `FormData` body as their first positional argument. */
const FORM_OPS = "importCharts importDashboards importDatabases importDatasets importSavedQueries".split(" ");

/** Operations whose response body is decoded as a `Blob`. */
const BLOB_OPS =
  "exportCharts getChartScreenshot getChartThumbnail exportDatabases exportSavedQueries getDashboardThumbnail".split(
    " "
  );

/** Operations whose response body is decoded as plain text. */
const TEXT_OPS = "exportDashboards exportDatasets".split(" ");

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Parse a `Retry-After` header without letting a huge value stall the client. */
function retryAfterMs(response: Response): number {
  const raw = response.headers.get("Retry-After") ?? "0";
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2_000);
  }
  const date = Date.parse(raw);
  if (Number.isFinite(date)) {
    return Math.min(Math.max(date - Date.now(), 0), 2_000);
  }
  return 0;
}

/**
 * Typed client for the Superset REST API.
 *
 * @example
 * const client = new OrchidClient();
 * const charts = await client.listCharts();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Query): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isDangerousKey(key)) {
        continue;
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeQueryValue(key, String(value)));
      }
    }
    return url;
  }

  /** Invoke any operation by its `operationId` from {@link SDK_ENDPOINTS}. */
  async call<T>(operationId: string, options: CallOptions = {}, kind: ResponseKind = "json"): Promise<T> {
    const spec = Object.prototype.hasOwnProperty.call(OPS, operationId) ? OPS[operationId] : undefined;
    if (!spec) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const [method, path] = spec;
    const resolved = path.replace(PATH_PARAM, (_match, name: string) => {
      const value = options.path?.[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter "${name}" for ${operationId}`);
      }
      return sanitizePathValue(name, value);
    });
    return this.send<T>(operationId, method, resolved, options, kind);
  }

  private async send<T>(
    operationId: string,
    method: string,
    path: string,
    options: CallOptions,
    kind: ResponseKind
  ): Promise<T> {
    const url = this.buildUrl(path, options.query);
    const payload =
      options.form ?? (options.body === undefined ? undefined : JSON.stringify(sanitizeJson(options.body)));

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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", kind === "json" ? "application/json" : "*/*");
        if (payload !== undefined && typeof payload === "string") {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });

        if (!response.ok) {
          const body = parseJson(await response.text());
          if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
            await sleep(retryAfterMs(response) || this.baseDelayMs * (attempt + 1));
            continue;
          }
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, body);
        }

        if (kind === "blob") {
          return (await response.blob()) as T;
        }
        const text = await response.text();
        if (kind === "text") {
          return text as T;
        }
        if (text.length === 0) {
          return undefined as T;
        }
        try {
          return JSON.parse(text) as T;
        } catch {
          throw new ApiError("Malformed JSON response", response.status, text);
        }
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error instanceof Error ? new Error(redactText(error.message)) : error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${operationId}`);
  }
}

/**
 * Fully typed operation methods of {@link OrchidClient}, one per OpenAPI
 * operation. Declarations are erased at runtime: the implementations are
 * installed once from the route table below.
 */
export interface OrchidOperations {
  bulkDeleteAnnotationLayers(options?: CallOptions): Promise<MessageResponse>;
  listAnnotationLayers(options?: CallOptions): Promise<ListResponse>;
  createAnnotationLayer(body: JsonObject, options?: CallOptions): Promise<ItemResponse>;
  annotationLayerInfo(options?: CallOptions): Promise<JsonObject>;
  annotationLayerRelated(columnName: string, options?: CallOptions): Promise<RelatedResponse>;
  deleteAnnotationLayer(pk: number, options?: CallOptions): Promise<MessageResponse>;
  getAnnotationLayer(pk: number, options?: CallOptions): Promise<ItemResponse>;
  updateAnnotationLayer(pk: number, body: JsonObject, options?: CallOptions): Promise<ItemResponse>;
  bulkDeleteAnnotations(pk: number, options?: CallOptions): Promise<MessageResponse>;
  listAnnotations(pk: number, options?: CallOptions): Promise<ListResponse>;
  createAnnotation(pk: number, body: JsonObject, options?: CallOptions): Promise<ItemResponse>;
  deleteAnnotation(pk: number, annotationId: number, options?: CallOptions): Promise<MessageResponse>;
  getAnnotation(pk: number, annotationId: number, options?: CallOptions): Promise<ItemResponse>;
  updateAnnotation(
    pk: number,
    annotationId: number,
    body: JsonObject,
    options?: CallOptions
  ): Promise<ItemResponse>;
  listAsyncEvents(options?: CallOptions): Promise<AsyncEventResponse>;
  invalidateCache(body: JsonObject, options?: CallOptions): Promise<void>;
  bulkDeleteCharts(options?: CallOptions): Promise<MessageResponse>;
  listCharts(options?: CallOptions): Promise<ListResponse>;
  createChart(body: JsonObject, options?: CallOptions): Promise<ItemResponse>;
  chartInfo(options?: CallOptions): Promise<JsonObject>;
  getChartData(body: JsonObject, options?: CallOptions): Promise<JsonObject>;
  getChartDataByCacheKey(cacheKey: string, options?: CallOptions): Promise<JsonObject>;
  exportCharts(options?: CallOptions): Promise<Blob>;
  getChartFavoriteStatus(options?: CallOptions): Promise<FavoriteStatusResponse>;
  importCharts(form: FormData, options?: CallOptions): Promise<MessageResponse>;
  chartRelated(columnName: string, options?: CallOptions): Promise<RelatedResponse>;
  deleteChart(pk: number, options?: CallOptions): Promise<MessageResponse>;
  getChart(pk: number, options?: CallOptions): Promise<ItemResponse>;
  updateChart(pk: number, body: JsonObject, options?: CallOptions): Promise<ItemResponse>;
  cacheChartScreenshot(pk: number, options?: CallOptions): Promise<JsonObject>;
  getChartDataByChart(pk: number, options?: CallOptions): Promise<JsonObject>;
  getChartScreenshot(pk: number, digest: string, options?: CallOptions): Promise<Blob>;
  getChartThumbnail(pk: number, digest: string, options?: CallOptions): Promise<Blob>;
  bulkDeleteCssTemplates(options?: CallOptions): Promise<MessageResponse>;
  listCssTemplates(options?: CallOptions): Promise<ListResponse>;
  createCssTemplate(body: JsonObject, options?: CallOptions): Promise<ItemResponse>;
  cssTemplateInfo(options?: CallOptions): Promise<JsonObject>;
  cssTemplateRelated(columnName: string, options?: CallOptions): Promise<RelatedResponse>;
  deleteCssTemplate(pk: number, options?: CallOptions): Promise<MessageResponse>;
  getCssTemplate(pk: number, options?: CallOptions): Promise<ItemResponse>;
  updateCssTemplate(pk: number, body: JsonObject, options?: CallOptions): Promise<ItemResponse>;
  bulkDeleteDashboards(options?: CallOptions): Promise<MessageResponse>;
  listDashboards(options?: CallOptions): Promise<ListResponse>;
  createDashboard(body: JsonObject, options?: CallOptions): Promise<ItemResponse>;
  dashboardInfo(options?: CallOptions): Promise<JsonObject>;
  exportDashboards(options?: CallOptions): Promise<string>;
  getDashboardFavoriteStatus(options?: CallOptions): Promise<FavoriteStatusResponse>;
  importDashboards(form: FormData, options?: CallOptions): Promise<MessageResponse>;
  dashboardRelated(columnName: string, options?: CallOptions): Promise<RelatedResponse>;
  getDashboard(idOrSlug: string | number, options?: CallOptions): Promise<JsonObject>;
  getDashboardCharts(idOrSlug: string | number, options?: CallOptions): Promise<JsonObject>;
  getDashboardDatasets(idOrSlug: string | number, options?: CallOptions): Promise<JsonObject>;
  deleteDashboard(pk: number, options?: CallOptions): Promise<MessageResponse>;
  updateDashboard(pk: number, body: JsonObject, options?: CallOptions): Promise<ItemResponse>;
  getDashboardThumbnail(pk: number, digest: string, options?: CallOptions): Promise<Blob>;
  listDatabases(options?: CallOptions): Promise<ListResponse>;
  createDatabase(body: JsonObject, options?: CallOptions): Promise<ItemResponse>;
  databaseInfo(options?: CallOptions): Promise<JsonObject>;
  listAvailableDatabases(options?: CallOptions): Promise<AvailableDatabase[]>;
  exportDatabases(options?: CallOptions): Promise<Blob>;
  importDatabases(form: FormData, options?: CallOptions): Promise<MessageResponse>;
  testDatabaseConnection(body: JsonObject, options?: CallOptions): Promise<MessageResponse>;
  validateDatabaseParameters(body: JsonObject, options?: CallOptions): Promise<MessageResponse>;
  deleteDatabase(pk: number, options?: CallOptions): Promise<MessageResponse>;
  getDatabase(pk: number, options?: CallOptions): Promise<ItemResponse>;
  updateDatabase(pk: number, body: JsonObject, options?: CallOptions): Promise<ItemResponse>;
  getDatabaseFunctionNames(pk: number, options?: CallOptions): Promise<JsonObject>;
  getDatabaseRelatedObjects(pk: number, options?: CallOptions): Promise<JsonObject>;
  getDatabaseSchemas(pk: number, options?: CallOptions): Promise<SchemaListResponse>;
  getDatabaseSelectStar(pk: number, tableName: string, options?: CallOptions): Promise<SelectStarResponse>;
  getDatabaseSelectStarForSchema(
    pk: number,
    tableName: string,
    schemaName: string,
    options?: CallOptions
  ): Promise<SelectStarResponse>;
  getDatabaseTableMetadata(
    pk: number,
    tableName: string,
    schemaName: string,
    options?: CallOptions
  ): Promise<JsonObject>;
  bulkDeleteDatasets(options?: CallOptions): Promise<MessageResponse>;
  listDatasets(options?: CallOptions): Promise<ListResponse>;
  createDataset(body: JsonObject, options?: CallOptions): Promise<ItemResponse>;
  datasetInfo(options?: CallOptions): Promise<JsonObject>;
  datasetDistinct(columnName: string, options?: CallOptions): Promise<DistinctResponse>;
  exportDatasets(options?: CallOptions): Promise<string>;
  importDatasets(form: FormData, options?: CallOptions): Promise<MessageResponse>;
  datasetRelated(columnName: string, options?: CallOptions): Promise<RelatedResponse>;
  deleteDataset(pk: number, options?: CallOptions): Promise<MessageResponse>;
  getDataset(pk: number, options?: CallOptions): Promise<ItemResponse>;
  updateDataset(pk: number, body: JsonObject, options?: CallOptions): Promise<ItemResponse>;
  deleteDatasetColumn(pk: number, columnId: number, options?: CallOptions): Promise<MessageResponse>;
  deleteDatasetMetric(pk: number, metricId: number, options?: CallOptions): Promise<MessageResponse>;
  refreshDataset(pk: number, options?: CallOptions): Promise<MessageResponse>;
  getDatasetRelatedObjects(pk: number, options?: CallOptions): Promise<JsonObject>;
  listLogs(options?: CallOptions): Promise<ListResponse>;
  createLog(body: JsonObject, options?: CallOptions): Promise<ItemResponse>;
  getLog(pk: number, options?: CallOptions): Promise<ItemResponse>;
  getMenu(options?: CallOptions): Promise<JsonObject>;
  getOpenApiSpec(version: string, options?: CallOptions): Promise<JsonObject>;
  listQueries(options?: CallOptions): Promise<ListResponse>;
  queryDistinct(columnName: string, options?: CallOptions): Promise<DistinctResponse>;
  queryRelated(columnName: string, options?: CallOptions): Promise<RelatedResponse>;
  getQuery(pk: number, options?: CallOptions): Promise<ItemResponse>;
  bulkDeleteReportSchedules(options?: CallOptions): Promise<MessageResponse>;
  listReportSchedules(options?: CallOptions): Promise<ListResponse>;
  createReportSchedule(body: JsonObject, options?: CallOptions): Promise<ItemResponse>;
  reportScheduleInfo(options?: CallOptions): Promise<JsonObject>;
  reportScheduleRelated(columnName: string, options?: CallOptions): Promise<RelatedResponse>;
  deleteReportSchedule(pk: number, options?: CallOptions): Promise<MessageResponse>;
  getReportSchedule(pk: number, options?: CallOptions): Promise<ItemResponse>;
  updateReportSchedule(pk: number, body: JsonObject, options?: CallOptions): Promise<ItemResponse>;
  listReportScheduleLogs(pk: number, options?: CallOptions): Promise<ListResponse>;
  getReportScheduleLog(pk: number, logId: number, options?: CallOptions): Promise<ItemResponse>;
  bulkDeleteSavedQueries(options?: CallOptions): Promise<MessageResponse>;
  listSavedQueries(options?: CallOptions): Promise<ListResponse>;
  createSavedQuery(body: JsonObject, options?: CallOptions): Promise<ItemResponse>;
  savedQueryInfo(options?: CallOptions): Promise<JsonObject>;
  savedQueryDistinct(columnName: string, options?: CallOptions): Promise<DistinctResponse>;
  exportSavedQueries(options?: CallOptions): Promise<Blob>;
  importSavedQueries(form: FormData, options?: CallOptions): Promise<MessageResponse>;
  savedQueryRelated(columnName: string, options?: CallOptions): Promise<RelatedResponse>;
  deleteSavedQuery(pk: number, options?: CallOptions): Promise<MessageResponse>;
  getSavedQuery(pk: number, options?: CallOptions): Promise<ItemResponse>;
  updateSavedQuery(pk: number, body: JsonObject, options?: CallOptions): Promise<ItemResponse>;
  getCsrfToken(options?: CallOptions): Promise<CsrfTokenResponse>;
  login(body: JsonObject, options?: CallOptions): Promise<LoginResponse>;
  refreshAccessToken(options?: CallOptions): Promise<RefreshResponse>;
}

export interface OrchidClient extends OrchidOperations {}

type OperationMethod = (this: OrchidClient, ...args: unknown[]) => Promise<unknown>;

const PROTO = OrchidClient.prototype as unknown as Record<string, OperationMethod>;

for (const [operationId, [, route]] of Object.entries(OPS)) {
  const names = [...route.matchAll(PATH_PARAM)].map((match) => match[1] ?? "");
  const payload = BODY_OPS.includes(operationId) ? "body" : FORM_OPS.includes(operationId) ? "form" : "";
  const kind: ResponseKind = BLOB_OPS.includes(operationId)
    ? "blob"
    : TEXT_OPS.includes(operationId)
      ? "text"
      : "json";

  PROTO[operationId] = function (this: OrchidClient, ...args: unknown[]): Promise<unknown> {
    const path: PathParams = {};
    names.forEach((name, index) => {
      path[name] = args[index] as string | number;
    });
    const index = names.length;
    const options: CallOptions = { ...(args[index + (payload ? 1 : 0)] as CallOptions | undefined), path };
    if (payload === "body") {
      options.body = args[index] as JsonObject;
    } else if (payload === "form") {
      options.form = args[index] as FormData;
    }
    return this.call(operationId, options, kind);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
import {
  isDangerousKey,
  redactText,
  redactValue,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  sanitizePathValue,
  sanitizeQueryValue,
} from "./security";
