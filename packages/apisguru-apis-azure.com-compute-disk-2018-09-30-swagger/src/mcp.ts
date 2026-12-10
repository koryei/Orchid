import { z } from "zod";
import {
  API_PATHS,
  DISK_GRANT_ACCESS_PATH,
  DISK_PATH,
  DISK_REVOKE_ACCESS_PATH,
  DiskClient,
  SNAPSHOT_GRANT_ACCESS_PATH,
  SNAPSHOT_PATH,
  SNAPSHOT_REVOKE_ACCESS_PATH,
  type AccessUri,
  type ClientOptions,
  type Disk,
  type DiskList,
  type DiskUpdate,
  type Snapshot,
  type SnapshotList,
  type SnapshotUpdate,
} from "./client.js";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const diskName = z
  .string()
  .min(1)
  .max(80)
  .describe("The name of the managed disk. Immutable after creation; a-z, A-Z, 0-9 and _ only, max 80 chars.");
const snapshotName = z
  .string()
  .min(1)
  .max(80)
  .describe("The name of the snapshot. Immutable after creation; a-z, A-Z, 0-9 and _ only, max 80 chars.");

const SourceVaultSchema = z
  .object({ id: z.string().describe("Azure Resource Manager resource id of the Key Vault.").optional() })
  .strict()
  .describe("The vault id in the form /subscriptions/{id}/resourceGroups/{rg}/providers/Microsoft.KeyVault/vaults/{name}.");

const KeyVaultAndSecretReferenceSchema = z
  .object({ secretUrl: z.string().min(1), sourceVault: SourceVaultSchema })
  .strict();

const KeyVaultAndKeyReferenceSchema = z
  .object({ keyUrl: z.string().min(1), sourceVault: SourceVaultSchema })
  .strict();

const EncryptionSettingsElementSchema = z
  .object({
    diskEncryptionKey: KeyVaultAndSecretReferenceSchema.optional(),
    keyEncryptionKey: KeyVaultAndKeyReferenceSchema.optional(),
  })
  .strict();

const EncryptionSettingsCollectionSchema = z
  .object({
    enabled: z.boolean(),
    encryptionSettings: z.array(EncryptionSettingsElementSchema).optional(),
  })
  .strict();

const ImageDiskReferenceSchema = z
  .object({
    id: z.string().min(1),
    lun: z.number().int().optional(),
  })
  .strict();

const CreationDataSchema = z
  .object({
    createOption: z.string().min(1).describe("Source of the disk creation: Empty, Attach, FromImage, Import, Copy, Restore or Upload."),
    imageReference: ImageDiskReferenceSchema.optional(),
    sourceResourceId: z.string().optional(),
    sourceUri: z.string().optional(),
    storageAccountId: z.string().optional(),
  })
  .strict();

const DiskSkuSchema = z
  .object({
    name: z.string().min(1).optional(),
    tier: z.string().min(1).optional(),
  })
  .strict();

const DiskPropertiesSchema = z
  .object({
    creationData: CreationDataSchema,
    diskIOPSReadWrite: z.number().int().optional(),
    diskMBpsReadWrite: z.number().int().optional(),
    diskSizeGB: z.number().int().optional(),
    diskState: z.string().optional(),
    encryptionSettingsCollection: EncryptionSettingsCollectionSchema.optional(),
    hyperVGeneration: z.string().optional(),
    osType: z.enum(["Windows", "Linux"]).optional(),
    provisioningState: z.string().optional(),
    timeCreated: z.string().optional(),
  })
  .strict();

const ResourceFields = {
  id: z.string().optional(),
  location: z.string().min(1).describe("Azure region of the resource."),
  name: z.string().optional(),
  tags: z.record(z.string()).optional(),
  type: z.string().optional(),
};

export const DiskSchema = z
  .object({
    ...ResourceFields,
    managedBy: z.string().optional(),
    properties: DiskPropertiesSchema.optional(),
    sku: DiskSkuSchema.optional(),
    zones: z.array(z.string()).optional(),
  })
  .strict()
  .describe("Disk resource.");

