import { z } from "zod";
import {
  ApiError,
  KeyVaultClient,
  type Resource,
  type ResourceListResult,
  type Vault,
  type VaultCreateOrUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Azure Key Vault management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-keyvault-2015-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group to which the vault belongs.");
const vaultNameSchema = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[a-zA-Z0-9-]+$/)
  .describe("Name of the vault (3-24 alphanumeric characters or hyphens).");
const topSchema = z.number().int().optional().describe("Maximum number of results to return.");
const filterSchema = z
  .string()
  .optional()
  .describe("The filter to apply on the operation, e.g. resourceType eq 'Microsoft.KeyVault/vaults'.");
const apiVersionSchema = z
  .string()
  .optional()
  .describe("Azure Resource Manager API version for the resource listing, e.g. 2015-11-01.");

const permissionsSchema = z
  .object({
    certificates: z.array(z.string()).optional().describe("Permissions to certificates."),
    keys: z.array(z.string()).optional().describe("Permissions to keys."),
    secrets: z.array(z.string()).optional().describe("Permissions to secrets."),
  })
  .strict();

const accessPolicyEntrySchema = z
  .object({
    applicationId: z.string().optional().describe("Application ID of the client making request on behalf of a principal."),
    objectId: z.string().min(1).describe("The object ID of a user, service principal or security group."),
    permissions: permissionsSchema.describe("Permissions the identity has for keys, secrets and certificates."),
    tenantId: z.string().min(1).describe("The Azure Active Directory tenant ID used for authentication."),
  })
  .strict();

const skuSchema = z
  .object({
    family: z.literal("A").describe("SKU family name."),
    name: z.enum(["standard", "premium"]).describe("Whether the key vault is a standard or premium vault."),
  })
  .strict();

const vaultPropertiesSchema: z.ZodType<VaultCreateOrUpdateParameters["properties"]> = z
  .object({
    accessPolicies: z
      .array(accessPolicyEntrySchema)
      .max(16)
      .describe("An array of 0 to 16 identities that have access to the key vault."),
    enableSoftDelete: z.boolean().optional().describe("Whether the soft delete functionality is enabled."),
    enabledForDeployment: z.boolean().optional().describe("Whether Azure Virtual Machines may retrieve certificates."),
    enabledForDiskEncryption: z.boolean().optional().describe("Whether Azure Disk Encryption may unwrap keys."),
    enabledForTemplateDeployment: z
      .boolean()
      .optional()
      .describe("Whether Azure Resource Manager may retrieve secrets from the vault."),
    sku: skuSchema.describe("SKU details."),
    tenantId: z.string().min(1).describe("The Azure Active Directory tenant ID used for authentication."),
    vaultUri: z.string().optional().describe("The URI of the vault for performing operations on keys and secrets."),
  })
  .strict();

const vaultCreateOrUpdateParametersSchema: z.ZodType<VaultCreateOrUpdateParameters> = z
  .object({
    location: z.string().min(1).describe("The supported Azure location where the key vault should be created."),
    properties: vaultPropertiesSchema.describe("Properties of the vault."),
    tags: z.record(z.string()).optional().describe("The tags that will be assigned to the key vault."),
  })
  .strict();

const vaultKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    vaultName: vaultNameSchema,
  })
  .strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    top: topSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    vaultName: vaultNameSchema,
    body: vaultCreateOrUpdateParametersSchema.describe("Parameters to create or update the vault."),
  })
  .strict();

const listResourcesSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    filter: filterSchema,
    top: topSchema,
    apiVersion: apiVersionSchema,
  })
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
      name: "vaults_list_by_resource_group",
      description:
        "The List operation gets information about the vaults associated with the subscription and within the specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults",
      operationId: "Vaults_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<VaultListResult> =>
            client.listVaultsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, { top: parsed.top })
        ),
    },
    {
      name: "vaults_delete",
      description: "Deletes the specified Azure key vault.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      operationId: "Vaults_Delete",
      inputSchema: vaultKeySchema,
      handler: (input) =>
        run(vaultKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteVault(parsed.subscriptionId, parsed.resourceGroupName, parsed.vaultName);
          return null;
        }),
    },
    {
      name: "vaults_get",
      description: "Gets the specified Azure key vault.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      operationId: "Vaults_Get",
      inputSchema: vaultKeySchema,
      handler: (input) =>
        run(
          vaultKeySchema,
          input,
          async (parsed): Promise<Vault> =>
            client.getVault(parsed.subscriptionId, parsed.resourceGroupName, parsed.vaultName)
        ),
    },
    {
      name: "vaults_create_or_update",
      description: "Create or update a key vault in the specified subscription.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      operationId: "Vaults_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<Vault> =>
            client.createOrUpdateVault(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.vaultName,
              parsed.body
            )
        ),
    },
    {
      name: "vaults_list",
      description:
        "The List operation gets information about the vaults associated with the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resources",
      operationId: "Vaults_List",
      inputSchema: listResourcesSchema,
      handler: (input) =>
        run(
          listResourcesSchema,
          input,
          async (parsed): Promise<ResourceListResult> =>
            client.listVaults(parsed.subscriptionId, {
              filter: parsed.filter,
              top: parsed.top,
              apiVersion: parsed.apiVersion,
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new KeyVaultClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new KeyVaultClient());

/** Re-exported resource type used by the tool results. */
export type { Resource };
