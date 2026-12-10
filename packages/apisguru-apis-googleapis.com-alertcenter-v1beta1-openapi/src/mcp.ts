import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Alert,
  type AlertFeedback,
  type AlertMetadata,
  type BatchDeleteAlertsResponse,
  type BatchUndeleteAlertsResponse,
  type ClientOptions,
  type ListAlertFeedbackResponse,
  type ListAlertsResponse,
  type Settings,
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

/** Semantic MCP server exposing every operation of the Alert Center API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-alertcenter-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  customerId: z
    .string()
    .min(1)
    .optional()
    .describe("Google Workspace customer ID without the leading \"C\", e.g. 046psxkn"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().min(1).optional().describe("API key overriding the client key"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks"),
  quotaUser: z.string().min(1).optional().describe("Arbitrary string for quota accounting"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
};

const alertIdSchema = z.string().min(1).describe("Identifier of the target alert");

const listSchema = z
  .object({
    ...commonShape,
    filter: z.string().min(1).optional().describe("Query string for filtering alert results"),
    orderBy: z
      .string()
      .min(1)
      .optional()
      .describe("Sort order, e.g. \"create_time desc\""),
    pageSize: z.number().int().positive().optional().describe("Requested page size"),
    pageToken: z.string().min(1).optional().describe("Token identifying the page of results"),
  })
  .strict();

const alertOnlySchema = z.object({ ...commonShape, alertId: alertIdSchema }).strict();

const feedbackListSchema = z
  .object({
    ...commonShape,
    alertId: alertIdSchema.describe("Alert identifier; \"-\" represents all alerts"),
    filter: z.string().min(1).optional().describe("Query string for filtering feedback results"),
  })
  .strict();

const feedbackCreateSchema = z
  .object({
    ...commonShape,
    alertId: alertIdSchema,
    feedback: z
      .object({
        type: z
          .enum(["ALERT_FEEDBACK_TYPE_UNSPECIFIED", "NOT_USEFUL", "SOMEWHAT_USEFUL", "VERY_USEFUL"])
          .describe("Required. The type of the feedback"),
      })
      .strict()
      .describe("Feedback payload to create for the alert"),
  })
  .strict();

const undeleteSchema = z
  .object({
    alertId: alertIdSchema,
    customerId: z.string().min(1).optional().describe("Google Workspace customer ID without the leading \"C\""),
  })
  .strict();

const batchSchema = z
  .object({
    alertIds: z.array(z.string().min(1)).min(1).describe("Required. Alert IDs to operate on"),
    customerId: z.string().min(1).optional().describe("Google Workspace customer ID without the leading \"C\""),
  })
  .strict();

const settingsGetSchema = z.object({ ...commonShape }).strict();

const settingsUpdateSchema = z
  .object({
    ...commonShape,
    notifications: z
      .array(
        z
          .object({
            topicName: z.string().min(1).optional().describe("Cloud Pub/Sub topic name"),
            payloadFormat: z.enum(["PAYLOAD_FORMAT_UNSPECIFIED", "JSON"]).optional().describe("Notification payload format"),
          })
          .strict()
      )
      .optional()
      .describe("Notification settings to persist"),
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
      name: "alerts_list",
      description: "List the alerts for a customer, with optional filter, ordering and pagination (GET /v1beta1/alerts).",
      method: "GET",
      path: "/v1beta1/alerts",
      operationId: "alertcenter.alerts.list",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ListAlertsResponse> => client.alertsList(parsed)),
    },
    {
      name: "alerts_delete",
      description: "Mark an alert for deletion; it is removed from Alert Center after 30 days (DELETE /v1beta1/alerts/{alertId}).",
      method: "DELETE",
      path: "/v1beta1/alerts/{alertId}",
      operationId: "alertcenter.alerts.delete",
      inputSchema: alertOnlySchema,
      handler: (input) =>
        run(alertOnlySchema, input, async (parsed) => {
          const { alertId, ...params } = parsed;
          return client.alertsDelete(alertId, params);
        }),
    },
    {
      name: "alerts_get",
      description: "Get a single alert by identifier (GET /v1beta1/alerts/{alertId}).",
      method: "GET",
      path: "/v1beta1/alerts/{alertId}",
      operationId: "alertcenter.alerts.get",
      inputSchema: alertOnlySchema,
      handler: (input) =>
        run(alertOnlySchema, input, async (parsed): Promise<Alert> => {
          const { alertId, ...params } = parsed;
          return client.alertsGet(alertId, params);
        }),
    },
    {
      name: "alerts_feedback_list",
      description: "List all feedback entries attached to an alert (GET /v1beta1/alerts/{alertId}/feedback).",
      method: "GET",
      path: "/v1beta1/alerts/{alertId}/feedback",
      operationId: "alertcenter.alerts.feedback.list",
      inputSchema: feedbackListSchema,
      handler: (input) =>
        run(feedbackListSchema, input, async (parsed): Promise<ListAlertFeedbackResponse> => {
          const { alertId, ...params } = parsed;
          return client.feedbackList(alertId, params);
        }),
    },
    {
      name: "alerts_feedback_create",
      description: "Create new feedback for an alert (POST /v1beta1/alerts/{alertId}/feedback).",
      method: "POST",
      path: "/v1beta1/alerts/{alertId}/feedback",
      operationId: "alertcenter.alerts.feedback.create",
      inputSchema: feedbackCreateSchema,
      handler: (input) =>
        run(feedbackCreateSchema, input, async (parsed): Promise<AlertFeedback> => {
          const { alertId, feedback, ...params } = parsed;
          return client.feedbackCreate(alertId, feedback, params);
        }),
    },
    {
      name: "alerts_get_metadata",
      description: "Return the metadata (assignee, severity, status) of an alert (GET /v1beta1/alerts/{alertId}/metadata).",
      method: "GET",
      path: "/v1beta1/alerts/{alertId}/metadata",
      operationId: "alertcenter.alerts.getMetadata",
      inputSchema: alertOnlySchema,
      handler: (input) =>
        run(alertOnlySchema, input, async (parsed): Promise<AlertMetadata> => {
          const { alertId, ...params } = parsed;
          return client.getMetadata(alertId, params);
        }),
    },
    {
      name: "alerts_undelete",
      description: "Restore an alert that was marked for deletion within the past 30 days (POST /v1beta1/alerts/{alertId}:undelete).",
      method: "POST",
      path: "/v1beta1/alerts/{alertId}:undelete",
      operationId: "alertcenter.alerts.undelete",
      inputSchema: undeleteSchema,
      handler: (input) =>
        run(undeleteSchema, input, async (parsed): Promise<Alert> => {
          const { alertId, customerId } = parsed;
          return client.undelete(alertId, customerId === undefined ? {} : { customerId });
        }),
    },
    {
      name: "alerts_batch_delete",
      description: "Perform a batch delete operation on a list of alerts (POST /v1beta1/alerts:batchDelete).",
      method: "POST",
      path: "/v1beta1/alerts:batchDelete",
      operationId: "alertcenter.alerts.batchDelete",
      inputSchema: batchSchema,
      handler: (input) =>
        run(batchSchema, input, async (parsed): Promise<BatchDeleteAlertsResponse> => {
          const { alertIds, customerId } = parsed;
          return client.batchDelete(customerId === undefined ? { alertId: alertIds } : { alertId: alertIds, customerId });
        }),
    },
    {
      name: "alerts_batch_undelete",
      description: "Perform a batch undelete operation on a list of alerts (POST /v1beta1/alerts:batchUndelete).",
      method: "POST",
      path: "/v1beta1/alerts:batchUndelete",
      operationId: "alertcenter.alerts.batchUndelete",
      inputSchema: batchSchema,
      handler: (input) =>
        run(batchSchema, input, async (parsed): Promise<BatchUndeleteAlertsResponse> => {
          const { alertIds, customerId } = parsed;
          return client.batchUndelete(
            customerId === undefined ? { alertId: alertIds } : { alertId: alertIds, customerId }
          );
        }),
    },
    {
      name: "settings_get",
      description: "Return the customer-level Alert Center settings (GET /v1beta1/settings).",
      method: "GET",
      path: "/v1beta1/settings",
      operationId: "alertcenter.getSettings",
      inputSchema: settingsGetSchema,
      handler: (input) => run(settingsGetSchema, input, async (parsed): Promise<Settings> => client.getSettings(parsed)),
    },
    {
      name: "settings_update",
      description: "Update the customer-level Alert Center settings (PATCH /v1beta1/settings).",
      method: "PATCH",
      path: "/v1beta1/settings",
      operationId: "alertcenter.updateSettings",
      inputSchema: settingsUpdateSchema,
      handler: (input) =>
        run(settingsUpdateSchema, input, async (parsed): Promise<Settings> => {
          const { notifications, ...params } = parsed;
          const settings: Settings =
            notifications === undefined
              ? {}
              : {
                  notifications: notifications.map((entry) => ({
                    cloudPubsubTopic: {
                      ...(entry.topicName === undefined ? {} : { topicName: entry.topicName }),
                      ...(entry.payloadFormat === undefined ? {} : { payloadFormat: entry.payloadFormat }),
                    },
                  })),
                };
          return client.updateSettings(settings, params);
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
