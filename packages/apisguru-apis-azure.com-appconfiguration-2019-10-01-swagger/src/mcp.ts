import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiKey,
  type ApiKeyListResult,
  type CheckNameAvailabilityParameters,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure App Configuration management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-appconfiguration-2019-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const PROVIDER_BASE = "/providers/Microsoft.AppConfiguration";
const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.AppConfiguration";
const STORES_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores";
const STORE_BASE = `${STORES_BASE}/{configStoreName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Microsoft Azure subscription ID");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group to which the configuration store belongs");

const configStoreNameSchema = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .describe("The name of the configuration store");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-10-01)");

const skipTokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Skip token continuing a partially returned listing");

const providerOnlySchema = z
  .object({
    skipToken: skipTokenSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    skipToken: skipTokenSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    skipToken: skipTokenSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const storeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    configStoreName: configStoreNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const skuSchema = z
  .object({
    name: z.string().min(1).describe("The SKU name of the configuration store"),
  })
  .strict();

const userIdentitySchema = z
  .object({
    clientId: z.string().min(1).optional(),
    principalId: z.string().min(1).optional(),
  })
  .strict();

const identitySchema = z
  .object({
    principalId: z.string().min(1).optional(),
    tenantId: z.string().min(1).optional(),
    type: z
      .enum(["None", "SystemAssigned", "UserAssigned", "SystemAssigned, UserAssigned"])
      .optional()
      .describe("The type of managed identity used"),
    userAssignedIdentities: z.record(userIdentitySchema).optional(),
  })
  .strict();

const storePropertiesSchema = z
  .object({
    creationDate: z.string().min(1).optional(),
    endpoint: z.string().min(1).optional(),
    provisioningState: z
      .enum(["Creating", "Updating", "Deleting", "Succeeded", "Failed", "Canceled"])
      .optional(),
  })
  .strict();

const storeBodySchema = z
  .object({
    id: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
    type: z.string().min(1).optional(),
    location: z.string().min(1).describe("The location of the resource"),
    tags: z.record(z.string()).optional().describe("The tags of the resource"),
    sku: skuSchema,
    identity: identitySchema.optional(),
    properties: storePropertiesSchema.optional(),
  })
  .strict();

const updateBodySchema = z
  .object({
    identity: identitySchema.optional(),
    properties: z.object({}).strict().optional(),
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict();

const checkNameBodySchema = z
  .object({
    name: z.string().min(1).describe("The name to check for availability"),
    type: z
      .enum(["Microsoft.AppConfiguration/configurationStores"])
      .describe("The resource type to check for name availability"),
  })
  .strict();

const checkNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    parameters: checkNameBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createStoreSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    configStoreName: configStoreNameSchema,
    store: storeBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateStoreSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    configStoreName: configStoreNameSchema,
    parameters: updateBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listKeysSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    configStoreName: configStoreNameSchema,
    skipToken: skipTokenSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const regenerateKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    configStoreName: configStoreNameSchema,
    parameters: z
      .object({
        id: z.string().min(1).optional().describe("The id of the key to regenerate"),
      })
      .strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const listKeyValueSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    configStoreName: configStoreNameSchema,
    parameters: z
      .object({
        key: z.string().min(1).describe("The key to retrieve"),
        label: z.string().min(1).optional().describe("The label of the key"),
      })
      .strict(),
    apiVersion: apiVersionSchema,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists the operations available from the Microsoft.AppConfiguration provider.",
      method: "GET",
      path: `${PROVIDER_BASE}/operations`,
      operationId: "Operations_List",
      inputSchema: providerOnlySchema,
      handler: (input) =>
        run(providerOnlySchema, input, async (parsed): Promise<OperationDefinitionListResult> =>
          client.listOperations(parsed.skipToken, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "operations_check_name_availability",
      description: "Checks whether the configuration store name is available for use.",
      method: "POST",
      path: `${SUBSCRIPTION_BASE}/checkNameAvailability`,
      operationId: "Operations_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (parsed): Promise<NameAvailabilityStatus> => {
          const body: CheckNameAvailabilityParameters = parsed.parameters;
          return client.checkNameAvailability(body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "configuration_stores_list",
      description: "Lists the configuration stores for a given subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/configurationStores`,
      operationId: "ConfigurationStores_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ConfigurationStoreListResult> =>
          client.listConfigurationStores(parsed.skipToken, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "configuration_stores_list_by_resource_group",
      description: "Lists the configuration stores for a given resource group.",
      method: "GET",
      path: STORES_BASE,
      operationId: "ConfigurationStores_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<ConfigurationStoreListResult> =>
          client.listByResourceGroup(parsed.resourceGroupName, parsed.skipToken, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "configuration_stores_delete",
      description: "Deletes a configuration store (long running operation).",
      method: "DELETE",
      path: STORE_BASE,
      operationId: "ConfigurationStores_Delete",
      inputSchema: storeSchema,
      handler: (input) =>
        run(storeSchema, input, async (parsed): Promise<null> => {
          await client.deleteStore(
            { resourceGroupName: parsed.resourceGroupName, configStoreName: parsed.configStoreName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "configuration_stores_get",
      description: "Gets the properties of the specified configuration store.",
      method: "GET",
      path: STORE_BASE,
      operationId: "ConfigurationStores_Get",
      inputSchema: storeSchema,
      handler: (input) =>
        run(storeSchema, input, async (parsed): Promise<ConfigurationStore> =>
          client.getStore(
            { resourceGroupName: parsed.resourceGroupName, configStoreName: parsed.configStoreName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "configuration_stores_update",
      description: "Updates a configuration store with the specified parameters (long running operation).",
      method: "PATCH",
      path: STORE_BASE,
      operationId: "ConfigurationStores_Update",
      inputSchema: updateStoreSchema,
      handler: (input) =>
        run(updateStoreSchema, input, async (parsed): Promise<ConfigurationStore> => {
          const body: ConfigurationStoreUpdateParameters = parsed.parameters;
          return client.updateStore(
            { resourceGroupName: parsed.resourceGroupName, configStoreName: parsed.configStoreName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "configuration_stores_create",
      description: "Creates a configuration store with the specified parameters (long running operation).",
      method: "PUT",
      path: STORE_BASE,
      operationId: "ConfigurationStores_Create",
      inputSchema: createStoreSchema,
      handler: (input) =>
        run(createStoreSchema, input, async (parsed): Promise<ConfigurationStore> => {
          const body: ConfigurationStore = parsed.store;
          return client.createStore(
            { resourceGroupName: parsed.resourceGroupName, configStoreName: parsed.configStoreName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "configuration_stores_list_keys",
      description: "Lists the access keys for the specified configuration store.",
      method: "POST",
      path: `${STORE_BASE}/ListKeys`,
      operationId: "ConfigurationStores_ListKeys",
      inputSchema: listKeysSchema,
      handler: (input) =>
        run(listKeysSchema, input, async (parsed): Promise<ApiKeyListResult> =>
          client.listKeys(
            { resourceGroupName: parsed.resourceGroupName, configStoreName: parsed.configStoreName },
            parsed.skipToken,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "configuration_stores_regenerate_key",
      description: "Regenerates an access key for the specified configuration store.",
      method: "POST",
      path: `${STORE_BASE}/RegenerateKey`,
      operationId: "ConfigurationStores_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed): Promise<ApiKey> => {
          const body: RegenerateKeyParameters = parsed.parameters;
          return client.regenerateKey(
            { resourceGroupName: parsed.resourceGroupName, configStoreName: parsed.configStoreName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "configuration_stores_list_key_value",
      description: "Lists a configuration store key-value.",
      method: "POST",
      path: `${STORE_BASE}/listKeyValue`,
      operationId: "ConfigurationStores_ListKeyValue",
      inputSchema: listKeyValueSchema,
      handler: (input) =>
        run(listKeyValueSchema, input, async (parsed): Promise<KeyValue> => {
          const body: ListKeyValueParameters = parsed.parameters;
          return client.listKeyValue(
            { resourceGroupName: parsed.resourceGroupName, configStoreName: parsed.configStoreName },
            body,
            { apiVersion: parsed.apiVersion }
          );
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
