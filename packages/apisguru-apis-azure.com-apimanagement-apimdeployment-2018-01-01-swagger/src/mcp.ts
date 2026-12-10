import { z } from "zod";
import { ApiManagementDeploymentClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("Subscription credentials which uniquely identify Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");

const certificateInformationSchema = z
  .object({
    expiry: z.string().describe("Expiration date of the certificate."),
    thumbprint: z.string().describe("Thumbprint of the certificate."),
    subject: z.string().describe("Subject of the certificate."),
  })
  .strict();

const skuSchema = z
  .object({
    name: z.enum(["Developer", "Standard", "Premium", "Basic"]).describe("Name of the Sku."),
    capacity: z.number().int().min(0).optional().describe("Capacity of the SKU."),
  })
  .strict();

const hostnameConfigurationSchema = z
  .object({
    type: z.enum(["Proxy", "Portal", "Management", "Scm"]).describe("Hostname type."),
    hostName: z.string().min(1).describe("Hostname to configure on the Api Management service."),
    certificate: certificateInformationSchema.optional(),
    certificatePassword: z.string().optional(),
    encodedCertificate: z.string().optional(),
    keyVaultId: z.string().optional(),
    defaultSslBinding: z.boolean().optional(),
    negotiateClientCertificate: z.boolean().optional(),
  })
  .strict();

const virtualNetworkConfigurationSchema = z
  .object({
    subnetResourceId: z.string().optional().describe("The full resource ID of a subnet."),
    subnetname: z.string().optional(),
    vnetid: z.string().optional(),
  })
  .strict();

const additionalLocationSchema = z
  .object({
    location: z.string().min(1).describe("The location name of the additional region."),
    sku: skuSchema.optional(),
    gatewayRegionalUrl: z.string().optional(),
    privateIPAddresses: z.array(z.string()).optional(),
    publicIPAddresses: z.array(z.string()).optional(),
    virtualNetworkConfiguration: virtualNetworkConfigurationSchema.optional(),
  })
  .strict();

const certificateConfigurationSchema = z
  .object({
    storeName: z.enum(["CertificateAuthority", "Root"]).describe("The certificate store location."),
    certificate: certificateInformationSchema.optional(),
    certificatePassword: z.string().optional(),
    encodedCertificate: z.string().optional(),
  })
  .strict();

const basePropertiesSchema = z
  .object({
    additionalLocations: z.array(additionalLocationSchema).optional(),
    certificates: z.array(certificateConfigurationSchema).optional(),
    createdAtUtc: z.string().optional(),
    customProperties: z.record(z.string()).optional(),
    gatewayRegionalUrl: z.string().optional(),
    gatewayUrl: z.string().optional(),
    hostnameConfigurations: z.array(hostnameConfigurationSchema).optional(),
    managementApiUrl: z.string().optional(),
    notificationSenderEmail: z.string().max(100).optional(),
    portalUrl: z.string().optional(),
    privateIPAddresses: z.array(z.string()).optional(),
    provisioningState: z.string().optional(),
    publicIPAddresses: z.array(z.string()).optional(),
    scmUrl: z.string().optional(),
    targetProvisioningState: z.string().optional(),
    virtualNetworkConfiguration: virtualNetworkConfigurationSchema.optional(),
    virtualNetworkType: z.enum(["None", "External", "Internal"]).optional(),
  })
  .strict();

const servicePropertiesSchema = basePropertiesSchema
  .extend({
    publisherEmail: z.string().max(100).describe("Publisher email."),
    publisherName: z.string().max(100).describe("Publisher name."),
  })
  .strict();

const updatePropertiesSchema = basePropertiesSchema
  .extend({
    publisherEmail: z.string().max(100).optional().describe("Publisher email."),
    publisherName: z.string().max(100).optional().describe("Publisher name."),
  })
  .strict();

const identitySchema = z
  .object({
    type: z.enum(["SystemAssigned"]).describe("The identity type."),
    principalId: z.string().optional(),
    tenantId: z.string().optional(),
  })
  .strict();

const resourceSchema = {
  id: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  tags: z.record(z.string()).optional(),
};

const serviceResourceSchema = z
  .object({
    ...resourceSchema,
    location: z.string().min(1).describe("Resource location."),
    sku: skuSchema,
    properties: servicePropertiesSchema,
    etag: z.string().optional(),
    identity: identitySchema.optional(),
  })
  .strict();

const serviceUpdateParametersSchema = z
  .object({
    ...resourceSchema,
    etag: z.string().optional(),
    identity: identitySchema.optional(),
    properties: updatePropertiesSchema.optional(),
    sku: skuSchema.optional(),
  })
  .strict();

const backupRestoreParametersSchema = z
  .object({
    storageAccount: z.string().min(1).describe("Azure Cloud Storage account name."),
    accessKey: z.string().min(1).describe("Azure Cloud Storage account access key."),
    containerName: z.string().min(1).describe("Azure Cloud Storage blob container name."),
    backupName: z.string().min(1).describe("The name of the backup file to create."),
  })
  .strict();

const checkNameAvailabilityParametersSchema = z
  .object({ name: z.string().min(1).describe("The name to check for availability.") })
  .strict();

const applyNetworkConfigurationParametersSchema = z
  .object({ location: z.string().optional().describe("Location of the Api Management service to update.") })
  .strict();

const uploadCertificateParametersSchema = z
  .object({
    type: z.enum(["Proxy", "Portal", "Management", "Scm"]).describe("Hostname type."),
    certificate: z.string().min(1).describe("Base64 encoded certificate."),
    certificate_password: z.string().describe("Certificate password."),
  })
  .strict();

const hostnameConfigurationOldSchema = z
  .object({
    type: z.enum(["Proxy", "Portal", "Management", "Scm"]),
    hostname: z.string().min(1),
    certificate: certificateInformationSchema,
  })
  .strict();

const updateHostnameParametersSchema = z
  .object({
    update: z.array(hostnameConfigurationOldSchema).optional().describe("Hostnames to create or update."),
    delete: z.array(z.enum(["Proxy", "Portal", "Management", "Scm"])).optional().describe("Hostnames types to delete."),
  })
  .strict();

const subscriptionScope = { subscriptionId };
const resourceGroupScope = { ...subscriptionScope, resourceGroupName };
const serviceScope = { ...resourceGroupScope, serviceName };

export const OperationsListInput = z.object({}).strict();

export const CheckNameAvailabilityInput = z
  .object({ ...subscriptionScope, body: checkNameAvailabilityParametersSchema })
  .strict();

export const ServiceListInput = z
  .object({
    ...subscriptionScope,
    filter: z.string().min(1).optional().describe("OData filter expression."),
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
  })
  .strict();

export const ServiceListByResourceGroupInput = z
  .object({
    ...resourceGroupScope,
    filter: z.string().min(1).optional().describe("OData filter expression."),
    top: z.number().int().min(1).optional().describe("Number of records to return."),
    skip: z.number().int().min(0).optional().describe("Number of records to skip."),
  })
  .strict();

export const ServiceDeleteInput = z.object(serviceScope).strict();

export const ServiceGetInput = z.object(serviceScope).strict();

export const ServiceUpdateInput = z
  .object({ ...serviceScope, body: serviceUpdateParametersSchema.describe("Update parameters.") })
  .strict();

export const ServiceCreateOrUpdateInput = z
  .object({ ...serviceScope, body: serviceResourceSchema.describe("Create or Update parameters.") })
  .strict();

export const ServiceApplyNetworkConfigurationUpdatesInput = z
  .object({
    ...serviceScope,
    body: applyNetworkConfigurationParametersSchema
      .optional()
      .describe("Parameters supplied to the Apply Network Configuration operation."),
  })
  .strict();

export const ServiceBackupInput = z
  .object({ ...serviceScope, body: backupRestoreParametersSchema.describe("Backup parameters.") })
  .strict();

export const ServiceGetSsoTokenInput = z.object(serviceScope).strict();

export const ServiceRestoreInput = z
  .object({ ...serviceScope, body: backupRestoreParametersSchema.describe("Restore parameters.") })
  .strict();

export const ServiceSkusListAvailableInput = z.object(serviceScope).strict();

export const ServiceUploadCertificateInput = z
  .object({ ...serviceScope, body: uploadCertificateParametersSchema.describe("Upload certificate parameters.") })
  .strict();

export const ServiceUpdateHostnameInput = z
  .object({ ...serviceScope, body: updateHostnameParametersSchema.describe("Update hostname parameters.") })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const OPERATIONS_PATH = "/providers/Microsoft.ApiManagement/operations";
const CHECK_NAME_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability";
const SERVICES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service";
const SERVICES_BY_RG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service";
const SERVICE_PATH = `${SERVICES_BY_RG_PATH}/{serviceName}`;

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ApiManagementDeploymentClient(options);
  return [
    {
      name: "apim_operations_list",
      description: "Lists all of the available REST API operations of the Microsoft.ApiManagement provider.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "ApiManagementOperations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        OperationsListInput.parse(input);
        return client.listOperations();
      },
    },
    {
      name: "apim_service_check_name_availability",
      description: "Checks availability and correctness of a name for an API Management service.",
      method: "POST",
      path: CHECK_NAME_PATH,
      operationId: "ApiManagementService_CheckNameAvailability",
      inputSchema: CheckNameAvailabilityInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CheckNameAvailabilityInput.parse(input);
        return client.checkNameAvailability(parsed);
      },
    },
    {
      name: "apim_service_list",
      description: "Lists all API Management services within an Azure subscription.",
      method: "GET",
      path: SERVICES_PATH,
      operationId: "ApiManagementService_List",
      inputSchema: ServiceListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServiceListInput.parse(input);
        return client.listServices(parsed);
      },
    },
    {
      name: "apim_service_list_by_resource_group",
      description: "List all API Management services within a resource group.",
      method: "GET",
      path: SERVICES_BY_RG_PATH,
      operationId: "ApiManagementService_ListByResourceGroup",
      inputSchema: ServiceListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServiceListByResourceGroupInput.parse(input);
        return client.listServicesByResourceGroup(parsed);
      },
    },
    {
      name: "apim_service_delete",
      description: "Deletes an existing API Management service.",
      method: "DELETE",
      path: SERVICE_PATH,
      operationId: "ApiManagementService_Delete",
      inputSchema: ServiceDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServiceDeleteInput.parse(input);
        await client.deleteService(parsed);
        return { deleted: true };
      },
    },
    {
      name: "apim_service_get",
      description: "Gets an API Management service resource description.",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "ApiManagementService_Get",
      inputSchema: ServiceGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServiceGetInput.parse(input);
        return client.getService(parsed);
      },
    },
    {
      name: "apim_service_update",
      description: "Updates an existing API Management service.",
      method: "PATCH",
      path: SERVICE_PATH,
      operationId: "ApiManagementService_Update",
      inputSchema: ServiceUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServiceUpdateInput.parse(input);
        return client.updateService(parsed);
      },
    },
    {
      name: "apim_service_create_or_update",
      description: "Creates or updates an API Management service.",
      method: "PUT",
      path: SERVICE_PATH,
      operationId: "ApiManagementService_CreateOrUpdate",
      inputSchema: ServiceCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServiceCreateOrUpdateInput.parse(input);
        return client.createOrUpdateService(parsed);
      },
    },
    {
      name: "apim_service_apply_network_configuration_updates",
      description: "Updates the Microsoft.ApiManagement resource running in the Virtual network to pick the updated network settings.",
      method: "POST",
      path: `${SERVICE_PATH}/applynetworkconfigurationupdates`,
      operationId: "ApiManagementService_ApplyNetworkConfigurationUpdates",
      inputSchema: ServiceApplyNetworkConfigurationUpdatesInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServiceApplyNetworkConfigurationUpdatesInput.parse(input);
        return client.applyNetworkConfigurationUpdates(parsed);
      },
    },
    {
      name: "apim_service_backup",
      description: "Creates a backup of the API Management service to the given Azure Storage Account.",
      method: "POST",
      path: `${SERVICE_PATH}/backup`,
      operationId: "ApiManagementService_Backup",
      inputSchema: ServiceBackupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServiceBackupInput.parse(input);
        return client.backup(parsed);
      },
    },
    {
      name: "apim_service_get_sso_token",
      description: "Gets the Single-Sign-On token for the API Management Service which is valid for 5 Minutes.",
      method: "POST",
      path: `${SERVICE_PATH}/getssotoken`,
      operationId: "ApiManagementService_GetSsoToken",
      inputSchema: ServiceGetSsoTokenInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServiceGetSsoTokenInput.parse(input);
        return client.getSsoToken(parsed);
      },
    },
    {
      name: "apim_service_restore",
      description: "Restores a backup of an API Management service.",
      method: "POST",
      path: `${SERVICE_PATH}/restore`,
      operationId: "ApiManagementService_Restore",
      inputSchema: ServiceRestoreInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServiceRestoreInput.parse(input);
        return client.restore(parsed);
      },
    },
    {
      name: "apim_service_skus_list_available",
      description: "Gets all available SKU for a given API Management service.",
      method: "GET",
      path: `${SERVICE_PATH}/skus`,
      operationId: "ApiManagementServiceSkus_ListAvailableServiceSkus",
      inputSchema: ServiceSkusListAvailableInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServiceSkusListAvailableInput.parse(input);
        return client.listAvailableServiceSkus(parsed);
      },
    },
    {
      name: "apim_service_upload_certificate",
      description: "Upload Custom Domain SSL certificate for an API Management service.",
      method: "POST",
      path: `${SERVICE_PATH}/updatecertificate`,
      operationId: "ApiManagementService_UploadCertificate",
      inputSchema: ServiceUploadCertificateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServiceUploadCertificateInput.parse(input);
        return client.uploadCertificate(parsed);
      },
    },
    {
      name: "apim_service_update_hostname",
      description: "Creates, updates, or deletes the custom hostnames for an API Management service.",
      method: "POST",
      path: `${SERVICE_PATH}/updatehostname`,
      operationId: "ApiManagementService_UpdateHostname",
      inputSchema: ServiceUpdateHostnameInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ServiceUpdateHostnameInput.parse(input);
        return client.updateHostname(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
