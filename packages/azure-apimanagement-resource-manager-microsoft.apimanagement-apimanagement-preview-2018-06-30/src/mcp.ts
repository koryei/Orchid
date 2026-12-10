import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiManagementService,
  type CertificateInformation,
  type ClientOptions,
  type NameAvailabilityResult,
  type OperationListResult,
  type ResourceSkuResults,
  type ServiceListResult,
  type SsoTokenResult,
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

/** Semantic MCP server exposing every operation of the API Management provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-30";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const SERVICE_COLLECTION_RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service";
const SERVICE_COLLECTION_SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service";
const OPERATIONS_PATH = "/providers/Microsoft.ApiManagement/operations";
const CHECK_NAME_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability";

const subscriptionId = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-06-01-preview)");

const hostnameType = z.enum(["Proxy", "Portal", "Management", "Scm"]).describe("Hostname type");

const skuSchema = z
  .object({
    name: z.enum(["Developer", "Standard", "Premium", "Basic", "Consumption"]).describe("Name of the SKU"),
    capacity: z.number().int().min(0).max(50).optional().describe("Number of deployed units of the SKU"),
  })
  .strict();

const backupRestoreSchema = z
  .object({
    storageAccount: z.string().min(1).describe("Azure Storage account used for the backup"),
    accessKey: z.string().min(1).describe("Access key of the storage account"),
    containerName: z.string().min(1).describe("Blob container name"),
    backupName: z.string().min(1).describe("Name of the backup file"),
  })
  .strict();

const serviceBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    sku: skuSchema,
    properties: z.record(z.string(), z.unknown()).describe("Service properties (publisherEmail/publisherName required)"),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags"),
    identity: z.record(z.string(), z.unknown()).optional().describe("Managed service identity"),
  })
  .strict();

const serviceUpdateBodySchema = z
  .object({
    sku: skuSchema.optional(),
    properties: z.record(z.string(), z.unknown()).optional().describe("Updated service properties"),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags"),
    identity: z.record(z.string(), z.unknown()).optional().describe("Managed service identity"),
  })
  .strict();

const serviceScope = { subscriptionId, resourceGroupName, serviceName, apiVersion } as const;

const serviceSchema = z.object(serviceScope).strict();

const serviceWithBody = z
  .object({ ...serviceScope, body: z.record(z.string(), z.unknown()) })
  .strict();

const serviceWithBackup = z.object({ ...serviceScope, body: backupRestoreSchema }).strict();

const resourceGroupSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();

const subscriptionSchema = z.object({ subscriptionId, apiVersion }).strict();

const operationsSchema = z.object({ apiVersion }).strict();

const checkNameSchema = z
  .object({
    subscriptionId,
    name: z.string().min(1).describe("The name to check for availability"),
    apiVersion,
  })
  .strict();

const applyNetworkSchema = z
  .object({
    ...serviceScope,
    body: z
      .object({ location: z.string().min(1).optional().describe("Location of the service to update") })
      .strict()
      .optional(),
  })
  .strict();

const uploadCertificateSchema = z
  .object({
    ...serviceScope,
    body: z
      .object({
        type: hostnameType,
        certificate: z.string().min(1).describe("Base64 encoded certificate"),
        certificate_password: z.string().min(1).describe("Certificate password"),
      })
      .strict(),
  })
  .strict();

const updateHostnameSchema = z
  .object({
    ...serviceScope,
    body: z
      .object({
        update: z.array(z.record(z.string(), z.unknown())).optional().describe("Hostnames to create or update"),
        delete: z.array(hostnameType).optional().describe("Hostname types to delete"),
      })
      .strict(),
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
      name: "apim_operations_list",
      description: "Lists all of the available REST API operations of the Microsoft.ApiManagement provider.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "ApiManagementOperations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "service_skus_list_available",
      description: "Gets all available SKUs for a given API Management service.",
      method: "GET",
      path: `${SERVICE_BASE}/skus`,
      operationId: "ApiManagementServiceSkus_ListAvailableServiceSkus",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<ResourceSkuResults> =>
          client.serviceSkusListAvailableServiceSkus(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_restore",
      description: "Restores a backup of an API Management service onto the current service.",
      method: "POST",
      path: `${SERVICE_BASE}/restore`,
      operationId: "ApiManagementService_Restore",
      inputSchema: serviceWithBackup,
      handler: (input) =>
        run(serviceWithBackup, input, async (parsed): Promise<ApiManagementService | undefined> =>
          client.serviceRestore(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_backup",
      description: "Creates a backup of the API Management service to the given Azure Storage Account.",
      method: "POST",
      path: `${SERVICE_BASE}/backup`,
      operationId: "ApiManagementService_Backup",
      inputSchema: serviceWithBackup,
      handler: (input) =>
        run(serviceWithBackup, input, async (parsed): Promise<ApiManagementService | undefined> =>
          client.serviceBackup(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_create_or_update",
      description: "Creates or updates an API Management service.",
      method: "PUT",
      path: SERVICE_BASE,
      operationId: "ApiManagementService_CreateOrUpdate",
      inputSchema: z.object({ ...serviceScope, body: serviceBodySchema }).strict(),
      handler: (input) => {
        const schema = z.object({ ...serviceScope, body: serviceBodySchema }).strict();
        return run(schema, input, async (parsed): Promise<ApiManagementService> =>
          client.serviceCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
        );
      },
    },
    {
      name: "service_update",
      description: "Updates an existing API Management service.",
      method: "PATCH",
      path: SERVICE_BASE,
      operationId: "ApiManagementService_Update",
      inputSchema: z.object({ ...serviceScope, body: serviceUpdateBodySchema }).strict(),
      handler: (input) => {
        const schema = z.object({ ...serviceScope, body: serviceUpdateBodySchema }).strict();
        return run(schema, input, async (parsed): Promise<ApiManagementService | undefined> =>
          client.serviceUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
        );
      },
    },
    {
      name: "service_get",
      description: "Gets an API Management service resource description.",
      method: "GET",
      path: SERVICE_BASE,
      operationId: "ApiManagementService_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<ApiManagementService> =>
          client.serviceGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_delete",
      description: "Deletes an existing API Management service.",
      method: "DELETE",
      path: SERVICE_BASE,
      operationId: "ApiManagementService_Delete",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.serviceDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: true };
        }),
    },
    {
      name: "service_list_by_resource_group",
      description: "Lists all API Management services within a resource group.",
      method: "GET",
      path: SERVICE_COLLECTION_RG,
      operationId: "ApiManagementService_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ServiceListResult> =>
          client.serviceListByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_list",
      description: "Lists all API Management services within an Azure subscription.",
      method: "GET",
      path: SERVICE_COLLECTION_SUB,
      operationId: "ApiManagementService_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ServiceListResult> =>
          client.serviceList({ subscriptionId: parsed.subscriptionId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "service_get_sso_token",
      description: "Gets the Single-Sign-On token for the API Management service, valid for 5 minutes.",
      method: "POST",
      path: `${SERVICE_BASE}/getssotoken`,
      operationId: "ApiManagementService_GetSsoToken",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<SsoTokenResult> =>
          client.serviceGetSsoToken(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_check_name_availability",
      description: "Checks availability and correctness of a name for an API Management service.",
      method: "POST",
      path: CHECK_NAME_PATH,
      operationId: "ApiManagementService_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (parsed): Promise<NameAvailabilityResult> =>
          client.serviceCheckNameAvailability(
            { subscriptionId: parsed.subscriptionId },
            { name: parsed.name },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_apply_network_configuration_updates",
      description: "Updates the service running in a virtual network to pick up the updated network settings.",
      method: "POST",
      path: `${SERVICE_BASE}/applynetworkconfigurationupdates`,
      operationId: "ApiManagementService_ApplyNetworkConfigurationUpdates",
      inputSchema: applyNetworkSchema,
      handler: (input) =>
        run(applyNetworkSchema, input, async (parsed): Promise<ApiManagementService | undefined> =>
          client.serviceApplyNetworkConfigurationUpdates(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body ?? {},
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_upload_certificate",
      description: "Uploads a custom domain SSL certificate for an API Management service.",
      method: "POST",
      path: `${SERVICE_BASE}/updatecertificate`,
      operationId: "ApiManagementService_UploadCertificate",
      inputSchema: uploadCertificateSchema,
      handler: (input) =>
        run(uploadCertificateSchema, input, async (parsed): Promise<CertificateInformation> =>
          client.serviceUploadCertificate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "service_update_hostname",
      description: "Creates, updates, or deletes the custom hostnames for an API Management service.",
      method: "POST",
      path: `${SERVICE_BASE}/updatehostname`,
      operationId: "ApiManagementService_UpdateHostname",
      inputSchema: updateHostnameSchema,
      handler: (input) =>
        run(updateHostnameSchema, input, async (parsed): Promise<ApiManagementService | undefined> =>
          client.serviceUpdateHostname(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body,
            { apiVersion: parsed.apiVersion }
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
