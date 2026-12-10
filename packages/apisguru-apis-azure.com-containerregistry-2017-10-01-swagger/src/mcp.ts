import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CallbackConfig,
  type ClientOptions,
  type EventInfo,
  type EventListResult,
  type OperationListResult,
  type Registry,
  type RegistryListCredentialsResult,
  type RegistryListResult,
  type RegistryNameStatus,
  type RegistryPolicies,
  type RegistryUsageListResult,
  type Replication,
  type ReplicationListResult,
  type Webhook,
  type WebhookListResult,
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

/** Semantic MCP server exposing every operation of the Container Registry API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerregistry-2017-10-01-swagger";
const SERVER_VERSION = "0.0.1";
const REGISTRY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries/{registryName}";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription when omitted");
const resourceGroupName = z.string().min(1).max(90).describe("The name of the resource group to which the registry belongs");
const registryName = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9]*$/)
  .describe("The name of the container registry");
const replicationName = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9]*$/)
  .describe("The name of the replication");
const webhookName = z
  .string()
  .min(5)
  .max(50)
  .regex(/^[a-zA-Z0-9]*$/)
  .describe("The name of the webhook");

const registryScope = z.object({ resourceGroupName, registryName, subscriptionId }).strict();

const webhookScope = z.object({ resourceGroupName, registryName, webhookName, subscriptionId }).strict();

const replicationScope = z.object({ resourceGroupName, registryName, replicationName, subscriptionId }).strict();

const tags = z.record(z.string()).optional().describe("The tags of the resource");
const customHeaders = z
  .record(z.string())
  .optional()
  .describe("Custom headers that will be added to the webhook notifications");
const webhookActions = z
  .array(z.enum(["push", "delete", "quarantine", "chart_push", "chart_delete"]))
  .describe("The list of actions that trigger the webhook to post notifications");
const webhookStatus = z.enum(["enabled", "disabled"]).optional().describe("The status of the webhook");
const skuSchema = z
  .object({
    name: z.enum(["Classic", "Basic", "Standard", "Premium"]).describe("The SKU name of the container registry"),
    tier: z.enum(["Classic", "Basic", "Standard", "Premium"]).optional().describe("The SKU tier"),
  })
  .strict();

const networkRuleSetSchema = z
  .object({
    defaultAction: z.enum(["Allow", "Deny"]).describe("The default action of allow or deny"),
    ipRules: z
      .array(z.object({ action: z.enum(["Allow"]).optional(), value: z.string() }).strict())
      .optional()
      .describe("The IP ACL rules"),
    virtualNetworkRules: z
      .array(z.object({ action: z.enum(["Allow"]).optional(), id: z.string() }).strict())
      .optional()
      .describe("The virtual network rules"),
  })
  .strict();

const storageAccountSchema = z.object({ id: z.string() }).strict();

const operationsSchema = z.object({}).strict();

const checkNameSchema = z
  .object({
    subscriptionId,
    name: z
      .string()
      .min(5)
      .max(50)
      .regex(/^[a-zA-Z0-9]*$/)
      .describe("The name of the container registry"),
    type: z
      .literal("Microsoft.ContainerRegistry/registries")
      .describe("The resource type of the container registry"),
  })
  .strict();

const listBySubscriptionSchema = z.object({ subscriptionId }).strict();

const listByResourceGroupSchema = z.object({ resourceGroupName, subscriptionId }).strict();

const createRegistrySchema = z
  .object({
    resourceGroupName,
    registryName,
    subscriptionId,
    sku: skuSchema.describe("The SKU of the container registry"),
    location: z.string().describe("The location of the resource"),
    tags,
    properties: z
      .object({
        adminUserEnabled: z.boolean().optional(),
        networkRuleSet: networkRuleSetSchema.optional(),
        storageAccount: storageAccountSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const updateRegistrySchema = z
  .object({
    resourceGroupName,
    registryName,
    subscriptionId,
    sku: skuSchema.optional(),
    tags,
    properties: z
      .object({
        adminUserEnabled: z.boolean().optional(),
        networkRuleSet: networkRuleSetSchema.optional(),
        storageAccount: storageAccountSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const importImageSchema = z
  .object({
    resourceGroupName,
    registryName,
    subscriptionId,
    mode: z.enum(["NoForce", "Force"]).optional().describe("Whether existing target tags are overwritten"),
    source: z
      .object({
        sourceImage: z.string().describe("Repository, tag or digest of the source image"),
        registryUri: z.string().optional(),
        resourceId: z.string().optional(),
        credentials: z.object({ username: z.string().optional(), password: z.string() }).strict().optional(),
      })
      .strict(),
    targetTags: z.array(z.string()).optional().describe("List of strings of the form repo[:tag]"),
    untaggedTargetRepositories: z.array(z.string()).optional().describe("Repositories for a manifest only copy"),
  })
  .strict();

const regenerateCredentialSchema = z
  .object({
    resourceGroupName,
    registryName,
    subscriptionId,
    name: z.enum(["password", "password2"]).describe("The password to regenerate"),
  })
  .strict();

const policySchema = z.object({ status: z.enum(["enabled", "disabled"]).optional() }).strict();

const updatePoliciesSchema = z
  .object({
    resourceGroupName,
    registryName,
    subscriptionId,
    quarantinePolicy: policySchema.optional(),
    trustPolicy: z
      .object({ status: z.enum(["enabled", "disabled"]).optional(), type: z.enum(["Notary"]).optional() })
      .strict()
      .optional(),
  })
  .strict();

const createReplicationSchema = z
  .object({
    resourceGroupName,
    registryName,
    replicationName,
    subscriptionId,
    location: z.string().describe("The location of the resource"),
    tags,
  })
  .strict();

const updateReplicationSchema = z
  .object({ resourceGroupName, registryName, replicationName, subscriptionId, tags })
  .strict();

const createWebhookSchema = z
  .object({
    resourceGroupName,
    registryName,
    webhookName,
    subscriptionId,
    location: z.string().describe("The location of the webhook"),
    tags,
    properties: z
      .object({
        actions: webhookActions,
        customHeaders,
        scope: z.string().optional().describe("The scope of repositories where the event can be triggered"),
        serviceUri: z.string().describe("The service URI for the webhook to post notifications"),
        status: webhookStatus,
      })
      .strict(),
  })
  .strict();

const updateWebhookSchema = z
  .object({
    resourceGroupName,
    registryName,
    webhookName,
    subscriptionId,
    tags,
    properties: z
      .object({
        actions: webhookActions.optional(),
        customHeaders,
        scope: z.string().optional(),
        serviceUri: z.string().optional(),
        status: webhookStatus,
      })
      .strict()
      .optional(),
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
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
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

const deletedResult = async (operation: Promise<void>): Promise<{ deleted: true }> => {
  await operation;
  return { deleted: true };
};

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Azure Container Registry REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.ContainerRegistry/operations",
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "registries_check_name_availability",
      description: "Checks whether the container registry name is available for use.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/checkNameAvailability",
      operationId: "Registries_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (parsed): Promise<RegistryNameStatus> =>
          client.checkNameAvailability({ name: parsed.name, type: parsed.type }, parsed.subscriptionId)
        ),
    },
    {
      name: "registries_list",
      description: "Lists all the container registries under the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerRegistry/registries",
      operationId: "Registries_List",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(listBySubscriptionSchema, input, async (parsed): Promise<RegistryListResult> =>
          client.listRegistries(parsed.subscriptionId)
        ),
    },
    {
      name: "registries_list_by_resource_group",
      description: "Lists all the container registries under the specified resource group.",
      method: "GET",
      path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerRegistry/registries`,
      operationId: "Registries_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed): Promise<RegistryListResult> =>
          client.listRegistriesByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "registries_delete",
      description: "Deletes a container registry.",
      method: "DELETE",
      path: REGISTRY_PATH,
      operationId: "Registries_Delete",
      inputSchema: registryScope,
      handler: (input) =>
        run(registryScope, input, async (parsed): Promise<{ deleted: true }> =>
          deletedResult(client.deleteRegistry(parsed.resourceGroupName, parsed.registryName, parsed.subscriptionId))
        ),
    },
    {
      name: "registries_get",
      description: "Gets the properties of the specified container registry.",
      method: "GET",
      path: REGISTRY_PATH,
      operationId: "Registries_Get",
      inputSchema: registryScope,
      handler: (input) =>
        run(registryScope, input, async (parsed): Promise<Registry> =>
          client.getRegistry(parsed.resourceGroupName, parsed.registryName, parsed.subscriptionId)
        ),
    },
    {
      name: "registries_update",
      description: "Updates a container registry with the specified parameters.",
      method: "PATCH",
      path: REGISTRY_PATH,
      operationId: "Registries_Update",
      inputSchema: updateRegistrySchema,
      handler: (input) =>
        run(updateRegistrySchema, input, async (parsed): Promise<Registry> =>
          client.updateRegistry(
            parsed.resourceGroupName,
            parsed.registryName,
            { sku: parsed.sku, tags: parsed.tags, properties: parsed.properties },
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "registries_create",
      description: "Creates a container registry with the specified parameters.",
      method: "PUT",
      path: REGISTRY_PATH,
      operationId: "Registries_Create",
      inputSchema: createRegistrySchema,
      handler: (input) =>
        run(createRegistrySchema, input, async (parsed): Promise<Registry> =>
          client.createRegistry(
            parsed.resourceGroupName,
            parsed.registryName,
            {
              sku: parsed.sku,
              location: parsed.location,
              tags: parsed.tags,
              properties: parsed.properties,
            },
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "registries_import_image",
      description: "Copies an image to this container registry from the specified container registry.",
      method: "POST",
      path: `${REGISTRY_PATH}/importImage`,
      operationId: "Registries_ImportImage",
      inputSchema: importImageSchema,
      handler: (input) =>
        run(importImageSchema, input, async (parsed): Promise<{ imported: true }> => {
          await client.importImage(
            parsed.resourceGroupName,
            parsed.registryName,
            {
              mode: parsed.mode,
              source: parsed.source,
              targetTags: parsed.targetTags,
              untaggedTargetRepositories: parsed.untaggedTargetRepositories,
            },
            parsed.subscriptionId
          );
          return { imported: true };
        }),
    },
    {
      name: "registries_list_credentials",
      description: "Lists the login credentials for the specified container registry.",
      method: "POST",
      path: `${REGISTRY_PATH}/listCredentials`,
      operationId: "Registries_ListCredentials",
      inputSchema: registryScope,
      handler: (input) =>
        run(registryScope, input, async (parsed): Promise<RegistryListCredentialsResult> =>
          client.listCredentials(parsed.resourceGroupName, parsed.registryName, parsed.subscriptionId)
        ),
    },
    {
      name: "registries_list_policies",
      description: "Lists the policies for the specified container registry.",
      method: "GET",
      path: `${REGISTRY_PATH}/listPolicies`,
      operationId: "Registries_ListPolicies",
      inputSchema: registryScope,
      handler: (input) =>
        run(registryScope, input, async (parsed): Promise<RegistryPolicies> =>
          client.listPolicies(parsed.resourceGroupName, parsed.registryName, parsed.subscriptionId)
        ),
    },
    {
      name: "registries_list_usages",
      description: "Gets the quota usages for the specified container registry.",
      method: "GET",
      path: `${REGISTRY_PATH}/listUsages`,
      operationId: "Registries_ListUsages",
      inputSchema: registryScope,
      handler: (input) =>
        run(registryScope, input, async (parsed): Promise<RegistryUsageListResult> =>
          client.listUsages(parsed.resourceGroupName, parsed.registryName, parsed.subscriptionId)
        ),
    },
    {
      name: "registries_regenerate_credential",
      description: "Regenerates one of the login credentials for the specified container registry.",
      method: "POST",
      path: `${REGISTRY_PATH}/regenerateCredential`,
      operationId: "Registries_RegenerateCredential",
      inputSchema: regenerateCredentialSchema,
      handler: (input) =>
        run(regenerateCredentialSchema, input, async (parsed): Promise<RegistryListCredentialsResult> =>
          client.regenerateCredential(
            parsed.resourceGroupName,
            parsed.registryName,
            { name: parsed.name },
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "replications_list",
      description: "Lists all the replications for the specified container registry.",
      method: "GET",
      path: `${REGISTRY_PATH}/replications`,
      operationId: "Replications_List",
      inputSchema: registryScope,
      handler: (input) =>
        run(registryScope, input, async (parsed): Promise<ReplicationListResult> =>
          client.listReplications(parsed.resourceGroupName, parsed.registryName, parsed.subscriptionId)
        ),
    },
    {
      name: "replications_delete",
      description: "Deletes a replication from a container registry.",
      method: "DELETE",
      path: `${REGISTRY_PATH}/replications/{replicationName}`,
      operationId: "Replications_Delete",
      inputSchema: replicationScope,
      handler: (input) =>
        run(replicationScope, input, async (parsed): Promise<{ deleted: true }> =>
          deletedResult(
            client.deleteReplication(
              parsed.resourceGroupName,
              parsed.registryName,
              parsed.replicationName,
              parsed.subscriptionId
            )
          )
        ),
    },
    {
      name: "replications_get",
      description: "Gets the properties of the specified replication.",
      method: "GET",
      path: `${REGISTRY_PATH}/replications/{replicationName}`,
      operationId: "Replications_Get",
      inputSchema: replicationScope,
      handler: (input) =>
        run(replicationScope, input, async (parsed): Promise<Replication> =>
          client.getReplication(
            parsed.resourceGroupName,
            parsed.registryName,
            parsed.replicationName,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "replications_update",
      description: "Updates a replication for a container registry with the specified parameters.",
      method: "PATCH",
      path: `${REGISTRY_PATH}/replications/{replicationName}`,
      operationId: "Replications_Update",
      inputSchema: updateReplicationSchema,
      handler: (input) =>
        run(updateReplicationSchema, input, async (parsed): Promise<Replication> =>
          client.updateReplication(
            parsed.resourceGroupName,
            parsed.registryName,
            parsed.replicationName,
            { tags: parsed.tags },
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "replications_create",
      description: "Creates a replication for a container registry with the specified parameters.",
      method: "PUT",
      path: `${REGISTRY_PATH}/replications/{replicationName}`,
      operationId: "Replications_Create",
      inputSchema: createReplicationSchema,
      handler: (input) =>
        run(createReplicationSchema, input, async (parsed): Promise<Replication> =>
          client.createReplication(
            parsed.resourceGroupName,
            parsed.registryName,
            parsed.replicationName,
            { location: parsed.location, tags: parsed.tags },
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "registries_update_policies",
      description: "Updates the policies for the specified container registry.",
      method: "POST",
      path: `${REGISTRY_PATH}/updatePolicies`,
      operationId: "Registries_UpdatePolicies",
      inputSchema: updatePoliciesSchema,
      handler: (input) =>
        run(updatePoliciesSchema, input, async (parsed): Promise<RegistryPolicies> =>
          client.updatePolicies(
            parsed.resourceGroupName,
            parsed.registryName,
            { quarantinePolicy: parsed.quarantinePolicy, trustPolicy: parsed.trustPolicy },
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "webhooks_list",
      description: "Lists all the webhooks for the specified container registry.",
      method: "GET",
      path: `${REGISTRY_PATH}/webhooks`,
      operationId: "Webhooks_List",
      inputSchema: registryScope,
      handler: (input) =>
        run(registryScope, input, async (parsed): Promise<WebhookListResult> =>
          client.listWebhooks(parsed.resourceGroupName, parsed.registryName, parsed.subscriptionId)
        ),
    },
    {
      name: "webhooks_delete",
      description: "Deletes a webhook from a container registry.",
      method: "DELETE",
      path: `${REGISTRY_PATH}/webhooks/{webhookName}`,
      operationId: "Webhooks_Delete",
      inputSchema: webhookScope,
      handler: (input) =>
        run(webhookScope, input, async (parsed): Promise<{ deleted: true }> =>
          deletedResult(
            client.deleteWebhook(parsed.resourceGroupName, parsed.registryName, parsed.webhookName, parsed.subscriptionId)
          )
        ),
    },
    {
      name: "webhooks_get",
      description: "Gets the properties of the specified webhook.",
      method: "GET",
      path: `${REGISTRY_PATH}/webhooks/{webhookName}`,
      operationId: "Webhooks_Get",
      inputSchema: webhookScope,
      handler: (input) =>
        run(webhookScope, input, async (parsed): Promise<Webhook> =>
          client.getWebhook(parsed.resourceGroupName, parsed.registryName, parsed.webhookName, parsed.subscriptionId)
        ),
    },
    {
      name: "webhooks_update",
      description: "Updates a webhook with the specified parameters.",
      method: "PATCH",
      path: `${REGISTRY_PATH}/webhooks/{webhookName}`,
      operationId: "Webhooks_Update",
      inputSchema: updateWebhookSchema,
      handler: (input) =>
        run(updateWebhookSchema, input, async (parsed): Promise<Webhook> =>
          client.updateWebhook(
            parsed.resourceGroupName,
            parsed.registryName,
            parsed.webhookName,
            { tags: parsed.tags, properties: parsed.properties },
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "webhooks_create",
      description: "Creates a webhook for a container registry with the specified parameters.",
      method: "PUT",
      path: `${REGISTRY_PATH}/webhooks/{webhookName}`,
      operationId: "Webhooks_Create",
      inputSchema: createWebhookSchema,
      handler: (input) =>
        run(createWebhookSchema, input, async (parsed): Promise<Webhook> =>
          client.createWebhook(
            parsed.resourceGroupName,
            parsed.registryName,
            parsed.webhookName,
            { location: parsed.location, tags: parsed.tags, properties: parsed.properties },
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "webhooks_get_callback_config",
      description: "Gets the configuration of service URI and custom headers for the webhook.",
      method: "POST",
      path: `${REGISTRY_PATH}/webhooks/{webhookName}/getCallbackConfig`,
      operationId: "Webhooks_GetCallbackConfig",
      inputSchema: webhookScope,
      handler: (input) =>
        run(webhookScope, input, async (parsed): Promise<CallbackConfig> =>
          client.getCallbackConfig(
            parsed.resourceGroupName,
            parsed.registryName,
            parsed.webhookName,
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "webhooks_list_events",
      description: "Lists recent events for the specified webhook.",
      method: "POST",
      path: `${REGISTRY_PATH}/webhooks/{webhookName}/listEvents`,
      operationId: "Webhooks_ListEvents",
      inputSchema: webhookScope,
      handler: (input) =>
        run(webhookScope, input, async (parsed): Promise<EventListResult> =>
          client.listEvents(parsed.resourceGroupName, parsed.registryName, parsed.webhookName, parsed.subscriptionId)
        ),
    },
    {
      name: "webhooks_ping",
      description: "Triggers a ping event to be sent to the webhook.",
      method: "POST",
      path: `${REGISTRY_PATH}/webhooks/{webhookName}/ping`,
      operationId: "Webhooks_Ping",
      inputSchema: webhookScope,
      handler: (input) =>
        run(webhookScope, input, async (parsed): Promise<EventInfo> =>
          client.pingWebhook(parsed.resourceGroupName, parsed.registryName, parsed.webhookName, parsed.subscriptionId)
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
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
