import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CommonParams,
  type ListAnomaliesParams,
  type QueryMetricSetRequest,
  type SearchAppsParams,
  type SearchErrorIssuesParams,
  type SearchErrorReportsParams,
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

/** Semantic MCP server exposing every operation of the API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-playdeveloperreporting-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector for a partial response."),
  key: z.string().min(1).optional().describe("API key for the project."),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return indented JSON."),
  quotaUser: z.string().max(40).optional().describe("Quota identity for server-side apps."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media."),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol for media."),
};

const intervalShape = {
  "interval.startTime.year": z.number().int().optional(),
  "interval.startTime.month": z.number().int().optional(),
  "interval.startTime.day": z.number().int().optional(),
  "interval.startTime.hours": z.number().int().optional(),
  "interval.startTime.minutes": z.number().int().optional(),
  "interval.startTime.seconds": z.number().int().optional(),
  "interval.startTime.nanos": z.number().int().optional(),
  "interval.startTime.timeZone.id": z.string().optional(),
  "interval.startTime.timeZone.version": z.string().optional(),
  "interval.startTime.utcOffset": z.string().optional(),
  "interval.endTime.year": z.number().int().optional(),
  "interval.endTime.month": z.number().int().optional(),
  "interval.endTime.day": z.number().int().optional(),
  "interval.endTime.hours": z.number().int().optional(),
  "interval.endTime.minutes": z.number().int().optional(),
  "interval.endTime.seconds": z.number().int().optional(),
  "interval.endTime.nanos": z.number().int().optional(),
  "interval.endTime.timeZone.id": z.string().optional(),
  "interval.endTime.timeZone.version": z.string().optional(),
  "interval.endTime.utcOffset": z.string().optional(),
};

const searchAppsSchema = z
  .object({
    pageSize: z.number().int().min(0).optional().describe("Maximum number of apps to return."),
    pageToken: z.string().min(1).optional().describe("Page token from a previous search call."),
    ...commonShape,
  })
  .strict();

const metricSetNameSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Required. Resource name, e.g. apps/{app}/stuckBackgroundWakelockRateMetricSet"),
    ...commonShape,
  })
  .strict();

const dateTimeShape = {
  year: z.number().int().optional(),
  month: z.number().int().optional(),
  day: z.number().int().optional(),
  hours: z.number().int().optional(),
  minutes: z.number().int().optional(),
  seconds: z.number().int().optional(),
  nanos: z.number().int().optional(),
  utcOffset: z.string().optional(),
  timeZone: z
    .object({ id: z.string().optional(), version: z.string().optional() })
    .strict()
    .optional(),
};

const timelineSpecSchema = z
  .object({
    aggregationPeriod: z
      .enum(["AGGREGATION_PERIOD_UNSPECIFIED", "HOURLY", "DAILY", "FULL_RANGE"])
      .optional(),
    startTime: z.object(dateTimeShape).strict().optional(),
    endTime: z.object(dateTimeShape).strict().optional(),
  })
  .strict();

const queryMetricSetSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Required. Resource name, e.g. apps/{app}/stuckBackgroundWakelockRateMetricSet"),
    body: z
      .object({
        dimensions: z.array(z.string()).optional(),
        metrics: z.array(z.string()).optional(),
        filter: z.string().optional(),
        pageSize: z.number().int().min(0).optional(),
        pageToken: z.string().optional(),
        timelineSpec: timelineSpecSchema.optional(),
        userCohort: z
          .enum(["USER_COHORT_UNSPECIFIED", "OS_PUBLIC", "OS_BETA", "APP_TESTERS"])
          .optional(),
      })
      .strict()
      .optional()
      .describe("Query request payload."),
    ...commonShape,
  })
  .strict();

const listAnomaliesSchema = z
  .object({
    parent: z.string().min(1).describe("Required. Parent app, format apps/{app}."),
    filter: z.string().optional().describe("AIP-160 filtering criteria for anomalies."),
    pageSize: z.number().int().min(0).optional().describe("Maximum number of anomalies to return."),
    pageToken: z.string().min(1).optional().describe("Page token from a previous list call."),
    ...commonShape,
  })
  .strict();

const searchErrorIssuesSchema = z
  .object({
    parent: z.string().min(1).describe("Required. Parent app, format apps/{app}."),
    filter: z.string().optional().describe("AIP-160 predicate selecting a subset of issues."),
    orderBy: z.string().optional().describe("Ordering field and operation, e.g. distinctUsers desc."),
    pageSize: z.number().int().min(0).optional().describe("Maximum number of issues to return."),
    pageToken: z.string().min(1).optional().describe("Page token from a previous search call."),
    ...intervalShape,
    ...commonShape,
  })
  .strict();

const searchErrorReportsSchema = z
  .object({
    parent: z.string().min(1).describe("Required. Parent app, format apps/{app}."),
    filter: z.string().optional().describe("AIP-160 predicate selecting a subset of reports."),
    pageSize: z.number().int().min(0).optional().describe("Maximum number of reports to return."),
    pageToken: z.string().min(1).optional().describe("Page token from a previous search call."),
    ...intervalShape,
    ...commonShape,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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

/** Split a strict input object into the resource name and the query parameters. */
function splitName(
  input: Record<string, unknown>,
  field: string
): { name: string; query: CommonParams } {
  const { [field]: name, ...rest } = input;
  return { name: String(name), query: rest as CommonParams };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "apps_search",
      description: "Searches for Play apps accessible by the user (GET /v1beta1/apps:search).",
      method: "GET",
      path: "/v1beta1/apps:search",
      operationId: "playdeveloperreporting.apps.search",
      inputSchema: searchAppsSchema,
      handler: (input) =>
        run(searchAppsSchema, input, async (parsed) => {
          const { pageSize, pageToken, ...query } = parsed;
          return client.searchApps({ ...query, pageSize, pageToken } as SearchAppsParams);
        }),
    },
    {
      name: "metric_set_get",
      description:
        "Describes the properties of a metric set such as stuck background wakelock rate (GET /v1beta1/{name}).",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "playdeveloperreporting.vitals.stuckbackgroundwakelockrate.get",
      inputSchema: metricSetNameSchema,
      handler: (input) =>
        run(metricSetNameSchema, input, async (parsed) => {
          const { name, query } = splitName(parsed, "name");
          return client.getMetricSet(name, query);
        }),
    },
    {
      name: "apps_fetch_release_filter_options",
      description:
        "Describes filtering options for releases of an app (GET /v1beta1/{name}:fetchReleaseFilterOptions).",
      method: "GET",
      path: "/v1beta1/{name}:fetchReleaseFilterOptions",
      operationId: "playdeveloperreporting.apps.fetchReleaseFilterOptions",
      inputSchema: metricSetNameSchema,
      handler: (input) =>
        run(metricSetNameSchema, input, async (parsed) => {
          const { name, query } = splitName(parsed, "name");
          return client.fetchReleaseFilterOptions(name, query);
        }),
    },
    {
      name: "metric_set_query",
      description:
        "Queries the metrics of a metric set, e.g. stuck background wakelock rate (POST /v1beta1/{name}:query).",
      method: "POST",
      path: "/v1beta1/{name}:query",
      operationId: "playdeveloperreporting.vitals.stuckbackgroundwakelockrate.query",
      inputSchema: queryMetricSetSchema,
      handler: (input) =>
        run(queryMetricSetSchema, input, async (parsed) => {
          const { name, body, ...query } = parsed;
          return client.queryMetricSet(
            name,
            (body ?? {}) as QueryMetricSetRequest,
            query as CommonParams
          );
        }),
    },
    {
      name: "anomalies_list",
      description:
        "Lists anomalies detected in any of the app datasets (GET /v1beta1/{parent}/anomalies).",
      method: "GET",
      path: "/v1beta1/{parent}/anomalies",
      operationId: "playdeveloperreporting.anomalies.list",
      inputSchema: listAnomaliesSchema,
      handler: (input) =>
        run(listAnomaliesSchema, input, async (parsed) => {
          const { parent, ...query } = parsed;
          return client.listAnomalies(parent, query as ListAnomaliesParams);
        }),
    },
    {
      name: "error_issues_search",
      description:
        "Searches all error issues in which error reports have been grouped (GET /v1beta1/{parent}/errorIssues:search).",
      method: "GET",
      path: "/v1beta1/{parent}/errorIssues:search",
      operationId: "playdeveloperreporting.vitals.errors.issues.search",
      inputSchema: searchErrorIssuesSchema,
      handler: (input) =>
        run(searchErrorIssuesSchema, input, async (parsed) => {
          const { parent, ...query } = parsed;
          return client.searchErrorIssues(parent, query as SearchErrorIssuesParams);
        }),
    },
    {
      name: "error_reports_search",
      description:
        "Searches all error reports received for an app (GET /v1beta1/{parent}/errorReports:search).",
      method: "GET",
      path: "/v1beta1/{parent}/errorReports:search",
      operationId: "playdeveloperreporting.vitals.errors.reports.search",
      inputSchema: searchErrorReportsSchema,
      handler: (input) =>
        run(searchErrorReportsSchema, input, async (parsed) => {
          const { parent, ...query } = parsed;
          return client.searchErrorReports(parent, query as SearchErrorReportsParams);
        }),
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
