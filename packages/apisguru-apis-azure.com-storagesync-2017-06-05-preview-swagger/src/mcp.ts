import { z } from "zod";
import {
  ApiError,
  StorageSyncClient,
  type BackupRequest,
  type CloudEndpoint,
  type CloudEndpointArray,
  type OperationEntityListResult,
  type OperationResult,
  type PostBackupResponse,
  type PostRestoreRequest,
  type PreRestoreRequest,
  type RegisteredServer,
  type RegisteredServerArray,
  type ServerEndpoint,
  type ServerEndpointArray,
  type StorageSyncService,
  type StorageSyncServiceArray,
  type SyncGroup,
  type SyncGroupArray,
  type Workflow,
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

/** Summary of a tool as advertised over the MCP `tools/list` method. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Storage Sync API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storagesync-2017-06-05-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS = "/providers/Microsoft.StorageSync/operations";
const SUBSCRIPTION_SERVICES =
  "/subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices";
const SERVICES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices";
const SERVICE = `${SERVICES}/{storageSyncServiceName}`;
const REGISTERED_SERVERS = `${SERVICE}/registeredServers`;
const REGISTERED_SERVER = `${REGISTERED_SERVERS}/{serverId}`;
const SYNC_GROUPS = `${SERVICE}/syncGroups`;
const SYNC_GROUP = `${SYNC_GROUPS}/{syncGroupName}`;
const CLOUD_ENDPOINTS = `${SYNC_GROUP}/cloudEndpoints`;
const CLOUD_ENDPOINT = `${CLOUD_ENDPOINTS}/{cloudEndpointName}`;
const SERVER_ENDPOINTS = `${SYNC_GROUP}/serverEndpoints`;
const SERVER_ENDPOINT = `${SERVER_ENDPOINTS}/{serverEndpointName}`;
const WORKFLOWS = `${SERVICE}/workflows`;
const WORKFLOW = `${WORKFLOWS}/{workflowId}`;

const MAX_INPUT_CHARS = 100_000;
const MAX_INPUT_DEPTH = 8;
const MAX_INPUT_NODES = 5_000;
const MAX_INPUT_STRING = 16_384;
const MAX_ERROR_CHARS = 500;

const REDACTION_PATTERNS: readonly RegExp[] = [
  /Bearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /\beyJ[A-Za-z0-9._-]{8,}/g,
  /\b(?:sig|se|sp|sv|skoid|secret|token|password|api[_-]?key)=[^&\s"']+/gi,
  /\b[A-Za-z0-9+/]{40,}={0,2}\b/g,
];

/** Remove anything that looks like a credential from text bound for a tool result. */
function redact(text: string): string {
  let out = text;
  for (const pattern of REDACTION_PATTERNS) {
    out = out.replace(pattern, "[redacted]");
  }
  return out.length > MAX_ERROR_CHARS ? `${out.slice(0, MAX_ERROR_CHARS)}[truncated]` : out;
}

/** Bound an untrusted MCP input before schema validation (anti-DoS). */
function boundedInput(input: unknown): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  let chars = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) break;
    const { value, depth } = current;
    if (depth > MAX_INPUT_DEPTH) {
      return `Input nesting depth exceeds ${MAX_INPUT_DEPTH}`;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      return `Input node count exceeds ${MAX_INPUT_NODES}`;
    }
    if (typeof value === "string") {
      if (value.length > MAX_INPUT_STRING) {
        return `Input string length exceeds ${MAX_INPUT_STRING}`;
      }
      chars += value.length;
      if (chars > MAX_INPUT_CHARS) {
        return `Input size exceeds ${MAX_INPUT_CHARS} characters`;
      }
      continue;
    }
    if (Array.isArray(value)) {
      for (const entry of value) stack.push({ value: entry, depth: depth + 1 });
      continue;
    }
    if (value !== null && typeof value === "object") {
      for (const [key, entry] of Object.entries(value)) {
        chars += key.length;
        stack.push({ value: entry, depth: depth + 1 });
      }
    }
  }
  if (typeof input === "string" && input.length > MAX_INPUT_CHARS) {
    return `Input size exceeds ${MAX_INPUT_CHARS} characters`;
  }
  return null;
}

