import { z } from "zod";
import { DiskClient, type ClientOptions } from "./client.js";

const sourceVaultSchema = z
  .object({
    id: z.string().optional().describe("Resource Id of the Key Vault."),
  })
  .strict();

const keyVaultAndSecretReferenceSchema = z
  .object({
    secretUrl: z.string().optional().describe("Url pointing to a secret in Key Vault."),
    sourceVault: sourceVaultSchema.optional().describe("Resource id of the Key Vault."),
  })
  .strict();

const keyVaultAndKeyReferenceSchema = z
  .object({
    keyUrl: z.string().optional().describe("Url pointing to a key in Key Vault."),
    sourceVault: sourceVaultSchema.optional().describe("Resource id of the Key Vault."),
  })
  .strict();

const encryptionSettingsSchema = z
  .object({
    diskEncryptionKey: keyVaultAndSecretReferenceSchema.optional(),
    enabled: z.boolean().optional(),
    keyEncryptionKey: keyVaultAndKeyReferenceSchema.optional(),
  })
  .strict();

const imageDiskReferenceSchema = z
  .object({
    id: z.string().optional().describe("A relative uri to a Platform Image Repository or user image reference."),
    lun: z.number().int().optional().describe("Index of the data disk inside the source image."),
  })
  .strict();

const creationDataSchema = z
  .object({
    createOption: z
      .enum(["Empty", "Attach", "FromImage", "Import", "Copy"])
      .describe("The source of the disk's creation."),
    imageReference: imageDiskReferenceSchema.optional(),
    sourceResourceId: z.string().optional().describe("ARM id of the source snapshot or disk when copying."),
    sourceUri: z.string().optional().describe("URI of the blob to import into the managed disk."),
    storageAccountId: z.string().optional().describe("ARM id of the storage account holding the source blob."),
  })
  .strict();

const diskSkuSchema = z
  .object({
    name: z.enum(["Standard_LRS", "Premium_LRS"]).optional().describe("The sku name."),
    tier: z.string().optional().describe("The sku tier."),
  })
  .strict();

const diskPropertiesSchema = z
  .object({
    creationData: creationDataSchema,
    diskSizeGB: z.number().int().optional().describe("Size of the VHD in gigabytes."),
    encryptionSettings: encryptionSettingsSchema.optional(),
    osType: z.enum(["Windows", "Linux"]).optional().describe("The Operating System type."),
    provisioningState: z.string().optional().describe("The disk provisioning state."),
    timeCreated: z.string().optional().describe("The time when the disk was created."),
  })
  .strict();

const diskUpdatePropertiesSchema = z
  .object({
    diskSizeGB: z.number().int().optional().describe("Size of the VHD in gigabytes."),
    encryptionSettings: encryptionSettingsSchema.optional(),
    osType: z.enum(["Windows", "Linux"]).optional().describe("The Operating System type."),
  })
  .strict();

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const diskSchema = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    properties: diskPropertiesSchema.optional(),
    sku: diskSkuSchema.optional(),
    tags: tagsSchema.optional(),
    zones: z.array(z.string()).optional().describe("The logical zone list for the disk."),
  })
  .strict();

