import { z } from "zod";
import { ApiError, KeyVaultClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Key Vault Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-keyvault-2016-10-01-swagger";
const SERVER_VERSION = "2016-10-01";

const subscriptionId = z.string().min(1).describe("Azure subscription identifier (GUID)");
const resourceGroupName = z.string().min(1).describe("Resource group containing the vault");
const vaultName = z
  .string()
  .regex(/^[a-zA-Z0-9-]{3,24}$/)
  .describe("Vault name, 3-24 alphanumeric or dash characters");
const location = z.string().min(1).describe("Azure region of the deleted vault, e.g. westus");

const skuSchema = z
  .object({
    family: z.literal("A").describe("SKU family"),
    name: z.enum(["standard", "premium"]).describe("Standard or premium vault"),
  })
  .strict();

const permissionsSchema = z
  .object({
    certificates: z.array(z.string().min(1)).optional(),
    keys: z.array(z.string().min(1)).optional(),
    secrets: z.array(z.string().min(1)).optional(),
    storage: z.array(z.string().min(1)).optional(),
  })
  .strict();

const accessPolicyEntrySchema = z
  .object({
    applicationId: z.string().min(1).optional(),
    objectId: z.string().min(1),
    permissions: permissionsSchema,
    tenantId: z.string().min(1),
  })
  .strict();

const vaultPropertiesSchema = z
  .object({
    accessPolicies: z.array(accessPolicyEntrySchema).optional(),
    createMode: z.enum(["recover", "default"]).optional(),
    enablePurgeProtection: z.boolean().optional(),
    enableSoftDelete: z.boolean().optional(),
    enabledForDeployment: z.boolean().optional(),
    enabledForDiskEncryption: z.boolean().optional(),
    enabledForTemplateDeployment: z.boolean().optional(),
    sku: skuSchema,
    tenantId: z.string().min(1),
    vaultUri: z.string().min(1).optional(),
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
    sku: skuSchema.optional(),
    tenantId: z.string().min(1).optional(),
  })
  .strict();

const tagsSchema = z.record(z.string(), z.string()).describe("Resource tags");

const vaultAccessPolicyParametersSchema = z
  .object({
    properties: z
      .object({
        accessPolicies: z
          .array(accessPolicyEntrySchema)
          .describe("0 to 16 identities that have access to the vault"),
      })
      .strict(),
  })
  .strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId,
    body: z
      .object({
        name: z.string().min(1).describe("The vault name to validate"),
        type: z.literal("Microsoft.KeyVault/vaults").describe("Resource type"),
      })
      .strict(),
  })
  .strict();

const listDeletedSchema = z.object({ subscriptionId }).strict();

const getDeletedSchema = z.object({ subscriptionId, location, vaultName }).strict();

const purgeDeletedSchema = z.object({ subscriptionId, location, vaultName }).strict();

const listBySubscriptionSchema = z
  .object({
    subscriptionId,
    top: z.number().int().positive().optional().describe("Maximum number of results to return"),
  })
  .strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    top: z.number().int().positive().optional().describe("Maximum number of results to return"),
  })
  .strict();

const vaultRefSchema = z.object({ subscriptionId, resourceGroupName, vaultName }).strict();

const updateVaultSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    vaultName,
    body: z
      .object({
        properties: vaultPatchPropertiesSchema.optional(),
        tags: tagsSchema.optional(),
      })
      .strict(),
  })
  .strict();

const createOrUpdateVaultSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    vaultName,
    body: z
      .object({
        location: z.string().min(1).describe("Supported Azure location for the vault"),
        properties: vaultPropertiesSchema,
        tags: tagsSchema.optional(),
      })
      .strict(),
  })
  .strict();

const updateAccessPolicySchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    vaultName,
    operationKind: z.enum(["add", "replace", "remove"]).describe("Kind of access policy update"),
    body: vaultAccessPolicyParametersSchema,
  })
  .strict();