const SAFE_NAME_RE = /^[A-Za-z0-9._-]+$/;

function safeNameSchema(description: string, max = 260): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(max)
    .regex(SAFE_NAME_RE, "Name may only contain letters, digits, dots, dashes and underscores.")
    .refine((value) => value !== "." && value !== "..", "Path traversal segment rejected.")
    .describe(description);
}

const subscriptionIdSchema = z.string().min(1).max(260).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("The name of the resource group within the user's subscription. The name is case insensitive.");
const storageSyncServiceNameSchema = safeNameSchema("Name of Storage Sync Service resource.");
const serverIdSchema = safeNameSchema("GUID identifying the on-premises server.");
const syncGroupNameSchema = safeNameSchema("Name of Sync Group resource.");
const cloudEndpointNameSchema = safeNameSchema("Name of Cloud Endpoint object.");
const serverEndpointNameSchema = safeNameSchema("Name of Server Endpoint object.");
const workflowIdSchema = safeNameSchema("Workflow Id.");

const serviceKey = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  storageSyncServiceName: storageSyncServiceNameSchema,
};

const syncGroupKey = {
  ...serviceKey,
  syncGroupName: syncGroupNameSchema,
};

const cloudEndpointKey = {
  ...syncGroupKey,
  cloudEndpointName: cloudEndpointNameSchema,
};

const serverEndpointKey = {
  ...syncGroupKey,
  serverEndpointName: serverEndpointNameSchema,
};

const tagRecord = z
  .record(z.string().max(128), z.string().max(2048))
  .refine((tags) => Object.keys(tags).length <= 256, "Too many tags.")
  .describe("The tags of the resource.");

const storageSyncServiceBody: z.ZodType<StorageSyncService> = z
  .object({
    id: z.string().max(2048).optional().describe("The id of the resource."),
    name: z.string().max(260).optional().describe("The name of the resource."),
    type: z.string().max(260).optional().describe("The type of the resource."),
    location: z.string().max(260).optional().describe("The location of the resource."),
    tags: tagRecord.optional(),
    properties: z
      .object({
        storageSyncServiceStatus: z.number().int().optional().describe("Storage Sync service status."),
        storageSyncServiceUid: z.string().max(512).optional().describe("Storage Sync service Uid."),
      })
      .strict()
      .optional()
      .describe("Storage Sync Service Properties object."),
  })
  .strict();

const registeredServerBody: z.ZodType<RegisteredServer> = z
  .object({
    id: z.string().max(2048).optional().describe("Resource Id."),
    name: z.string().max(260).optional().describe("Resource name."),
    type: z.string().max(260).optional().describe("Resource type."),
    properties: z
      .object({
        agentVersion: z.string().max(64).optional().describe("Registered Server Agent Version."),
        clusterId: z.string().max(64).optional().describe("Registered Server clusterId."),
        clusterName: z.string().max(260).optional().describe("Registered Server clusterName."),
        lastHeartBeat: z.string().max(64).optional().describe("Registered Server last heart beat."),
        lastWorkflowId: z.string().max(260).optional().describe("Registered Server lastWorkflowId."),
        provisioningState: z.string().max(260).optional().describe("Registered Server Provisioning State."),
        serverCertificate: z.string().max(16384).optional().describe("Registered Server Certificate."),
        serverId: z.string().max(64).optional().describe("Registered Server serverId."),
        serverManagementtErrorCode: z
          .number()
          .int()
          .optional()
          .describe("Registered Server Management Error Code."),
        serverOSVersion: z.string().max(64).optional().describe("Registered Server OS Version."),
        serverRole: z.string().max(64).optional().describe("Registered Server serverRole."),
        storageSyncServiceUid: z.string().max(512).optional().describe("Registered Server storageSyncServiceUid."),
      })
      .strict()
      .optional()
      .describe("RegisteredServer Properties object."),
  })
  .strict();

