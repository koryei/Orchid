import { z } from "zod";
import {
  ApiError,
  RecoveryServicesVaultsClient,
  type CheckNameAvailabilityParameters,
  type CheckNameAvailabilityResultResource,
  type ClientDiscoveryResponse,
  type PatchVault,
  type Vault,
  type VaultExtendedInfoResource,
  type VaultList,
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

/** Semantic MCP server exposing every operation of the Recovery Services vaults API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-recoveryservices-vaults-2016-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group where the recovery services vault is present.");
const vaultNameSchema = z.string().min(1).describe("The name of the recovery services vault.");
const tagsSchema = z.record(z.string()).describe("Resource tags.");

const upgradeDetailsSchema = z
  .object({
    endTimeUtc: z.string().optional().describe("UTC time at which the upgrade operation ended."),
    lastUpdatedTimeUtc: z.string().optional().describe("UTC time the upgrade status was last updated."),
    message: z.string().optional().describe("Message about the upgrade operation."),
    operationId: z.string().optional().describe("ID of the vault upgrade operation."),
    previousResourceId: z.string().optional().describe("Resource ID of the vault before the upgrade."),
    startTimeUtc: z.string().optional().describe("UTC time at which the upgrade operation started."),
    status: z
      .enum(["Unknown", "InProgress", "Upgraded", "Failed"])
      .optional()
      .describe("Status of the vault upgrade operation."),
    triggerType: z
      .enum(["UserTriggered", "ForcedUpgrade"])
      .optional()
      .describe("The way the vault upgrade was triggered."),
    upgradedResourceId: z.string().optional().describe("Resource ID of the upgraded vault."),
  })
  .strict();

const vaultPropertiesSchema = z
  .object({
    provisioningState: z.string().optional().describe("Provisioning state."),
    upgradeDetails: upgradeDetailsSchema.optional().describe("Details for upgrading the vault."),
  })
  .strict();

const skuSchema = z
  .object({
    name: z.enum(["Standard", "RS0"]).describe("The Sku name."),
  })
  .strict();

const resourceFields = {
  eTag: z.string().optional().describe("Optional ETag."),
  id: z.string().optional().describe("Resource Id represents the complete path to the resource."),
  name: z.string().optional().describe("Resource name associated with the resource."),
  type: z.string().optional().describe("Resource type represents the complete path of the form Namespace/ResourceType."),
};

const vaultSchema: z.ZodType<Vault> = z
  .object({
    ...resourceFields,
    location: z.string().describe("Resource location."),
    tags: tagsSchema.optional(),
    properties: vaultPropertiesSchema.optional(),
    sku: skuSchema.optional(),
  })
  .strict();

const patchVaultSchema: z.ZodType<PatchVault> = z
  .object({
    ...resourceFields,
    location: z.string().optional().describe("Resource location."),
    tags: tagsSchema.optional(),
    properties: vaultPropertiesSchema.optional(),
    sku: skuSchema.optional(),
  })
  .strict();

const vaultExtendedInfoResourceSchema: z.ZodType<VaultExtendedInfoResource> = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        algorithm: z.string().optional().describe("Algorithm for Vault ExtendedInfo."),
        encryptionKey: z.string().optional().describe("Encryption key."),
        encryptionKeyThumbprint: z.string().optional().describe("Encryption key thumbprint."),
        integrityKey: z.string().optional().describe("Integrity key."),
      })
      .strict()
      .optional(),
  })
  .strict();

const checkNameAvailabilityParametersSchema: z.ZodType<CheckNameAvailabilityParameters> = z
  .object({
    name: z.string().optional().describe("Resource name for which availability needs to be checked."),
    type: z.string().optional().describe("Describes the Resource type: Microsoft.RecoveryServices/Vaults."),
  })
  .strict();

const vaultKeyFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  vaultName: vaultNameSchema,
};

const vaultKeySchema = z.object(vaultKeyFields).strict();

const operationsListSchema = z.object({}).strict();

const listBySubscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listByResourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: z.string().min(1).describe("Location of the resource."),
    body: checkNameAvailabilityParametersSchema.describe(
      "Contains information about Resource type and Resource name."
    ),
  })
  .strict();

const vaultBodySchema = z
  .object({ ...vaultKeyFields, body: vaultSchema.describe("Recovery Services Vault to be created.") })
  .strict();

const patchVaultBodySchema = z
  .object({ ...vaultKeyFields, body: patchVaultSchema.describe("Recovery Services Vault to be patched.") })
  .strict();

const extendedInfoBodySchema = z
  .object({
    ...vaultKeyFields,
    body: vaultExtendedInfoResourceSchema.describe("Details of ResourceExtendedInfo."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
export function createMcpTools(client: RecoveryServicesVaultsClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Returns the list of available Recovery Services operations.",
      method: "GET",
      path: "/providers/Microsoft.RecoveryServices/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<ClientDiscoveryResponse> => client.listOperations()),
    },
    {
      name: "vaults_list_by_subscription_id",
      description: "Fetches all Recovery Services vaults of a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.RecoveryServices/vaults",
      operationId: "Vaults_ListBySubscriptionId",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(listBySubscriptionSchema, input, async (parsed): Promise<VaultList> =>
          client.listVaultsBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "recovery_services_check_name_availability",
      description:
        "Checks whether a vault name is available for the given subscription, resource group and location.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/locations/{location}/checkNameAvailability",
      operationId: "RecoveryServices_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(checkNameAvailabilitySchema, input, async (parsed): Promise<CheckNameAvailabilityResultResource> =>
          client.checkNameAvailability({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            body: parsed.body,
          })
        ),
    },
    {
      name: "vaults_list_by_resource_group",
      description: "Retrieves the list of vaults in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults",
      operationId: "Vaults_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed): Promise<VaultList> =>
          client.listVaultsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "vaults_delete",
      description: "Deletes a Recovery Services vault.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}",
      operationId: "Vaults_Delete",
      inputSchema: vaultKeySchema,
      handler: (input) =>
        run(vaultKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteVault(parsed);
          return null;
        }),
    },
    {
      name: "vaults_get",
      description: "Gets the details of a Recovery Services vault.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}",
      operationId: "Vaults_Get",
      inputSchema: vaultKeySchema,
      handler: (input) =>
        run(vaultKeySchema, input, async (parsed): Promise<Vault> => client.getVault(parsed)),
    },
    {
      name: "vaults_update",
      description: "Updates a Recovery Services vault.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}",
      operationId: "Vaults_Update",
      inputSchema: patchVaultBodySchema,
      handler: (input) =>
        run(patchVaultBodySchema, input, async (parsed): Promise<Vault> =>
          client.updateVault(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
            },
            parsed.body
          )
        ),
    },
    {
      name: "vaults_create_or_update",
      description: "Creates or updates a Recovery Services vault.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}",
      operationId: "Vaults_CreateOrUpdate",
      inputSchema: vaultBodySchema,
      handler: (input) =>
        run(vaultBodySchema, input, async (parsed): Promise<Vault> =>
          client.createOrUpdateVault(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
            },
            parsed.body
          )
        ),
    },
    {
      name: "vault_extended_info_get",
      description: "Gets the extended information of a vault.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/extendedInformation/vaultExtendedInfo",
      operationId: "VaultExtendedInfo_Get",
      inputSchema: vaultKeySchema,
      handler: (input) =>
        run(vaultKeySchema, input, async (parsed): Promise<VaultExtendedInfoResource> =>
          client.getExtendedInfo(parsed)
        ),
    },
    {
      name: "vault_extended_info_update",
      description: "Updates the extended information of a vault.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/extendedInformation/vaultExtendedInfo",
      operationId: "VaultExtendedInfo_Update",
      inputSchema: extendedInfoBodySchema,
      handler: (input) =>
        run(extendedInfoBodySchema, input, async (parsed): Promise<VaultExtendedInfoResource> =>
          client.updateExtendedInfo(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
            },
            parsed.body
          )
        ),
    },
    {
      name: "vault_extended_info_create_or_update",
      description: "Creates or updates the extended information of a vault.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.RecoveryServices/vaults/{vaultName}/extendedInformation/vaultExtendedInfo",
      operationId: "VaultExtendedInfo_CreateOrUpdate",
      inputSchema: extendedInfoBodySchema,
      handler: (input) =>
        run(extendedInfoBodySchema, input, async (parsed): Promise<VaultExtendedInfoResource> =>
          client.createOrUpdateExtendedInfo(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              vaultName: parsed.vaultName,
            },
            parsed.body
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RecoveryServicesVaultsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RecoveryServicesVaultsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RecoveryServicesVaultsClient());
