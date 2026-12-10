import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Bot,
  type BotChannel,
  type ClientOptions,
  type ConnectionSetting,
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

/** Semantic MCP server exposing every operation of Azure Bot Service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-botservice-2017-12-01-swagger";
const SERVER_VERSION = "2017-12-01";

const NAME_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/;

const subscriptionIdField = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscriptionId when omitted");

const resourceGroupNameField = z
  .string()
  .min(2)
  .max(64)
  .regex(NAME_PATTERN)
  .describe("Name of the resource group holding the bot resource");

const resourceNameField = z
  .string()
  .min(2)
  .max(64)
  .regex(NAME_PATTERN)
  .describe("Name of the Bot Service resource");

const connectionNameField = z
  .string()
  .min(2)
  .max(64)
  .regex(NAME_PATTERN)
  .describe("Name of the Bot Service connection setting resource");

const channelNameField = z
  .string()
  .min(2)
  .max(64)
  .regex(NAME_PATTERN)
  .describe("Name of the channel registration, e.g. EmailChannel or MsTeamsChannel");

const botScope = {
  subscriptionId: subscriptionIdField,
  resourceGroupName: resourceGroupNameField,
  resourceName: resourceNameField,
};

const connectionScope = {
  ...botScope,
  connectionName: connectionNameField,
};

const channelScope = {
  ...botScope,
  channelName: channelNameField,
};

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdField }).strict();

const resourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdField, resourceGroupName: resourceGroupNameField })
  .strict();

const botScopeSchema = z.object(botScope).strict();

const checkNameSchema = z
  .object({
    body: z
      .object({
        name: z.string().min(1).describe("Bot name whose availability is checked"),
        type: z.string().min(1).describe("Resource type of the bot"),
      })
      .strict()
      .describe("The check name availability request body"),
  })
  .strict();

const skuSchema = z
  .object({
    name: z.enum(["F0", "S1"]),
    tier: z.enum(["Free", "Standard"]).optional(),
  })
  .strict();

const botPropertiesSchema = z
  .object({
    displayName: z.string().min(1).describe("The name of the bot"),
    endpoint: z.string().min(1).describe("The bot endpoint URL"),
    msaAppId: z.string().min(1).describe("Microsoft App Id for the bot"),
    description: z.string().optional(),
    iconUrl: z.string().optional(),
    developerAppInsightKey: z.string().optional(),
    developerAppInsightsApiKey: z.string().optional(),
    developerAppInsightsApplicationId: z.string().optional(),
    luisAppIds: z.array(z.string()).optional(),
    luisKey: z.string().optional(),
  })
  .strict();

const botBodySchema = z
  .object({
    location: z.string().optional(),
    etag: z.string().optional(),
    kind: z.enum(["sdk", "designer", "bot", "function"]).optional(),
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional(),
    properties: botPropertiesSchema.optional(),
  })
  .strict();

const channelBodySchema = z
  .object({
    location: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        channelName: z.string().min(1).describe("Discriminator of the channel definition"),
        properties: z.record(z.unknown()).optional().describe("Channel specific settings"),
      })
      .strict()
      .optional(),
  })
  .strict();

const connectionBodySchema = z
  .object({
    location: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        clientId: z.string().optional(),
        clientSecret: z.string().optional(),
        scopes: z.string().optional(),
        serviceProviderId: z.string().optional(),
        serviceProviderDisplayName: z.string().optional(),
        parameters: z
          .array(z.object({ key: z.string().optional(), value: z.string().optional() }).strict())
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

interface ToolBase<Schema extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
}

function makeTool<Schema extends z.ZodTypeAny>(
  base: ToolBase<Schema>,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    name: base.name,
    description: base.description,
    method: base.method,
    path: base.path,
    operationId: base.operationId,
    inputSchema: base.inputSchema,
    handler: (input) => run(base.inputSchema, input, execute),
  };
}

const BOTS_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BotService/botServices";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool(
      {
        name: "bots_get_check_name_availability",
        description:
          "Check whether a bot name is available before creating the Bot Service resource.",
        method: "GET",
        path: "/providers/Microsoft.BotService/botServices/checkNameAvailability",
        operationId: "Bots_GetCheckNameAvailability",
        inputSchema: checkNameSchema,
      },
      async (parsed) => client.botsGetCheckNameAvailability(parsed.body)
    ),
    makeTool(
      {
        name: "operations_list",
        description: "List every operation supported by Azure Bot Service management.",
        method: "GET",
        path: "/providers/Microsoft.BotService/operations",
        operationId: "Operations_List",
        inputSchema: z.object({}).strict(),
      },
      async () => client.operationsList()
    ),
    makeTool(
      {
        name: "bots_list",
        description: "List all Bot Service resources belonging to a subscription.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.BotService/botServices",
        operationId: "Bots_List",
        inputSchema: subscriptionSchema,
      },
      async (parsed) => client.botsList(parsed)
    ),
    makeTool(
      {
        name: "bot_connection_list_service_providers",
        description: "List the auth service providers usable when creating connection settings.",
        method: "POST",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.BotService/listAuthServiceProviders",
        operationId: "BotConnection_ListServiceProviders",
        inputSchema: subscriptionSchema,
      },
      async (parsed) => client.botConnectionListServiceProviders(parsed)
    ),
    makeTool(
      {
        name: "bots_list_by_resource_group",
        description: "List the Bot Service resources inside one resource group.",
        method: "GET",
        path: BOTS_PATH,
        operationId: "Bots_ListByResourceGroup",
        inputSchema: resourceGroupSchema,
      },
      async (parsed) => client.botsListByResourceGroup(parsed)
    ),
    makeTool(
      {
        name: "bots_delete",
        description: "Delete a Bot Service resource from a resource group.",
        method: "DELETE",
        path: `${BOTS_PATH}/{resourceName}`,
        operationId: "Bots_Delete",
        inputSchema: botScopeSchema,
      },
      async (parsed) => client.botsDelete(parsed)
    ),
    makeTool(
      {
        name: "bots_get",
        description: "Get one Bot Service resource by name.",
        method: "GET",
        path: `${BOTS_PATH}/{resourceName}`,
        operationId: "Bots_Get",
        inputSchema: botScopeSchema,
      },
      async (parsed) => client.botsGet(parsed)
    ),
    makeTool(
      {
        name: "bots_update",
        description: "Update the properties of an existing Bot Service resource.",
        method: "PATCH",
        path: `${BOTS_PATH}/{resourceName}`,
        operationId: "Bots_Update",
        inputSchema: botScopeSchema.extend({ body: botBodySchema }),
      },
      async (parsed) => client.botsUpdate(parsed, parsed.body as Bot)
    ),
    makeTool(
      {
        name: "bots_create",
        description: "Create (or replace) a Bot Service resource in a resource group.",
        method: "PUT",
        path: `${BOTS_PATH}/{resourceName}`,
        operationId: "Bots_Create",
        inputSchema: botScopeSchema.extend({ body: botBodySchema }),
      },
      async (parsed) => client.botsCreate(parsed, parsed.body as Bot)
    ),
    makeTool(
      {
        name: "bot_connection_delete",
        description: "Delete a connection setting registration of a Bot Service.",
        method: "DELETE",
        path: `${BOTS_PATH}/{resourceName}/Connections/{connectionName}`,
        operationId: "BotConnection_Delete",
        inputSchema: z.object(connectionScope).strict(),
      },
      async (parsed) => client.botConnectionDelete(parsed)
    ),
    makeTool(
      {
        name: "bot_connection_get",
        description: "Get a connection setting registration of a Bot Service.",
        method: "GET",
        path: `${BOTS_PATH}/{resourceName}/Connections/{connectionName}`,
        operationId: "BotConnection_Get",
        inputSchema: z.object(connectionScope).strict(),
      },
      async (parsed) => client.botConnectionGet(parsed)
    ),
    makeTool(
      {
        name: "bot_connection_update",
        description: "Update a connection setting registration of a Bot Service.",
        method: "PATCH",
        path: `${BOTS_PATH}/{resourceName}/Connections/{connectionName}`,
        operationId: "BotConnection_Update",
        inputSchema: z.object(connectionScope).extend({ body: connectionBodySchema }).strict(),
      },
      async (parsed) => client.botConnectionUpdate(parsed, parsed.body as ConnectionSetting)
    ),
    makeTool(
      {
        name: "bot_connection_create",
        description: "Register a new auth connection setting for a Bot Service.",
        method: "PUT",
        path: `${BOTS_PATH}/{resourceName}/Connections/{connectionName}`,
        operationId: "BotConnection_Create",
        inputSchema: z.object(connectionScope).extend({ body: connectionBodySchema }).strict(),
      },
      async (parsed) => client.botConnectionCreate(parsed, parsed.body as ConnectionSetting)
    ),
    makeTool(
      {
        name: "bot_connection_list_with_secrets",
        description: "Read a connection setting including its client secret.",
        method: "POST",
        path: `${BOTS_PATH}/{resourceName}/Connections/{connectionName}/listWithSecrets`,
        operationId: "BotConnection_ListWithSecrets",
        inputSchema: z.object(connectionScope).strict(),
      },
      async (parsed) => client.botConnectionListWithSecrets(parsed)
    ),
    makeTool(
      {
        name: "channels_list_by_resource_group",
        description: "List the channel registrations of a Bot Service.",
        method: "GET",
        path: `${BOTS_PATH}/{resourceName}/channels`,
        operationId: "Channels_ListByResourceGroup",
        inputSchema: botScopeSchema,
      },
      async (parsed) => client.channelsListByResourceGroup(parsed)
    ),
    makeTool(
      {
        name: "channels_delete",
        description: "Delete a channel registration from a Bot Service.",
        method: "DELETE",
        path: `${BOTS_PATH}/{resourceName}/channels/{channelName}`,
        operationId: "Channels_Delete",
        inputSchema: z.object(channelScope).strict(),
      },
      async (parsed) => client.channelsDelete(parsed)
    ),
    makeTool(
      {
        name: "channels_get",
        description: "Get one channel registration of a Bot Service.",
        method: "GET",
        path: `${BOTS_PATH}/{resourceName}/channels/{channelName}`,
        operationId: "Channels_Get",
        inputSchema: z.object(channelScope).strict(),
      },
      async (parsed) => client.channelsGet(parsed)
    ),
    makeTool(
      {
        name: "channels_update",
        description: "Update a channel registration of a Bot Service.",
        method: "PATCH",
        path: `${BOTS_PATH}/{resourceName}/channels/{channelName}`,
        operationId: "Channels_Update",
        inputSchema: z.object(channelScope).extend({ body: channelBodySchema }).strict(),
      },
      async (parsed) => client.channelsUpdate(parsed, parsed.body as BotChannel)
    ),
    makeTool(
      {
        name: "channels_create",
        description: "Create a channel registration for a Bot Service.",
        method: "PUT",
        path: `${BOTS_PATH}/{resourceName}/channels/{channelName}`,
        operationId: "Channels_Create",
        inputSchema: z.object(channelScope).extend({ body: channelBodySchema }).strict(),
      },
      async (parsed) => client.channelsCreate(parsed, parsed.body as BotChannel)
    ),
    makeTool(
      {
        name: "channels_list_with_keys",
        description: "List a channel registration including its secret keys.",
        method: "POST",
        path: `${BOTS_PATH}/{resourceName}/channels/{channelName}/listChannelWithKeys`,
        operationId: "Channels_ListWithKeys",
        inputSchema: z.object(channelScope).strict(),
      },
      async (parsed) => client.channelsListWithKeys(parsed)
    ),
    makeTool(
      {
        name: "bot_connection_list_by_bot_service",
        description: "List every connection setting registered to a Bot Service.",
        method: "GET",
        path: `${BOTS_PATH}/{resourceName}/connections`,
        operationId: "BotConnection_ListByBotService",
        inputSchema: botScopeSchema,
      },
      async (parsed) => client.botConnectionListByBotService(parsed)
    ),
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
