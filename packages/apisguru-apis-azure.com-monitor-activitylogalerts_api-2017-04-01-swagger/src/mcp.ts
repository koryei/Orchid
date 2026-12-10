import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ActivityLogAlertList,
  type ActivityLogAlertResource,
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

/** Semantic MCP server exposing every operation of the Activity Log Alerts API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-activitylogalerts_api-2017-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/microsoft.insights/activityLogAlerts";
const GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/activityLogAlerts";
const ALERT_PATH = `${GROUP_PATH}/{activityLogAlertName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-04-01");

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription Id.");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");

const activityLogAlertNameSchema = z.string().min(1).describe("The name of the activity log alert.");

const subscriptionListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const groupListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const alertNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    activityLogAlertName: activityLogAlertNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const leafConditionSchema = z
  .object({
    field: z.string().min(1).describe("The name of the activity log field to examine."),
    equals: z.string().min(1).describe("The value the field is compared against (case-insensitive)."),
  })
  .strict();

const actionGroupSchema = z
  .object({
    actionGroupId: z.string().min(1).describe("The resourceId of the action group."),
    webhookProperties: z
      .record(z.string(), z.string())
      .optional()
      .describe("Custom properties appended to the webhook payload."),
  })
  .strict();

const activityLogAlertSchema = z
  .object({
    actions: z
      .object({
        actionGroups: z
          .array(actionGroupSchema)
          .optional()
          .describe("The list of activity log alert actions."),
      })
      .strict(),
    condition: z
      .object({
        allOf: z.array(leafConditionSchema).describe("The list of activity log alert conditions."),
      })
      .strict(),
    description: z.string().optional().describe("A description of this activity log alert."),
    enabled: z.boolean().optional().describe("Indicates whether this activity log alert is enabled."),
    scopes: z.array(z.string()).describe("A list of resourceIds used as prefixes for the alert."),
  })
  .strict();

const resourceSchema = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags."),
    properties: activityLogAlertSchema.optional(),
  })
  .strict();

const patchBodySchema = z
  .object({
    properties: z
      .object({
        enabled: z
          .boolean()
          .optional()
          .describe("Indicates whether this activity log alert is enabled."),
      })
      .strict()
      .optional(),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags."),
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    activityLogAlertName: activityLogAlertNameSchema,
    apiVersion: apiVersionSchema,
    body: patchBodySchema.describe("Parameters supplied to the operation."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    activityLogAlertName: activityLogAlertNameSchema,
    apiVersion: apiVersionSchema,
    body: resourceSchema.describe("The activity log alert to create or use for the update."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "activity_log_alerts_list_by_subscription_id",
      description:
        "Get a list of all activity log alerts in a subscription from GET " + `${SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "ActivityLogAlerts_ListBySubscriptionId",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<ActivityLogAlertList> =>
          client.listBySubscriptionId({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "activity_log_alerts_list_by_resource_group",
      description:
        "Get a list of all activity log alerts in a resource group from GET " + `${GROUP_PATH}.`,
      method: "GET",
      path: GROUP_PATH,
      operationId: "ActivityLogAlerts_ListByResourceGroup",
      inputSchema: groupListSchema,
      handler: (input) =>
        run(groupListSchema, input, async (parsed): Promise<ActivityLogAlertList> =>
          client.listByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "activity_log_alerts_delete",
      description: "Delete an activity log alert from DELETE " + `${ALERT_PATH}.`,
      method: "DELETE",
      path: ALERT_PATH,
      operationId: "ActivityLogAlerts_Delete",
      inputSchema: alertNameSchema,
      handler: (input) =>
        run(alertNameSchema, input, async (parsed): Promise<undefined> =>
          client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            activityLogAlertName: parsed.activityLogAlertName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "activity_log_alerts_get",
      description: "Get an activity log alert from GET " + `${ALERT_PATH}.`,
      method: "GET",
      path: ALERT_PATH,
      operationId: "ActivityLogAlerts_Get",
      inputSchema: alertNameSchema,
      handler: (input) =>
        run(alertNameSchema, input, async (parsed): Promise<ActivityLogAlertResource> =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            activityLogAlertName: parsed.activityLogAlertName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "activity_log_alerts_update",
      description:
        "Updates an existing activity log alert's tags (use create_or_update for other fields) from PATCH " +
        `${ALERT_PATH}.`,
      method: "PATCH",
      path: ALERT_PATH,
      operationId: "ActivityLogAlerts_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<ActivityLogAlertResource> =>
          client.update({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            activityLogAlertName: parsed.activityLogAlertName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "activity_log_alerts_create_or_update",
      description:
        "Create a new activity log alert or update an existing one from PUT " + `${ALERT_PATH}.`,
      method: "PUT",
      path: ALERT_PATH,
      operationId: "ActivityLogAlerts_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ActivityLogAlertResource> =>
          client.createOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            activityLogAlertName: parsed.activityLogAlertName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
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
