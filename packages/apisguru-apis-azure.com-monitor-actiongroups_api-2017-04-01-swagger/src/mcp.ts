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

/** Semantic MCP server exposing every operation of the Action Groups RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-actiongroups_api-2017-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/microsoft.insights/actionGroups";
const GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/actionGroups";
const ACTION_GROUP_PATH = `${GROUP_PATH}/{actionGroupName}`;
const SUBSCRIBE_PATH = `${ACTION_GROUP_PATH}/subscribe`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-04-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The Azure subscription Id");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const actionGroupNameValueSchema = z
  .string()
  .min(1)
  .describe("The name of the action group");

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags");

const receiverStatusSchema = z.enum(["NotSpecified", "Enabled", "Disabled"]);

const emailReceiverSchema = z
  .object({
    name: z.string().describe("The name of the email receiver"),
    emailAddress: z.string().describe("The email address of this receiver"),
    status: receiverStatusSchema.optional(),
  })
  .strict();

const smsReceiverSchema = z
  .object({
    name: z.string().describe("The name of the SMS receiver"),
    countryCode: z.string().describe("The country code of the SMS receiver"),
    phoneNumber: z.string().describe("The phone number of the SMS receiver"),
    status: receiverStatusSchema.optional(),
  })
  .strict();

const webhookReceiverSchema = z
  .object({
    name: z.string().describe("The name of the webhook receiver"),
    serviceUri: z.string().describe("The URI where webhooks should be sent"),
  })
  .strict();

const azureAppPushReceiverSchema = z
  .object({
    name: z.string().describe("The name of the Azure mobile app push receiver"),
    emailAddress: z.string().describe("The email address registered for the Azure mobile app"),
  })
  .strict();

const automationRunbookReceiverSchema = z
  .object({
    automationAccountId: z.string().describe("The Azure automation account Id"),
    isGlobalRunbook: z.boolean().describe("Indicates whether this instance is global runbook"),
    name: z.string().optional(),
    runbookName: z.string().describe("The name for this runbook"),
    serviceUri: z.string().optional(),
    webhookResourceId: z.string().describe("The resource id for webhook linked to this runbook"),
  })
  .strict();

const itsmReceiverSchema = z
  .object({
    name: z.string().describe("The name of the Itsm receiver"),
    workspaceId: z.string().describe("OMS LA instance identifier"),
    connectionId: z.string().describe("Unique identification of ITSM connection"),
    ticketConfiguration: z.string().describe("JSON blob for the configurations of the ITSM action"),
    region: z.string().describe("Region in which workspace resides"),
  })
  .strict();

const actionGroupSchema = z
  .object({
    automationRunbookReceivers: z.array(automationRunbookReceiverSchema).optional(),
    azureAppPushReceivers: z.array(azureAppPushReceiverSchema).optional(),
    emailReceivers: z.array(emailReceiverSchema).optional(),
    enabled: z.boolean().describe("Indicates whether this action group is enabled"),
    groupShortName: z.string().max(12).describe("The short name of the action group"),
    itsmReceivers: z.array(itsmReceiverSchema).optional(),
    smsReceivers: z.array(smsReceiverSchema).optional(),
    webhookReceivers: z.array(webhookReceiverSchema).optional(),
  })
  .strict();

const actionGroupResourceSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().describe("Resource location"),
    name: z.string().optional(),
    tags: tagsSchema.optional(),
    type: z.string().optional(),
    properties: actionGroupSchema.optional(),
  })
  .strict();

const actionGroupPatchBodySchema = z
  .object({
    properties: z.object({ enabled: z.boolean().optional() }).strict().optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

const enableRequestSchema = z
  .object({
    receiverName: z.string().describe("The name of the receiver to resubscribe"),
  })
  .strict();

const listBySubscriptionIdSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const actionGroupNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    actionGroupName: actionGroupNameValueSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    actionGroupName: actionGroupNameValueSchema,
    apiVersion: apiVersionSchema,
    body: actionGroupPatchBodySchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    actionGroupName: actionGroupNameValueSchema,
    apiVersion: apiVersionSchema,
    body: actionGroupResourceSchema,
  })
  .strict();

const enableReceiverSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    actionGroupName: actionGroupNameValueSchema,
    apiVersion: apiVersionSchema,
    body: enableRequestSchema,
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
      name: "action_groups_list_by_subscription_id",
      description: `Get a list of all action groups in a subscription from GET ${SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "ActionGroups_ListBySubscriptionId",
      inputSchema: listBySubscriptionIdSchema,
      handler: (input) =>
        run(
          listBySubscriptionIdSchema,
          input,
          async (parsed): Promise<ActionGroupList> =>
            client.listBySubscriptionId({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "action_groups_list_by_resource_group",
      description: `Get a list of all action groups in a resource group from GET ${GROUP_PATH}.`,
      method: "GET",
      path: GROUP_PATH,
      operationId: "ActionGroups_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<ActionGroupList> =>
            client.listByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "action_groups_get",
      description: `Get an action group from GET ${ACTION_GROUP_PATH}.`,
      method: "GET",
      path: ACTION_GROUP_PATH,
      operationId: "ActionGroups_Get",
      inputSchema: actionGroupNameSchema,
      handler: (input) =>
        run(
          actionGroupNameSchema,
          input,
          async (parsed): Promise<ActionGroupResource> =>
            client.get({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              actionGroupName: parsed.actionGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "action_groups_create_or_update",
      description: `Create a new action group or update an existing one via PUT ${ACTION_GROUP_PATH}.`,
      method: "PUT",
      path: ACTION_GROUP_PATH,
      operationId: "ActionGroups_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ActionGroupResource> =>
            client.createOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              actionGroupName: parsed.actionGroupName,
              apiVersion: parsed.apiVersion,
              body: parsed.body as ActionGroupResource,
            })
        ),
    },
    {
      name: "action_groups_update",
      description: `Update an existing action group's tags via PATCH ${ACTION_GROUP_PATH}.`,
      method: "PATCH",
      path: ACTION_GROUP_PATH,
      operationId: "ActionGroups_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<ActionGroupResource> =>
            client.update({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              actionGroupName: parsed.actionGroupName,
              apiVersion: parsed.apiVersion,
              body: parsed.body as ActionGroupPatchBody,
            })
        ),
    },
    {
      name: "action_groups_delete",
      description: `Delete an action group via DELETE ${ACTION_GROUP_PATH}.`,
      method: "DELETE",
      path: ACTION_GROUP_PATH,
      operationId: "ActionGroups_Delete",
      inputSchema: actionGroupNameSchema,
      handler: (input) =>
        run(actionGroupNameSchema, input, async (parsed): Promise<void> =>
          client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            actionGroupName: parsed.actionGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "action_groups_enable_receiver",
      description:
        `Enable a receiver in an action group, changing its status from Disabled to Enabled, via POST ${SUBSCRIBE_PATH}.`,
      method: "POST",
      path: SUBSCRIBE_PATH,
      operationId: "ActionGroups_EnableReceiver",
      inputSchema: enableReceiverSchema,
      handler: (input) =>
        run(enableReceiverSchema, input, async (parsed): Promise<void> =>
          client.enableReceiver({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            actionGroupName: parsed.actionGroupName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as EnableRequest,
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
