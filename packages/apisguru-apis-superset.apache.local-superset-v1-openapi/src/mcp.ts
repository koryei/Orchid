import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type CallOptions,
  type EndpointSpec,
  type JsonObject,
  type PathParams,
  type Query,
  type ResponseKind,
} from "./client";
import { isSafePayload, redactText, sanitizeJson, sanitizePathValue } from "./security";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Superset API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-superset.apache.local-superset-v1-openapi";
const SERVER_VERSION = "1.0.0";

const ENDPOINTS: Record<string, EndpointSpec> = {};
for (const endpoint of SDK_ENDPOINTS) {
  ENDPOINTS[endpoint.operationId] = endpoint;
}

const UNSAFE = "Unsafe payload: too deep, too wide, or contains a prototype-polluting key";

/**
 * Guard that inspects the RAW input before Zod copies it into a fresh object:
 * a `__proto__` key would otherwise be lost during that copy and slip through.
 */
const safeObject = z.unknown().superRefine((value, ctx) => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Expected an object" });
    return;
  }
  if (!isSafePayload(value)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: UNSAFE });
  }
});

const querySchema = safeObject
  .pipe(z.record(z.union([z.string(), z.number(), z.boolean()])))
  .describe("Query string parameters, e.g. {\"q\": \"(page:0,page_size:20)\"}");

const bodySchema = safeObject
  .pipe(z.record(z.unknown()))
  .describe("JSON request body matching the operation's OpenAPI schema");

const formSchema = safeObject
  .pipe(z.record(z.union([z.string(), z.number(), z.boolean()])))
  .describe("Multipart form fields; file fields take the uploaded content");

/** Path parameter schema: bounded, and refused when it could escape its segment. */
function pathSchema(name: string, method: string, path: string): z.ZodTypeAny {
  return z
    .union([z.number(), z.string().min(1)])
    .refine(
      (value) => {
        try {
          sanitizePathValue(name, value);
          return true;
        } catch {
          return false;
        }
      },
      { message: `Unsafe path parameter \`${name}\`` }
    )
    .describe(`Path parameter \`${name}\` of ${method} ${path}`);
}

/** Declarative description of one MCP tool. */
interface ToolEntry {
  readonly id: string;
  readonly name: string;
  readonly desc: string;
  readonly query?: boolean;
  readonly body?: "required" | "optional";
  readonly form?: boolean;
  readonly kind?: ResponseKind;
}

