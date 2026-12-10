/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management resource provider (`2021-01-01-preview`).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ApiManagementClient}.
 */
import { z } from "zod";
import { ApiManagementClient } from "./client";

/** A single MCP tool exposing one management-plane operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ApiManagementClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ApiManagementClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: ApiManagementClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const subscriptionId = z.string().uuid().describe("Azure subscription identifier (GUID)");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "Invalid Azure resource group name")
  .describe("Azure resource group name");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z0-9-]+$/, "API Management service names allow letters, digits and dashes")
  .describe("API Management service name");

const skuName = z.enum(["Developer", "Standard", "Premium", "Basic", "Consumption", "Isolated"]);

const skuProperties = z
  .object({
    name: skuName.describe("SKU tier"),
    capacity: z.number().int().nonnegative().describe("Number of deployed SKU units"),
  })
  .strict();

const certificateInformation = z
  .object({
    expiry: z.string().describe("Certificate expiration timestamp (ISO 8601)"),
    thumbprint: z.string().min(1),
    subject: z.string().min(1),
  })
  .strict();

const certificateConfiguration = z
  .object({
    encodedCertificate: z.string().optional(),
    certificatePassword: z.string().optional(),
    storeName: z.enum(["CertificateAuthority", "Root"]),
    certificate: certificateInformation.optional(),
  })
  .strict();

const hostnameConfiguration = z
  .object({
    type: z.enum(["Proxy", "Portal", "Management", "Scm", "DeveloperPortal"]),
    hostName: z.string().min(1),
    keyVaultId: z.string().optional(),
    identityClientId: z.string().optional(),
    encodedCertificate: z.string().optional(),
    certificatePassword: z.string().optional(),
    defaultSslBinding: z.boolean().optional(),
    negotiateClientCertificate: z.boolean().optional(),
    certificate: certificateInformation.optional(),
    certificateSource: z.enum(["Managed", "KeyVault", "Custom", "BuiltIn"]).optional(),
    certificateStatus: z.enum(["Completed", "Failed", "InProgress"]).optional(),
  })
  .strict();

const virtualNetworkConfiguration = z
  .object({
    subnetResourceId: z.string().optional(),
  })
  .strict();

const additionalLocation = z
  .object({
    location: z.string().min(1),
    sku: skuProperties,
    zones: z.array(z.string()).optional(),
    publicIpAddressId: z.string().optional(),
    virtualNetworkConfiguration: virtualNetworkConfiguration.optional(),
    disableGateway: z.boolean().optional(),
  })
  .strict();

const identity = z
  .object({
    type: z.enum(["SystemAssigned", "UserAssigned", "SystemAssigned, UserAssigned", "None"]),
    userAssignedIdentities: z
      .record(z.string(), z.object({ principalId: z.string().optional(), clientId: z.string().optional() }).strict())
      .optional(),
  })
  .strict();

const serviceProperties = z
  .object({
    publisherEmail: z.string().email().max(100),
    publisherName: z.string().min(1).max(100),
    notificationSenderEmail: z.string().max(100).optional(),
    hostnameConfigurations: z.array(hostnameConfiguration).optional(),
    publicIpAddressId: z.string().optional(),
    virtualNetworkConfiguration: virtualNetworkConfiguration.optional(),
    additionalLocations: z.array(additionalLocation).optional(),
    customProperties: z.record(z.string(), z.string()).optional(),
    certificates: z.array(certificateConfiguration).optional(),
    enableClientCertificate: z.boolean().optional(),
    disableGateway: z.boolean().optional(),
    virtualNetworkType: z.enum(["None", "External", "Internal"]).optional(),
    apiVersionConstraint: z.object({ minApiVersion: z.string().optional() }).strict().optional(),
    restore: z.boolean().optional(),
  })
  .strict();

const updateProperties = z
  .object({
    publisherEmail: z.string().email().max(100).optional(),
    publisherName: z.string().min(1).max(100).optional(),
    notificationSenderEmail: z.string().max(100).optional(),
    hostnameConfigurations: z.array(hostnameConfiguration).optional(),
    publicIpAddressId: z.string().optional(),
    virtualNetworkConfiguration: virtualNetworkConfiguration.optional(),
    additionalLocations: z.array(additionalLocation).optional(),
    customProperties: z.record(z.string(), z.string()).optional(),
    certificates: z.array(certificateConfiguration).optional(),
    enableClientCertificate: z.boolean().optional(),
    disableGateway: z.boolean().optional(),
    virtualNetworkType: z.enum(["None", "External", "Internal"]).optional(),
    apiVersionConstraint: z.object({ minApiVersion: z.string().optional() }).strict().optional(),
    restore: z.boolean().optional(),
  })
  .strict();

const resourceTags = z.record(z.string(), z.string()).optional();

const serviceResourceBody = z
  .object({
    location: z.string().min(1),
    sku: skuProperties,
    properties: serviceProperties,
    identity: identity.optional(),
    zones: z.array(z.string()).optional(),
    tags: resourceTags,
  })
  .strict();

const serviceUpdateBody = z
  .object({
    properties: updateProperties.optional(),
    sku: skuProperties.optional(),
    identity: identity.optional(),
    zones: z.array(z.string()).optional(),
    tags: resourceTags,
  })
  .strict();

const backupRestoreBody = z
  .object({
    storageAccount: z.string().min(1).describe("Azure Storage account name"),
    accessKey: z.string().min(1).describe("Azure Storage account access key"),
    containerName: z.string().min(1).describe("Blob container name"),
    backupName: z.string().min(1).describe("Backup file name"),
  })
  .strict();

const applyNetworkBody = z
  .object({
    location: z.string().optional().describe("Region to update; omit to update all regions"),
  })
  .strict();

const servicePathParams = z.object({ subscriptionId, resourceGroupName, serviceName }).strict();

const SERVICE_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service";
const PROVIDER_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement";

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_operations",
    description: "Lists all REST API operations available from the Microsoft.ApiManagement provider.",
    method: "GET",
    path: `/providers/Microsoft.ApiManagement/operations`,
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.listOperations(),
  }),
  defineTool({
    name: "list_available_service_skus",
    description: "Lists the SKUs available for a given API Management service instance.",
    method: "GET",
    path: `${SERVICE_PATH}/{serviceName}/skus`,
    inputSchema: servicePathParams,
    handler: (input, client) => client.listAvailableServiceSkus(input.subscriptionId, input.resourceGroupName, input.serviceName),
  }),
  defineTool({
    name: "restore_service",
    description: "Restores an API Management service from a backup blob created by backup_service.",
    method: "POST",
    path: `${SERVICE_PATH}/{serviceName}/restore`,
    inputSchema: z.object({ subscriptionId, resourceGroupName, serviceName, body: backupRestoreBody }).strict(),
    handler: (input, client) => client.restore(input.subscriptionId, input.resourceGroupName, input.serviceName, input.body),
  }),
  defineTool({
    name: "backup_service",
    description: "Creates a backup of the API Management service in the given Azure Storage account.",
    method: "POST",
    path: `${SERVICE_PATH}/{serviceName}/backup`,
    inputSchema: z.object({ subscriptionId, resourceGroupName, serviceName, body: backupRestoreBody }).strict(),
    handler: (input, client) => client.backup(input.subscriptionId, input.resourceGroupName, input.serviceName, input.body),
  }),
  defineTool({
    name: "create_or_update_service",
    description: "Creates or fully updates an API Management service instance.",
    method: "PUT",
    path: `${SERVICE_PATH}/{serviceName}`,
    inputSchema: z.object({ subscriptionId, resourceGroupName, serviceName, body: serviceResourceBody }).strict(),
    handler: (input, client) => client.createOrUpdate(input.subscriptionId, input.resourceGroupName, input.serviceName, input.body),
  }),
  defineTool({
    name: "update_service",
    description: "Partially updates an existing API Management service instance.",
    method: "PATCH",
    path: `${SERVICE_PATH}/{serviceName}`,
    inputSchema: z.object({ subscriptionId, resourceGroupName, serviceName, body: serviceUpdateBody }).strict(),
    handler: (input, client) => client.update(input.subscriptionId, input.resourceGroupName, input.serviceName, input.body),
  }),
  defineTool({
    name: "get_service",
    description: "Gets the resource description of an API Management service.",
    method: "GET",
    path: `${SERVICE_PATH}/{serviceName}`,
    inputSchema: servicePathParams,
    handler: (input, client) => client.get(input.subscriptionId, input.resourceGroupName, input.serviceName),
  }),
  defineTool({
    name: "delete_service",
    description: "Deletes an existing API Management service instance.",
    method: "DELETE",
    path: `${SERVICE_PATH}/{serviceName}`,
    inputSchema: servicePathParams,
    handler: (input, client) => client.delete(input.subscriptionId, input.resourceGroupName, input.serviceName),
  }),
  defineTool({
    name: "list_services_by_resource_group",
    description: "Lists all API Management services inside a resource group.",
    method: "GET",
    path: SERVICE_PATH,
    inputSchema: z.object({ subscriptionId, resourceGroupName }).strict(),
    handler: (input, client) => client.listByResourceGroup(input.subscriptionId, input.resourceGroupName),
  }),
  defineTool({
    name: "list_services",
    description: "Lists all API Management services inside a subscription.",
    method: "GET",
    path: `${PROVIDER_PATH}/service`,
    inputSchema: z.object({ subscriptionId }).strict(),
    handler: (input, client) => client.list(input.subscriptionId),
  }),
  defineTool({
    name: "get_sso_token",
    description: "Gets the single-sign-on token for the API Management service publisher portal (valid 5 minutes).",
    method: "POST",
    path: `${SERVICE_PATH}/{serviceName}/getssotoken`,
    inputSchema: servicePathParams,
    handler: (input, client) => client.getSsoToken(input.subscriptionId, input.resourceGroupName, input.serviceName),
  }),
  defineTool({
    name: "check_name_availability",
    description: "Checks availability and correctness of a name for a new API Management service.",
    method: "POST",
    path: `${PROVIDER_PATH}/checkNameAvailability`,
    inputSchema: z.object({ subscriptionId, body: z.object({ name: z.string().min(1) }).strict() }).strict(),
    handler: (input, client) => client.checkNameAvailability(input.subscriptionId, input.body),
  }),
  defineTool({
    name: "get_domain_ownership_identifier",
    description: "Gets the custom domain ownership identifier for an API Management service.",
    method: "POST",
    path: `${PROVIDER_PATH}/getDomainOwnershipIdentifier`,
    inputSchema: z.object({ subscriptionId }).strict(),
    handler: (input, client) => client.getDomainOwnershipIdentifier(input.subscriptionId),
  }),
  defineTool({
    name: "apply_network_configuration_updates",
    description: "Updates the service running in a virtual network to pick up DNS changes.",
    method: "POST",
    path: `${SERVICE_PATH}/{serviceName}/applynetworkconfigurationupdates`,
    inputSchema: z.object({ subscriptionId, resourceGroupName, serviceName, body: applyNetworkBody.optional() }).strict(),
    handler: (input, client) =>
      client.applyNetworkConfigurationUpdates(input.subscriptionId, input.resourceGroupName, input.serviceName, input.body),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: ApiManagementClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
