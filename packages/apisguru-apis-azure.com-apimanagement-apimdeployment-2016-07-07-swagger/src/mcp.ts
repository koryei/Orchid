import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AdditionalRegion,
  type ApiManagementServiceBackupRestoreParameters,
  type ApiManagementServiceBaseParameters,
  type ApiManagementServiceCheckNameAvailabilityParameters,
  type ApiManagementServiceGetSsoTokenResult,
  type ApiManagementServiceListResult,
  type ApiManagementServiceManageDeploymentsParameters,
  type ApiManagementServiceNameAvailabilityResult,
  type ApiManagementServiceResource,
  type ApiManagementServiceUpdateHostnameParameters,
  type ApiManagementServiceUploadCertificateParameters,
  type CertificateInformation,
  type ClientOptions,
  type HostnameConfiguration,
  type VirtualNetworkConfiguration,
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

/** Semantic MCP server exposing every operation of the API Management deployment service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimdeployment-2016-07-07-swagger";
const SERVER_VERSION = "0.0.1";

const PROVIDER_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement";
const SERVICE_COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/";
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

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
  .describe("Client API version override (defaults to 2016-07-07)");

const skuTypeSchema = z.enum(["Developer", "Standard", "Premium"]);
const hostnameTypeSchema = z.enum(["Proxy", "Portal", "Management", "Scm"]);
const virtualNetworkTypeSchema = z.enum(["None", "External", "Internal"]);

const virtualNetworkConfigurationSchema = z
  .object({
    location: z.string().optional(),
    subnetResourceId: z.string().optional(),
    subnetname: z.string().optional(),
    vnetid: z.string().optional(),
  })
  .strict()
  .describe("Configuration of a virtual network to which the API Management service is deployed");

const certificateInformationSchema = z
  .object({
    expiry: z.string().describe("Expiration date of the certificate in ISO 8601 format"),
    subject: z.string().describe("Subject of the certificate"),
    thumbprint: z.string().describe("Thumbprint of the certificate"),
  })
  .strict();

const hostnameConfigurationSchema = z
  .object({
    certificate: certificateInformationSchema,
    hostname: z.string().min(1),
    type: hostnameTypeSchema,
  })
  .strict();

const additionalRegionSchema = z
  .object({
    location: z.string().min(1),
    skuType: skuTypeSchema,
    skuUnitCount: z.number().int().min(1).max(10).optional(),
    staticIPs: z.array(z.string()).optional(),
    vpnconfiguration: virtualNetworkConfigurationSchema.optional(),
  })
  .strict();

const servicePropertiesSchema = z
  .object({
    additionalLocations: z.array(additionalRegionSchema).optional(),
    addresserEmail: z.string().optional(),
    createdAtUtc: z.string().optional(),
    customProperties: z.record(z.string()).optional(),
    hostnameConfigurations: z.array(hostnameConfigurationSchema).optional(),
    managementApiUrl: z.string().optional(),
    portalUrl: z.string().optional(),
    provisioningState: z.string().optional(),
    publisherEmail: z.string().max(100),
    publisherName: z.string(),
    runtimeUrl: z.string().optional(),
    scmUrl: z.string().optional(),
    staticIPs: z.array(z.string()).optional(),
    targetProvisioningState: z.string().optional(),
    vpnType: virtualNetworkTypeSchema.optional(),
    vpnconfiguration: virtualNetworkConfigurationSchema.optional(),
  })
  .strict();

const skuPropertiesSchema = z
  .object({
    capacity: z.number().int().min(0).optional(),
    name: skuTypeSchema,
  })
  .strict();

const serviceBaseParametersSchema = z
  .object({
    properties: servicePropertiesSchema.optional(),
    sku: skuPropertiesSchema.optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict();

const serviceResourceSchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    location: z.string().min(1),
    name: z.string().optional(),
    properties: servicePropertiesSchema,
    sku: skuPropertiesSchema,
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict();

const backupRestoreSchema = z
  .object({
    accessKey: z.string().min(1).describe("Azure Cloud Storage account access key"),
    backupName: z.string().min(1).describe("The name of the backup file"),
    containerName: z.string().min(1).describe("Azure Cloud Storage blob container name"),
    storageAccount: z.string().min(1).describe("Azure Cloud Storage account name"),
  })
  .strict();

const checkNameAvailabilityBodySchema = z
  .object({ name: z.string().min(1).describe("The name to check for availability") })
  .strict();

const manageDeploymentsBodySchema = z
  .object({
    additionalLocations: z.array(additionalRegionSchema).optional(),
    location: z.string().min(1),
    skuType: skuTypeSchema.optional(),
    skuUnitCount: z.number().int().min(1).optional(),
    vpnConfiguration: virtualNetworkConfigurationSchema.optional(),
    vpnType: virtualNetworkTypeSchema.optional(),
  })
  .strict();

const updateHostnameBodySchema = z
  .object({
    delete: z.array(hostnameTypeSchema).optional(),
    update: z.array(hostnameConfigurationSchema).optional(),
  })
  .strict();

const uploadCertificateBodySchema = z
  .object({
    certificate: z.string().min(1).describe("Base64 encoded certificate"),
    certificate_password: z.string().min(1).describe("Certificate password"),
    type: hostnameTypeSchema,
  })
  .strict();

const subscriptionFields = {
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
};

const resourceGroupFields = {
  ...subscriptionFields,
  resourceGroupName: resourceGroupNameSchema,
};

const serviceFields = {
  ...resourceGroupFields,
  serviceName: serviceNameSchema,
};

const subscriptionSchema = z.object(subscriptionFields).strict();
const resourceGroupSchema = z.object(resourceGroupFields).strict();
const serviceSchema = z.object(serviceFields).strict();
const checkNameAvailabilitySchema = z
  .object({ ...subscriptionFields, body: checkNameAvailabilityBodySchema })
  .strict();
const serviceWithBaseBodySchema = z
  .object({ ...serviceFields, body: serviceBaseParametersSchema })
  .strict();
const serviceWithResourceBodySchema = z
  .object({ ...serviceFields, body: serviceResourceSchema })
  .strict();
const serviceWithBackupBodySchema = z
  .object({ ...serviceFields, body: backupRestoreSchema })
  .strict();
const serviceWithManageDeploymentsBodySchema = z
  .object({ ...serviceFields, body: manageDeploymentsBodySchema })
  .strict();
const serviceWithHostnameBodySchema = z
  .object({ ...serviceFields, body: updateHostnameBodySchema })
  .strict();
const serviceWithCertificateBodySchema = z
  .object({ ...serviceFields, body: uploadCertificateBodySchema })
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
      name: "api_management_services_check_name_availability",
      description:
        "Checks availability and correctness of a name for an API Management service via POST .../providers/Microsoft.ApiManagement/checkNameAvailability.",
      method: "POST",
      path: `${PROVIDER_PATH}/checkNameAvailability`,
      operationId: "ApiManagementServices_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<ApiManagementServiceNameAvailabilityResult> =>
            client.checkNameAvailability(
              { subscriptionId: parsed.subscriptionId },
              parsed.body as ApiManagementServiceCheckNameAvailabilityParameters,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "api_management_services_list",
      description:
        "Lists all API Management services within an Azure subscription via GET .../providers/Microsoft.ApiManagement/service/.",
      method: "GET",
      path: `${PROVIDER_PATH}/service/`,
      operationId: "ApiManagementServices_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ApiManagementServiceListResult> =>
          client.list({ subscriptionId: parsed.subscriptionId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "api_management_services_list_by_resource_group",
      description:
        "Lists all API Management services within a resource group via GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/.",
      method: "GET",
      path: SERVICE_COLLECTION_PATH,
      operationId: "ApiManagementServices_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ApiManagementServiceListResult> =>
          client.listByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_services_delete",
      description: "Deletes an existing API Management service via DELETE .../service/{serviceName}.",
      method: "DELETE",
      path: SERVICE_PATH,
      operationId: "ApiManagementServices_Delete",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<void> =>
          client.delete(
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
      name: "api_management_services_get",
      description:
        "Gets an API Management service resource description via GET .../service/{serviceName}.",
      method: "GET",
      path: SERVICE_PATH,
      operationId: "ApiManagementServices_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<ApiManagementServiceResource> =>
          client.get(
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
      name: "api_management_services_update",
      description: "Updates an existing API Management service via PATCH .../service/{serviceName}.",
      method: "PATCH",
      path: SERVICE_PATH,
      operationId: "ApiManagementServices_Update",
      inputSchema: serviceWithBaseBodySchema,
      handler: (input) =>
        run(serviceWithBaseBodySchema, input, async (parsed): Promise<ApiManagementServiceResource> =>
          client.update(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body as ApiManagementServiceBaseParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_services_create_or_update",
      description:
        "Creates or updates an API Management service (long running operation) via PUT .../service/{serviceName}.",
      method: "PUT",
      path: SERVICE_PATH,
      operationId: "ApiManagementServices_CreateOrUpdate",
      inputSchema: serviceWithResourceBodySchema,
      handler: (input) =>
        run(serviceWithResourceBodySchema, input, async (parsed): Promise<ApiManagementServiceResource> =>
          client.createOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body as ApiManagementServiceResource,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_services_backup",
      description:
        "Creates a backup of the API Management service to the given Azure Storage Account via POST .../service/{serviceName}/backup.",
      method: "POST",
      path: `${SERVICE_PATH}/backup`,
      operationId: "ApiManagementServices_Backup",
      inputSchema: serviceWithBackupBodySchema,
      handler: (input) =>
        run(serviceWithBackupBodySchema, input, async (parsed): Promise<ApiManagementServiceResource> =>
          client.backup(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body as ApiManagementServiceBackupRestoreParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_services_get_sso_token",
      description:
        "Gets the Single-Sign-On token (valid 5 minutes) for the API Management service via GET .../service/{serviceName}/getssotoken.",
      method: "GET",
      path: `${SERVICE_PATH}/getssotoken`,
      operationId: "ApiManagementServices_GetSsoToken",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<ApiManagementServiceGetSsoTokenResult> =>
          client.getSsoToken(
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
      name: "api_management_services_manage_deployments",
      description:
        "Manages deployments of an API Management service (SKU, units, tier, VPN) via POST .../service/{serviceName}/managedeployments.",
      method: "POST",
      path: `${SERVICE_PATH}/managedeployments`,
      operationId: "ApiManagementServices_ManageDeployments",
      inputSchema: serviceWithManageDeploymentsBodySchema,
      handler: (input) =>
        run(serviceWithManageDeploymentsBodySchema, input, async (parsed): Promise<ApiManagementServiceResource> =>
          client.manageDeployments(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body as ApiManagementServiceManageDeploymentsParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_services_restore",
      description:
        "Restores a backup created with the Backup operation onto the service via POST .../service/{serviceName}/restore.",
      method: "POST",
      path: `${SERVICE_PATH}/restore`,
      operationId: "ApiManagementServices_Restore",
      inputSchema: serviceWithBackupBodySchema,
      handler: (input) =>
        run(serviceWithBackupBodySchema, input, async (parsed): Promise<ApiManagementServiceResource> =>
          client.restore(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body as ApiManagementServiceBackupRestoreParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_services_upload_certificate",
      description:
        "Uploads a custom domain SSL certificate for the service via POST .../service/{serviceName}/updatecertificate.",
      method: "POST",
      path: `${SERVICE_PATH}/updatecertificate`,
      operationId: "ApiManagementServices_UploadCertificate",
      inputSchema: serviceWithCertificateBodySchema,
      handler: (input) =>
        run(serviceWithCertificateBodySchema, input, async (parsed): Promise<CertificateInformation> =>
          client.uploadCertificate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body as ApiManagementServiceUploadCertificateParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "api_management_services_update_hostname",
      description:
        "Creates, updates or deletes custom hostnames for the service via POST .../service/{serviceName}/updatehostname.",
      method: "POST",
      path: `${SERVICE_PATH}/updatehostname`,
      operationId: "ApiManagementServices_UpdateHostname",
      inputSchema: serviceWithHostnameBodySchema,
      handler: (input) =>
        run(serviceWithHostnameBodySchema, input, async (parsed): Promise<ApiManagementServiceResource> =>
          client.updateHostname(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            parsed.body as ApiManagementServiceUpdateHostnameParameters,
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

export type {
  AdditionalRegion,
  ClientOptions,
  HostnameConfiguration,
  VirtualNetworkConfiguration,
};
