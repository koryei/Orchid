import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CapacityPool,
  type CapacityPoolList,
  type ClientOptions,
  type MountTargetList,
  type NetAppAccount,
  type NetAppAccountList,
  type OperationListResult,
  type ResourceNameAvailability,
  type Snapshot,
  type SnapshotsList,
  type Volume,
  type VolumeList,
} from "./client";
import { DEFAULT_LIMITS, UNSAFE_KEYS, redactSecrets, sanitizeJson } from "./security";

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

/** Semantic MCP server exposing every operation of the Microsoft NetApp RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-netapp-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Maximum length accepted for any single identifier or string field. */
const MAX_STRING = 4096;
/** Maximum number of entries accepted in any array field. */
const MAX_ARRAY = 1024;
/** Maximum number of keys accepted in a free-form tag record. */
const MAX_TAGS = 256;

const OPERATIONS_PATH = "/providers/Microsoft.NetApp/operations";
const SUBSCRIPTION_ROOT = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts";
const ACCOUNT_PATH = `${SUBSCRIPTION_ROOT}/{accountName}`;
const POOLS_PATH = `${ACCOUNT_PATH}/capacityPools`;
const POOL_PATH = `${POOLS_PATH}/{poolName}`;
const VOLUMES_PATH = `${POOL_PATH}/volumes`;
const VOLUME_PATH = `${VOLUMES_PATH}/{volumeName}`;
const SNAPSHOTS_PATH = `${VOLUME_PATH}/snapshots`;
const SNAPSHOT_PATH = `${SNAPSHOTS_PATH}/{snapshotName}`;
const CHECK_FILE_PATH_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkFilePathAvailability";
const CHECK_NAME_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkNameAvailability";

/** A bounded identifier: no control characters, no traversal sequences. */
const identifier = (label: string): z.ZodType<string, z.ZodTypeDef, string> =>
  z
    .string()
    .min(1)
    .max(MAX_STRING)
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), { message: `${label} contains control characters` })
    .refine((value) => !/(^|[\\/])\.\.($|[\\/])/.test(value), { message: `${label} contains path traversal` });

const apiVersionSchema = identifier("apiVersion")
  .optional()
  .describe("Client API version query parameter, e.g. 2019-07-01");

const subscriptionIdSchema = identifier("subscriptionId").describe(
  "Subscription credentials which uniquely identify the Microsoft Azure subscription"
);

const resourceGroupSchema = identifier("resourceGroupName").describe("The name of the resource group");

const accountNameSchema = identifier("accountName").describe("The name of the NetApp account");
const poolNameSchema = identifier("poolName").describe("The name of the capacity pool");
const volumeNameSchema = identifier("volumeName").describe("The name of the volume");
const snapshotNameSchema = identifier("snapshotName").describe("The name of the snapshot");
const locationSchema = identifier("location").describe("The Azure location, e.g. eastus");

const serviceLevelSchema = z
  .enum(["Standard", "Premium", "Ultra"])
  .describe("The service level of the file system");

/**
 * A tag record that refuses prototype-polluting keys and bounds its size, so a
 * hostile `{"__proto__": ...}` payload can never reach an object merge.
 */
const resourceTagsSchema = z
  .record(z.string().max(MAX_STRING))
  .refine((tags) => Object.keys(tags).every((key) => !UNSAFE_KEYS.has(key)), {
    message: "Tag keys must not pollute the prototype chain",
  })
  .refine((tags) => Object.keys(tags).length <= MAX_TAGS, { message: `At most ${MAX_TAGS} tags are allowed` })
  .describe("Resource tags");

const activeDirectorySchema = z
  .object({
    activeDirectoryId: z.string().max(MAX_STRING).optional(),
    dns: z.string().max(MAX_STRING).optional(),
    domain: z.string().max(MAX_STRING).optional(),
    organizationalUnit: z.string().max(MAX_STRING).optional(),
    password: z.string().max(MAX_STRING).optional(),
    smbServerName: z.string().max(MAX_STRING).optional(),
    status: z.string().max(MAX_STRING).optional(),
    username: z.string().max(MAX_STRING).optional(),
  })
  .strict()
  .describe("Active Directory configuration");

