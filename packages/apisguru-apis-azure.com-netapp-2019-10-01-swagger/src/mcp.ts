import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizeRequest,
  type CapacityPool,
  type CapacityPoolList,
  type CapacityPoolPatch,
  type ClientOptions,
  type MountTargetList,
  type NetAppAccount,
  type NetAppAccountList,
  type NetAppAccountPatch,
  type OperationListResult,
  type ReplicationStatus,
  type ResourceNameAvailability,
  type ResourceNameAvailabilityRequest,
  type Snapshot,
  type SnapshotPatch,
  type SnapshotsList,
  type Volume,
  type VolumeList,
  type VolumePatch,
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

const SERVER_NAME = "apisguru-apis-azure.com-netapp-2019-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const PROVIDER_BASE = "/providers/Microsoft.NetApp";
const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.NetApp";
const ACCOUNTS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts";
const ACCOUNT_BASE = `${ACCOUNTS_BASE}/{accountName}`;
const POOLS_BASE = `${ACCOUNT_BASE}/capacityPools`;
const POOL_BASE = `${POOLS_BASE}/{poolName}`;
const VOLUMES_BASE = `${POOL_BASE}/volumes`;
const VOLUME_BASE = `${VOLUMES_BASE}/{volumeName}`;
const SNAPSHOTS_BASE = `${VOLUME_BASE}/snapshots`;
const SNAPSHOT_BASE = `${SNAPSHOTS_BASE}/{snapshotName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const locationSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9]+$/)
  .describe("The Azure location, for example eastus");

const accountNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/)
  .describe("The name of the NetApp account");

const poolNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/)
  .describe("The name of the capacity pool");

const volumeNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/)
  .describe("The name of the volume");

const snapshotNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/)
  .describe("The name of the snapshot");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .optional()
  .describe("Client API version override (defaults to 2019-10-01)");

const tagsSchema = z.record(z.string().max(256)).describe("Tags as a list of key-value pairs describing the resource");

const serviceLevelSchema = z
  .enum(["Standard", "Premium", "Ultra"])
  .describe("The service level of the file system");

const exportPolicyRuleSchema = z
  .object({
    allowedClients: z.string().max(1024).optional(),
    cifs: z.boolean().optional(),
    nfsv3: z.boolean().optional(),
    nfsv41: z.boolean().optional(),
    ruleIndex: z.number().int().optional(),
    unixReadOnly: z.boolean().optional(),
    unixReadWrite: z.boolean().optional(),
  })
  .strict();

const exportPolicySchema = z
  .object({
    rules: z.array(exportPolicyRuleSchema).max(64).optional(),
  })
  .strict();

const replicationObjectSchema = z
  .object({
    endpointType: z.enum(["src", "dst"]).optional(),
    remoteVolumeRegion: z.string().max(256).optional(),
    remoteVolumeResourceId: z.string().min(1).max(2048),
    replicationId: z.string().max(256).optional(),
    replicationSchedule: z.enum(["_10minutely", "hourly", "daily", "weekly", "monthly"]),
  })
  .strict();

const activeDirectorySchema = z
  .object({
    activeDirectoryId: z.string().max(256).optional(),
    dns: z.string().max(256).optional(),
    domain: z.string().max(256).optional(),
    organizationalUnit: z.string().max(256).optional(),
    password: z.string().max(256).optional(),
    smbServerName: z.string().max(64).optional(),
    status: z.string().max(64).optional(),
    username: z.string().max(256).optional(),
  })
  .strict();

const accountPropertiesSchema = z
  .object({
    activeDirectories: z.array(activeDirectorySchema).max(16).optional(),
    provisioningState: z.string().max(64).optional(),
  })
  .strict();

const netAppAccountSchema = z
  .object({
    id: z.string().max(2048).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(256).optional(),
    location: z.string().min(1).max(64).describe("Resource location"),
    tags: tagsSchema.optional(),
    properties: accountPropertiesSchema.optional(),
  })
  .strict();

const netAppAccountPatchSchema = z
  .object({
    id: z.string().max(2048).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(256).optional(),
    location: z.string().min(1).max(64).optional(),
    tags: tagsSchema.optional(),
    properties: accountPropertiesSchema.optional(),
  })
  .strict();

const poolPropertiesSchema = z
  .object({
    poolId: z.string().max(256).optional(),
    provisioningState: z.string().max(64).optional(),
    serviceLevel: serviceLevelSchema,
    size: z
      .number()
      .int()
      .min(4398046511104)
      .max(549755813888000)
      .describe("Provisioned size of the pool in bytes, in 4TiB chunks"),
  })
  .strict();

const poolPatchPropertiesSchema = z
  .object({
    serviceLevel: serviceLevelSchema.optional(),
    size: z.number().int().min(4398046511104).max(549755813888000).optional(),
  })
  .strict();

const capacityPoolSchema = z
  .object({
    id: z.string().max(2048).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(256).optional(),
    location: z.string().min(1).max(64).describe("Resource location"),
    tags: tagsSchema.optional(),
    properties: poolPropertiesSchema,
  })
  .strict();

const capacityPoolPatchSchema = z
  .object({
    id: z.string().max(2048).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(256).optional(),
    location: z.string().min(1).max(64).optional(),
    tags: tagsSchema.optional(),
    properties: poolPatchPropertiesSchema.optional(),
  })
  .strict();

const volumePropertiesSchema = z
  .object({
    baremetalTenantId: z.string().max(256).optional(),
    creationToken: z.string().min(16).max(40).describe("A unique file path for the volume"),
    dataProtection: z.object({ replication: replicationObjectSchema.optional() }).strict().optional(),
    exportPolicy: exportPolicySchema.optional(),
    fileSystemId: z.string().max(256).optional(),
    isRestoring: z.boolean().optional(),
    mountTargets: z.array(z.object({}).strict()).max(64).optional(),
    protocolTypes: z.array(z.string().max(32)).max(16).optional(),
    provisioningState: z.string().max(64).optional(),
    serviceLevel: serviceLevelSchema.optional(),
    snapshotId: z.string().max(256).optional(),
    subnetId: z.string().min(1).max(2048).describe("The Azure Resource URI for a delegated subnet"),
    usageThreshold: z
      .number()
      .int()
      .min(107374182400)
      .max(109951162777600)
      .describe("Maximum storage quota allowed for a file system in bytes"),
    volumeType: z.string().max(64).optional(),
  })
  .strict();

const volumePatchPropertiesSchema = z
  .object({
    exportPolicy: exportPolicySchema.optional(),
    serviceLevel: serviceLevelSchema.optional(),
    usageThreshold: z.number().int().min(107374182400).max(109951162777600).optional(),
  })
  .strict();

const volumeSchema = z
  .object({
    id: z.string().max(2048).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(256).optional(),
    location: z.string().min(1).max(64).describe("Resource location"),
    tags: tagsSchema.optional(),
    properties: volumePropertiesSchema,
  })
  .strict();

const volumePatchSchema = z
  .object({
    id: z.string().max(2048).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(256).optional(),
    location: z.string().min(1).max(64).optional(),
    tags: tagsSchema.optional(),
    properties: volumePatchPropertiesSchema.optional(),
  })
  .strict();

const snapshotPropertiesSchema = z
  .object({
    created: z.string().max(64).optional(),
    fileSystemId: z.string().max(256).optional(),
    provisioningState: z.string().max(64).optional(),
    snapshotId: z.string().max(256).optional(),
  })
  .strict();

const snapshotSchema = z
  .object({
    id: z.string().max(2048).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(256).optional(),
    location: z.string().min(1).max(64).describe("Resource location"),
    tags: tagsSchema.optional(),
    properties: snapshotPropertiesSchema.optional(),
  })
  .strict();

const snapshotPatchSchema = z
  .object({
    tags: tagsSchema.optional(),
  })
  .strict();

const authorizeRequestSchema = z
  .object({
    remoteVolumeResourceId: z.string().min(1).max(2048).optional().describe("Resource id of the remote volume"),
  })
  .strict();

const availabilityRequestSchema = z
  .object({
    name: z.string().min(1).max(256).describe("Resource name to verify"),
    resourceGroup: z.string().min(1).max(90).describe("Resource group name"),
    type: z
      .enum([
        "Microsoft.NetApp/netAppAccounts",
        "Microsoft.NetApp/netAppAccounts/capacityPools",
        "Microsoft.NetApp/netAppAccounts/capacityPools/volumes",
        "Microsoft.NetApp/netAppAccounts/capacityPools/volumes/snapshots",
      ])
      .describe("Resource type used for verification"),
  })
  .strict();

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const locationCheckSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    parameters: availabilityRequestSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accountsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accountPutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    account: netAppAccountSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const accountPatchSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    parameters: netAppAccountPatchSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const poolsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const poolSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    poolName: poolNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const poolPutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    poolName: poolNameSchema,
    pool: capacityPoolSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const poolPatchSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    poolName: poolNameSchema,
    parameters: capacityPoolPatchSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const volumesListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    poolName: poolNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const volumeSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    poolName: poolNameSchema,
    volumeName: volumeNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const volumePutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    poolName: poolNameSchema,
    volumeName: volumeNameSchema,
    volume: volumeSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const volumePatchSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    poolName: poolNameSchema,
    volumeName: volumeNameSchema,
    parameters: volumePatchSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const volumeAuthorizeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    poolName: poolNameSchema,
    volumeName: volumeNameSchema,
    parameters: authorizeRequestSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const snapshotSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    poolName: poolNameSchema,
    volumeName: volumeNameSchema,
    snapshotName: snapshotNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const snapshotPutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    poolName: poolNameSchema,
    volumeName: volumeNameSchema,
    snapshotName: snapshotNameSchema,
    snapshot: snapshotSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const snapshotPatchSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    poolName: poolNameSchema,
    volumeName: volumeNameSchema,
    snapshotName: snapshotNameSchema,
    parameters: snapshotPatchSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/**
 * Wrap a failure as an MCP error result. A real HTTP status (>= 400) is
 * prefixed so callers can branch on it; transport and payload failures keep
 * their own message.
 */
function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const failed = status >= 400;
  return {
    content: [{ type: "text", text: failed ? `${status}: ${message}` : message }],
    isError: true,
  };
}

const MAX_TOOL_INPUT_BYTES = 256 * 1024;

/**
 * Reject oversized tool input before Zod walks it, so a hostile client cannot
 * force unbounded parsing work through the schema.
 */
function guardInputSize(input: unknown): McpToolResult | null {
  let size = 0;
  try {
    size = typeof input === "string" ? input.length : (JSON.stringify(input ?? null) ?? "").length;
  } catch {
    return { content: [{ type: "text", text: "Input is not serializable" }], isError: true };
  }
  if (size > MAX_TOOL_INPUT_BYTES) {
    return { content: [{ type: "text", text: "Input too large" }], isError: true };
  }
  return null;
}

async function run<S extends z.ZodTypeAny, Out>(
  schema: S,
  input: unknown,
  execute: (parsed: z.infer<S>) => Promise<Out>
): Promise<McpToolResult> {
  const oversized = guardInputSize(input);
  if (oversized) {
    return oversized;
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return {
      content: [{ type: "text", text: parsed.error.issues.map((issue) => issue.message).join("; ") }],
      isError: true,
    };
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function scope(input: {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  poolName?: string;
  volumeName?: string;
  snapshotName?: string;
}): {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  poolName: string;
  volumeName: string;
  snapshotName: string;
} {
  return {
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    accountName: input.accountName,
    poolName: input.poolName ?? "",
    volumeName: input.volumeName ?? "",
    snapshotName: input.snapshotName ?? "",
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "netapp_operations_list",
      description: "Lists all of the available Microsoft NetApp REST API operations.",
      method: "GET",
      path: `${PROVIDER_BASE}/operations`,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "netapp_check_file_path_availability",
      description: "Checks whether a file path is available for the given subscription and location.",
      method: "POST",
      path: `${SUBSCRIPTION_BASE}/locations/{location}/checkFilePathAvailability`,
      operationId: "NetAppResource_CheckFilePathAvailability",
      inputSchema: locationCheckSchema,
      handler: (input) =>
        run(locationCheckSchema, input, async (parsed): Promise<ResourceNameAvailability> => {
          const body: ResourceNameAvailabilityRequest = parsed.parameters;
          return client.checkFilePathAvailability(
            { subscriptionId: parsed.subscriptionId, location: parsed.location },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "netapp_check_name_availability",
      description: "Checks whether a resource name is available for the given subscription and location.",
      method: "POST",
      path: `${SUBSCRIPTION_BASE}/locations/{location}/checkNameAvailability`,
      operationId: "NetAppResource_CheckNameAvailability",
      inputSchema: locationCheckSchema,
      handler: (input) =>
        run(locationCheckSchema, input, async (parsed): Promise<ResourceNameAvailability> => {
          const body: ResourceNameAvailabilityRequest = parsed.parameters;
          return client.checkNameAvailability(
            { subscriptionId: parsed.subscriptionId, location: parsed.location },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "netapp_accounts_list",
      description: "Lists and describes all NetApp accounts in the resource group.",
      method: "GET",
      path: ACCOUNTS_BASE,
      operationId: "Accounts_List",
      inputSchema: accountsListSchema,
      handler: (input) =>
        run(accountsListSchema, input, async (parsed): Promise<NetAppAccountList> =>
          client.listAccounts(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "netapp_accounts_delete",
      description: "Deletes the specified NetApp account.",
      method: "DELETE",
      path: ACCOUNT_BASE,
      operationId: "Accounts_Delete",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<null> => {
          await client.deleteAccount(scope(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "netapp_accounts_get",
      description: "Gets the NetApp account.",
      method: "GET",
      path: ACCOUNT_BASE,
      operationId: "Accounts_Get",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<NetAppAccount> =>
          client.getAccount(scope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "netapp_accounts_update",
      description: "Patches the specified NetApp account.",
      method: "PATCH",
      path: ACCOUNT_BASE,
      operationId: "Accounts_Update",
      inputSchema: accountPatchSchema,
      handler: (input) =>
        run(accountPatchSchema, input, async (parsed): Promise<NetAppAccount> => {
          const body: NetAppAccountPatch = parsed.parameters;
          return client.updateAccount(scope(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "netapp_accounts_create_or_update",
      description: "Creates or updates the specified NetApp account within the resource group.",
      method: "PUT",
      path: ACCOUNT_BASE,
      operationId: "Accounts_CreateOrUpdate",
      inputSchema: accountPutSchema,
      handler: (input) =>
        run(accountPutSchema, input, async (parsed): Promise<NetAppAccount> => {
          const body: NetAppAccount = parsed.account;
          return client.createOrUpdateAccount(scope(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "netapp_pools_list",
      description: "Lists all capacity pools in the NetApp account.",
      method: "GET",
      path: POOLS_BASE,
      operationId: "Pools_List",
      inputSchema: poolsListSchema,
      handler: (input) =>
        run(poolsListSchema, input, async (parsed): Promise<CapacityPoolList> =>
          client.listPools(scope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "netapp_pools_delete",
      description: "Deletes the specified capacity pool.",
      method: "DELETE",
      path: POOL_BASE,
      operationId: "Pools_Delete",
      inputSchema: poolSchema,
      handler: (input) =>
        run(poolSchema, input, async (parsed): Promise<null> => {
          await client.deletePool(scope(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "netapp_pools_get",
      description: "Gets details of the specified capacity pool.",
      method: "GET",
      path: POOL_BASE,
      operationId: "Pools_Get",
      inputSchema: poolSchema,
      handler: (input) =>
        run(poolSchema, input, async (parsed): Promise<CapacityPool> =>
          client.getPool(scope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "netapp_pools_update",
      description: "Patches the specified capacity pool.",
      method: "PATCH",
      path: POOL_BASE,
      operationId: "Pools_Update",
      inputSchema: poolPatchSchema,
      handler: (input) =>
        run(poolPatchSchema, input, async (parsed): Promise<CapacityPool> => {
          const body: CapacityPoolPatch = parsed.parameters;
          return client.updatePool(scope(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "netapp_pools_create_or_update",
      description: "Creates or updates the specified capacity pool within the resource group.",
      method: "PUT",
      path: POOL_BASE,
      operationId: "Pools_CreateOrUpdate",
      inputSchema: poolPutSchema,
      handler: (input) =>
        run(poolPutSchema, input, async (parsed): Promise<CapacityPool> => {
          const body: CapacityPool = parsed.pool;
          return client.createOrUpdatePool(scope(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "netapp_volumes_list",
      description: "Lists all volumes within the capacity pool.",
      method: "GET",
      path: VOLUMES_BASE,
      operationId: "Volumes_List",
      inputSchema: volumesListSchema,
      handler: (input) =>
        run(volumesListSchema, input, async (parsed): Promise<VolumeList> =>
          client.listVolumes(scope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "netapp_volumes_delete",
      description: "Deletes the specified volume.",
      method: "DELETE",
      path: VOLUME_BASE,
      operationId: "Volumes_Delete",
      inputSchema: volumeSchemaInput,
      handler: (input) =>
        run(volumeSchemaInput, input, async (parsed): Promise<null> => {
          await client.deleteVolume(scope(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "netapp_volumes_get",
      description: "Gets the details of the specified volume.",
      method: "GET",
      path: VOLUME_BASE,
      operationId: "Volumes_Get",
      inputSchema: volumeSchemaInput,
      handler: (input) =>
        run(volumeSchemaInput, input, async (parsed): Promise<Volume> =>
          client.getVolume(scope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "netapp_volumes_update",
      description: "Patches the specified volume.",
      method: "PATCH",
      path: VOLUME_BASE,
      operationId: "Volumes_Update",
      inputSchema: volumePatchSchemaInput,
      handler: (input) =>
        run(volumePatchSchemaInput, input, async (parsed): Promise<Volume> => {
          const body: VolumePatch = parsed.parameters;
          return client.updateVolume(scope(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "netapp_volumes_create_or_update",
      description: "Creates or updates the specified volume within the capacity pool.",
      method: "PUT",
      path: VOLUME_BASE,
      operationId: "Volumes_CreateOrUpdate",
      inputSchema: volumePutSchema,
      handler: (input) =>
        run(volumePutSchema, input, async (parsed): Promise<Volume> => {
          const body: Volume = parsed.volume;
          return client.createOrUpdateVolume(scope(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "netapp_volumes_authorize_replication",
      description: "Authorizes the replication connection on the source volume.",
      method: "POST",
      path: `${VOLUME_BASE}/authorizeReplication`,
      operationId: "Volumes_AuthorizeReplication",
      inputSchema: volumeAuthorizeSchema,
      handler: (input) =>
        run(volumeAuthorizeSchema, input, async (parsed): Promise<null> => {
          const body: AuthorizeRequest = parsed.parameters;
          await client.authorizeReplication(scope(parsed), body, { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "netapp_volumes_break_replication",
      description: "Breaks the replication connection on the destination volume.",
      method: "POST",
      path: `${VOLUME_BASE}/breakReplication`,
      operationId: "Volumes_BreakReplication",
      inputSchema: volumeSchemaInput,
      handler: (input) =>
        run(volumeSchemaInput, input, async (parsed): Promise<null> => {
          await client.breakReplication(scope(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "netapp_volumes_delete_replication",
      description: "Deletes the replication connection on the destination volume and releases the source.",
      method: "POST",
      path: `${VOLUME_BASE}/deleteReplication`,
      operationId: "Volumes_DeleteReplication",
      inputSchema: volumeSchemaInput,
      handler: (input) =>
        run(volumeSchemaInput, input, async (parsed): Promise<null> => {
          await client.deleteReplication(scope(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "netapp_mount_targets_list",
      description: "Lists all mount targets associated with the volume.",
      method: "GET",
      path: `${VOLUME_BASE}/mountTargets`,
      operationId: "MountTargets_List",
      inputSchema: volumeSchemaInput,
      handler: (input) =>
        run(volumeSchemaInput, input, async (parsed): Promise<MountTargetList> =>
          client.listMountTargets(scope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "netapp_volumes_replication_status",
      description: "Gets the status of the replication for the volume.",
      method: "GET",
      path: `${VOLUME_BASE}/replicationStatus`,
      operationId: "Volumes_ReplicationStatus",
      inputSchema: volumeSchemaInput,
      handler: (input) =>
        run(volumeSchemaInput, input, async (parsed): Promise<ReplicationStatus> =>
          client.getReplicationStatus(scope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "netapp_volumes_resync_replication",
      description: "Resyncs the replication connection on the volume.",
      method: "POST",
      path: `${VOLUME_BASE}/resyncReplication`,
      operationId: "Volumes_ResyncReplication",
      inputSchema: volumeSchemaInput,
      handler: (input) =>
        run(volumeSchemaInput, input, async (parsed): Promise<null> => {
          await client.resyncReplication(scope(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "netapp_snapshots_list",
      description: "Lists all snapshots associated with the volume.",
      method: "GET",
      path: SNAPSHOTS_BASE,
      operationId: "Snapshots_List",
      inputSchema: volumeSchemaInput,
      handler: (input) =>
        run(volumeSchemaInput, input, async (parsed): Promise<SnapshotsList> =>
          client.listSnapshots(scope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "netapp_snapshots_delete",
      description: "Deletes the specified snapshot.",
      method: "DELETE",
      path: SNAPSHOT_BASE,
      operationId: "Snapshots_Delete",
      inputSchema: snapshotSchemaInput,
      handler: (input) =>
        run(snapshotSchemaInput, input, async (parsed): Promise<null> => {
          await client.deleteSnapshot(scope(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "netapp_snapshots_get",
      description: "Gets details of the specified snapshot.",
      method: "GET",
      path: SNAPSHOT_BASE,
      operationId: "Snapshots_Get",
      inputSchema: snapshotSchemaInput,
      handler: (input) =>
        run(snapshotSchemaInput, input, async (parsed): Promise<Snapshot> =>
          client.getSnapshot(scope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "netapp_snapshots_update",
      description: "Patches the specified snapshot.",
      method: "PATCH",
      path: SNAPSHOT_BASE,
      operationId: "Snapshots_Update",
      inputSchema: snapshotPatchSchemaInput,
      handler: (input) =>
        run(snapshotPatchSchemaInput, input, async (parsed): Promise<Snapshot> => {
          const body: SnapshotPatch = parsed.parameters;
          return client.updateSnapshot(scope(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "netapp_snapshots_create",
      description: "Creates the specified snapshot within the given volume.",
      method: "PUT",
      path: SNAPSHOT_BASE,
      operationId: "Snapshots_Create",
      inputSchema: snapshotPutSchema,
      handler: (input) =>
        run(snapshotPutSchema, input, async (parsed): Promise<Snapshot> => {
          const body: Snapshot = parsed.snapshot;
          return client.createSnapshot(scope(parsed), body, { apiVersion: parsed.apiVersion });
        }),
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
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
