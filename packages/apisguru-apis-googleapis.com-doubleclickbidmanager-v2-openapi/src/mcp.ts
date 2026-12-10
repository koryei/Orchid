import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ListQueriesResponse,
  type ListReportsResponse,
  type Query,
  type Report,
  type RunQueryRequest,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Bid Manager API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-doubleclickbidmanager-v2-openapi";
const SERVER_VERSION = "0.0.1";

const commonSchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
    accessToken: z.string().min(1).optional().describe("OAuth access token"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
    callback: z.string().min(1).optional().describe("JSONP callback name"),
    fields: z.string().min(1).optional().describe("Selector for fields in a partial response"),
    key: z.string().min(1).optional().describe("API key"),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Return indented JSON"),
    quotaUser: z.string().max(40).optional().describe("Quota user identifier (max 40 chars)"),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
  })
  .strict();

const pagingShape = {
  orderBy: z.string().min(1).optional().describe("Field ordering, e.g. \"metadata.title desc\""),
  pageSize: z.number().int().min(1).max(100).optional().describe("Results per page (1-100)"),
  pageToken: z.string().min(1).optional().describe("Page token from a previous list call"),
};

const calendarDateSchema = z
  .object({
    day: z.number().int().optional(),
    month: z.number().int().optional(),
    year: z.number().int().optional(),
  })
  .strict();

const dataRangeSchema = z
  .object({
    range: z
      .enum([
        "RANGE_UNSPECIFIED",
        "CUSTOM_DATES",
        "CURRENT_DAY",
        "PREVIOUS_DAY",
        "WEEK_TO_DATE",
        "MONTH_TO_DATE",
        "QUARTER_TO_DATE",
        "YEAR_TO_DATE",
        "PREVIOUS_WEEK",
        "PREVIOUS_MONTH",
        "PREVIOUS_QUARTER",
        "PREVIOUS_YEAR",
        "LAST_7_DAYS",
        "LAST_30_DAYS",
        "LAST_90_DAYS",
        "LAST_365_DAYS",
        "ALL_TIME",
        "LAST_14_DAYS",
        "LAST_60_DAYS",
      ])
      .optional(),
    customStartDate: calendarDateSchema.optional(),
    customEndDate: calendarDateSchema.optional(),
  })
  .strict();

const filterPairSchema = z
  .object({ type: z.string().optional(), value: z.string().optional() })
  .strict();

const pathQueryOptionsFilterSchema = z
  .object({
    filter: z.string().optional(),
    match: z.enum(["UNKNOWN", "EXACT", "PARTIAL", "BEGINS_WITH", "WILDCARD_EXPRESSION"]).optional(),
    values: z.array(z.string()).optional(),
  })
  .strict();

const eventFilterSchema = z
  .object({ dimensionFilter: pathQueryOptionsFilterSchema.optional() })
  .strict();

const disjunctiveMatchStatementSchema = z
  .object({ eventFilters: z.array(eventFilterSchema).optional() })
  .strict();

const ruleSchema = z
  .object({
    name: z.string().optional(),
    disjunctiveMatchStatements: z.array(disjunctiveMatchStatementSchema).optional(),
  })
  .strict();

const channelGroupingSchema = z
  .object({
    name: z.string().optional(),
    fallbackName: z.string().optional(),
    rules: z.array(ruleSchema).optional(),
  })
  .strict();

const pathFilterSchema = z
  .object({
    eventFilters: z.array(eventFilterSchema).optional(),
    pathMatchPosition: z.enum(["PATH_MATCH_POSITION_UNSPECIFIED", "ANY", "FIRST", "LAST"]).optional(),
  })
  .strict();

const pathQueryOptionsSchema = z
  .object({
    channelGrouping: channelGroupingSchema.optional(),
    pathFilters: z.array(pathFilterSchema).optional(),
  })
  .strict();

const optionsSchema = z
  .object({
    includeOnlyTargetedUserLists: z.boolean().optional(),
    pathQueryOptions: pathQueryOptionsSchema.optional(),
  })
  .strict();

const parametersSchema = z
  .object({
    type: z
      .enum([
        "REPORT_TYPE_UNSPECIFIED",
        "STANDARD",
        "INVENTORY_AVAILABILITY",
        "AUDIENCE_COMPOSITION",
        "FLOODLIGHT",
        "YOUTUBE",
        "GRP",
        "YOUTUBE_PROGRAMMATIC_GUARANTEED",
        "REACH",
        "UNIQUE_REACH_AUDIENCE",
        "FULL_PATH",
        "PATH_ATTRIBUTION",
      ])
      .optional(),
    groupBys: z.array(z.string()).optional(),
    filters: z.array(filterPairSchema).optional(),
    metrics: z.array(z.string()).optional(),
    options: optionsSchema.optional(),
  })
  .strict();

const queryMetadataSchema = z
  .object({
    title: z.string().optional(),
    dataRange: dataRangeSchema.optional(),
    format: z.enum(["FORMAT_UNSPECIFIED", "CSV", "XLSX"]).optional(),
    sendNotification: z.boolean().optional(),
    shareEmailAddress: z.array(z.string()).optional(),
  })
  .strict();