const TOOL_ENTRIES: readonly ToolEntry[] = [
  { id: "bulkDeleteAnnotationLayers", name: "bulk_delete_annotation_layers", desc: "Delete several annotation layers at once.", query: true },
  { id: "listAnnotationLayers", name: "list_annotation_layers", desc: "List annotation layers with filtering, sorting and pagination.", query: true },
  { id: "createAnnotationLayer", name: "create_annotation_layer", desc: "Create a new annotation layer.", body: "required" },
  { id: "annotationLayerInfo", name: "annotation_layer_info", desc: "Metadata about the annotation layer API resource.", query: true },
  { id: "annotationLayerRelated", name: "annotation_layer_related", desc: "Related values for one annotation layer column.", query: true },
  { id: "deleteAnnotationLayer", name: "delete_annotation_layer", desc: "Delete one annotation layer by primary key." },
  { id: "getAnnotationLayer", name: "get_annotation_layer", desc: "Fetch one annotation layer by primary key.", query: true },
  { id: "updateAnnotationLayer", name: "update_annotation_layer", desc: "Update one annotation layer.", body: "required" },
  { id: "bulkDeleteAnnotations", name: "bulk_delete_annotations", desc: "Delete several annotations of a layer at once.", query: true },
  { id: "listAnnotations", name: "list_annotations", desc: "List the annotations belonging to a layer.", query: true },
  { id: "createAnnotation", name: "create_annotation", desc: "Create an annotation inside a layer.", body: "required" },
  { id: "deleteAnnotation", name: "delete_annotation", desc: "Delete one annotation of a layer." },
  { id: "getAnnotation", name: "get_annotation", desc: "Fetch one annotation of a layer.", query: true },
  { id: "updateAnnotation", name: "update_annotation", desc: "Update one annotation of a layer.", body: "required" },
  { id: "listAsyncEvents", name: "list_async_events", desc: "Read pending async query events for the current user.", query: true },
  { id: "invalidateCache", name: "invalidate_cache", desc: "Invalidate cached results for a list of datasources.", body: "required" },
  { id: "bulkDeleteCharts", name: "bulk_delete_charts", desc: "Delete several charts at once.", query: true },
  { id: "listCharts", name: "list_charts", desc: "List charts with filtering, sorting and pagination.", query: true },
  { id: "createChart", name: "create_chart", desc: "Create a new chart.", body: "required" },
  { id: "chartInfo", name: "chart_info", desc: "Metadata about the chart API resource.", query: true },
  { id: "getChartData", name: "get_chart_data", desc: "Run a chart query context and return payload data.", body: "required" },
  { id: "getChartDataByCacheKey", name: "get_chart_data_by_cache_key", desc: "Fetch cached chart data for a query context cache key." },
  { id: "exportCharts", name: "export_charts", desc: "Export charts, datasets and databases as a zip archive.", query: true, kind: "blob" },
  { id: "getChartFavoriteStatus", name: "get_chart_favorite_status", desc: "Favourite status of charts for the current user.", query: true },
  { id: "importCharts", name: "import_charts", desc: "Import charts from a zip upload.", form: true },
  { id: "chartRelated", name: "chart_related", desc: "Related values for one chart column, e.g. owners.", query: true },
  { id: "deleteChart", name: "delete_chart", desc: "Delete one chart by primary key." },
  { id: "getChart", name: "get_chart", desc: "Fetch one chart by primary key.", query: true },
  { id: "updateChart", name: "update_chart", desc: "Update one chart.", body: "required" },
  { id: "cacheChartScreenshot", name: "cache_chart_screenshot", desc: "Compute and cache a screenshot of a chart.", query: true },
  { id: "getChartDataByChart", name: "get_chart_data_by_chart", desc: "Chart data using the query context stored with the chart.", query: true },
  { id: "getChartScreenshot", name: "get_chart_screenshot", desc: "Fetch a cached chart screenshot image.", kind: "blob" },
  { id: "getChartThumbnail", name: "get_chart_thumbnail", desc: "Compute or fetch a chart thumbnail image.", kind: "blob" },
  { id: "bulkDeleteCssTemplates", name: "bulk_delete_css_templates", desc: "Delete several CSS templates at once.", query: true },
  { id: "listCssTemplates", name: "list_css_templates", desc: "List CSS templates.", query: true },
  { id: "createCssTemplate", name: "create_css_template", desc: "Create a CSS template.", body: "required" },
  { id: "cssTemplateInfo", name: "css_template_info", desc: "Metadata about the CSS template API resource.", query: true },
  { id: "cssTemplateRelated", name: "css_template_related", desc: "Related values for one CSS template column.", query: true },
  { id: "deleteCssTemplate", name: "delete_css_template", desc: "Delete one CSS template by primary key." },
  { id: "getCssTemplate", name: "get_css_template", desc: "Fetch one CSS template by primary key.", query: true },
  { id: "updateCssTemplate", name: "update_css_template", desc: "Update one CSS template.", body: "required" },
  { id: "bulkDeleteDashboards", name: "bulk_delete_dashboards", desc: "Delete several dashboards at once.", query: true },
  { id: "listDashboards", name: "list_dashboards", desc: "List dashboards with filtering, sorting and pagination.", query: true },
  { id: "createDashboard", name: "create_dashboard", desc: "Create a new dashboard.", body: "required" },
  { id: "dashboardInfo", name: "dashboard_info", desc: "Metadata about the dashboard API resource.", query: true },
  { id: "exportDashboards", name: "export_dashboards", desc: "Export dashboards as YAML.", query: true, kind: "text" },
  { id: "getDashboardFavoriteStatus", name: "get_dashboard_favorite_status", desc: "Favourite status of dashboards for the current user.", query: true },
  { id: "importDashboards", name: "import_dashboards", desc: "Import dashboards from a zip or JSON upload.", form: true },
  { id: "dashboardRelated", name: "dashboard_related", desc: "Related values for one dashboard column, e.g. owners.", query: true },
  { id: "getDashboard", name: "get_dashboard", desc: "Fetch one dashboard by numeric id or slug." },
  { id: "getDashboardCharts", name: "get_dashboard_charts", desc: "Chart definitions of a dashboard." },
  { id: "getDashboardDatasets", name: "get_dashboard_datasets", desc: "Datasets used by a dashboard, with render metadata." },
  { id: "deleteDashboard", name: "delete_dashboard", desc: "Delete one dashboard by primary key." },
  { id: "updateDashboard", name: "update_dashboard", desc: "Update one dashboard.", body: "required" },
  { id: "getDashboardThumbnail", name: "get_dashboard_thumbnail", desc: "Fetch or compute a dashboard thumbnail image.", query: true, kind: "blob" },
  { id: "listDatabases", name: "list_databases", desc: "List database connections.", query: true },
  { id: "createDatabase", name: "create_database", desc: "Create a database connection.", body: "required" },
  { id: "databaseInfo", name: "database_info", desc: "Metadata about the database API resource.", query: true },
  { id: "listAvailableDatabases", name: "list_available_databases", desc: "Engines and drivers available for new connections." },
  { id: "exportDatabases", name: "export_databases", desc: "Export databases and their datasets as a zip archive.", query: true, kind: "blob" },
  { id: "importDatabases", name: "import_databases", desc: "Import databases from a zip upload.", form: true },
  { id: "testDatabaseConnection", name: "test_database_connection", desc: "Test a database connection with the given parameters.", body: "required" },
  { id: "validateDatabaseParameters", name: "validate_database_parameters", desc: "Validate DB-specific connection parameters.", body: "required" },
  { id: "deleteDatabase", name: "delete_database", desc: "Delete one database connection by primary key." },
  { id: "getDatabase", name: "get_database", desc: "Fetch one database connection by primary key.", query: true },
  { id: "updateDatabase", name: "update_database", desc: "Update one database connection.", body: "required" },
  { id: "getDatabaseFunctionNames", name: "get_database_function_names", desc: "Function names supported by a database." },
  { id: "getDatabaseRelatedObjects", name: "get_database_related_objects", desc: "Charts and dashboards that use a database." },
  { id: "getDatabaseSchemas", name: "get_database_schemas", desc: "All schemas available in a database.", query: true },
  { id: "getDatabaseSelectStar", name: "get_database_select_star", desc: "SQL SELECT * statement for a table.", query: true },
  { id: "getDatabaseSelectStarForSchema", name: "get_database_select_star_for_schema", desc: "SQL SELECT * statement for a table in a schema." },
  { id: "getDatabaseTableMetadata", name: "get_database_table_metadata", desc: "Columns, indexes and keys of a table." },
  { id: "bulkDeleteDatasets", name: "bulk_delete_datasets", desc: "Delete several datasets at once.", query: true },
  { id: "listDatasets", name: "list_datasets", desc: "List datasets.", query: true },
  { id: "createDataset", name: "create_dataset", desc: "Create a dataset from a database table.", body: "required" },
  { id: "datasetInfo", name: "dataset_info", desc: "Metadata about the dataset API resource.", query: true },
  { id: "datasetDistinct", name: "dataset_distinct", desc: "Distinct values of one dataset column.", query: true },
  { id: "exportDatasets", name: "export_datasets", desc: "Export datasets as YAML.", query: true, kind: "text" },
  { id: "importDatasets", name: "import_datasets", desc: "Import datasets from a zip or YAML upload.", form: true },
  { id: "datasetRelated", name: "dataset_related", desc: "Related values for one dataset column.", query: true },
  { id: "deleteDataset", name: "delete_dataset", desc: "Delete one dataset by primary key." },
  { id: "getDataset", name: "get_dataset", desc: "Fetch one dataset by primary key.", query: true },
  { id: "updateDataset", name: "update_dataset", desc: "Update one dataset.", query: true, body: "required" },
  { id: "deleteDatasetColumn", name: "delete_dataset_column", desc: "Delete one column of a dataset." },
  { id: "deleteDatasetMetric", name: "delete_dataset_metric", desc: "Delete one metric of a dataset." },
  { id: "refreshDataset", name: "refresh_dataset", desc: "Refresh columns and metrics of a dataset from its source." },
  { id: "getDatasetRelatedObjects", name: "get_dataset_related_objects", desc: "Charts and dashboards that use a dataset." },
  { id: "listLogs", name: "list_logs", desc: "List action log entries.", query: true },
  { id: "createLog", name: "create_log", desc: "Record an action log entry.", body: "required" },
  { id: "getLog", name: "get_log", desc: "Fetch one action log entry.", query: true },
  { id: "getMenu", name: "get_menu", desc: "Menu tree the current user has access to." },
  { id: "getOpenApiSpec", name: "get_openapi_spec", desc: "OpenAPI document for a given API version." },
  { id: "listQueries", name: "list_queries", desc: "List executed queries.", query: true },
  { id: "queryDistinct", name: "query_distinct", desc: "Distinct values of one query column.", query: true },
  { id: "queryRelated", name: "query_related", desc: "Related values for one query column.", query: true },
  { id: "getQuery", name: "get_query", desc: "Fetch one query by primary key.", query: true },
  { id: "bulkDeleteReportSchedules", name: "bulk_delete_report_schedules", desc: "Delete several report schedules at once.", query: true },
  { id: "listReportSchedules", name: "list_report_schedules", desc: "List report schedules and alerts.", query: true },
  { id: "createReportSchedule", name: "create_report_schedule", desc: "Create a report schedule or alert.", body: "required" },
  { id: "reportScheduleInfo", name: "report_schedule_info", desc: "Metadata about the report schedule API resource.", query: true },
  { id: "reportScheduleRelated", name: "report_schedule_related", desc: "Related values for one report schedule column.", query: true },
  { id: "deleteReportSchedule", name: "delete_report_schedule", desc: "Delete one report schedule by primary key." },
  { id: "getReportSchedule", name: "get_report_schedule", desc: "Fetch one report schedule by primary key.", query: true },
  { id: "updateReportSchedule", name: "update_report_schedule", desc: "Update one report schedule.", body: "required" },
  { id: "listReportScheduleLogs", name: "list_report_schedule_logs", desc: "List execution logs of a report schedule.", query: true },
  { id: "getReportScheduleLog", name: "get_report_schedule_log", desc: "Fetch one execution log of a report schedule.", query: true },
  { id: "bulkDeleteSavedQueries", name: "bulk_delete_saved_queries", desc: "Delete several saved queries at once.", query: true },
  { id: "listSavedQueries", name: "list_saved_queries", desc: "List saved SQL queries.", query: true },
  { id: "createSavedQuery", name: "create_saved_query", desc: "Save a SQL query.", body: "required" },
  { id: "savedQueryInfo", name: "saved_query_info", desc: "Metadata about the saved query API resource.", query: true },
  { id: "savedQueryDistinct", name: "saved_query_distinct", desc: "Distinct values of one saved query column.", query: true },
  { id: "exportSavedQueries", name: "export_saved_queries", desc: "Export saved queries as a zip archive.", query: true, kind: "blob" },
  { id: "importSavedQueries", name: "import_saved_queries", desc: "Import saved queries from a zip upload.", form: true },
  { id: "savedQueryRelated", name: "saved_query_related", desc: "Related values for one saved query column.", query: true },
  { id: "deleteSavedQuery", name: "delete_saved_query", desc: "Delete one saved query by primary key." },
  { id: "getSavedQuery", name: "get_saved_query", desc: "Fetch one saved query by primary key.", query: true },
  { id: "updateSavedQuery", name: "update_saved_query", desc: "Update one saved query.", body: "required" },
  { id: "getCsrfToken", name: "get_csrf_token", desc: "Fetch the CSRF token used for state-changing calls." },
  { id: "login", name: "login", desc: "Authenticate and obtain JWT access and refresh tokens.", body: "required" },
  { id: "refreshAccessToken", name: "refresh_access_token", desc: "Exchange the refresh token for a new access token." },
];