const syncGroupBody: z.ZodType<SyncGroup> = z
  .object({
    id: z.string().max(2048).optional().describe("The id of the resource."),
    name: z.string().max(260).optional().describe("The name of the resource."),
    type: z.string().max(260).optional().describe("The type of the resource."),
    properties: z
      .object({
        syncGroupStatus: z.string().max(260).optional().describe("Sync group status."),
        uniqueId: z.string().max(512).optional().describe("Unique Id."),
      })
      .strict()
      .optional()
      .describe("SyncGroup Properties object."),
  })
  .strict();

const cloudEndpointBody: z.ZodType<CloudEndpoint> = z
  .object({
    id: z.string().max(2048).optional().describe("The id of the resource."),
    name: z.string().max(260).optional().describe("The name of the resource."),
    type: z.string().max(260).optional().describe("The type of the resource."),
    properties: z
      .object({
        backupEnabled: z.boolean().optional().describe("Backup Enabled."),
        friendlyName: z.string().max(260).optional().describe("Friendly Name."),
        lastWorkflowId: z.string().max(260).optional().describe("CloudEndpoint lastWorkflowId."),
        partnershipId: z.string().max(260).optional().describe("Partnership Id."),
        provisioningState: z.string().max(260).optional().describe("CloudEndpoint Provisioning State."),
        storageAccount: z.string().max(260).optional().describe("Storage Account name."),
        storageAccountKey: z.string().max(2048).optional().describe("Storage Account access key."),
        storageAccountResourceId: z.string().max(2048).optional().describe("Storage Account Resource Id."),
        storageAccountShareName: z.string().max(260).optional().describe("Storage Account Share name."),
        storageAccountTenantId: z.string().max(260).optional().describe("Storage Account Tenant Id."),
      })
      .strict()
      .optional()
      .describe("CloudEndpoint Properties object."),
  })
  .strict();

const serverEndpointBody: z.ZodType<ServerEndpoint> = z
  .object({
    id: z.string().max(2048).optional().describe("The id of the resource."),
    name: z.string().max(260).optional().describe("The name of the resource."),
    type: z.string().max(260).optional().describe("The type of the resource."),
    properties: z
      .object({
        byteProgress: z.number().int().optional().describe("Bytes in progress."),
        byteTotal: z.number().int().optional().describe("Bytes total."),
        cloudTiering: z.enum(["on", "off"]).optional().describe("Cloud tiering feature status."),
        currentProgressType: z
          .enum(["none", "initialize", "download", "upload", "recall"])
          .optional()
          .describe("Current progress type."),
        friendlyName: z.string().max(260).optional().describe("Friendly Name."),
        itemDownloadErrorCount: z.number().int().optional().describe("Item download error count."),
        itemProgressCount: z.number().int().optional().describe("Item Progress Count."),
        itemTotalCount: z.number().int().optional().describe("Item Total Count."),
        itemUploadErrorCount: z.number().int().optional().describe("Item Upload Error Count."),
        lastSyncSuccess: z.string().max(64).optional().describe("Last Sync Success."),
        lastWorkflowId: z.string().max(260).optional().describe("ServerEndpoint lastWorkflowId."),
        provisioningState: z.string().max(260).optional().describe("ServerEndpoint Provisioning State."),
        serverLocalPath: z.string().max(1024).optional().describe("Server folder used for data synchronization."),
        serverResourceId: z.string().max(2048).optional().describe("Arm resource identifier."),
        syncErrorContext: z.string().max(1024).optional().describe("Sync error context."),
        syncErrorDirection: z
          .enum(["none", "initialize", "download", "upload", "recall"])
          .optional()
          .describe("Sync error direction."),
        syncErrorState: z.string().max(1024).optional().describe("Sync Error State."),
        syncErrorStateTimestamp: z.string().max(64).optional().describe("Sync Error State Timestamp."),
        totalProgress: z.number().int().optional().describe("Total progress."),
        volumeFreeSpacePercent: z
          .number()
          .int()
          .min(0)
          .max(100)
          .optional()
          .describe("Level of free space to be maintained by Cloud Tiering if it is enabled."),
      })
      .strict()
      .optional()
      .describe("ServerEndpoint Properties object."),
  })
  .strict();

