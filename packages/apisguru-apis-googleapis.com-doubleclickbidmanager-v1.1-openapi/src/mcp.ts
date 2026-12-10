import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ListQueriesResponse,
  type ListReportsResponse,
  type Query,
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

/** Semantic MCP server exposing every operation of the DoubleClick Bid Manager API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-doubleclickbidmanager-v1.1-openapi";
const SERVER_VERSION = "0.0.1";

const googleQuerySchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
    accessToken: z.string().min(1).optional().describe("OAuth access token"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
    callback: z.string().min(1).optional().describe("JSONP callback name"),
    fields: z.string().min(1).optional().describe("Selector of fields to include in a partial response"),
    key: z.string().min(1).optional().describe("API key for the project"),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Return indented response"),
    quotaUser: z.string().max(40).optional().describe("Quota bucket identifier"),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media"),
    uploadType: z.string().min(1).optional().describe("Legacy upload type for media"),
  })
  .strict();

const pagingSchema = {
  pageSize: z.number().int().min(1).max(100).optional().describe("Maximum results per page (1-100, default 100)"),
  pageToken: z.string().min(1).optional().describe("Optional pagination token"),
};

const queryBodySchema = z
  .object({
    kind: z.string().optional(),
    metadata: z
      .object({
        dataRange: z.string().optional(),
        format: z.enum(["CSV", "EXCEL_CSV", "XLSX"]).optional(),
        googleCloudStoragePathForLatestReport: z.string().optional(),
        googleDrivePathForLatestReport: z.string().optional(),
        latestReportRunTimeMs: z.string().optional(),
        locale: z.string().optional(),
        reportCount: z.number().int().optional(),
        running: z.boolean().optional(),
        sendNotification: z.boolean().optional(),
        shareEmailAddress: z.array(z.string()).optional(),
        title: z.string().optional(),
      })
      .strict()
      .optional(),
    params: z
      .object({
        filters: z.array(z.object({ type: z.string().optional(), value: z.string().optional() }).strict()).optional(),
        groupBys: z.array(z.string()).optional(),
        includeInviteData: z.boolean().optional(),
        metrics: z.array(z.string()).optional(),
        options: z
          .object({
            includeOnlyTargetedUserLists: z.boolean().optional(),
            pathQueryOptions: z
              .object({
                channelGrouping: z.record(z.unknown()).optional(),
                pathFilters: z.array(z.record(z.unknown())).optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
        type: z.string().optional(),
      })
      .strict()
      .optional(),
    queryId: z.string().optional(),
    reportDataEndTimeMs: z.string().optional(),
    reportDataStartTimeMs: z.string().optional(),
    schedule: z
      .object({
        endTimeMs: z.string().optional(),
        frequency: z
          .enum(["ONE_TIME", "DAILY", "WEEKLY", "SEMI_MONTHLY", "MONTHLY", "QUARTERLY", "YEARLY"])
          .optional(),
        nextRunMinuteOfDay: z.number().int().min(0).max(1439).optional(),
        nextRunTimezoneCode: z.string().optional(),
        startTimeMs: z.string().optional(),
      })
      .strict()
      .optional(),
    timezoneCode: z.string().optional(),
  })
  .strict();

const listQueriesSchema = z
  .object({
    ...pagingSchema,
    query: googleQuerySchema.optional().describe("Google common query parameters"),
  })
  .strict();

const listReportsSchema = z
  .object({
    queryId: z.string().min(1).describe("Query ID with which the reports are associated"),
    ...pagingSchema,
    query: googleQuerySchema.optional().describe("Google common query parameters"),
  })
  .strict();

const createQuerySchema = z
  .object({
    body: queryBodySchema.describe("Query resource to create"),
    asynchronous: z
      .boolean()
      .optional()
      .describe("If true, tries to run the query asynchronously (ONE_TIME frequency only)"),
    query: googleQuerySchema.optional().describe("Google common query parameters"),
  })
  .strict();

const queryIdOnlySchema = z
  .object({
    queryId: z.string().min(1).describe("Query ID"),
    query: googleQuerySchema.optional().describe("Google common query parameters"),
  })
  .strict();

const runQuerySchema = z
  .object({
    queryId: z.string().min(1).describe("Query ID to run"),
    body: z
      .object({
        dataRange: z.string().optional(),
        reportDataEndTimeMs: z.string().optional(),
        reportDataStartTimeMs: z.string().optional(),
        timezoneCode: z.string().optional(),
      })
      .strict()
      .optional()
      .describe("Report data range and timezone overrides"),
    asynchronous: z.boolean().optional().describe("If true, tries to run the query asynchronously"),
    query: googleQuerySchema.optional().describe("Google common query parameters"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "ok" }] };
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
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "queries_list",
      description:
        "Retrieve stored queries, newest first, with optional page size and pagination token (GET /queries).",
      method: "GET",
      path: "/queries",
      operationId: "doubleclickbidmanager.queries.listqueries",
      inputSchema: listQueriesSchema,
      handler: (input) =>
        run(listQueriesSchema, input, async (parsed): Promise<ListQueriesResponse> =>
          client.listQueries(
            { pageSize: parsed.pageSize, pageToken: parsed.pageToken },
            { query: parsed.query }
          )
        ),
    },
    {
      name: "reports_list",
      description:
        "Retrieve stored reports associated with a query, with optional page size and pagination token (GET /queries/{queryId}/reports).",
      method: "GET",
      path: "/queries/{queryId}/reports",
      operationId: "doubleclickbidmanager.reports.listreports",
      inputSchema: listReportsSchema,
      handler: (input) =>
        run(listReportsSchema, input, async (parsed): Promise<ListReportsResponse> =>
          client.listReports(
            parsed.queryId,
            { pageSize: parsed.pageSize, pageToken: parsed.pageToken },
            { query: parsed.query }
          )
        ),
    },
    {
      name: "queries_create",
      description:
        "Create a new query, optionally running it asynchronously when the frequency is ONE_TIME (POST /query).",
      method: "POST",
      path: "/query",
      operationId: "doubleclickbidmanager.queries.createquery",
      inputSchema: createQuerySchema,
      handler: (input) =>
        run(createQuerySchema, input, async (parsed): Promise<Query> =>
          client.createQuery(parsed.body, { asynchronous: parsed.asynchronous }, { query: parsed.query })
        ),
    },
    {
      name: "queries_delete",
      description:
        "Delete a stored query as well as the associated stored reports (DELETE /query/{queryId}).",
      method: "DELETE",
      path: "/query/{queryId}",
      operationId: "doubleclickbidmanager.queries.deletequery",
      inputSchema: queryIdOnlySchema,
      handler: (input) =>
        run(queryIdOnlySchema, input, async (parsed): Promise<string> => {
          await client.deleteQuery(parsed.queryId, { query: parsed.query });
          return "deleted";
        }),
    },
    {
      name: "queries_get",
      description: "Retrieve a single stored query by ID (GET /query/{queryId}).",
      method: "GET",
      path: "/query/{queryId}",
      operationId: "doubleclickbidmanager.queries.getquery",
      inputSchema: queryIdOnlySchema,
      handler: (input) =>
        run(queryIdOnlySchema, input, async (parsed): Promise<Query> =>
          client.getQuery(parsed.queryId, { query: parsed.query })
        ),
    },
    {
      name: "queries_run",
      description:
        "Run a stored query to generate a report, with optional data range overrides and async mode (POST /query/{queryId}).",
      method: "POST",
      path: "/query/{queryId}",
      operationId: "doubleclickbidmanager.queries.runquery",
      inputSchema: runQuerySchema,
      handler: (input) =>
        run(runQuerySchema, input, async (parsed): Promise<string> => {
          await client.runQuery(
            parsed.queryId,
            parsed.body ?? {},
            { asynchronous: parsed.asynchronous },
            { query: parsed.query }
          );
          return "started";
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

export type { ClientOptions };
