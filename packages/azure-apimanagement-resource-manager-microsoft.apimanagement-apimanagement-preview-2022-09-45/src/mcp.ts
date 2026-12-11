import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplyNetworkConfigurationParameters,
  type BackupRestoreParameters,
  type CheckNameAvailabilityParameters,
  type ClientOptions,
  type ServiceResource,
  type ServiceUpdateParameters,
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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-45";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.ApiManagement/operations";
const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUPS = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}`;
const SERVICE = `${RESOURCE_GROUPS}/providers/Microsoft.ApiManagement/service`;
const SERVICE_NAME = `${SERVICE}/{serviceName}`;
const PROVIDER = `${SUBSCRIPTIONS}/providers/Microsoft.ApiManagement`;

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription when omitted");
const resourceGroupName = z.string().min(1).describe("Name of the Azure resource group");
const serviceName = z.string().min(1).describe("Name of the API Management service");

const serviceScopeShape = { subscriptionId, resourceGroupName, serviceName };
const resourceGroupScopeShape = { subscriptionId, resourceGroupName };

const skuSchema = z
  .object({
    name: z.enum(["Developer", "Standard", "Premium", "Basic", "Consumption", "Isolated"]),
    capacity: z.number().int().min(0).optional(),
  })
  .strict();

const identitySchema = z
  .object({
    type: z.enum(["SystemAssigned", "UserAssigned", "SystemAssigned, UserAssigned", "None"]),
    userAssignedIdentities: z.record(z.object({}).passthrough()).optional(),
  })
  .strict();

const tagsSchema = z.record(z.string()).optional();

const serviceResourceSchema = z
  .object({
    location: z.string().min(1).describe("Azure region of the service"),
    sku: skuSchema.optional(),
    identity: identitySchema.optional(),
    tags: tagsSchema,
    zones: z.array(z.string().min(1)).optional(),
    properties: z
      .object({
        publisherEmail: z.string().min(1),
        publisherName: z.string().min(1),
      })
      .passthrough()
      .optional(),
  })
  .strict();

const serviceUpdateSchema = z
  .object({
    sku: skuSchema.optional(),
    identity: identitySchema.optional(),
    tags: tagsSchema,
    zones: z.array(z.string().min(1)).optional(),
    properties: z
      .object({
        publisherEmail: z.string().min(1).optional(),
        publisherName: z.string().min(1).optional(),
      })
      .passthrough()
      .optional(),
  })
  .strict();

const backupRestoreSchema = z
  .object({
    storageAccount: z.string().min(1).describe("Azure storage account holding the backup"),
    containerName: z.string().min(1).describe("Blob container holding the backup"),
    backupName: z.string().min(1).describe("Backup blob name"),
    accessType: z
      .enum(["AccessKey", "SystemAssignedManagedIdentity", "UserAssignedManagedIdentity"])
      .optional(),
    accessKey: z.string().min(1).optional(),
    clientId: z.string().min(1).optional(),
  })
  .strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId,
    name: z.string().min(1).describe("Service name to check for availability"),
  })
  .strict();

const applyNetworkConfigurationSchema = z
  .object({
    ...serviceScopeShape,
    location: z
      .string()
      .min(1)
      .optional()
      .describe("Region to update for a multi-region service; omit to update every region"),
  })
  .strict();

const listSkusSchema = z.object(serviceScopeShape).strict();
const serviceScopeSchema = z.object(serviceScopeShape).strict();
const resourceGroupScopeSchema = z.object(resourceGroupScopeShape).strict();
const subscriptionScopeSchema = z.object({ subscriptionId }).strict();
const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  let message = "Unknown error";
  if (error instanceof Error) {
    message = error.message;
  }
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>,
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "api_management_operations_list",
      description: `List every available REST operation of the Microsoft.ApiManagement provider (${OPERATIONS_PATH}).`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "ApiManagementOperations_List",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listOperations()),
    },
    {
      name: "api_management_service_skus_list_available_service_skus",
      description: `List the SKUs available for an API Management service (${SERVICE_NAME}/skus).`,
      method: "GET",
      path: `${SERVICE_NAME}/skus`,
      operationId: "ApiManagementServiceSkus_ListAvailableServiceSkus",
      inputSchema: listSkusSchema,
      handler: (input) =>
        run(listSkusSchema, input, async (parsed) => client.listAvailableServiceSkus(parsed)),
    },
    {
      name: "api_management_service_restore",
      description: `Restore an API Management service from a backup blob (${SERVICE_NAME}/restore).`,
      method: "POST",
      path: `${SERVICE_NAME}/restore`,
      operationId: "ApiManagementService_Restore",
      inputSchema: z.object({ ...serviceScopeShape, body: backupRestoreSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...serviceScopeShape, body: backupRestoreSchema }).strict(),
          input,
          async (parsed) => client.restoreService(parsed, parsed.body as BackupRestoreParameters),
        ),
    },
    {
      name: "api_management_service_backup",
      description: `Back up an API Management service to an Azure storage account (${SERVICE_NAME}/backup).`,
      method: "POST",
      path: `${SERVICE_NAME}/backup`,
      operationId: "ApiManagementService_Backup",
      inputSchema: z.object({ ...serviceScopeShape, body: backupRestoreSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...serviceScopeShape, body: backupRestoreSchema }).strict(),
          input,
          async (parsed) => client.backupService(parsed, parsed.body as BackupRestoreParameters),
        ),
    },
    {
      name: "api_management_service_create_or_update",
      description: `Create or update an API Management service (PUT ${SERVICE_NAME}).`,
      method: "PUT",
      path: SERVICE_NAME,
      operationId: "ApiManagementService_CreateOrUpdate",
      inputSchema: z.object({ ...serviceScopeShape, body: serviceResourceSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...serviceScopeShape, body: serviceResourceSchema }).strict(),
          input,
          async (parsed) => client.createOrUpdateService(parsed, parsed.body as ServiceResource),
        ),
    },
    {
      name: "api_management_service_update",
      description: `Update an existing API Management service (PATCH ${SERVICE_NAME}).`,
      method: "PATCH",
      path: SERVICE_NAME,
      operationId: "ApiManagementService_Update",
      inputSchema: z.object({ ...serviceScopeShape, body: serviceUpdateSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...serviceScopeShape, body: serviceUpdateSchema }).strict(),
          input,
          async (parsed) =>
            client.updateService(parsed, parsed.body as ServiceUpdateParameters),
        ),
    },
    {
      name: "api_management_service_get",
      description: `Get the description of an API Management service resource (GET ${SERVICE_NAME}).`,
      method: "GET",
      path: SERVICE_NAME,
      operationId: "ApiManagementService_Get",
      inputSchema: serviceScopeSchema,
      handler: (input) => run(serviceScopeSchema, input, async (parsed) => client.getService(parsed)),
    },
    {
      name: "api_management_service_delete",
      description: `Delete an API Management service (DELETE ${SERVICE_NAME}).`,
      method: "DELETE",
      path: SERVICE_NAME,
      operationId: "ApiManagementService_Delete",
      inputSchema: serviceScopeSchema,
      handler: (input) =>
        run(serviceScopeSchema, input, async (parsed) => client.deleteService(parsed)),
    },
    {
      name: "api_management_service_migrate_to_stv2",
      description: `Upgrade an API Management service to the Stv2 platform (${SERVICE_NAME}/migrateToStv2).`,
      method: "POST",
      path: `${SERVICE_NAME}/migrateToStv2`,
      operationId: "ApiManagementService_MigrateToStv2",
      inputSchema: serviceScopeSchema,
      handler: (input) =>
        run(serviceScopeSchema, input, async (parsed) => client.migrateToStv2(parsed)),
    },
    {
      name: "api_management_service_list_by_resource_group",
      description: `List the API Management services inside a resource group (GET ${SERVICE}).`,
      method: "GET",
      path: SERVICE,
      operationId: "ApiManagementService_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, async (parsed) => client.listByResourceGroup(parsed)),
    },
    {
      name: "api_management_service_list",
      description: `List the API Management services inside a subscription (GET ${SUBSCRIPTIONS}/providers/Microsoft.ApiManagement/service).`,
      method: "GET",
      path: `${SUBSCRIPTIONS}/providers/Microsoft.ApiManagement/service`,
      operationId: "ApiManagementService_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed) => client.listBySubscription(parsed)),
    },
    {
      name: "api_management_service_get_sso_token",
      description: `Get the publisher portal Single-Sign-On token of a service (${SERVICE_NAME}/getssotoken).`,
      method: "POST",
      path: `${SERVICE_NAME}/getssotoken`,
      operationId: "ApiManagementService_GetSsoToken",
      inputSchema: serviceScopeSchema,
      handler: (input) =>
        run(serviceScopeSchema, input, async (parsed) => client.getSsoToken(parsed)),
    },
    {
      name: "api_management_service_check_name_availability",
      description: `Check availability and correctness of a service name (${PROVIDER}/checkNameAvailability).`,
      method: "POST",
      path: `${PROVIDER}/checkNameAvailability`,
      operationId: "ApiManagementService_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(checkNameAvailabilitySchema, input, async (parsed) =>
          client.checkNameAvailability(
            { name: parsed.name } as CheckNameAvailabilityParameters,
            parsed,
          ),
        ),
    },
    {
      name: "api_management_service_get_domain_ownership_identifier",
      description: `Get the custom domain ownership identifier of a service (${PROVIDER}/getDomainOwnershipIdentifier).`,
      method: "POST",
      path: `${PROVIDER}/getDomainOwnershipIdentifier`,
      operationId: "ApiManagementService_GetDomainOwnershipIdentifier",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed) =>
          client.getDomainOwnershipIdentifier(parsed),
        ),
    },
    {
      name: "api_management_service_apply_network_configuration_updates",
      description: `Apply updated DNS configuration to a service deployed in a virtual network (${SERVICE_NAME}/applynetworkconfigurationupdates).`,
      method: "POST",
      path: `${SERVICE_NAME}/applynetworkconfigurationupdates`,
      operationId: "ApiManagementService_ApplyNetworkConfigurationUpdates",
      inputSchema: applyNetworkConfigurationSchema,
      handler: (input) =>
        run(applyNetworkConfigurationSchema, input, async (parsed) =>
          client.applyNetworkConfigurationUpdates(
            parsed,
            { location: parsed.location } as ApplyNetworkConfigurationParameters,
          ),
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
