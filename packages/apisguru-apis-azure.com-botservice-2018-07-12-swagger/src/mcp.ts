import { z } from "zod";
import {
  ApiError,
  CHANNEL_NAMES,
  OrchidClient,
  redactSecrets,
  type Bot,
  type BotChannel,
  type BotChannelResponseList,
  type BotResponseList,
  type CheckNameAvailabilityResponseBody,
  type ConnectionSetting,
  type ConnectionSettingResponseList,
  type EnterpriseChannel,
  type EnterpriseChannelCheckNameAvailabilityResponse,
  type EnterpriseChannelResponseList,
  type OperationEntityListResult,
  type ServiceProviderResponseList,
} from "./client";
import { MAX_INPUT_BYTES, azureName, exceedsDepth } from "./security";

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

/** Semantic MCP server exposing every operation of the Azure Bot Service RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-botservice-2018-07-12-swagger";
const SERVER_VERSION = "0.0.1";

const BOT_SERVICES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices";
const BOT_PATH = `${BOT_SERVICES_PATH}/{resourceName}`;
const CONNECTION_PATH = `${BOT_PATH}/Connections/{connectionName}`;
const CHANNEL_PATH = `${BOT_PATH}/channels/{channelName}`;
const ENTERPRISE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/enterpriseChannels";
const ENTERPRISE_ONE_PATH = `${ENTERPRISE_PATH}/{resourceName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^\d{4}-\d{2}-\d{2}(?:-preview)?$/)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-07-12");

const subscriptionIdSchema = azureName(
  "Azure Subscription ID that uniquely identifies the subscription"
);

const resourceGroupNameSchema = azureName("The name of the Bot resource group in the user subscription");
const resourceNameSchema = azureName("The name of the Bot resource");
const connectionNameSchema = azureName("The name of the Bot Service Connection Setting resource");

const channelNameSchema = z
  .enum(CHANNEL_NAMES)
  .describe("The name of the Channel resource, e.g. EmailChannel");

const shortText = z.string().max(256);
const longText = z.string().max(2048);

const tagsSchema = z
  .record(shortText)
  .refine((tags) => Object.keys(tags).length <= 64, "too many tags")
  .describe("Contains resource tags defined as key/value pairs");

const skuSchema = z
  .object({
    name: z.enum(["F0", "S1"]).describe("The name of the SKU"),
    tier: z.enum(["Free", "Standard"]).optional().describe("The SKU tier"),
  })
  .strict();

const resourceBaseSchema = {
  etag: shortText.optional().describe("Entity Tag"),
  id: longText.optional().describe("Specifies the resource ID"),
  kind: z.enum(["sdk", "designer", "bot", "function"]).optional().describe("Indicates the type of bot service"),
  location: shortText.optional().describe("Specifies the location of the resource"),
  name: shortText.optional().describe("Specifies the name of the resource"),
  sku: skuSchema.optional(),
  tags: tagsSchema.optional(),
  type: shortText.optional().describe("Specifies the type of the resource"),
};

const botPropertiesSchema = z
  .object({
    configuredChannels: z.array(longText).max(64).optional(),
    description: longText.optional().describe("The description of the bot"),
    developerAppInsightKey: longText.optional(),
    developerAppInsightsApiKey: longText.optional(),
    developerAppInsightsApplicationId: longText.optional(),
    displayName: shortText.optional().describe("The Name of the bot"),
    enabledChannels: z.array(longText).max(64).optional(),
    endpoint: longText.optional().describe("The bot's endpoint"),
    endpointVersion: shortText.optional(),
    iconUrl: longText.optional(),
    luisAppIds: z.array(longText).max(64).optional(),
    luisKey: longText.optional(),
    msaAppId: shortText.optional().describe("Microsoft App Id for the bot"),
  })
  .strict();

const botSchema = z
  .object({
    ...resourceBaseSchema,
    properties: botPropertiesSchema.optional(),
  })
  .strict();

const channelSchema = z
  .object({
    channelName: shortText.describe("The channel name"),
    properties: z.record(z.unknown()).optional().describe("Channel specific properties"),
  })
  .strict();

const botChannelSchema = z
  .object({
    ...resourceBaseSchema,
    properties: channelSchema.optional(),
  })
  .strict();

const connectionSettingParameterSchema = z
  .object({
    key: shortText.optional(),
    value: longText.optional(),
  })
  .strict();

const connectionSettingPropertiesSchema = z
  .object({
    clientId: shortText.optional(),
    clientSecret: longText.optional(),
    parameters: z.array(connectionSettingParameterSchema).max(128).optional(),
    scopes: longText.optional(),
    serviceProviderDisplayName: shortText.optional(),
    serviceProviderId: shortText.optional(),
    settingId: shortText.optional(),
  })
  .strict();

const connectionSettingSchema = z
  .object({
    ...resourceBaseSchema,
    properties: connectionSettingPropertiesSchema.optional(),
  })
  .strict();

const ENTERPRISE_STATES = [
  "Creating",
  "CreateFailed",
  "Started",
  "Starting",
  "StartFailed",
  "Stopped",
  "Stopping",
  "StopFailed",
  "Deleting",
  "DeleteFailed",
] as const;

const enterpriseChannelNodeSchema = z
  .object({
    azureLocation: shortText.describe("The location of the Enterprise Channel Node"),
    azureSku: shortText.describe("The sku of the Enterprise Channel Node"),
    id: longText.optional(),
    name: shortText.describe("The name of the Enterprise Channel Node"),
    state: z.enum(ENTERPRISE_STATES).optional(),
  })
  .strict();

const enterpriseChannelSchema = z
  .object({
    ...resourceBaseSchema,
    properties: z
      .object({
        nodes: z.array(enterpriseChannelNodeSchema).max(64).describe("The nodes associated with the Enterprise Channel"),
        state: z.enum(ENTERPRISE_STATES).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const apiVersionOnlySchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const botResourceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    connectionName: connectionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const channelSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    channelName: channelNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const botBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    body: botSchema.describe("The parameters to provide for the bot"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const channelBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    channelName: channelNameSchema,
    body: botChannelSchema.describe("The parameters to provide for the channel"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    connectionName: connectionNameSchema,
    body: connectionSettingSchema.describe("The parameters to provide for the Connection Setting"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const enterpriseResourceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const enterpriseBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    body: enterpriseChannelSchema.describe("The parameters to provide for the Enterprise Channel"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkNameAvailabilitySchema = z
  .object({
    body: z
      .object({
        name: shortText.optional().describe("The name of the bot for which availability needs to be checked"),
        type: shortText.optional().describe("The type of the bot for which availability needs to be checked"),
      })
      .strict()
      .describe("The request body parameters for the check name availability request"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const enterpriseCheckNameAvailabilitySchema = z
  .object({
    body: z
      .object({
        name: shortText.optional().describe("The name of the Enterprise Channel to check"),
      })
      .strict()
      .describe("The parameters to provide for the Enterprise Channel check name availability request"),
    apiVersion: apiVersionSchema,
  })
  .strict();

/** JSON replacer that keeps serialization total (no throwing on bigint). */
function replacer(_key: string, value: unknown): unknown {
  return typeof value === "bigint" ? value.toString() : value;
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data, replacer) ?? "null";
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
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
  if (exceedsDepth(input)) {
    return { content: [{ type: "text", text: "Invalid input: nesting depth exceeds limit" }], isError: true };
  }
  let serialized: string;
  try {
    serialized = JSON.stringify(input) ?? "";
  } catch {
    return { content: [{ type: "text", text: "Invalid input: not serializable" }], isError: true };
  }
  if (serialized.length > MAX_INPUT_BYTES) {
    return { content: [{ type: "text", text: "Invalid input: payload too large" }], isError: true };
  }
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  let output: Out;
  try {
    output = await execute(parsed);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(output);
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "enterprise_channels_check_name_availability",
      description:
        "Check whether an Enterprise Channel name is available from POST " +
        "/providers/Microsoft.BotService/checkEnterpriseChannelNameAvailability.",
      method: "POST",
      path: "/providers/Microsoft.BotService/checkEnterpriseChannelNameAvailability",
      operationId: "EnterpriseChannels_CheckNameAvailability",
      inputSchema: enterpriseCheckNameAvailabilitySchema,
      handler: (input) =>
        run(
          enterpriseCheckNameAvailabilitySchema,
          input,
          async (parsed): Promise<EnterpriseChannelCheckNameAvailabilityResponse> =>
            client.enterpriseChannelsCheckNameAvailability({
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "bots_check_name_availability",
      description:
        "Check whether a bot name is available from POST /providers/Microsoft.BotService/checkNameAvailability.",
      method: "POST",
      path: "/providers/Microsoft.BotService/checkNameAvailability",
      operationId: "Bots_GetCheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<CheckNameAvailabilityResponseBody> =>
            client.botsGetCheckNameAvailability({ body: parsed.body, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "operations_list",
      description:
        "Lists all the available BotService operations from GET /providers/Microsoft.BotService/operations.",
      method: "GET",
      path: "/providers/Microsoft.BotService/operations",
      operationId: "Operations_List",
      inputSchema: apiVersionOnlySchema,
      handler: (input) =>
        run(apiVersionOnlySchema, input, async (parsed): Promise<OperationEntityListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "bots_list",
      description:
        "Returns all Bot Service resources belonging to a subscription from GET " +
        "/subscriptions/{subscriptionId}/providers/Microsoft.BotService/botServices.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.BotService/botServices",
      operationId: "Bots_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<BotResponseList> =>
          client.botsList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "bot_connection_list_service_providers",
      description:
        "Lists the available Service Providers for creating Connection Settings from POST " +
        "/subscriptions/{subscriptionId}/providers/Microsoft.BotService/listAuthServiceProviders.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.BotService/listAuthServiceProviders",
      operationId: "BotConnection_ListServiceProviders",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ServiceProviderResponseList> =>
          client.botConnectionListServiceProviders({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "bots_list_by_resource_group",
      description: `Returns all Bot Service resources belonging to a resource group from GET ${BOT_SERVICES_PATH}.`,
      method: "GET",
      path: BOT_SERVICES_PATH,
      operationId: "Bots_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<BotResponseList> =>
          client.botsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "bots_delete",
      description: `Deletes a Bot Service from the resource group from DELETE ${BOT_PATH}.`,
      method: "DELETE",
      path: BOT_PATH,
      operationId: "Bots_Delete",
      inputSchema: botResourceSchema,
      handler: (input) =>
        run(botResourceSchema, input, async (parsed): Promise<void> =>
          client.botsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "bots_get",
      description: `Returns a BotService specified by the parameters from GET ${BOT_PATH}.`,
      method: "GET",
      path: BOT_PATH,
      operationId: "Bots_Get",
      inputSchema: botResourceSchema,
      handler: (input) =>
        run(botResourceSchema, input, async (parsed): Promise<Bot> =>
          client.botsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "bots_update",
      description: `Updates a Bot Service from PATCH ${BOT_PATH}.`,
      method: "PATCH",
      path: BOT_PATH,
      operationId: "Bots_Update",
      inputSchema: botBodySchema,
      handler: (input) =>
        run(botBodySchema, input, async (parsed): Promise<Bot> =>
          client.botsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "bots_create",
      description: `Creates a Bot Service from PUT ${BOT_PATH}.`,
      method: "PUT",
      path: BOT_PATH,
      operationId: "Bots_Create",
      inputSchema: botBodySchema,
      handler: (input) =>
        run(botBodySchema, input, async (parsed): Promise<Bot> =>
          client.botsCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "bot_connection_delete",
      description: `Deletes a Connection Setting registration for a Bot Service from DELETE ${CONNECTION_PATH}.`,
      method: "DELETE",
      path: CONNECTION_PATH,
      operationId: "BotConnection_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<void> =>
          client.botConnectionDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            connectionName: parsed.connectionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "bot_connection_get",
      description: `Get a Connection Setting registration for a Bot Service from GET ${CONNECTION_PATH}.`,
      method: "GET",
      path: CONNECTION_PATH,
      operationId: "BotConnection_Get",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<ConnectionSetting> =>
          client.botConnectionGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            connectionName: parsed.connectionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "bot_connection_update",
      description: `Updates a Connection Setting registration for a Bot Service from PATCH ${CONNECTION_PATH}.`,
      method: "PATCH",
      path: CONNECTION_PATH,
      operationId: "BotConnection_Update",
      inputSchema: connectionBodySchema,
      handler: (input) =>
        run(connectionBodySchema, input, async (parsed): Promise<ConnectionSetting> =>
          client.botConnectionUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            connectionName: parsed.connectionName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "bot_connection_create",
      description: `Registers a new Auth Connection for a Bot Service from PUT ${CONNECTION_PATH}.`,
      method: "PUT",
      path: CONNECTION_PATH,
      operationId: "BotConnection_Create",
      inputSchema: connectionBodySchema,
      handler: (input) =>
        run(connectionBodySchema, input, async (parsed): Promise<ConnectionSetting> =>
          client.botConnectionCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            connectionName: parsed.connectionName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "bot_connection_list_with_secrets",
      description:
        "Get a Connection Setting registration including secrets for a Bot Service from POST " +
        `${CONNECTION_PATH}/listWithSecrets.`,
      method: "POST",
      path: `${CONNECTION_PATH}/listWithSecrets`,
      operationId: "BotConnection_ListWithSecrets",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<ConnectionSetting> =>
          client.botConnectionListWithSecrets({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            connectionName: parsed.connectionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "channels_list_by_resource_group",
      description: `Returns all Channel registrations of a particular BotService resource from GET ${BOT_PATH}/channels.`,
      method: "GET",
      path: `${BOT_PATH}/channels`,
      operationId: "Channels_ListByResourceGroup",
      inputSchema: botResourceSchema,
      handler: (input) =>
        run(botResourceSchema, input, async (parsed): Promise<BotChannelResponseList> =>
          client.channelsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "channels_delete",
      description: `Deletes a Channel registration from a Bot Service from DELETE ${CHANNEL_PATH}.`,
      method: "DELETE",
      path: CHANNEL_PATH,
      operationId: "Channels_Delete",
      inputSchema: channelSchemaInput,
      handler: (input) =>
        run(channelSchemaInput, input, async (parsed): Promise<void> =>
          client.channelsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            channelName: parsed.channelName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "channels_get",
      description: `Returns a BotService Channel registration specified by the parameters from GET ${CHANNEL_PATH}.`,
      method: "GET",
      path: CHANNEL_PATH,
      operationId: "Channels_Get",
      inputSchema: channelSchemaInput,
      handler: (input) =>
        run(channelSchemaInput, input, async (parsed): Promise<BotChannel> =>
          client.channelsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            channelName: parsed.channelName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "channels_update",
      description: `Updates a Channel registration for a Bot Service from PATCH ${CHANNEL_PATH}.`,
      method: "PATCH",
      path: CHANNEL_PATH,
      operationId: "Channels_Update",
      inputSchema: channelBodySchema,
      handler: (input) =>
        run(channelBodySchema, input, async (parsed): Promise<BotChannel> =>
          client.channelsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            channelName: parsed.channelName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "channels_create",
      description: `Creates a Channel registration for a Bot Service from PUT ${CHANNEL_PATH}.`,
      method: "PUT",
      path: CHANNEL_PATH,
      operationId: "Channels_Create",
      inputSchema: channelBodySchema,
      handler: (input) =>
        run(channelBodySchema, input, async (parsed): Promise<BotChannel> =>
          client.channelsCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            channelName: parsed.channelName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "channels_list_with_keys",
      description:
        "Lists a Channel registration for a Bot Service including secrets from POST " +
        `${CHANNEL_PATH}/listChannelWithKeys.`,
      method: "POST",
      path: `${CHANNEL_PATH}/listChannelWithKeys`,
      operationId: "Channels_ListWithKeys",
      inputSchema: channelSchemaInput,
      handler: (input) =>
        run(channelSchemaInput, input, async (parsed): Promise<BotChannel> =>
          client.channelsListWithKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            channelName: parsed.channelName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "bot_connection_list_by_bot_service",
      description: `Returns all Connection Settings registered to a particular BotService resource from GET ${BOT_PATH}/connections.`,
      method: "GET",
      path: `${BOT_PATH}/connections`,
      operationId: "BotConnection_ListByBotService",
      inputSchema: botResourceSchema,
      handler: (input) =>
        run(botResourceSchema, input, async (parsed): Promise<ConnectionSettingResponseList> =>
          client.botConnectionListByBotService({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "enterprise_channels_list_by_resource_group",
      description: `Returns all Enterprise Channels belonging to a resource group from GET ${ENTERPRISE_PATH}.`,
      method: "GET",
      path: ENTERPRISE_PATH,
      operationId: "EnterpriseChannels_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<EnterpriseChannelResponseList> =>
          client.enterpriseChannelsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "enterprise_channels_delete",
      description: `Deletes an Enterprise Channel from the resource group from DELETE ${ENTERPRISE_ONE_PATH}.`,
      method: "DELETE",
      path: ENTERPRISE_ONE_PATH,
      operationId: "EnterpriseChannels_Delete",
      inputSchema: enterpriseResourceSchema,
      handler: (input) =>
        run(enterpriseResourceSchema, input, async (parsed): Promise<void> =>
          client.enterpriseChannelsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "enterprise_channels_get",
      description: `Returns an Enterprise Channel specified by the parameters from GET ${ENTERPRISE_ONE_PATH}.`,
      method: "GET",
      path: ENTERPRISE_ONE_PATH,
      operationId: "EnterpriseChannels_Get",
      inputSchema: enterpriseResourceSchema,
      handler: (input) =>
        run(enterpriseResourceSchema, input, async (parsed): Promise<EnterpriseChannel> =>
          client.enterpriseChannelsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "enterprise_channels_update",
      description: `Updates an Enterprise Channel from PATCH ${ENTERPRISE_ONE_PATH}.`,
      method: "PATCH",
      path: ENTERPRISE_ONE_PATH,
      operationId: "EnterpriseChannels_Update",
      inputSchema: enterpriseBodySchema,
      handler: (input) =>
        run(enterpriseBodySchema, input, async (parsed): Promise<EnterpriseChannel> =>
          client.enterpriseChannelsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "enterprise_channels_create",
      description: `Creates an Enterprise Channel from PUT ${ENTERPRISE_ONE_PATH}.`,
      method: "PUT",
      path: ENTERPRISE_ONE_PATH,
      operationId: "EnterpriseChannels_Create",
      inputSchema: enterpriseBodySchema,
      handler: (input) =>
        run(enterpriseBodySchema, input, async (parsed): Promise<EnterpriseChannel> =>
          client.enterpriseChannelsCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            resourceName: parsed.resourceName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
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
      try {
        return await tool.handler(input);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
