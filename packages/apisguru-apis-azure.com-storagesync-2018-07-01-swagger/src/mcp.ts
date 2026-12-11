import { z } from "zod";
import {
  StorageSyncClient,
  ApiError,
  type BackupRequest,
  type CheckNameAvailabilityParameters,
  type CheckNameAvailabilityResult,
  type CloudEndpoint,
  type CloudEndpointArray,
  type CloudEndpointCreateParameters,
  type OperationEntityListResult,
  type OperationResult,
  type PostBackupResponse,
  type PostRestoreRequest,
  type PreRestoreRequest,
  type RecallActionParameters,
  type RegisteredServer,
  type RegisteredServerArray,
  type RegisteredServerCreateParameters,
  type ServerEndpoint,
  type ServerEndpointArray,
  type ServerEndpointCreateParameters,
  type ServerEndpointUpdateParameters,
  type StorageSyncService,
  type StorageSyncServiceArray,
  type StorageSyncServiceCreateParameters,
  type StorageSyncServiceUpdateParameters,
  type SyncGroup,
  type SyncGroupArray,
  type SyncGroupCreateParameters,
  type TriggerRolloverRequest,
  type Workflow,
  type WorkflowArray,
} from "./client";
import { safeProperties, safeSegment, safeString, safeTags } from "./mcp-schemas";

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

