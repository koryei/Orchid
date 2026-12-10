/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management resource manager API (`2022-04-01-preview`).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link ApimClient}.
 */
import { z } from "zod";
import { ApimClient } from "./client";

/** A single MCP tool exposing one ARM operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ApimClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ApimClient) => Promise<unknown>;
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
    handler: (args: unknown, client: ApimClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const subscriptionId = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9._-]+$/, "Subscription ids are GUIDs or simple identifiers")
  .optional()
  .describe("Azure subscription id; defaults to the client's configured subscription");

const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[A-Za-z0-9._()-]+$/, "Resource group names are alphanumeric with . _ ( ) -")
  .describe("Name of the Azure resource group");

const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[A-Za-z0-9-]+$/, "API Management service names are alphanumeric with dashes")
  .describe("Name of the API Management service instance");

// ---- ARM payload schemas --------------------------------------------------

const skuSchema = z
  .object({
    name: z.enum(["Developer", "Standard", "Premium", "Basic", "Consumption", "Isolated"]).describe("SKU tier"),
    capacity: z.number().int().min(0).max(100).describe("Number of deployed units of the SKU"),
  })
  .strict();

const hostnameConfigurationSchema = z
  .object({
    type: z.enum(["Proxy", "Portal", "Management", "Scm", "DeveloperPortal"]).describe("Hostname type"),
    hostName: z.string().min(1).max(253).describe("Hostname configured on the service"),
    keyVaultId: z.string().optional().describe("Key Vault secret URL holding the SSL certificate"),
    identityClientId: z.string().optional().describe("Managed identity client id able to read the Key Vault"),
    encodedCertificate: z.string().optional().describe("Base64 encoded certificate"),
    certificatePassword: z.string().optional().describe("Certificate password"),
    defaultSslBinding: z.boolean().optional().describe("Use this certificate as the default SSL binding"),
    negotiateClientCertificate: z.boolean().optional().describe("Always negotiate a client certificate"),
    certificateSource: z.enum(["Managed", "KeyVault", "Custom", "BuiltIn"]).optional().describe("Certificate source"),
    certificateStatus: z.enum(["Completed", "Failed", "InProgress"]).optional().describe("Certificate status"),
  })
  .strict();

const virtualNetworkConfigurationSchema = z
  .object({
    subnetResourceId: z
      .string()
      .regex(
        /^\/subscriptions\/[^/]*\/resourceGroups\/[^/]*\/providers\/Microsoft.(ClassicNetwork|Network)\/virtualNetworks\/[^/]*\/subnets\/[^/]*$/,
        "Subnet resource id must point at a Microsoft.Network subnet"
      )
      .optional()
      .describe("Full resource id of the subnet to deploy into"),
  })
  .strict();

const additionalLocationSchema = z
  .object({
    location: z.string().min(1).describe("Azure region name"),
    sku: skuSchema,
    zones: z.array(z.string()).optional().describe("Availability zones"),
    publicIpAddressId: z.string().optional().describe("Standard SKU public IP resource id"),
    virtualNetworkConfiguration: virtualNetworkConfigurationSchema.optional(),
    natGatewayState: z.enum(["Enabled", "Disabled"]).optional().describe("NAT gateway state"),
    disableGateway: z.boolean().optional().describe("Disable the gateway in this region"),
  })
  .strict();

const apiVersionConstraintSchema = z
  .object({ minApiVersion: z.string().optional().describe("Minimum control plane API version") })
  .strict();

const servicePropertiesSchema = z
  .object({
    publisherEmail: z.string().min(1).max(100).describe("Publisher email"),
    publisherName: z.string().min(1).max(100).describe("Publisher name"),
    notificationSenderEmail: z.string().max(100).optional().describe("Sender address for notifications"),
    hostnameConfigurations: z.array(hostnameConfigurationSchema).max(10).optional().describe("Custom hostnames"),
    publicIpAddressId: z.string().optional().describe("Standard SKU public IP resource id"),
    publicNetworkAccess: z.enum(["Enabled", "Disabled"]).optional().describe("Public endpoint access"),
    virtualNetworkConfiguration: virtualNetworkConfigurationSchema.optional(),
    additionalLocations: z.array(additionalLocationSchema).optional().describe("Additional regions"),
    customProperties: z.record(z.string(), z.string()).optional().describe("Custom gateway properties"),
    enableClientCertificate: z.boolean().optional().describe("Require a client certificate on the gateway"),
    natGatewayState: z.enum(["Enabled", "Disabled"]).optional().describe("NAT gateway state"),
    disableGateway: z.boolean().optional().describe("Disable the master-region gateway"),
    virtualNetworkType: z.enum(["None", "External", "Internal"]).optional().describe("Virtual network type"),
    apiVersionConstraint: apiVersionConstraintSchema.optional(),
    restore: z.boolean().optional().describe("Undelete a soft-deleted service"),
  })
  .strict();

const identitySchema = z
  .object({
    type: z
      .enum(["SystemAssigned", "UserAssigned", "SystemAssigned, UserAssigned", "None"])
      .describe("Identity type"),
    userAssignedIdentities: z
      .record(
        z.string(),
        z.object({ principalId: z.string().optional(), clientId: z.string().optional() }).strict()
      )
      .optional()
      .describe("User assigned identities keyed by ARM resource id"),
  })
  .strict();

const serviceResourceSchema = z
  .object({
    location: z.string().min(1).describe("Azure region of the service"),
    sku: skuSchema,
    properties: servicePropertiesSchema,
    identity: identitySchema.optional(),
    zones: z.array(z.string()).optional().describe("Availability zones"),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags"),
  })
  .strict();

const serviceUpdateParametersSchema = z
  .object({
    properties: servicePropertiesSchema.partial().optional(),
    sku: skuSchema.optional(),
    identity: identitySchema.optional(),
    zones: z.array(z.string()).optional().describe("Availability zones"),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags"),
  })
  .strict();

const backupRestoreSchema = z
  .object({
    storageAccount: z.string().min(1).max(256).describe("Azure storage account name"),
    containerName: z.string().min(1).max(256).describe("Blob container holding the backup"),
    backupName: z.string().min(1).max(256).describe("Backup blob name"),
    accessType: z
      .enum(["AccessKey", "SystemAssignedManagedIdentity", "UserAssignedManagedIdentity"])
      .optional()
      .describe("How to authenticate against the storage account"),
    accessKey: z.string().optional().describe("Storage access key, required for AccessKey"),
    clientId: z.string().optional().describe("Client id for UserAssignedManagedIdentity"),
  })
  .strict();

const checkNameAvailabilitySchema = z
  .object({ name: z.string().min(1).max(50).describe("Candidate service name") })
  .strict();

const applyNetworkConfigurationSchema = z
  .object({
    location: z.string().optional().describe("Region to update for a multi-region service"),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "api_management_operations_list",
    description: "Lists all REST API operations available from the Microsoft.ApiManagement provider.",
    method: "GET",
    path: "/providers/Microsoft.ApiManagement/operations",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.listOperations(),
  }),
  defineTool({
    name: "api_management_service_skus_list_available_service_skus",
    description: "Lists the SKUs available for a given API Management service instance.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/skus",
    inputSchema: z.object({ subscriptionId, resourceGroupName, serviceName }).strict(),
    handler: (input, client) =>
      client.listAvailableServiceSkus(input.resourceGroupName, input.serviceName, input.subscriptionId),
  }),
  defineTool({
    name: "api_management_service_restore",
    description: "Restores an API Management service from a backup stored in an Azure storage account.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/restore",
    inputSchema: z
      .object({ subscriptionId, resourceGroupName, serviceName, body: backupRestoreSchema })
      .strict(),
    handler: (input, client) =>
      client.restoreService(input.resourceGroupName, input.serviceName, input.body, input.subscriptionId),
  }),
  defineTool({
    name: "api_management_service_backup",
    description: "Backs up an API Management service into an Azure storage account.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/backup",
    inputSchema: z
      .object({ subscriptionId, resourceGroupName, serviceName, body: backupRestoreSchema })
      .strict(),
    handler: (input, client) =>
      client.backupService(input.resourceGroupName, input.serviceName, input.body, input.subscriptionId),
  }),
  defineTool({
    name: "api_management_service_create_or_update",
    description: "Creates or updates an API Management service instance.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    inputSchema: z
      .object({ subscriptionId, resourceGroupName, serviceName, body: serviceResourceSchema })
      .strict(),
    handler: (input, client) =>
      client.createOrUpdateService(input.resourceGroupName, input.serviceName, input.body, input.subscriptionId),
  }),
  defineTool({
    name: "api_management_service_update",
    description: "Updates the configuration of an existing API Management service instance.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    inputSchema: z
      .object({ subscriptionId, resourceGroupName, serviceName, body: serviceUpdateParametersSchema })
      .strict(),
    handler: (input, client) =>
      client.updateService(input.resourceGroupName, input.serviceName, input.body, input.subscriptionId),
  }),
  defineTool({
    name: "api_management_service_get",
    description: "Fetches the resource description of an API Management service instance.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    inputSchema: z.object({ subscriptionId, resourceGroupName, serviceName }).strict(),
    handler: (input, client) => client.getService(input.resourceGroupName, input.serviceName, input.subscriptionId),
  }),
  defineTool({
    name: "api_management_service_delete",
    description: "Deletes an API Management service instance and all of its resources.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}",
    inputSchema: z.object({ subscriptionId, resourceGroupName, serviceName }).strict(),
    handler: (input, client) => client.deleteService(input.resourceGroupName, input.serviceName, input.subscriptionId),
  }),
  defineTool({
    name: "api_management_service_migrate_to_stv2",
    description: "Upgrades an API Management service to the stv2 compute platform. This change is irreversible.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/migrateToStv2",
    inputSchema: z.object({ subscriptionId, resourceGroupName, serviceName }).strict(),
    handler: (input, client) => client.migrateToStv2(input.resourceGroupName, input.serviceName, input.subscriptionId),
  }),
  defineTool({
    name: "api_management_service_list_by_resource_group",
    description: "Lists every API Management service inside a resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service",
    inputSchema: z.object({ subscriptionId, resourceGroupName }).strict(),
    handler: (input, client) => client.listServicesByResourceGroup(input.resourceGroupName, input.subscriptionId),
  }),
  defineTool({
    name: "api_management_service_list",
    description: "Lists every API Management service inside an Azure subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/service",
    inputSchema: z.object({ subscriptionId }).strict(),
    handler: (input, client) => client.listServices(input.subscriptionId),
  }),
  defineTool({
    name: "api_management_service_get_sso_token",
    description: "Gets a Single-Sign-On token for the publisher portal, valid for five minutes.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/getssotoken",
    inputSchema: z.object({ subscriptionId, resourceGroupName, serviceName }).strict(),
    handler: (input, client) => client.getSsoToken(input.resourceGroupName, input.serviceName, input.subscriptionId),
  }),
  defineTool({
    name: "api_management_service_check_name_availability",
    description: "Checks availability and correctness of a candidate API Management service name.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/checkNameAvailability",
    inputSchema: z.object({ subscriptionId, body: checkNameAvailabilitySchema }).strict(),
    handler: (input, client) => client.checkNameAvailability(input.body, input.subscriptionId),
  }),
  defineTool({
    name: "api_management_service_get_domain_ownership_identifier",
    description: "Gets the custom domain ownership identifier for an API Management service.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/getDomainOwnershipIdentifier",
    inputSchema: z.object({ subscriptionId }).strict(),
    handler: (input, client) => client.getDomainOwnershipIdentifier(input.subscriptionId),
  }),
  defineTool({
    name: "api_management_service_apply_network_configuration_updates",
    description: "Applies pending DNS and network configuration updates to a virtual network deployed service.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/applynetworkconfigurationupdates",
    inputSchema: z
      .object({ subscriptionId, resourceGroupName, serviceName, body: applyNetworkConfigurationSchema.optional() })
      .strict(),
    handler: (input, client) =>
      client.applyNetworkConfigurationUpdates(
        input.resourceGroupName,
        input.serviceName,
        input.body,
        input.subscriptionId
      ),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: ApimClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
