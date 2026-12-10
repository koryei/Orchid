import { z } from "zod";
import {
  ApiError,
  DiskClient,
  type AccessUri,
  type Disk,
  type DiskList,
  type DiskUpdate,
  type LongRunningOperationResult,
  type Snapshot,
  type SnapshotList,
  type SnapshotUpdate,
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

/** Semantic MCP server exposing every operation of the Compute Disk API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-disk-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const diskNameSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("The name of the managed disk. Supported characters are a-z, A-Z, 0-9 and _ (max 80).");
const snapshotNameSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("The name of the snapshot. Supported characters are a-z, A-Z, 0-9 and _ (max 80).");

const sourceVaultSchema = z
  .object({ id: z.string().optional().describe("Resource Id of the Key Vault.") })
  .strict();

const encryptionSettingsSchema = z
  .object({
    diskEncryptionKey: z
      .object({ secretUrl: z.string(), sourceVault: sourceVaultSchema })
      .strict()
      .optional()
      .describe("Key Vault Secret Url and vault id of the encryption key."),
    enabled: z.boolean().optional().describe("Set to true to enable encryption with the supplied keys."),
    keyEncryptionKey: z
      .object({ keyUrl: z.string(), sourceVault: sourceVaultSchema })
      .strict()
      .optional()
      .describe("Key Vault Key Url and vault id of the key encryption key."),
  })
  .strict();

const creationDataSchema = z
  .object({
    createOption: z
      .string()
      .min(1)
      .describe("The source of the disk creation: Empty, Attach, FromImage, Import, Copy or Restore."),
    imageReference: z
      .object({ id: z.string(), lun: z.number().int().optional() })
      .strict()
      .optional()
      .describe("The source image used for creating the disk."),
    sourceResourceId: z
      .string()
      .optional()
      .describe("If createOption is Copy, the ARM id of the source snapshot or disk."),
    sourceUri: z
      .string()
      .optional()
      .describe("If createOption is Import, the URI of the blob to import into a managed disk."),
    storageAccountId: z
      .string()
      .optional()
      .describe("If createOption is Import, the ARM id of the storage account holding the blob."),
  })
  .strict();

const diskSkuSchema = z
  .object({
    name: z
      .enum(["Standard_LRS", "Premium_LRS", "StandardSSD_LRS", "UltraSSD_LRS"])
      .optional()
      .describe("The disks sku name."),
    tier: z.string().optional().describe("The sku tier."),
  })
  .strict();

const snapshotSkuSchema = z
  .object({
    name: z
      .enum(["Standard_LRS", "Premium_LRS", "Standard_ZRS"])
      .optional()
      .describe("The snapshots sku name."),
    tier: z.string().optional().describe("The sku tier."),
  })
  .strict();

const diskPropertiesSchema = z
  .object({
    creationData: creationDataSchema,
    diskIOPSReadWrite: z.number().int().optional().describe("The number of IOPS allowed for this disk."),
    diskMBpsReadWrite: z.number().int().optional().describe("The bandwidth allowed for this disk in MBps."),
    diskSizeGB: z.number().int().optional().describe("The size of the disk in GB."),
    encryptionSettings: encryptionSettingsSchema.optional(),
    osType: z.enum(["Windows", "Linux"]).optional().describe("The Operating System type."),
  })
  .strict();

const diskUpdatePropertiesSchema = z
  .object({
    diskIOPSReadWrite: z.number().int().optional().describe("The number of IOPS allowed for this disk."),
    diskMBpsReadWrite: z.number().int().optional().describe("The bandwidth allowed for this disk in MBps."),
    diskSizeGB: z.number().int().optional().describe("The size of the disk in GB."),
    encryptionSettings: encryptionSettingsSchema.optional(),
    osType: z.enum(["Windows", "Linux"]).optional().describe("The Operating System type."),
  })
  .strict();

const diskBodySchema: z.ZodType<Disk> = z
  .object({
    id: z.string().optional(),
    location: z.string().min(1).describe("Resource location."),
    name: z.string().optional(),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional(),
    managedBy: z.string().optional(),
    properties: diskPropertiesSchema.optional(),
    sku: diskSkuSchema.optional(),
    zones: z.array(z.string()).optional().describe("The logical zone list for the disk."),
  })
  .strict();

const diskUpdateBodySchema: z.ZodType<DiskUpdate> = z
  .object({
    properties: diskUpdatePropertiesSchema.optional(),
    sku: diskSkuSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const snapshotPropertiesSchema = z
  .object({
    creationData: creationDataSchema,
    diskSizeGB: z.number().int().optional().describe("The size of the snapshot in GB."),
    encryptionSettings: encryptionSettingsSchema.optional(),
    osType: z.enum(["Windows", "Linux"]).optional().describe("The Operating System type."),
  })
  .strict();

const snapshotUpdatePropertiesSchema = z
  .object({
    diskSizeGB: z.number().int().optional().describe("The size of the snapshot in GB."),
    encryptionSettings: encryptionSettingsSchema.optional(),
    osType: z.enum(["Windows", "Linux"]).optional().describe("The Operating System type."),
  })
  .strict();

const snapshotBodySchema: z.ZodType<Snapshot> = z
  .object({
    id: z.string().optional(),
    location: z.string().min(1).describe("Resource location."),
    name: z.string().optional(),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional(),
    managedBy: z.string().optional(),
    properties: snapshotPropertiesSchema.optional(),
    sku: snapshotSkuSchema.optional(),
  })
  .strict();

const snapshotUpdateBodySchema: z.ZodType<SnapshotUpdate> = z
  .object({
    properties: snapshotUpdatePropertiesSchema.optional(),
    sku: snapshotSkuSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const grantAccessDataSchema = z
  .object({
    access: z.enum(["None", "Read"]).describe("The access level of the SAS uri."),
    durationInSeconds: z.number().int().describe("Time duration in seconds until the SAS access expires."),
  })
  .strict();

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const diskKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    diskName: diskNameSchema,
  })
  .strict();

const diskBodyKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    diskName: diskNameSchema,
    body: diskBodySchema.describe("Disk object supplied in the body of the Put disk operation."),
  })
  .strict();

const diskUpdateKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    diskName: diskNameSchema,
    body: diskUpdateBodySchema.describe("Disk object supplied in the body of the Patch disk operation."),
  })
  .strict();

const diskGrantSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    diskName: diskNameSchema,
    body: grantAccessDataSchema.describe(
      "Access data object supplied in the body of the get disk access operation."
    ),
  })
  .strict();

const snapshotKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    snapshotName: snapshotNameSchema,
  })
  .strict();

const snapshotBodyKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    snapshotName: snapshotNameSchema,
    body: snapshotBodySchema.describe("Snapshot object supplied in the body of the Put disk operation."),
  })
  .strict();

const snapshotUpdateKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    snapshotName: snapshotNameSchema,
    body: snapshotUpdateBodySchema.describe(
      "Snapshot object supplied in the body of the Patch snapshot operation."
    ),
  })
  .strict();

const snapshotGrantSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    snapshotName: snapshotNameSchema,
    body: grantAccessDataSchema.describe(
      "Access data object supplied in the body of the get snapshot access operation."
    ),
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
export function createMcpTools(client: DiskClient): readonly McpTool[] {
  return [
    {
      name: "disks_list",
      description: "Lists all the disks under a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks",
      operationId: "Disks_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<DiskList> => client.listDisks(parsed.subscriptionId)),
    },
    {
      name: "snapshots_list",
      description: "Lists snapshots under a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/snapshots",
      operationId: "Snapshots_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<SnapshotList> => client.listSnapshots(parsed.subscriptionId)
        ),
    },
    {
      name: "disks_list_by_resource_group",
      description: "Lists all the disks under a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks",
      operationId: "Disks_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<DiskList> =>
            client.listDisksByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "disks_get",
      description: "Gets information about a disk.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
      operationId: "Disks_Get",
      inputSchema: diskKeySchema,
      handler: (input) =>
        run(
          diskKeySchema,
          input,
          async (parsed): Promise<Disk> =>
            client.getDisk(parsed.subscriptionId, parsed.resourceGroupName, parsed.diskName)
        ),
    },
    {
      name: "disks_create_or_update",
      description: "Creates or updates a disk.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
      operationId: "Disks_CreateOrUpdate",
      inputSchema: diskBodyKeySchema,
      handler: (input) =>
        run(
          diskBodyKeySchema,
          input,
          async (parsed): Promise<Disk> =>
            client.createOrUpdateDisk(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.diskName,
              parsed.body
            )
        ),
    },
    {
      name: "disks_update",
      description: "Updates (patches) a disk.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
      operationId: "Disks_Update",
      inputSchema: diskUpdateKeySchema,
      handler: (input) =>
        run(
          diskUpdateKeySchema,
          input,
          async (parsed): Promise<Disk> =>
            client.updateDisk(parsed.subscriptionId, parsed.resourceGroupName, parsed.diskName, parsed.body)
        ),
    },
    {
      name: "disks_delete",
      description: "Deletes a disk.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}",
      operationId: "Disks_Delete",
      inputSchema: diskKeySchema,
      handler: (input) =>
        run(
          diskKeySchema,
          input,
          async (parsed): Promise<LongRunningOperationResult> =>
            client.deleteDisk(parsed.subscriptionId, parsed.resourceGroupName, parsed.diskName)
        ),
    },
    {
      name: "disks_grant_access",
      description: "Grants access to a disk, returning the SAS uri or the accepted operation.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/beginGetAccess",
      operationId: "Disks_GrantAccess",
      inputSchema: diskGrantSchema,
      handler: (input) =>
        run(
          diskGrantSchema,
          input,
          async (parsed): Promise<AccessUri | LongRunningOperationResult> =>
            client.grantDiskAccess(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.diskName,
              parsed.body
            )
        ),
    },
    {
      name: "disks_revoke_access",
      description: "Revokes access to a disk.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks/{diskName}/endGetAccess",
      operationId: "Disks_RevokeAccess",
      inputSchema: diskKeySchema,
      handler: (input) =>
        run(
          diskKeySchema,
          input,
          async (parsed): Promise<LongRunningOperationResult> =>
            client.revokeDiskAccess(parsed.subscriptionId, parsed.resourceGroupName, parsed.diskName)
        ),
    },
    {
      name: "snapshots_list_by_resource_group",
      description: "Lists snapshots under a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots",
      operationId: "Snapshots_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<SnapshotList> =>
            client.listSnapshotsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "snapshots_get",
      description: "Gets information about a snapshot.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
      operationId: "Snapshots_Get",
      inputSchema: snapshotKeySchema,
      handler: (input) =>
        run(
          snapshotKeySchema,
          input,
          async (parsed): Promise<Snapshot> =>
            client.getSnapshot(parsed.subscriptionId, parsed.resourceGroupName, parsed.snapshotName)
        ),
    },
    {
      name: "snapshots_create_or_update",
      description: "Creates or updates a snapshot.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
      operationId: "Snapshots_CreateOrUpdate",
      inputSchema: snapshotBodyKeySchema,
      handler: (input) =>
        run(
          snapshotBodyKeySchema,
          input,
          async (parsed): Promise<Snapshot> =>
            client.createOrUpdateSnapshot(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.snapshotName,
              parsed.body
            )
        ),
    },
    {
      name: "snapshots_update",
      description: "Updates (patches) a snapshot.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
      operationId: "Snapshots_Update",
      inputSchema: snapshotUpdateKeySchema,
      handler: (input) =>
        run(
          snapshotUpdateKeySchema,
          input,
          async (parsed): Promise<Snapshot> =>
            client.updateSnapshot(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.snapshotName,
              parsed.body
            )
        ),
    },
    {
      name: "snapshots_delete",
      description: "Deletes a snapshot.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}",
      operationId: "Snapshots_Delete",
      inputSchema: snapshotKeySchema,
      handler: (input) =>
        run(
          snapshotKeySchema,
          input,
          async (parsed): Promise<LongRunningOperationResult> =>
            client.deleteSnapshot(parsed.subscriptionId, parsed.resourceGroupName, parsed.snapshotName)
        ),
    },
    {
      name: "snapshots_grant_access",
      description: "Grants access to a snapshot, returning the SAS uri or the accepted operation.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}/beginGetAccess",
      operationId: "Snapshots_GrantAccess",
      inputSchema: snapshotGrantSchema,
      handler: (input) =>
        run(
          snapshotGrantSchema,
          input,
          async (parsed): Promise<AccessUri | LongRunningOperationResult> =>
            client.grantSnapshotAccess(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.snapshotName,
              parsed.body
            )
        ),
    },
    {
      name: "snapshots_revoke_access",
      description: "Revokes access to a snapshot.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots/{snapshotName}/endGetAccess",
      operationId: "Snapshots_RevokeAccess",
      inputSchema: snapshotKeySchema,
      handler: (input) =>
        run(
          snapshotKeySchema,
          input,
          async (parsed): Promise<LongRunningOperationResult> =>
            client.revokeSnapshotAccess(parsed.subscriptionId, parsed.resourceGroupName, parsed.snapshotName)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DiskClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DiskClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DiskClient());
