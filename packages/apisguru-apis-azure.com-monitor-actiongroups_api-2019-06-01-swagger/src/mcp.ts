import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ActionGroupList,
  type ActionGroupPatchBody,
  type ActionGroupResource,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Action Groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-actiongroups_api-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_GROUPS = "/subscriptions/{subscriptionId}/providers/microsoft.insights/actionGroups";
const GROUP_GROUPS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups";
const GROUP_PATH = `${GROUP_GROUPS}/{actionGroupName}`;
const SUBSCRIBE_PATH = `${GROUP_PATH}/subscribe`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Azure subscription Id.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group.");

const actionGroupNameSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the action group.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-06-01).");

const statusSchema = z
  .enum(["NotSpecified", "Enabled", "Disabled"])
  .describe("Indicates the status of the receiver.");

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const armRoleReceiverSchema = z
  .object({
    name: z.string().min(1).describe("The name of the arm role receiver."),
    roleId: z.string().min(1).describe("The arm role id."),
    useCommonAlertSchema: z.boolean().describe("Indicates whether to use common alert schema."),
  })
  .strict();

const automationRunbookReceiverSchema = z
  .object({
    automationAccountId: z.string().min(1).describe("The Azure automation account Id."),
    isGlobalRunbook: z.boolean().describe("Indicates whether this instance is global runbook."),
    name: z.string().optional().describe("Indicates name of the webhook."),
    runbookName: z.string().min(1).describe("The name for this runbook."),
    serviceUri: z.string().optional().describe("The URI where webhooks should be sent."),
    useCommonAlertSchema: z.boolean().describe("Indicates whether to use common alert schema."),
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
    httpTriggerUrl: z.string().min(1).describe("The http trigger url where http request sent to."),
    name: z.string().min(1).describe("The name of the azure function receiver."),
    useCommonAlertSchema: z.boolean().describe("Indicates whether to use common alert schema."),
  })
  .strict();

const emailReceiverSchema = z
  .object({
    emailAddress: z.string().min(1).describe("The email address of this receiver."),
    name: z.string().min(1).describe("The name of the email receiver."),
    status: statusSchema.optional(),
    useCommonAlertSchema: z.boolean().describe("Indicates whether to use common alert schema."),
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
    callbackUrl: z.string().min(1).describe("The callback url where http request sent to."),
    name: z.string().min(1).describe("The name of the logic app receiver."),
    resourceId: z.string().min(1).describe("The azure resource id of the logic app receiver."),
    useCommonAlertSchema: z.boolean().describe("Indicates whether to use common alert schema."),
  })
  .strict();

const smsReceiverSchema = z
  .object({
    countryCode: z.string().min(1).describe("The country code of the SMS receiver."),
    name: z.string().min(1).describe("The name of the SMS receiver."),
    phoneNumber: z.string().min(1).describe("The phone number of the SMS receiver."),
    status: statusSchema.optional(),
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
    identifierUri: z.string().optional().describe("Indicates the identifier uri for aad auth."),
    name: z.string().min(1).describe("The name of the webhook receiver."),
    objectId: z.string().optional().describe("Indicates the webhook app object Id for aad auth."),
    serviceUri: z.string().min(1).describe("The URI where webhooks should be sent."),
    tenantId: z.string().optional().describe("Indicates the tenant id for aad auth."),
    useAadAuth: z.boolean().optional().describe("Indicates whether or not use AAD authentication."),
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
    groupShortName: z.string().min(1).max(12).describe("The short name of the action group."),
    itsmReceivers: z.array(itsmReceiverSchema).optional(),
    logicAppReceivers: z.array(logicAppReceiverSchema).optional(),
    smsReceivers: z.array(smsReceiverSchema).optional(),
    voiceReceivers: z.array(voiceReceiverSchema).optional(),
    webhookReceivers: z.array(webhookReceiverSchema).optional(),
  })
  .strict();

const actionGroupResourceSchema = z
  .object({
    id: z.string().optional().describe("Azure resource Id."),
    location: z.string().min(1).describe("Resource location."),
    name: z.string().optional().describe("Azure resource name."),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Azure resource type."),
    properties: actionGroupSchema.optional(),
  })
  .strict();

