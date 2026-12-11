import { z } from "zod";
import {
  ApiError,
  NetAppClient,
  type CapacityPool,
  type CapacityPoolList,
  type CapacityPoolPatch,
  type MountTargetList,
  type NetAppAccount,
  type NetAppAccountList,
  type NetAppAccountPatch,
  type OperationListResult,
  type Snapshot,
  type SnapshotPatch,
  type SnapshotsList,
  type Volume,
  type VolumeList,
  type VolumePatch,
} from "./client";
import { SecurityError, assertSafePayload, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Microsoft.NetApp API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-netapp-2017-08-15-swagger";
const SERVER_VERSION = "0.0.1";

/** Longest identifier accepted for an Azure resource name. */
const MAX_NAME_LENGTH = 90;
/** Longest free-form string accepted inside a tool payload. */
const MAX_TEXT_LENGTH = 1_024;
/** Largest array accepted for a repeated nested structure. */
const MAX_ARRAY_ITEMS = 64;

const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

function isSafeKeySet(value: Readonly<Record<string, string>>): boolean {
  return Object.keys(value).every((key) => !UNSAFE_KEYS.has(key));
}

const nameSchema = (label: string): z.ZodString =>
  z.string().min(1).max(MAX_NAME_LENGTH).describe(label);

const subscriptionIdSchema = nameSchema("The Azure subscription ID.");
const resourceGroupNameSchema = nameSchema("The name of the Azure resource group.");
const accountNameSchema = nameSchema("The name of the NetApp account.");
const poolNameSchema = nameSchema("The name of the capacity pool.");
const volumeNameSchema = nameSchema("The name of the volume.");
const snapshotNameSchema = nameSchema("The name of the snapshot.");

const serviceLevelSchema = z
  .enum(["Standard", "Premium", "Ultra"])
  .describe("The service level of the file system.");

const resourceTagsSchema = z
  .record(z.string().max(MAX_TEXT_LENGTH))
  .refine(isSafeKeySet, "Unsafe tag key rejected")
  .describe("Azure resource tags.");

const activeDirectorySchema = z
  .object({
    activeDirectoryId: z.string().max(MAX_TEXT_LENGTH).optional().describe("Id of the Active Directory."),
    dNS: z.string().max(MAX_TEXT_LENGTH).optional().describe("Comma separated list of DNS server IP addresses."),
    domain: z.string().max(MAX_TEXT_LENGTH).optional().describe("Name of the Active Directory domain."),
    organizationalUnit: z.string().max(MAX_TEXT_LENGTH).optional().describe("The Organizational Unit within the AD."),
    password: z.string().max(MAX_TEXT_LENGTH).optional().describe("Plain text password of the AD administrator."),
    sMBServerName: z.string().max(MAX_TEXT_LENGTH).optional().describe("NetBIOS name of the SMB server."),
    status: z.string().max(MAX_TEXT_LENGTH).optional().describe("Status of the Active Directory."),
    username: z.string().max(MAX_TEXT_LENGTH).optional().describe("Username of the AD administrator."),
  })
  .strict();

const accountPropertiesSchema = z
  .object({
    activeDirectories: z
      .array(activeDirectorySchema)
      .max(MAX_ARRAY_ITEMS)
      .optional()
      .describe("Active Directory configurations."),
    provisioningState: z.string().max(MAX_TEXT_LENGTH).optional().describe("Azure lifecycle management state."),
  })
  .strict();

const netAppAccountSchema = z
  .object({
    id: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource Id."),
    location: z.string().min(1).max(MAX_NAME_LENGTH).describe("Resource location."),
    name: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource name."),
    properties: accountPropertiesSchema.describe("NetApp account properties."),
    tags: resourceTagsSchema.optional(),
    type: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource type."),
  })
  .strict();

const netAppAccountPatchSchema = z
  .object({
    id: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource Id."),
    location: z.string().max(MAX_NAME_LENGTH).optional().describe("Resource location."),
    name: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource name."),
    properties: accountPropertiesSchema.optional(),
    tags: resourceTagsSchema.optional(),
    type: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource type."),
  })
  .strict();

const poolPropertiesSchema = z
  .object({
    poolId: z.string().max(MAX_TEXT_LENGTH).optional().describe("UUID v4 used to identify the pool."),
    provisioningState: z.string().max(MAX_TEXT_LENGTH).optional().describe("Azure lifecycle management state."),
    serviceLevel: serviceLevelSchema.optional(),
    size: z.number().int().nonnegative().optional().describe("Provisioned size of the pool in bytes."),
  })
  .strict();

const poolPatchPropertiesSchema = z
  .object({
    serviceLevel: serviceLevelSchema.optional(),
    size: z.number().int().nonnegative().optional().describe("Provisioned size of the pool in bytes."),
  })
  .strict();

const capacityPoolSchema = z
  .object({
    id: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource Id."),
    location: z.string().min(1).max(MAX_NAME_LENGTH).describe("Resource location."),
    name: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource name."),
    properties: poolPropertiesSchema.describe("Capacity pool properties."),
    tags: resourceTagsSchema.optional(),
    type: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource type."),
  })
  .strict();

const capacityPoolPatchSchema = z
  .object({
    id: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource Id."),
    location: z.string().max(MAX_NAME_LENGTH).optional().describe("Resource location."),
    name: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource name."),
    properties: poolPatchPropertiesSchema.optional(),
    tags: resourceTagsSchema.optional(),
    type: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource type."),
  })
  .strict();

const exportPolicyRuleSchema = z
  .object({
    allowedClients: z.string().max(MAX_TEXT_LENGTH).optional().describe("Client ingress specification."),
    cifs: z.boolean().optional().describe("Allows CIFS protocol."),
    nfsv3: z.boolean().optional().describe("Allows NFSv3 protocol."),
    nfsv4: z.boolean().optional().describe("Allows NFSv4 protocol."),
    ruleIndex: z.number().int().nonnegative().optional().describe("Order index."),
    unixReadOnly: z.boolean().optional().describe("Read only access."),
    unixReadWrite: z.boolean().optional().describe("Read and write access."),
  })
  .strict();

const exportPolicySchema = z
  .object({ rules: z.array(exportPolicyRuleSchema).max(MAX_ARRAY_ITEMS).optional() })
  .strict();

const volumePropertiesSchema = z
  .object({
    creationToken: z.string().min(1).max(MAX_TEXT_LENGTH).describe("A unique file path for the volume."),
    exportPolicy: exportPolicySchema.optional(),
    fileSystemId: z.string().max(MAX_TEXT_LENGTH).optional().describe("Unique FileSystem Identifier."),
    provisioningState: z.string().max(MAX_TEXT_LENGTH).optional().describe("Azure lifecycle management state."),
    serviceLevel: serviceLevelSchema,
    subnetId: z.string().max(MAX_TEXT_LENGTH).optional().describe("The Azure Resource URI for a delegated subnet."),
    usageThreshold: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("Maximum storage quota allowed for a file system in bytes."),
  })
  .strict();

const volumePatchPropertiesSchema = z
  .object({
    exportPolicy: exportPolicySchema.optional(),
    serviceLevel: serviceLevelSchema.optional(),
    usageThreshold: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("Maximum storage quota allowed for a file system in bytes."),
  })
  .strict();

const volumeSchema = z
  .object({
    id: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource Id."),
    location: z.string().min(1).max(MAX_NAME_LENGTH).describe("Resource location."),
    name: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource name."),
    properties: volumePropertiesSchema,
    tags: resourceTagsSchema.optional(),
    type: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource type."),
  })
  .strict();

const volumePatchSchema = z
  .object({
    id: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource Id."),
    location: z.string().max(MAX_NAME_LENGTH).optional().describe("Resource location."),
    name: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource name."),
    properties: volumePatchPropertiesSchema.optional(),
    tags: resourceTagsSchema.optional(),
    type: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource type."),
  })
  .strict();

const snapshotPropertiesSchema = z
  .object({
    creationDate: z.string().max(MAX_TEXT_LENGTH).optional().describe("The creation date of the snapshot."),
    fileSystemId: z.string().min(1).max(MAX_TEXT_LENGTH).describe("UUID v4 used to identify the FileSystem."),
    provisioningState: z.string().max(MAX_TEXT_LENGTH).optional().describe("Azure lifecycle management state."),
    snapshotId: z.string().max(MAX_TEXT_LENGTH).optional().describe("UUID v4 used to identify the Snapshot."),
  })
  .strict();

const snapshotSchema = z
  .object({
    id: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource Id."),
    location: z.string().min(1).max(MAX_NAME_LENGTH).describe("Resource location."),
    name: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource name."),
    properties: snapshotPropertiesSchema,
    tags: resourceTagsSchema.optional(),
    type: z.string().max(MAX_TEXT_LENGTH).optional().describe("Resource type."),
  })
  .strict();

const snapshotPatchSchema = z.object({ tags: resourceTagsSchema.optional() }).strict();

const operationsListSchema = z.object({}).strict();

const accountListSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const accountKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
  })
  .strict();

