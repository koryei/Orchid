import { z } from "zod";
import {
  ApiError,
  NetAppClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type CapacityPool,
  type CapacityPoolPatch,
  type EndpointSpec,
  type NetAppAccount,
  type NetAppAccountPatch,
  type ResourceNameAvailabilityRequest,
  type Snapshot,
  type SnapshotPatch,
  type Volume,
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

/** Summary of a tool as reported by `tools/list`. */
export interface McpToolInfo {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the NetApp API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolInfo[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-netapp-2019-06-01-swagger";
const SERVER_VERSION = "2019-06-01";

function endpoint(operationId: string): EndpointSpec {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

const id = (label: string) => z.string().min(1).describe(label);
const subscriptionId = id("Subscription credentials which uniquely identify the Azure subscription");
const resourceGroupName = id("The name of the resource group");
const accountName = id("The name of the NetApp account");
const poolName = id("The name of the capacity pool");
const volumeName = id("The name of the volume");
const snapshotName = id("The name of the snapshot");
const location = id("The Azure location, e.g. eastus");
const tags = z.record(z.string()).optional().describe("Resource tags");
const resourceLocation = z.string().min(1).describe("Resource location");

const activeDirectory = z
  .object({
    activeDirectoryId: z.string().optional(),
    dns: z.string().optional(),
    domain: z.string().optional(),
    organizationalUnit: z.string().optional(),
    password: z.string().optional(),
    smbServerName: z.string().optional(),
    status: z.string().optional(),
    username: z.string().optional(),
  })
  .strict();

const accountPropertiesSchema = z
  .object({
    activeDirectories: z.array(activeDirectory).optional(),
    provisioningState: z.string().optional(),
  })
  .strict();

const netAppAccountBody = z
  .object({
    id: z.string().optional(),
    location: resourceLocation,
    name: z.string().optional(),
    properties: accountPropertiesSchema.optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict();

const netAppAccountPatchBody = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    properties: accountPropertiesSchema.optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict();

const serviceLevel = z.enum(["Standard", "Premium", "Ultra"]).describe("The service level of the file system");

const poolPropertiesSchema = z
  .object({
    poolId: z.string().optional(),
    provisioningState: z.string().optional(),
    serviceLevel: serviceLevel.optional(),
    size: z.number().int().min(4398046511104).max(549755813888000).optional(),
  })
  .strict();

const capacityPoolBody = z
  .object({
    id: z.string().optional(),
    location: resourceLocation,
    name: z.string().optional(),
    properties: poolPropertiesSchema,
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict();

const capacityPoolPatchBody = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        serviceLevel: serviceLevel.optional(),
        size: z.number().int().min(4398046511104).max(549755813888000).optional(),
      })
      .strict()
      .optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict();

const exportPolicyRule = z
  .object({
    allowedClients: z.string().optional(),
    cifs: z.boolean().optional(),
    nfsv3: z.boolean().optional(),
    nfsv4: z.boolean().optional(),
    ruleIndex: z.number().int().optional(),
    unixReadOnly: z.boolean().optional(),
    unixReadWrite: z.boolean().optional(),
  })
  .strict();

const exportPolicy = z.object({ rules: z.array(exportPolicyRule).optional() }).strict();

const volumePropertiesSchema = z
  .object({
    baremetalTenantId: z.string().optional(),
    creationToken: id("A unique file path for the volume"),
    exportPolicy: exportPolicy.optional(),
    fileSystemId: z.string().optional(),
    mountTargets: z.array(z.record(z.unknown())).optional(),
    protocolTypes: z.array(z.string()).optional(),
    provisioningState: z.string().optional(),
    serviceLevel: serviceLevel.optional(),
    snapshotId: z.string().optional(),
    subnetId: id("The Azure Resource URI for a delegated subnet"),
    usageThreshold: z.number().int().min(107374182400).max(109951162777600),
  })
  .strict();

const volumeBody = z
  .object({
    id: z.string().optional(),
    location: resourceLocation,
    name: z.string().optional(),
    properties: volumePropertiesSchema,
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict();

const volumePatchBody = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        exportPolicy: exportPolicy.optional(),
        serviceLevel: serviceLevel.optional(),
        usageThreshold: z.number().int().min(107374182400).max(109951162777600).optional(),
      })
      .strict()
      .optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict();

const snapshotPropertiesSchema = z
  .object({
    creationDate: z.string().optional(),
    fileSystemId: z.string().optional(),
    provisioningState: z.string().optional(),
    snapshotId: z.string().optional(),
  })
  .strict();

const snapshotBody = z
  .object({
    id: z.string().optional(),
    location: resourceLocation,
    name: z.string().optional(),
    properties: snapshotPropertiesSchema.optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict();

const snapshotPatchBody = z.object({ tags: z.record(z.string()).optional() }).strict();

const nameAvailabilityRequest = z
  .object({
    name: id("Resource name to verify"),
    type: z
      .enum([
        "Microsoft.NetApp/netAppAccounts",
        "Microsoft.NetApp/netAppAccounts/capacityPools",
        "Microsoft.NetApp/netAppAccounts/capacityPools/volumes",
        "Microsoft.NetApp/netAppAccounts/capacityPools/volumes/snapshots",
      ])
      .describe("Resource type used for verification"),
    resourceGroup: id("Resource group name"),
  })
  .strict();

const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetAppClient): readonly McpTool[] {
  const operationsSchema = emptySchema;
  const locationSchema = z.object({ subscriptionId, location }).strict();
  const locationBodySchema = z.object({ subscriptionId, location, body: nameAvailabilityRequest }).strict();
  const accountListSchema = z.object({ subscriptionId, resourceGroupName }).strict();
  const accountSchema = z.object({ subscriptionId, resourceGroupName, accountName }).strict();
  const accountBodySchema = <Body extends z.ZodTypeAny>(body: Body) =>
    z.object({ subscriptionId, resourceGroupName, accountName, body }).strict();
  const poolSchema = z.object({ subscriptionId, resourceGroupName, accountName, poolName }).strict();
  const poolBodySchema = <Body extends z.ZodTypeAny>(body: Body) =>
    z.object({ subscriptionId, resourceGroupName, accountName, poolName, body }).strict();
  const volumeSchema = z
    .object({ subscriptionId, resourceGroupName, accountName, poolName, volumeName })
    .strict();
  const volumeBodySchema = <Body extends z.ZodTypeAny>(body: Body) =>
    z.object({ subscriptionId, resourceGroupName, accountName, poolName, volumeName, body }).strict();
  const snapshotSchema = z
    .object({ subscriptionId, resourceGroupName, accountName, poolName, volumeName, snapshotName })
    .strict();
  const snapshotBodySchema = <Body extends z.ZodTypeAny>(body: Body) =>
    z
      .object({ subscriptionId, resourceGroupName, accountName, poolName, volumeName, snapshotName, body })
      .strict();

  return [
    {
      name: "operations_list",
      description: "Lists all of the available Microsoft.NetApp REST API operations.",
      ...endpoint("Operations_List"),
      inputSchema: operationsSchema,
      handler: (input) => run(operationsSchema, input, async () => client.listOperations()),
    },
    {
      name: "check_file_path_availability",
      description: "Check if a file path is available within a location.",
      ...endpoint("CheckFilePathAvailability"),
      inputSchema: locationBodySchema,
      handler: (input) =>
        run(locationBodySchema, input, async (parsed) =>
          client.checkFilePathAvailability({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            body: parsed.body satisfies ResourceNameAvailabilityRequest,
          })
        ),
    },
    {
      name: "check_name_availability",
      description: "Check if a resource name is available within a location.",
      ...endpoint("CheckNameAvailability"),
      inputSchema: locationBodySchema,
      handler: (input) =>
        run(locationBodySchema, input, async (parsed) =>
          client.checkNameAvailability({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            body: parsed.body satisfies ResourceNameAvailabilityRequest,
          })
        ),
    },
    {
      name: "accounts_list",
      description: "List and describe all NetApp accounts in the resource group.",
      ...endpoint("Accounts_List"),
      inputSchema: accountListSchema,
      handler: (input) => run(accountListSchema, input, async (parsed) => client.listAccounts(parsed)),
    },
    {
      name: "accounts_get",
      description: "Get the specified NetApp account.",
      ...endpoint("Accounts_Get"),
      inputSchema: accountSchema,
      handler: (input) => run(accountSchema, input, async (parsed) => client.getAccount(parsed)),
    },
    {
      name: "accounts_create_or_update",
      description: "Create or update the specified NetApp account within the resource group.",
      ...endpoint("Accounts_CreateOrUpdate"),
      inputSchema: accountBodySchema(netAppAccountBody),
      handler: (input) =>
        run(accountBodySchema(netAppAccountBody), input, async (parsed) =>
          client.createOrUpdateAccount({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            body: parsed.body satisfies NetAppAccount,
          })
        ),
    },
    {
      name: "accounts_update",
      description: "Patch the specified NetApp account.",
      ...endpoint("Accounts_Update"),
      inputSchema: accountBodySchema(netAppAccountPatchBody),
      handler: (input) =>
        run(accountBodySchema(netAppAccountPatchBody), input, async (parsed) =>
          client.updateAccount({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            body: parsed.body satisfies NetAppAccountPatch,
          })
        ),
    },
    {
      name: "accounts_delete",
      description: "Delete the specified NetApp account.",
      ...endpoint("Accounts_Delete"),
      inputSchema: accountSchema,
      handler: (input) => run(accountSchema, input, async (parsed) => client.deleteAccount(parsed)),
    },
    {
      name: "pools_list",
      description: "List all capacity pools in the NetApp account.",
      ...endpoint("Pools_List"),
      inputSchema: accountSchema,
      handler: (input) => run(accountSchema, input, async (parsed) => client.listPools(parsed)),
    },
    {
      name: "pools_get",
      description: "Get details of the specified capacity pool.",
      ...endpoint("Pools_Get"),
      inputSchema: poolSchema,
      handler: (input) => run(poolSchema, input, async (parsed) => client.getPool(parsed)),
    },
    {
      name: "pools_create_or_update",
      description: "Create or update the specified capacity pool within the resource group.",
      ...endpoint("Pools_CreateOrUpdate"),
      inputSchema: poolBodySchema(capacityPoolBody),
      handler: (input) =>
        run(poolBodySchema(capacityPoolBody), input, async (parsed) =>
          client.createOrUpdatePool({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            poolName: parsed.poolName,
            body: parsed.body satisfies CapacityPool,
          })
        ),
    },
    {
      name: "pools_update",
      description: "Patch the specified capacity pool.",
      ...endpoint("Pools_Update"),
      inputSchema: poolBodySchema(capacityPoolPatchBody),
      handler: (input) =>
        run(poolBodySchema(capacityPoolPatchBody), input, async (parsed) =>
          client.updatePool({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            poolName: parsed.poolName,
            body: parsed.body satisfies CapacityPoolPatch,
          })
        ),
    },
    {
      name: "pools_delete",
      description: "Delete the specified capacity pool.",
      ...endpoint("Pools_Delete"),
      inputSchema: poolSchema,
      handler: (input) => run(poolSchema, input, async (parsed) => client.deletePool(parsed)),
    },
    {
      name: "volumes_list",
      description: "List all volumes within the capacity pool.",
      ...endpoint("Volumes_List"),
      inputSchema: poolSchema,
      handler: (input) => run(poolSchema, input, async (parsed) => client.listVolumes(parsed)),
    },
    {
      name: "volumes_get",
      description: "Get the details of the specified volume.",
      ...endpoint("Volumes_Get"),
      inputSchema: volumeSchema,
      handler: (input) => run(volumeSchema, input, async (parsed) => client.getVolume(parsed)),
    },
    {
      name: "volumes_create_or_update",
      description: "Create or update the specified volume within the capacity pool.",
      ...endpoint("Volumes_CreateOrUpdate"),
      inputSchema: volumeBodySchema(volumeBody),
      handler: (input) =>
        run(volumeBodySchema(volumeBody), input, async (parsed) =>
          client.createOrUpdateVolume({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            poolName: parsed.poolName,
            volumeName: parsed.volumeName,
            body: parsed.body satisfies Volume,
          })
        ),
    },
    {
      name: "volumes_update",
      description: "Patch the specified volume.",
      ...endpoint("Volumes_Update"),
      inputSchema: volumeBodySchema(volumePatchBody),
      handler: (input) =>
        run(volumeBodySchema(volumePatchBody), input, async (parsed) =>
          client.updateVolume({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            poolName: parsed.poolName,
            volumeName: parsed.volumeName,
            body: parsed.body satisfies VolumePatch,
          })
        ),
    },
    {
      name: "volumes_delete",
      description: "Delete the specified volume.",
      ...endpoint("Volumes_Delete"),
      inputSchema: volumeSchema,
      handler: (input) => run(volumeSchema, input, async (parsed) => client.deleteVolume(parsed)),
    },
    {
      name: "mount_targets_list",
      description: "List all mount targets associated with the volume.",
      ...endpoint("MountTargets_List"),
      inputSchema: volumeSchema,
      handler: (input) => run(volumeSchema, input, async (parsed) => client.listMountTargets(parsed)),
    },
    {
      name: "snapshots_list",
      description: "List all snapshots associated with the volume.",
      ...endpoint("Snapshots_List"),
      inputSchema: volumeSchema,
      handler: (input) => run(volumeSchema, input, async (parsed) => client.listSnapshots(parsed)),
    },
    {
      name: "snapshots_get",
      description: "Get details of the specified snapshot.",
      ...endpoint("Snapshots_Get"),
      inputSchema: snapshotSchema,
      handler: (input) => run(snapshotSchema, input, async (parsed) => client.getSnapshot(parsed)),
    },
    {
      name: "snapshots_create",
      description: "Create the specified snapshot within the given volume.",
      ...endpoint("Snapshots_Create"),
      inputSchema: snapshotBodySchema(snapshotBody),
      handler: (input) =>
        run(snapshotBodySchema(snapshotBody), input, async (parsed) =>
          client.createSnapshot({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            poolName: parsed.poolName,
            volumeName: parsed.volumeName,
            snapshotName: parsed.snapshotName,
            body: parsed.body satisfies Snapshot,
          })
        ),
    },
    {
      name: "snapshots_update",
      description: "Patch a snapshot.",
      ...endpoint("Snapshots_Update"),
      inputSchema: snapshotBodySchema(snapshotPatchBody),
      handler: (input) =>
        run(snapshotBodySchema(snapshotPatchBody), input, async (parsed) =>
          client.updateSnapshot({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            poolName: parsed.poolName,
            volumeName: parsed.volumeName,
            snapshotName: parsed.snapshotName,
            body: parsed.body satisfies SnapshotPatch,
          })
        ),
    },
    {
      name: "snapshots_delete",
      description: "Delete the specified snapshot.",
      ...endpoint("Snapshots_Delete"),
      inputSchema: snapshotSchema,
      handler: (input) => run(snapshotSchema, input, async (parsed) => client.deleteSnapshot(parsed)),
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

export type { ClientOptions };
