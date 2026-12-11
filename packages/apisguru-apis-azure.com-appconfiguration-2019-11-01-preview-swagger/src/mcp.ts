import { z } from "zod";
import {
  AppConfigurationClient,
  ApiError,
  type ApiKey,
  type ApiKeyListResult,
  type ConfigurationStore,
  type ConfigurationStoreListResult,
  type KeyValue,
  type NameAvailabilityStatus,
  type OperationDefinitionListResult,
  type PrivateEndpointConnection,
  type PrivateEndpointConnectionListResult,
  type PrivateLinkResource,
  type PrivateLinkResourceListResult,
} from "./client";
import { assertSafeInput, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Azure App Configuration API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-appconfiguration-2019-11-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Reject control characters and path separators inside a path parameter. */
const pathSegmentError = "must not contain path separators or control characters";
const safeSegment = /^[^/\\\u0000-\u001f\u007f]+$/;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(safeSegment, `subscriptionId ${pathSegmentError}`)
  .describe("The Microsoft Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(safeSegment, `resourceGroupName ${pathSegmentError}`)
  .describe("The name of the resource group to which the configuration store belongs.");
const configStoreNameSchema = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9_-]*$/, "configStoreName must match ^[a-zA-Z0-9_-]*$")
  .describe("The name of the configuration store.");
const skipTokenSchema = z
  .string()
  .max(4096)
  .optional()
  .describe("Skip token used to continue retrieving items after a partial result.");
const privateEndpointConnectionNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(safeSegment, `privateEndpointConnectionName ${pathSegmentError}`)
  .describe("Private endpoint connection name.");
const groupNameSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(safeSegment, `groupName ${pathSegmentError}`)
  .describe("The name of the private link resource group.");

const keyVaultPropertiesSchema = z
  .object({
    identityClientId: z.string().optional().describe("The client id of the identity used to access key vault."),
    keyIdentifier: z.string().optional().describe("The URI of the key vault key used to encrypt data."),
  })
  .strict();

const encryptionPropertiesSchema = z
  .object({ keyVaultProperties: keyVaultPropertiesSchema.optional() })
  .strict();

const userIdentitySchema = z
  .object({
    clientId: z.string().optional().describe("The client ID of the user-assigned identity."),
    principalId: z.string().optional().describe("The principal ID of the user-assigned identity."),
  })
  .strict();

const resourceIdentitySchema = z
  .object({
    principalId: z.string().optional().describe("The principal id of the system-assigned identity."),
    tenantId: z.string().optional().describe("The tenant id associated with the resource identity."),
    type: z
      .enum(["None", "SystemAssigned", "UserAssigned", "SystemAssigned, UserAssigned"])
      .optional()
      .describe("The type of managed identity used."),
    userAssignedIdentities: z
      .record(userIdentitySchema)
      .optional()
      .describe("The user-assigned identities keyed by ARM resource id."),
  })
  .strict();

const skuSchema = z
  .object({ name: z.string().describe("The SKU name of the configuration store.") })
  .strict();

const configurationStorePropertiesSchema = z
  .object({
    creationDate: z.string().optional().describe("The creation date of the configuration store."),
    encryption: encryptionPropertiesSchema.optional(),
    endpoint: z.string().optional().describe("The DNS endpoint of the configuration store API."),
    provisioningState: z.string().optional().describe("The provisioning state of the configuration store."),
  })
  .strict();

const configurationStoreSchema = z
  .object({
    id: z.string().optional().describe("The resource ID."),
    location: z.string().describe("The location of the resource."),
    name: z.string().optional().describe("The name of the resource."),
    tags: z.record(z.string()).optional().describe("The tags of the resource."),
    type: z.string().optional().describe("The type of the resource."),
    identity: resourceIdentitySchema.optional(),
    properties: configurationStorePropertiesSchema.optional(),
    sku: skuSchema,
  })
  .strict();

const configurationStoreUpdateParametersSchema = z
  .object({
    identity: resourceIdentitySchema.optional(),
    properties: z.object({ encryption: encryptionPropertiesSchema.optional() }).strict().optional(),
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional().describe("The ARM resource tags."),
  })
  .strict();

const privateLinkServiceConnectionStateSchema = z
  .object({
    actionsRequired: z.enum(["None", "Recreate"]).optional(),
    description: z.string().optional().describe("The private link service connection description."),
    status: z.enum(["Pending", "Approved", "Rejected", "Disconnected"]).optional(),
  })
  .strict();

