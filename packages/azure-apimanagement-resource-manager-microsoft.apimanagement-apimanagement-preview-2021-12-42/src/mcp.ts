import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the API Management ARM API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-42";
const SERVER_VERSION = "2021-12-01-preview";

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const emptySchema = z.object({}).strict();

const serviceRefSchema = z
  .object({
    resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
    serviceName: z.string().min(1).describe("API Management service name"),
  })
  .strict();

const subscriptionRefSchema = z
  .object({
    subscriptionId: z.string().min(1).optional().describe("Azure subscription id overriding the client default"),
  })
  .strict();

const resourceGroupRefSchema = z
  .object({
    resourceGroupName: z.string().min(1).describe("Resource group to list"),
    subscriptionId: z.string().min(1).optional().describe("Azure subscription id"),
  })
  .strict();

const backupRestoreSchema = serviceRefSchema
  .extend({
    storageAccount: z.string().min(1).describe("Azure storage account holding the backup"),
    containerName: z.string().min(1).describe("Blob container holding the backup"),
    backupName: z.string().min(1).describe("Backup blob name"),
    accessType: z
      .enum(["AccessKey", "SystemAssignedManagedIdentity", "UserAssignedManagedIdentity"])
      .optional()
      .describe("Storage access type"),
    accessKey: z.string().min(1).optional().describe("Storage account access key"),
    clientId: z.string().min(1).optional().describe("User assigned managed identity client id"),
  })
  .strict();

const serviceResourceSchema = z
  .object({
    location: z.string().min(1).describe("Azure region"),
    tags: z.record(z.string()).optional().describe("ARM resource tags"),
    sku: z
      .object({ name: z.string().min(1), capacity: z.number().int().min(0) })
      .strict()
      .describe("Service SKU"),
    properties: z
      .object({
        publisherEmail: z.string().min(1).optional(),
        publisherName: z.string().min(1).optional(),
        virtualNetworkType: z.enum(["None", "External", "Internal"]).optional(),
        publicNetworkAccess: z.enum(["Enabled", "Disabled"]).optional(),
        customProperties: z.record(z.string()).optional(),
      })
      .strict()
      .optional()
      .describe("Service properties"),
    zones: z.array(z.string()).optional().describe("Availability zones"),
  })
  .strict();

const createOrUpdateSchema = serviceRefSchema
  .extend({
    body: serviceResourceSchema,
  })
  .strict();

