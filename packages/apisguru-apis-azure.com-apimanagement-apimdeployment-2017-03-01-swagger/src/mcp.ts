import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiManagementServiceGetSsoTokenResult,
  type ApiManagementServiceListResult,
  type ApiManagementServiceNameAvailabilityResult,
  type ApiManagementServiceResource,
  type CertificateInformation,
  type OperationListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimdeployment-2017-03-01-swagger";
const SERVER_VERSION = "2017-03-01";

const PROVIDER = "/providers/Microsoft.ApiManagement";
const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const SERVICE = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}${PROVIDER}/service`;
const SERVICE_NAME = `${SERVICE}/{serviceName}`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/, "Invalid Api Management service name")
  .describe("The name of the API Management service");

const serviceFields = { subscriptionId, resourceGroupName, serviceName };

const subscriptionOnly = z.object({ subscriptionId }).strict();

const resourceGroupOnly = z.object({ subscriptionId, resourceGroupName }).strict();

const serviceOnly = z.object(serviceFields).strict();

const hostnameType = z.enum(["Proxy", "Portal", "Management", "Scm"]).describe("Hostname type");

const skuProperties = z
  .object({
    capacity: z.number().int().optional().describe("Capacity of the SKU (default 1)"),
    name: z.enum(["Developer", "Standard", "Premium", "Basic"]).describe("Name of the Sku"),
  })
  .strict();

const virtualNetworkConfiguration = z
  .object({
    subnetResourceId: z.string().optional().describe("Full resource ID of a subnet"),
    subnetname: z.string().optional().describe("The name of the subnet"),
    vnetid: z.string().optional().describe("The virtual network ID"),
  })
  .strict();

const additionalLocation = z
  .object({
    gatewayRegionalUrl: z.string().optional(),
    location: z.string().min(1).describe("The location name of the additional region"),
    sku: skuProperties,
    staticIps: z.array(z.string()).optional(),
    virtualNetworkConfiguration: virtualNetworkConfiguration.optional(),
  })
  .strict();

const certificateInformation = z
  .object({
    expiry: z.string().describe("Expiration date of the certificate"),
    subject: z.string().describe("Subject of the certificate"),
    thumbprint: z.string().describe("Thumbprint of the certificate"),
  })
  .strict();

const certificateConfiguration = z
  .object({
    certificate: certificateInformation.optional(),
    certificatePassword: z.string().optional(),
    encodedCertificate: z.string().optional(),
    storeName: z.enum(["CertificateAuthority", "Root"]).describe("The local certificate store"),
  })
  .strict();

const hostnameConfiguration = z
  .object({
    certificate: certificateInformation.optional(),
    certificatePassword: z.string().optional(),
    defaultSslBinding: z.boolean().optional(),
    encodedCertificate: z.string().optional(),
    hostName: z.string().min(1).describe("Hostname to configure on the service"),
    keyVaultId: z.string().optional(),
    negotiateClientCertificate: z.boolean().optional(),
    type: hostnameType,
  })
  .strict();

const hostnameConfigurationOld = z
  .object({
    certificate: certificateInformation,
    hostname: z.string().min(1).describe("Hostname to configure"),
    type: hostnameType,
  })
  .strict();

const identity = z
  .object({
    principalId: z.string().optional(),
    tenantId: z.string().optional(),
    type: z.enum(["SystemAssigned"]).describe("The identity type"),
  })
  .strict();

const baseProperties = {
  additionalLocations: z.array(additionalLocation).optional(),
  certificates: z.array(certificateConfiguration).optional(),
  createdAtUtc: z.string().optional(),
  customProperties: z.record(z.string()).optional(),
  gatewayRegionalUrl: z.string().optional(),
  gatewayUrl: z.string().optional(),
  hostnameConfigurations: z.array(hostnameConfiguration).optional(),
  managementApiUrl: z.string().optional(),
  notificationSenderEmail: z.string().max(100).optional(),
  portalUrl: z.string().optional(),
  provisioningState: z.string().optional(),
  scmUrl: z.string().optional(),
  staticIps: z.array(z.string()).optional(),
  targetProvisioningState: z.string().optional(),
  virtualNetworkConfiguration: virtualNetworkConfiguration.optional(),
  virtualNetworkType: z.enum(["None", "External", "Internal"]).optional(),
};

const resourceFields = {
  id: z.string().optional().describe("Resource ID"),
  name: z.string().optional().describe("Resource name"),
  tags: z.record(z.string()).optional().describe("Resource tags"),
  type: z.string().optional().describe("Resource type"),
};

const serviceResource = z
  .object({
    ...resourceFields,
    etag: z.string().optional(),
    identity: identity.optional(),
    location: z.string().min(1).describe("Resource location"),
    properties: z
      .object({
        ...baseProperties,
        publisherEmail: z.string().max(100).describe("Publisher email"),
        publisherName: z.string().max(100).describe("Publisher name"),
      })
      .strict(),
    sku: skuProperties,
  })
  .strict();

const serviceUpdateParameters = z
  .object({
    ...resourceFields,
    etag: z.string().optional(),
    identity: identity.optional(),
    properties: z
      .object({
        ...baseProperties,
        publisherEmail: z.string().max(100).optional(),
        publisherName: z.string().max(100).optional(),
      })
      .strict()
      .optional(),
    sku: skuProperties.optional(),
  })
  .strict();

const backupRestoreParameters = z
  .object({
    accessKey: z.string().min(1).describe("Storage account access key"),
    backupName: z.string().min(1).describe("The name of the backup file"),
    containerName: z.string().min(1).describe("Blob container name"),
    storageAccount: z.string().min(1).describe("Storage account name"),
  })
  .strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId,
    body: z
      .object({ name: z.string().describe("The name to check for availability") })
      .strict()
      .describe("Parameters supplied to the CheckNameAvailability operation"),
  })
  .strict();

const serviceListSchema = subscriptionOnly;

const serviceListByResourceGroupSchema = resourceGroupOnly;

const serviceGetSchema = serviceOnly;

const serviceDeleteSchema = serviceOnly;

const serviceCreateOrUpdateSchema = z
  .object({ ...serviceFields, body: serviceResource.describe("Service resource to create") })
  .strict();

const serviceUpdateSchema = z
  .object({ ...serviceFields, body: serviceUpdateParameters.describe("Fields to update") })
  .strict();

const serviceApplyNetworkConfigurationSchema = z
  .object({
    ...serviceFields,
    location: z
      .string()
      .optional()
      .describe("Location of the service to update for a multi-region service"),
  })
  .strict();

const serviceBackupSchema = z
  .object({ ...serviceFields, body: backupRestoreParameters.describe("Backup parameters") })
  .strict();

const serviceRestoreSchema = z
  .object({ ...serviceFields, body: backupRestoreParameters.describe("Restore parameters") })
  .strict();

const serviceGetSsoTokenSchema = serviceOnly;

const serviceUpdateHostnameSchema = z
  .object({
    ...serviceFields,
    body: z
      .object({
        delete: z.array(hostnameType).optional().describe("Hostnames types to delete"),
        update: z.array(hostnameConfigurationOld).optional().describe("Hostnames to create or update"),
      })
      .strict()
      .describe("Parameters supplied to the UpdateHostname operation"),
  })
  .strict();

const serviceUploadCertificateSchema = z
  .object({
    ...serviceFields,
    body: z
      .object({
        certificate: z.string().min(1).describe("Base64 encoded certificate"),
        certificate_password: z.string().describe("Certificate password"),
        type: hostnameType,
      })
      .strict()
      .describe("Parameters supplied to the Upload SSL certificate operation"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "api_management_operations_list",
      description: "Lists all available REST API operations of the Microsoft.ApiManagement provider.",
      method: "GET",
      path: `${PROVIDER}/operations`,
      operationId: "ApiManagementOperations_List",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(z.object({}).strict(), input, async (): Promise<OperationListResult> => client.operationsList()),
    },
    {
      name: "api_management_service_check_name_availability",
      description: "Checks availability and correctness of a name for an API Management service.",
      method: "POST",
      path: `${SUBSCRIPTIONS}${PROVIDER}/checkNameAvailability`,
      operationId: "ApiManagementService_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<ApiManagementServiceNameAvailabilityResult> =>
            client.serviceCheckNameAvailability(parsed)
        ),
    },
    {
      name: "api_management_service_list",
      description: "Lists all API Management services within an Azure subscription.",
      method: "GET",
      path: `${SUBSCRIPTIONS}${PROVIDER}/service`,
      operationId: "ApiManagementService_List",
      inputSchema: serviceListSchema,
      handler: (input) =>
        run(
          serviceListSchema,
          input,
          async (parsed): Promise<ApiManagementServiceListResult> => client.serviceList(parsed)
        ),
    },
    {
      name: "api_management_service_list_by_resource_group",
      description: "Lists all API Management services within a resource group.",
      method: "GET",
      path: SERVICE,
      operationId: "ApiManagementService_ListByResourceGroup",
      inputSchema: serviceListByResourceGroupSchema,
      handler: (input) =>
        run(
          serviceListByResourceGroupSchema,
          input,
          async (parsed): Promise<ApiManagementServiceListResult> =>
            client.serviceListByResourceGroup(parsed)
        ),
    },
    {
      name: "api_management_service_delete",
      description: "Deletes an existing API Management service.",
      method: "DELETE",
      path: SERVICE_NAME,
      operationId: "ApiManagementService_Delete",
      inputSchema: serviceDeleteSchema,
      handler: (input) =>
        run(serviceDeleteSchema, input, async (parsed): Promise<string> => {
          await client.serviceDelete(parsed);
          return "deleted";
        }),
    },
    {
      name: "api_management_service_get",
      description: "Gets an API Management service resource description.",
      method: "GET",
      path: SERVICE_NAME,
      operationId: "ApiManagementService_Get",
      inputSchema: serviceGetSchema,
      handler: (input) =>
        run(
          serviceGetSchema,
          input,
          async (parsed): Promise<ApiManagementServiceResource> => client.serviceGet(parsed)
        ),
    },
    {
      name: "api_management_service_update",
      description: "Updates an existing API Management service.",
      method: "PATCH",
      path: SERVICE_NAME,
      operationId: "ApiManagementService_Update",
      inputSchema: serviceUpdateSchema,
      handler: (input) =>
        run(
          serviceUpdateSchema,
          input,
          async (parsed): Promise<ApiManagementServiceResource> => client.serviceUpdate(parsed)
        ),
    },
    {
      name: "api_management_service_create_or_update",
      description: "Creates or updates an API Management service. This is a long running operation.",
      method: "PUT",
      path: SERVICE_NAME,
      operationId: "ApiManagementService_CreateOrUpdate",
      inputSchema: serviceCreateOrUpdateSchema,
      handler: (input) =>
        run(
          serviceCreateOrUpdateSchema,
          input,
          async (parsed): Promise<ApiManagementServiceResource> =>
            client.serviceCreateOrUpdate(parsed)
        ),
    },
    {
      name: "api_management_service_apply_network_configuration_updates",
      description:
        "Updates the Microsoft.ApiManagement resource running in the Virtual network to pick the updated network settings.",
      method: "POST",
      path: `${SERVICE_NAME}/applynetworkconfigurationupdates`,
      operationId: "ApiManagementService_ApplyNetworkConfigurationUpdates",
      inputSchema: serviceApplyNetworkConfigurationSchema,
      handler: (input) =>
        run(
          serviceApplyNetworkConfigurationSchema,
          input,
          async (parsed): Promise<ApiManagementServiceResource> =>
            client.serviceApplyNetworkConfigurationUpdates(parsed)
        ),
    },
    {
      name: "api_management_service_backup",
      description: "Creates a backup of the API Management service to the given Azure Storage Account.",
      method: "POST",
      path: `${SERVICE_NAME}/backup`,
      operationId: "ApiManagementService_Backup",
      inputSchema: serviceBackupSchema,
      handler: (input) =>
        run(
          serviceBackupSchema,
          input,
          async (parsed): Promise<ApiManagementServiceResource> => client.serviceBackup(parsed)
        ),
    },
    {
      name: "api_management_service_get_sso_token",
      description: "Gets the Single-Sign-On token for the API Management Service, valid for 5 minutes.",
      method: "POST",
      path: `${SERVICE_NAME}/getssotoken`,
      operationId: "ApiManagementService_GetSsoToken",
      inputSchema: serviceGetSsoTokenSchema,
      handler: (input) =>
        run(
          serviceGetSsoTokenSchema,
          input,
          async (parsed): Promise<ApiManagementServiceGetSsoTokenResult> =>
            client.serviceGetSsoToken(parsed)
        ),
    },
    {
      name: "api_management_service_restore",
      description: "Restores a backup of an API Management service created using the Backup operation.",
      method: "POST",
      path: `${SERVICE_NAME}/restore`,
      operationId: "ApiManagementService_Restore",
      inputSchema: serviceRestoreSchema,
      handler: (input) =>
        run(
          serviceRestoreSchema,
          input,
          async (parsed): Promise<ApiManagementServiceResource> => client.serviceRestore(parsed)
        ),
    },
    {
      name: "api_management_service_update_hostname",
      description:
        "Creates, updates, or deletes the custom hostnames for an API Management service.",
      method: "POST",
      path: `${SERVICE_NAME}/updatehostname`,
      operationId: "ApiManagementService_UpdateHostname",
      inputSchema: serviceUpdateHostnameSchema,
      handler: (input) =>
        run(
          serviceUpdateHostnameSchema,
          input,
          async (parsed): Promise<ApiManagementServiceResource> =>
            client.serviceUpdateHostname(parsed)
        ),
    },
    {
      name: "api_management_service_upload_certificate",
      description: "Uploads a custom domain SSL certificate for an API Management service.",
      method: "POST",
      path: `${SERVICE_NAME}/uploadcertificate`,
      operationId: "ApiManagementService_UploadCertificate",
      inputSchema: serviceUploadCertificateSchema,
      handler: (input) =>
        run(
          serviceUploadCertificateSchema,
          input,
          async (parsed): Promise<CertificateInformation> =>
            client.serviceUploadCertificate(parsed)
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
