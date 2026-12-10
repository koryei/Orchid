import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiKey,
  type ApiKeyListResult,
  type CheckNameAvailabilityParameters,
  type ConfigurationStore,
  type ConfigurationStoreListResult,
  type ConfigurationStoreUpdateParameters,
  type KeyValue,
  type ListKeyValueParameters,
  type NameAvailabilityStatus,
  type OperationDefinitionListResult,
  type RegenerateKeyParameters,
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

/** Semantic MCP server exposing every operation of the App Configuration RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-appconfiguration-2019-02-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.AppConfiguration/operations";
const CHECK_NAME_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.AppConfiguration/checkNameAvailability";
const STORES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.AppConfiguration/configurationStores";
const GROUP_STORES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores";
const STORE_PATH = `${GROUP_STORES_PATH}/{configStoreName}`;
const LIST_KEYS_PATH = `${STORE_PATH}/ListKeys`;
const REGENERATE_KEY_PATH = `${STORE_PATH}/RegenerateKey`;
const LIST_KEY_VALUE_PATH = `${STORE_PATH}/listKeyValue`;

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-02-01-preview");

const skipToken = z
  .string()
  .optional()
  .describe("Continuation token from a previous response's nextLink");

const subscriptionId = z.string().min(1).describe("The Microsoft Azure subscription ID");

const resourceGroupName = z.string().min(1).describe("The name of the resource group");

const configStoreName = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9_-]*$/)
  .describe("The name of the configuration store");

const tags = z.record(z.string()).describe("The ARM resource tags");

const storeProperties = z
  .object({
    creationDate: z.string().optional().describe("The creation date of configuration store"),
    endpoint: z.string().optional().describe("The DNS endpoint where the configuration store API will be available"),
    provisioningState: z
      .enum(["Creating", "Updating", "Deleting", "Succeeded", "Failed", "Canceled"])
      .optional()
      .describe("The provisioning state of the configuration store"),
  })
  .strict();

const configurationStore = z
  .object({
    location: z.string().min(1).describe("The location of the resource"),
    tags: tags.optional(),
    properties: storeProperties.optional(),
  })
  .strict()
  .describe("The configuration store definition");

const configurationStoreUpdateParameters = z
  .object({
    tags: tags.optional(),
    properties: z.object({}).strict().optional(),
  })
  .strict()
  .describe("The parameters for updating a configuration store");

const operationsListSchema = z.object({ apiVersion, $skipToken: skipToken }).strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId,
    apiVersion,
    body: z
      .object({
        name: z.string().min(1).describe("The name to check for availability"),
        type: z
          .literal("Microsoft.AppConfiguration/configurationStores")
          .describe("The resource type to check for name availability"),
      })
      .strict(),
  })
  .strict();

const storesListSchema = z.object({ subscriptionId, apiVersion, $skipToken: skipToken }).strict();

const groupStoresListSchema = z
  .object({ subscriptionId, resourceGroupName, apiVersion, $skipToken: skipToken })
  .strict();

const storeSchema = z.object({ subscriptionId, resourceGroupName, configStoreName, apiVersion }).strict();

const createStoreSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    configStoreName,
    apiVersion,
    body: configurationStore,
  })
  .strict();

const updateStoreSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    configStoreName,
    apiVersion,
    body: configurationStoreUpdateParameters,
  })
  .strict();

const listKeysSchema = z
  .object({ subscriptionId, resourceGroupName, configStoreName, apiVersion, $skipToken: skipToken })
  .strict();

const regenerateKeySchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    configStoreName,
    apiVersion,
    body: z
      .object({ id: z.string().optional().describe("The id of the key to regenerate") })
      .strict(),
  })
  .strict();

const listKeyValueSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    configStoreName,
    apiVersion,
    body: z
      .object({
        key: z.string().min(1).describe("The key to retrieve"),
        label: z.string().optional().describe("The label of the key"),
      })
      .strict(),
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
      name: "operations_list",
      description: `Lists the operations available from the App Configuration provider (GET ${OPERATIONS_PATH}).`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (p): Promise<OperationDefinitionListResult> =>
          client.operationsList({ apiVersion: p.apiVersion, skipToken: p.$skipToken })
        ),
    },
    {
      name: "operations_check_name_availability",
      description: `Checks whether the configuration store name is available for use (POST ${CHECK_NAME_PATH}).`,
      method: "POST",
      path: CHECK_NAME_PATH,
      operationId: "Operations_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(checkNameAvailabilitySchema, input, async (p): Promise<NameAvailabilityStatus> =>
          client.operationsCheckNameAvailability({
            subscriptionId: p.subscriptionId,
            apiVersion: p.apiVersion,
            body: p.body as CheckNameAvailabilityParameters,
          })
        ),
    },
    {
      name: "configuration_stores_list",
      description: `Lists the configuration stores for a given subscription (GET ${STORES_PATH}).`,
      method: "GET",
      path: STORES_PATH,
      operationId: "ConfigurationStores_List",
      inputSchema: storesListSchema,
      handler: (input) =>
        run(storesListSchema, input, async (p): Promise<ConfigurationStoreListResult> =>
          client.configurationStoresList({
            subscriptionId: p.subscriptionId,
            apiVersion: p.apiVersion,
            skipToken: p.$skipToken,
          })
        ),
    },
    {
      name: "configuration_stores_list_by_resource_group",
      description: `Lists the configuration stores for a given resource group (GET ${GROUP_STORES_PATH}).`,
      method: "GET",
      path: GROUP_STORES_PATH,
      operationId: "ConfigurationStores_ListByResourceGroup",
      inputSchema: groupStoresListSchema,
      handler: (input) =>
        run(groupStoresListSchema, input, async (p): Promise<ConfigurationStoreListResult> =>
          client.configurationStoresListByResourceGroup({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            apiVersion: p.apiVersion,
            skipToken: p.$skipToken,
          })
        ),
    },
    {
      name: "configuration_stores_delete",
      description: `Deletes a configuration store (DELETE ${STORE_PATH}).`,
      method: "DELETE",
      path: STORE_PATH,
      operationId: "ConfigurationStores_Delete",
      inputSchema: storeSchema,
      handler: (input) =>
        run(storeSchema, input, async (p): Promise<undefined> =>
          client.configurationStoresDelete({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            configStoreName: p.configStoreName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "configuration_stores_get",
      description: `Gets the properties of the specified configuration store (GET ${STORE_PATH}).`,
      method: "GET",
      path: STORE_PATH,
      operationId: "ConfigurationStores_Get",
      inputSchema: storeSchema,
      handler: (input) =>
        run(storeSchema, input, async (p): Promise<ConfigurationStore> =>
          client.configurationStoresGet({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            configStoreName: p.configStoreName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "configuration_stores_update",
      description: `Updates a configuration store with the specified parameters (PATCH ${STORE_PATH}).`,
      method: "PATCH",
      path: STORE_PATH,
      operationId: "ConfigurationStores_Update",
      inputSchema: updateStoreSchema,
      handler: (input) =>
        run(updateStoreSchema, input, async (p): Promise<ConfigurationStore> =>
          client.configurationStoresUpdate({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            configStoreName: p.configStoreName,
            apiVersion: p.apiVersion,
            body: p.body as ConfigurationStoreUpdateParameters,
          })
        ),
    },
    {
      name: "configuration_stores_create",
      description: `Creates a configuration store with the specified parameters (PUT ${STORE_PATH}).`,
      method: "PUT",
      path: STORE_PATH,
      operationId: "ConfigurationStores_Create",
      inputSchema: createStoreSchema,
      handler: (input) =>
        run(createStoreSchema, input, async (p): Promise<ConfigurationStore> =>
          client.configurationStoresCreate({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            configStoreName: p.configStoreName,
            apiVersion: p.apiVersion,
            body: p.body as ConfigurationStore,
          })
        ),
    },
    {
      name: "configuration_stores_list_keys",
      description: `Lists the access keys for the specified configuration store (POST ${LIST_KEYS_PATH}).`,
      method: "POST",
      path: LIST_KEYS_PATH,
      operationId: "ConfigurationStores_ListKeys",
      inputSchema: listKeysSchema,
      handler: (input) =>
        run(listKeysSchema, input, async (p): Promise<ApiKeyListResult> =>
          client.configurationStoresListKeys({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            configStoreName: p.configStoreName,
            apiVersion: p.apiVersion,
            skipToken: p.$skipToken,
          })
        ),
    },
    {
      name: "configuration_stores_regenerate_key",
      description: `Regenerates an access key for the specified configuration store (POST ${REGENERATE_KEY_PATH}).`,
      method: "POST",
      path: REGENERATE_KEY_PATH,
      operationId: "ConfigurationStores_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (p): Promise<ApiKey> =>
          client.configurationStoresRegenerateKey({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            configStoreName: p.configStoreName,
            apiVersion: p.apiVersion,
            body: p.body as RegenerateKeyParameters,
          })
        ),
    },
    {
      name: "configuration_stores_list_key_value",
      description: `Lists a configuration store key-value (POST ${LIST_KEY_VALUE_PATH}).`,
      method: "POST",
      path: LIST_KEY_VALUE_PATH,
      operationId: "ConfigurationStores_ListKeyValue",
      inputSchema: listKeyValueSchema,
      handler: (input) =>
        run(listKeyValueSchema, input, async (p): Promise<KeyValue> =>
          client.configurationStoresListKeyValue({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            configStoreName: p.configStoreName,
            apiVersion: p.apiVersion,
            body: p.body as ListKeyValueParameters,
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