const listResourcesSchema = z
  .object({
    subscriptionId,
    filter: z
      .literal("resourceType eq 'Microsoft.KeyVault/vaults'")
      .describe("OData filter applied to the operation"),
    top: z.number().int().positive().optional().describe("Maximum number of results to return"),
    apiVersion: z.literal("2015-11-01").optional().describe("Azure Resource Manager api version"),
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
        "Checks that the vault name is valid and is not already in use (POST /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/checkNameAvailability).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/checkNameAvailability",
      operationId: "Vaults_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(checkNameAvailabilitySchema, input, async (parsed) =>
          client.checkNameAvailability(parsed.subscriptionId, parsed.body)
        ),
    },
    {
      name: "vaults_list_deleted",
      description:
        "Gets information about the deleted vaults in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/deletedVaults).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/deletedVaults",
      operationId: "Vaults_ListDeleted",
      inputSchema: listDeletedSchema,
      handler: (input) =>
        run(listDeletedSchema, input, async (parsed) => client.listDeletedVaults(parsed.subscriptionId)),
    },
    {
      name: "vaults_get_deleted",
      description:
        "Gets the deleted Azure key vault (GET /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/locations/{location}/deletedVaults/{vaultName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/locations/{location}/deletedVaults/{vaultName}",
      operationId: "Vaults_GetDeleted",
      inputSchema: getDeletedSchema,
      handler: (input) =>
        run(getDeletedSchema, input, async (parsed) =>
          client.getDeletedVault(parsed.subscriptionId, parsed.location, parsed.vaultName)
        ),
    },
    {
      name: "vaults_purge_deleted",
      description:
        "Permanently deletes the specified vault, aka purges the deleted Azure key vault (POST /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/locations/{location}/deletedVaults/{vaultName}/purge).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/locations/{location}/deletedVaults/{vaultName}/purge",
      operationId: "Vaults_PurgeDeleted",
      inputSchema: purgeDeletedSchema,
      handler: (input) =>
        run(purgeDeletedSchema, input, async (parsed) => {
          await client.purgeDeletedVault(parsed.subscriptionId, parsed.location, parsed.vaultName);
          return { purged: true, vaultName: parsed.vaultName, location: parsed.location };
        }),
    },
    {
      name: "vaults_list_by_subscription",
      description:
        "The List operation gets information about the vaults associated with the subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/vaults).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.KeyVault/vaults",
      operationId: "Vaults_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(listBySubscriptionSchema, input, async (parsed) =>
          client.listVaultsBySubscription(parsed.subscriptionId, parsed.top)
        ),
    },
    {
      name: "vaults_list_by_resource_group",
      description:
        "The List operation gets information about the vaults associated with the subscription and within the specified resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults",
      operationId: "Vaults_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed) =>
          client.listVaultsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, parsed.top)
        ),
    },
    {
      name: "vaults_delete",
      description:
        "Deletes the specified Azure key vault (DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      operationId: "Vaults_Delete",
      inputSchema: vaultRefSchema,
      handler: (input) =>
        run(vaultRefSchema, input, async (parsed) => {
          await client.deleteVault(parsed.subscriptionId, parsed.resourceGroupName, parsed.vaultName);
          return { deleted: true, vaultName: parsed.vaultName };
        }),
    },
    {
      name: "vaults_get",
      description:
        "Gets the specified Azure key vault (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      operationId: "Vaults_Get",
      inputSchema: vaultRefSchema,
      handler: (input) =>
        run(vaultRefSchema, input, async (parsed) =>
          client.getVault(parsed.subscriptionId, parsed.resourceGroupName, parsed.vaultName)
        ),
    },
    {
      name: "vaults_update",
      description:
        "Update a key vault in the specified subscription (PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      operationId: "Vaults_Update",
      inputSchema: updateVaultSchema,
      handler: (input) =>
        run(updateVaultSchema, input, async (parsed) =>
          client.updateVault(parsed.subscriptionId, parsed.resourceGroupName, parsed.vaultName, parsed.body)
        ),
    },
    {
      name: "vaults_create_or_update",
      description:
        "Create or update a key vault in the specified subscription (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}",
      operationId: "Vaults_CreateOrUpdate",
      inputSchema: createOrUpdateVaultSchema,
      handler: (input) =>
        run(createOrUpdateVaultSchema, input, async (parsed) =>
          client.createOrUpdateVault(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.vaultName,
            parsed.body
          )
        ),
    },
    {
      name: "vaults_update_access_policy",
      description:
        "Update access policies in a key vault in the specified subscription (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/accessPolicies/{operationKind}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.KeyVault/vaults/{vaultName}/accessPolicies/{operationKind}",
      operationId: "Vaults_UpdateAccessPolicy",
      inputSchema: updateAccessPolicySchema,
      handler: (input) =>
        run(updateAccessPolicySchema, input, async (parsed) =>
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
      name: "vaults_list",
      description:
        "The List operation gets information about the vaults associated with the subscription (GET /subscriptions/{subscriptionId}/resources).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resources",
      operationId: "Vaults_List",
      inputSchema: listResourcesSchema,
      handler: (input) =>
        run(listResourcesSchema, input, async (parsed) =>
          client.listResources(parsed.subscriptionId, parsed.filter, parsed.top, parsed.apiVersion)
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

export type { ClientOptions };
