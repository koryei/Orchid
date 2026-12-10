import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Channel,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Admin SDK Reports API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-admin-reports_v1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).optional().describe("OAuth access token (query form)."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include."),
  key: z.string().min(1).optional().describe("API key identifying your project."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return response with indentation and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary quota bucket string."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol."),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol."),
};

const channelSchema = z
  .object({
    address: z.string().optional().describe("Where notifications are delivered."),
    expiration: z.string().optional().describe("Unix timestamp in milliseconds for channel expiry."),
    id: z.string().optional().describe("UUID or similar unique channel identifier."),
    kind: z.string().optional().describe("Identifies this as a notification channel, `api#channel`."),
    params: z.record(z.string()).optional().describe("Additional delivery channel parameters."),
    payload: z.boolean().optional().describe("Whether a payload is wanted."),
    resourceId: z.string().optional().describe("Opaque, version-stable watched resource ID."),
    resourceUri: z.string().optional().describe("Version-specific watched resource identifier."),
    token: z.string().optional().describe("Arbitrary string delivered with each notification."),
    type: z.string().optional().describe("Delivery mechanism, e.g. `web_hook`."),
  })
  .strict();

const activityQueryShape = {
  actorIpAddress: z.string().optional().describe("IP address of the host where the event was performed."),
  customerId: z.string().optional().describe("The unique ID of the customer to retrieve data for."),
  endTime: z.string().optional().describe("RFC 3339 end of the report time range."),
  eventName: z.string().optional().describe("Name of the event being queried."),
  filters: z
    .string()
    .optional()
    .describe("Comma-separated event parameter filters using relational operators, e.g. doc_id==12345."),
  groupIdFilter: z.string().optional().describe("Comma separated obfuscated group ids, e.g. id:abc123,id:xyz456."),
  maxResults: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .describe("Number of activity records shown on each response page (1-1000, default 1000)."),
  orgUnitID: z.string().optional().describe("ID of the organizational unit to report on."),
  pageToken: z.string().optional().describe("Token specifying the next page of the report."),
  startTime: z.string().optional().describe("RFC 3339 start of the report time range."),
};

const activitiesListSchema = z
  .object({
    userKey: z.string().min(1).describe("Profile ID, primary email, or `all`."),
    applicationName: z.string().min(1).describe("Application name, e.g. admin, drive, login."),
    ...activityQueryShape,
    ...commonShape,
  })
  .strict();

const activitiesWatchSchema = z
  .object({
    userKey: z.string().min(1).describe("Profile ID, primary email, or `all`."),
    applicationName: z.string().min(1).describe("Application name, e.g. admin, drive, login."),
    ...activityQueryShape,
    ...commonShape,
    body: channelSchema.optional().describe("Notification channel to register."),
  })
  .strict();

const customerUsageReportSchema = z
  .object({
    date: z.string().min(1).describe("Report date in yyyy-mm-dd form (UTC-8)."),
    customerId: z.string().optional().describe("The unique ID of the customer to retrieve data for."),
    pageToken: z.string().optional().describe("Token specifying the next page of the report."),
    parameters: z
      .string()
      .optional()
      .describe("Comma-separated application parameters, e.g. accounts:num_users,gmail:num_emails_sent."),
    ...commonShape,
  })
  .strict();

const userUsageReportSchema = z
  .object({
    userKey: z.string().min(1).describe("Profile ID, primary email, or `all`."),
    date: z.string().min(1).describe("Report date in yyyy-mm-dd form (UTC-8)."),
    customerId: z.string().optional().describe("The unique ID of the customer to retrieve data for."),
    filters: z.string().optional().describe("Comma-separated application parameter filters."),
    groupIdFilter: z.string().optional().describe("Comma separated obfuscated group ids."),
    maxResults: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .optional()
      .describe("Number of activity records shown on each response page (1-1000)."),
    orgUnitID: z.string().optional().describe("ID of the organizational unit to report on."),
    pageToken: z.string().optional().describe("Token specifying the next page of the report."),
    parameters: z.string().optional().describe("Comma-separated application parameters."),
    ...commonShape,
  })
  .strict();

