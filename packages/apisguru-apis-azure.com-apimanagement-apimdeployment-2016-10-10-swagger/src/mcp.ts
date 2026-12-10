import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CertificateInformation,
  type ClientOptions,
  type ApiManagementServiceGetSsoTokenResult,
  type ApiManagementServiceListResult,
  type ApiManagementServiceNameAvailabilityResult,
  type ApiManagementServiceResource,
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

/** Semantic MCP server exposing every operation of the deployment service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimdeployment-2016-10-10-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP_BASE = `${SUBSCRIPTION_BASE}/resourceGroups/{resourceGroupName}`;
const SERVICE_BASE = `${RESOURCE_GROUP_BASE}/providers/Microsoft.ApiManagement/service/{serviceName}`;
const SERVICE_COLLECTION = `${RESOURCE_GROUP_BASE}/providers/Microsoft.ApiManagement/service/`;
const OPERATIONS_PATH = "/providers/Microsoft.ApiManagement/operations";
const CHECK_NAME_PATH = `${SUBSCRIPTION_BASE}/providers/Microsoft.ApiManagement/checkNameAvailability`;
const SUBSCRIPTION_SERVICES_PATH = `${SUBSCRIPTION_BASE}/providers/Microsoft.ApiManagement/service/`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-10-10)");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const groupFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  apiVersion: apiVersionSchema,
};

const hostnameTypeSchema = z.enum(["Proxy", "Portal", "Management", "Scm"]).describe("Hostname type");

const skuTypeSchema = z.enum(["Developer", "Standard", "Premium"]).describe("SKU tier of the service");

const vpnTypeSchema = z
  .enum(["None", "External", "Internal"])
  .describe("Virtual network deployment mode: None, External (internet facing) or Internal (intranet facing)");

const certificateInformationSchema = z
  .object({
    expiry: z.string().describe("Expiration date of the certificate"),
    thumbprint: z.string().describe("Thumbprint of the certificate"),
    subject: z.string().describe("Subject of the certificate"),
  })
  .strict();

const hostnameConfigurationSchema = z
  .object({
    type: hostnameTypeSchema,
    hostname: z.string().min(1).describe("Hostname"),
    certificate: certificateInformationSchema,
  })
  .strict();

const virtualNetworkConfigurationSchema = z
  .object({
    location: z.string().optional().describe("The location of the virtual network"),
    subnetResourceId: z.string().optional().describe("Full resource ID of the subnet to deploy the service in"),
    subnetname: z.string().optional().describe("The name of the subnet"),
    vnetid: z.string().optional().describe("The virtual network ID, typically a GUID"),
  })
  .strict();

const additionalRegionSchema = z
  .object({
    location: z.string().min(1).describe("The location name of the additional region"),
    skuType: skuTypeSchema,
    skuUnitCount: z.number().int().min(1).max(10).optional().describe("The SKU unit count at the location"),
    staticIPs: z.array(z.string()).optional().describe("Static IP addresses of the location's virtual machines"),
    vpnconfiguration: virtualNetworkConfigurationSchema.optional(),
  })
  .strict();

const skuPropertiesSchema = z
  .object({
    name: skuTypeSchema,
    capacity: z.number().int().min(1).optional().describe("Number of deployed units of the SKU"),
  })
  .strict();

const servicePropertiesSchema = z
  .object({
    publisherEmail: z.string().min(1).max(100).describe("Publisher email"),
    publisherName: z.string().min(1).describe("Publisher name"),
    vpnType: vpnTypeSchema.optional(),
    vpnconfiguration: virtualNetworkConfigurationSchema.optional(),
    addresserEmail: z.string().optional().describe("Addresser email"),
    customProperties: z.record(z.string()).optional().describe("Custom properties of the service"),
    hostnameConfigurations: z.array(hostnameConfigurationSchema).optional(),
    additionalLocations: z.array(additionalRegionSchema).optional(),
  })
  .strict();

const serviceResourceSchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: servicePropertiesSchema,
    sku: skuPropertiesSchema,
  })
  .strict();

const serviceUpdateParametersSchema = z
  .object({
    properties: servicePropertiesSchema.optional(),
    sku: skuPropertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
    name: z.string().min(1).describe("The name to check for availability"),
  })
  .strict();

const backupRestoreSchema = z
  .object({
    ...serviceFields,
    storageAccount: z.string().min(1).describe("Azure storage account used to place or retrieve the backup"),
    accessKey: z.string().min(1).describe("Storage account access key"),
    containerName: z.string().min(1).describe("Blob container name"),
    backupName: z.string().min(1).describe("The name of the backup file"),
  })
  .strict();

const manageDeploymentsSchema = z
  .object({
    ...serviceFields,
    location: z.string().min(1).describe("Location of the service Azure data center"),
    skuType: skuTypeSchema,
    skuUnitCount: z.number().int().min(1).optional().describe("SKU unit count, defaults to 1"),
    additionalLocations: z.array(additionalRegionSchema).optional(),
    vpnConfiguration: virtualNetworkConfigurationSchema.optional(),
    vpnType: vpnTypeSchema.optional(),
  })
  .strict();

const updateHostnameSchema = z
  .object({
    ...serviceFields,
    update: z.array(hostnameConfigurationSchema).optional().describe("Hostnames to create or update"),
    delete: z.array(hostnameTypeSchema).optional().describe("Hostname types to delete"),
  })
  .strict();

const uploadCertificateSchema = z
  .object({
    ...serviceFields,
    type: hostnameTypeSchema,
    certificate: z.string().min(1).describe("Base64 encoded certificate"),
    certificate_password: z.string().min(1).describe("Certificate password"),
  })
  .strict();

const serviceSchema = z.object(serviceFields).strict();
const groupSchema = z.object(groupFields).strict();
const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();
const apiVersionOnlySchema = z.object({ apiVersion: apiVersionSchema }).strict();
const createOrUpdateSchema = z
  .object({ ...serviceFields, body: serviceResourceSchema.describe("Service resource to create or update") })
  .strict();
const updateSchema = z
  .object({ ...serviceFields, body: serviceUpdateParametersSchema.describe("Service properties to patch") })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof ApiError) {
    return { content: [{ type: "text", text: `${error.status}: ${error.message}` }], isError: true };
  }
  if (error instanceof z.ZodError) {
    const detail = error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    return { content: [{ type: "text", text: `Invalid input: ${detail}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: message }], isError: true };
}

function createHandler<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  execute: (input: z.infer<Schema>) => Promise<Out>
): (input: unknown) => Promise<McpToolResult> {
  return async (input: unknown): Promise<McpToolResult> => {
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      return errorResult(parsed.error);
    }
    try {
      return textResult(await execute(parsed.data));
    } catch (error) {
      return errorResult(error);
    }
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "api_management_operations_list",
      description:
        "Lists all available REST API operations of the Microsoft.ApiManagement provider via GET /providers/Microsoft.ApiManagement/operations.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "ApiManagementOperations_List",
      inputSchema: apiVersionOnlySchema,
      handler: createHandler(apiVersionOnlySchema, (input): Promise<OperationListResult> =>
        client.operationsList({ apiVersion: input.apiVersion })
      ),
    },
    {
      name: "api_management_services_check_name_availability",
      description:
        "Checks availability and correctness of a name for an API Management service via POST .../checkNameAvailability.",
      method: "POST",
      path: CHECK_NAME_PATH,
      operationId: "ApiManagementServices_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: createHandler(
        checkNameAvailabilitySchema,
        (input): Promise<ApiManagementServiceNameAvailabilityResult> =>
          client.servicesCheckNameAvailability(
            input.subscriptionId,
            { name: input.name },
            { apiVersion: input.apiVersion }
          )
      ),
    },
    {
      name: "api_management_services_list",
      description:
        "Lists all API Management services within an Azure subscription via GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service/.",
      method: "GET",
      path: SUBSCRIPTION_SERVICES_PATH,
      operationId: "ApiManagementServices_List",
      inputSchema: subscriptionSchema,
      handler: createHandler(subscriptionSchema, (input): Promise<ApiManagementServiceListResult> =>
        client.servicesList(input.subscriptionId, { apiVersion: input.apiVersion })
      ),
    },
    {
      name: "api_management_services_list_by_resource_group",
      description:
        "Lists all API Management services within a resource group via GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/.",
      method: "GET",
      path: SERVICE_COLLECTION,
      operationId: "ApiManagementServices_ListByResourceGroup",
      inputSchema: groupSchema,
      handler: createHandler(groupSchema, (input): Promise<ApiManagementServiceListResult> =>
        client.servicesListByResourceGroup(
          { subscriptionId: input.subscriptionId, resourceGroupName: input.resourceGroupName },
          { apiVersion: input.apiVersion }
        )
      ),
    },
    {
      name: "api_management_services_delete",
      description: "Deletes an existing API Management service via DELETE .../service/{serviceName}.",
      method: "DELETE",
      path: SERVICE_BASE,
      operationId: "ApiManagementServices_Delete",
      inputSchema: serviceSchema,
      handler: createHandler(serviceSchema, (input): Promise<void> =>
        client.servicesDelete(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            serviceName: input.serviceName,
          },
          { apiVersion: input.apiVersion }
        )
      ),
    },
    {
      name: "api_management_services_get",
      description: "Gets an API Management service resource description via GET .../service/{serviceName}.",
      method: "GET",
      path: SERVICE_BASE,
      operationId: "ApiManagementServices_Get",
      inputSchema: serviceSchema,
      handler: createHandler(serviceSchema, (input): Promise<ApiManagementServiceResource> =>
        client.servicesGet(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            serviceName: input.serviceName,
          },
          { apiVersion: input.apiVersion }
        )
      ),
    },
    {
      name: "api_management_services_update",
      description:
        "Updates an existing API Management service via PATCH .../service/{serviceName}; this is a long running operation.",
      method: "PATCH",
      path: SERVICE_BASE,
      operationId: "ApiManagementServices_Update",
      inputSchema: updateSchema,
      handler: createHandler(
        updateSchema,
        (input): Promise<ApiManagementServiceResource | undefined> =>
          client.servicesUpdate(
            {
              subscriptionId: input.subscriptionId,
              resourceGroupName: input.resourceGroupName,
              serviceName: input.serviceName,
            },
            input.body,
            { apiVersion: input.apiVersion }
          )
      ),
    },
    {
      name: "api_management_services_create_or_update",
      description:
        "Creates or updates an API Management service via PUT .../service/{serviceName}; this long running operation can take several minutes.",
      method: "PUT",
      path: SERVICE_BASE,
      operationId: "ApiManagementServices_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: createHandler(
        createOrUpdateSchema,
        (input): Promise<ApiManagementServiceResource> =>
          client.servicesCreateOrUpdate(
            {
              subscriptionId: input.subscriptionId,
              resourceGroupName: input.resourceGroupName,
              serviceName: input.serviceName,
            },
            input.body,
            { apiVersion: input.apiVersion }
          )
      ),
    },
    {
      name: "api_management_services_apply_network_configuration_updates",
      description:
        "Updates the Microsoft.ApiManagement resource running in the virtual network to pick up updated network settings via POST .../applynetworkconfigurationupdates.",
      method: "POST",
      path: `${SERVICE_BASE}/applynetworkconfigurationupdates`,
      operationId: "ApiManagementServices_ApplyNetworkConfigurationUpdates",
      inputSchema: serviceSchema,
      handler: createHandler(
        serviceSchema,
        (input): Promise<ApiManagementServiceResource | undefined> =>
          client.servicesApplyNetworkConfigurationUpdates(
            {
              subscriptionId: input.subscriptionId,
              resourceGroupName: input.resourceGroupName,
              serviceName: input.serviceName,
            },
            { apiVersion: input.apiVersion }
          )
      ),
    },
    {
      name: "api_management_services_backup",
      description:
        "Creates a backup of the API Management service to the given Azure storage account via POST .../backup.",
      method: "POST",
      path: `${SERVICE_BASE}/backup`,
      operationId: "ApiManagementServices_Backup",
      inputSchema: backupRestoreSchema,
      handler: createHandler(
        backupRestoreSchema,
        (input): Promise<ApiManagementServiceResource | undefined> =>
          client.servicesBackup(
            {
              subscriptionId: input.subscriptionId,
              resourceGroupName: input.resourceGroupName,
              serviceName: input.serviceName,
            },
            {
              storageAccount: input.storageAccount,
              accessKey: input.accessKey,
              containerName: input.containerName,
              backupName: input.backupName,
            },
            { apiVersion: input.apiVersion }
          )
      ),
    },
    {
      name: "api_management_services_get_sso_token",
      description:
        "Gets the single-sign-on token, valid for five minutes, for the API Management service via POST .../getssotoken.",
      method: "POST",
      path: `${SERVICE_BASE}/getssotoken`,
      operationId: "ApiManagementServices_GetSsoToken",
      inputSchema: serviceSchema,
      handler: createHandler(serviceSchema, (input): Promise<ApiManagementServiceGetSsoTokenResult> =>
        client.servicesGetSsoToken(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            serviceName: input.serviceName,
          },
          { apiVersion: input.apiVersion }
        )
      ),
    },
    {
      name: "api_management_services_manage_deployments",
      description:
        "Manages deployments of an API Management service (SKU, units, tier and VPN configuration) via POST .../managedeployments.",
      method: "POST",
      path: `${SERVICE_BASE}/managedeployments`,
      operationId: "ApiManagementServices_ManageDeployments",
      inputSchema: manageDeploymentsSchema,
      handler: createHandler(
        manageDeploymentsSchema,
        (input): Promise<ApiManagementServiceResource | undefined> =>
          client.servicesManageDeployments(
            {
              subscriptionId: input.subscriptionId,
              resourceGroupName: input.resourceGroupName,
              serviceName: input.serviceName,
            },
            {
              location: input.location,
              skuType: input.skuType,
              skuUnitCount: input.skuUnitCount,
              additionalLocations: input.additionalLocations,
              vpnConfiguration: input.vpnConfiguration,
              vpnType: input.vpnType,
            },
            { apiVersion: input.apiVersion }
          )
      ),
    },
    {
      name: "api_management_services_restore",
      description:
        "Restores a backup of an API Management service created with the backup operation via POST .../restore.",
      method: "POST",
      path: `${SERVICE_BASE}/restore`,
      operationId: "ApiManagementServices_Restore",
      inputSchema: backupRestoreSchema,
      handler: createHandler(
        backupRestoreSchema,
        (input): Promise<ApiManagementServiceResource | undefined> =>
          client.servicesRestore(
            {
              subscriptionId: input.subscriptionId,
              resourceGroupName: input.resourceGroupName,
              serviceName: input.serviceName,
            },
            {
              storageAccount: input.storageAccount,
              accessKey: input.accessKey,
              containerName: input.containerName,
              backupName: input.backupName,
            },
            { apiVersion: input.apiVersion }
          )
      ),
    },
    {
      name: "api_management_services_update_hostname",
      description:
        "Creates, updates or deletes custom hostnames for an API Management service via POST .../updatehostname.",
      method: "POST",
      path: `${SERVICE_BASE}/updatehostname`,
      operationId: "ApiManagementServices_UpdateHostname",
      inputSchema: updateHostnameSchema,
      handler: createHandler(
        updateHostnameSchema,
        (input): Promise<ApiManagementServiceResource | undefined> =>
          client.servicesUpdateHostname(
            {
              subscriptionId: input.subscriptionId,
              resourceGroupName: input.resourceGroupName,
              serviceName: input.serviceName,
            },
            { update: input.update, delete: input.delete },
            { apiVersion: input.apiVersion }
          )
      ),
    },
    {
      name: "api_management_services_upload_certificate",
      description:
        "Uploads a custom domain SSL certificate for an API Management service via POST .../uploadcertificate.",
      method: "POST",
      path: `${SERVICE_BASE}/uploadcertificate`,
      operationId: "ApiManagementServices_UploadCertificate",
      inputSchema: uploadCertificateSchema,
      handler: createHandler(uploadCertificateSchema, (input): Promise<CertificateInformation> =>
        client.servicesUploadCertificate(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            serviceName: input.serviceName,
          },
          {
            type: input.type,
            certificate: input.certificate,
            certificate_password: input.certificate_password,
          },
          { apiVersion: input.apiVersion }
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