/** Semantic MCP server exposing every operation of the Microsoft Storage Sync API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storagesync-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = safeSegment().describe("The ID of the target subscription.");
const resourceGroupName = safeSegment()
  .refine((value) => value.length <= 90, "Resource group name is too long")
  .describe("The name of the resource group. The name is case insensitive.");
const storageSyncServiceName = safeSegment().describe("Name of Storage Sync Service resource.");
const syncGroupName = safeSegment().describe("Name of Sync Group resource.");
const cloudEndpointName = safeSegment().describe("Name of Cloud Endpoint object.");
const serverEndpointName = safeSegment().describe("Name of Server Endpoint object.");
const serverId = safeSegment().describe("GUID identifying the on-premises server.");
const workflowId = safeSegment().describe("Workflow identifier.");

const scopeShape = { subscriptionId, resourceGroupName, storageSyncServiceName } as const;

const scopeSchema = z.object(scopeShape).strict();
const syncGroupScopeSchema = z.object({ ...scopeShape, syncGroupName }).strict();
const cloudEndpointScopeSchema = z.object({ ...scopeShape, syncGroupName, cloudEndpointName }).strict();
const serverEndpointScopeSchema = z
  .object({ ...scopeShape, syncGroupName, serverEndpointName })
  .strict();
const registeredServerScopeSchema = z.object({ ...scopeShape, serverId }).strict();
const workflowScopeSchema = z.object({ ...scopeShape, workflowId }).strict();

const tagsSchema = safeTags().describe("Resource tags.");
const restoreFileSpecSchema = z
  .object({ isdir: z.boolean().optional(), path: safeString().optional() })
  .strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId,
    locationName: safeSegment().describe("The desired region for the name check."),
    name: safeString().min(1).describe("The name to check for availability."),
    type: z
      .literal("Microsoft.StorageSync/storageSyncServices")
      .describe("The resource type. Must be set to Microsoft.StorageSync/storageSyncServices"),
  })
  .strict();

const storageSyncServiceCreateSchema = z
  .object({
    ...scopeShape,
    location: safeString().min(1).describe("The geo-location where the resource lives."),
    tags: tagsSchema.optional(),
  })
  .strict();

const storageSyncServiceUpdateSchema = z.object({ ...scopeShape, tags: tagsSchema.optional() }).strict();

const registeredServerPropertiesSchema = z
  .object({
    agentVersion: safeString().optional(),
    clusterId: safeString().optional(),
    clusterName: safeString().optional(),
    friendlyName: safeString().optional(),
    lastHeartBeat: safeString().optional(),
    serverCertificate: safeString().optional(),
    serverId: safeString().optional(),
    serverOSVersion: safeString().optional(),
    serverRole: safeString().optional(),
  })
  .strict();

const registeredServerCreateSchema = z
  .object({
    ...scopeShape,
    serverId,
    properties: registeredServerPropertiesSchema.optional(),
  })
  .strict();

const triggerRolloverSchema = z
  .object({
    ...scopeShape,
    serverId,
    serverCertificate: safeString().optional().describe("Certificate Data"),
  })
  .strict();

const syncGroupCreateSchema = z
  .object({
    ...scopeShape,
    syncGroupName,
    properties: safeProperties().optional().describe("Sync Group Create Properties object."),
  })
  .strict();

const cloudEndpointPropertiesSchema = z
  .object({
    storageAccountResourceId: safeString().optional(),
    storageAccountShareName: safeString().optional(),
    storageAccountTenantId: safeString().optional(),
  })
  .strict();

const cloudEndpointCreateSchema = z
  .object({
    ...scopeShape,
    syncGroupName,
    cloudEndpointName,
    properties: cloudEndpointPropertiesSchema.optional(),
  })
  .strict();

const backupRequestSchema = z
  .object({
    ...scopeShape,
    syncGroupName,
    cloudEndpointName,
    azureFileShare: safeString().optional().describe("Azure File Share."),
  })
  .strict();

const preRestoreSchema = z
  .object({
    ...scopeShape,
    syncGroupName,
    cloudEndpointName,
    azureFileShareUri: safeString().optional(),
    backupMetadataPropertyBag: safeString().optional(),
    partition: safeString().optional(),
    pauseWaitForSyncDrainTimePeriodInSeconds: z.number().int().min(0).optional(),
    replicaGroup: safeString().optional(),
    requestId: safeString().optional(),
    restoreFileSpec: z.array(restoreFileSpecSchema).max(1_000).optional(),
    sourceAzureFileShareUri: safeString().optional(),
    status: safeString().optional(),
  })
  .strict();

const postRestoreSchema = z
  .object({
    ...scopeShape,
    syncGroupName,
    cloudEndpointName,
    azureFileShareUri: safeString().optional(),
    failedFileList: safeString().optional(),
    partition: safeString().optional(),
    replicaGroup: safeString().optional(),
    requestId: safeString().optional(),
    restoreFileSpec: z.array(restoreFileSpecSchema).max(1_000).optional(),
    sourceAzureFileShareUri: safeString().optional(),
    status: safeString().optional(),
  })
  .strict();

const serverEndpointPropertiesSchema = z
  .object({
    cloudTiering: z.enum(["on", "off"]).optional(),
    friendlyName: safeString().optional(),
    serverLocalPath: safeString().optional(),
    serverResourceId: safeString().optional(),
    tierFilesOlderThanDays: z.number().int().min(0).max(2147483647).optional(),
    volumeFreeSpacePercent: z.number().int().min(0).max(100).optional(),
  })
  .strict();

const serverEndpointCreateSchema = z
  .object({
    ...scopeShape,
    syncGroupName,
    serverEndpointName,
    properties: serverEndpointPropertiesSchema.optional(),
  })
  .strict();

const serverEndpointUpdateSchema = z
  .object({
    ...scopeShape,
    syncGroupName,
    serverEndpointName,
    properties: serverEndpointPropertiesSchema.optional(),
  })
  .strict();

const recallActionSchema = z
  .object({
    ...scopeShape,
    syncGroupName,
    serverEndpointName,
    pattern: safeString().optional().describe("Pattern of the files."),
    recallPath: safeString().optional().describe("Recall path."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (typeof data === "string") {
    return { content: [{ type: "text", text: data }] };
  }
  const text = data === undefined ? "null" : JSON.stringify(data);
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

interface ToolSpec<Schema extends z.ZodTypeAny, Out> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<Out>;
}

function defineTool<Schema extends z.ZodTypeAny, Out>(spec: ToolSpec<Schema, Out>): McpTool<Schema> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input) => run(spec.inputSchema, input, spec.execute),
  };
}

const BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}";
const COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: StorageSyncClient): readonly McpTool[] {
  return [
    defineTool({
      name: "operations_list",
      description: "Lists all of the available Storage Sync Rest API operations.",
      method: "GET",
      path: "/providers/Microsoft.StorageSync/operations",
      operationId: "Operations_List",
      inputSchema: z.object({}).strict(),
      execute: async (): Promise<OperationEntityListResult> => client.listOperations(),
    }),
    defineTool({
      name: "storage_sync_services_check_name_availability",
      description: "Check the given namespace name availability.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/locations/{locationName}/checkNameAvailability",
      operationId: "StorageSyncServices_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      execute: async (parsed): Promise<CheckNameAvailabilityResult> => {
        const body: CheckNameAvailabilityParameters = { name: parsed.name, type: parsed.type };
        return client.checkNameAvailability(parsed.subscriptionId, parsed.locationName, body);
      },
    }),
    defineTool({
      name: "storage_sync_services_list_by_subscription",
      description: "Get a StorageSyncService list by subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices",
      operationId: "StorageSyncServices_ListBySubscription",
      inputSchema: z.object({ subscriptionId }).strict(),
      execute: async (parsed): Promise<StorageSyncServiceArray> =>
        client.listStorageSyncServicesBySubscription(parsed.subscriptionId),
    }),
    defineTool({
      name: "storage_sync_services_list_by_resource_group",
      description: "Get a StorageSyncService list by Resource group name.",
      method: "GET",
      path: COLLECTION,
      operationId: "StorageSyncServices_ListByResourceGroup",
      inputSchema: z.object({ subscriptionId, resourceGroupName }).strict(),
      execute: async (parsed): Promise<StorageSyncServiceArray> =>
        client.listStorageSyncServicesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName),
    }),
    defineTool({
      name: "storage_sync_services_get",
      description: "Get a given StorageSyncService.",
      method: "GET",
      path: BASE,
      operationId: "StorageSyncServices_Get",
      inputSchema: scopeSchema,
      execute: async (parsed): Promise<StorageSyncService> => client.getStorageSyncService(parsed),
    }),
    defineTool({
      name: "storage_sync_services_create",
      description: "Create a new StorageSyncService.",
      method: "PUT",
      path: BASE,
      operationId: "StorageSyncServices_Create",
      inputSchema: storageSyncServiceCreateSchema,
      execute: async (parsed): Promise<StorageSyncService | OperationResult<StorageSyncService>> => {
        const body: StorageSyncServiceCreateParameters = {
          location: parsed.location,
          ...(parsed.tags === undefined ? {} : { tags: parsed.tags }),
        };
        return client.createStorageSyncService(parsed, body);
      },
    }),
    defineTool({
      name: "storage_sync_services_update",
      description: "Patch a given StorageSyncService.",
      method: "PATCH",
      path: BASE,
      operationId: "StorageSyncServices_Update",
      inputSchema: storageSyncServiceUpdateSchema,
      execute: async (parsed): Promise<StorageSyncService> => {
        const body: StorageSyncServiceUpdateParameters =
          parsed.tags === undefined ? {} : { tags: parsed.tags };
        return client.updateStorageSyncService(parsed, body);
      },
    }),
    defineTool({
      name: "storage_sync_services_delete",
      description: "Delete a given StorageSyncService.",
      method: "DELETE",
      path: BASE,
      operationId: "StorageSyncServices_Delete",
      inputSchema: scopeSchema,
      execute: async (parsed): Promise<OperationResult> => client.deleteStorageSyncService(parsed),
    }),
    defineTool({
      name: "registered_servers_list_by_storage_sync_service",
      description: "Get a given registered server list.",
      method: "GET",
      path: `${BASE}/registeredServers`,
      operationId: "RegisteredServers_ListByStorageSyncService",
      inputSchema: scopeSchema,
      execute: async (parsed): Promise<RegisteredServerArray> => client.listRegisteredServers(parsed),
    }),
    defineTool({
      name: "registered_servers_get",
      description: "Get a given registered server.",
      method: "GET",
      path: `${BASE}/registeredServers/{serverId}`,
      operationId: "RegisteredServers_Get",
      inputSchema: registeredServerScopeSchema,
      execute: async (parsed): Promise<RegisteredServer> =>
        client.getRegisteredServer(parsed, parsed.serverId),
    }),
    defineTool({
      name: "registered_servers_create",
      description: "Add a new registered server.",
      method: "PUT",
      path: `${BASE}/registeredServers/{serverId}`,
      operationId: "RegisteredServers_Create",
      inputSchema: registeredServerCreateSchema,
      execute: async (parsed): Promise<RegisteredServer | OperationResult<RegisteredServer>> => {
        const body: RegisteredServerCreateParameters =
          parsed.properties === undefined ? {} : { properties: parsed.properties };
        return client.createRegisteredServer(parsed, parsed.serverId, body);
      },
    }),
    defineTool({
      name: "registered_servers_delete",
      description: "Delete the given registered server.",
      method: "DELETE",
      path: `${BASE}/registeredServers/{serverId}`,
      operationId: "RegisteredServers_Delete",
      inputSchema: registeredServerScopeSchema,
      execute: async (parsed): Promise<OperationResult> =>
        client.deleteRegisteredServer(parsed, parsed.serverId),
    }),
    defineTool({
      name: "registered_servers_trigger_rollover",
      description: "Triggers Server certificate rollover.",
      method: "POST",
      path: `${BASE}/registeredServers/{serverId}/triggerRollover`,
      operationId: "RegisteredServers_triggerRollover",
      inputSchema: triggerRolloverSchema,
      execute: async (parsed): Promise<OperationResult> => {
        const body: TriggerRolloverRequest =
          parsed.serverCertificate === undefined
            ? {}
            : { serverCertificate: parsed.serverCertificate };
        return client.triggerRollover(parsed, parsed.serverId, body);
      },
    }),
    defineTool({
      name: "sync_groups_list_by_storage_sync_service",
      description: "Get a SyncGroup List.",
      method: "GET",
      path: `${BASE}/syncGroups`,
      operationId: "SyncGroups_ListByStorageSyncService",
      inputSchema: scopeSchema,
      execute: async (parsed): Promise<SyncGroupArray> => client.listSyncGroups(parsed),
    }),
    defineTool({
      name: "sync_groups_get",
      description: "Get a given SyncGroup.",
      method: "GET",
      path: `${BASE}/syncGroups/{syncGroupName}`,
      operationId: "SyncGroups_Get",
      inputSchema: syncGroupScopeSchema,
      execute: async (parsed): Promise<SyncGroup> => client.getSyncGroup(parsed, parsed.syncGroupName),
    }),
    defineTool({
      name: "sync_groups_create",
      description: "Create a new SyncGroup.",
      method: "PUT",
      path: `${BASE}/syncGroups/{syncGroupName}`,
      operationId: "SyncGroups_Create",
      inputSchema: syncGroupCreateSchema,
      execute: async (parsed): Promise<SyncGroup> => {
        const body: SyncGroupCreateParameters =
          parsed.properties === undefined ? {} : { properties: parsed.properties };
        return client.createSyncGroup(parsed, parsed.syncGroupName, body);
      },
    }),
    defineTool({
      name: "sync_groups_delete",
      description: "Delete a given SyncGroup.",
      method: "DELETE",
      path: `${BASE}/syncGroups/{syncGroupName}`,
      operationId: "SyncGroups_Delete",
      inputSchema: syncGroupScopeSchema,
      execute: async (parsed): Promise<OperationResult> =>
        client.deleteSyncGroup(parsed, parsed.syncGroupName),
    }),
    defineTool({
      name: "cloud_endpoints_list_by_sync_group",
      description: "Get a CloudEndpoint List.",
      method: "GET",
      path: `${BASE}/syncGroups/{syncGroupName}/cloudEndpoints`,
      operationId: "CloudEndpoints_ListBySyncGroup",
      inputSchema: syncGroupScopeSchema,
      execute: async (parsed): Promise<CloudEndpointArray> =>
        client.listCloudEndpoints(parsed, parsed.syncGroupName),
    }),
    defineTool({
      name: "cloud_endpoints_get",
      description: "Get a given CloudEndpoint.",
      method: "GET",
      path: `${BASE}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}`,
      operationId: "CloudEndpoints_Get",
      inputSchema: cloudEndpointScopeSchema,
      execute: async (parsed): Promise<CloudEndpoint> =>
        client.getCloudEndpoint(parsed, parsed.syncGroupName, parsed.cloudEndpointName),
    }),
    defineTool({
      name: "cloud_endpoints_create",
      description: "Create a new CloudEndpoint.",
      method: "PUT",
      path: `${BASE}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}`,
      operationId: "CloudEndpoints_Create",
      inputSchema: cloudEndpointCreateSchema,
      execute: async (parsed): Promise<CloudEndpoint | OperationResult<CloudEndpoint>> => {
        const body: CloudEndpointCreateParameters =
          parsed.properties === undefined ? {} : { properties: parsed.properties };
        return client.createCloudEndpoint(parsed, parsed.syncGroupName, parsed.cloudEndpointName, body);
      },
    }),
    defineTool({
      name: "cloud_endpoints_delete",
      description: "Delete a given CloudEndpoint.",
      method: "DELETE",
      path: `${BASE}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}`,
      operationId: "CloudEndpoints_Delete",
      inputSchema: cloudEndpointScopeSchema,
      execute: async (parsed): Promise<OperationResult> =>
        client.deleteCloudEndpoint(parsed, parsed.syncGroupName, parsed.cloudEndpointName),
    }),
    defineTool({
      name: "cloud_endpoints_pre_backup",
      description: "Pre Backup a given CloudEndpoint.",
      method: "POST",
      path: `${BASE}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/prebackup`,
      operationId: "CloudEndpoints_PreBackup",
      inputSchema: backupRequestSchema,
      execute: async (parsed): Promise<OperationResult> => {
        const body: BackupRequest =
          parsed.azureFileShare === undefined ? {} : { azureFileShare: parsed.azureFileShare };
        return client.preBackup(parsed, parsed.syncGroupName, parsed.cloudEndpointName, body);
      },
    }),
    defineTool({
      name: "cloud_endpoints_post_backup",
      description: "Post Backup a given CloudEndpoint.",
      method: "POST",
      path: `${BASE}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/postbackup`,
      operationId: "CloudEndpoints_PostBackup",
      inputSchema: backupRequestSchema,
      execute: async (parsed): Promise<OperationResult<PostBackupResponse>> => {
        const body: BackupRequest =
          parsed.azureFileShare === undefined ? {} : { azureFileShare: parsed.azureFileShare };
        return client.postBackup(parsed, parsed.syncGroupName, parsed.cloudEndpointName, body);
      },
    }),
    defineTool({
      name: "cloud_endpoints_pre_restore",
      description: "Pre Restore a given CloudEndpoint.",
      method: "POST",
      path: `${BASE}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/prerestore`,
      operationId: "CloudEndpoints_PreRestore",
      inputSchema: preRestoreSchema,
      execute: async (parsed): Promise<OperationResult> => {
        const body: PreRestoreRequest = {
          ...(parsed.azureFileShareUri === undefined
            ? {}
            : { azureFileShareUri: parsed.azureFileShareUri }),
          ...(parsed.backupMetadataPropertyBag === undefined
            ? {}
            : { backupMetadataPropertyBag: parsed.backupMetadataPropertyBag }),
          ...(parsed.partition === undefined ? {} : { partition: parsed.partition }),
          ...(parsed.pauseWaitForSyncDrainTimePeriodInSeconds === undefined
            ? {}
            : { pauseWaitForSyncDrainTimePeriodInSeconds: parsed.pauseWaitForSyncDrainTimePeriodInSeconds }),
          ...(parsed.replicaGroup === undefined ? {} : { replicaGroup: parsed.replicaGroup }),
          ...(parsed.requestId === undefined ? {} : { requestId: parsed.requestId }),
          ...(parsed.restoreFileSpec === undefined ? {} : { restoreFileSpec: parsed.restoreFileSpec }),
          ...(parsed.sourceAzureFileShareUri === undefined
            ? {}
            : { sourceAzureFileShareUri: parsed.sourceAzureFileShareUri }),
          ...(parsed.status === undefined ? {} : { status: parsed.status }),
        };
        return client.preRestore(parsed, parsed.syncGroupName, parsed.cloudEndpointName, body);
      },
    }),
    defineTool({
      name: "cloud_endpoints_post_restore",
      description: "Post Restore a given CloudEndpoint.",
      method: "POST",
      path: `${BASE}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/postrestore`,
      operationId: "CloudEndpoints_PostRestore",
      inputSchema: postRestoreSchema,
      execute: async (parsed): Promise<OperationResult> => {
        const body: PostRestoreRequest = {
          ...(parsed.azureFileShareUri === undefined
            ? {}
            : { azureFileShareUri: parsed.azureFileShareUri }),
          ...(parsed.failedFileList === undefined ? {} : { failedFileList: parsed.failedFileList }),
          ...(parsed.partition === undefined ? {} : { partition: parsed.partition }),
          ...(parsed.replicaGroup === undefined ? {} : { replicaGroup: parsed.replicaGroup }),
          ...(parsed.requestId === undefined ? {} : { requestId: parsed.requestId }),
          ...(parsed.restoreFileSpec === undefined ? {} : { restoreFileSpec: parsed.restoreFileSpec }),
          ...(parsed.sourceAzureFileShareUri === undefined
            ? {}
            : { sourceAzureFileShareUri: parsed.sourceAzureFileShareUri }),
          ...(parsed.status === undefined ? {} : { status: parsed.status }),
        };
        return client.postRestore(parsed, parsed.syncGroupName, parsed.cloudEndpointName, body);
      },
    }),
    defineTool({
      name: "cloud_endpoints_restore_heartbeat",
      description: "Restore Heartbeat a given CloudEndpoint.",
      method: "POST",
      path: `${BASE}/syncGroups/{syncGroupName}/cloudEndpoints/{cloudEndpointName}/restoreheartbeat`,
      operationId: "CloudEndpoints_restoreheartbeat",
      inputSchema: cloudEndpointScopeSchema,
      execute: async (parsed): Promise<OperationResult> =>
        client.restoreHeartbeat(parsed, parsed.syncGroupName, parsed.cloudEndpointName),
    }),
    defineTool({
      name: "server_endpoints_list_by_sync_group",
      description: "Get a ServerEndpoint list.",
      method: "GET",
      path: `${BASE}/syncGroups/{syncGroupName}/serverEndpoints`,
      operationId: "ServerEndpoints_ListBySyncGroup",
      inputSchema: syncGroupScopeSchema,
      execute: async (parsed): Promise<ServerEndpointArray> =>
        client.listServerEndpoints(parsed, parsed.syncGroupName),
    }),
    defineTool({
      name: "server_endpoints_get",
      description: "Get a ServerEndpoint.",
      method: "GET",
      path: `${BASE}/syncGroups/{syncGroupName}/serverEndpoints/{serverEndpointName}`,
      operationId: "ServerEndpoints_Get",
      inputSchema: serverEndpointScopeSchema,
      execute: async (parsed): Promise<ServerEndpoint> =>
        client.getServerEndpoint(parsed, parsed.syncGroupName, parsed.serverEndpointName),
    }),
    defineTool({
      name: "server_endpoints_create",
      description: "Create a new ServerEndpoint.",
      method: "PUT",
      path: `${BASE}/syncGroups/{syncGroupName}/serverEndpoints/{serverEndpointName}`,
      operationId: "ServerEndpoints_Create",
      inputSchema: serverEndpointCreateSchema,
      execute: async (parsed): Promise<ServerEndpoint | OperationResult<ServerEndpoint>> => {
        const body: ServerEndpointCreateParameters =
          parsed.properties === undefined ? {} : { properties: parsed.properties };
        return client.createServerEndpoint(parsed, parsed.syncGroupName, parsed.serverEndpointName, body);
      },
    }),
    defineTool({
      name: "server_endpoints_update",
      description: "Patch a given ServerEndpoint.",
      method: "PATCH",
      path: `${BASE}/syncGroups/{syncGroupName}/serverEndpoints/{serverEndpointName}`,
      operationId: "ServerEndpoints_Update",
      inputSchema: serverEndpointUpdateSchema,
      execute: async (parsed): Promise<ServerEndpoint | OperationResult<ServerEndpoint>> => {
        const body: ServerEndpointUpdateParameters =
          parsed.properties === undefined ? {} : { properties: parsed.properties };
        return client.updateServerEndpoint(parsed, parsed.syncGroupName, parsed.serverEndpointName, body);
      },
    }),
    defineTool({
      name: "server_endpoints_delete",
      description: "Delete a given ServerEndpoint.",
      method: "DELETE",
      path: `${BASE}/syncGroups/{syncGroupName}/serverEndpoints/{serverEndpointName}`,
      operationId: "ServerEndpoints_Delete",
      inputSchema: serverEndpointScopeSchema,
      execute: async (parsed): Promise<OperationResult> =>
        client.deleteServerEndpoint(parsed, parsed.syncGroupName, parsed.serverEndpointName),
    }),
    defineTool({
      name: "server_endpoints_recall_action",
      description: "Recall a server endpoint.",
      method: "POST",
      path: `${BASE}/syncGroups/{syncGroupName}/serverEndpoints/{serverEndpointName}/recallAction`,
      operationId: "ServerEndpoints_recallAction",
      inputSchema: recallActionSchema,
      execute: async (parsed): Promise<OperationResult> => {
        const body: RecallActionParameters = {
          ...(parsed.pattern === undefined ? {} : { pattern: parsed.pattern }),
          ...(parsed.recallPath === undefined ? {} : { recallPath: parsed.recallPath }),
        };
        return client.recallAction(parsed, parsed.syncGroupName, parsed.serverEndpointName, body);
      },
    }),
    defineTool({
      name: "workflows_list_by_storage_sync_service",
      description: "Get a Workflow List.",
      method: "GET",
      path: `${BASE}/workflows`,
      operationId: "Workflows_ListByStorageSyncService",
      inputSchema: scopeSchema,
      execute: async (parsed): Promise<WorkflowArray> => client.listWorkflows(parsed),
    }),
    defineTool({
      name: "workflows_get",
      description: "Get Workflows resource.",
      method: "GET",
      path: `${BASE}/workflows/{workflowId}`,
      operationId: "Workflows_Get",
      inputSchema: workflowScopeSchema,
      execute: async (parsed): Promise<Workflow> => client.getWorkflow(parsed, parsed.workflowId),
    }),
    defineTool({
      name: "workflows_abort",
      description: "Abort the given workflow.",
      method: "POST",
      path: `${BASE}/workflows/{workflowId}/abort`,
      operationId: "Workflows_Abort",
      inputSchema: workflowScopeSchema,
      execute: async (parsed): Promise<OperationResult> =>
        client.abortWorkflow(parsed, parsed.workflowId),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: StorageSyncClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new StorageSyncClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new StorageSyncClient());
