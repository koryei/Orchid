import { z } from "zod";
import {
  ApiError,
  KeyVaultClient,
  type CheckNameAvailabilityResult,
  type DeletedVault,
  type DeletedVaultListResult,
  type PrivateEndpointConnection,
  type PrivateLinkResourceListResult,
  type ResourceListResult,
  type Vault,
  type VaultAccessPolicyParameters,
  type VaultListResult,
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

/** Semantic MCP server exposing every operation of the Key Vault management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-keyvault-2019-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Azure subscription id that forms part of every request URI");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("Name of the resource group that contains the key vault");
const vaultNameSchema = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[a-zA-Z0-9-]+$/, "vault names are 3-24 alphanumerics or dashes")
  .describe("Name of the key vault");
const locationSchema = z.string().min(1).describe("Azure location of the vault, e.g. westus");
const privateEndpointConnectionNameSchema = z
  .string()
  .min(1)
  .describe("Name of the private endpoint connection associated with the key vault");

const permissionsSchema = z
  .object({
    keys: z.array(z.string()).optional().describe("Permissions to keys"),
    secrets: z.array(z.string()).optional().describe("Permissions to secrets"),
    certificates: z.array(z.string()).optional().describe("Permissions to certificates"),
    storage: z.array(z.string()).optional().describe("Permissions to storage accounts"),
  })
  .strict();

const accessPolicyEntrySchema = z
  .object({
    tenantId: z.string().min(1).describe("Azure Active Directory tenant id"),
    objectId: z.string().min(1).describe("Object id of the user, service principal or group"),
    applicationId: z.string().optional().describe("Application id of the requesting principal"),
    permissions: permissionsSchema,
  })
  .strict();

const skuSchema = z
  .object({
    family: z.literal("A").optional().describe("SKU family name"),
    name: z.enum(["standard", "premium"]).describe("Standard or premium vault"),
  })
  .strict();

const ipRuleSchema = z
  .object({ value: z.string().min(1).describe("IPv4 address or CIDR range") })
  .strict();
const virtualNetworkRuleSchema = z
  .object({ id: z.string().min(1).describe("Full resource id of a vnet subnet") })
  .strict();

const networkAclsSchema = z
  .object({
    bypass: z.enum(["AzureServices", "None"]).optional(),
    defaultAction: z.enum(["Allow", "Deny"]).optional(),
    ipRules: z.array(ipRuleSchema).optional(),
    virtualNetworkRules: z.array(virtualNetworkRuleSchema).optional(),
  })
  .strict();

const vaultPropertiesSchema = z
  .object({
    tenantId: z.string().min(1).describe("Azure Active Directory tenant id"),
    sku: skuSchema,
    accessPolicies: z.array(accessPolicyEntrySchema).optional(),
    vaultUri: z.string().optional(),
    enabledForDeployment: z.boolean().optional(),
    enabledForDiskEncryption: z.boolean().optional(),
    enabledForTemplateDeployment: z.boolean().optional(),
    enableSoftDelete: z.boolean().optional(),
    enablePurgeProtection: z.boolean().optional(),
    createMode: z.enum(["recover", "default"]).optional(),
    networkAcls: networkAclsSchema.optional(),
  })
  .strict();

const privateEndpointConnectionPropertiesSchema = z
  .object({
    privateEndpoint: z.object({ id: z.string().optional() }).strict().optional(),
    privateLinkServiceConnectionState: z
      .object({
        status: z.enum(["Pending", "Approved", "Rejected", "Disconnected"]).optional(),
        description: z.string().optional(),
        actionRequired: z.string().optional(),
      })
      .strict()
      .optional(),
    provisioningState: z
      .enum(["Succeeded", "Creating", "Updating", "Deleting", "Failed", "Disconnected"])
      .optional(),
  })
  .strict();

const privateEndpointConnectionSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: privateEndpointConnectionPropertiesSchema.optional(),
  })
  .strict();

const accessPolicyParametersSchema = z
  .object({
    properties: z.object({ accessPolicies: z.array(accessPolicyEntrySchema) }).strict(),
  })
  .strict();

const checkNameAvailabilitySchema = z
  .object({
    name: z.string().min(1).describe("The vault name to validate"),
    type: z.literal("Microsoft.KeyVault/vaults"),
  })
  .strict();

const vaultNamePathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    vaultName: vaultNameSchema,
  })
  .strict();

const privateEndpointPathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    vaultName: vaultNameSchema,
    privateEndpointConnectionName: privateEndpointConnectionNameSchema,
  })
  .strict();

const deletedVaultPathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    vaultName: vaultNameSchema,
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
export function createMcpTools(client: KeyVaultClient): readonly McpTool[] {
  return [
    {
      name: "vaults_check_name_availability",
      description:
        "Check that a key vault name is valid and not already in use (POST /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/checkNameAvailability).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/checkNameAvailability",
      operationId: "Vaults_CheckNameAvailability",
      inputSchema: z
        .object({ subscriptionId: subscriptionIdSchema, body: checkNameAvailabilitySchema })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ subscriptionId: subscriptionIdSchema, body: checkNameAvailabilitySchema })
            .strict(),
          input,
          async (parsed): Promise<CheckNameAvailabilityResult> =>
            client.checkNameAvailability(parsed.subscriptionId, parsed.body)
        ),
    },
    {
      name: "vaults_list_deleted",
      description:
        "List the soft-deleted key vaults of a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/deletedVaults).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/deletedVaults",
      operationId: "Vaults_ListDeleted",
      inputSchema: z.object({ subscriptionId: subscriptionIdSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionIdSchema }).strict(),
          input,
          async (parsed): Promise<DeletedVaultListResult> =>
            client.listDeletedVaults(parsed.subscriptionId)
        ),
    },
    {
      name: "vaults_get_deleted",
      description:
        "Get one soft-deleted key vault by location and name (GET /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/locations/{location}/deletedVaults/{vaultName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/locations/{location}/deletedVaults/{vaultName}",
      operationId: "Vaults_GetDeleted",
      inputSchema: deletedVaultPathSchema,
      handler: (input) =>
        run(
          deletedVaultPathSchema,
          input,
          async (parsed): Promise<DeletedVault> =>
            client.getDeletedVault(parsed.subscriptionId, parsed.location, parsed.vaultName)
        ),
    },
    {
      name: "vaults_purge_deleted",
      description:
        "Permanently purge a soft-deleted key vault (POST /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/locations/{location}/deletedVaults/{vaultName}/purge).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/locations/{location}/deletedVaults/{vaultName}/purge",
      operationId: "Vaults_PurgeDeleted",
      inputSchema: deletedVaultPathSchema,
      handler: (input) =>
        run(
          deletedVaultPathSchema,
          input,
          async (parsed): Promise<void> =>
            client.purgeDeletedVault(parsed.subscriptionId, parsed.location, parsed.vaultName)
        ),
    },
    {
      name: "vaults_list_by_subscription",
      description:
        "List the key vaults of a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/vaults).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/vaults",
      operationId: "Vaults_ListBySubscription",
      inputSchema: z.object({ subscriptionId: subscriptionIdSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionIdSchema }).strict(),
          input,
          async (parsed): Promise<VaultListResult> =>
            client.listVaultsBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "vaults_list_by_resource_group",
      description:
        "List the key vaults of a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults",
      operationId: "Vaults_ListByResourceGroup",
      inputSchema: z
        .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
            .strict(),
          input,
          async (parsed): Promise<VaultListResult> =>
            client.listVaultsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "vaults_delete",
      description:
        "Delete a key vault (DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      operationId: "Vaults_Delete",
      inputSchema: vaultNamePathSchema,
      handler: (input) =>
        run(
          vaultNamePathSchema,
          input,
          async (parsed): Promise<void> =>
            client.deleteVault(parsed.subscriptionId, parsed.resourceGroupName, parsed.vaultName)
        ),
    },
    {
      name: "vaults_get",
      description:
        "Get a key vault (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      operationId: "Vaults_Get",
      inputSchema: vaultNamePathSchema,
      handler: (input) =>
        run(
          vaultNamePathSchema,
          input,
          async (parsed): Promise<Vault> =>
            client.getVault(parsed.subscriptionId, parsed.resourceGroupName, parsed.vaultName)
        ),
    },
    {
      name: "vaults_update",
      description:
        "Patch a key vault (PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      operationId: "Vaults_Update",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          vaultName: vaultNameSchema,
          tags: z.record(z.string()).optional(),
          properties: vaultPropertiesSchema.partial().optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              vaultName: vaultNameSchema,
              tags: z.record(z.string()).optional(),
              properties: vaultPropertiesSchema.partial().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<Vault> =>
            client.updateVault(parsed.subscriptionId, parsed.resourceGroupName, parsed.vaultName, {
              tags: parsed.tags,
              properties: parsed.properties,
            })
        ),
    },
    {
      name: "vaults_create_or_update",
      description:
        "Create or update a key vault (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      operationId: "Vaults_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          vaultName: vaultNameSchema,
          location: z.string().min(1).describe("Supported Azure location of the vault"),
          tags: z.record(z.string()).optional(),
          properties: vaultPropertiesSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              vaultName: vaultNameSchema,
              location: z.string().min(1),
              tags: z.record(z.string()).optional(),
              properties: vaultPropertiesSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Vault> =>
            client.createOrUpdateVault(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.vaultName,
              { location: parsed.location, tags: parsed.tags, properties: parsed.properties }
            )
        ),
    },
    {
      name: "vaults_update_access_policy",
      description:
        "Add, replace or remove access policies of a key vault (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/accessPolicies/{operationKind}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/accessPolicies/{operationKind}",
      operationId: "Vaults_UpdateAccessPolicy",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          vaultName: vaultNameSchema,
          operationKind: z.enum(["add", "replace", "remove"]).describe("Access policy update kind"),
          body: accessPolicyParametersSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              vaultName: vaultNameSchema,
              operationKind: z.enum(["add", "replace", "remove"]),
              body: accessPolicyParametersSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<VaultAccessPolicyParameters> =>
            client.updateAccessPolicy(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.vaultName,
              parsed.operationKind,
              parsed.body
            )
        ),
    },
    {
      name: "private_endpoint_connections_delete",
      description:
        "Delete a private endpoint connection of a key vault (DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateEndpointConnections/{privateEndpointConnectionName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateEndpointConnections/{privateEndpointConnectionName}",
      operationId: "PrivateEndpointConnections_Delete",
      inputSchema: privateEndpointPathSchema,
      handler: (input) =>
        run(
          privateEndpointPathSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnection | undefined> =>
            client.deletePrivateEndpointConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.vaultName,
              parsed.privateEndpointConnectionName
            )
        ),
    },
    {
      name: "private_endpoint_connections_get",
      description:
        "Get a private endpoint connection of a key vault (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateEndpointConnections/{privateEndpointConnectionName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateEndpointConnections/{privateEndpointConnectionName}",
      operationId: "PrivateEndpointConnections_Get",
      inputSchema: privateEndpointPathSchema,
      handler: (input) =>
        run(
          privateEndpointPathSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnection> =>
            client.getPrivateEndpointConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.vaultName,
              parsed.privateEndpointConnectionName
            )
        ),
    },
    {
      name: "private_endpoint_connections_put",
      description:
        "Approve or update a private endpoint connection of a key vault (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateEndpointConnections/{privateEndpointConnectionName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateEndpointConnections/{privateEndpointConnectionName}",
      operationId: "PrivateEndpointConnections_Put",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          vaultName: vaultNameSchema,
          privateEndpointConnectionName: privateEndpointConnectionNameSchema,
          body: privateEndpointConnectionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              vaultName: vaultNameSchema,
              privateEndpointConnectionName: privateEndpointConnectionNameSchema,
              body: privateEndpointConnectionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<PrivateEndpointConnection> =>
            client.putPrivateEndpointConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.vaultName,
              parsed.privateEndpointConnectionName,
              parsed.body
            )
        ),
    },
    {
      name: "private_link_resources_list_by_vault",
      description:
        "List the private link resources supported by a key vault (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateLinkResources).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/privateLinkResources",
      operationId: "PrivateLinkResources_ListByVault",
      inputSchema: vaultNamePathSchema,
      handler: (input) =>
        run(
          vaultNamePathSchema,
          input,
          async (parsed): Promise<PrivateLinkResourceListResult> =>
            client.listPrivateLinkResources(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.vaultName
            )
        ),
    },
    {
      name: "vaults_list",
      description:
        "List the vault resources of a subscription through the ARM resources endpoint (GET /subscriptions/{subscriptionId}/resources).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resources",
      operationId: "Vaults_List",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          filter: z
            .string()
            .min(1)
            .describe("OData filter, e.g. resourceType eq 'Microsoft.KeyVault/vaults'"),
          top: z.number().int().positive().optional().describe("Maximum number of results"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              filter: z.string().min(1),
              top: z.number().int().positive().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<ResourceListResult> =>
            client.listResources(parsed.subscriptionId, { filter: parsed.filter, top: parsed.top })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: KeyVaultClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new KeyVaultClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new KeyVaultClient());