const accountPropertiesSchema = z
  .object({
    activeDirectories: z.array(activeDirectorySchema).max(MAX_ARRAY).optional(),
    provisioningState: z.string().max(MAX_STRING).optional(),
  })
  .strict()
  .describe("NetApp account properties");

const netAppAccountSchema = z
  .object({
    id: z.string().max(MAX_STRING).optional(),
    location: z.string().min(1).max(MAX_STRING),
    name: z.string().max(MAX_STRING).optional(),
    properties: accountPropertiesSchema.optional(),
    tags: resourceTagsSchema.optional(),
    type: z.string().max(MAX_STRING).optional(),
  })
  .strict()
  .describe("NetApp account resource");

const netAppAccountPatchSchema = z
  .object({
    id: z.string().max(MAX_STRING).optional(),
    location: z.string().max(MAX_STRING).optional(),
    name: z.string().max(MAX_STRING).optional(),
    properties: accountPropertiesSchema.optional(),
    tags: resourceTagsSchema.optional(),
    type: z.string().max(MAX_STRING).optional(),
  })
  .strict()
  .describe("NetApp account patch resource");

const poolPropertiesSchema = z
  .object({
    poolId: z.string().max(MAX_STRING).optional(),
    provisioningState: z.string().max(MAX_STRING).optional(),
    serviceLevel: serviceLevelSchema,
    size: z.number().int().describe("Provisioned size of the pool in bytes (4TiB chunks)"),
  })
  .strict()
  .describe("Capacity pool properties");

const poolPatchPropertiesSchema = z
  .object({
    serviceLevel: serviceLevelSchema.optional(),
    size: z.number().int().optional(),
  })
  .strict()
  .describe("Patchable capacity pool properties");

const capacityPoolSchema = z
  .object({
    id: z.string().max(MAX_STRING).optional(),
    location: z.string().min(1).max(MAX_STRING),
    name: z.string().max(MAX_STRING).optional(),
    properties: poolPropertiesSchema,
    tags: resourceTagsSchema.optional(),
    type: z.string().max(MAX_STRING).optional(),
  })
  .strict()
  .describe("Capacity pool resource");

const capacityPoolPatchSchema = z
  .object({
    id: z.string().max(MAX_STRING).optional(),
    location: z.string().max(MAX_STRING).optional(),
    name: z.string().max(MAX_STRING).optional(),
    properties: poolPatchPropertiesSchema.optional(),
    tags: resourceTagsSchema.optional(),
    type: z.string().max(MAX_STRING).optional(),
  })
  .strict()
  .describe("Capacity pool patch resource");

const exportPolicyRuleSchema = z
  .object({
    allowedClients: z.string().max(MAX_STRING).optional(),
    cifs: z.boolean().optional(),
    nfsv3: z.boolean().optional(),
    nfsv41: z.boolean().optional(),
    ruleIndex: z.number().int().optional(),
    unixReadOnly: z.boolean().optional(),
    unixReadWrite: z.boolean().optional(),
  })
  .strict()
  .describe("Volume export policy rule");

const exportPolicySchema = z
  .object({ rules: z.array(exportPolicyRuleSchema).max(MAX_ARRAY).optional() })
  .strict()
  .describe("Set of export policy rules");

const volumePropertiesSchema = z
  .object({
    baremetalTenantId: z.string().max(MAX_STRING).optional(),
    creationToken: z.string().min(16).max(40).describe("A unique file path for the volume"),
    exportPolicy: exportPolicySchema.optional(),
    fileSystemId: z.string().max(MAX_STRING).optional(),
    protocolTypes: z.array(z.string().max(MAX_STRING)).max(MAX_ARRAY).optional(),
    provisioningState: z.string().max(MAX_STRING).optional(),
    serviceLevel: serviceLevelSchema.optional(),
    snapshotId: z.string().max(MAX_STRING).optional(),
    subnetId: z.string().min(1).max(MAX_STRING).describe("The Azure Resource URI for a delegated subnet"),
    usageThreshold: z.number().int().describe("Soft quota in bytes, minimum 100 GiB"),
  })
  .strict()
  .describe("Volume properties");

