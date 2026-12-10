import { z } from "zod";
import {
  ActionGroupsClient,
  ApiError,
  type ActionGroupList,
  type ActionGroupPatchBody,
  type ActionGroupResource,
  type EnableRequest,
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

/** Semantic MCP server exposing every operation of the Azure Action Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-actiongroups_api-2019-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription Id.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const actionGroupNameSchema = z.string().min(1).describe("The name of the action group.");

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const receiverStatusSchema = z
  .enum(["NotSpecified", "Enabled", "Disabled"])
  .describe("Indicates the status of the receiver.");

const armRoleReceiverSchema = z
  .object({
    name: z.string().describe("The name of the arm role receiver."),
    roleId: z.string().describe("The arm role id."),
    useCommonAlertSchema: z.boolean().describe("Indicates whether to use common alert schema."),
  })
  .strict();

const automationRunbookReceiverSchema = z
  .object({
    automationAccountId: z.string().describe("The Azure automation account Id."),
    isGlobalRunbook: z.boolean().describe("Indicates whether this instance is global runbook."),
    name: z.string().optional().describe("Indicates name of the webhook."),
    runbookName: z.string().describe("The name for this runbook."),
    serviceUri: z.string().optional().describe("The URI where webhooks should be sent."),
    useCommonAlertSchema: z.boolean().describe("Indicates whether to use common alert schema."),
    webhookResourceId: z.string().describe("The resource id for webhook linked to this runbook."),
  })
  .strict();

const azureAppPushReceiverSchema = z
  .object({
    emailAddress: z.string().describe("The email address registered for the Azure mobile app."),
    name: z.string().describe("The name of the Azure mobile app push receiver."),
  })
  .strict();

const azureFunctionReceiverSchema = z
  .object({
    functionAppResourceId: z.string().describe("The azure resource id of the function app."),
    functionName: z.string().describe("The function name in the function app."),
    httpTriggerUrl: z.string().describe("The http trigger url where http request sent to."),
    name: z.string().describe("The name of the azure function receiver."),
    useCommonAlertSchema: z.boolean().describe("Indicates whether to use common alert schema."),
  })
  .strict();

const emailReceiverSchema = z
  .object({
    emailAddress: z.string().describe("The email address of this receiver."),
    name: z.string().describe("The name of the email receiver."),
    status: receiverStatusSchema.optional(),
    useCommonAlertSchema: z.boolean().describe("Indicates whether to use common alert schema."),
  })
  .strict();

const itsmReceiverSchema = z
  .object({
    connectionId: z.string().describe("Unique identification of ITSM connection."),
    name: z.string().describe("The name of the Itsm receiver."),
    region: z.string().describe("Region in which workspace resides."),
    ticketConfiguration: z.string().describe("JSON blob for the configurations of the ITSM action."),
    workspaceId: z.string().describe("OMS LA instance identifier."),
  })
  .strict();

const logicAppReceiverSchema = z
  .object({
    callbackUrl: z.string().describe("The callback url where http request sent to."),
    name: z.string().describe("The name of the logic app receiver."),
    resourceId: z.string().describe("The azure resource id of the logic app receiver."),
    useCommonAlertSchema: z.boolean().describe("Indicates whether to use common alert schema."),
  })
  .strict();

const smsReceiverSchema = z
  .object({
    countryCode: z.string().describe("The country code of the SMS receiver."),
    name: z.string().describe("The name of the SMS receiver."),
    phoneNumber: z.string().describe("The phone number of the SMS receiver."),
    status: receiverStatusSchema.optional(),
  })
  .strict();

const voiceReceiverSchema = z
  .object({
    countryCode: z.string().describe("The country code of the voice receiver."),
    name: z.string().describe("The name of the voice receiver."),
    phoneNumber: z.string().describe("The phone number of the voice receiver."),
  })
  .strict();

const webhookReceiverSchema = z
  .object({
    name: z.string().describe("The name of the webhook receiver."),
    serviceUri: z.string().describe("The URI where webhooks should be sent."),
    useCommonAlertSchema: z.boolean().describe("Indicates whether to use common alert schema."),
  })
  .strict();

const actionGroupSchema = z
  .object({
    armRoleReceivers: z.array(armRoleReceiverSchema).optional(),
    automationRunbookReceivers: z.array(automationRunbookReceiverSchema).optional(),
    azureAppPushReceivers: z.array(azureAppPushReceiverSchema).optional(),
    azureFunctionReceivers: z.array(azureFunctionReceiverSchema).optional(),
    emailReceivers: z.array(emailReceiverSchema).optional(),
    enabled: z.boolean().describe("Indicates whether this action group is enabled."),
    groupShortName: z
      .string()
      .max(12)
      .describe("The short name of the action group used in SMS messages."),
    itsmReceivers: z.array(itsmReceiverSchema).optional(),
    logicAppReceivers: z.array(logicAppReceiverSchema).optional(),
    smsReceivers: z.array(smsReceiverSchema).optional(),
    voiceReceivers: z.array(voiceReceiverSchema).optional(),
    webhookReceivers: z.array(webhookReceiverSchema).optional(),
  })
  .strict();

const actionGroupResourceSchema: z.ZodType<ActionGroupResource> = z
  .object({
    id: z.string().optional().describe("Azure resource Id."),
    location: z.string().describe("Resource location."),
    name: z.string().optional().describe("Azure resource name."),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Azure resource type."),
    properties: actionGroupSchema.optional(),
  })
  .strict();

const actionGroupPatchBodySchema: z.ZodType<ActionGroupPatchBody> = z
  .object({
    properties: z
      .object({
        enabled: z.boolean().optional().describe("Indicates whether this action group is enabled."),
      })
      .strict()
      .optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

const enableRequestSchema: z.ZodType<EnableRequest> = z
  .object({
    receiverName: z.string().describe("The name of the receiver to resubscribe."),
  })
  .strict();

const listBySubscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listByResourceGroupSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    subscriptionId: subscriptionIdSchema,
  })
  .strict();

const actionGroupKeySchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    actionGroupName: actionGroupNameSchema,
    subscriptionId: subscriptionIdSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    actionGroupName: actionGroupNameSchema,
    subscriptionId: subscriptionIdSchema,
    body: actionGroupResourceSchema.describe("The action group to create or use for the update."),
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    actionGroupName: actionGroupNameSchema,
    body: actionGroupPatchBodySchema.describe("Parameters supplied to the operation."),
  })
  .strict();

const enableReceiverSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    actionGroupName: actionGroupNameSchema,
    subscriptionId: subscriptionIdSchema,
    body: enableRequestSchema.describe("The receiver to re-enable."),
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
export function createMcpTools(client: ActionGroupsClient): readonly McpTool[] {
  return [
    {
      name: "action_groups_list_by_subscription_id",
      description: "Get a list of all action groups in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/actionGroups",
      operationId: "ActionGroups_ListBySubscriptionId",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<ActionGroupList> => client.listBySubscriptionId(parsed.subscriptionId)
        ),
    },
    {
      name: "action_groups_list_by_resource_group",
      description: "Get a list of all action groups in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups",
      operationId: "ActionGroups_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<ActionGroupList> =>
            client.listByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "action_groups_delete",
      description: "Delete an action group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      operationId: "ActionGroups_Delete",
      inputSchema: actionGroupKeySchema,
      handler: (input) =>
        run(actionGroupKeySchema, input, async (parsed): Promise<null> => {
          await client.delete(parsed.resourceGroupName, parsed.actionGroupName, parsed.subscriptionId);
          return null;
        }),
    },
    {
      name: "action_groups_get",
      description: "Get an action group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      operationId: "ActionGroups_Get",
      inputSchema: actionGroupKeySchema,
      handler: (input) =>
        run(
          actionGroupKeySchema,
          input,
          async (parsed): Promise<ActionGroupResource> =>
            client.get(parsed.resourceGroupName, parsed.actionGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "action_groups_update",
      description:
        "Updates an existing action group's tags. To update other fields use the CreateOrUpdate method.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      operationId: "ActionGroups_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<ActionGroupResource> =>
            client.update(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.actionGroupName,
              parsed.body
            )
        ),
    },
    {
      name: "action_groups_create_or_update",
      description: "Create a new action group or update an existing one.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      operationId: "ActionGroups_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ActionGroupResource> =>
            client.createOrUpdate(
              parsed.resourceGroupName,
              parsed.actionGroupName,
              parsed.subscriptionId,
              parsed.body
            )
        ),
    },
    {
      name: "action_groups_enable_receiver",
      description:
        "Enable a receiver in an action group, changing its status from Disabled to Enabled.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}/subscribe",
      operationId: "ActionGroups_EnableReceiver",
      inputSchema: enableReceiverSchema,
      handler: (input) =>
        run(enableReceiverSchema, input, async (parsed): Promise<null> => {
          await client.enableReceiver(
            parsed.resourceGroupName,
            parsed.actionGroupName,
            parsed.subscriptionId,
            parsed.body
          );
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ActionGroupsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ActionGroupsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ActionGroupsClient());
