import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizeRequest,
  type CapacityPool,
  type CapacityPoolList,
  type CapacityPoolPatch,
  type ClientOptions,
  type NetAppAccount,
  type NetAppAccountList,
  type NetAppAccountPatch,
  type OperationListResult,
  type ReplicationStatus,
  type ResourceNameAvailability,
  type ResourceNameAvailabilityRequest,
  type SnapshotsList,
  type Snapshot,
  type SnapshotPatch,
  type Volume,
  type VolumeList,
  type VolumePatch,
  type VolumeRevert,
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

/** Semantic MCP server exposing every operation of the Microsoft NetApp API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-netapp-2019-11-01-swagger";
const SERVER_VERSION = "2019-11-01";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z.string().min(1).max(90).describe("The Azure resource group name");
const accountName = z.string().min(1).describe("The NetApp account name");
const poolName = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9\-_]{0,63}$/)
  .describe("The capacity pool name");
const volumeName = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z][a-zA-Z0-9\-_]{0,63}$/)
  .describe("The volume name");
const snapshotName = z.string().min(1).describe("The snapshot name");
const location = z.string().min(1).describe("The Azure location, e.g. eastus");
const nextLink = z.string().min(1).optional().describe("Absolute continuation URL from a previous page");

const tags = z.record(z.string()).optional().describe("Resource tags");
const serviceLevel = z.enum(["Standard", "Premium", "Ultra"]).optional().describe("Service level of the file system");
const id = z.string().optional().describe("Resource id");
const name = z.string().optional().describe("Resource name");
const type = z.string().optional().describe("Resource type");
const resourceLocation = z.string().optional().describe("Resource location");
const provisioningState = z.string().optional().describe("Azure lifecycle management state");

const activeDirectory = z
  .object({
    activeDirectoryId: z.string().optional(),
    dns: z.string().optional(),
    domain: z.string().optional(),
    organizationalUnit: z.string().optional(),
    password: z.string().optional(),
    site: z.string().optional(),
    smbServerName: z.string().optional(),
    status: z.string().optional(),
    username: z.string().optional(),
  })
  .strict();

const accountProperties = z
  .object({
    activeDirectories: z.array(activeDirectory).optional(),
    provisioningState: provisioningState,
  })
  .strict();

const netAppAccount = z.object({ id, location: resourceLocation, name, properties: accountProperties.optional(), tags, type }).strict();
const netAppAccountPatch = z
  .object({ id, location: resourceLocation, name, properties: accountProperties.optional(), tags, type })
  .strict();

const poolProperties = z
  .object({
    poolId: z.string().optional(),
    provisioningState: provisioningState,
    serviceLevel: serviceLevel,
    size: z.number().int().optional().describe("Provisioned size in bytes, multiple of 4398046511104"),
  })
  .strict();
const poolPatchProperties = z
  .object({
    serviceLevel: serviceLevel,
    size: z.number().int().optional().describe("Provisioned size in bytes, multiple of 4398046511104"),
  })
  .strict();
const capacityPool = z.object({ id, location: resourceLocation, name, properties: poolProperties, tags, type }).strict();
const capacityPoolPatch = z
  .object({ id, location: resourceLocation, name, properties: poolPatchProperties.optional(), tags, type })
  .strict();

const exportPolicyRule = z
  .object({
    allowedClients: z.string().optional(),
    cifs: z.boolean().optional(),
    nfsv3: z.boolean().optional(),
    nfsv41: z.boolean().optional(),
    ruleIndex: z.number().int().optional(),
    unixReadOnly: z.boolean().optional(),
    unixReadWrite: z.boolean().optional(),
  })
  .strict();
const exportPolicy = z.object({ rules: z.array(exportPolicyRule).optional() }).strict();
const replicationObject = z
  .object({
    endpointType: z.enum(["src", "dst"]).optional(),
    remoteVolumeRegion: z.string().optional(),
    remoteVolumeResourceId: z.string().optional(),
    replicationId: z.string().optional(),
    replicationSchedule: z.enum(["_10minutely", "hourly", "daily", "weekly", "monthly"]).optional(),
  })
  .strict();
const mountTargetProperties = z
  .object({
    fileSystemId: z.string().optional(),
    ipAddress: z.string().optional(),
    mountTargetId: z.string().optional(),
    smbServerFqdn: z.string().optional(),
  })
  .strict();
const mountTarget = z
  .object({ id, location: resourceLocation, name, properties: mountTargetProperties.optional(), tags, type })
  .strict();

const volumeProperties = z
  .object({
    baremetalTenantId: z.string().optional(),
    creationToken: z.string().min(1).max(80).describe("A unique file path for the volume"),
    dataProtection: z.object({ replication: replicationObject.optional() }).strict().optional(),
    exportPolicy: exportPolicy.optional(),
    fileSystemId: z.string().optional(),
    isRestoring: z.boolean().optional(),
    mountTargets: z.array(z.object({ value: z.array(mountTarget).optional() }).strict()).optional(),
    protocolTypes: z.array(z.string()).optional(),
    provisioningState: provisioningState,
    serviceLevel: serviceLevel,
    snapshotId: z.string().optional(),
    subnetId: z.string().min(1).describe("Azure Resource URI of a delegated subnet"),
    usageThreshold: z.number().int().optional().describe("Soft quota in bytes"),
    volumeType: z.string().optional(),
  })
  .strict();
const volumePatchProperties = z
  .object({ exportPolicy: exportPolicy.optional(), serviceLevel: serviceLevel, usageThreshold: z.number().int().optional() })
  .strict();
const volume = z.object({ id, location: resourceLocation, name, properties: volumeProperties, tags, type }).strict();
const volumePatch = z
  .object({ id, location: resourceLocation, name, properties: volumePatchProperties.optional(), tags, type })
  .strict();

const snapshotProperties = z
  .object({
    created: z.string().optional(),
    fileSystemId: z.string().optional(),
    provisioningState: provisioningState,
    snapshotId: z.string().optional(),
  })
  .strict();
const snapshot = z.object({ id, location: resourceLocation, name, properties: snapshotProperties.optional(), type }).strict();
const snapshotPatch = z.object({ id, location: resourceLocation, name, type }).strict();

const availabilityRequest = z
  .object({
    name: z.string().min(1).describe("Resource name to verify"),
    type: z
      .enum([
        "Microsoft.NetApp/netAppAccounts",
        "Microsoft.NetApp/netAppAccounts/capacityPools",
        "Microsoft.NetApp/netAppAccounts/capacityPools/volumes",
        "Microsoft.NetApp/netAppAccounts/capacityPools/volumes/snapshots",
      ])
      .describe("Resource type used for verification"),
    resourceGroup: z.string().min(1).describe("Resource group name"),
  })
  .strict();

const authorizeRequest = z.object({ remoteVolumeResourceId: z.string().optional() }).strict();
const volumeRevert = z.object({ snapshotId: z.string().optional() }).strict();

const operationsListSchema = z.object({}).strict();
const availabilitySchema = z.object({ subscriptionId, location, body: availabilityRequest }).strict();
const accountsListSchema = z.object({ subscriptionId, resourceGroupName, nextLink }).strict();
const accountKeySchema = z.object({ subscriptionId, resourceGroupName, accountName }).strict();
const accountBodySchema = z.object({ subscriptionId, resourceGroupName, accountName, body: netAppAccount }).strict();
const accountPatchSchema = z.object({ subscriptionId, resourceGroupName, accountName, body: netAppAccountPatch }).strict();
const poolsListSchema = z.object({ subscriptionId, resourceGroupName, accountName, nextLink }).strict();
const poolKeySchema = z.object({ subscriptionId, resourceGroupName, accountName, poolName }).strict();
const poolBodySchema = z.object({ subscriptionId, resourceGroupName, accountName, poolName, body: capacityPool }).strict();
const poolPatchSchema = z.object({ subscriptionId, resourceGroupName, accountName, poolName, body: capacityPoolPatch }).strict();
const volumesListSchema = z.object({ subscriptionId, resourceGroupName, accountName, poolName, nextLink }).strict();
const volumeKeySchema = z.object({ subscriptionId, resourceGroupName, accountName, poolName, volumeName }).strict();
const volumeBodySchema = z.object({ subscriptionId, resourceGroupName, accountName, poolName, volumeName, body: volume }).strict();
const volumePatchSchema = z
  .object({ subscriptionId, resourceGroupName, accountName, poolName, volumeName, body: volumePatch })
  .strict();
const authorizeReplicationSchema = z
  .object({ subscriptionId, resourceGroupName, accountName, poolName, volumeName, body: authorizeRequest })
  .strict();
const revertSchema = z
  .object({ subscriptionId, resourceGroupName, accountName, poolName, volumeName, body: volumeRevert })
  .strict();
const snapshotsListSchema = z
  .object({ subscriptionId, resourceGroupName, accountName, poolName, volumeName, nextLink })
  .strict();
const snapshotKeySchema = z
  .object({ subscriptionId, resourceGroupName, accountName, poolName, volumeName, snapshotName })
  .strict();
const snapshotBodySchema = z
  .object({ subscriptionId, resourceGroupName, accountName, poolName, volumeName, snapshotName, body: snapshot })
  .strict();
const snapshotPatchSchema = z
  .object({ subscriptionId, resourceGroupName, accountName, poolName, volumeName, snapshotName, body: snapshotPatch })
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

/**
 * Build the MCP tool catalogue bound to a specific SDK client.
 * One tool per OpenAPI operation: 100% endpoint parity.
 */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const account = (p: z.infer<typeof accountKeySchema>) => ({
    subscriptionId: p.subscriptionId,
    resourceGroupName: p.resourceGroupName,
    accountName: p.accountName,
  });
  const pool = (p: z.infer<typeof poolKeySchema>) => ({ ...account(p), poolName: p.poolName });
  const volume = (p: z.infer<typeof volumeKeySchema>) => ({ ...pool(p), volumeName: p.volumeName });

  return [
    {
      name: "operations_list",
      description: "List all available Microsoft.NetApp REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.NetApp/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationListResult> => client.operationsList()),
    },
    {
      name: "net_app_resource_check_file_path_availability",
      description: "Check whether a file path is available for a new volume in a location.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkFilePathAvailability",
      operationId: "NetAppResource_CheckFilePathAvailability",
      inputSchema: availabilitySchema,
      handler: (input) =>
        run(
          availabilitySchema,
          input,
          async (parsed): Promise<ResourceNameAvailability> =>
            client.checkFilePathAvailability(
              parsed.location,
              parsed.body as ResourceNameAvailabilityRequest,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "net_app_resource_check_name_availability",
      description: "Check whether a NetApp resource name is available in a location.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkNameAvailability",
      operationId: "NetAppResource_CheckNameAvailability",
      inputSchema: availabilitySchema,
      handler: (input) =>
        run(
          availabilitySchema,
          input,
          async (parsed): Promise<ResourceNameAvailability> =>
            client.checkNameAvailability(
              parsed.location,
              parsed.body as ResourceNameAvailabilityRequest,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "accounts_list",
      description: "List and describe all NetApp accounts in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts",
      operationId: "Accounts_List",
      inputSchema: accountsListSchema,
      handler: (input) =>
        run(accountsListSchema, input, async (parsed): Promise<NetAppAccountList> =>
          client.accountsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            nextLink: parsed.nextLink,
          })
        ),
    },
    {
      name: "accounts_delete",
      description: "Delete the specified NetApp account.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
      operationId: "Accounts_Delete",
      inputSchema: accountKeySchema,
      handler: (input) =>
        run(accountKeySchema, input, async (parsed): Promise<void> => {
          await client.accountsDelete(account(parsed));
        }),
    },
    {
      name: "accounts_get",
      description: "Get the specified NetApp account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
      operationId: "Accounts_Get",
      inputSchema: accountKeySchema,
      handler: (input) =>
        run(accountKeySchema, input, async (parsed): Promise<NetAppAccount> => client.accountsGet(account(parsed))),
    },
    {
      name: "accounts_update",
      description: "Patch the specified NetApp account.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
      operationId: "Accounts_Update",
      inputSchema: accountPatchSchema,
      handler: (input) =>
        run(accountPatchSchema, input, async (parsed): Promise<NetAppAccount> =>
          client.accountsUpdate(account(parsed), parsed.body as NetAppAccountPatch)
        ),
    },
    {
      name: "accounts_create_or_update",
      description: "Create or update the specified NetApp account within the resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
      operationId: "Accounts_CreateOrUpdate",
      inputSchema: accountBodySchema,
      handler: (input) =>
        run(accountBodySchema, input, async (parsed): Promise<NetAppAccount> =>
          client.accountsCreateOrUpdate(account(parsed), parsed.body as NetAppAccount)
        ),
    },
    {
      name: "pools_list",
      description: "List all capacity pools in the NetApp account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools",
      operationId: "Pools_List",
      inputSchema: poolsListSchema,
      handler: (input) =>
        run(poolsListSchema, input, async (parsed): Promise<CapacityPoolList> =>
          client.poolsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            nextLink: parsed.nextLink,
          })
        ),
    },
    {
      name: "pools_delete",
      description: "Delete the specified capacity pool.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
      operationId: "Pools_Delete",
      inputSchema: poolKeySchema,
      handler: (input) =>
        run(poolKeySchema, input, async (parsed): Promise<void> => {
          await client.poolsDelete(pool(parsed));
        }),
    },
    {
      name: "pools_get",
      description: "Get details of the specified capacity pool.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
      operationId: "Pools_Get",
      inputSchema: poolKeySchema,
      handler: (input) =>
        run(poolKeySchema, input, async (parsed): Promise<CapacityPool> => client.poolsGet(pool(parsed))),
    },
    {
      name: "pools_update",
      description: "Patch the specified capacity pool.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
      operationId: "Pools_Update",
      inputSchema: poolPatchSchema,
      handler: (input) =>
        run(poolPatchSchema, input, async (parsed): Promise<CapacityPool> =>
          client.poolsUpdate(pool(parsed), parsed.body as CapacityPoolPatch)
        ),
    },
    {
      name: "pools_create_or_update",
      description: "Create or update the specified capacity pool within the resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
      operationId: "Pools_CreateOrUpdate",
      inputSchema: poolBodySchema,
      handler: (input) =>
        run(poolBodySchema, input, async (parsed): Promise<CapacityPool> =>
          client.poolsCreateOrUpdate(pool(parsed), parsed.body as CapacityPool)
        ),
    },
    {
      name: "volumes_list",
      description: "List all volumes within the capacity pool.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes",
      operationId: "Volumes_List",
      inputSchema: volumesListSchema,
      handler: (input) =>
        run(volumesListSchema, input, async (parsed): Promise<VolumeList> =>
          client.volumesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            poolName: parsed.poolName,
            nextLink: parsed.nextLink,
          })
        ),
    },
    {
      name: "volumes_delete",
      description: "Delete the specified volume.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
      operationId: "Volumes_Delete",
      inputSchema: volumeKeySchema,
      handler: (input) =>
        run(volumeKeySchema, input, async (parsed): Promise<void> => {
          await client.volumesDelete(volume(parsed));
        }),
    },
    {
      name: "volumes_get",
      description: "Get the details of the specified volume.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
      operationId: "Volumes_Get",
      inputSchema: volumeKeySchema,
      handler: (input) =>
        run(volumeKeySchema, input, async (parsed): Promise<Volume> => client.volumesGet(volume(parsed))),
    },
    {
      name: "volumes_update",
      description: "Patch the specified volume.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
      operationId: "Volumes_Update",
      inputSchema: volumePatchSchema,
      handler: (input) =>
        run(volumePatchSchema, input, async (parsed): Promise<Volume> =>
          client.volumesUpdate(volume(parsed), parsed.body as VolumePatch)
        ),
    },
    {
      name: "volumes_create_or_update",
      description: "Create or update the specified volume within the capacity pool.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
      operationId: "Volumes_CreateOrUpdate",
      inputSchema: volumeBodySchema,
      handler: (input) =>
        run(volumeBodySchema, input, async (parsed): Promise<Volume> =>
          client.volumesCreateOrUpdate(volume(parsed), parsed.body as Volume)
        ),
    },
    {
      name: "volumes_authorize_replication",
      description: "Authorize the replication connection on the source volume.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/authorizeReplication",
      operationId: "Volumes_AuthorizeReplication",
      inputSchema: authorizeReplicationSchema,
      handler: (input) =>
        run(authorizeReplicationSchema, input, async (parsed): Promise<void> => {
          await client.volumesAuthorizeReplication(volume(parsed), parsed.body as AuthorizeRequest);
        }),
    },
    {
      name: "volumes_break_replication",
      description: "Break the replication connection on the destination volume.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/breakReplication",
      operationId: "Volumes_BreakReplication",
      inputSchema: volumeKeySchema,
      handler: (input) =>
        run(volumeKeySchema, input, async (parsed): Promise<void> => {
          await client.volumesBreakReplication(volume(parsed));
        }),
    },
    {
      name: "volumes_delete_replication",
      description: "Delete the replication connection on the destination volume and release the source replication.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/deleteReplication",
      operationId: "Volumes_DeleteReplication",
      inputSchema: volumeKeySchema,
      handler: (input) =>
        run(volumeKeySchema, input, async (parsed): Promise<void> => {
          await client.volumesDeleteReplication(volume(parsed));
        }),
    },
    {
      name: "volumes_replication_status",
      description: "Get the status of the replication of a volume.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/replicationStatus",
      operationId: "Volumes_ReplicationStatus",
      inputSchema: volumeKeySchema,
      handler: (input) =>
        run(volumeKeySchema, input, async (parsed): Promise<ReplicationStatus> =>
          client.volumesReplicationStatus(volume(parsed))
        ),
    },
    {
      name: "volumes_resync_replication",
      description: "Resync the replication connection on a volume.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/resyncReplication",
      operationId: "Volumes_ResyncReplication",
      inputSchema: volumeKeySchema,
      handler: (input) =>
        run(volumeKeySchema, input, async (parsed): Promise<void> => {
          await client.volumesResyncReplication(volume(parsed));
        }),
    },
    {
      name: "volumes_revert",
      description: "Revert a volume to the snapshot specified in the body.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/revert",
      operationId: "Volumes_Revert",
      inputSchema: revertSchema,
      handler: (input) =>
        run(revertSchema, input, async (parsed): Promise<void> => {
          await client.volumesRevert(volume(parsed), parsed.body as VolumeRevert);
        }),
    },
    {
      name: "snapshots_list",
      description: "List all snapshots associated with the volume.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots",
      operationId: "Snapshots_List",
      inputSchema: snapshotsListSchema,
      handler: (input) =>
        run(snapshotsListSchema, input, async (parsed): Promise<SnapshotsList> =>
          client.snapshotsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            poolName: parsed.poolName,
            volumeName: parsed.volumeName,
            nextLink: parsed.nextLink,
          })
        ),
    },
    {
      name: "snapshots_delete",
      description: "Delete the specified snapshot.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
      operationId: "Snapshots_Delete",
      inputSchema: snapshotKeySchema,
      handler: (input) =>
        run(snapshotKeySchema, input, async (parsed): Promise<void> => {
          await client.snapshotsDelete(parsed);
        }),
    },
    {
      name: "snapshots_get",
      description: "Get details of the specified snapshot.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
      operationId: "Snapshots_Get",
      inputSchema: snapshotKeySchema,
      handler: (input) =>
        run(snapshotKeySchema, input, async (parsed): Promise<Snapshot> => client.snapshotsGet(parsed)),
    },
    {
      name: "snapshots_update",
      description: "Patch the specified snapshot.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
      operationId: "Snapshots_Update",
      inputSchema: snapshotPatchSchema,
      handler: (input) =>
        run(snapshotPatchSchema, input, async (parsed): Promise<Snapshot> =>
          client.snapshotsUpdate(parsed, parsed.body as SnapshotPatch)
        ),
    },
    {
      name: "snapshots_create",
      description: "Create the specified snapshot within the given volume.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
      operationId: "Snapshots_Create",
      inputSchema: snapshotBodySchema,
      handler: (input) =>
        run(snapshotBodySchema, input, async (parsed): Promise<Snapshot> =>
          client.snapshotsCreate(parsed, parsed.body as Snapshot)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