const volumePatchPropertiesSchema = z
  .object({
    exportPolicy: exportPolicySchema.optional(),
    serviceLevel: serviceLevelSchema.optional(),
    usageThreshold: z.number().int().optional(),
  })
  .strict()
  .describe("Patchable volume properties");

const volumeSchema = z
  .object({
    id: z.string().max(MAX_STRING).optional(),
    location: z.string().min(1).max(MAX_STRING),
    name: z.string().max(MAX_STRING).optional(),
    properties: volumePropertiesSchema,
    tags: resourceTagsSchema.optional(),
    type: z.string().max(MAX_STRING).optional(),
  })
  .strict()
  .describe("Volume resource");

const volumePatchSchema = z
  .object({
    id: z.string().max(MAX_STRING).optional(),
    location: z.string().max(MAX_STRING).optional(),
    name: z.string().max(MAX_STRING).optional(),
    properties: volumePatchPropertiesSchema.optional(),
    tags: resourceTagsSchema.optional(),
    type: z.string().max(MAX_STRING).optional(),
  })
  .strict()
  .describe("Volume patch resource");

const snapshotPropertiesSchema = z
  .object({
    created: z.string().max(MAX_STRING).optional(),
    fileSystemId: z.string().max(MAX_STRING).optional(),
    provisioningState: z.string().max(MAX_STRING).optional(),
    snapshotId: z.string().max(MAX_STRING).optional(),
  })
  .strict()
  .describe("Snapshot properties");

const snapshotSchema = z
  .object({
    id: z.string().max(MAX_STRING).optional(),
    location: z.string().min(1).max(MAX_STRING),
    name: z.string().max(MAX_STRING).optional(),
    properties: snapshotPropertiesSchema.optional(),
    tags: resourceTagsSchema.optional(),
    type: z.string().max(MAX_STRING).optional(),
  })
  .strict()
  .describe("Snapshot of a volume");

const snapshotPatchSchema = z
  .object({ tags: resourceTagsSchema.optional() })
  .strict()
  .describe("Snapshot patch");

const resourceNameAvailabilityRequestSchema = z
  .object({
    name: identifier("name").describe("Resource name to verify"),
    resourceGroup: identifier("resourceGroup").describe("Resource group name"),
    type: z
      .enum([
        "Microsoft.NetApp/netAppAccounts",
        "Microsoft.NetApp/netAppAccounts/capacityPools",
        "Microsoft.NetApp/netAppAccounts/capacityPools/volumes",
        "Microsoft.NetApp/netAppAccounts/capacityPools/volumes/snapshots",
      ])
      .describe("Resource type used for verification"),
  })
  .strict()
  .describe("Resource name availability request content");

const apiVersionOnlySchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const locationSchemaObject = subscriptionSchema.extend({ location: locationSchema }).strict();

const resourceGroupSchemaObject = subscriptionSchema
  .extend({ resourceGroupName: resourceGroupSchema })
  .strict();

const accountSchema = resourceGroupSchemaObject.extend({ accountName: accountNameSchema }).strict();

const poolSchema = accountSchema.extend({ poolName: poolNameSchema }).strict();

const volumeSchemaObject = poolSchema.extend({ volumeName: volumeNameSchema }).strict();

