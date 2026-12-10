import { z } from "zod";
import { ActionGroupsClient, type ClientOptions } from "./client.js";

const receiverStatusSchema = z
  .enum(["NotSpecified", "Enabled", "Disabled"])
  .describe("Indicates the status of the receiver. Receivers that are not Enabled will not receive any communications.");

const armRoleReceiverSchema = z
  .object({
    name: z.string().min(1).describe("The name of the arm role receiver. Must be unique within the action group."),
    roleId: z.string().min(1).describe("The arm role id."),
  })
  .strict();

const automationRunbookReceiverSchema = z
  .object({
    automationAccountId: z.string().min(1).describe("The Azure automation account Id that holds this runbook."),
    isGlobalRunbook: z.boolean().describe("Indicates whether this instance is a global runbook."),
    name: z.string().min(1).optional().describe("Indicates name of the webhook."),
    runbookName: z.string().min(1).describe("The name for this runbook."),
    serviceUri: z.string().min(1).optional().describe("The URI where webhooks should be sent."),
    webhookResourceId: z.string().min(1).describe("The resource id for webhook linked to this runbook."),
  })
  .strict();

const azureAppPushReceiverSchema = z
  .object({
    emailAddress: z.string().min(1).describe("The email address registered for the Azure mobile app."),
    name: z.string().min(1).describe("The name of the Azure mobile app push receiver."),
  })
  .strict();

const azureFunctionReceiverSchema = z
  .object({
    functionAppResourceId: z.string().min(1).describe("The azure resource id of the function app."),
    functionName: z.string().min(1).describe("The function name in the function app."),
    httpTriggerUrl: z.string().min(1).describe("The http trigger url where http request is sent to."),
    name: z.string().min(1).describe("The name of the azure function receiver."),
  })
  .strict();

const emailReceiverSchema = z
  .object({
    emailAddress: z.string().min(1).describe("The email address of this receiver."),
    name: z.string().min(1).describe("The name of the email receiver."),
    status: receiverStatusSchema.optional(),
  })
  .strict();

const itsmReceiverSchema = z
  .object({
    connectionId: z.string().min(1).describe("Unique identification of ITSM connection."),
    name: z.string().min(1).describe("The name of the Itsm receiver."),
    region: z.string().min(1).describe("Region in which workspace resides."),
    ticketConfiguration: z.string().min(1).describe("JSON blob for the configurations of the ITSM action."),
    workspaceId: z.string().min(1).describe("OMS LA instance identifier."),
  })
  .strict();

const logicAppReceiverSchema = z
  .object({
    callbackUrl: z.string().min(1).describe("The callback url where http request is sent to."),
    name: z.string().min(1).describe("The name of the logic app receiver."),
    resourceId: z.string().min(1).describe("The azure resource id of the logic app receiver."),
  })
  .strict();

const smsReceiverSchema = z
  .object({
    countryCode: z.string().min(1).describe("The country code of the SMS receiver."),
    name: z.string().min(1).describe("The name of the SMS receiver."),
    phoneNumber: z.string().min(1).describe("The phone number of the SMS receiver."),
    status: receiverStatusSchema.optional(),
  })
  .strict();

const voiceReceiverSchema = z
  .object({
    countryCode: z.string().min(1).describe("The country code of the voice receiver."),
    name: z.string().min(1).describe("The name of the voice receiver."),
    phoneNumber: z.string().min(1).describe("The phone number of the voice receiver."),
  })
  .strict();

const webhookReceiverSchema = z
  .object({
    name: z.string().min(1).describe("The name of the webhook receiver."),
    serviceUri: z.string().min(1).describe("The URI where webhooks should be sent."),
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
    groupShortName: z.string().min(1).max(12).describe("The short name of the action group."),
    itsmReceivers: z.array(itsmReceiverSchema).optional(),
    logicAppReceivers: z.array(logicAppReceiverSchema).optional(),
    smsReceivers: z.array(smsReceiverSchema).optional(),
    voiceReceivers: z.array(voiceReceiverSchema).optional(),
    webhookReceivers: z.array(webhookReceiverSchema).optional(),
  })
  .strict();

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const actionGroupResourceSchema = z
  .object({
    id: z.string().optional().describe("Azure resource Id."),
    location: z.string().min(1).describe("Resource location."),
    name: z.string().optional().describe("Azure resource name."),
    properties: actionGroupSchema.optional(),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Azure resource type."),
  })
  .strict();

