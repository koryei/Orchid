import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiManagementServiceBackupRestoreParameters,
  type ApiManagementServiceCheckNameAvailabilityParameters,
  type ApiManagementServiceNameAvailabilityResult,
  type ApiManagementServiceResource,
  type ApiManagementServiceUpdateHostnameParameters,
  type ApiManagementServiceUpdateParameters,
  type ApiManagementServiceUploadCertificateParameters,
  type CertificateInformation,
  type ClientOptions,
  type OperationListResult,
  type ResourceSkuResults,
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

/** Semantic MCP server exposing every operation of the deployment API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-apimanagement-apimdeployment-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const SERVICE_BY_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service";
const SERVICE_BY_SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service";

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2018-06-01-preview");

const resourceGroupField = z.string().min(1).describe("The name of the resource group, e.g. rg1");

const serviceNameField = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service, e.g. apimService1");

const serviceScopeSchema = z
  .object({
    resourceGroupName: resourceGroupField,
    serviceName: serviceNameField,
    apiVersion: apiVersionField,
  })
  .strict();

const skuSchema = z
  .object({
    name: z
      .enum(["Developer", "Standard", "Premium", "Basic", "Consumption"])
      .describe("Name of the Sku"),
    capacity: z.number().int().min(0).optional().describe("Number of deployed units of the SKU"),
  })
  .strict();

const certificateInformationSchema = z
  .object({
    expiry: z.string().min(1).describe("Expiration date of the certificate (ISO 8601)"),
    thumbprint: z.string().min(1).describe("Thumbprint of the certificate"),
    subject: z.string().min(1).describe("Subject of the certificate"),
  })
  .strict();

const hostnameConfigurationSchema = z
  .object({
    type: z.enum(["Proxy", "Portal", "Management", "Scm"]).describe("Hostname type"),
    hostName: z.string().min(1).describe("Hostname to configure on the Api Management service"),
    certificate: certificateInformationSchema.optional(),
    certificatePassword: z.string().optional().describe("Certificate password"),
    encodedCertificate: z.string().optional().describe("Base64 encoded certificate"),
    keyVaultId: z.string().optional().describe("Url to the KeyVault Secret containing the certificate"),
    defaultSslBinding: z.boolean().optional().describe("Use as default SSL certificate"),
    negotiateClientCertificate: z.boolean().optional().describe("Always negotiate client certificate"),
  })
  .strict();

const virtualNetworkConfigurationSchema = z
  .object({
    subnetResourceId: z.string().optional().describe("Full resource ID of the subnet"),
  })
  .strict();

const additionalLocationSchema = z
  .object({
    location: z.string().min(1).describe("The location name of the additional region"),
    sku: skuSchema,
    virtualNetworkConfiguration: virtualNetworkConfigurationSchema.optional(),
  })
  .strict();

const certificateConfigurationSchema = z
  .object({
    storeName: z.enum(["CertificateAuthority", "Root"]).describe("Certificate store location"),
    certificate: certificateInformationSchema.optional(),
    certificatePassword: z.string().optional().describe("Certificate password"),
    encodedCertificate: z.string().optional().describe("Base64 encoded certificate"),
  })
  .strict();

const basePropertiesSchema = z
  .object({
    publisherEmail: z.string().max(100).optional().describe("Publisher email"),
    publisherName: z.string().max(100).optional().describe("Publisher name"),
    notificationSenderEmail: z.string().max(100).optional().describe("Notification sender email"),
    additionalLocations: z.array(additionalLocationSchema).optional(),
    certificates: z.array(certificateConfigurationSchema).optional(),
    customProperties: z.record(z.string()).optional(),
    hostnameConfigurations: z.array(hostnameConfigurationSchema).optional(),
    virtualNetworkConfiguration: virtualNetworkConfigurationSchema.optional(),
    virtualNetworkType: z.enum(["None", "External", "Internal"]).optional(),
  })
  .strict();

const identitySchema = z
  .object({
    type: z.literal("SystemAssigned").describe("The identity type"),
  })
  .strict();

const serviceResourceSchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    sku: skuSchema,
    properties: z
      .object({
        publisherEmail: z.string().max(100).describe("Publisher email"),
        publisherName: z.string().max(100).describe("Publisher name"),
      })
      .merge(basePropertiesSchema)
      .describe("Properties of the API Management service"),
    identity: identitySchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict();

const updateParametersSchema = z
  .object({
    sku: skuSchema.optional(),
    properties: basePropertiesSchema.optional(),
    identity: identitySchema.optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict();

const backupRestoreSchema = z
  .object({
    storageAccount: z.string().min(1).describe("Azure Cloud Storage account name"),
    accessKey: z.string().min(1).describe("Azure Cloud Storage account access key"),
    containerName: z.string().min(1).describe("Blob container name"),
    backupName: z.string().min(1).describe("The name of the backup file"),
  })
  .strict();

const applyNetworkSchema = z
  .object({
    location: z
      .string()
      .min(1)
      .optional()
      .describe("Location of the Api Management service to update for a multi-region service"),
  })
  .strict();

const uploadCertificateSchema = z
  .object({
    type: z.enum(["Proxy", "Portal", "Management", "Scm"]).describe("Hostname type"),
    certificate: z.string().min(1).describe("Base64 encoded certificate"),
    certificate_password: z.string().min(1).describe("Certificate password"),
  })
  .strict();

const oldHostnameSchema = z
  .object({
    type: z.enum(["Proxy", "Portal", "Management", "Scm"]).describe("Hostname type"),
    hostname: z.string().min(1).describe("Hostname to configure"),
    certificate: certificateInformationSchema,
  })
  .strict();

const updateHostnameSchema = z
  .object({
    update: z.array(oldHostnameSchema).optional().describe("Hostnames to create or update"),
    delete: z
      .array(z.enum(["Proxy", "Portal", "Management", "Scm"]))
      .optional()
      .describe("Hostnames types to delete"),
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
  const operationsListSchema = z.object({ apiVersion: apiVersionField }).strict();
  const checkNameSchema = z
    .object({
      name: z.string().min(1).describe("The name to check for availability"),
      apiVersion: apiVersionField,
    })
    .strict();
  const listSchema = z.object({ apiVersion: apiVersionField }).strict();
  const listByGroupSchema = z
    .object({ resourceGroupName: resourceGroupField, apiVersion: apiVersionField })
    .strict();

  return [
    {
      name: "api_management_operations_list",
      description:
        "Lists all of the available REST API operations of the Microsoft.ApiManagement provider (GET /providers/Microsoft.ApiManagement/operations).",
      method: "GET",
      path: "/providers/Microsoft.ApiManagement/operations",
      operationId: "ApiManagementOperations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "api_management_service_check_name_availability",
      description:
        "Checks availability and correctness of a name for an API Management service (POST .../checkNameAvailability).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability",
      operationId: "ApiManagementService_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (parsed): Promise<ApiManagementServiceNameAvailabilityResult> =>
          client.serviceCheckNameAvailability({
            body: { name: parsed.name } satisfies ApiManagementServiceCheckNameAvailabilityParameters,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "api_management_service_list",
      description:
        "Lists all API Management services within an Azure subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service).",
      method: "GET",
      path: SERVICE_BY_SUBSCRIPTION_PATH,
      operationId: "ApiManagementService_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.serviceList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "api_management_service_list_by_resource_group",
      description:
        "List all API Management services within a resource group (GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service).",
      method: "GET",
      path: SERVICE_BY_GROUP_PATH,
      operationId: "ApiManagementService_ListByResourceGroup",
      inputSchema: listByGroupSchema,
      handler: (input) =>
        run(listByGroupSchema, input, async (parsed) =>
          client.serviceListByResourceGroup({
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "api_management_service_get",
      description:
        "Gets an API Management service resource description (GET .../service/{serviceName}).",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "ApiManagementService_Get",
      inputSchema: serviceScopeSchema,
      handler: (input) =>
        run(serviceScopeSchema, input, async (parsed) =>
          client.serviceGet(parsed)
        ),
    },
    {
      name: "api_management_service_create_or_update",
      description:
        "Creates or updates an API Management service; this is a long running operation (PUT .../service/{serviceName}).",
      method: "PUT",
      path: SERVICE_PATH,
      operationId: "ApiManagementService_CreateOrUpdate",
      inputSchema: z.object({ ...serviceScopeSchema.shape, body: serviceResourceSchema }).strict(),
      handler: (input) => {
        const schema = z.object({ ...serviceScopeSchema.shape, body: serviceResourceSchema }).strict();
        return run(schema, input, async (parsed): Promise<ApiManagementServiceResource> =>
          client.serviceCreateOrUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as ApiManagementServiceResource,
          })
        );
      },
    },
    {
      name: "api_management_service_update",
      description:
        "Updates an existing API Management service (PATCH .../service/{serviceName}).",
      method: "PATCH",
      path: SERVICE_PATH,
      operationId: "ApiManagementService_Update",
      inputSchema: z.object({ ...serviceScopeSchema.shape, body: updateParametersSchema }).strict(),
      handler: (input) => {
        const schema = z.object({ ...serviceScopeSchema.shape, body: updateParametersSchema }).strict();
        return run(schema, input, async (parsed): Promise<ApiManagementServiceResource> =>
          client.serviceUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as ApiManagementServiceUpdateParameters,
          })
        );
      },
    },
    {
      name: "api_management_service_delete",
      description: "Deletes an existing API Management service (DELETE .../service/{serviceName}).",
      method: "DELETE",
      path: SERVICE_PATH,
      operationId: "ApiManagementService_Delete",
      inputSchema: serviceScopeSchema,
      handler: (input) =>
        run(serviceScopeSchema, input, async (parsed) =>
          client.serviceDelete(parsed)
        ),
    },
    {
      name: "api_management_service_apply_network_configuration_updates",
      description:
        "Updates the Microsoft.ApiManagement resource running in the Virtual network to pick the updated network settings (POST .../applynetworkconfigurationupdates).",
      method: "POST",
      path: `${SERVICE_PATH}/applynetworkconfigurationupdates`,
      operationId: "ApiManagementService_ApplyNetworkConfigurationUpdates",
      inputSchema: z.object({ ...serviceScopeSchema.shape, body: applyNetworkSchema.optional() }).strict(),
      handler: (input) => {
        const schema = z.object({ ...serviceScopeSchema.shape, body: applyNetworkSchema.optional() }).strict();
        return run(schema, input, async (parsed): Promise<ApiManagementServiceResource> =>
          client.serviceApplyNetworkConfigurationUpdates({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        );
      },
    },
    {
      name: "api_management_service_backup",
      description:
        "Creates a backup of the API Management service to the given Azure Storage Account (POST .../backup).",
      method: "POST",
      path: `${SERVICE_PATH}/backup`,
      operationId: "ApiManagementService_Backup",
      inputSchema: z.object({ ...serviceScopeSchema.shape, body: backupRestoreSchema }).strict(),
      handler: (input) => {
        const schema = z.object({ ...serviceScopeSchema.shape, body: backupRestoreSchema }).strict();
        return run(schema, input, async (parsed): Promise<ApiManagementServiceResource> =>
          client.serviceBackup({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as ApiManagementServiceBackupRestoreParameters,
          })
        );
      },
    },
    {
      name: "api_management_service_restore",
      description:
        "Restores a backup of an API Management service created using the backup operation (POST .../restore).",
      method: "POST",
      path: `${SERVICE_PATH}/restore`,
      operationId: "ApiManagementService_Restore",
      inputSchema: z.object({ ...serviceScopeSchema.shape, body: backupRestoreSchema }).strict(),
      handler: (input) => {
        const schema = z.object({ ...serviceScopeSchema.shape, body: backupRestoreSchema }).strict();
        return run(schema, input, async (parsed): Promise<ApiManagementServiceResource> =>
          client.serviceRestore({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as ApiManagementServiceBackupRestoreParameters,
          })
        );
      },
    },
    {
      name: "api_management_service_get_sso_token",
      description:
        "Gets the Single-Sign-On token for the API Management Service which is valid for 5 minutes (POST .../getssotoken).",
      method: "POST",
      path: `${SERVICE_PATH}/getssotoken`,
      operationId: "ApiManagementService_GetSsoToken",
      inputSchema: serviceScopeSchema,
      handler: (input) =>
        run(serviceScopeSchema, input, async (parsed) =>
          client.serviceGetSsoToken(parsed)
        ),
    },
    {
      name: "api_management_service_skus_list_available",
      description:
        "Gets all available SKUs for a given API Management service (GET .../skus).",
      method: "GET",
      path: `${SERVICE_PATH}/skus`,
      operationId: "ApiManagementServiceSkus_ListAvailableServiceSkus",
      inputSchema: serviceScopeSchema,
      handler: (input) =>
        run(serviceScopeSchema, input, async (parsed): Promise<ResourceSkuResults> =>
          client.serviceSkusListAvailable(parsed)
        ),
    },
    {
      name: "api_management_service_upload_certificate",
      description:
        "Uploads a custom domain SSL certificate for an API Management service (POST .../updatecertificate).",
      method: "POST",
      path: `${SERVICE_PATH}/updatecertificate`,
      operationId: "ApiManagementService_UploadCertificate",
      inputSchema: z.object({ ...serviceScopeSchema.shape, body: uploadCertificateSchema }).strict(),
      handler: (input) => {
        const schema = z.object({ ...serviceScopeSchema.shape, body: uploadCertificateSchema }).strict();
        return run(schema, input, async (parsed): Promise<CertificateInformation> =>
          client.serviceUploadCertificate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as ApiManagementServiceUploadCertificateParameters,
          })
        );
      },
    },
    {
      name: "api_management_service_update_hostname",
      description:
        "Creates, updates, or deletes the custom hostnames for an API Management service (POST .../updatehostname).",
      method: "POST",
      path: `${SERVICE_PATH}/updatehostname`,
      operationId: "ApiManagementService_UpdateHostname",
      inputSchema: z.object({ ...serviceScopeSchema.shape, body: updateHostnameSchema }).strict(),
      handler: (input) => {
        const schema = z.object({ ...serviceScopeSchema.shape, body: updateHostnameSchema }).strict();
        return run(schema, input, async (parsed): Promise<ApiManagementServiceResource> =>
          client.serviceUpdateHostname({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as ApiManagementServiceUpdateHostnameParameters,
          })
        );
      },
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
