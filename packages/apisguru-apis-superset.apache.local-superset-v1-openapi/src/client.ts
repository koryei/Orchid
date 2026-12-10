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
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default API root taken from the first `servers` entry of the document. */
export const DEFAULT_BASE_URL = "http://superset.apache.local/api/v1";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{(\w+)\}/g;

const OPS: Record<string, readonly [string, string]> = {
  bulkDeleteAnnotationLayers: ["DELETE", "/annotation_layer/"],
  listAnnotationLayers: ["GET", "/annotation_layer/"],
  createAnnotationLayer: ["POST", "/annotation_layer/"],
  annotationLayerInfo: ["GET", "/annotation_layer/_info"],
  annotationLayerRelated: ["GET", "/annotation_layer/related/{column_name}"],
  deleteAnnotationLayer: ["DELETE", "/annotation_layer/{pk}"],
  getAnnotationLayer: ["GET", "/annotation_layer/{pk}"],
  updateAnnotationLayer: ["PUT", "/annotation_layer/{pk}"],
  bulkDeleteAnnotations: ["DELETE", "/annotation_layer/{pk}/annotation/"],
  listAnnotations: ["GET", "/annotation_layer/{pk}/annotation/"],
  createAnnotation: ["POST", "/annotation_layer/{pk}/annotation/"],
  deleteAnnotation: ["DELETE", "/annotation_layer/{pk}/annotation/{annotation_id}"],
  getAnnotation: ["GET", "/annotation_layer/{pk}/annotation/{annotation_id}"],
  updateAnnotation: ["PUT", "/annotation_layer/{pk}/annotation/{annotation_id}"],
  listAsyncEvents: ["GET", "/async_event/"],
  invalidateCache: ["POST", "/cachekey/invalidate"],
  bulkDeleteCharts: ["DELETE", "/chart/"],
  listCharts: ["GET", "/chart/"],
  createChart: ["POST", "/chart/"],
  chartInfo: ["GET", "/chart/_info"],
  getChartData: ["POST", "/chart/data"],
  getChartDataByCacheKey: ["GET", "/chart/data/{cache_key}"],
  exportCharts: ["GET", "/chart/export/"],
  getChartFavoriteStatus: ["GET", "/chart/favorite_status/"],
  importCharts: ["POST", "/chart/import/"],
  chartRelated: ["GET", "/chart/related/{column_name}"],
  deleteChart: ["DELETE", "/chart/{pk}"],
  getChart: ["GET", "/chart/{pk}"],
  updateChart: ["PUT", "/chart/{pk}"],
  cacheChartScreenshot: ["GET", "/chart/{pk}/cache_screenshot/"],
  getChartDataByChart: ["GET", "/chart/{pk}/data/"],
  getChartScreenshot: ["GET", "/chart/{pk}/screenshot/{digest}/"],
  getChartThumbnail: ["GET", "/chart/{pk}/thumbnail/{digest}/"],
  bulkDeleteCssTemplates: ["DELETE", "/css_template/"],
  listCssTemplates: ["GET", "/css_template/"],
  createCssTemplate: ["POST", "/css_template/"],
  cssTemplateInfo: ["GET", "/css_template/_info"],
  cssTemplateRelated: ["GET", "/css_template/related/{column_name}"],
  deleteCssTemplate: ["DELETE", "/css_template/{pk}"],
  getCssTemplate: ["GET", "/css_template/{pk}"],
  updateCssTemplate: ["PUT", "/css_template/{pk}"],
  bulkDeleteDashboards: ["DELETE", "/dashboard/"],
  listDashboards: ["GET", "/dashboard/"],
  createDashboard: ["POST", "/dashboard/"],
  dashboardInfo: ["GET", "/dashboard/_info"],
  exportDashboards: ["GET", "/dashboard/export/"],
  getDashboardFavoriteStatus: ["GET", "/dashboard/favorite_status/"],
  importDashboards: ["POST", "/dashboard/import/"],
  dashboardRelated: ["GET", "/dashboard/related/{column_name}"],
  getDashboard: ["GET", "/dashboard/{id_or_slug}"],
  getDashboardCharts: ["GET", "/dashboard/{id_or_slug}/charts"],
  getDashboardDatasets: ["GET", "/dashboard/{id_or_slug}/datasets"],
  deleteDashboard: ["DELETE", "/dashboard/{pk}"],
  updateDashboard: ["PUT", "/dashboard/{pk}"],
  getDashboardThumbnail: ["GET", "/dashboard/{pk}/thumbnail/{digest}/"],
  listDatabases: ["GET", "/database/"],
  createDatabase: ["POST", "/database/"],
  databaseInfo: ["GET", "/database/_info"],
  listAvailableDatabases: ["GET", "/database/available/"],
  exportDatabases: ["GET", "/database/export/"],
  importDatabases: ["POST", "/database/import/"],
  testDatabaseConnection: ["POST", "/database/test_connection"],
  validateDatabaseParameters: ["POST", "/database/validate_parameters"],
  deleteDatabase: ["DELETE", "/database/{pk}"],
  getDatabase: ["GET", "/database/{pk}"],
  updateDatabase: ["PUT", "/database/{pk}"],
  getDatabaseFunctionNames: ["GET", "/database/{pk}/function_names/"],
  getDatabaseRelatedObjects: ["GET", "/database/{pk}/related_objects/"],
  getDatabaseSchemas: ["GET", "/database/{pk}/schemas/"],
  getDatabaseSelectStar: ["GET", "/database/{pk}/select_star/{table_name}/"],
  getDatabaseSelectStarForSchema: ["GET", "/database/{pk}/select_star/{table_name}/{schema_name}/"],
  getDatabaseTableMetadata: ["GET", "/database/{pk}/table/{table_name}/{schema_name}/"],
  bulkDeleteDatasets: ["DELETE", "/dataset/"],
  listDatasets: ["GET", "/dataset/"],
  createDataset: ["POST", "/dataset/"],
  datasetInfo: ["GET", "/dataset/_info"],
  datasetDistinct: ["GET", "/dataset/distinct/{column_name}"],
  exportDatasets: ["GET", "/dataset/export/"],
  importDatasets: ["POST", "/dataset/import/"],
  datasetRelated: ["GET", "/dataset/related/{column_name}"],
  deleteDataset: ["DELETE", "/dataset/{pk}"],
  getDataset: ["GET", "/dataset/{pk}"],
  updateDataset: ["PUT", "/dataset/{pk}"],
  deleteDatasetColumn: ["DELETE", "/dataset/{pk}/column/{column_id}"],
  deleteDatasetMetric: ["DELETE", "/dataset/{pk}/metric/{metric_id}"],
  refreshDataset: ["PUT", "/dataset/{pk}/refresh"],
  getDatasetRelatedObjects: ["GET", "/dataset/{pk}/related_objects"],
  listLogs: ["GET", "/log/"],
  createLog: ["POST", "/log/"],
  getLog: ["GET", "/log/{pk}"],
  getMenu: ["GET", "/menu/"],
  getOpenApiSpec: ["GET", "/openapi/{version}/_openapi"],
  listQueries: ["GET", "/query/"],
  queryDistinct: ["GET", "/query/distinct/{column_name}"],
  queryRelated: ["GET", "/query/related/{column_name}"],
  getQuery: ["GET", "/query/{pk}"],
  bulkDeleteReportSchedules: ["DELETE", "/report/"],
  listReportSchedules: ["GET", "/report/"],
  createReportSchedule: ["POST", "/report/"],
  reportScheduleInfo: ["GET", "/report/_info"],
  reportScheduleRelated: ["GET", "/report/related/{column_name}"],
  deleteReportSchedule: ["DELETE", "/report/{pk}"],
  getReportSchedule: ["GET", "/report/{pk}"],
  updateReportSchedule: ["PUT", "/report/{pk}"],
  listReportScheduleLogs: ["GET", "/report/{pk}/log/"],
  getReportScheduleLog: ["GET", "/report/{pk}/log/{log_id}"],
  bulkDeleteSavedQueries: ["DELETE", "/saved_query/"],
  listSavedQueries: ["GET", "/saved_query/"],
  createSavedQuery: ["POST", "/saved_query/"],
  savedQueryInfo: ["GET", "/saved_query/_info"],
  savedQueryDistinct: ["GET", "/saved_query/distinct/{column_name}"],
  exportSavedQueries: ["GET", "/saved_query/export/"],
  importSavedQueries: ["POST", "/saved_query/import/"],
  savedQueryRelated: ["GET", "/saved_query/related/{column_name}"],
  deleteSavedQuery: ["DELETE", "/saved_query/{pk}"],
  getSavedQuery: ["GET", "/saved_query/{pk}"],
  updateSavedQuery: ["PUT", "/saved_query/{pk}"],
  getCsrfToken: ["GET", "/security/csrf_token/"],
  login: ["POST", "/security/login"],
  refreshAccessToken: ["POST", "/security/refresh"],
};

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.entries(OPS).map(
  ([operationId, [method, path]]) => ({ method, path, operationId })
);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

  /** Invoke any operation by its `operationId` from {@link SDK_ENDPOINTS}. */
  async call<T>(operationId: string, options: CallOptions = {}, kind: ResponseKind = "json"): Promise<T> {
    const spec = OPS[operationId];
    if (!spec) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const [method, path] = spec;
    const resolved = path.replace(PATH_PARAM, (_match, name: string) => {
      const value = options.path?.[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter "${name}" for ${operationId}`);
      }
      return encodeURIComponent(String(value));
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
    const payload = options.form ?? (options.body === undefined ? undefined : JSON.stringify(options.body));

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeader(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeader(value));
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
            await sleep(this.retryDelay(response, attempt));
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
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${operationId}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `DELETE /annotation_layer/` - bulk delete annotation layers. */
  bulkDeleteAnnotationLayers(options?: CallOptions): Promise<MessageResponse> {
    return this.call("bulkDeleteAnnotationLayers", options);
  }

  /** `GET /annotation_layer/` - list annotation layers. */
  listAnnotationLayers(options?: CallOptions): Promise<ListResponse> {
    return this.call("listAnnotationLayers", options);
  }

  /** `POST /annotation_layer/` - create an annotation layer. */
  createAnnotationLayer(body: JsonObject, options?: CallOptions): Promise<ItemResponse> {
    return this.call("createAnnotationLayer", { ...options, body });
  }

  /** `GET /annotation_layer/_info` - annotation layer API metadata. */
  annotationLayerInfo(options?: CallOptions): Promise<JsonObject> {
    return this.call("annotationLayerInfo", options);
  }

  /** `GET /annotation_layer/related/{column_name}` - related values for a column. */
  annotationLayerRelated(columnName: string, options?: CallOptions): Promise<RelatedResponse> {
    return this.call("annotationLayerRelated", { ...options, path: { column_name: columnName } });
  }

  /** `DELETE /annotation_layer/{pk}` - delete one annotation layer. */
  deleteAnnotationLayer(pk: number, options?: CallOptions): Promise<MessageResponse> {
    return this.call("deleteAnnotationLayer", { ...options, path: { pk } });
  }

  /** `GET /annotation_layer/{pk}` - fetch one annotation layer. */
  getAnnotationLayer(pk: number, options?: CallOptions): Promise<ItemResponse> {
    return this.call("getAnnotationLayer", { ...options, path: { pk } });
  }

  /** `PUT /annotation_layer/{pk}` - update one annotation layer. */
  updateAnnotationLayer(pk: number, body: JsonObject, options?: CallOptions): Promise<ItemResponse> {
    return this.call("updateAnnotationLayer", { ...options, path: { pk }, body });
  }

  /** `DELETE /annotation_layer/{pk}/annotation/` - bulk delete annotations of a layer. */
  bulkDeleteAnnotations(pk: number, options?: CallOptions): Promise<MessageResponse> {
    return this.call("bulkDeleteAnnotations", { ...options, path: { pk } });
  }

  /** `GET /annotation_layer/{pk}/annotation/` - list annotations of a layer. */
  listAnnotations(pk: number, options?: CallOptions): Promise<ListResponse> {
    return this.call("listAnnotations", { ...options, path: { pk } });
  }

  /** `POST /annotation_layer/{pk}/annotation/` - create an annotation. */
  createAnnotation(pk: number, body: JsonObject, options?: CallOptions): Promise<ItemResponse> {
    return this.call("createAnnotation", { ...options, path: { pk }, body });
  }

  /** `DELETE /annotation_layer/{pk}/annotation/{annotation_id}` - delete one annotation. */
  deleteAnnotation(pk: number, annotationId: number, options?: CallOptions): Promise<MessageResponse> {
    return this.call("deleteAnnotation", {
      ...options,
      path: { pk, annotation_id: annotationId },
    });
  }

  /** `GET /annotation_layer/{pk}/annotation/{annotation_id}` - fetch one annotation. */
  getAnnotation(pk: number, annotationId: number, options?: CallOptions): Promise<ItemResponse> {
    return this.call("getAnnotation", { ...options, path: { pk, annotation_id: annotationId } });
  }

  /** `PUT /annotation_layer/{pk}/annotation/{annotation_id}` - update one annotation. */
  updateAnnotation(
    pk: number,
    annotationId: number,
    body: JsonObject,
    options?: CallOptions
  ): Promise<ItemResponse> {
    return this.call("updateAnnotation", {
      ...options,
      path: { pk, annotation_id: annotationId },
      body,
    });
  }

  /** `GET /async_event/` - read the async event stream. */
  listAsyncEvents(options?: CallOptions): Promise<AsyncEventResponse> {
    return this.call("listAsyncEvents", options);
  }

  /** `POST /cachekey/invalidate` - invalidate cache records for datasources. */
  invalidateCache(body: JsonObject, options?: CallOptions): Promise<void> {
    return this.call("invalidateCache", { ...options, body });
  }

  /** `DELETE /chart/` - bulk delete charts. */
  bulkDeleteCharts(options?: CallOptions): Promise<MessageResponse> {
    return this.call("bulkDeleteCharts", options);
  }

  /** `GET /chart/` - list charts. */
  listCharts(options?: CallOptions): Promise<ListResponse> {
    return this.call("listCharts", options);
  }

  /** `POST /chart/` - create a chart. */
  createChart(body: JsonObject, options?: CallOptions): Promise<ItemResponse> {
    return this.call("createChart", { ...options, body });
  }

  /** `GET /chart/_info` - chart API metadata. */
  chartInfo(options?: CallOptions): Promise<JsonObject> {
    return this.call("chartInfo", options);
  }

  /** `POST /chart/data` - run a chart query context. */
  getChartData(body: JsonObject, options?: CallOptions): Promise<JsonObject> {
    return this.call("getChartData", { ...options, body });
  }

  /** `GET /chart/data/{cache_key}` - fetch cached chart data. */
  getChartDataByCacheKey(cacheKey: string, options?: CallOptions): Promise<JsonObject> {
    return this.call("getChartDataByCacheKey", { ...options, path: { cache_key: cacheKey } });
  }

  /** `GET /chart/export/` - export charts as a zip archive. */
  exportCharts(options?: CallOptions): Promise<Blob> {
    return this.call("exportCharts", options, "blob");
  }

  /** `GET /chart/favorite_status/` - favourite status for charts. */
  getChartFavoriteStatus(options?: CallOptions): Promise<FavoriteStatusResponse> {
    return this.call("getChartFavoriteStatus", options);
  }

  /** `POST /chart/import/` - import charts from a multipart upload. */
  importCharts(form: FormData, options?: CallOptions): Promise<MessageResponse> {
    return this.call("importCharts", { ...options, form });
  }

  /** `GET /chart/related/{column_name}` - related values for a chart column. */
  chartRelated(columnName: string, options?: CallOptions): Promise<RelatedResponse> {
    return this.call("chartRelated", { ...options, path: { column_name: columnName } });
  }

  /** `DELETE /chart/{pk}` - delete one chart. */
  deleteChart(pk: number, options?: CallOptions): Promise<MessageResponse> {
    return this.call("deleteChart", { ...options, path: { pk } });
  }

  /** `GET /chart/{pk}` - fetch one chart. */
  getChart(pk: number, options?: CallOptions): Promise<ItemResponse> {
    return this.call("getChart", { ...options, path: { pk } });
  }

  /** `PUT /chart/{pk}` - update one chart. */
  updateChart(pk: number, body: JsonObject, options?: CallOptions): Promise<ItemResponse> {
    return this.call("updateChart", { ...options, path: { pk }, body });
  }

  /** `GET /chart/{pk}/cache_screenshot/` - compute and cache a chart screenshot. */
  cacheChartScreenshot(pk: number, options?: CallOptions): Promise<JsonObject> {
    return this.call("cacheChartScreenshot", { ...options, path: { pk } });
  }

  /** `GET /chart/{pk}/data/` - chart data using the stored query context. */
  getChartDataByChart(pk: number, options?: CallOptions): Promise<JsonObject> {
    return this.call("getChartDataByChart", { ...options, path: { pk } });
  }

  /** `GET /chart/{pk}/screenshot/{digest}/` - cached chart screenshot image. */
  getChartScreenshot(pk: number, digest: string, options?: CallOptions): Promise<Blob> {
    return this.call("getChartScreenshot", { ...options, path: { pk, digest } }, "blob");
  }

  /** `GET /chart/{pk}/thumbnail/{digest}/` - chart thumbnail image. */
  getChartThumbnail(pk: number, digest: string, options?: CallOptions): Promise<Blob> {
    return this.call("getChartThumbnail", { ...options, path: { pk, digest } }, "blob");
  }

  /** `DELETE /css_template/` - bulk delete CSS templates. */
  bulkDeleteCssTemplates(options?: CallOptions): Promise<MessageResponse> {
    return this.call("bulkDeleteCssTemplates", options);
  }

  /** `GET /css_template/` - list CSS templates. */
  listCssTemplates(options?: CallOptions): Promise<ListResponse> {
    return this.call("listCssTemplates", options);
  }

  /** `POST /css_template/` - create a CSS template. */
  createCssTemplate(body: JsonObject, options?: CallOptions): Promise<ItemResponse> {
    return this.call("createCssTemplate", { ...options, body });
  }

  /** `GET /css_template/_info` - CSS template API metadata. */
  cssTemplateInfo(options?: CallOptions): Promise<JsonObject> {
    return this.call("cssTemplateInfo", options);
  }

  /** `GET /css_template/related/{column_name}` - related values for a column. */
  cssTemplateRelated(columnName: string, options?: CallOptions): Promise<RelatedResponse> {
    return this.call("cssTemplateRelated", { ...options, path: { column_name: columnName } });
  }

  /** `DELETE /css_template/{pk}` - delete one CSS template. */
  deleteCssTemplate(pk: number, options?: CallOptions): Promise<MessageResponse> {
    return this.call("deleteCssTemplate", { ...options, path: { pk } });
  }

  /** `GET /css_template/{pk}` - fetch one CSS template. */
  getCssTemplate(pk: number, options?: CallOptions): Promise<ItemResponse> {
    return this.call("getCssTemplate", { ...options, path: { pk } });
  }

  /** `PUT /css_template/{pk}` - update one CSS template. */
  updateCssTemplate(pk: number, body: JsonObject, options?: CallOptions): Promise<ItemResponse> {
    return this.call("updateCssTemplate", { ...options, path: { pk }, body });
  }

  /** `DELETE /dashboard/` - bulk delete dashboards. */
  bulkDeleteDashboards(options?: CallOptions): Promise<MessageResponse> {
    return this.call("bulkDeleteDashboards", options);
  }

  /** `GET /dashboard/` - list dashboards. */
  listDashboards(options?: CallOptions): Promise<ListResponse> {
    return this.call("listDashboards", options);
  }

  /** `POST /dashboard/` - create a dashboard. */
  createDashboard(body: JsonObject, options?: CallOptions): Promise<ItemResponse> {
    return this.call("createDashboard", { ...options, body });
  }

  /** `GET /dashboard/_info` - dashboard API metadata. */
  dashboardInfo(options?: CallOptions): Promise<JsonObject> {
    return this.call("dashboardInfo", options);
  }

  /** `GET /dashboard/export/` - export dashboards as YAML. */
  exportDashboards(options?: CallOptions): Promise<string> {
    return this.call("exportDashboards", options, "text");
  }

  /** `GET /dashboard/favorite_status/` - favourite status for dashboards. */
  getDashboardFavoriteStatus(options?: CallOptions): Promise<FavoriteStatusResponse> {
    return this.call("getDashboardFavoriteStatus", options);
  }

  /** `POST /dashboard/import/` - import dashboards from a multipart upload. */
  importDashboards(form: FormData, options?: CallOptions): Promise<MessageResponse> {
    return this.call("importDashboards", { ...options, form });
  }

  /** `GET /dashboard/related/{column_name}` - related values for a dashboard column. */
  dashboardRelated(columnName: string, options?: CallOptions): Promise<RelatedResponse> {
    return this.call("dashboardRelated", { ...options, path: { column_name: columnName } });
  }

  /** `GET /dashboard/{id_or_slug}` - fetch one dashboard by id or slug. */
  getDashboard(idOrSlug: string | number, options?: CallOptions): Promise<JsonObject> {
    return this.call("getDashboard", { ...options, path: { id_or_slug: idOrSlug } });
  }

  /** `GET /dashboard/{id_or_slug}/charts` - chart definitions of a dashboard. */
  getDashboardCharts(idOrSlug: string | number, options?: CallOptions): Promise<JsonObject> {
    return this.call("getDashboardCharts", { ...options, path: { id_or_slug: idOrSlug } });
  }

  /** `GET /dashboard/{id_or_slug}/datasets` - datasets of a dashboard. */
  getDashboardDatasets(idOrSlug: string | number, options?: CallOptions): Promise<JsonObject> {
    return this.call("getDashboardDatasets", { ...options, path: { id_or_slug: idOrSlug } });
  }

  /** `DELETE /dashboard/{pk}` - delete one dashboard. */
  deleteDashboard(pk: number, options?: CallOptions): Promise<MessageResponse> {
    return this.call("deleteDashboard", { ...options, path: { pk } });
  }

  /** `PUT /dashboard/{pk}` - update one dashboard. */
  updateDashboard(pk: number, body: JsonObject, options?: CallOptions): Promise<ItemResponse> {
    return this.call("updateDashboard", { ...options, path: { pk }, body });
  }

  /** `GET /dashboard/{pk}/thumbnail/{digest}/` - dashboard thumbnail image. */
  getDashboardThumbnail(pk: number, digest: string, options?: CallOptions): Promise<Blob> {
    return this.call("getDashboardThumbnail", { ...options, path: { pk, digest } }, "blob");
  }

  /** `GET /database/` - list databases. */
  listDatabases(options?: CallOptions): Promise<ListResponse> {
    return this.call("listDatabases", options);
  }

  /** `POST /database/` - create a database connection. */
  createDatabase(body: JsonObject, options?: CallOptions): Promise<ItemResponse> {
    return this.call("createDatabase", { ...options, body });
  }

  /** `GET /database/_info` - database API metadata. */
  databaseInfo(options?: CallOptions): Promise<JsonObject> {
    return this.call("databaseInfo", options);
  }

  /** `GET /database/available/` - engines available for new connections. */
  listAvailableDatabases(options?: CallOptions): Promise<AvailableDatabase[]> {
    return this.call("listAvailableDatabases", options);
  }

  /** `GET /database/export/` - export databases and datasets as a zip archive. */
  exportDatabases(options?: CallOptions): Promise<Blob> {
    return this.call("exportDatabases", options, "blob");
  }

  /** `POST /database/import/` - import databases from a multipart upload. */
  importDatabases(form: FormData, options?: CallOptions): Promise<MessageResponse> {
    return this.call("importDatabases", { ...options, form });
  }

  /** `POST /database/test_connection` - test a database connection. */
  testDatabaseConnection(body: JsonObject, options?: CallOptions): Promise<MessageResponse> {
    return this.call("testDatabaseConnection", { ...options, body });
  }

  /** `POST /database/validate_parameters` - validate connection parameters. */
  validateDatabaseParameters(body: JsonObject, options?: CallOptions): Promise<MessageResponse> {
    return this.call("validateDatabaseParameters", { ...options, body });
  }

  /** `DELETE /database/{pk}` - delete one database. */
  deleteDatabase(pk: number, options?: CallOptions): Promise<MessageResponse> {
    return this.call("deleteDatabase", { ...options, path: { pk } });
  }

  /** `GET /database/{pk}` - fetch one database. */
  getDatabase(pk: number, options?: CallOptions): Promise<ItemResponse> {
    return this.call("getDatabase", { ...options, path: { pk } });
  }

  /** `PUT /database/{pk}` - update one database. */
  updateDatabase(pk: number, body: JsonObject, options?: CallOptions): Promise<ItemResponse> {
    return this.call("updateDatabase", { ...options, path: { pk }, body });
  }

  /** `GET /database/{pk}/function_names/` - function names supported by a database. */
  getDatabaseFunctionNames(pk: number, options?: CallOptions): Promise<JsonObject> {
    return this.call("getDatabaseFunctionNames", { ...options, path: { pk } });
  }

  /** `GET /database/{pk}/related_objects/` - charts and dashboards using a database. */
  getDatabaseRelatedObjects(pk: number, options?: CallOptions): Promise<JsonObject> {
    return this.call("getDatabaseRelatedObjects", { ...options, path: { pk } });
  }

  /** `GET /database/{pk}/schemas/` - schemas of a database. */
  getDatabaseSchemas(pk: number, options?: CallOptions): Promise<SchemaListResponse> {
    return this.call("getDatabaseSchemas", { ...options, path: { pk } });
  }

  /** `GET /database/{pk}/select_star/{table_name}/` - SQL select star for a table. */
  getDatabaseSelectStar(
    pk: number,
    tableName: string,
    options?: CallOptions
  ): Promise<SelectStarResponse> {
    return this.call("getDatabaseSelectStar", {
      ...options,
      path: { pk, table_name: tableName },
    });
  }

  /** `GET /database/{pk}/select_star/{table_name}/{schema_name}/` - select star with schema. */
  getDatabaseSelectStarForSchema(
    pk: number,
    tableName: string,
    schemaName: string,
    options?: CallOptions
  ): Promise<SelectStarResponse> {
    return this.call("getDatabaseSelectStarForSchema", {
      ...options,
      path: { pk, table_name: tableName, schema_name: schemaName },
    });
  }

  /** `GET /database/{pk}/table/{table_name}/{schema_name}/` - table metadata. */
  getDatabaseTableMetadata(
    pk: number,
    tableName: string,
    schemaName: string,
    options?: CallOptions
  ): Promise<JsonObject> {
    return this.call("getDatabaseTableMetadata", {
      ...options,
      path: { pk, table_name: tableName, schema_name: schemaName },
    });
  }

  /** `DELETE /dataset/` - bulk delete datasets. */
  bulkDeleteDatasets(options?: CallOptions): Promise<MessageResponse> {
    return this.call("bulkDeleteDatasets", options);
  }

  /** `GET /dataset/` - list datasets. */
  listDatasets(options?: CallOptions): Promise<ListResponse> {
    return this.call("listDatasets", options);
  }

  /** `POST /dataset/` - create a dataset. */
  createDataset(body: JsonObject, options?: CallOptions): Promise<ItemResponse> {
    return this.call("createDataset", { ...options, body });
  }

  /** `GET /dataset/_info` - dataset API metadata. */
  datasetInfo(options?: CallOptions): Promise<JsonObject> {
    return this.call("datasetInfo", options);
  }

  /** `GET /dataset/distinct/{column_name}` - distinct values for a column. */
  datasetDistinct(columnName: string, options?: CallOptions): Promise<DistinctResponse> {
    return this.call("datasetDistinct", { ...options, path: { column_name: columnName } });
  }

  /** `GET /dataset/export/` - export datasets as YAML. */
  exportDatasets(options?: CallOptions): Promise<string> {
    return this.call("exportDatasets", options, "text");
  }

  /** `POST /dataset/import/` - import datasets from a multipart upload. */
  importDatasets(form: FormData, options?: CallOptions): Promise<MessageResponse> {
    return this.call("importDatasets", { ...options, form });
  }

  /** `GET /dataset/related/{column_name}` - related values for a dataset column. */
  datasetRelated(columnName: string, options?: CallOptions): Promise<RelatedResponse> {
    return this.call("datasetRelated", { ...options, path: { column_name: columnName } });
  }

  /** `DELETE /dataset/{pk}` - delete one dataset. */
  deleteDataset(pk: number, options?: CallOptions): Promise<MessageResponse> {
    return this.call("deleteDataset", { ...options, path: { pk } });
  }

  /** `GET /dataset/{pk}` - fetch one dataset. */
  getDataset(pk: number, options?: CallOptions): Promise<ItemResponse> {
    return this.call("getDataset", { ...options, path: { pk } });
  }

  /** `PUT /dataset/{pk}` - update one dataset. */
  updateDataset(pk: number, body: JsonObject, options?: CallOptions): Promise<ItemResponse> {
    return this.call("updateDataset", { ...options, path: { pk }, body });
  }

  /** `DELETE /dataset/{pk}/column/{column_id}` - delete a dataset column. */
  deleteDatasetColumn(pk: number, columnId: number, options?: CallOptions): Promise<MessageResponse> {
    return this.call("deleteDatasetColumn", { ...options, path: { pk, column_id: columnId } });
  }

  /** `DELETE /dataset/{pk}/metric/{metric_id}` - delete a dataset metric. */
  deleteDatasetMetric(pk: number, metricId: number, options?: CallOptions): Promise<MessageResponse> {
    return this.call("deleteDatasetMetric", { ...options, path: { pk, metric_id: metricId } });
  }

  /** `PUT /dataset/{pk}/refresh` - refresh dataset columns. */
  refreshDataset(pk: number, options?: CallOptions): Promise<MessageResponse> {
    return this.call("refreshDataset", { ...options, path: { pk } });
  }

  /** `GET /dataset/{pk}/related_objects` - charts and dashboards using a dataset. */
  getDatasetRelatedObjects(pk: number, options?: CallOptions): Promise<JsonObject> {
    return this.call("getDatasetRelatedObjects", { ...options, path: { pk } });
  }

  /** `GET /log/` - list action logs. */
  listLogs(options?: CallOptions): Promise<ListResponse> {
    return this.call("listLogs", options);
  }

  /** `POST /log/` - record an action log entry. */
  createLog(body: JsonObject, options?: CallOptions): Promise<ItemResponse> {
    return this.call("createLog", { ...options, body });
  }

  /** `GET /log/{pk}` - fetch one action log. */
  getLog(pk: number, options?: CallOptions): Promise<ItemResponse> {
    return this.call("getLog", { ...options, path: { pk } });
  }

  /** `GET /menu/` - menu forest visible to the current user. */
  getMenu(options?: CallOptions): Promise<JsonObject> {
    return this.call("getMenu", options);
  }

  /** `GET /openapi/{version}/_openapi` - OpenAPI document for a given version. */
  getOpenApiSpec(version: string, options?: CallOptions): Promise<JsonObject> {
    return this.call("getOpenApiSpec", { ...options, path: { version } });
  }

  /** `GET /query/` - list queries. */
  listQueries(options?: CallOptions): Promise<ListResponse> {
    return this.call("listQueries", options);
  }

  /** `GET /query/distinct/{column_name}` - distinct values for a query column. */
  queryDistinct(columnName: string, options?: CallOptions): Promise<DistinctResponse> {
    return this.call("queryDistinct", { ...options, path: { column_name: columnName } });
  }

  /** `GET /query/related/{column_name}` - related values for a query column. */
  queryRelated(columnName: string, options?: CallOptions): Promise<RelatedResponse> {
    return this.call("queryRelated", { ...options, path: { column_name: columnName } });
  }

  /** `GET /query/{pk}` - fetch one query. */
  getQuery(pk: number, options?: CallOptions): Promise<ItemResponse> {
    return this.call("getQuery", { ...options, path: { pk } });
  }

  /** `DELETE /report/` - bulk delete report schedules. */
  bulkDeleteReportSchedules(options?: CallOptions): Promise<MessageResponse> {
    return this.call("bulkDeleteReportSchedules", options);
  }

  /** `GET /report/` - list report schedules. */
  listReportSchedules(options?: CallOptions): Promise<ListResponse> {
    return this.call("listReportSchedules", options);
  }

  /** `POST /report/` - create a report schedule. */
  createReportSchedule(body: JsonObject, options?: CallOptions): Promise<ItemResponse> {
    return this.call("createReportSchedule", { ...options, body });
  }

  /** `GET /report/_info` - report schedule API metadata. */
  reportScheduleInfo(options?: CallOptions): Promise<JsonObject> {
    return this.call("reportScheduleInfo", options);
  }

  /** `GET /report/related/{column_name}` - related values for a report column. */
  reportScheduleRelated(columnName: string, options?: CallOptions): Promise<RelatedResponse> {
    return this.call("reportScheduleRelated", { ...options, path: { column_name: columnName } });
  }

  /** `DELETE /report/{pk}` - delete one report schedule. */
  deleteReportSchedule(pk: number, options?: CallOptions): Promise<MessageResponse> {
    return this.call("deleteReportSchedule", { ...options, path: { pk } });
  }

  /** `GET /report/{pk}` - fetch one report schedule. */
  getReportSchedule(pk: number, options?: CallOptions): Promise<ItemResponse> {
    return this.call("getReportSchedule", { ...options, path: { pk } });
  }

  /** `PUT /report/{pk}` - update one report schedule. */
  updateReportSchedule(pk: number, body: JsonObject, options?: CallOptions): Promise<ItemResponse> {
    return this.call("updateReportSchedule", { ...options, path: { pk }, body });
  }

  /** `GET /report/{pk}/log/` - list logs of a report schedule. */
  listReportScheduleLogs(pk: number, options?: CallOptions): Promise<ListResponse> {
    return this.call("listReportScheduleLogs", { ...options, path: { pk } });
  }

  /** `GET /report/{pk}/log/{log_id}` - fetch one report schedule log. */
  getReportScheduleLog(pk: number, logId: number, options?: CallOptions): Promise<ItemResponse> {
    return this.call("getReportScheduleLog", { ...options, path: { pk, log_id: logId } });
  }

  /** `DELETE /saved_query/` - bulk delete saved queries. */
  bulkDeleteSavedQueries(options?: CallOptions): Promise<MessageResponse> {
    return this.call("bulkDeleteSavedQueries", options);
  }

  /** `GET /saved_query/` - list saved queries. */
  listSavedQueries(options?: CallOptions): Promise<ListResponse> {
    return this.call("listSavedQueries", options);
  }

  /** `POST /saved_query/` - create a saved query. */
  createSavedQuery(body: JsonObject, options?: CallOptions): Promise<ItemResponse> {
    return this.call("createSavedQuery", { ...options, body });
  }

  /** `GET /saved_query/_info` - saved query API metadata. */
  savedQueryInfo(options?: CallOptions): Promise<JsonObject> {
    return this.call("savedQueryInfo", options);
  }

  /** `GET /saved_query/distinct/{column_name}` - distinct values for a saved query column. */
  savedQueryDistinct(columnName: string, options?: CallOptions): Promise<DistinctResponse> {
    return this.call("savedQueryDistinct", { ...options, path: { column_name: columnName } });
  }

  /** `GET /saved_query/export/` - export saved queries as a zip archive. */
  exportSavedQueries(options?: CallOptions): Promise<Blob> {
    return this.call("exportSavedQueries", options, "blob");
  }

  /** `POST /saved_query/import/` - import saved queries from a multipart upload. */
  importSavedQueries(form: FormData, options?: CallOptions): Promise<MessageResponse> {
    return this.call("importSavedQueries", { ...options, form });
  }

  /** `GET /saved_query/related/{column_name}` - related values for a saved query column. */
  savedQueryRelated(columnName: string, options?: CallOptions): Promise<RelatedResponse> {
    return this.call("savedQueryRelated", { ...options, path: { column_name: columnName } });
  }

  /** `DELETE /saved_query/{pk}` - delete one saved query. */
  deleteSavedQuery(pk: number, options?: CallOptions): Promise<MessageResponse> {
    return this.call("deleteSavedQuery", { ...options, path: { pk } });
  }

  /** `GET /saved_query/{pk}` - fetch one saved query. */
  getSavedQuery(pk: number, options?: CallOptions): Promise<ItemResponse> {
    return this.call("getSavedQuery", { ...options, path: { pk } });
  }

  /** `PUT /saved_query/{pk}` - update one saved query. */
  updateSavedQuery(pk: number, body: JsonObject, options?: CallOptions): Promise<ItemResponse> {
    return this.call("updateSavedQuery", { ...options, path: { pk }, body });
  }

  /** `GET /security/csrf_token/` - fetch the CSRF token. */
  getCsrfToken(options?: CallOptions): Promise<CsrfTokenResponse> {
    return this.call("getCsrfToken", options);
  }

  /** `POST /security/login` - authenticate and obtain JWT tokens. */
  login(body: JsonObject, options?: CallOptions): Promise<LoginResponse> {
    return this.call("login", { ...options, body });
  }

  /** `POST /security/refresh` - exchange the refresh token for an access token. */
  refreshAccessToken(options?: CallOptions): Promise<RefreshResponse> {
    return this.call("refreshAccessToken", options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
