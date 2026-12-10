import { z } from "zod";
import {
  ApiError,
  KeyVaultClient,
  type CheckNameAvailabilityResult,
  type DeletedVault,
  type DeletedVaultListResult,
  type ResourceListResult,
  type Vault,
  type VaultAccessPolicyParameters,
  type VaultListResult,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  type: "text";
  text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  content: McpTextContent[];
  isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Key Vault management API. */
export interface McpServer {
  name: string;
  version: string;
  tools: readonly McpTool[];
  listTools(): { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-keyvault-2018-02-14-preview-swagger";
const SERVER_VERSION = "0.0.1";
const CHECK_NAME_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/checkNameAvailability";
const DELETED_VAULTS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/deletedVaults";
const DELETED_VAULT_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/locations/{location}/deletedVaults/{vaultName}";
const PURGE_DELETED_VAULT_PATH = `${DELETED_VAULT_PATH}/purge`;
const VAULTS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/vaults";
const RESOURCE_GROUP_VAULTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults";
const VAULT_PATH = `${RESOURCE_GROUP_VAULTS_PATH}/{vaultName}`;
const ACCESS_POLICY_PATH = `${VAULT_PATH}/accessPolicies/{operationKind}`;
const RESOURCES_PATH = "/subscriptions/{subscriptionId}/resources";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client's configured subscription.");

const resourceGroupNameSchema = z.string().min(1).describe("Resource group containing the vault.");

const vaultNameSchema = z
  .string()
  .regex(/^[a-zA-Z0-9-]{3,24}$/)
  .describe("Vault name, 3-24 alphanumeric or dash characters.");

const locationSchema = z.string().min(1).describe("Azure region of the vault, for example 'westus'.");

const topSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Maximum number of results to return.");

const permissionsSchema = z
  .object({
    certificates: z.array(z.string()).optional().describe("Certificate permissions."),
    keys: z.array(z.string()).optional().describe("Key permissions."),
    secrets: z.array(z.string()).optional().describe("Secret permissions."),
    storage: z.array(z.string()).optional().describe("Storage account permissions."),
  })
  .strict()
  .describe("Permissions granted to the identity.");

const accessPolicyEntrySchema = z
  .object({
    applicationId: z.string().optional().describe("Application id acting on behalf of a principal."),
    objectId: z.string().describe("Object id of a user, service principal or security group."),
    permissions: permissionsSchema,
    tenantId: z.string().describe("Azure Active Directory tenant id."),
  })
  .strict();

const skuSchema = z
  .object({
    family: z.literal("A").describe("SKU family."),
    name: z.enum(["standard", "premium"]).describe("Standard or premium vault."),
  })
  .strict();

const networkRuleSetSchema = z
  .object({
    bypass: z.enum(["AzureServices", "None"]).optional().describe("Traffic allowed to bypass rules."),
    defaultAction: z.enum(["Allow", "Deny"]).optional().describe("Action when no rule matches."),
    ipRules: z
      .array(z.object({ value: z.string() }).strict())
      .optional()
      .describe("IP address or CIDR ranges."),
    virtualNetworkRules: z
      .array(z.object({ id: z.string() }).strict())
      .optional()
      .describe("Virtual network subnet resource ids."),
  })
  .strict();

const vaultPatchPropertiesSchema = z
  .object({
    accessPolicies: z.array(accessPolicyEntrySchema).optional(),
    createMode: z.enum(["recover", "default"]).optional(),
    enablePurgeProtection: z.boolean().optional(),
    enableSoftDelete: z.boolean().optional(),
    enabledForDeployment: z.boolean().optional(),
    enabledForDiskEncryption: z.boolean().optional(),
    enabledForTemplateDeployment: z.boolean().optional(),
    networkAcls: networkRuleSetSchema.optional(),
    sku: skuSchema.optional(),
    tenantId: z.string().optional(),
  })
  .strict();

const vaultPropertiesSchema = vaultPatchPropertiesSchema
  .extend({
    sku: skuSchema,
    tenantId: z.string().describe("Azure Active Directory tenant id."),
    vaultUri: z.string().optional().describe("URI of the vault for key and secret operations."),
  })
  .strict();

const tagsSchema = z.record(z.string()).optional().describe("Tags assigned to the vault.");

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
export function createMcpTools(client: KeyVaultClient): McpTool[] {
  const checkNameSchema = z
    .object({
      name: z.string().min(1).describe("Vault name to validate."),
      type: z.literal("Microsoft.KeyVault/vaults").describe("Resource type of the vault."),
      subscriptionId: subscriptionIdSchema,
    })
    .strict();

  const deletedVaultListSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

  const deletedVaultSchema = z
    .object({
      location: locationSchema,
      subscriptionId: subscriptionIdSchema,
      vaultName: z.string().min(1).describe("Name of the soft-deleted vault."),
    })
    .strict();

  const vaultListSchema = z
    .object({ subscriptionId: subscriptionIdSchema, top: topSchema })
    .strict();

  const resourceGroupListSchema = z
    .object({
      resourceGroupName: resourceGroupNameSchema,
      subscriptionId: subscriptionIdSchema,
      top: topSchema,
    })
    .strict();

  const vaultRefSchema = z
    .object({
      resourceGroupName: resourceGroupNameSchema,
      subscriptionId: subscriptionIdSchema,
      vaultName: vaultNameSchema,
    })
    .strict();

  const vaultUpdateSchema = z
    .object({
      properties: vaultPatchPropertiesSchema.optional().describe("Vault properties to patch."),
      resourceGroupName: resourceGroupNameSchema,
      subscriptionId: subscriptionIdSchema,
      tags: tagsSchema,
      vaultName: vaultNameSchema,
    })
    .strict();

  const vaultCreateSchema = z
    .object({
      location: locationSchema,
      properties: vaultPropertiesSchema.describe("Properties of the vault."),
      resourceGroupName: resourceGroupNameSchema,
      subscriptionId: subscriptionIdSchema,
      tags: tagsSchema,
      vaultName: vaultNameSchema,
    })
    .strict();

  const accessPolicySchema = z
    .object({
      accessPolicies: z.array(accessPolicyEntrySchema).describe("Policies to write to the vault."),
      operationKind: z.enum(["add", "replace", "remove"]).describe("Kind of access policy mutation."),
      resourceGroupName: resourceGroupNameSchema,
      subscriptionId: subscriptionIdSchema,
      vaultName: vaultNameSchema,
    })
    .strict();

  const resourcesSchema = z
    .object({
      apiVersion: z.string().optional().describe("Azure Resource Manager api version."),
      filter: z
        .string()
        .min(1)
        .describe("OData filter, typically resourceType eq 'Microsoft.KeyVault/vaults'."),
      subscriptionId: subscriptionIdSchema,
      top: topSchema,
    })
    .strict();

  return [
    {
      name: "keyvault_check_name_availability",
      description: "Check that a vault name is valid and not already in use.",
      method: "POST",
      path: CHECK_NAME_PATH,
      operationId: "Vaults_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, (parsed): Promise<CheckNameAvailabilityResult> =>
          client.checkNameAvailability({
            body: { name: parsed.name, type: parsed.type },
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "keyvault_deleted_vaults_list",
      description: "List the soft-deleted vaults in a subscription.",
      method: "GET",
      path: DELETED_VAULTS_PATH,
      operationId: "Vaults_ListDeleted",
      inputSchema: deletedVaultListSchema,
      handler: (input) =>
        run(deletedVaultListSchema, input, (parsed): Promise<DeletedVaultListResult> =>
          client.listDeletedVaults({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "keyvault_deleted_vault_get",
      description: "Get one soft-deleted vault by location and name.",
      method: "GET",
      path: DELETED_VAULT_PATH,
      operationId: "Vaults_GetDeleted",
      inputSchema: deletedVaultSchema,
      handler: (input) =>
        run(deletedVaultSchema, input, (parsed): Promise<DeletedVault> =>
          client.getDeletedVault({
            location: parsed.location,
            subscriptionId: parsed.subscriptionId,
            vaultName: parsed.vaultName,
          })
        ),
    },
    {
      name: "keyvault_deleted_vault_purge",
      description: "Permanently purge a soft-deleted vault.",
      method: "POST",
      path: PURGE_DELETED_VAULT_PATH,
      operationId: "Vaults_PurgeDeleted",
      inputSchema: deletedVaultSchema,
      handler: (input) =>
        run(deletedVaultSchema, input, async (parsed): Promise<string> => {
          await client.purgeDeletedVault({
            location: parsed.location,
            subscriptionId: parsed.subscriptionId,
            vaultName: parsed.vaultName,
          });
          return `purged ${parsed.vaultName}`;
        }),
    },
    {
      name: "keyvault_vaults_list_by_subscription",
      description: "List the vaults in a subscription.",
      method: "GET",
      path: VAULTS_PATH,
      operationId: "Vaults_ListBySubscription",
      inputSchema: vaultListSchema,
      handler: (input) =>
        run(vaultListSchema, input, (parsed): Promise<VaultListResult> =>
          client.listVaultsBySubscription({ subscriptionId: parsed.subscriptionId, top: parsed.top })
        ),
    },
    {
      name: "keyvault_vaults_list_by_resource_group",
      description: "List the vaults inside one resource group.",
      method: "GET",
      path: RESOURCE_GROUP_VAULTS_PATH,
      operationId: "Vaults_ListByResourceGroup",
      inputSchema: resourceGroupListSchema,
      handler: (input) =>
        run(resourceGroupListSchema, input, (parsed): Promise<VaultListResult> =>
          client.listVaultsByResourceGroup({
            resourceGroupName: parsed.resourceGroupName,
            subscriptionId: parsed.subscriptionId,
            top: parsed.top,
          })
        ),
    },
    {
      name: "keyvault_vault_delete",
      description: "Delete a vault.",
      method: "DELETE",
      path: VAULT_PATH,
      operationId: "Vaults_Delete",
      inputSchema: vaultRefSchema,
      handler: (input) =>
        run(vaultRefSchema, input, async (parsed): Promise<string> => {
          await client.deleteVault({
            resourceGroupName: parsed.resourceGroupName,
            subscriptionId: parsed.subscriptionId,
            vaultName: parsed.vaultName,
          });
          return `deleted ${parsed.vaultName}`;
        }),
    },
    {
      name: "keyvault_vault_get",
      description: "Get a vault by resource group and name.",
      method: "GET",
      path: VAULT_PATH,
      operationId: "Vaults_Get",
      inputSchema: vaultRefSchema,
      handler: (input) =>
        run(vaultRefSchema, input, (parsed): Promise<Vault> =>
          client.getVault({
            resourceGroupName: parsed.resourceGroupName,
            subscriptionId: parsed.subscriptionId,
            vaultName: parsed.vaultName,
          })
        ),
    },
    {
      name: "keyvault_vault_update",
      description: "Patch the properties or tags of an existing vault.",
      method: "PATCH",
      path: VAULT_PATH,
      operationId: "Vaults_Update",
      inputSchema: vaultUpdateSchema,
      handler: (input) =>
        run(vaultUpdateSchema, input, (parsed): Promise<Vault> =>
          client.updateVault({
            body: { properties: parsed.properties, tags: parsed.tags },
            resourceGroupName: parsed.resourceGroupName,
            subscriptionId: parsed.subscriptionId,
            vaultName: parsed.vaultName,
          })
        ),
    },
    {
      name: "keyvault_vault_create_or_update",
      description: "Create a vault, or replace an existing one.",
      method: "PUT",
      path: VAULT_PATH,
      operationId: "Vaults_CreateOrUpdate",
      inputSchema: vaultCreateSchema,
      handler: (input) =>
        run(vaultCreateSchema, input, (parsed): Promise<Vault> =>
          client.createOrUpdateVault({
            body: { location: parsed.location, properties: parsed.properties, tags: parsed.tags },
            resourceGroupName: parsed.resourceGroupName,
            subscriptionId: parsed.subscriptionId,
            vaultName: parsed.vaultName,
          })
        ),
    },
    {
      name: "keyvault_access_policy_update",
      description: "Add, replace or remove the access policies of a vault.",
      method: "PUT",
      path: ACCESS_POLICY_PATH,
      operationId: "Vaults_UpdateAccessPolicy",
      inputSchema: accessPolicySchema,
      handler: (input) =>
        run(accessPolicySchema, input, (parsed): Promise<VaultAccessPolicyParameters> =>
          client.updateAccessPolicy({
            body: { properties: { accessPolicies: parsed.accessPolicies } },
            operationKind: parsed.operationKind,
            resourceGroupName: parsed.resourceGroupName,
            subscriptionId: parsed.subscriptionId,
            vaultName: parsed.vaultName,
          })
        ),
    },
    {
      name: "keyvault_vaults_list_resources",
      description: "List the vault resources of a subscription using the ARM resources endpoint.",
      method: "GET",
      path: RESOURCES_PATH,
      operationId: "Vaults_List",
      inputSchema: resourcesSchema,
      handler: (input) =>
        run(resourcesSchema, input, (parsed): Promise<ResourceListResult> =>
          client.listVaultResources({
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
            subscriptionId: parsed.subscriptionId,
            top: parsed.top,
          })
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
export const MCP_TOOLS: McpTool[] = createMcpTools(new KeyVaultClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new KeyVaultClient());
