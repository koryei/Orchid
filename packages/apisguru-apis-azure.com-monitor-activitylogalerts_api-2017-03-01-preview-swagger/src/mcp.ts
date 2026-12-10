import { z } from "zod";
import {
  ActivityLogAlertsClient,
  ApiError,
  type ActivityLogAlertList,
  type ActivityLogAlertResource,
  type ActivityLogAlertResourcePatch,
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

/** Semantic MCP server exposing every operation of the Azure Activity Log Alerts API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-activitylogalerts_api-2017-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const activityLogAlertNameSchema = z.string().min(1).describe("The name of the activity log alert.");

const actionGroupSchema: z.ZodType<{
  actionGroupId: string;
  webhookProperties?: Record<string, string>;
}> = z
  .object({
    actionGroupId: z.string().min(1).describe("The resourceId of the action group."),
    webhookProperties: z
      .record(z.string())
      .optional()
      .describe("Custom properties appended to the webhook payload."),
  })
  .strict();

const leafConditionSchema: z.ZodType<{ field: string; equals: string }> = z
  .object({
    field: z.string().min(1).describe("The name of the activity log field examined by this condition."),
    equals: z.string().describe("The value compared case-insensitively against the field value."),
  })
  .strict();

const activityLogAlertSchema: z.ZodType<{
  actions: { actionGroups?: { actionGroupId: string; webhookProperties?: Record<string, string> }[] };
  condition: { allOf: { field: string; equals: string }[] };
  description?: string;
  enabled?: boolean;
  scopes: string[];
}> = z
  .object({
    actions: z
      .object({
        actionGroups: z.array(actionGroupSchema).optional().describe("The list of activity log alert actions."),
      })
      .strict()
      .describe("The actions that will activate when the condition is met."),
    condition: z
      .object({
        allOf: z.array(leafConditionSchema).describe("The list of activity log alert conditions."),
      })
      .strict()
      .describe("The condition that will cause this alert to activate."),
    description: z.string().optional().describe("A description of this activity log alert."),
    enabled: z.boolean().optional().describe("Indicates whether this activity log alert is enabled."),
    scopes: z
      .array(z.string())
      .describe("A list of resourceIds that will be used as prefixes for this alert."),
  })
  .strict();

const resourceBaseShape = {
  id: z.string().optional().describe("Azure resource Id."),
  location: z.string().describe("Resource location."),
  name: z.string().optional().describe("Azure resource name."),
  tags: z.record(z.string()).optional().describe("Resource tags."),
  type: z.string().optional().describe("Azure resource type."),
};

const activityLogAlertResourceSchema: z.ZodType<{
  id?: string;
  location: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  properties?: {
    actions: { actionGroups?: { actionGroupId: string; webhookProperties?: Record<string, string> }[] };
    condition: { allOf: { field: string; equals: string }[] };
    description?: string;
    enabled?: boolean;
    scopes: string[];
  };
}> = z
  .object({
    ...resourceBaseShape,
    properties: activityLogAlertSchema.optional().describe("The activity log alert properties."),
  })
  .strict();

const activityLogAlertResourcePatchSchema: z.ZodType<{
  id?: string;
  location: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  properties?: { enabled?: boolean };
}> = z
  .object({
    ...resourceBaseShape,
    properties: z
      .object({
        enabled: z.boolean().optional().describe("Indicates whether this activity log alert is enabled."),
      })
      .strict()
      .optional()
      .describe("The patchable activity log alert properties."),
  })
  .strict();

const emptySchema = z.object({}).strict();

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
  })
  .strict();

const alertKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    activityLogAlertName: activityLogAlertNameSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    activityLogAlertName: activityLogAlertNameSchema,
    body: activityLogAlertResourceSchema.describe("The activity log alert to create or use for the update."),
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    activityLogAlertName: activityLogAlertNameSchema,
    body: activityLogAlertResourcePatchSchema.describe("Parameters supplied to the operation."),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ActivityLogAlertsClient): readonly McpTool[] {
  return [
    {
      name: "activity_log_alerts_list_by_subscription_id",
      description: "Get a list of all activity log alerts in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/activityLogAlerts",
      operationId: "ActivityLogAlerts_ListBySubscriptionId",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ActivityLogAlertList> => client.listBySubscriptionId(parsed.subscriptionId)
        ),
    },
    {
      name: "activity_log_alerts_list_by_resource_group",
      description: "Get a list of all activity log alerts in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/activityLogAlerts",
      operationId: "ActivityLogAlerts_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<ActivityLogAlertList> =>
            client.listByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "activity_log_alerts_delete",
      description: "Delete an activity log alert.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/activityLogAlerts/{activityLogAlertName}",
      operationId: "ActivityLogAlerts_Delete",
      inputSchema: alertKeySchema,
      handler: (input) =>
        run(alertKeySchema, input, async (parsed): Promise<null> => {
          await client.delete(parsed.subscriptionId, parsed.resourceGroupName, parsed.activityLogAlertName);
          return null;
        }),
    },
    {
      name: "activity_log_alerts_get",
      description: "Get an activity log alert.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/activityLogAlerts/{activityLogAlertName}",
      operationId: "ActivityLogAlerts_Get",
      inputSchema: alertKeySchema,
      handler: (input) =>
        run(
          alertKeySchema,
          input,
          async (parsed): Promise<ActivityLogAlertResource> =>
            client.get(parsed.subscriptionId, parsed.resourceGroupName, parsed.activityLogAlertName)
        ),
    },
    {
      name: "activity_log_alerts_update",
      description:
        "Updates an existing activity log alert's tags. To update other fields use the create or update operation.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/activityLogAlerts/{activityLogAlertName}",
      operationId: "ActivityLogAlerts_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<ActivityLogAlertResource> =>
            client.update(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.activityLogAlertName,
              parsed.body as ActivityLogAlertResourcePatch
            )
        ),
    },
    {
      name: "activity_log_alerts_create_or_update",
      description: "Create a new activity log alert or update an existing one.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/activityLogAlerts/{activityLogAlertName}",
      operationId: "ActivityLogAlerts_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ActivityLogAlertResource> =>
            client.createOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.activityLogAlertName,
              parsed.body as ActivityLogAlertResource
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ActivityLogAlertsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ActivityLogAlertsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ActivityLogAlertsClient());