const accountCreateSchema = accountKeySchema
  .extend({ body: netAppAccountSchema.describe("NetApp Account object supplied in the body.") })
  .strict();

const accountUpdateSchema = accountKeySchema
  .extend({ body: netAppAccountPatchSchema.describe("NetApp Account patch object.") })
  .strict();

const poolListSchema = accountKeySchema;

const poolKeySchema = accountKeySchema.extend({ poolName: poolNameSchema }).strict();

const poolCreateSchema = poolKeySchema
  .extend({ body: capacityPoolSchema.describe("Capacity pool object supplied in the body.") })
  .strict();

const poolUpdateSchema = poolKeySchema
  .extend({ body: capacityPoolPatchSchema.describe("Capacity pool patch object.") })
  .strict();

const volumeListSchema = poolKeySchema;

const volumeKeySchema = poolKeySchema.extend({ volumeName: volumeNameSchema }).strict();

const volumeCreateSchema = volumeKeySchema
  .extend({ body: volumeSchema.describe("Volume object supplied in the body.") })
  .strict();

const volumeUpdateSchema = volumeKeySchema
  .extend({ body: volumePatchSchema.describe("Volume patch object.") })
  .strict();

const snapshotListSchema = volumeKeySchema;

const snapshotKeySchema = volumeKeySchema.extend({ snapshotName: snapshotNameSchema }).strict();