const snapshotSchemaObject = volumeSchemaObject.extend({ snapshotName: snapshotNameSchema }).strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, secrets: readonly string[] = []): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: redactSecrets(`Invalid input: ${detail.join("; ")}`, secrets) }],
      isError: true,
    };
  }
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error", secrets);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Refuse payloads that are oversized or nested too deeply before Zod sees them. */
function guardInput(input: unknown): void {
  sanitizeJson(input, DEFAULT_LIMITS);
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>,
  secrets: readonly string[] = []
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    guardInput(input);
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error, secrets);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error, secrets);
  }
}
/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: `Lists all of the available Microsoft.NetApp Rest API operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: apiVersionOnlySchema,
      handler: (input) =>
        run(apiVersionOnlySchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "check_file_path_availability",
      description: `Checks whether a file path is available for a new volume from POST ${CHECK_FILE_PATH_PATH}.`,
      method: "POST",
      path: CHECK_FILE_PATH_PATH,
      operationId: "CheckFilePathAvailability",
      inputSchema: locationSchemaObject.extend({ body: resourceNameAvailabilityRequestSchema }).strict(),
      handler: (input) =>
        run(
          locationSchemaObject.extend({ body: resourceNameAvailabilityRequestSchema }).strict(),
          input,
          async (parsed): Promise<ResourceNameAvailability> =>
            client.checkFilePathAvailability(
              {
                subscriptionId: parsed.subscriptionId,
                location: parsed.location,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "check_name_availability",
      description: `Checks whether a resource name is available from POST ${CHECK_NAME_PATH}.`,
      method: "POST",
      path: CHECK_NAME_PATH,
      operationId: "CheckNameAvailability",
      inputSchema: locationSchemaObject.extend({ body: resourceNameAvailabilityRequestSchema }).strict(),
      handler: (input) =>
        run(
          locationSchemaObject.extend({ body: resourceNameAvailabilityRequestSchema }).strict(),
          input,
          async (parsed): Promise<ResourceNameAvailability> =>
            client.checkNameAvailability(
              {
                subscriptionId: parsed.subscriptionId,
                location: parsed.location,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "accounts_list",
      description: `Lists and describes all NetApp accounts in the resource group from GET ${SUBSCRIPTION_ROOT}.`,
      method: "GET",
      path: SUBSCRIPTION_ROOT,
      operationId: "Accounts_List",
      inputSchema: resourceGroupSchemaObject,
      handler: (input) =>
        run(resourceGroupSchemaObject, input, async (parsed): Promise<NetAppAccountList> =>
          client.accountsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_get",
      description: `Gets the NetApp account from GET ${ACCOUNT_PATH}.`,
      method: "GET",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Get",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<NetAppAccount> =>
          client.accountsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "accounts_create_or_update",
      description: `Creates or updates the NetApp account within the resource group from PUT ${ACCOUNT_PATH}.`,
      method: "PUT",
      path: ACCOUNT_PATH,
      operationId: "Accounts_CreateOrUpdate",
      inputSchema: accountSchema.extend({ body: netAppAccountSchema }).strict(),
      handler: (input) =>
        run(
          accountSchema.extend({ body: netAppAccountSchema }).strict(),
          input,
          async (parsed): Promise<NetAppAccount> =>
            client.accountsCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                accountName: parsed.accountName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "accounts_update",
      description: `Patches the NetApp account from PATCH ${ACCOUNT_PATH}.`,
      method: "PATCH",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Update",
      inputSchema: accountSchema.extend({ body: netAppAccountPatchSchema }).strict(),
      handler: (input) =>
        run(
          accountSchema.extend({ body: netAppAccountPatchSchema }).strict(),
          input,
          async (parsed): Promise<NetAppAccount> =>
            client.accountsUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                accountName: parsed.accountName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "accounts_delete",
      description: `Deletes the NetApp account from DELETE ${ACCOUNT_PATH}.`,
      method: "DELETE",
      path: ACCOUNT_PATH,
      operationId: "Accounts_Delete",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<void> =>
          client.accountsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "pools_list",
      description: `Lists all capacity pools in the NetApp account from GET ${POOLS_PATH}.`,
      method: "GET",
      path: POOLS_PATH,
      operationId: "Pools_List",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed): Promise<CapacityPoolList> =>
          client.poolsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "pools_get",
      description: `Gets details of the capacity pool from GET ${POOL_PATH}.`,
      method: "GET",
      path: POOL_PATH,
      operationId: "Pools_Get",
      inputSchema: poolSchema,
      handler: (input) =>
        run(poolSchema, input, async (parsed): Promise<CapacityPool> =>
          client.poolsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            poolName: parsed.poolName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "pools_create_or_update",
      description: `Creates or updates the capacity pool within the resource group from PUT ${POOL_PATH}.`,
      method: "PUT",
      path: POOL_PATH,
      operationId: "Pools_CreateOrUpdate",
      inputSchema: poolSchema.extend({ body: capacityPoolSchema }).strict(),
      handler: (input) =>
        run(
          poolSchema.extend({ body: capacityPoolSchema }).strict(),
          input,
          async (parsed): Promise<CapacityPool> =>
            client.poolsCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                accountName: parsed.accountName,
                poolName: parsed.poolName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "pools_update",
      description: `Patches the capacity pool from PATCH ${POOL_PATH}.`,
      method: "PATCH",
      path: POOL_PATH,
      operationId: "Pools_Update",
      inputSchema: poolSchema.extend({ body: capacityPoolPatchSchema }).strict(),
      handler: (input) =>
        run(
          poolSchema.extend({ body: capacityPoolPatchSchema }).strict(),
          input,
          async (parsed): Promise<CapacityPool> =>
            client.poolsUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                accountName: parsed.accountName,
                poolName: parsed.poolName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "pools_delete",
      description: `Deletes the capacity pool from DELETE ${POOL_PATH}.`,
      method: "DELETE",
      path: POOL_PATH,
      operationId: "Pools_Delete",
      inputSchema: poolSchema,
      handler: (input) =>
        run(poolSchema, input, async (parsed): Promise<void> =>
          client.poolsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            poolName: parsed.poolName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "volumes_list",
      description: `Lists all volumes within the capacity pool from GET ${VOLUMES_PATH}.`,
      method: "GET",
      path: VOLUMES_PATH,
      operationId: "Volumes_List",
      inputSchema: poolSchema,
      handler: (input) =>
        run(poolSchema, input, async (parsed): Promise<VolumeList> =>
          client.volumesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            poolName: parsed.poolName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "volumes_get",
      description: `Gets the details of the volume from GET ${VOLUME_PATH}.`,
      method: "GET",
      path: VOLUME_PATH,
      operationId: "Volumes_Get",
      inputSchema: volumeSchemaObject,
      handler: (input) =>
        run(volumeSchemaObject, input, async (parsed): Promise<Volume> =>
          client.volumesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            poolName: parsed.poolName,
            volumeName: parsed.volumeName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "volumes_create_or_update",
      description: `Creates or updates the volume within the capacity pool from PUT ${VOLUME_PATH}.`,
      method: "PUT",
      path: VOLUME_PATH,
      operationId: "Volumes_CreateOrUpdate",
      inputSchema: volumeSchemaObject.extend({ body: volumeSchema }).strict(),
      handler: (input) =>
        run(
          volumeSchemaObject.extend({ body: volumeSchema }).strict(),
          input,
          async (parsed): Promise<Volume> =>
            client.volumesCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                accountName: parsed.accountName,
                poolName: parsed.poolName,
                volumeName: parsed.volumeName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "volumes_update",
      description: `Patches the volume from PATCH ${VOLUME_PATH}.`,
      method: "PATCH",
      path: VOLUME_PATH,
      operationId: "Volumes_Update",
      inputSchema: volumeSchemaObject.extend({ body: volumePatchSchema }).strict(),
      handler: (input) =>
        run(
          volumeSchemaObject.extend({ body: volumePatchSchema }).strict(),
          input,
          async (parsed): Promise<Volume> =>
            client.volumesUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                accountName: parsed.accountName,
                poolName: parsed.poolName,
                volumeName: parsed.volumeName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "volumes_delete",
      description: `Deletes the volume from DELETE ${VOLUME_PATH}.`,
      method: "DELETE",
      path: VOLUME_PATH,
      operationId: "Volumes_Delete",
      inputSchema: volumeSchemaObject,
      handler: (input) =>
        run(volumeSchemaObject, input, async (parsed): Promise<void> =>
          client.volumesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            poolName: parsed.poolName,
            volumeName: parsed.volumeName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "mount_targets_list",
      description: `Lists all mount targets associated with the volume from GET ${VOLUME_PATH}/mountTargets.`,
      method: "GET",
      path: `${VOLUME_PATH}/mountTargets`,
      operationId: "MountTargets_List",
      inputSchema: volumeSchemaObject,
      handler: (input) =>
        run(volumeSchemaObject, input, async (parsed): Promise<MountTargetList> =>
          client.mountTargetsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            poolName: parsed.poolName,
            volumeName: parsed.volumeName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "snapshots_list",
      description: `Lists all snapshots associated with the volume from GET ${SNAPSHOTS_PATH}.`,
      method: "GET",
      path: SNAPSHOTS_PATH,
      operationId: "Snapshots_List",
      inputSchema: volumeSchemaObject,
      handler: (input) =>
        run(volumeSchemaObject, input, async (parsed): Promise<SnapshotsList> =>
          client.snapshotsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            poolName: parsed.poolName,
            volumeName: parsed.volumeName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "snapshots_get",
      description: `Gets details of the snapshot from GET ${SNAPSHOT_PATH}.`,
      method: "GET",
      path: SNAPSHOT_PATH,
      operationId: "Snapshots_Get",
      inputSchema: snapshotSchemaObject,
      handler: (input) =>
        run(snapshotSchemaObject, input, async (parsed): Promise<Snapshot> =>
          client.snapshotsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            poolName: parsed.poolName,
            volumeName: parsed.volumeName,
            snapshotName: parsed.snapshotName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "snapshots_create",
      description: `Creates the snapshot within the given volume from PUT ${SNAPSHOT_PATH}.`,
      method: "PUT",
      path: SNAPSHOT_PATH,
      operationId: "Snapshots_Create",
      inputSchema: snapshotSchemaObject.extend({ body: snapshotSchema }).strict(),
      handler: (input) =>
        run(
          snapshotSchemaObject.extend({ body: snapshotSchema }).strict(),
          input,
          async (parsed): Promise<Snapshot> =>
            client.snapshotsCreate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                accountName: parsed.accountName,
                poolName: parsed.poolName,
                volumeName: parsed.volumeName,
                snapshotName: parsed.snapshotName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "snapshots_update",
      description: `Patches the snapshot from PATCH ${SNAPSHOT_PATH}.`,
      method: "PATCH",
      path: SNAPSHOT_PATH,
      operationId: "Snapshots_Update",
      inputSchema: snapshotSchemaObject.extend({ body: snapshotPatchSchema }).strict(),
      handler: (input) =>
        run(
          snapshotSchemaObject.extend({ body: snapshotPatchSchema }).strict(),
          input,
          async (parsed): Promise<Snapshot> =>
            client.snapshotsUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                accountName: parsed.accountName,
                poolName: parsed.poolName,
                volumeName: parsed.volumeName,
                snapshotName: parsed.snapshotName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "snapshots_delete",
      description: `Deletes the snapshot from DELETE ${SNAPSHOT_PATH}.`,
      method: "DELETE",
      path: SNAPSHOT_PATH,
      operationId: "Snapshots_Delete",
      inputSchema: snapshotSchemaObject,
      handler: (input) =>
        run(snapshotSchemaObject, input, async (parsed): Promise<void> =>
          client.snapshotsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            poolName: parsed.poolName,
            volumeName: parsed.volumeName,
            snapshotName: parsed.snapshotName,
            apiVersion: parsed.apiVersion,
          })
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