function toFormData(fields: Record<string, string | number | boolean>): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    form.append(key, String(value));
  }
  return form;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "" : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const status = error instanceof ApiError ? error.status : 0;
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactText(raw);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function makeTool(entry: ToolEntry, client: OrchidClient): McpTool {
  const endpoint = ENDPOINTS[entry.id];
  if (!endpoint) {
    throw new Error(`Unknown operation: ${entry.id}`);
  }
  const { method, path } = endpoint;
  const pathNames = [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");

  const shape: z.ZodRawShape = {};
  for (const name of pathNames) {
    shape[name] = pathSchema(name, method, path);
  }
  if (entry.query) {
    shape.query = querySchema.optional();
  }
  if (entry.body === "required") {
    shape.body = bodySchema;
  }
  if (entry.body === "optional") {
    shape.body = bodySchema.optional();
  }
  if (entry.form) {
    shape.form = formSchema;
  }
  const inputSchema = z.object(shape).strict();
  const kind: ResponseKind = entry.kind ?? "json";

  return {
    name: entry.name,
    description: entry.desc,
    method,
    path,
    operationId: entry.id,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return {
          content: [{ type: "text", text: `Invalid input: ${redactText(parsed.error.message)}` }],
          isError: true,
        };
      }
      const raw = parsed.data as Record<string, unknown>;
      const pathParams: PathParams = {};
      for (const name of pathNames) {
        const value = raw[name];
        if (typeof value === "string" || typeof value === "number") {
          pathParams[name] = value;
        }
      }
      const options: CallOptions = { path: pathParams };
      if (entry.query && typeof raw.query === "object" && raw.query !== null) {
        options.query = sanitizeJson(raw.query) as Query;
      }
      if (typeof raw.body === "object" && raw.body !== null) {
        options.body = sanitizeJson(raw.body) as JsonObject;
      }
      if (entry.form && typeof raw.form === "object" && raw.form !== null) {
        options.form = toFormData(raw.form as Record<string, string | number | boolean>);
      }
      try {
        return textResult(await client.call(entry.id, options, kind));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_ENTRIES.map((entry) => makeTool(entry, client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((candidate) => candidate.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactText(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