const actionGroupPatchSchema = z
  .object({
    enabled: z.boolean().optional().describe("Indicates whether this action group is enabled."),
  })
  .strict();

const actionGroupPatchBodySchema = z
  .object({
    properties: actionGroupPatchSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

const enableRequestSchema = z
  .object({
    receiverName: z.string().min(1).describe("The name of the receiver to resubscribe."),
  })
  .strict();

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

const groupKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    actionGroupName: actionGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const groupPatchSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    actionGroupName: actionGroupNameSchema,
    apiVersion: apiVersionSchema,
    body: actionGroupPatchBodySchema,
  })
  .strict();

const groupPutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    actionGroupName: actionGroupNameSchema,
    apiVersion: apiVersionSchema,
    body: actionGroupResourceSchema,
  })
  .strict();

const groupSubscribeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    actionGroupName: actionGroupNameSchema,
    apiVersion: apiVersionSchema,
    body: enableRequestSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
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
    return errorResult(new Error(parsed.error.message));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface GroupKey {
  subscriptionId: string;
  resourceGroupName: string;
  actionGroupName: string;
}

function groupParams(parsed: GroupKey): GroupKey {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    actionGroupName: parsed.actionGroupName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_action_groups_by_subscription",
      description: "Get a list of all action groups in a subscription.",
      method: "GET",
      path: SUBSCRIPTION_GROUPS,
      operationId: "ActionGroups_ListBySubscriptionId",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<ActionGroupList> =>
          client.listBySubscriptionId(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "list_action_groups_by_resource_group",
      description: "Get a list of all action groups in a resource group.",
      method: "GET",
      path: GROUP_GROUPS,
      operationId: "ActionGroups_ListByResourceGroup",
      inputSchema: groupListSchema,
      handler: (input) =>
        run(groupListSchema, input, async (parsed): Promise<ActionGroupList> =>
          client.listByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "delete_action_group",
      description: "Delete an action group.",
      method: "DELETE",
      path: GROUP_PATH,
      operationId: "ActionGroups_Delete",
      inputSchema: groupKeySchema,
      handler: (input) =>
        run(groupKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteActionGroup(groupParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "get_action_group",
      description: "Get an action group.",
      method: "GET",
      path: GROUP_PATH,
      operationId: "ActionGroups_Get",
      inputSchema: groupKeySchema,
      handler: (input) =>
        run(groupKeySchema, input, async (parsed): Promise<ActionGroupResource> =>
          client.getActionGroup(groupParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "update_action_group",
      description: "Updates an existing action group's tags. To update other fields use create or update.",
      method: "PATCH",
      path: GROUP_PATH,
      operationId: "ActionGroups_Update",
      inputSchema: groupPatchSchema,
      handler: (input) =>
        run(groupPatchSchema, input, async (parsed): Promise<ActionGroupResource> =>
          client.updateActionGroup(groupParams(parsed), parsed.body as ActionGroupPatchBody, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "create_or_update_action_group",
      description: "Create a new action group or update an existing one.",
      method: "PUT",
      path: GROUP_PATH,
      operationId: "ActionGroups_CreateOrUpdate",
      inputSchema: groupPutSchema,
      handler: (input) =>
        run(groupPutSchema, input, async (parsed): Promise<ActionGroupResource> =>
          client.createOrUpdateActionGroup(groupParams(parsed), parsed.body as ActionGroupResource, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "enable_receiver",
      description: "Enable a receiver in an action group, changing its status from Disabled to Enabled.",
      method: "POST",
      path: SUBSCRIBE_PATH,
      operationId: "ActionGroups_EnableReceiver",
      inputSchema: groupSubscribeSchema,
      handler: (input) =>
        run(groupSubscribeSchema, input, async (parsed): Promise<null> => {
          await client.enableReceiver(groupParams(parsed), parsed.body as EnableRequest, {
            apiVersion: parsed.apiVersion,
          });
          return null;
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
