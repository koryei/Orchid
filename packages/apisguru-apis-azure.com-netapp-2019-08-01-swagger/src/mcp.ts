import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CapacityPool,
  type CapacityPoolPatch,
  type ClientOptions,
  type NetAppAccount,
  type NetAppAccountPatch,
  type ResourceNameAvailabilityRequest,
  type Snapshot,
  type SnapshotPatch,
  type Volume,
  type VolumePatch,
} from "./client";
import { SecurityError, assertBoundedInput, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the NetApp API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-netapp-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

/**
 * A single URL path segment: bounded length, no separators, no traversal.
 * The regex is anchored and linear-time (no nested quantifiers) so it cannot
 * be driven into catastrophic backtracking.
 */
const pathSegment = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(256)
    .regex(/^[A-Za-z0-9._~-]+$/, `${label} must be a single safe path segment`)
    .describe(label);

const subscriptionId = pathSegment("Azure subscription id");
const resourceGroupName = pathSegment("Azure resource group name");
const accountName = pathSegment("NetApp account name");
const poolName = pathSegment("Capacity pool name");
const volumeName = pathSegment("Volume name");
const snapshotName = pathSegment("Snapshot name");
const location = pathSegment("Azure location, e.g. eastus");

const tags = z.record(z.string().max(256)).describe("Resource tags as key-value pairs");

const nameAvailabilityRequest = z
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

const accountProperties = z
  .object({
    activeDirectories: z
      .array(
        z
          .object({
            activeDirectoryId: z.string().max(256).optional(),
            dns: z.string().max(256).optional(),
            domain: z.string().max(256).optional(),
            organizationalUnit: z.string().max(256).optional(),
            password: z.string().max(256).optional(),
            smbServerName: z.string().max(256).optional(),
            status: z.string().max(64).optional(),
            username: z.string().max(256).optional(),
          })
          .strict()
      )
      .max(10)
      .optional(),
  })
  .strict();

const netAppAccountBody = z
  .object({
    location,
    tags: tags.optional(),
    properties: accountProperties.optional(),
  })
  .strict();

const netAppAccountPatchBody = z
  .object({
    location: z.string().max(64).optional(),
    tags: tags.optional(),
    properties: accountProperties.optional(),
  })
  .strict();

const serviceLevel = z.enum(["Standard", "Premium", "Ultra"]).describe("Service level of the file system");

const capacityPoolBody = z
  .object({
    location,
    tags: tags.optional(),
    properties: z
      .object({
        serviceLevel,
        size: z.number().int().min(4398046511104).max(549755813888000).describe("Provisioned size in bytes (4 TiB chunks)"),
      })
      .strict(),
  })
  .strict();

const capacityPoolPatchBody = z
  .object({
    location: z.string().max(64).optional(),
    tags: tags.optional(),
    properties: z
      .object({
        serviceLevel: serviceLevel.optional(),
        size: z.number().int().min(4398046511104).max(549755813888000).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const exportPolicyRule = z
  .object({
    allowedClients: z.string().max(1024).optional(),
    cifs: z.boolean().optional(),
    nfsv3: z.boolean().optional(),
    nfsv41: z.boolean().optional(),
    ruleIndex: z.number().int().min(0).max(100).optional(),
    unixReadOnly: z.boolean().optional(),
    unixReadWrite: z.boolean().optional(),
  })
  .strict();

const volumeBody = z
  .object({
    location,
    tags: tags.optional(),
    properties: z
      .object({
        creationToken: z.string().min(16).max(40).describe("Unique file path for the volume"),
        subnetId: z.string().min(1).max(512).describe("Azure Resource URI of the delegated subnet"),
        usageThreshold: z.number().int().min(107374182400).max(109951162777600).describe("Storage quota in bytes"),
        serviceLevel: serviceLevel.optional(),
        protocolTypes: z.array(z.string().max(32)).max(8).optional(),
        exportPolicy: z.object({ rules: z.array(exportPolicyRule).max(20).optional() }).strict().optional(),
        snapshotId: z.string().max(256).optional(),
        volumeType: z.string().max(64).optional(),
        dataProtection: z
          .object({
            replication: z
              .object({
                endpointType: z.string().max(64),
                remoteVolumeResourceId: z.string().max(512),
                replicationId: z.string().max(256).optional(),
                replicationSchedule: z.string().max(64),
              })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
      })
      .strict(),
  })
  .strict();

const volumePatchBody = z
  .object({
    location: z.string().max(64).optional(),
    tags: tags.optional(),
    properties: z
      .object({
        serviceLevel: serviceLevel.optional(),
        usageThreshold: z.number().int().min(107374182400).max(109951162777600).optional(),
        exportPolicy: z.object({ rules: z.array(exportPolicyRule).max(20).optional() }).strict().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const snapshotBody = z
  .object({
    location,
    tags: tags.optional(),
  })
  .strict();

const snapshotPatchBody = z
  .object({
    tags: tags.optional(),
  })
  .strict();

const noParams = z.object({}).strict();

const accountsListParams = z.object({ subscriptionId, resourceGroupName }).strict();
const accountsGetParams = z.object({ subscriptionId, resourceGroupName, accountName }).strict();
const accountsBodyParams = z.object({ subscriptionId, resourceGroupName, accountName, body: netAppAccountBody }).strict();
const accountsPatchParams = z.object({ subscriptionId, resourceGroupName, accountName, body: netAppAccountPatchBody }).strict();
const poolsListParams = z.object({ subscriptionId, resourceGroupName, accountName }).strict();
const poolParams = z.object({ subscriptionId, resourceGroupName, accountName, poolName }).strict();
const poolBodyParams = z.object({ subscriptionId, resourceGroupName, accountName, poolName, body: capacityPoolBody }).strict();
const poolPatchParams = z.object({ subscriptionId, resourceGroupName, accountName, poolName, body: capacityPoolPatchBody }).strict();
const volumeParams = z.object({ subscriptionId, resourceGroupName, accountName, poolName, volumeName }).strict();
const volumeBodyParams = z.object({ subscriptionId, resourceGroupName, accountName, poolName, volumeName, body: volumeBody }).strict();
const volumePatchParams = z.object({ subscriptionId, resourceGroupName, accountName, poolName, volumeName, body: volumePatchBody }).strict();
const snapshotParams = z.object({ subscriptionId, resourceGroupName, accountName, poolName, volumeName, snapshotName }).strict();
const snapshotBodyParams = z.object({ subscriptionId, resourceGroupName, accountName, poolName, volumeName, snapshotName, body: snapshotBody }).strict();
const snapshotPatchParams = z.object({ subscriptionId, resourceGroupName, accountName, poolName, volumeName, snapshotName, body: snapshotPatchBody }).strict();
const locationBodyParams = z.object({ subscriptionId, location, body: nameAvailabilityRequest }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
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
    assertBoundedInput(input);
  } catch (error) {
    return errorResult(error instanceof SecurityError ? error : new SecurityError("Unsafe MCP input"));
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join(".") || "input").join(", ");
    return errorResult(new Error(`Invalid input for tool: ${fields}`));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client: OrchidClient) => Promise<McpToolResult>;
}

const toolDefs: readonly ToolDef[] = [
  {
    name: "operations_list",
    description: "Lists all of the available Microsoft.NetApp REST API operations.",
    method: "GET",
    path: "/providers/Microsoft.NetApp/operations",
    operationId: "Operations_List",
    inputSchema: noParams,
    handler: (input, client) => run(noParams, input, async () => client.operationsList()),
  },
  {
    name: "check_file_path_availability",
    description: "Checks if a file path is available for a new volume in the given location.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkFilePathAvailability",
    operationId: "NetAppResource_CheckFilePathAvailability",
    inputSchema: locationBodyParams,
    handler: (input, client) =>
      run(locationBodyParams, input, async (p) =>
        client.checkFilePathAvailability(p.subscriptionId, p.location, p.body as ResourceNameAvailabilityRequest)
      ),
  },
  {
    name: "check_name_availability",
    description: "Checks if a NetApp resource name is available in the given location.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.NetApp/locations/{location}/checkNameAvailability",
    operationId: "NetAppResource_CheckNameAvailability",
    inputSchema: locationBodyParams,
    handler: (input, client) =>
      run(locationBodyParams, input, async (p) =>
        client.checkNameAvailability(p.subscriptionId, p.location, p.body as ResourceNameAvailabilityRequest)
      ),
  },
  {
    name: "accounts_list",
    description: "Lists and describes all NetApp accounts in a resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts",
    operationId: "Accounts_List",
    inputSchema: accountsListParams,
    handler: (input, client) =>
      run(accountsListParams, input, async (p) => client.accountsList(p.subscriptionId, p.resourceGroupName)),
  },
  {
    name: "accounts_get",
    description: "Gets the specified NetApp account.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
    operationId: "Accounts_Get",
    inputSchema: accountsGetParams,
    handler: (input, client) =>
      run(accountsGetParams, input, async (p) =>
        client.accountsGet(p.subscriptionId, p.resourceGroupName, p.accountName)
      ),
  },
  {
    name: "accounts_create_or_update",
    description: "Creates or updates the specified NetApp account within the resource group.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
    operationId: "Accounts_CreateOrUpdate",
    inputSchema: accountsBodyParams,
    handler: (input, client) =>
      run(accountsBodyParams, input, async (p) =>
        client.accountsCreateOrUpdate(p.subscriptionId, p.resourceGroupName, p.accountName, p.body as NetAppAccount)
      ),
  },
  {
    name: "accounts_update",
    description: "Patches the specified NetApp account.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
    operationId: "Accounts_Update",
    inputSchema: accountsPatchParams,
    handler: (input, client) =>
      run(accountsPatchParams, input, async (p) =>
        client.accountsUpdate(p.subscriptionId, p.resourceGroupName, p.accountName, p.body as NetAppAccountPatch)
      ),
  },
  {
    name: "accounts_delete",
    description: "Deletes the specified NetApp account.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}",
    operationId: "Accounts_Delete",
    inputSchema: accountsGetParams,
    handler: (input, client) =>
      run(accountsGetParams, input, async (p) =>
        client.accountsDelete(p.subscriptionId, p.resourceGroupName, p.accountName)
      ),
  },
  {
    name: "pools_list",
    description: "Lists all capacity pools in the NetApp account.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools",
    operationId: "Pools_List",
    inputSchema: poolsListParams,
    handler: (input, client) =>
      run(poolsListParams, input, async (p) =>
        client.poolsList(p.subscriptionId, p.resourceGroupName, p.accountName)
      ),
  },
  {
    name: "pools_get",
    description: "Gets details of the specified capacity pool.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
    operationId: "Pools_Get",
    inputSchema: poolParams,
    handler: (input, client) =>
      run(poolParams, input, async (p) =>
        client.poolsGet(p.subscriptionId, p.resourceGroupName, p.accountName, p.poolName)
      ),
  },
  {
    name: "pools_create_or_update",
    description: "Creates or updates the specified capacity pool within the resource group.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
    operationId: "Pools_CreateOrUpdate",
    inputSchema: poolBodyParams,
    handler: (input, client) =>
      run(poolBodyParams, input, async (p) =>
        client.poolsCreateOrUpdate(
          p.subscriptionId,
          p.resourceGroupName,
          p.accountName,
          p.poolName,
          p.body as CapacityPool
        )
      ),
  },
  {
    name: "pools_update",
    description: "Patches the specified capacity pool.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
    operationId: "Pools_Update",
    inputSchema: poolPatchParams,
    handler: (input, client) =>
      run(poolPatchParams, input, async (p) =>
        client.poolsUpdate(
          p.subscriptionId,
          p.resourceGroupName,
          p.accountName,
          p.poolName,
          p.body as CapacityPoolPatch
        )
      ),
  },
  {
    name: "pools_delete",
    description: "Deletes the specified capacity pool.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}",
    operationId: "Pools_Delete",
    inputSchema: poolParams,
    handler: (input, client) =>
      run(poolParams, input, async (p) =>
        client.poolsDelete(p.subscriptionId, p.resourceGroupName, p.accountName, p.poolName)
      ),
  },
  {
    name: "volumes_list",
    description: "Lists all volumes within the capacity pool.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes",
    operationId: "Volumes_List",
    inputSchema: poolParams,
    handler: (input, client) =>
      run(poolParams, input, async (p) =>
        client.volumesList(p.subscriptionId, p.resourceGroupName, p.accountName, p.poolName)
      ),
  },
  {
    name: "volumes_get",
    description: "Gets the details of the specified volume.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
    operationId: "Volumes_Get",
    inputSchema: volumeParams,
    handler: (input, client) =>
      run(volumeParams, input, async (p) =>
        client.volumesGet(p.subscriptionId, p.resourceGroupName, p.accountName, p.poolName, p.volumeName)
      ),
  },
  {
    name: "volumes_create_or_update",
    description: "Creates or updates the specified volume within the capacity pool.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
    operationId: "Volumes_CreateOrUpdate",
    inputSchema: volumeBodyParams,
    handler: (input, client) =>
      run(volumeBodyParams, input, async (p) =>
        client.volumesCreateOrUpdate(
          p.subscriptionId,
          p.resourceGroupName,
          p.accountName,
          p.poolName,
          p.volumeName,
          p.body as Volume
        )
      ),
  },
  {
    name: "volumes_update",
    description: "Patches the specified volume.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
    operationId: "Volumes_Update",
    inputSchema: volumePatchParams,
    handler: (input, client) =>
      run(volumePatchParams, input, async (p) =>
        client.volumesUpdate(
          p.subscriptionId,
          p.resourceGroupName,
          p.accountName,
          p.poolName,
          p.volumeName,
          p.body as VolumePatch
        )
      ),
  },
  {
    name: "volumes_delete",
    description: "Deletes the specified volume.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}",
    operationId: "Volumes_Delete",
    inputSchema: volumeParams,
    handler: (input, client) =>
      run(volumeParams, input, async (p) =>
        client.volumesDelete(p.subscriptionId, p.resourceGroupName, p.accountName, p.poolName, p.volumeName)
      ),
  },
  {
    name: "mount_targets_list",
    description: "Lists all mount targets associated with the volume.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/mountTargets",
    operationId: "MountTargets_List",
    inputSchema: volumeParams,
    handler: (input, client) =>
      run(volumeParams, input, async (p) =>
        client.mountTargetsList(p.subscriptionId, p.resourceGroupName, p.accountName, p.poolName, p.volumeName)
      ),
  },
  {
    name: "snapshots_list",
    description: "Lists all snapshots associated with the volume.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots",
    operationId: "Snapshots_List",
    inputSchema: volumeParams,
    handler: (input, client) =>
      run(volumeParams, input, async (p) =>
        client.snapshotsList(p.subscriptionId, p.resourceGroupName, p.accountName, p.poolName, p.volumeName)
      ),
  },
  {
    name: "snapshots_get",
    description: "Gets details of the specified snapshot.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
    operationId: "Snapshots_Get",
    inputSchema: snapshotParams,
    handler: (input, client) =>
      run(snapshotParams, input, async (p) =>
        client.snapshotsGet(
          p.subscriptionId,
          p.resourceGroupName,
          p.accountName,
          p.poolName,
          p.volumeName,
          p.snapshotName
        )
      ),
  },
  {
    name: "snapshots_create",
    description: "Creates the specified snapshot within the given volume.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
    operationId: "Snapshots_Create",
    inputSchema: snapshotBodyParams,
    handler: (input, client) =>
      run(snapshotBodyParams, input, async (p) =>
        client.snapshotsCreate(
          p.subscriptionId,
          p.resourceGroupName,
          p.accountName,
          p.poolName,
          p.volumeName,
          p.snapshotName,
          p.body as Snapshot
        )
      ),
  },
  {
    name: "snapshots_update",
    description: "Patches the specified snapshot.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
    operationId: "Snapshots_Update",
    inputSchema: snapshotPatchParams,
    handler: (input, client) =>
      run(snapshotPatchParams, input, async (p) =>
        client.snapshotsUpdate(
          p.subscriptionId,
          p.resourceGroupName,
          p.accountName,
          p.poolName,
          p.volumeName,
          p.snapshotName,
          p.body as SnapshotPatch
        )
      ),
  },
  {
    name: "snapshots_delete",
    description: "Deletes the specified snapshot.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NetApp/netAppAccounts/{accountName}/capacityPools/{poolName}/volumes/{volumeName}/snapshots/{snapshotName}",
    operationId: "Snapshots_Delete",
    inputSchema: snapshotParams,
    handler: (input, client) =>
      run(snapshotParams, input, async (p) =>
        client.snapshotsDelete(
          p.subscriptionId,
          p.resourceGroupName,
          p.accountName,
          p.poolName,
          p.volumeName,
          p.snapshotName
        )
      ),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return toolDefs.map((def) => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input: unknown) => def.handler(input, client),
  }));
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