const actionGroupPatchBodySchema = z
  .object({
    properties: z
      .object({ enabled: z.boolean().optional().describe("Indicates whether this action group is enabled.") })
      .strict()
      .optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

const enableRequestSchema = z
  .object({ receiverName: z.string().min(1).describe("The name of the receiver to resubscribe.") })
  .strict();

const subscriptionId = z.string().min(1).describe("The Azure subscription Id.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const actionGroupName = z.string().min(1).describe("The name of the action group.");

export const ListBySubscriptionIdInput = z.object({ subscriptionId }).strict();
export const ListByResourceGroupInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const ActionGroupGetInput = z.object({ subscriptionId, resourceGroupName, actionGroupName }).strict();
export const ActionGroupDeleteInput = z.object({ subscriptionId, resourceGroupName, actionGroupName }).strict();
export const ActionGroupUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    actionGroupName,
    body: actionGroupPatchBodySchema.describe("Parameters supplied to the operation."),
  })
  .strict();
export const ActionGroupCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    actionGroupName,
    body: actionGroupResourceSchema.describe("The action group to create or use for the update."),
  })
  .strict();
export const ActionGroupEnableReceiverInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    actionGroupName,
    body: enableRequestSchema.describe("The receiver to re-enable."),
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ActionGroupsClient(options);
  return [
    {
      name: "action_groups_list_by_subscription",
      description: "Get a list of all action groups in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/actionGroups",
      operationId: "ActionGroups_ListBySubscriptionId",
      inputSchema: ListBySubscriptionIdInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListBySubscriptionIdInput.parse(input);
        return client.listBySubscriptionId(parsed);
      },
    },
    {
      name: "action_groups_list_by_resource_group",
      description: "Get a list of all action groups in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups",
      operationId: "ActionGroups_ListByResourceGroup",
      inputSchema: ListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListByResourceGroupInput.parse(input);
        return client.listByResourceGroup(parsed);
      },
    },
    {
      name: "action_groups_get",
      description: "Get an action group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      operationId: "ActionGroups_Get",
      inputSchema: ActionGroupGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ActionGroupGetInput.parse(input);
        return client.get(parsed);
      },
    },
    {
      name: "action_groups_delete",
      description: "Delete an action group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      operationId: "ActionGroups_Delete",
      inputSchema: ActionGroupDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ActionGroupDeleteInput.parse(input);
        await client.delete(parsed);
        return { deleted: true };
      },
    },
    {
      name: "action_groups_update",
      description: "Updates an existing action group's tags. To update other fields use the create or update tool.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      operationId: "ActionGroups_Update",
      inputSchema: ActionGroupUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ActionGroupUpdateInput.parse(input);
        return client.update(parsed);
      },
    },
    {
      name: "action_groups_create_or_update",
      description: "Create a new action group or update an existing one.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}",
      operationId: "ActionGroups_CreateOrUpdate",
      inputSchema: ActionGroupCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ActionGroupCreateOrUpdateInput.parse(input);
        return client.createOrUpdate(parsed);
      },
    },
    {
      name: "action_groups_enable_receiver",
      description:
        "Enable a receiver in an action group. This changes the receiver's status from Disabled to Enabled. Only Email or SMS receivers are supported.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups/{actionGroupName}/subscribe",
      operationId: "ActionGroups_EnableReceiver",
      inputSchema: ActionGroupEnableReceiverInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ActionGroupEnableReceiverInput.parse(input);
        await client.enableReceiver(parsed);
        return { enabled: true };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