const queryScheduleSchema = z
  .object({
    endDate: calendarDateSchema.optional(),
    frequency: z
      .enum([
        "FREQUENCY_UNSPECIFIED",
        "ONE_TIME",
        "DAILY",
        "WEEKLY",
        "SEMI_MONTHLY",
        "MONTHLY",
        "QUARTERLY",
        "YEARLY",
      ])
      .optional(),
    nextRunTimezoneCode: z.string().optional(),
    startDate: calendarDateSchema.optional(),
  })
  .strict();

const querySchema = z
  .object({
    queryId: z.string().optional(),
    metadata: queryMetadataSchema.optional(),
    params: parametersSchema.optional(),
    schedule: queryScheduleSchema.optional(),
  })
  .strict();

const runQueryRequestSchema = z.object({ dataRange: dataRangeSchema.optional() }).strict();

const listQueriesSchema = z.object({ ...pagingShape, ...commonSchema.shape }).strict();

const createQuerySchema = z.object({ body: querySchema, ...commonSchema.shape }).strict();

const queryIdSchema = z
  .object({
    queryId: z.string().min(1).describe("Required. ID of the query"),
    ...commonSchema.shape,
  })
  .strict();

const listReportsSchema = z
  .object({
    queryId: z.string().min(1).describe("Required. ID of the query"),
    ...pagingShape,
    ...commonSchema.shape,
  })
  .strict();

const getReportSchema = z
  .object({
    queryId: z.string().min(1).describe("Required. ID of the query the report belongs to"),
    reportId: z.string().min(1).describe("Required. ID of the report"),
    ...commonSchema.shape,
  })
  .strict();

const runQuerySchema = z
  .object({
    queryId: z.string().min(1).describe("Required. ID of the query to run"),
    synchronous: z
      .boolean()
      .optional()
      .describe("Wait for the query to finish instead of returning immediately"),
    body: runQueryRequestSchema.optional(),
    ...commonSchema.shape,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "queries_list",
      description: "List queries created by the current user (GET /queries).",
      method: "GET",
      path: "/queries",
      operationId: "doubleclickbidmanager.queries.list",
      inputSchema: listQueriesSchema,
      handler: (input) =>
        run(listQueriesSchema, input, (parsed): Promise<ListQueriesResponse> => client.listQueries(parsed)),
    },
    {
      name: "queries_create",
      description: "Create a new query (POST /queries).",
      method: "POST",
      path: "/queries",
      operationId: "doubleclickbidmanager.queries.create",
      inputSchema: createQuerySchema,
      handler: (input) =>
        run(createQuerySchema, input, ({ body, ...params }): Promise<Query> =>
          client.createQuery(body, params)
        ),
    },
    {
      name: "queries_delete",
      description: "Delete a query and its associated reports (DELETE /queries/{queryId}).",
      method: "DELETE",
      path: "/queries/{queryId}",
      operationId: "doubleclickbidmanager.queries.delete",
      inputSchema: queryIdSchema,
      handler: (input) =>
        run(queryIdSchema, input, async ({ queryId, ...params }): Promise<Record<string, never>> => {
          await client.deleteQuery(queryId, params);
          return {};
        }),
    },
    {
      name: "queries_get",
      description: "Retrieve a single query by ID (GET /queries/{queryId}).",
      method: "GET",
      path: "/queries/{queryId}",
      operationId: "doubleclickbidmanager.queries.get",
      inputSchema: queryIdSchema,
      handler: (input) =>
        run(queryIdSchema, input, ({ queryId, ...params }): Promise<Query> =>
          client.getQuery(queryId, params)
        ),
    },
    {
      name: "queries_reports_list",
      description: "List reports associated with a query (GET /queries/{queryId}/reports).",
      method: "GET",
      path: "/queries/{queryId}/reports",
      operationId: "doubleclickbidmanager.queries.reports.list",
      inputSchema: listReportsSchema,
      handler: (input) =>
        run(listReportsSchema, input, ({ queryId, ...params }): Promise<ListReportsResponse> =>
          client.listReports(queryId, params)
        ),
    },
    {
      name: "queries_reports_get",
      description: "Retrieve one report of a query (GET /queries/{queryId}/reports/{reportId}).",
      method: "GET",
      path: "/queries/{queryId}/reports/{reportId}",
      operationId: "doubleclickbidmanager.queries.reports.get",
      inputSchema: getReportSchema,
      handler: (input) =>
        run(getReportSchema, input, ({ queryId, reportId, ...params }): Promise<Report> =>
          client.getReport(queryId, reportId, params)
        ),
    },
    {
      name: "queries_run",
      description: "Run a stored query to generate a report (POST /queries/{queryId}:run).",
      method: "POST",
      path: "/queries/{queryId}:run",
      operationId: "doubleclickbidmanager.queries.run",
      inputSchema: runQuerySchema,
      handler: (input) =>
        run(runQuerySchema, input, ({ queryId, synchronous, body, ...params }): Promise<Report> =>
          client.runQuery(queryId, body ?? {}, { ...params, synchronous })
        ),
    },
  ];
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
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