const DiskUpdatePropertiesSchema = z
  .object({
    diskIOPSReadWrite: z.number().int().optional(),
    diskMBpsReadWrite: z.number().int().optional(),
    diskSizeGB: z.number().int().optional(),
    encryptionSettingsCollection: EncryptionSettingsCollectionSchema.optional(),
    osType: z.enum(["Windows", "Linux"]).optional(),
  })
  .strict();

export const DiskUpdateSchema = z
  .object({
    properties: DiskUpdatePropertiesSchema.optional(),
    sku: DiskSkuSchema.optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict()
  .describe("Disk update resource.");

const SnapshotSkuSchema = z
  .object({
    name: z.string().min(1).optional(),
    tier: z.string().min(1).optional(),
  })
  .strict();

const SnapshotPropertiesSchema = z
  .object({
    creationData: CreationDataSchema,
    diskSizeGB: z.number().int().optional(),
    encryptionSettingsCollection: EncryptionSettingsCollectionSchema.optional(),
    hyperVGeneration: z.string().optional(),
    osType: z.enum(["Windows", "Linux"]).optional(),
    provisioningState: z.string().optional(),
    timeCreated: z.string().optional(),
  })
  .strict();

export const SnapshotSchema = z
  .object({
    ...ResourceFields,
    managedBy: z.string().optional(),
    properties: SnapshotPropertiesSchema.optional(),
    sku: SnapshotSkuSchema.optional(),
  })
  .strict()
  .describe("Snapshot resource.");

const SnapshotUpdatePropertiesSchema = z
  .object({
    diskSizeGB: z.number().int().optional(),
    encryptionSettingsCollection: EncryptionSettingsCollectionSchema.optional(),
    osType: z.enum(["Windows", "Linux"]).optional(),
  })
  .strict();

export const SnapshotUpdateSchema = z
  .object({
    properties: SnapshotUpdatePropertiesSchema.optional(),
    sku: SnapshotSkuSchema.optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict()
  .describe("Snapshot update resource.");

export const GrantAccessDataSchema = z
  .object({
    access: z.enum(["None", "Read", "Write"]),
    durationInSeconds: z.number().int().describe("Time duration in seconds until the SAS access expires."),
  })
  .strict()
  .describe("Data used for requesting a SAS.");

export const SubscriptionInput = z.object({ subscriptionId }).strict();
export const ResourceGroupInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const DiskInput = z.object({ subscriptionId, resourceGroupName, diskName }).strict();
export const SnapshotInput = z.object({ subscriptionId, resourceGroupName, snapshotName }).strict();
export const DiskBodyInput = DiskInput.extend({ disk: DiskSchema }).strict();
export const DiskUpdateBodyInput = DiskInput.extend({ disk: DiskUpdateSchema }).strict();
export const SnapshotBodyInput = SnapshotInput.extend({ snapshot: SnapshotSchema }).strict();
export const SnapshotUpdateBodyInput = SnapshotInput.extend({ snapshot: SnapshotUpdateSchema }).strict();
export const DiskGrantAccessInput = DiskInput.extend({ data: GrantAccessDataSchema }).strict();
export const SnapshotGrantAccessInput = SnapshotInput.extend({ data: GrantAccessDataSchema }).strict();

export type SubscriptionInput = z.infer<typeof SubscriptionInput>;
export type ResourceGroupInput = z.infer<typeof ResourceGroupInput>;
export type DiskInput = z.infer<typeof DiskInput>;
export type SnapshotInput = z.infer<typeof SnapshotInput>;
export type DiskBodyInput = z.infer<typeof DiskBodyInput>;
export type DiskUpdateBodyInput = z.infer<typeof DiskUpdateBodyInput>;
export type SnapshotBodyInput = z.infer<typeof SnapshotBodyInput>;
export type SnapshotUpdateBodyInput = z.infer<typeof SnapshotUpdateBodyInput>;
export type DiskGrantAccessInput = z.infer<typeof DiskGrantAccessInput>;
export type SnapshotGrantAccessInput = z.infer<typeof SnapshotGrantAccessInput>;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

function buildTools(options: ClientOptions): readonly McpTool[] {
  const client = new DiskClient(options);

  return [
    {
      name: "disks_list",
      description: "Lists all the managed disks under a subscription.",
      method: "GET",
      path: API_PATHS.disks,
      operationId: "Disks_List",
      inputSchema: SubscriptionInput,
      handler: async (input: unknown): Promise<DiskList> => {
        const parsed = SubscriptionInput.parse(input);
        return client.listDisks(parsed.subscriptionId);
      },
    },
    {
      name: "snapshots_list",
      description: "Lists all the snapshots under a subscription.",
      method: "GET",
      path: API_PATHS.snapshots,
      operationId: "Snapshots_List",
      inputSchema: SubscriptionInput,
      handler: async (input: unknown): Promise<SnapshotList> => {
        const parsed = SubscriptionInput.parse(input);
        return client.listSnapshots(parsed.subscriptionId);
      },
    },
    {
      name: "disks_list_by_resource_group",
      description: "Lists all the managed disks under a resource group.",
      method: "GET",
      path: API_PATHS.resourceGroupDisks,
      operationId: "Disks_ListByResourceGroup",
      inputSchema: ResourceGroupInput,
      handler: async (input: unknown): Promise<DiskList> => {
        const parsed = ResourceGroupInput.parse(input);
        return client.listDisksByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName);
      },
    },
    {
      name: "disks_delete",
      description: "Deletes a managed disk. Long running operation.",
      method: "DELETE",
      path: DISK_PATH,
      operationId: "Disks_Delete",
      inputSchema: DiskInput,
      handler: async (input: unknown): Promise<void> => {
        const parsed = DiskInput.parse(input);
        return client.deleteDisk(parsed.subscriptionId, parsed.resourceGroupName, parsed.diskName);
      },
    },
    {
      name: "disks_get",
      description: "Gets information about a managed disk.",
      method: "GET",
      path: DISK_PATH,
      operationId: "Disks_Get",
      inputSchema: DiskInput,
      handler: async (input: unknown): Promise<Disk> => {
        const parsed = DiskInput.parse(input);
        return client.getDisk(parsed.subscriptionId, parsed.resourceGroupName, parsed.diskName);
      },
    },
    {
      name: "disks_update",
      description: "Updates (patches) a managed disk. Long running operation.",
      method: "PATCH",
      path: DISK_PATH,
      operationId: "Disks_Update",
      inputSchema: DiskUpdateBodyInput,
      handler: async (input: unknown): Promise<Disk> => {
        const parsed = DiskUpdateBodyInput.parse(input);
        return client.updateDisk(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.diskName,
          parsed.disk as DiskUpdate
        );
      },
    },
    {
      name: "disks_create_or_update",
      description: "Creates or updates a managed disk. Long running operation.",
      method: "PUT",
      path: DISK_PATH,
      operationId: "Disks_CreateOrUpdate",
      inputSchema: DiskBodyInput,
      handler: async (input: unknown): Promise<Disk> => {
        const parsed = DiskBodyInput.parse(input);
        return client.createOrUpdateDisk(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.diskName,
          parsed.disk as Disk
        );
      },
    },
    {
      name: "disks_grant_access",
      description: "Grants access to a managed disk by returning a SAS uri. Long running operation.",
      method: "POST",
      path: DISK_GRANT_ACCESS_PATH,
      operationId: "Disks_GrantAccess",
      inputSchema: DiskGrantAccessInput,
      handler: async (input: unknown): Promise<AccessUri> => {
        const parsed = DiskGrantAccessInput.parse(input);
        return client.grantDiskAccess(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.diskName,
          parsed.data
        );
      },
    },
    {
      name: "disks_revoke_access",
      description: "Revokes access to a managed disk. Long running operation.",
      method: "POST",
      path: DISK_REVOKE_ACCESS_PATH,
      operationId: "Disks_RevokeAccess",
      inputSchema: DiskInput,
      handler: async (input: unknown): Promise<void> => {
        const parsed = DiskInput.parse(input);
        return client.revokeDiskAccess(parsed.subscriptionId, parsed.resourceGroupName, parsed.diskName);
      },
    },
    {
      name: "snapshots_list_by_resource_group",
      description: "Lists snapshots under a resource group.",
      method: "GET",
      path: API_PATHS.resourceGroupSnapshots,
      operationId: "Snapshots_ListByResourceGroup",
      inputSchema: ResourceGroupInput,
      handler: async (input: unknown): Promise<SnapshotList> => {
        const parsed = ResourceGroupInput.parse(input);
        return client.listSnapshotsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName);
      },
    },
    {
      name: "snapshots_delete",
      description: "Deletes a snapshot. Long running operation.",
      method: "DELETE",
      path: SNAPSHOT_PATH,
      operationId: "Snapshots_Delete",
      inputSchema: SnapshotInput,
      handler: async (input: unknown): Promise<void> => {
        const parsed = SnapshotInput.parse(input);
        return client.deleteSnapshot(parsed.subscriptionId, parsed.resourceGroupName, parsed.snapshotName);
      },
    },
    {
      name: "snapshots_get",
      description: "Gets information about a snapshot.",
      method: "GET",
      path: SNAPSHOT_PATH,
      operationId: "Snapshots_Get",
      inputSchema: SnapshotInput,
      handler: async (input: unknown): Promise<Snapshot> => {
        const parsed = SnapshotInput.parse(input);
        return client.getSnapshot(parsed.subscriptionId, parsed.resourceGroupName, parsed.snapshotName);
      },
    },
    {
      name: "snapshots_update",
      description: "Updates (patches) a snapshot. Long running operation.",
      method: "PATCH",
      path: SNAPSHOT_PATH,
      operationId: "Snapshots_Update",
      inputSchema: SnapshotUpdateBodyInput,
      handler: async (input: unknown): Promise<Snapshot> => {
        const parsed = SnapshotUpdateBodyInput.parse(input);
        return client.updateSnapshot(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.snapshotName,
          parsed.snapshot as SnapshotUpdate
        );
      },
    },
    {
      name: "snapshots_create_or_update",
      description: "Creates or updates a snapshot. Long running operation.",
      method: "PUT",
      path: SNAPSHOT_PATH,
      operationId: "Snapshots_CreateOrUpdate",
      inputSchema: SnapshotBodyInput,
      handler: async (input: unknown): Promise<Snapshot> => {
        const parsed = SnapshotBodyInput.parse(input);
        return client.createOrUpdateSnapshot(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.snapshotName,
          parsed.snapshot as Snapshot
        );
      },
    },
    {
      name: "snapshots_grant_access",
      description: "Grants access to a snapshot by returning a SAS uri. Long running operation.",
      method: "POST",
      path: SNAPSHOT_GRANT_ACCESS_PATH,
      operationId: "Snapshots_GrantAccess",
      inputSchema: SnapshotGrantAccessInput,
      handler: async (input: unknown): Promise<AccessUri> => {
        const parsed = SnapshotGrantAccessInput.parse(input);
        return client.grantSnapshotAccess(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.snapshotName,
          parsed.data
        );
      },
    },
    {
      name: "snapshots_revoke_access",
      description: "Revokes access to a snapshot. Long running operation.",
      method: "POST",
      path: SNAPSHOT_REVOKE_ACCESS_PATH,
      operationId: "Snapshots_RevokeAccess",
      inputSchema: SnapshotInput,
      handler: async (input: unknown): Promise<void> => {
        const parsed = SnapshotInput.parse(input);
        return client.revokeSnapshotAccess(parsed.subscriptionId, parsed.resourceGroupName, parsed.snapshotName);
      },
    },
  ];
}

export function createDiskMcpServer(options: ClientOptions = {}): readonly McpTool[] {
  return buildTools(options);
}

export const MCP_TOOLS: readonly McpTool[] = buildTools({});

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