const backupRequestBody: z.ZodType<BackupRequest> = z
  .object({
    azureFileShare: z.string().max(1024).optional().describe("Azure File Share."),
  })
  .strict();

const restoreFileSpecSchema = z
  .object({
    isdir: z.boolean().optional().describe("Restore file spec isdir."),
    path: z.string().max(2048).optional().describe("Restore file spec path."),
  })
  .strict();

const postRestoreRequestBody: z.ZodType<PostRestoreRequest> = z
  .object({
    azureFileShareUri: z.string().max(2048).optional().describe("Post Restore Azure file share uri."),
    failedFileList: z.string().max(16384).optional().describe("Post Restore Azure failed file list."),
    partition: z.string().max(260).optional().describe("Post Restore partition."),
    replicaGroup: z.string().max(260).optional().describe("Post Restore replica group."),
    requestId: z.string().max(260).optional().describe("Post Restore request id."),
    restoreFileSpec: z
      .array(restoreFileSpecSchema)
      .max(1000)
      .optional()
      .describe("Post Restore restore file spec array."),
    sourceAzureFileShareUri: z.string().max(2048).optional().describe("Post Restore Azure source azure file share uri."),
    status: z.string().max(260).optional().describe("Post Restore Azure status."),
  })
  .strict();

const preRestoreRequestBody: z.ZodType<PreRestoreRequest> = z
  .object({
    azureFileShareUri: z.string().max(2048).optional().describe("Pre Restore Azure file share uri."),
    backupMetadataPropertyBag: z.string().max(16384).optional().describe("Pre Restore backup metadata property bag."),
    partition: z.string().max(260).optional().describe("Pre Restore partition."),
    pauseWaitForSyncDrainTimePeriodInSeconds: z
      .number()
      .int()
      .min(0)
      .max(86_400)
      .optional()
      .describe("Pre Restore pause wait for sync drain time period in seconds."),
    replicaGroup: z.string().max(260).optional().describe("Pre Restore replica group."),
    requestId: z.string().max(260).optional().describe("Pre Restore request id."),
    restoreFileSpec: z
      .array(restoreFileSpecSchema)
      .max(1000)
      .optional()
      .describe("Pre Restore restore file spec array."),
    sourceAzureFileShareUri: z.string().max(2048).optional().describe("Pre Restore Azure source azure file share uri."),
    status: z.string().max(260).optional().describe("Pre Restore Azure status."),
  })
  .strict();

const noParamsSchema = z.object({}).strict();
const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();
const resourceGroupKeySchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();
const serviceKeySchema = z.object(serviceKey).strict();
const syncGroupKeySchema = z.object(syncGroupKey).strict();
const cloudEndpointKeySchema = z.object(cloudEndpointKey).strict();
const serverEndpointKeySchema = z.object(serverEndpointKey).strict();
const registeredServerKeySchema = z.object({ ...serviceKey, serverId: serverIdSchema }).strict();
const workflowKeySchema = z.object({ ...serviceKey, workflowId: workflowIdSchema }).strict();

const createStorageSyncServiceSchema = z
  .object({ ...serviceKey, body: storageSyncServiceBody.describe("Storage Sync Service resource name.") })
  .strict();
const updateStorageSyncServiceSchema = z
  .object({ ...serviceKey, body: storageSyncServiceBody.describe("Storage Sync Service resource.") })
  .strict();
const createRegisteredServerSchema = z
  .object({
    ...serviceKey,
    serverId: serverIdSchema,
    body: registeredServerBody.describe("Body of Registered Server object."),
  })
  .strict();
const createSyncGroupSchema = z
  .object({ ...syncGroupKey, body: syncGroupBody.describe("Sync Group Body.") })
  .strict();
const createCloudEndpointSchema = z
  .object({ ...cloudEndpointKey, body: cloudEndpointBody.describe("Body of Cloud Endpoint resource.") })
  .strict();
