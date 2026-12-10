import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiManagementServiceApplyNetworkConfigurationParameters,
  type ApiManagementServiceBackupRestoreParameters,
  type ApiManagementServiceCheckNameAvailabilityParameters,
  type ApiManagementServiceResource,
  type ApiManagementServiceUpdateParameters,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-36";
const SERVER_VERSION = "0.0.1";

const SERVICE_COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service";
const SERVICE_PATH = `${SERVICE_COLLECTION_PATH}/{serviceName}`;

const subscriptionId = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/)
  .optional()
  .describe("Azure subscription id overriding the client default");

const resourceGroupName = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._()-]*$/)
  .describe("Name of the Azure resource group");

const serviceName = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/)
  .describe("Name of the API Management service instance");

const sku = z
  .object({
    name: z.enum(["Developer", "Standard", "Premium", "Basic", "Consumption", "Isolated"]),
    capacity: z.number().int().min(0),
  })
  .strict();

const backupRestoreParameters = z
  .object({
    storageAccount: z.string().min(1).describe("Azure storage account holding the backup"),
    containerName: z.string().min(1).describe("Blob container holding the backup"),
    backupName: z.string().min(1).describe("Backup blob name"),
    accessType: z
      .enum(["AccessKey", "SystemAssignedManagedIdentity", "UserAssignedManagedIdentity"])
      .optional()
      .describe("How the service authenticates against the storage account"),
    accessKey: z.string().min(1).optional().describe("Storage access key when accessType is AccessKey"),
    clientId: z.string().min(1).optional().describe("Client id when accessType is UserAssignedManagedIdentity"),
  })
  .strict();

const listOperationsSchema = z.object({}).strict();

const serviceScopedSchema = z.object({ resourceGroupName, serviceName, subscriptionId }).strict();

const listByResourceGroupSchema = z.object({ resourceGroupName, subscriptionId }).strict();

const listAllSchema = z.object({ subscriptionId }).strict();

const backupRestoreSchema = z
  .object({ resourceGroupName, serviceName, subscriptionId, parameters: backupRestoreParameters })
  .strict();

const createOrUpdateSchema = z
  .object({
    resourceGroupName,
    serviceName,
    subscriptionId,
    parameters: z
      .object({
        location: z.string().min(1),
        sku,
        properties: z
          .object({
            publisherEmail: z.string().min(1),
            publisherName: z.string().min(1),
          })
          .passthrough(),
        identity: z
          .object({
            type: z.enum(["SystemAssigned", "UserAssigned", "SystemAssigned, UserAssigned", "None"]),
          })
          .passthrough()
          .optional(),
        zones: z.array(z.string().min(1)).optional(),
        tags: z.record(z.string()).optional(),
      })
      .strict(),
  })
  .strict();

const updateSchema = z
  .object({
    resourceGroupName,
    serviceName,
    subscriptionId,
    parameters: z
      .object({
        sku: sku.optional(),
        zones: z.array(z.string().min(1)).optional(),
        tags: z.record(z.string()).optional(),
        properties: z
          .object({
            publisherEmail: z.string().min(1).optional(),
            publisherName: z.string().min(1).optional(),
          })
          .passthrough()
          .optional(),
      })
      .strict(),
  })
  .strict();

const checkNameAvailabilitySchema = z
  .object({ subscriptionId, parameters: z.object({ name: z.string().min(1) }).strict() })
  .strict();

const domainOwnershipSchema = z.object({ subscriptionId }).strict();