const entityUsageReportSchema = z
  .object({
    entityType: z.string().min(1).describe("Type of entity for the report, e.g. gplus_communities."),
    entityKey: z.string().min(1).describe("Entity key, or `all` for every entity."),
    date: z.string().min(1).describe("Report date in yyyy-mm-dd form (UTC-8)."),
    customerId: z.string().optional().describe("The unique ID of the customer to retrieve data for."),
    filters: z.string().optional().describe("Comma-separated numeric parameter filters."),
    maxResults: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .optional()
      .describe("Number of activity records shown on each response page (1-1000)."),
    pageToken: z.string().optional().describe("Token specifying the next page of the report."),
    parameters: z.string().optional().describe("Comma-separated application parameters."),
    ...commonShape,
  })
  .strict();

const channelsStopSchema = z
  .object({
    body: channelSchema.describe("The notification channel to stop watching."),
    ...commonShape,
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
      name: "reports_activities_list",
      description:
        "Retrieves a list of activities for a specific customer's account and application such as the Admin console application or the Google Drive application (GET /admin/reports/v1/activity/users/{userKey}/applications/{applicationName}).",
      method: "GET",
      path: "/admin/reports/v1/activity/users/{userKey}/applications/{applicationName}",
      operationId: "reports.activities.list",
      inputSchema: activitiesListSchema,
      handler: (input) =>
        run(activitiesListSchema, input, async (parsed) => client.activitiesList(parsed)),
    },
    {
      name: "reports_activities_watch",
      description:
        "Start receiving push notifications for account activities through a notification channel (POST /admin/reports/v1/activity/users/{userKey}/applications/{applicationName}/watch).",
      method: "POST",
      path: "/admin/reports/v1/activity/users/{userKey}/applications/{applicationName}/watch",
      operationId: "reports.activities.watch",
      inputSchema: activitiesWatchSchema,
      handler: (input) =>
        run(activitiesWatchSchema, input, async (parsed): Promise<Channel> => client.activitiesWatch(parsed)),
    },
    {
      name: "reports_customer_usage_reports_get",
      description:
        "Retrieves a report which is a collection of properties and statistics for a specific customer's account (GET /admin/reports/v1/usage/dates/{date}).",
      method: "GET",
      path: "/admin/reports/v1/usage/dates/{date}",
      operationId: "reports.customerUsageReports.get",
      inputSchema: customerUsageReportSchema,
      handler: (input) =>
        run(customerUsageReportSchema, input, async (parsed) => client.customerUsageReportGet(parsed)),
    },
    {
      name: "reports_user_usage_report_get",
      description:
        "Retrieves a report which is a collection of properties and statistics for a set of users with the account (GET /admin/reports/v1/usage/users/{userKey}/dates/{date}).",
      method: "GET",
      path: "/admin/reports/v1/usage/users/{userKey}/dates/{date}",
      operationId: "reports.userUsageReport.get",
      inputSchema: userUsageReportSchema,
      handler: (input) => run(userUsageReportSchema, input, async (parsed) => client.userUsageReportGet(parsed)),
    },
    {
      name: "reports_entity_usage_reports_get",
      description:
        "Retrieves a report which is a collection of properties and statistics for entities used by users within the account (GET /admin/reports/v1/usage/{entityType}/{entityKey}/dates/{date}).",
      method: "GET",
      path: "/admin/reports/v1/usage/{entityType}/{entityKey}/dates/{date}",
      operationId: "reports.entityUsageReports.get",
      inputSchema: entityUsageReportSchema,
      handler: (input) =>
        run(entityUsageReportSchema, input, async (parsed) => client.entityUsageReportGet(parsed)),
    },
    {
      name: "admin_channels_stop",
      description:
        "Stop watching resources through a notification channel (POST /admin/reports_v1/channels/stop).",
      method: "POST",
      path: "/admin/reports_v1/channels/stop",
      operationId: "admin.channels.stop",
      inputSchema: channelsStopSchema,
      handler: (input) => run(channelsStopSchema, input, async (parsed) => client.channelsStop(parsed)),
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