const diskUpdateSchema = z
  .object({
    properties: diskUpdatePropertiesSchema.optional(),
    sku: diskSkuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

const snapshotSchema = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    properties: diskPropertiesSchema.optional(),
    sku: diskSkuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

const snapshotUpdateSchema = z
  .object({
    properties: diskUpdatePropertiesSchema.optional(),
    sku: diskSkuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

const grantAccessDataSchema = z
  .object({
    access: z.enum(["None", "Read"]).optional().describe("The access level of the SAS grant."),
    durationInSeconds: z.number().int().optional().describe("Time until the SAS access expires."),
  })
  .strict();

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const diskName = z.string().min(1).max(80).describe("The name of the managed disk.");
const snapshotName = z.string().min(1).max(80).describe("The name of the snapshot.");

const subscriptionScope = { subscriptionId };
const resourceGroupScope = { subscriptionId, resourceGroupName };
const diskScope = { subscriptionId, resourceGroupName, diskName };
const snapshotScope = { subscriptionId, resourceGroupName, snapshotName };

export const DisksListInput = z.object(subscriptionScope).strict();
export const SnapshotsListInput = z.object(subscriptionScope).strict();
export const DisksListByResourceGroupInput = z.object(resourceGroupScope).strict();
export const DisksGetInput = z.object(diskScope).strict();
export const DisksDeleteInput = z.object(diskScope).strict();
export const DisksUpdateInput = z
  .object({ ...diskScope, body: diskUpdateSchema.describe("Disk object supplied in the Patch request.") })
  .strict();
export const DisksCreateOrUpdateInput = z
  .object({ ...diskScope, body: diskSchema.describe("Disk object supplied in the Put request.") })
  .strict();
export const DisksGrantAccessInput = z
  .object({ ...diskScope, body: grantAccessDataSchema.describe("Access data for the get disk access operation.") })
  .strict();
export const DisksRevokeAccessInput = z.object(diskScope).strict();
export const SnapshotsListByResourceGroupInput = z.object(resourceGroupScope).strict();
export const SnapshotsGetInput = z.object(snapshotScope).strict();
export const SnapshotsDeleteInput = z.object(snapshotScope).strict();
export const SnapshotsUpdateInput = z
  .object({ ...snapshotScope, body: snapshotUpdateSchema.describe("Snapshot object supplied in the Patch request.") })
  .strict();
export const SnapshotsCreateOrUpdateInput = z
  .object({ ...snapshotScope, body: snapshotSchema.describe("Snapshot object supplied in the Put request.") })
  .strict();
export const SnapshotsGrantAccessInput = z
  .object({
    ...snapshotScope,
    body: grantAccessDataSchema.describe("Access data for the get snapshot access operation."),
  })
  .strict();
export const SnapshotsRevokeAccessInput = z.object(snapshotScope).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const DISK_COLLECTION = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/disks";
const DISK_ITEM = `${DISK_COLLECTION}/{diskName}`;
const SNAPSHOT_COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/snapshots";
const SNAPSHOT_ITEM = `${SNAPSHOT_COLLECTION}/{snapshotName}`;

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new DiskClient(options);
  return [
    {
      name: "disks_list",
      description: "Lists all the disks under a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/disks",
      operationId: "Disks_List",
      inputSchema: DisksListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DisksListInput.parse(input);
        return client.listDisks(parsed);
      },
    },
    {
      name: "snapshots_list",
      description: "Lists snapshots under a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/snapshots",
      operationId: "Snapshots_List",
      inputSchema: SnapshotsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SnapshotsListInput.parse(input);
        return client.listSnapshots(parsed);
      },
    },
    {
      name: "disks_list_by_resource_group",
      description: "Lists all the disks under a resource group.",
      method: "GET",
      path: DISK_COLLECTION,
      operationId: "Disks_ListByResourceGroup",
      inputSchema: DisksListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DisksListByResourceGroupInput.parse(input);
        return client.listDisksByResourceGroup(parsed);
      },
    },
    {
      name: "disks_get",
      description: "Gets information about a disk.",
      method: "GET",
      path: DISK_ITEM,
      operationId: "Disks_Get",
      inputSchema: DisksGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DisksGetInput.parse(input);
        return client.getDisk(parsed);
      },
    },
    {
      name: "disks_delete",
      description: "Deletes a disk.",
      method: "DELETE",
      path: DISK_ITEM,
      operationId: "Disks_Delete",
      inputSchema: DisksDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DisksDeleteInput.parse(input);
        const result = await client.deleteDisk(parsed);
        return result ?? { deleted: true };
      },
    },
    {
      name: "disks_update",
      description: "Updates (patches) a disk.",
      method: "PATCH",
      path: DISK_ITEM,
      operationId: "Disks_Update",
      inputSchema: DisksUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DisksUpdateInput.parse(input);
        return client.updateDisk(parsed);
      },
    },
    {
      name: "disks_create_or_update",
      description: "Creates or updates a disk.",
      method: "PUT",
      path: DISK_ITEM,
      operationId: "Disks_CreateOrUpdate",
      inputSchema: DisksCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DisksCreateOrUpdateInput.parse(input);
        return client.createOrUpdateDisk(parsed);
      },
    },
    {
      name: "disks_grant_access",
      description: "Grants access to a disk and returns the SAS uri.",
      method: "POST",
      path: `${DISK_ITEM}/beginGetAccess`,
      operationId: "Disks_GrantAccess",
      inputSchema: DisksGrantAccessInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DisksGrantAccessInput.parse(input);
        return client.grantDiskAccess(parsed);
      },
    },
    {
      name: "disks_revoke_access",
      description: "Revokes access to a disk.",
      method: "POST",
      path: `${DISK_ITEM}/endGetAccess`,
      operationId: "Disks_RevokeAccess",
      inputSchema: DisksRevokeAccessInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = DisksRevokeAccessInput.parse(input);
        const result = await client.revokeDiskAccess(parsed);
        return result ?? { revoked: true };
      },
    },
    {
      name: "snapshots_list_by_resource_group",
      description: "Lists snapshots under a resource group.",
      method: "GET",
      path: SNAPSHOT_COLLECTION,
      operationId: "Snapshots_ListByResourceGroup",
      inputSchema: SnapshotsListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SnapshotsListByResourceGroupInput.parse(input);
        return client.listSnapshotsByResourceGroup(parsed);
      },
    },
    {
      name: "snapshots_get",
      description: "Gets information about a snapshot.",
      method: "GET",
      path: SNAPSHOT_ITEM,
      operationId: "Snapshots_Get",
      inputSchema: SnapshotsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SnapshotsGetInput.parse(input);
        return client.getSnapshot(parsed);
      },
    },
    {
      name: "snapshots_delete",
      description: "Deletes a snapshot.",
      method: "DELETE",
      path: SNAPSHOT_ITEM,
      operationId: "Snapshots_Delete",
      inputSchema: SnapshotsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SnapshotsDeleteInput.parse(input);
        const result = await client.deleteSnapshot(parsed);
        return result ?? { deleted: true };
      },
    },
    {
      name: "snapshots_update",
      description: "Updates (patches) a snapshot.",
      method: "PATCH",
      path: SNAPSHOT_ITEM,
      operationId: "Snapshots_Update",
      inputSchema: SnapshotsUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SnapshotsUpdateInput.parse(input);
        return client.updateSnapshot(parsed);
      },
    },
    {
      name: "snapshots_create_or_update",
      description: "Creates or updates a snapshot.",
      method: "PUT",
      path: SNAPSHOT_ITEM,
      operationId: "Snapshots_CreateOrUpdate",
      inputSchema: SnapshotsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SnapshotsCreateOrUpdateInput.parse(input);
        return client.createOrUpdateSnapshot(parsed);
      },
    },
    {
      name: "snapshots_grant_access",
      description: "Grants access to a snapshot and returns the SAS uri.",
      method: "POST",
      path: `${SNAPSHOT_ITEM}/beginGetAccess`,
      operationId: "Snapshots_GrantAccess",
      inputSchema: SnapshotsGrantAccessInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SnapshotsGrantAccessInput.parse(input);
        return client.grantSnapshotAccess(parsed);
      },
    },
    {
      name: "snapshots_revoke_access",
      description: "Revokes access to a snapshot.",
      method: "POST",
      path: `${SNAPSHOT_ITEM}/endGetAccess`,
      operationId: "Snapshots_RevokeAccess",
      inputSchema: SnapshotsRevokeAccessInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SnapshotsRevokeAccessInput.parse(input);
        const result = await client.revokeSnapshotAccess(parsed);
        return result ?? { revoked: true };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
