import { z } from "zod";
import {
  ApiError,
  EngagementFabricClient,
  type Account,
  type AccountList,
  type Channel,
  type ChannelList,
  type ChannelTypeDescriptionList,
  type CheckNameAvailabilityResult,
  type KeyDescription,
  type KeyDescriptionList,
  type OperationList,
  type SkuDescriptionList,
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

/** Semantic MCP server exposing every operation of EngagementFabric. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-engagementfabric-engagementfabric-2018-09-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.EngagementFabric/operations";
const SUBSCRIPTION_ACCOUNTS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.EngagementFabric/Accounts";
const SKUS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.EngagementFabric/skus";
const RESOURCE_GROUP_ACCOUNTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/Accounts";
const ACCOUNT_PATH = `${RESOURCE_GROUP_ACCOUNTS_PATH}/{accountName}`;
const CHANNEL_PATH = `${ACCOUNT_PATH}/Channels/{channelName}`;
const CHANNELS_PATH = `${ACCOUNT_PATH}/Channels`;
const LIST_CHANNEL_TYPES_PATH = `${ACCOUNT_PATH}/listChannelTypes`;
const LIST_KEYS_PATH = `${ACCOUNT_PATH}/listKeys`;
const REGENERATE_KEY_PATH = `${ACCOUNT_PATH}/regenerateKey`;
const CHECK_NAME_AVAILABILITY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EngagementFabric/checkNameAvailability";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-09-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription ID that uniquely identifies the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("Resource Group Name holding the EngagementFabric account");

const accountNameSchema = z
  .string()
  .min(1)
  .describe("EngagementFabric account name");

const channelNameSchema = z
  .string()
  .min(1)
  .describe("EngagementFabric channel name");

const keyRankSchema = z
  .enum(["PrimaryKey", "SecondaryKey"])
  .describe("The rank of the EngagementFabric account key");

const skuSchema = z
  .object({
    name: z.string().describe("The name of the SKU"),
    tier: z.string().optional().describe("The price tier of the SKU"),
  })
  .strict();

const accountSchema = z
  .object({
    location: z.string().describe("The location of the resource"),
    sku: skuSchema,
    tags: z.record(z.string()).optional().describe("The tags of the resource"),
  })
  .strict()
  .describe("The EngagementFabric account description");

const accountPatchSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("The tags of the resource"),
  })
  .strict()
  .describe("The account patch");

const channelPropertiesSchema = z
  .object({
    channelFunctions: z.array(z.string()).optional().describe("The functions to be enabled for the channel"),
    channelType: z.string().describe("The channel type"),
    credentials: z.record(z.string()).optional().describe("The channel credentials"),
  })
  .strict();

const channelSchema = z
  .object({
    properties: channelPropertiesSchema.optional(),
  })
  .strict()
  .describe("The EngagementFabric channel description");

const regenerateKeyParameterSchema = z
  .object({
    name: z.string().describe("The name of key to be regenerated"),
    rank: keyRankSchema,
  })
  .strict()
  .describe("Parameters specifying the key to be regenerated");

const checkNameAvailabilityParameterSchema = z
  .object({
    name: z.string().describe("The name to be checked"),
    type: z.string().describe("The fully qualified resource type for the name to be checked"),
  })
  .strict()
  .describe("Parameter describing the name to be checked");

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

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

const accountSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const channelSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    channelName: channelNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accountsUpdateSchema = accountSchemaInput.extend({ body: accountPatchSchema }).strict();
const accountsCreateOrUpdateSchema = accountSchemaInput.extend({ body: accountSchema }).strict();
const channelsCreateOrUpdateSchema = channelSchemaInput.extend({ body: channelSchema }).strict();
const accountsRegenerateKeySchema = accountSchemaInput
  .extend({ body: regenerateKeyParameterSchema })
  .strict();
const checkNameAvailabilitySchema = resourceGroupSchema
  .extend({ body: checkNameAvailabilityParameterSchema })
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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: EngagementFabricClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: `List operations of EngagementFabric resources (GET ${OPERATIONS_PATH}).`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationList> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "accounts_list",
      description: `List the EngagementFabric accounts in a subscription (GET ${SUBSCRIPTION_ACCOUNTS_PATH}).`,
      method: "GET",
      path: SUBSCRIPTION_ACCOUNTS_PATH,
      operationId: "Accounts_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<AccountList> =>
          client.accountsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "skus_list",
      description: `List available SKUs of the EngagementFabric resource (GET ${SKUS_PATH}).`,
      method: "GET",
      path: SKUS_PATH,
      operationId: "SKUs_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<SkuDescriptionList> =>
          client.skusList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_list_by_resource_group",
      description: `List EngagementFabric accounts in a resource group (GET ${RESOURCE_GROUP_ACCOUNTS_PATH}).`,
      method: "GET",
      path: RESOURCE_GROUP_ACCOUNTS_PATH,
      operationId: "Accounts_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<AccountList> =>
          client.accountsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_delete",
      description: `Delete an EngagementFabric account (DELETE ${ACCOUNT_PATH}).`,
      method: "DELETE",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Delete",
      inputSchema: accountSchemaInput,
      handler: (input) =>
        run(accountSchemaInput, input, async (parsed): Promise<void> =>
          client.accountsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_get",
      description: `Get an EngagementFabric account (GET ${ACCOUNT_PATH}).`,
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Get",
      inputSchema: accountSchemaInput,
      handler: (input) =>
        run(accountSchemaInput, input, async (parsed): Promise<Account> =>
          client.accountsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_update",
      description: `Update an EngagementFabric account (PATCH ${ACCOUNT_PATH}).`,
      method: "PATCH",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Update",
      inputSchema: accountsUpdateSchema,
      handler: (input) =>
        run(accountsUpdateSchema, input, async (parsed): Promise<Account> =>
          client.accountsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "accounts_create_or_update",
      description: `Create or update an EngagementFabric account (PUT ${ACCOUNT_PATH}).`,
      method: "PUT",
      path: ACCOUNT_PATH,
      operationId: "Accounts_CreateOrUpdate",
      inputSchema: accountsCreateOrUpdateSchema,
      handler: (input) =>
        run(accountsCreateOrUpdateSchema, input, async (parsed): Promise<Account> =>
          client.accountsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "channels_list_by_account",
      description: `List the EngagementFabric channels of an account (GET ${CHANNELS_PATH}).`,
      method: "GET",
      path: CHANNELS_PATH,
      operationId: "Channels_ListByAccount",
      inputSchema: accountSchemaInput,
      handler: (input) =>
        run(accountSchemaInput, input, async (parsed): Promise<ChannelList> =>
          client.channelsListByAccount({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "channels_delete",
      description: `Delete an EngagementFabric channel (DELETE ${CHANNEL_PATH}).`,
      method: "DELETE",
      path: CHANNEL_PATH,
      operationId: "Channels_Delete",
      inputSchema: channelSchemaInput,
      handler: (input) =>
        run(channelSchemaInput, input, async (parsed): Promise<void> =>
          client.channelsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            channelName: parsed.channelName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "channels_get",
      description: `Get an EngagementFabric channel (GET ${CHANNEL_PATH}).`,
      method: "GET",
      path: CHANNEL_PATH,
      operationId: "Channels_Get",
      inputSchema: channelSchemaInput,
      handler: (input) =>
        run(channelSchemaInput, input, async (parsed): Promise<Channel> =>
          client.channelsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            channelName: parsed.channelName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "channels_create_or_update",
      description: `Create or update an EngagementFabric channel (PUT ${CHANNEL_PATH}).`,
      method: "PUT",
      path: CHANNEL_PATH,
      operationId: "Channels_CreateOrUpdate",
      inputSchema: channelsCreateOrUpdateSchema,
      handler: (input) =>
        run(channelsCreateOrUpdateSchema, input, async (parsed): Promise<Channel> =>
          client.channelsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            channelName: parsed.channelName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "accounts_list_channel_types",
      description: `List available EngagementFabric channel types and functions (POST ${LIST_CHANNEL_TYPES_PATH}).`,
      method: "POST",
      path: LIST_CHANNEL_TYPES_PATH,
      operationId: "Accounts_ListChannelTypes",
      inputSchema: accountSchemaInput,
      handler: (input) =>
        run(accountSchemaInput, input, async (parsed): Promise<ChannelTypeDescriptionList> =>
          client.accountsListChannelTypes({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_list_keys",
      description: `List the keys of an EngagementFabric account (POST ${LIST_KEYS_PATH}).`,
      method: "POST",
      path: LIST_KEYS_PATH,
      operationId: "Accounts_ListKeys",
      inputSchema: accountSchemaInput,
      handler: (input) =>
        run(accountSchemaInput, input, async (parsed): Promise<KeyDescriptionList> =>
          client.accountsListKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_regenerate_key",
      description: `Regenerate a key of an EngagementFabric account (POST ${REGENERATE_KEY_PATH}).`,
      method: "POST",
      path: REGENERATE_KEY_PATH,
      operationId: "Accounts_RegenerateKey",
      inputSchema: accountsRegenerateKeySchema,
      handler: (input) =>
        run(accountsRegenerateKeySchema, input, async (parsed): Promise<KeyDescription> =>
          client.accountsRegenerateKey({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "check_name_availability",
      description: `Check availability of an EngagementFabric resource name (POST ${CHECK_NAME_AVAILABILITY_PATH}).`,
      method: "POST",
      path: CHECK_NAME_AVAILABILITY_PATH,
      operationId: "CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(checkNameAvailabilitySchema, input, async (parsed): Promise<CheckNameAvailabilityResult> =>
          client.checkNameAvailability({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: EngagementFabricClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new EngagementFabricClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new EngagementFabricClient());