const applyNetworkConfigurationSchema = z
  .object({
    resourceGroupName,
    serviceName,
    subscriptionId,
    parameters: z.object({ location: z.string().min(1).optional() }).strict().optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "{}" }] };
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
      description:
        "Lists every REST API operation of the Microsoft.ApiManagement provider (GET /providers/Microsoft.ApiManagement/operations).",
      method: "GET",
      path: "/providers/Microsoft.ApiManagement/operations",
      operationId: "ApiManagementOperations_List",
      inputSchema: listOperationsSchema,
      handler: (input) => run(listOperationsSchema, input, async () => client.listOperations()),
    },
    {
      name: "api_management_service_skus_list_available_service_skus",
      description: `Gets all available SKUs for a given API Management service (GET ${SERVICE_PATH}/skus).`,
      method: "GET",
      path: `${SERVICE_PATH}/skus`,
      operationId: "ApiManagementServiceSkus_ListAvailableServiceSkus",
      inputSchema: serviceScopedSchema,
      handler: (input) =>
        run(serviceScopedSchema, input, async (parsed) =>
          client.listAvailableServiceSkus(parsed.resourceGroupName, parsed.serviceName, {
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "api_management_service_restore",
      description: `Restores an API Management service from a backup created with the backup operation (POST ${SERVICE_PATH}/restore).`,
      method: "POST",
      path: `${SERVICE_PATH}/restore`,
      operationId: "ApiManagementService_Restore",
      inputSchema: backupRestoreSchema,
      handler: (input) =>
        run(backupRestoreSchema, input, async (parsed) =>
          client.restoreService(
            parsed.resourceGroupName,
            parsed.serviceName,
            parsed.parameters as ApiManagementServiceBackupRestoreParameters,
            { subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "api_management_service_backup",
      description: `Creates a backup of the API Management service in the given Azure storage account (POST ${SERVICE_PATH}/backup).`,
      method: "POST",
      path: `${SERVICE_PATH}/backup`,
      operationId: "ApiManagementService_Backup",
      inputSchema: backupRestoreSchema,
      handler: (input) =>
        run(backupRestoreSchema, input, async (parsed) =>
          client.backupService(
            parsed.resourceGroupName,
            parsed.serviceName,
            parsed.parameters as ApiManagementServiceBackupRestoreParameters,
            { subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "api_management_service_create_or_update",
      description: `Creates or updates an API Management service (PUT ${SERVICE_PATH}).`,
      method: "PUT",
      path: SERVICE_PATH,
      operationId: "ApiManagementService_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed) =>
          client.createOrUpdateService(
            parsed.resourceGroupName,
            parsed.serviceName,
            parsed.parameters as ApiManagementServiceResource,
            { subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "api_management_service_update",
      description: `Updates an existing API Management service (PATCH ${SERVICE_PATH}).`,
      method: "PATCH",
      path: SERVICE_PATH,
      operationId: "ApiManagementService_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.updateService(
            parsed.resourceGroupName,
            parsed.serviceName,
            parsed.parameters as ApiManagementServiceUpdateParameters,
            { subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "api_management_service_get",
      description: `Gets an API Management service resource description (GET ${SERVICE_PATH}).`,
      method: "GET",
      path: SERVICE_PATH,
      operationId: "ApiManagementService_Get",
      inputSchema: serviceScopedSchema,
      handler: (input) =>
        run(serviceScopedSchema, input, async (parsed) =>
          client.getService(parsed.resourceGroupName, parsed.serviceName, {
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "api_management_service_delete",
      description: `Deletes an existing API Management service (DELETE ${SERVICE_PATH}).`,
      method: "DELETE",
      path: SERVICE_PATH,
      operationId: "ApiManagementService_Delete",
      inputSchema: serviceScopedSchema,
      handler: (input) =>
        run(serviceScopedSchema, input, async (parsed) => {
          await client.deleteService(parsed.resourceGroupName, parsed.serviceName, {
            subscriptionId: parsed.subscriptionId,
          });
          return { deleted: true };
        }),
    },
    {
      name: "api_management_service_list_by_resource_group",
      description: `Lists all API Management services within a resource group (GET ${SERVICE_COLLECTION_PATH}).`,
      method: "GET",
      path: SERVICE_COLLECTION_PATH,
      operationId: "ApiManagementService_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed) =>
          client.listServicesByResourceGroup(parsed.resourceGroupName, {
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "api_management_service_list",
      description:
        "Lists all API Management services within an Azure subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service",
      operationId: "ApiManagementService_List",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed) =>
          client.listServices({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "api_management_service_get_sso_token",
      description: `Gets the single-sign-on token, valid for five minutes, of the service (POST ${SERVICE_PATH}/getssotoken).`,
      method: "POST",
      path: `${SERVICE_PATH}/getssotoken`,
      operationId: "ApiManagementService_GetSsoToken",
      inputSchema: serviceScopedSchema,
      handler: (input) =>
        run(serviceScopedSchema, input, async (parsed) =>
          client.getSsoToken(parsed.resourceGroupName, parsed.serviceName, {
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "api_management_service_check_name_availability",
      description:
        "Checks availability and correctness of a name for an API Management service (POST /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability",
      operationId: "ApiManagementService_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(checkNameAvailabilitySchema, input, async (parsed) =>
          client.checkNameAvailability(
            parsed.parameters as ApiManagementServiceCheckNameAvailabilityParameters,
            { subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "api_management_service_get_domain_ownership_identifier",
      description:
        "Gets the custom domain ownership identifier for an API Management service (POST /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/getDomainOwnershipIdentifier).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/getDomainOwnershipIdentifier",
      operationId: "ApiManagementService_GetDomainOwnershipIdentifier",
      inputSchema: domainOwnershipSchema,
      handler: (input) =>
        run(domainOwnershipSchema, input, async (parsed) =>
          client.getDomainOwnershipIdentifier({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "api_management_service_apply_network_configuration_updates",
      description: `Updates the resource running in the virtual network to pick up updated DNS changes (POST ${SERVICE_PATH}/applynetworkconfigurationupdates).`,
      method: "POST",
      path: `${SERVICE_PATH}/applynetworkconfigurationupdates`,
      operationId: "ApiManagementService_ApplyNetworkConfigurationUpdates",
      inputSchema: applyNetworkConfigurationSchema,
      handler: (input) =>
        run(applyNetworkConfigurationSchema, input, async (parsed) =>
          client.applyNetworkConfigurationUpdates(
            parsed.resourceGroupName,
            parsed.serviceName,
            (parsed.parameters ?? {}) as ApiManagementServiceApplyNetworkConfigurationParameters,
            { subscriptionId: parsed.subscriptionId }
          )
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
