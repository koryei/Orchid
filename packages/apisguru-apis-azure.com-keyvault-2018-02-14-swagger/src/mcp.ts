import { z } from "zod";
import {
  ApiError,
  KeyVaultClient,
  type AccessPolicyUpdateKind,
  type CheckNameAvailabilityResult,
  type DeletedVault,
  type DeletedVaultListResult,
  type ResourceListResult,
  type Vault,
  type VaultAccessPolicyParameters,
  type VaultCreateOrUpdateParameters,
  type VaultListResult,
  type VaultPatchParameters,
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

/** Semantic MCP server exposing every operation of the Key Vault API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-keyvault-2018-02-14-swagger";
const SERVER_VERSION = "0.0.1";
const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const PROVIDER = `${SUBSCRIPTIONS}/providers/Microsoft.KeyVault`;
const VAULT_COLLECTION = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults`;
const VAULT_NAME = `${VAULT_COLLECTION}/{vaultName}`;
const DELETED_VAULT_NAME = `${PROVIDER}/locations/{location}/deletedVaults/{vaultName}`;

const subscriptionId = z.string().min(1).describe("Subscription credentials which uniquely identify the Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group the vault belongs to.");
const vaultName = z.string().regex(/^[a-zA-Z0-9-]{3,24}$/).describe("Name of the vault (3-24 alphanumeric characters or dashes).");
const location = z.string().min(1).describe("The Azure location of the vault, for example 'westus'.");
const top = z.number().int().describe("Maximum number of results to return.").optional();
const tags = z.record(z.string()).describe("Tags assigned to the key vault.").optional();

const permissionsSchema = z
  .object({
    certificates: z.array(z.string()).describe("Permissions to certificates.").optional(),
    keys: z.array(z.string()).describe("Permissions to keys.").optional(),
    secrets: z.array(z.string()).describe("Permissions to secrets.").optional(),
    storage: z.array(z.string()).describe("Permissions to storage accounts.").optional(),
  })
  .strict();

const accessPolicyEntrySchema = z
  .object({
    applicationId: z.string().describe("Application ID of the client making the request.").optional(),
    objectId: z.string().min(1).describe("Object ID of the user, service principal or security group."),
    permissions: permissionsSchema,
    tenantId: z.string().min(1).describe("Azure Active Directory tenant ID used to authenticate requests."),
  })
  .strict();

const skuSchema = z
  .object({
    family: z.literal("A").describe("SKU family name."),
    name: z.enum(["standard", "premium"]).describe("Whether the vault is a standard or premium vault."),
  })
  .strict();

const ipRuleSchema = z.object({ value: z.string().min(1).describe("IPv4 address range in CIDR notation.") }).strict();

const virtualNetworkRuleSchema = z
  .object({ id: z.string().min(1).describe("Full resource id of a vnet subnet.") })
  .strict();

const networkRuleSetSchema = z
  .object({
    bypass: z.enum(["AzureServices", "None"]).describe("Traffic that can bypass network rules.").optional(),
    defaultAction: z.enum(["Allow", "Deny"]).describe("Default action when no rule matches.").optional(),
    ipRules: z.array(ipRuleSchema).describe("The list of IP address rules.").optional(),
    virtualNetworkRules: z.array(virtualNetworkRuleSchema).describe("The list of virtual network rules.").optional(),
  })
  .strict();

const vaultPropertiesSchema = z
  .object({
    accessPolicies: z.array(accessPolicyEntrySchema).describe("Identities that have access to the vault.").optional(),
    createMode: z.enum(["recover", "default"]).describe("Whether the vault needs to be recovered.").optional(),
    enablePurgeProtection: z.boolean().describe("Whether protection against purge is enabled.").optional(),
    enableSoftDelete: z.boolean().describe("Whether soft delete is enabled.").optional(),
    enabledForDeployment: z.boolean().describe("Whether Azure Virtual Machines may retrieve certificates.").optional(),
    enabledForDiskEncryption: z.boolean().describe("Whether Azure Disk Encryption may retrieve secrets.").optional(),
    enabledForTemplateDeployment: z.boolean().describe("Whether Azure Resource Manager may retrieve secrets.").optional(),
    networkAcls: networkRuleSetSchema.optional(),
    sku: skuSchema,
    tenantId: z.string().min(1).describe("Azure Active Directory tenant ID used to authenticate requests."),
    vaultUri: z.string().describe("The URI of the vault for performing operations on keys and secrets.").optional(),
  })
  .strict();

const vaultPatchPropertiesSchema = z
  .object({
    accessPolicies: z.array(accessPolicyEntrySchema).describe("Identities that have access to the vault.").optional(),
    createMode: z.enum(["recover", "default"]).describe("Whether the vault needs to be recovered.").optional(),
    enablePurgeProtection: z.boolean().describe("Whether protection against purge is enabled.").optional(),
    enableSoftDelete: z.boolean().describe("Whether soft delete is enabled.").optional(),
    enabledForDeployment: z.boolean().describe("Whether Azure Virtual Machines may retrieve certificates.").optional(),
    enabledForDiskEncryption: z.boolean().describe("Whether Azure Disk Encryption may retrieve secrets.").optional(),
    enabledForTemplateDeployment: z.boolean().describe("Whether Azure Resource Manager may retrieve secrets.").optional(),
    networkAcls: networkRuleSetSchema.optional(),
    sku: skuSchema.optional(),
    tenantId: z.string().min(1).describe("Azure Active Directory tenant ID used to authenticate requests.").optional(),
  })
  .strict();

/** Strict Zod schema for a Key Vault resource. */
export const vaultSchema: z.ZodType<Vault> = z
  .object({
    id: z.string().optional(),
    location: z.string(),
    name: z.string().optional(),
    properties: vaultPropertiesSchema,
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict() as unknown as z.ZodType<Vault>;

/** Strict Zod schema for the vault list payload. */
export const vaultListResultSchema: z.ZodType<VaultListResult> = z
  .object({ nextLink: z.string().optional(), value: z.array(vaultSchema).optional() })
  .strict();

/** Strict Zod schema for the deleted vault list payload. */
export const deletedVaultListResultSchema: z.ZodType<DeletedVaultListResult> = z
  .object({
    nextLink: z.string().optional(),
    value: z
      .array(
        z
          .object({
            id: z.string().optional(),
            name: z.string().optional(),
            properties: z
              .object({
                deletionDate: z.string().optional(),
                location: z.string().optional(),
                scheduledPurgeDate: z.string().optional(),
                tags: z.record(z.string()).optional(),
                vaultId: z.string().optional(),
              })
              .strict()
              .optional(),
            type: z.string().optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const checkNameAvailabilityParametersSchema = z
  .object({
    name: z.string().min(1).describe("The vault name."),
    type: z.literal("Microsoft.KeyVault/vaults").describe("The type of resource."),
  })
  .strict();

const vaultCreateOrUpdateParametersSchema = z
  .object({
    location: z.string().min(1).describe("The supported Azure location where the vault should be created."),
    properties: vaultPropertiesSchema,
    tags,
  })
  .strict();

const vaultPatchParametersSchema = z
  .object({ properties: vaultPatchPropertiesSchema.optional(), tags })
  .strict();

const accessPolicyParametersSchema = z
  .object({
    properties: z
      .object({ accessPolicies: z.array(accessPolicyEntrySchema).describe("Identities with vault access.") })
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
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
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
export function createMcpTools(client: KeyVaultClient): readonly McpTool[] {
  return [
    {
      name: "keyvault_vaults_check_name_availability",
      description: "Checks that the vault name is valid and is not already in use.",
      method: "POST",
      path: `${PROVIDER}/checkNameAvailability`,
      operationId: "Vaults_CheckNameAvailability",
      inputSchema: z
        .object({ subscriptionId, parameters: checkNameAvailabilityParametersSchema })
        .strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, parameters: checkNameAvailabilityParametersSchema }).strict(),
          input,
          async (parsed): Promise<CheckNameAvailabilityResult> =>
            client.checkNameAvailability(parsed.subscriptionId, parsed.parameters)
        ),
    },
    {
      name: "keyvault_vaults_list_deleted",
      description: "Gets information about the deleted vaults in a subscription.",
      method: "GET",
      path: `${PROVIDER}/deletedVaults`,
      operationId: "Vaults_ListDeleted",
      inputSchema: z.object({ subscriptionId }).strict(),
      handler: (input) =>
        run(z.object({ subscriptionId }).strict(), input, async (parsed): Promise<DeletedVaultListResult> =>
          client.listDeletedVaults(parsed.subscriptionId)
        ),
    },
    {
      name: "keyvault_vaults_get_deleted",
      description: "Gets the deleted Azure key vault.",
      method: "GET",
      path: DELETED_VAULT_NAME,
      operationId: "Vaults_GetDeleted",
      inputSchema: z.object({ subscriptionId, location, vaultName }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, location, vaultName }).strict(),
          input,
          async (parsed): Promise<DeletedVault> =>
            client.getDeletedVault(parsed.subscriptionId, parsed.location, parsed.vaultName)
        ),
    },
    {
      name: "keyvault_vaults_purge_deleted",
      description: "Permanently deletes (purges) the specified deleted Azure key vault.",
      method: "POST",
      path: `${DELETED_VAULT_NAME}/purge`,
      operationId: "Vaults_PurgeDeleted",
      inputSchema: z.object({ subscriptionId, location, vaultName }).strict(),
      handler: (input) =>
        run(z.object({ subscriptionId, location, vaultName }).strict(), input, async (parsed): Promise<string> => {
          await client.purgeDeletedVault(parsed.subscriptionId, parsed.location, parsed.vaultName);
          return "purged";
        }),
    },
    {
      name: "keyvault_vaults_list_by_subscription",
      description: "Gets information about the vaults associated with the subscription.",
      method: "GET",
      path: `${PROVIDER}/vaults`,
      operationId: "Vaults_ListBySubscription",
      inputSchema: z.object({ subscriptionId, top }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, top }).strict(),
          input,
          async (parsed): Promise<VaultListResult> =>
            client.listVaultsBySubscription(parsed.subscriptionId, { top: parsed.top })
        ),
    },
    {
      name: "keyvault_vaults_list_by_resource_group",
      description: "Gets information about the vaults associated with the subscription and resource group.",
      method: "GET",
      path: VAULT_COLLECTION,
      operationId: "Vaults_ListByResourceGroup",
      inputSchema: z.object({ subscriptionId, resourceGroupName, top }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, top }).strict(),
          input,
          async (parsed): Promise<VaultListResult> =>
            client.listVaultsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, { top: parsed.top })
        ),
    },
    {
      name: "keyvault_vaults_delete",
      description: "Deletes the specified Azure key vault.",
      method: "DELETE",
      path: VAULT_NAME,
      operationId: "Vaults_Delete",
      inputSchema: z.object({ subscriptionId, resourceGroupName, vaultName }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, vaultName }).strict(),
          input,
          async (parsed): Promise<string> => {
            await client.deleteVault(parsed.subscriptionId, parsed.resourceGroupName, parsed.vaultName);
            return "deleted";
          }
        ),
    },
    {
      name: "keyvault_vaults_get",
      description: "Gets the specified Azure key vault.",
      method: "GET",
      path: VAULT_NAME,
      operationId: "Vaults_Get",
      inputSchema: z.object({ subscriptionId, resourceGroupName, vaultName }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId, resourceGroupName, vaultName }).strict(),
          input,
          async (parsed): Promise<Vault> =>
            client.getVault(parsed.subscriptionId, parsed.resourceGroupName, parsed.vaultName)
        ),
    },
    {
      name: "keyvault_vaults_update",
      description: "Update a key vault in the specified subscription.",
      method: "PATCH",
      path: VAULT_NAME,
      operationId: "Vaults_Update",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, vaultName, parameters: vaultPatchParametersSchema })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ subscriptionId, resourceGroupName, vaultName, parameters: vaultPatchParametersSchema })
            .strict(),
          input,
          async (parsed): Promise<Vault> =>
            client.updateVault(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.vaultName,
              parsed.parameters as VaultPatchParameters
            )
        ),
    },
    {
      name: "keyvault_vaults_create_or_update",
      description: "Create or update a key vault in the specified subscription.",
      method: "PUT",
      path: VAULT_NAME,
      operationId: "Vaults_CreateOrUpdate",
      inputSchema: z
        .object({ subscriptionId, resourceGroupName, vaultName, parameters: vaultCreateOrUpdateParametersSchema })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ subscriptionId, resourceGroupName, vaultName, parameters: vaultCreateOrUpdateParametersSchema })
            .strict(),
          input,
          async (parsed): Promise<Vault> =>
            client.createOrUpdateVault(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.vaultName,
              parsed.parameters as VaultCreateOrUpdateParameters
            )
        ),
    },
    {
      name: "keyvault_vaults_update_access_policy",
      description: "Update access policies in a key vault in the specified subscription.",
      method: "PUT",
      path: `${VAULT_NAME}/accessPolicies/{operationKind}`,
      operationId: "Vaults_UpdateAccessPolicy",
      inputSchema: z
        .object({
          subscriptionId,
          resourceGroupName,
          vaultName,
          operationKind: z.enum(["add", "replace", "remove"]).describe("Name of the operation."),
          parameters: accessPolicyParametersSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              resourceGroupName,
              vaultName,
              operationKind: z.enum(["add", "replace", "remove"]),
              parameters: accessPolicyParametersSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<VaultAccessPolicyParameters> =>
            client.updateAccessPolicy(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.vaultName,
              parsed.operationKind as AccessPolicyUpdateKind,
              parsed.parameters as VaultAccessPolicyParameters
            )
        ),
    },
    {
      name: "keyvault_vaults_list",
      description: "Gets information about the vaults associated with the subscription.",
      method: "GET",
      path: `${SUBSCRIPTIONS}/resources`,
      operationId: "Vaults_List",
      inputSchema: z
        .object({
          subscriptionId,
          filter: z.string().describe("The filter to apply on the operation.").optional(),
          top,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId,
              filter: z.string().optional(),
              top,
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