const backupActionSchema = z
  .object({ ...cloudEndpointKey, body: backupRequestBody.describe("Body of Backup request.") })
  .strict();
const postRestoreSchema = z
  .object({ ...cloudEndpointKey, body: postRestoreRequestBody.describe("Body of Cloud Endpoint object.") })
  .strict();
const preRestoreSchema = z
  .object({ ...cloudEndpointKey, body: preRestoreRequestBody.describe("Body of Cloud Endpoint object.") })
  .strict();
const createServerEndpointSchema = z
  .object({ ...serverEndpointKey, body: serverEndpointBody.describe("Body of Server Endpoint object.") })
  .strict();
const updateServerEndpointSchema = z
  .object({
    ...serverEndpointKey,
    body: serverEndpointBody.describe("Any of the properties applicable in PUT request."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redact(raw);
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
  const bounded = boundedInput(input);
  if (bounded !== null) {
    return errorResult(new Error(bounded));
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
export function createMcpTools(client: StorageSyncClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Storage Sync Rest API operations.",
      method: "GET",
      path: OPERATIONS,
      operationId: "Operations_List",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, (): Promise<OperationEntityListResult> => client.listOperations()),
    },
    {
      name: "storage_sync_services_list_by_subscription",
      description: "Get a StorageSyncService list by subscription.",
      method: "GET",
      path: SUBSCRIPTION_SERVICES,
      operationId: "StorageSyncServices_ListBySubscription",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          (parsed): Promise<StorageSyncServiceArray> =>
            client.listStorageSyncServicesBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "storage_sync_services_list_by_resource_group",
      description: "Get a StorageSyncService list by Resource group name.",
      method: "GET",
      path: SERVICES,
      operationId: "StorageSyncServices_ListByResourceGroup",
      inputSchema: resourceGroupKeySchema,
      handler: (input) =>
        run(
          resourceGroupKeySchema,
          input,
          (parsed): Promise<StorageSyncServiceArray> =>
            client.listStorageSyncServicesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "storage_sync_services_delete",
      description: "Delete a given StorageSyncService.",
      method: "DELETE",
      path: SERVICE,
      operationId: "StorageSyncServices_Delete",
      inputSchema: serviceKeySchema,
      handler: (input) =>
        run(serviceKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteStorageSyncService(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.storageSyncServiceName
          );
          return null;
        }),
    },
    {
      name: "storage_sync_services_get",
      description: "Get a given StorageSyncService.",
      method: "GET",
      path: SERVICE,
      operationId: "StorageSyncServices_Get",
      inputSchema: serviceKeySchema,
      handler: (input) =>
        run(
          serviceKeySchema,
          input,
          (parsed): Promise<StorageSyncService> =>
            client.getStorageSyncService(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName
            )
        ),
    },
    {
      name: "storage_sync_services_update",
      description: "Patch a given StorageSyncService.",
      method: "PATCH",
      path: SERVICE,
      operationId: "StorageSyncServices_Update",
      inputSchema: updateStorageSyncServiceSchema,
      handler: (input) =>
        run(
          updateStorageSyncServiceSchema,
          input,
          (parsed): Promise<StorageSyncService> =>
            client.updateStorageSyncService(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.body
            )
        ),
    },
    {
      name: "storage_sync_services_create",
      description: "Create a new StorageSyncService.",
      method: "PUT",
      path: SERVICE,
      operationId: "StorageSyncServices_Create",
      inputSchema: createStorageSyncServiceSchema,
      handler: (input) =>
        run(
          createStorageSyncServiceSchema,
          input,
          (parsed): Promise<StorageSyncService> =>
            client.createStorageSyncService(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.body
            )
        ),
    },
    {
      name: "registered_servers_list_by_storage_sync_service",
      description: "Get a given registered server list.",
      method: "GET",
      path: REGISTERED_SERVERS,
      operationId: "RegisteredServers_ListByStorageSyncService",
      inputSchema: serviceKeySchema,
      handler: (input) =>
        run(
          serviceKeySchema,
          input,
          (parsed): Promise<RegisteredServerArray> =>
            client.listRegisteredServers(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName
            )
        ),
    },
    {
      name: "registered_servers_delete",
      description: "Delete the given registered server.",
      method: "DELETE",
      path: REGISTERED_SERVER,
      operationId: "RegisteredServers_Delete",
      inputSchema: registeredServerKeySchema,
      handler: (input) =>
        run(
          registeredServerKeySchema,
          input,
          (parsed): Promise<OperationResult<null>> =>
            client.deleteRegisteredServer(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.serverId
            )
        ),
    },
    {
      name: "registered_servers_get",
      description: "Get a given registered server.",
      method: "GET",
      path: REGISTERED_SERVER,
      operationId: "RegisteredServers_Get",
      inputSchema: registeredServerKeySchema,
      handler: (input) =>
        run(
          registeredServerKeySchema,
          input,
          (parsed): Promise<RegisteredServer> =>
            client.getRegisteredServer(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.serverId
            )
        ),
    },
    {
      name: "registered_servers_create",
      description: "Add a new registered server.",
      method: "PUT",
      path: REGISTERED_SERVER,
      operationId: "RegisteredServers_Create",
      inputSchema: createRegisteredServerSchema,
      handler: (input) =>
        run(
          createRegisteredServerSchema,
          input,
          (parsed): Promise<OperationResult<RegisteredServer>> =>
            client.createRegisteredServer(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.serverId,
              parsed.body
            )
        ),
    },
    {
      name: "sync_groups_list_by_storage_sync_service",
      description: "Get a SyncGroup List.",
      method: "GET",
      path: SYNC_GROUPS,
      operationId: "SyncGroups_ListByStorageSyncService",
      inputSchema: serviceKeySchema,
      handler: (input) =>
        run(
          serviceKeySchema,
          input,
          (parsed): Promise<SyncGroupArray> =>
            client.listSyncGroups(parsed.subscriptionId, parsed.resourceGroupName, parsed.storageSyncServiceName)
        ),
    },
    {
      name: "sync_groups_delete",
      description: "Delete a given SyncGroup.",
      method: "DELETE",
      path: SYNC_GROUP,
      operationId: "SyncGroups_Delete",
      inputSchema: syncGroupKeySchema,
      handler: (input) =>
        run(syncGroupKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteSyncGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.storageSyncServiceName,
            parsed.syncGroupName
          );
          return null;
        }),
    },
    {
      name: "sync_groups_get",
      description: "Get a given SyncGroup.",
      method: "GET",
      path: SYNC_GROUP,
      operationId: "SyncGroups_Get",
      inputSchema: syncGroupKeySchema,
      handler: (input) =>
        run(
          syncGroupKeySchema,
          input,
          (parsed): Promise<SyncGroup> =>
            client.getSyncGroup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.syncGroupName
            )
        ),
    },
    {
      name: "sync_groups_create",
      description: "Create a new SyncGroup.",
      method: "PUT",
      path: SYNC_GROUP,
      operationId: "SyncGroups_Create",
      inputSchema: createSyncGroupSchema,
      handler: (input) =>
        run(
          createSyncGroupSchema,
          input,
          (parsed): Promise<SyncGroup> =>
            client.createSyncGroup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.syncGroupName,
              parsed.body
            )
        ),
    },
    {
      name: "cloud_endpoints_list_by_sync_group",
      description: "Get a CloudEndpoint List.",
      method: "GET",
      path: CLOUD_ENDPOINTS,
      operationId: "CloudEndpoints_ListBySyncGroup",
      inputSchema: syncGroupKeySchema,
      handler: (input) =>
        run(
          syncGroupKeySchema,
          input,
          (parsed): Promise<CloudEndpointArray> =>
            client.listCloudEndpoints(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.syncGroupName
            )
        ),
    },
    {
      name: "cloud_endpoints_delete",
      description: "Delete a given CloudEndpoint.",
      method: "DELETE",
      path: CLOUD_ENDPOINT,
      operationId: "CloudEndpoints_Delete",
      inputSchema: cloudEndpointKeySchema,
      handler: (input) =>
        run(
          cloudEndpointKeySchema,
          input,
          (parsed): Promise<OperationResult<null>> =>
            client.deleteCloudEndpoint(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.syncGroupName,
              parsed.cloudEndpointName
            )
        ),
    },
    {
      name: "cloud_endpoints_get",
      description: "Get a given CloudEndpoint.",
      method: "GET",
      path: CLOUD_ENDPOINT,
      operationId: "CloudEndpoints_Get",
      inputSchema: cloudEndpointKeySchema,
      handler: (input) =>
        run(
          cloudEndpointKeySchema,
          input,
          (parsed): Promise<CloudEndpoint> =>
            client.getCloudEndpoint(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.syncGroupName,
              parsed.cloudEndpointName
            )
        ),
    },
    {
      name: "cloud_endpoints_create",
      description: "Create a new CloudEndpoint.",
      method: "PUT",
      path: CLOUD_ENDPOINT,
      operationId: "CloudEndpoints_Create",
      inputSchema: createCloudEndpointSchema,
      handler: (input) =>
        run(
          createCloudEndpointSchema,
          input,
          (parsed): Promise<OperationResult<CloudEndpoint>> =>
            client.createCloudEndpoint(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.syncGroupName,
              parsed.cloudEndpointName,
              parsed.body
            )
        ),
    },
    {
      name: "cloud_endpoints_post_backup",
      description: "Post Backup a given CloudEndpoint.",
      method: "POST",
      path: `${CLOUD_ENDPOINT}/postbackup`,
      operationId: "CloudEndpoints_PostBackup",
      inputSchema: backupActionSchema,
      handler: (input) =>
        run(
          backupActionSchema,
          input,
          (parsed): Promise<OperationResult<PostBackupResponse>> =>
            client.postBackup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.syncGroupName,
              parsed.cloudEndpointName,
              parsed.body
            )
        ),
    },
    {
      name: "cloud_endpoints_post_restore",
      description: "Post Restore a given CloudEndpoint.",
      method: "POST",
      path: `${CLOUD_ENDPOINT}/postrestore`,
      operationId: "CloudEndpoints_PostRestore",
      inputSchema: postRestoreSchema,
      handler: (input) =>
        run(
          postRestoreSchema,
          input,
          (parsed): Promise<OperationResult<null>> =>
            client.postRestore(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.syncGroupName,
              parsed.cloudEndpointName,
              parsed.body
            )
        ),
    },
    {
      name: "cloud_endpoints_pre_backup",
      description: "Pre Backup a given CloudEndpoint.",
      method: "POST",
      path: `${CLOUD_ENDPOINT}/prebackup`,
      operationId: "CloudEndpoints_PreBackup",
      inputSchema: backupActionSchema,
      handler: (input) =>
        run(
          backupActionSchema,
          input,
          (parsed): Promise<OperationResult<null>> =>
            client.preBackup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.syncGroupName,
              parsed.cloudEndpointName,
              parsed.body
            )
        ),
    },
    {
      name: "cloud_endpoints_pre_restore",
      description: "Pre Restore a given CloudEndpoint.",
      method: "POST",
      path: `${CLOUD_ENDPOINT}/prerestore`,
      operationId: "CloudEndpoints_PreRestore",
      inputSchema: preRestoreSchema,
      handler: (input) =>
        run(
          preRestoreSchema,
          input,
          (parsed): Promise<OperationResult<null>> =>
            client.preRestore(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.syncGroupName,
              parsed.cloudEndpointName,
              parsed.body
            )
        ),
    },
    {
      name: "cloud_endpoints_restore_heartbeat",
      description: "Restore Heartbeat a given CloudEndpoint.",
      method: "POST",
      path: `${CLOUD_ENDPOINT}/restoreheartbeat`,
      operationId: "CloudEndpoints_RestoreHeatbeat",
      inputSchema: cloudEndpointKeySchema,
      handler: (input) =>
        run(cloudEndpointKeySchema, input, async (parsed): Promise<null> => {
          await client.restoreHeartbeat(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.storageSyncServiceName,
            parsed.syncGroupName,
            parsed.cloudEndpointName
          );
          return null;
        }),
    },
    {
      name: "server_endpoints_list_by_sync_group",
      description: "Get a ServerEndpoint list.",
      method: "GET",
      path: SERVER_ENDPOINTS,
      operationId: "ServerEndpoints_ListBySyncGroup",
      inputSchema: syncGroupKeySchema,
      handler: (input) =>
        run(
          syncGroupKeySchema,
          input,
          (parsed): Promise<ServerEndpointArray> =>
            client.listServerEndpoints(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.syncGroupName
            )
        ),
    },
    {
      name: "server_endpoints_delete",
      description: "Delete a given ServerEndpoint.",
      method: "DELETE",
      path: SERVER_ENDPOINT,
      operationId: "ServerEndpoints_Delete",
      inputSchema: serverEndpointKeySchema,
      handler: (input) =>
        run(
          serverEndpointKeySchema,
          input,
          (parsed): Promise<OperationResult<null>> =>
            client.deleteServerEndpoint(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.syncGroupName,
              parsed.serverEndpointName
            )
        ),
    },
    {
      name: "server_endpoints_get",
      description: "Get a ServerEndpoint.",
      method: "GET",
      path: SERVER_ENDPOINT,
      operationId: "ServerEndpoints_Get",
      inputSchema: serverEndpointKeySchema,
      handler: (input) =>
        run(
          serverEndpointKeySchema,
          input,
          (parsed): Promise<ServerEndpoint> =>
            client.getServerEndpoint(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.syncGroupName,
              parsed.serverEndpointName
            )
        ),
    },
    {
      name: "server_endpoints_update",
      description: "Patch a given ServerEndpoint.",
      method: "PATCH",
      path: SERVER_ENDPOINT,
      operationId: "ServerEndpoints_Update",
      inputSchema: updateServerEndpointSchema,
      handler: (input) =>
        run(
          updateServerEndpointSchema,
          input,
          (parsed): Promise<OperationResult<ServerEndpoint>> =>
            client.updateServerEndpoint(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.syncGroupName,
              parsed.serverEndpointName,
              parsed.body
            )
        ),
    },
    {
      name: "server_endpoints_create",
      description: "Create a new ServerEndpoint.",
      method: "PUT",
      path: SERVER_ENDPOINT,
      operationId: "ServerEndpoints_Create",
      inputSchema: createServerEndpointSchema,
      handler: (input) =>
        run(
          createServerEndpointSchema,
          input,
          (parsed): Promise<OperationResult<ServerEndpoint>> =>
            client.createServerEndpoint(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.syncGroupName,
              parsed.serverEndpointName,
              parsed.body
            )
        ),
    },
    {
      name: "server_endpoints_recall",
      description: "Recall a server endpoint.",
      method: "POST",
      path: `${SERVER_ENDPOINT}/recallAction`,
      operationId: "ServerEndpoints_Recall",
      inputSchema: serverEndpointKeySchema,
      handler: (input) =>
        run(
          serverEndpointKeySchema,
          input,
          (parsed): Promise<OperationResult<null>> =>
            client.recallServerEndpoint(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.syncGroupName,
              parsed.serverEndpointName
            )
        ),
    },
    {
      name: "workflows_get",
      description: "Get Workflows resource.",
      method: "GET",
      path: WORKFLOW,
      operationId: "Workflows_Get",
      inputSchema: workflowKeySchema,
      handler: (input) =>
        run(
          workflowKeySchema,
          input,
          (parsed): Promise<Workflow> =>
            client.getWorkflow(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.storageSyncServiceName,
              parsed.workflowId
            )
        ),
    },
    {
      name: "workflows_abort",
      description: "Abort the given workflow.",
      method: "POST",
      path: `${WORKFLOW}/abort`,
      operationId: "Workflows_Abort",
      inputSchema: workflowKeySchema,
      handler: (input) =>
        run(workflowKeySchema, input, async (parsed): Promise<null> => {
          await client.abortWorkflow(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.storageSyncServiceName,
            parsed.workflowId
          );
          return null;
        }),
    },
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