const privateEndpointConnectionSchema = z
  .object({
    id: z.string().optional().describe("The resource ID."),
    name: z.string().optional().describe("The name of the resource."),
    type: z.string().optional().describe("The type of the resource."),
    properties: z
      .object({
        privateEndpoint: z.object({ id: z.string().optional() }).strict().optional(),
        privateLinkServiceConnectionState: privateLinkServiceConnectionStateSchema,
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const storeScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    configStoreName: configStoreNameSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw, SECRET_PATTERNS);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Patterns that look like credentials and must never reach a tool result. */
const SECRET_PATTERNS: readonly string[] = [];

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  try {
    assertSafeInput(input);
  } catch (error) {
    return errorResult(error);
  }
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

const STORE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}";
const CONNECTION_PATH = `${STORE_PATH}/privateEndpointConnections/{privateEndpointConnectionName}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AppConfigurationClient): readonly McpTool[] {
  const listOperationsSchema = z.object({ skipToken: skipTokenSchema }).strict();
  const checkNameSchema = z
    .object({
      subscriptionId: subscriptionIdSchema,
      name: z.string().min(1).describe("The name to check for availability."),
      type: z
        .literal("Microsoft.AppConfiguration/configurationStores")
        .describe("The resource type to check for name availability."),
    })
    .strict();
  const listStoresSchema = z.object({ subscriptionId: subscriptionIdSchema, skipToken: skipTokenSchema }).strict();
  const listStoresByGroupSchema = z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      skipToken: skipTokenSchema,
    })
    .strict();
  const listKeysSchema = z.object({ ...storeScopeSchema.shape, skipToken: skipTokenSchema }).strict();
  const regenerateKeySchema = z
    .object({ ...storeScopeSchema.shape, id: z.string().optional().describe("The id of the key to regenerate.") })
    .strict();
  const listKeyValueSchema = z
    .object({
      ...storeScopeSchema.shape,
      key: z.string().min(1).describe("The key to retrieve."),
      label: z.string().optional().describe("The label of the key."),
    })
    .strict();
  const connectionScopeSchema = z
    .object({
      ...storeScopeSchema.shape,
      privateEndpointConnectionName: privateEndpointConnectionNameSchema,
    })
    .strict();
  const createConnectionSchema = z
    .object({ ...connectionScopeSchema.shape, body: privateEndpointConnectionSchema })
    .strict();
  const groupScopeSchema = z.object({ ...storeScopeSchema.shape, groupName: groupNameSchema }).strict();
  const updateStoreSchema = z
    .object({ ...storeScopeSchema.shape, body: configurationStoreUpdateParametersSchema })
    .strict();
  const createStoreSchema = z.object({ ...storeScopeSchema.shape, body: configurationStoreSchema }).strict();

  return [
    {
      name: "operations_list",
      description: "Lists the operations available from the Microsoft.AppConfiguration provider.",
      method: "GET",
      path: "/providers/Microsoft.AppConfiguration/operations",
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed): Promise<OperationDefinitionListResult> =>
          client.listOperations({ skipToken: parsed.skipToken })
        ),
    },
    {
      name: "operations_check_name_availability",
      description: "Checks whether the configuration store name is available for use.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AppConfiguration/checkNameAvailability",
      operationId: "Operations_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (parsed): Promise<NameAvailabilityStatus> =>
          client.checkNameAvailability(parsed.subscriptionId, { name: parsed.name, type: parsed.type })
        ),
    },
    {
      name: "configuration_stores_list",
      description: "Lists the configuration stores for a given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AppConfiguration/configurationStores",
      operationId: "ConfigurationStores_List",
      inputSchema: listStoresSchema,
      handler: (input) =>
        run(listStoresSchema, input, async (parsed): Promise<ConfigurationStoreListResult> =>
          client.listConfigurationStores(parsed.subscriptionId, { skipToken: parsed.skipToken })
        ),
    },
    {
      name: "configuration_stores_list_by_resource_group",
      description: "Lists the configuration stores for a given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores",
      operationId: "ConfigurationStores_ListByResourceGroup",
      inputSchema: listStoresByGroupSchema,
      handler: (input) =>
        run(listStoresByGroupSchema, input, async (parsed): Promise<ConfigurationStoreListResult> =>
          client.listConfigurationStoresByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, {
            skipToken: parsed.skipToken,
          })
        ),
    },
    {
      name: "configuration_stores_delete",
      description: "Deletes a configuration store.",
      method: "DELETE",
      path: STORE_PATH,
      operationId: "ConfigurationStores_Delete",
      inputSchema: storeScopeSchema,
      handler: (input) =>
        run(storeScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteConfigurationStore(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.configStoreName
          );
          return null;
        }),
    },
    {
      name: "configuration_stores_get",
      description: "Gets the properties of the specified configuration store.",
      method: "GET",
      path: STORE_PATH,
      operationId: "ConfigurationStores_Get",
      inputSchema: storeScopeSchema,
      handler: (input) =>
        run(storeScopeSchema, input, async (parsed): Promise<ConfigurationStore> =>
          client.getConfigurationStore(parsed.subscriptionId, parsed.resourceGroupName, parsed.configStoreName)
        ),
    },
    {
      name: "configuration_stores_update",
      description: "Updates a configuration store with the specified parameters.",
      method: "PATCH",
      path: STORE_PATH,
      operationId: "ConfigurationStores_Update",
      inputSchema: updateStoreSchema,
      handler: (input) =>
        run(updateStoreSchema, input, async (parsed): Promise<ConfigurationStore> =>
          client.updateConfigurationStore(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.configStoreName,
            parsed.body
          )
        ),
    },
    {
      name: "configuration_stores_create",
      description: "Creates a configuration store with the specified parameters.",
      method: "PUT",
      path: STORE_PATH,
      operationId: "ConfigurationStores_Create",
      inputSchema: createStoreSchema,
      handler: (input) =>
        run(createStoreSchema, input, async (parsed): Promise<ConfigurationStore> =>
          client.createConfigurationStore(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.configStoreName,
            parsed.body
          )
        ),
    },
    {
      name: "configuration_stores_list_keys",
      description: "Lists the access keys for the specified configuration store.",
      method: "POST",
      path: `${STORE_PATH}/ListKeys`,
      operationId: "ConfigurationStores_ListKeys",
      inputSchema: listKeysSchema,
      handler: (input) =>
        run(listKeysSchema, input, async (parsed): Promise<ApiKeyListResult> =>
          client.listKeys(parsed.subscriptionId, parsed.resourceGroupName, parsed.configStoreName, {
            skipToken: parsed.skipToken,
          })
        ),
    },
    {
      name: "configuration_stores_regenerate_key",
      description: "Regenerates an access key for the specified configuration store.",
      method: "POST",
      path: `${STORE_PATH}/RegenerateKey`,
      operationId: "ConfigurationStores_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (parsed): Promise<ApiKey> =>
          client.regenerateKey(parsed.subscriptionId, parsed.resourceGroupName, parsed.configStoreName, {
            id: parsed.id,
          })
        ),
    },
    {
      name: "configuration_stores_list_key_value",
      description: "Lists a configuration store key-value.",
      method: "POST",
      path: `${STORE_PATH}/listKeyValue`,
      operationId: "ConfigurationStores_ListKeyValue",
      inputSchema: listKeyValueSchema,
      handler: (input) =>
        run(listKeyValueSchema, input, async (parsed): Promise<KeyValue> =>
          client.listKeyValue(parsed.subscriptionId, parsed.resourceGroupName, parsed.configStoreName, {
            key: parsed.key,
            label: parsed.label,
          })
        ),
    },
    {
      name: "private_endpoint_connections_list_by_configuration_store",
      description: "Lists all private endpoint connections for a configuration store.",
      method: "GET",
      path: `${STORE_PATH}/privateEndpointConnections`,
      operationId: "PrivateEndpointConnections_ListByConfigurationStore",
      inputSchema: storeScopeSchema,
      handler: (input) =>
        run(storeScopeSchema, input, async (parsed): Promise<PrivateEndpointConnectionListResult> =>
          client.listPrivateEndpointConnections(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.configStoreName
          )
        ),
    },
    {
      name: "private_endpoint_connections_delete",
      description: "Deletes a private endpoint connection.",
      method: "DELETE",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_Delete",
      inputSchema: connectionScopeSchema,
      handler: (input) =>
        run(connectionScopeSchema, input, async (parsed): Promise<null> => {
          await client.deletePrivateEndpointConnection(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.configStoreName,
            parsed.privateEndpointConnectionName
          );
          return null;
        }),
    },
    {
      name: "private_endpoint_connections_get",
      description: "Gets the specified private endpoint connection associated with the configuration store.",
      method: "GET",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_Get",
      inputSchema: connectionScopeSchema,
      handler: (input) =>
        run(connectionScopeSchema, input, async (parsed): Promise<PrivateEndpointConnection> =>
          client.getPrivateEndpointConnection(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.configStoreName,
            parsed.privateEndpointConnectionName
          )
        ),
    },
    {
      name: "private_endpoint_connections_create_or_update",
      description: "Updates the state of the specified private endpoint connection.",
      method: "PUT",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_CreateOrUpdate",
      inputSchema: createConnectionSchema,
      handler: (input) =>
        run(createConnectionSchema, input, async (parsed): Promise<PrivateEndpointConnection> =>
          client.createOrUpdatePrivateEndpointConnection(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.configStoreName,
            parsed.privateEndpointConnectionName,
            parsed.body
          )
        ),
    },
    {
      name: "private_link_resources_list_by_configuration_store",
      description: "Gets the private link resources that need to be created for a configuration store.",
      method: "GET",
      path: `${STORE_PATH}/privateLinkResources`,
      operationId: "PrivateLinkResources_ListByConfigurationStore",
      inputSchema: storeScopeSchema,
      handler: (input) =>
        run(storeScopeSchema, input, async (parsed): Promise<PrivateLinkResourceListResult> =>
          client.listPrivateLinkResources(parsed.subscriptionId, parsed.resourceGroupName, parsed.configStoreName)
        ),
    },
    {
      name: "private_link_resources_get",
      description: "Gets a private link resource that needs to be created for a configuration store.",
      method: "GET",
      path: `${STORE_PATH}/privateLinkResources/{groupName}`,
      operationId: "PrivateLinkResources_Get",
      inputSchema: groupScopeSchema,
      handler: (input) =>
        run(groupScopeSchema, input, async (parsed): Promise<PrivateLinkResource> =>
          client.getPrivateLinkResource(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.configStoreName,
            parsed.groupName
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AppConfigurationClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AppConfigurationClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AppConfigurationClient());