const snapshotCreateSchema = snapshotKeySchema
  .extend({ body: snapshotSchema.describe("Snapshot object supplied in the body.") })
  .strict();

const snapshotUpdateSchema = snapshotKeySchema
  .extend({ body: snapshotPatchSchema.describe("Snapshot patch object.") })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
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
  try {
    assertSafePayload(input, "tool input");
  } catch (error) {
    return errorResult(
      error instanceof SecurityError ? error : new SecurityError("Unsafe tool input rejected")
    );
  }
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
export function createMcpTools(client: NetAppClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Microsoft.NetApp REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.NetApp/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(
          operationsListSchema,
          input,
          async (): Promise<OperationListResult> => client.listOperations()
        ),
    },
    {
      name: "accounts_list",
      description: "Lists all NetApp accounts in the resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts",
      operationId: "Accounts_List",
      inputSchema: accountListSchema,
      handler: (input) =>
        run(
          accountListSchema,
          input,
          async (parsed): Promise<NetAppAccountList> =>
            client.listAccounts(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "accounts_get",
      description: "Get a NetApp account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
      operationId: "Accounts_Get",
      inputSchema: accountKeySchema,
      handler: (input) =>
        run(accountKeySchema, input, async (parsed): Promise<NetAppAccount> => client.getAccount(parsed)),
    },
    {
      name: "accounts_create_or_update",
      description: "Create or update a NetApp account.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
      operationId: "Accounts_CreateOrUpdate",
      inputSchema: accountCreateSchema,
      handler: (input) =>
        run(accountCreateSchema, input, async (parsed): Promise<NetAppAccount> =>
          client.createOrUpdateAccount(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            parsed.body
          )
        ),
    },
    {
      name: "accounts_update",
      description: "Patch a NetApp account.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
      operationId: "Accounts_Update",
      inputSchema: accountUpdateSchema,
      handler: (input) =>
        run(accountUpdateSchema, input, async (parsed): Promise<NetAppAccount> =>
          client.updateAccount(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            parsed.body
          )
        ),
    },
    {
      name: "accounts_delete",
      description: "Delete a NetApp account.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
      operationId: "Accounts_Delete",
      inputSchema: accountKeySchema,
      handler: (input) =>
        run(accountKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteAccount(parsed);
          return null;
        }),
    },
    {
      name: "pools_list",
      description: "Lists all capacity pools in the NetApp account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools",
      operationId: "Pools_List",
      inputSchema: poolListSchema,
      handler: (input) =>
        run(poolListSchema, input, async (parsed): Promise<CapacityPoolList> => client.listPools(parsed)),
    },
    {
      name: "pools_get",
      description: "Get a capacity pool.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
      operationId: "Pools_Get",
      inputSchema: poolKeySchema,
      handler: (input) =>
        run(poolKeySchema, input, async (parsed): Promise<CapacityPool> => client.getPool(parsed)),
    },
    {
      name: "pools_create_or_update",
      description: "Create or update a capacity pool.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
      operationId: "Pools_CreateOrUpdate",
      inputSchema: poolCreateSchema,
      handler: (input) =>
        run(poolCreateSchema, input, async (parsed): Promise<CapacityPool> =>
          client.createOrUpdatePool(parsed, parsed.body)
        ),
    },
    {
      name: "pools_update",
      description: "Patch a capacity pool.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
      operationId: "Pools_Update",
      inputSchema: poolUpdateSchema,
      handler: (input) =>
        run(poolUpdateSchema, input, async (parsed): Promise<CapacityPool> =>
          client.updatePool(parsed, parsed.body)
        ),
    },
    {
      name: "pools_delete",
      description: "Delete a capacity pool.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
      operationId: "Pools_Delete",
      inputSchema: poolKeySchema,
      handler: (input) =>
        run(poolKeySchema, input, async (parsed): Promise<null> => {
          await client.deletePool(parsed);
          return null;
        }),
    },
    {
      name: "volumes_list",
      description: "List volumes.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes",
      operationId: "Volumes_List",
      inputSchema: volumeListSchema,
      handler: (input) =>
        run(volumeListSchema, input, async (parsed): Promise<VolumeList> => client.listVolumes(parsed)),
    },
    {
      name: "volumes_get",
      description: "Get a volume.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
      operationId: "Volumes_Get",
      inputSchema: volumeKeySchema,
      handler: (input) =>
        run(volumeKeySchema, input, async (parsed): Promise<Volume> => client.getVolume(parsed)),
    },
    {
      name: "volumes_create_or_update",
      description: "Create or update a volume.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
      operationId: "Volumes_CreateOrUpdate",
      inputSchema: volumeCreateSchema,
      handler: (input) =>
        run(volumeCreateSchema, input, async (parsed): Promise<Volume> =>
          client.createOrUpdateVolume(parsed, parsed.body)
        ),
    },
    {
      name: "volumes_update",
      description: "Patch a volume.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
      operationId: "Volumes_Update",
      inputSchema: volumeUpdateSchema,
      handler: (input) =>
        run(volumeUpdateSchema, input, async (parsed): Promise<Volume> =>
          client.updateVolume(parsed, parsed.body)
        ),
    },
    {
      name: "volumes_delete",
      description: "Delete a volume.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
      operationId: "Volumes_Delete",
      inputSchema: volumeKeySchema,
      handler: (input) =>
        run(volumeKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteVolume(parsed);
          return null;
        }),
    },
    {
      name: "mount_targets_list",
      description: "List mount targets.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/mountTargets",
      operationId: "MountTargets_List",
      inputSchema: volumeKeySchema,
      handler: (input) =>
        run(volumeKeySchema, input, async (parsed): Promise<MountTargetList> => client.listMountTargets(parsed)),
    },
    {
      name: "snapshots_list",
      description: "List snapshots.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots",
      operationId: "Snapshots_List",
      inputSchema: snapshotListSchema,
      handler: (input) =>
        run(snapshotListSchema, input, async (parsed): Promise<SnapshotsList> => client.listSnapshots(parsed)),
    },
    {
      name: "snapshots_get",
      description: "Get a snapshot.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
      operationId: "Snapshots_Get",
      inputSchema: snapshotKeySchema,
      handler: (input) =>
        run(snapshotKeySchema, input, async (parsed): Promise<Snapshot> => client.getSnapshot(parsed)),
    },
    {
      name: "snapshots_create",
      description: "Create a snapshot.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
      operationId: "Snapshots_Create",
      inputSchema: snapshotCreateSchema,
      handler: (input) =>
        run(snapshotCreateSchema, input, async (parsed): Promise<Snapshot> =>
          client.createSnapshot(parsed, parsed.body)
        ),
    },
    {
      name: "snapshots_update",
      description: "Patch a snapshot.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
      operationId: "Snapshots_Update",
      inputSchema: snapshotUpdateSchema,
      handler: (input) =>
        run(snapshotUpdateSchema, input, async (parsed): Promise<Snapshot> =>
          client.updateSnapshot(parsed, parsed.body)
        ),
    },
    {
      name: "snapshots_delete",
      description: "Delete snapshot.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
      operationId: "Snapshots_Delete",
      inputSchema: snapshotKeySchema,
      handler: (input) =>
        run(snapshotKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteSnapshot(parsed);
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetAppClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetAppClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetAppClient());
