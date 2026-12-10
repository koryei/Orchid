import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DeleteEventsResponse,
  type ErrorGroup,
  type ListEventsResponse,
  type ListGroupStatsResponse,
  type ReportErrorEventResponse,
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

/** Semantic MCP server exposing every operation of the Error Reporting API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-clouderrorreporting-v1beta1-openapi";
const SERVER_VERSION = "v1beta1";

const altSchema = z.enum(["json", "media", "proto"]);
const periodSchema = z.enum([
  "PERIOD_UNSPECIFIED",
  "PERIOD_1_HOUR",
  "PERIOD_6_HOURS",
  "PERIOD_1_DAY",
  "PERIOD_1_WEEK",
  "PERIOD_30_DAYS",
]);
const resolutionSchema = z.enum([
  "RESOLUTION_STATUS_UNSPECIFIED",
  "OPEN",
  "ACKNOWLEDGED",
  "RESOLVED",
  "MUTED",
]);

const globalShape = {
  alt: altSchema.optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z
    .string()
    .optional()
    .describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the project."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string used for quota purposes."),
  uploadProtocol: z.string().optional().describe("Upload protocol for media (raw, multipart)."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media (media, multipart)."),
  accessToken: z.string().optional().describe("OAuth access token passed as a query parameter."),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
};

const trackingIssueSchema = z
  .object({ url: z.string().optional().describe("URL of a related issue-tracker entry.") })
  .strict();

const errorGroupSchema = z
  .object({
    groupId: z
      .string()
      .optional()
      .describe("Opaque identifier of the group assigned by Error Reporting."),
    name: z
      .string()
      .optional()
      .describe("Group resource name, projects/{projectID}/groups/{group_id}."),
    resolutionStatus: resolutionSchema.optional().describe("Resolution status of the error group."),
    trackingIssues: z.array(trackingIssueSchema).optional().describe("Associated tracking issues."),
  })
  .strict();

const sourceLocationSchema = z
  .object({
    filePath: z.string().optional().describe("Source code filename."),
    functionName: z.string().optional().describe("Human-readable name of a function or method."),
    lineNumber: z.number().int().optional().describe("1-based line number, 0 when unknown."),
  })
  .strict();

const sourceReferenceSchema = z
  .object({
    repository: z.string().optional().describe("URI identifying the repository."),
    revisionId: z.string().optional().describe("Canonical identifier of the deployed revision."),
  })
  .strict();

const httpRequestContextSchema = z
  .object({
    method: z.string().optional().describe("HTTP method, such as GET or POST."),
    referrer: z.string().optional().describe("Referrer information provided with the request."),
    remoteIp: z.string().optional().describe("IP address from which the request originated."),
    responseStatusCode: z.number().int().optional().describe("HTTP response status code."),
    url: z.string().optional().describe("URL of the request."),
    userAgent: z.string().optional().describe("User agent provided with the request."),
  })
  .strict();

const errorContextSchema = z
  .object({
    httpRequest: httpRequestContextSchema
      .optional()
      .describe("HTTP request processed when the error triggered."),
    reportLocation: sourceLocationSchema
      .optional()
      .describe("Location in source code where the error was reported."),
    sourceReferences: z
      .array(sourceReferenceSchema)
      .optional()
      .describe("Source code used to build the executable."),
    user: z.string().optional().describe("User who caused or was affected by the crash."),
  })
  .strict();

const serviceContextSchema = z
  .object({
    resourceType: z.string().optional().describe("Type of the MonitoredResource."),
    service: z.string().optional().describe("Identifier of the service."),
    version: z.string().optional().describe("Source code version the developer provided."),
  })
  .strict();

const reportedErrorEventSchema = z
  .object({
    context: errorContextSchema
      .optional()
      .describe("Description of the context in which the error occurred."),
    eventTime: z.string().optional().describe("RFC3339 timestamp of the event."),
    message: z
      .string()
      .optional()
      .describe("Error message, with a stack trace when no reportLocation is given."),
    serviceContext: serviceContextSchema
      .optional()
      .describe("Service context in which the error occurred."),
  })
  .strict();

const getGroupSchema = z
  .object({
    groupName: z
      .string()
      .min(1)
      .describe("Group resource name, projects/{projectID}/groups/{group_id}."),
    ...globalShape,
  })
  .strict();

const updateGroupSchema = z
  .object({
    name: z.string().min(1).describe("Group resource name, projects/{projectID}/groups/{group_id}."),
    body: errorGroupSchema.describe("Replacement ErrorGroup payload."),
    ...globalShape,
  })
  .strict();

const deleteEventsSchema = z
  .object({
    projectName: z.string().min(1).describe("Project resource name, projects/{projectID}."),
    ...globalShape,
  })
  .strict();

const listEventsSchema = z
  .object({
    projectName: z.string().min(1).describe("Project resource name, projects/{projectID}."),
    groupId: z.string().optional().describe("Group for which events are returned."),
    pageSize: z.number().int().positive().optional().describe("Maximum number of results per response."),
    pageToken: z.string().optional().describe("next_page_token from a previous response."),
    resourceType: z
      .string()
      .optional()
      .describe("Exact value matched against ServiceContext.resource_type."),
    service: z.string().optional().describe("Exact value matched against ServiceContext.service."),
    version: z.string().optional().describe("Exact value matched against ServiceContext.version."),
    period: periodSchema.optional().describe("Time range period restricting the query."),
    ...globalShape,
  })
  .strict();

const reportEventSchema = z
  .object({
    projectName: z.string().min(1).describe("Project resource name, projects/{projectId}."),
    body: reportedErrorEventSchema.describe("ReportedErrorEvent payload to record."),
    ...globalShape,
  })
  .strict();

const listGroupStatsSchema = z
  .object({
    projectName: z
      .string()
      .min(1)
      .describe("Project resource name, projects/{projectID} or projects/{projectNumber}."),
    alignment: z
      .enum([
        "ERROR_COUNT_ALIGNMENT_UNSPECIFIED",
        "ALIGNMENT_EQUAL_ROUNDED",
        "ALIGNMENT_EQUAL_AT_END",
      ])
      .optional()
      .describe("Alignment of the timed counts to be returned."),
    alignmentTime: z.string().optional().describe("Time where the timed counts shall be aligned."),
    groupId: z
      .union([z.string(), z.array(z.string()).min(1)])
      .optional()
      .describe("Only return ErrorGroupStats with these group IDs."),
    order: z
      .enum([
        "GROUP_ORDER_UNSPECIFIED",
        "COUNT_DESC",
        "LAST_SEEN_DESC",
        "CREATED_DESC",
        "AFFECTED_USERS_DESC",
      ])
      .optional()
      .describe("Sort order of the results."),
    pageSize: z.number().int().positive().optional().describe("Maximum number of results per response."),
    pageToken: z.string().optional().describe("next_page_token provided by a previous response."),
    resourceType: z
      .string()
      .optional()
      .describe("Exact value matched against ServiceContext.resource_type."),
    service: z.string().optional().describe("Exact value matched against ServiceContext.service."),
    version: z.string().optional().describe("Exact value matched against ServiceContext.version."),
    period: periodSchema.optional().describe("Time range period restricting the query."),
    timedCountDuration: z
      .string()
      .optional()
      .describe("Preferred duration for a single returned TimedCount."),
    ...globalShape,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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
      name: "projects_groups_get",
      description:
        "Get the specified error group from GET /v1beta1/{groupName}. Requires projects/{projectID}/groups/{group_id}.",
      method: "GET",
      path: "/v1beta1/{groupName}",
      operationId: "clouderrorreporting.projects.groups.get",
      inputSchema: getGroupSchema,
      handler: (input) =>
        run(getGroupSchema, input, async (parsed): Promise<ErrorGroup> =>
          client.getGroup(parsed.groupName, parsed)
        ),
    },
    {
      name: "projects_groups_update",
      description:
        "Replace the data for the specified error group via PUT /v1beta1/{name}. Fails if the group does not exist.",
      method: "PUT",
      path: "/v1beta1/{name}",
      operationId: "clouderrorreporting.projects.groups.update",
      inputSchema: updateGroupSchema,
      handler: (input) =>
        run(updateGroupSchema, input, async (parsed): Promise<ErrorGroup> =>
          client.updateGroup(parsed.name, parsed.body, parsed)
        ),
    },
    {
      name: "projects_delete_events",
      description:
        "Delete all error events of a given project via DELETE /v1beta1/{projectName}/events.",
      method: "DELETE",
      path: "/v1beta1/{projectName}/events",
      operationId: "clouderrorreporting.projects.deleteEvents",
      inputSchema: deleteEventsSchema,
      handler: (input) =>
        run(deleteEventsSchema, input, async (parsed): Promise<DeleteEventsResponse> =>
          client.deleteEvents(parsed.projectName, parsed)
        ),
    },
    {
      name: "projects_events_list",
      description:
        "List the specified error events from GET /v1beta1/{projectName}/events, filtered by group, service and time range.",
      method: "GET",
      path: "/v1beta1/{projectName}/events",
      operationId: "clouderrorreporting.projects.events.list",
      inputSchema: listEventsSchema,
      handler: (input) =>
        run(listEventsSchema, input, async (parsed): Promise<ListEventsResponse> =>
          client.listEvents(parsed.projectName, parsed)
        ),
    },
    {
      name: "projects_events_report",
      description:
        "Report an individual error event and record it to a log via POST /v1beta1/{projectName}/events:report.",
      method: "POST",
      path: "/v1beta1/{projectName}/events:report",
      operationId: "clouderrorreporting.projects.events.report",
      inputSchema: reportEventSchema,
      handler: (input) =>
        run(reportEventSchema, input, async (parsed): Promise<ReportErrorEventResponse> =>
          client.reportEvent(parsed.projectName, parsed.body, parsed)
        ),
    },
    {
      name: "projects_group_stats_list",
      description:
        "List the specified error groups with aggregated statistics from GET /v1beta1/{projectName}/groupStats.",
      method: "GET",
      path: "/v1beta1/{projectName}/groupStats",
      operationId: "clouderrorreporting.projects.groupStats.list",
      inputSchema: listGroupStatsSchema,
      handler: (input) =>
        run(listGroupStatsSchema, input, async (parsed): Promise<ListGroupStatsResponse> =>
          client.listGroupStats(parsed.projectName, parsed)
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