const updateSchema = serviceRefSchema
  .extend({
    body: z
      .object({
        tags: z.record(z.string()).optional(),
        sku: z.object({ name: z.string().min(1), capacity: z.number().int().min(0) }).strict().optional(),
        properties: z
          .object({
            publisherEmail: z.string().min(1).optional(),
            publisherName: z.string().min(1).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .describe("Patch payload applied to the service"),
  })
  .strict();

const checkNameSchema = z
  .object({
    name: z.string().min(1).describe("Service name to validate"),
    subscriptionId: z.string().min(1).optional().describe("Azure subscription id"),
  })
  .strict();

const applyNetworkSchema = serviceRefSchema
  .extend({
    location: z.string().min(1).optional().describe("Region to update for a multi-region service"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
      name: "api_management_operations_list",
      description: "Lists all REST API operations of the Microsoft.ApiManagement provider.",
      method: "GET",
      path: "/providers/Microsoft.ApiManagement/operations",
      operationId: "ApiManagementOperations_List",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listOperations()),
    },
    {
      name: "api_management_service_skus_list",
      description: "Gets every SKU available for a given API Management service.",
      method: "GET",
      path: `${SERVICE_PREFIX}/skus`,
      operationId: "ApiManagementServiceSkus_ListAvailableServiceSkus",
      inputSchema: serviceRefSchema,
      handler: (input) =>
        run(serviceRefSchema, input, async (parsed) =>
          client.listAvailableServiceSkus(parsed.resourceGroupName, parsed.serviceName)
        ),
    },
    {
      name: "api_management_service_restore",
      description: "Restores an API Management service from a backup blob.",
      method: "POST",
      path: `${SERVICE_PREFIX}/restore`,
      operationId: "ApiManagementService_Restore",
      inputSchema: backupRestoreSchema,
      handler: (input) =>
        run(backupRestoreSchema, input, async (parsed) =>
          client.restore(parsed.resourceGroupName, parsed.serviceName, {
            storageAccount: parsed.storageAccount,
            containerName: parsed.containerName,
            backupName: parsed.backupName,
            accessType: parsed.accessType,
            accessKey: parsed.accessKey,
            clientId: parsed.clientId,
          })
        ),
    },
    {
      name: "api_management_service_backup",
      description: "Creates a backup of an API Management service in the given storage account.",
      method: "POST",
      path: `${SERVICE_PREFIX}/backup`,
      operationId: "ApiManagementService_Backup",
      inputSchema: backupRestoreSchema,
      handler: (input) =>
        run(backupRestoreSchema, input, async (parsed) =>
          client.backup(parsed.resourceGroupName, parsed.serviceName, {
            storageAccount: parsed.storageAccount,
            containerName: parsed.containerName,
            backupName: parsed.backupName,
            accessType: parsed.accessType,
            accessKey: parsed.accessKey,
            clientId: parsed.clientId,
          })
        ),
    },
    {
      name: "api_management_service_create_or_update",
      description: "Creates or updates an API Management service.",
      method: "PUT",
      path: SERVICE_PREFIX,
      operationId: "ApiManagementService_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed) =>
          client.createOrUpdate(parsed.resourceGroupName, parsed.serviceName, parsed.body)
        ),
    },
    {
      name: "api_management_service_update",
      description: "Updates an existing API Management service.",
      method: "PATCH",
      path: SERVICE_PREFIX,
      operationId: "ApiManagementService_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.update(parsed.resourceGroupName, parsed.serviceName, parsed.body)
        ),
    },
    {
      name: "api_management_service_get",
      description: "Gets an API Management service resource description.",
      method: "GET",
      path: SERVICE_PREFIX,
      operationId: "ApiManagementService_Get",
      inputSchema: serviceRefSchema,
      handler: (input) =>
        run(serviceRefSchema, input, async (parsed) => client.get(parsed.resourceGroupName, parsed.serviceName)),
    },
    {
      name: "api_management_service_delete",
      description: "Deletes an existing API Management service.",
      method: "DELETE",
      path: SERVICE_PREFIX,
      operationId: "ApiManagementService_Delete",
      inputSchema: serviceRefSchema,
      handler: (input) =>
        run(serviceRefSchema, input, async (parsed) => client.remove(parsed.resourceGroupName, parsed.serviceName)),
    },
    {
      name: "api_management_service_list_by_resource_group",
      description: "Lists every API Management service within a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service",
      operationId: "ApiManagementService_ListByResourceGroup",
      inputSchema: resourceGroupRefSchema,
      handler: (input) =>
        run(resourceGroupRefSchema, input, async (parsed) =>
          client.listByResourceGroup(parsed.resourceGroupName, { subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "api_management_service_list",
      description: "Lists all API Management services within an Azure subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service",
      operationId: "ApiManagementService_List",
      inputSchema: subscriptionRefSchema,
      handler: (input) =>
        run(subscriptionRefSchema, input, async (parsed) => client.list({ subscriptionId: parsed.subscriptionId })),
    },
    {
      name: "api_management_service_get_sso_token",
      description: "Gets the Single-Sign-On token for the API Management service, valid for 5 minutes.",
      method: "POST",
      path: `${SERVICE_PREFIX}/getssotoken`,
      operationId: "ApiManagementService_GetSsoToken",
      inputSchema: serviceRefSchema,
      handler: (input) =>
        run(serviceRefSchema, input, async (parsed) =>
          client.getSsoToken(parsed.resourceGroupName, parsed.serviceName)
        ),
    },
    {
      name: "api_management_service_check_name_availability",
      description: "Checks availability and correctness of an API Management service name.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability",
      operationId: "ApiManagementService_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (parsed) =>
          client.checkNameAvailability(parsed.name, { subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "api_management_service_get_domain_ownership_identifier",
      description: "Gets the custom domain ownership identifier for an API Management service.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/getDomainOwnershipIdentifier",
      operationId: "ApiManagementService_GetDomainOwnershipIdentifier",
      inputSchema: subscriptionRefSchema,
      handler: (input) =>
        run(subscriptionRefSchema, input, async (parsed) =>
          client.getDomainOwnershipIdentifier({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "api_management_service_apply_network_configuration_updates",
      description: "Updates the service running in a virtual network to pick up DNS changes.",
      method: "POST",
      path: `${SERVICE_PREFIX}/applynetworkconfigurationupdates`,
      operationId: "ApiManagementService_ApplyNetworkConfigurationUpdates",
      inputSchema: applyNetworkSchema,
      handler: (input) =>
        run(applyNetworkSchema, input, async (parsed) =>
          client.applyNetworkConfigurationUpdates(parsed.resourceGroupName, parsed.serviceName, {
            location: parsed.location,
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
