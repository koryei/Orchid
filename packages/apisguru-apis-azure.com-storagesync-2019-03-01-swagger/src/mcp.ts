import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailabilityResult,
  type CloudEndpoint,
  type CloudEndpointArray,
  type OperationEntityListResult,
  type OperationStatus,
  type PostBackupResponse,
  type RegisteredServer,
  type RegisteredServerArray,
  type ServerEndpoint,
  type ServerEndpointArray,
  type StorageSyncService,
  type StorageSyncServiceArray,
  type SyncGroup,
  type SyncGroupArray,
  type Workflow,
  type WorkflowArray,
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

/** Semantic MCP server exposing every operation of the Storage Sync service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storagesync-2019-03-01-swagger";
const SERVER_VERSION = "0.0.1";
const DEFAULT_API_VERSION = "2019-03-01";

const ROOT = "/subscriptions/{subscriptionId}";
const RP = "/providers/Microsoft.StorageSync";
const SSS = `${ROOT}/resourceGroups/{resourceGroupName}${RP}/storageSyncServices/{storageSyncServiceName}`;
const SG = `${SSS}/syncGroups/{syncGroupName}`;
const CE = `${SG}/cloudEndpoints/{cloudEndpointName}`;
const SE = `${SG}/serverEndpoints/{serverEndpointName}`;
const RS = `${SSS}/registeredServers/{serverId}`;
const WF = `${SSS}/workflows/{workflowId}`;
const OPS_STATUS = `${ROOT}/resourceGroups/{resourceGroupName}${RP}/locations/{locationName}/workflows/{workflowId}/operations/{operationId}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe(`Client API version query parameter, defaults to ${DEFAULT_API_VERSION}`);

const subscriptionIdSchema = z.string().min(1).describe("The ID of the target subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group. The name is case insensitive.");
const storageSyncServiceNameSchema = z.string().min(1).describe("Name of Storage Sync Service resource.");
const syncGroupNameSchema = z.string().min(1).describe("Name of Sync Group resource.");
const cloudEndpointNameSchema = z.string().min(1).describe("Name of Cloud Endpoint object.");
const serverEndpointNameSchema = z.string().min(1).describe("Name of Server Endpoint object.");
const serverIdSchema = z.string().min(1).describe("GUID identifying the on-premises server.");
const workflowIdSchema = z.string().min(1).describe("Workflow Id.");
const locationNameSchema = z.string().min(1).describe("The desired region to obtain information from.");
const operationIdSchema = z.string().min(1).describe("Operation Id.");

const subscriptionParams = {
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
};

const resourceGroupParams = {
  ...subscriptionParams,
  resourceGroupName: resourceGroupNameSchema,
};

const sssParams = {
  ...resourceGroupParams,
  storageSyncServiceName: storageSyncServiceNameSchema,
};

const sgParams = {
  ...sssParams,
  syncGroupName: syncGroupNameSchema,
};

const ceParams = {
  ...sgParams,
  cloudEndpointName: cloudEndpointNameSchema,
};

const seParams = {
  ...sgParams,
  serverEndpointName: serverEndpointNameSchema,
};

const rsParams = {
  ...sssParams,
  serverId: serverIdSchema,
};

const wfParams = {
  ...sssParams,
  workflowId: workflowIdSchema,
};

const listSchema = z.object(subscriptionParams).strict();
const subListSchema = z.object(subscriptionParams).strict();
const rgListSchema = z.object(resourceGroupParams).strict();
const sssSchema = z.object(sssParams).strict();
const sgSchema = z.object(sgParams).strict();
const ceSchema = z.object(ceParams).strict();
const seSchema = z.object(seParams).strict();
const rsSchema = z.object(rsParams).strict();
const wfSchema = z.object(wfParams).strict();

const nameAvailabilitySchema = z
  .object({
    ...subscriptionParams,
    locationName: locationNameSchema,
    body: z
      .object({
        name: z.string().min(1).describe("The name to check for availability."),
        type: z
          .literal("Microsoft.StorageSync/storageSyncServices")
          .describe("The resource type. Must be Microsoft.StorageSync/storageSyncServices."),
      })
      .strict(),
  })
  .strict();

const operationStatusSchema = z
  .object({
    ...resourceGroupParams,
    locationName: locationNameSchema,
    workflowId: workflowIdSchema,
    operationId: operationIdSchema,
  })
  .strict();

const tagsSchema = z.record(z.string()).optional().describe("Resource tags.");
const propertiesBagSchema = z.record(z.unknown()).optional().describe("Resource properties bag.");

const sssCreateSchema = z
  .object({
    ...sssParams,
    body: z
      .object({
        location: z.string().min(1).describe("The geo-location where the resource lives."),
        tags: tagsSchema,
        properties: propertiesBagSchema,
      })
      .strict(),
  })
  .strict();

const sssUpdateSchema = z
  .object({
    ...sssParams,
    body: z
      .object({
        tags: tagsSchema,
        properties: propertiesBagSchema,
      })
      .strict()
      .optional(),
  })
  .strict();

const registeredServerPropertiesSchema = z
  .object({
    agentVersion: z.string().optional(),
    clusterId: z.string().optional(),
    clusterName: z.string().optional(),
    friendlyName: z.string().optional(),
    lastHeartBeat: z.string().optional(),
    serverCertificate: z.string().optional(),
    serverId: z.string().optional(),
    serverOSVersion: z.string().optional(),
    serverRole: z.string().optional(),
  })
  .strict();

const rsCreateSchema = z
  .object({
    ...rsParams,
    body: z.object({ properties: registeredServerPropertiesSchema.optional() }).strict(),
  })
  .strict();

const rsRolloverSchema = z
  .object({
    ...rsParams,
    body: z.object({ serverCertificate: z.string().optional() }).strict(),
  })
  .strict();

const sgCreateSchema = z
  .object({
    ...sgParams,
    body: z.object({ properties: propertiesBagSchema }).strict(),
  })
  .strict();

const ceCreateSchema = z
  .object({
    ...ceParams,
    body: z
      .object({
        properties: z
          .object({
            azureFileShareName: z.string().optional(),
            friendlyName: z.string().optional(),
            storageAccountResourceId: z.string().optional(),
            storageAccountTenantId: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict(),
  })
  .strict();

const backupRequestSchema = z
  .object({ azureFileShare: z.string().optional().describe("Azure File Share.") })
  .strict();

const ceBackupSchema = z.object({ ...ceParams, body: backupRequestSchema }).strict();

const ceNoBodySchema = ceSchema;

const restoreFileSpecSchema = z
  .object({
    path: z.string().optional().describe("Restore file spec path."),
  })
  .strict();

const preRestoreSchema = z
  .object({
    ...ceParams,
    body: z
      .object({
        azureFileShareUri: z.string().optional(),
        backupMetadataPropertyBag: z.string().optional(),
        partition: z.string().optional(),
        pauseWaitForSyncDrainTimePeriodInSeconds: z.number().int().optional(),
        replicaGroup: z.string().optional(),
        requestId: z.string().optional(),
        restoreFileSpec: z.array(restoreFileSpecSchema).optional(),
        sourceAzureFileShareUri: z.string().optional(),
        status: z.string().optional(),
      })
      .strict(),
  })
  .strict();

const postRestoreSchema = z
  .object({
    ...ceParams,
    body: z
      .object({
        azureFileShareUri: z.string().optional(),
        failedFileList: z.string().optional(),
        partition: z.string().optional(),
        replicaGroup: z.string().optional(),
        requestId: z.string().optional(),
        restoreFileSpec: z.array(restoreFileSpecSchema).optional(),
        sourceAzureFileShareUri: z.string().optional(),
        status: z.string().optional(),
      })
      .strict(),
  })
  .strict();

const changeDetectionSchema = z
  .object({
    ...ceParams,
    body: z
      .object({
        changeDetectionMode: z.enum(["Default", "Recursive"]).optional(),
        directoryPath: z.string().optional(),
        paths: z.array(z.string()).optional(),
      })
      .strict(),
  })
  .strict();

const serverEndpointPropertiesSchema = z
  .object({
    cloudTiering: z.enum(["on", "off"]).optional(),
    friendlyName: z.string().optional(),
    offlineDataTransfer: z.enum(["on", "off"]).optional(),
    offlineDataTransferShareName: z.string().optional(),
    serverLocalPath: z.string().optional(),
    serverResourceId: z.string().optional(),
    tierFilesOlderThanDays: z.number().int().min(0).max(2147483647).optional(),
    volumeFreeSpacePercent: z.number().int().min(0).max(100).optional(),
  })
  .strict();

const seCreateSchema = z
  .object({
    ...seParams,
    body: z.object({ properties: serverEndpointPropertiesSchema.optional() }).strict(),
  })
  .strict();

const seUpdateSchema = z
  .object({
    ...seParams,
    body: z.object({ properties: serverEndpointPropertiesSchema.optional() }).strict().optional(),
  })
  .strict();

const recallActionSchema = z
  .object({
    ...seParams,
    body: z
      .object({
        pattern: z.string().optional().describe("Pattern of the files."),
        recallPath: z.string().optional().describe("Recall path."),
      })
      .strict(),
  })
  .strict();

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

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function runTool<S extends z.ZodTypeAny, Out>(
  schema: S,
  input: unknown,
  execute: (parsed: z.output<S>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolOptions<S extends z.ZodTypeAny, Out> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  schema: S;
  call: (client: OrchidClient, input: z.output<S>) => Promise<Out>;
}

function makeTool<S extends z.ZodTypeAny, Out>(
  client: OrchidClient,
  opts: ToolOptions<S, Out>
): McpTool {
  return {
    name: opts.name,
    description: opts.description,
    method: opts.method,
    path: opts.path,
    operationId: opts.operationId,
    inputSchema: opts.schema,
    handler: (input: unknown) =>
      runTool(opts.schema, input, (parsed) => opts.call(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [
    makeTool(client, {
      name: "operations_list",
      description: `Lists all of the available Storage Sync Rest API operations from GET ${RP}/operations.`,
      method: "GET",
      path: `${RP}/operations`,
      operationId: "Operations_List",
      schema: listSchema,
      call: (c, i): Promise<OperationEntityListResult> => c.operationsList(i),
    }),
    makeTool(client, {
      name: "storage_sync_services_check_name_availability",
      description: `Checks the given namespace name availability from POST ${ROOT}${RP}/locations/{locationName}/checkNameAvailability.`,
      method: "POST",
      path: `${ROOT}${RP}/locations/{locationName}/checkNameAvailability`,
      operationId: "StorageSyncServices_CheckNameAvailability",
      schema: nameAvailabilitySchema,
      call: (c, i): Promise<CheckNameAvailabilityResult> =>
        c.storageSyncServicesCheckNameAvailability(i, i.body),
    }),
    makeTool(client, {
      name: "storage_sync_services_list_by_subscription",
      description: `Gets a StorageSyncService list by subscription from GET ${ROOT}${RP}/storageSyncServices.`,
      method: "GET",
      path: `${ROOT}${RP}/storageSyncServices`,
      operationId: "StorageSyncServices_ListBySubscription",
      schema: subListSchema,
      call: (c, i): Promise<StorageSyncServiceArray> => c.storageSyncServicesListBySubscription(i),
    }),
    makeTool(client, {
      name: "operation_status_get",
      description: `Gets the status of a workflow operation from GET ${OPS_STATUS}.`,
      method: "GET",
      path: OPS_STATUS,
      operationId: "OperationStatus_Get",
      schema: operationStatusSchema,
      call: (c, i): Promise<OperationStatus> => c.operationStatusGet(i),
    }),
    makeTool(client, {
      name: "storage_sync_services_list_by_resource_group",
      description:
        "Gets a StorageSyncService list by resource group name from GET " +
        `${ROOT}/resourceGroups/{resourceGroupName}${RP}/storageSyncServices.`,
      method: "GET",
      path: `${ROOT}/resourceGroups/{resourceGroupName}${RP}/storageSyncServices`,
      operationId: "StorageSyncServices_ListByResourceGroup",
      schema: rgListSchema,
      call: (c, i): Promise<StorageSyncServiceArray> => c.storageSyncServicesListByResourceGroup(i),
    }),
    makeTool(client, {
      name: "storage_sync_services_delete",
      description: `Deletes a given StorageSyncService via DELETE ${SSS}.`,
      method: "DELETE",
      path: SSS,
      operationId: "StorageSyncServices_Delete",
      schema: sssSchema,
      call: (c, i): Promise<void> => c.storageSyncServicesDelete(i),
    }),
    makeTool(client, {
      name: "storage_sync_services_get",
      description: `Gets a given StorageSyncService via GET ${SSS}.`,
      method: "GET",
      path: SSS,
      operationId: "StorageSyncServices_Get",
      schema: sssSchema,
      call: (c, i): Promise<StorageSyncService> => c.storageSyncServicesGet(i),
    }),
    makeTool(client, {
      name: "storage_sync_services_update",
      description: `Patches a given StorageSyncService via PATCH ${SSS}.`,
      method: "PATCH",
      path: SSS,
      operationId: "StorageSyncServices_Update",
      schema: sssUpdateSchema,
      call: (c, i): Promise<StorageSyncService> => c.storageSyncServicesUpdate(i, i.body ?? {}),
    }),
    makeTool(client, {
      name: "storage_sync_services_create",
      description: `Creates a new StorageSyncService via PUT ${SSS}.`,
      method: "PUT",
      path: SSS,
      operationId: "StorageSyncServices_Create",
      schema: sssCreateSchema,
      call: (c, i): Promise<StorageSyncService> => c.storageSyncServicesCreate(i, i.body),
    }),
    makeTool(client, {
      name: "registered_servers_list_by_storage_sync_service",
      description: `Gets a given registered server list from GET ${SSS}/registeredServers.`,
      method: "GET",
      path: `${SSS}/registeredServers`,
      operationId: "RegisteredServers_ListByStorageSyncService",
      schema: sssSchema,
      call: (c, i): Promise<RegisteredServerArray> =>
        c.registeredServersListByStorageSyncService(i),
    }),
    makeTool(client, {
      name: "registered_servers_delete",
      description: `Deletes the given registered server via DELETE ${RS}.`,
      method: "DELETE",
      path: RS,
      operationId: "RegisteredServers_Delete",
      schema: rsSchema,
      call: (c, i): Promise<void> => c.registeredServersDelete(i),
    }),
    makeTool(client, {
      name: "registered_servers_get",
      description: `Gets a given registered server via GET ${RS}.`,
      method: "GET",
      path: RS,
      operationId: "RegisteredServers_Get",
      schema: rsSchema,
      call: (c, i): Promise<RegisteredServer> => c.registeredServersGet(i),
    }),
    makeTool(client, {
      name: "registered_servers_create",
      description: `Adds a new registered server via PUT ${RS}.`,
      method: "PUT",
      path: RS,
      operationId: "RegisteredServers_Create",
      schema: rsCreateSchema,
      call: (c, i): Promise<RegisteredServer> => c.registeredServersCreate(i, i.body),
    }),
    makeTool(client, {
      name: "registered_servers_trigger_rollover",
      description: `Triggers server certificate rollover via POST ${RS}/triggerRollover.`,
      method: "POST",
      path: `${RS}/triggerRollover`,
      operationId: "RegisteredServers_triggerRollover",
      schema: rsRolloverSchema,
      call: (c, i): Promise<void> => c.registeredServersTriggerRollover(i, i.body),
    }),
    makeTool(client, {
      name: "sync_groups_list_by_storage_sync_service",
      description: `Gets a SyncGroup list from GET ${SSS}/syncGroups.`,
      method: "GET",
      path: `${SSS}/syncGroups`,
      operationId: "SyncGroups_ListByStorageSyncService",
      schema: sssSchema,
      call: (c, i): Promise<SyncGroupArray> => c.syncGroupsListByStorageSyncService(i),
    }),
    makeTool(client, {
      name: "sync_groups_delete",
      description: `Deletes a given SyncGroup via DELETE ${SG}.`,
      method: "DELETE",
      path: SG,
      operationId: "SyncGroups_Delete",
      schema: sgSchema,
      call: (c, i): Promise<void> => c.syncGroupsDelete(i),
    }),
    makeTool(client, {
      name: "sync_groups_get",
      description: `Gets a given SyncGroup via GET ${SG}.`,
      method: "GET",
      path: SG,
      operationId: "SyncGroups_Get",
      schema: sgSchema,
      call: (c, i): Promise<SyncGroup> => c.syncGroupsGet(i),
    }),
    makeTool(client, {
      name: "sync_groups_create",
      description: `Creates a new SyncGroup via PUT ${SG}.`,
      method: "PUT",
      path: SG,
      operationId: "SyncGroups_Create",
      schema: sgCreateSchema,
      call: (c, i): Promise<SyncGroup> => c.syncGroupsCreate(i, i.body),
    }),
    makeTool(client, {
      name: "cloud_endpoints_list_by_sync_group",
      description: `Gets a CloudEndpoint list from GET ${SG}/cloudEndpoints.`,
      method: "GET",
      path: `${SG}/cloudEndpoints`,
      operationId: "CloudEndpoints_ListBySyncGroup",
      schema: sgSchema,
      call: (c, i): Promise<CloudEndpointArray> => c.cloudEndpointsListBySyncGroup(i),
    }),
    makeTool(client, {
      name: "cloud_endpoints_delete",
      description: `Deletes a given CloudEndpoint via DELETE ${CE}.`,
      method: "DELETE",
      path: CE,
      operationId: "CloudEndpoints_Delete",
      schema: ceSchema,
      call: (c, i): Promise<void> => c.cloudEndpointsDelete(i),
    }),
    makeTool(client, {
      name: "cloud_endpoints_get",
      description: `Gets a given CloudEndpoint via GET ${CE}.`,
      method: "GET",
      path: CE,
      operationId: "CloudEndpoints_Get",
      schema: ceSchema,
      call: (c, i): Promise<CloudEndpoint> => c.cloudEndpointsGet(i),
    }),
    makeTool(client, {
      name: "cloud_endpoints_create",
      description: `Creates a new CloudEndpoint via PUT ${CE}.`,
      method: "PUT",
      path: CE,
      operationId: "CloudEndpoints_Create",
      schema: ceCreateSchema,
      call: (c, i): Promise<CloudEndpoint> => c.cloudEndpointsCreate(i, i.body),
    }),
    makeTool(client, {
      name: "cloud_endpoints_post_backup",
      description: `Post Backup a given CloudEndpoint via POST ${CE}/postbackup.`,
      method: "POST",
      path: `${CE}/postbackup`,
      operationId: "CloudEndpoints_PostBackup",
      schema: ceBackupSchema,
      call: (c, i): Promise<PostBackupResponse | undefined> => c.cloudEndpointsPostBackup(i, i.body),
    }),
    makeTool(client, {
      name: "cloud_endpoints_post_restore",
      description: `Post Restore a given CloudEndpoint via POST ${CE}/postrestore.`,
      method: "POST",
      path: `${CE}/postrestore`,
      operationId: "CloudEndpoints_PostRestore",
      schema: postRestoreSchema,
      call: (c, i): Promise<void> => c.cloudEndpointsPostRestore(i, i.body),
    }),
    makeTool(client, {
      name: "cloud_endpoints_pre_backup",
      description: `Pre Backup a given CloudEndpoint via POST ${CE}/prebackup.`,
      method: "POST",
      path: `${CE}/prebackup`,
      operationId: "CloudEndpoints_PreBackup",
      schema: ceBackupSchema,
      call: (c, i): Promise<void> => c.cloudEndpointsPreBackup(i, i.body),
    }),
    makeTool(client, {
      name: "cloud_endpoints_pre_restore",
      description: `Pre Restore a given CloudEndpoint via POST ${CE}/prerestore.`,
      method: "POST",
      path: `${CE}/prerestore`,
      operationId: "CloudEndpoints_PreRestore",
      schema: preRestoreSchema,
      call: (c, i): Promise<void> => c.cloudEndpointsPreRestore(i, i.body),
    }),
    makeTool(client, {
      name: "cloud_endpoints_restore_heartbeat",
      description: `Restore Heartbeat a given CloudEndpoint via POST ${CE}/restoreheartbeat.`,
      method: "POST",
      path: `${CE}/restoreheartbeat`,
      operationId: "CloudEndpoints_restoreheartbeat",
      schema: ceNoBodySchema,
      call: (c, i): Promise<void> => c.cloudEndpointsRestoreHeartbeat(i),
    }),
    makeTool(client, {
      name: "cloud_endpoints_trigger_change_detection",
      description: `Triggers detection of changes on the Azure File share via POST ${CE}/triggerChangeDetection.`,
      method: "POST",
      path: `${CE}/triggerChangeDetection`,
      operationId: "CloudEndpoints_TriggerChangeDetection",
      schema: changeDetectionSchema,
      call: (c, i): Promise<void> => c.cloudEndpointsTriggerChangeDetection(i, i.body),
    }),
    makeTool(client, {
      name: "server_endpoints_list_by_sync_group",
      description: `Gets a ServerEndpoint list from GET ${SG}/serverEndpoints.`,
      method: "GET",
      path: `${SG}/serverEndpoints`,
      operationId: "ServerEndpoints_ListBySyncGroup",
      schema: sgSchema,
      call: (c, i): Promise<ServerEndpointArray> => c.serverEndpointsListBySyncGroup(i),
    }),
    makeTool(client, {
      name: "server_endpoints_delete",
      description: `Deletes a given ServerEndpoint via DELETE ${SE}.`,
      method: "DELETE",
      path: SE,
      operationId: "ServerEndpoints_Delete",
      schema: seSchema,
      call: (c, i): Promise<void> => c.serverEndpointsDelete(i),
    }),
    makeTool(client, {
      name: "server_endpoints_get",
      description: `Gets a ServerEndpoint via GET ${SE}.`,
      method: "GET",
      path: SE,
      operationId: "ServerEndpoints_Get",
      schema: seSchema,
      call: (c, i): Promise<ServerEndpoint> => c.serverEndpointsGet(i),
    }),
    makeTool(client, {
      name: "server_endpoints_update",
      description: `Patches a given ServerEndpoint via PATCH ${SE}.`,
      method: "PATCH",
      path: SE,
      operationId: "ServerEndpoints_Update",
      schema: seUpdateSchema,
      call: (c, i): Promise<ServerEndpoint> => c.serverEndpointsUpdate(i, i.body ?? {}),
    }),
    makeTool(client, {
      name: "server_endpoints_create",
      description: `Creates a new ServerEndpoint via PUT ${SE}.`,
      method: "PUT",
      path: SE,
      operationId: "ServerEndpoints_Create",
      schema: seCreateSchema,
      call: (c, i): Promise<ServerEndpoint> => c.serverEndpointsCreate(i, i.body),
    }),
    makeTool(client, {
      name: "server_endpoints_recall_action",
      description: `Recalls files to a server endpoint via POST ${SE}/recallAction.`,
      method: "POST",
      path: `${SE}/recallAction`,
      operationId: "ServerEndpoints_recallAction",
      schema: recallActionSchema,
      call: (c, i): Promise<void> => c.serverEndpointsRecallAction(i, i.body),
    }),
    makeTool(client, {
      name: "workflows_list_by_storage_sync_service",
      description: `Gets a Workflow list from GET ${SSS}/workflows.`,
      method: "GET",
      path: `${SSS}/workflows`,
      operationId: "Workflows_ListByStorageSyncService",
      schema: sssSchema,
      call: (c, i): Promise<WorkflowArray> => c.workflowsListByStorageSyncService(i),
    }),
    makeTool(client, {
      name: "workflows_get",
      description: `Gets a Workflows resource via GET ${WF}.`,
      method: "GET",
      path: WF,
      operationId: "Workflows_Get",
      schema: wfSchema,
      call: (c, i): Promise<Workflow> => c.workflowsGet(i),
    }),
    makeTool(client, {
      name: "workflows_abort",
      description: `Aborts the given workflow via POST ${WF}/abort.`,
      method: "POST",
      path: `${WF}/abort`,
      operationId: "Workflows_Abort",
      schema: wfSchema,
      call: (c, i): Promise<void> => c.workflowsAbort(i),
    }),
  ];
  return tools;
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
