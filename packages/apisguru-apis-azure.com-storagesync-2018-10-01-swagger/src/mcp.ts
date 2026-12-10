import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of Microsoft Storage Sync. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storagesync-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

/* ------------------------------------------------------------------ */
/* Shared Zod field schemas                                            */
/* ------------------------------------------------------------------ */

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for this operation (defaults to 2018-10-01)");

const subscriptionId = z.string().min(1).describe("The ID of the target subscription");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the resource group. The name is case insensitive");
const storageSyncServiceName = z.string().min(1).describe("Name of Storage Sync Service resource");
const serverId = z.string().min(1).describe("GUID identifying the on-premises server");
const syncGroupName = z.string().min(1).describe("Name of Sync Group resource");
const cloudEndpointName = z.string().min(1).describe("Name of Cloud Endpoint object");
const serverEndpointName = z.string().min(1).describe("Name of Server Endpoint object");
const workflowId = z.string().min(1).describe("Workflow Id");
const locationName = z.string().min(1).describe("The desired region for the name check");

const subscriptionFields = { subscriptionId, apiVersion };
const resourceGroupFields = { subscriptionId, resourceGroupName, apiVersion };
const serviceFields = { subscriptionId, resourceGroupName, storageSyncServiceName, apiVersion };
const registeredServerFields = { ...serviceFields, serverId };
const syncGroupFields = { ...serviceFields, syncGroupName };
const cloudEndpointFields = { ...syncGroupFields, cloudEndpointName };
const serverEndpointFields = { ...syncGroupFields, serverEndpointName };
const workflowFields = { ...serviceFields, workflowId };

const jsonObject = z.record(z.unknown());
const stringMap = z.record(z.string());

const restoreFields = {
  azureFileShareUri: z.string().optional(),
  partition: z.string().optional(),
  replicaGroup: z.string().optional(),
  requestId: z.string().optional(),
  restoreFileSpec: z
    .array(z.object({ path: z.string().optional(), isdir: z.boolean().optional() }).strict())
    .optional(),
  sourceAzureFileShareUri: z.string().optional(),
  status: z.string().optional(),
};

/* ------------------------------------------------------------------ */
/* Result helpers                                                      */
/* ------------------------------------------------------------------ */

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

/* ------------------------------------------------------------------ */
/* Tool factory                                                        */
/* ------------------------------------------------------------------ */

interface ToolConfig<Schema extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(client: OrchidClient, cfg: ToolConfig<Schema>): McpTool<Schema> {
  return {
    name: cfg.name,
    description: cfg.description,
    method: cfg.method,
    path: cfg.path,
    operationId: cfg.operationId,
    inputSchema: cfg.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: z.infer<Schema>;
      try {
        parsed = cfg.inputSchema.parse(input);
      } catch (error) {
        return errorResult(error);
      }
      try {
        return textResult(await cfg.execute(client, parsed));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* Path templates                                                      */
/* ------------------------------------------------------------------ */

const P_OPERATIONS = "/providers/Microsoft.StorageSync/operations";
const P_CHECK_NAME_AVAILABILITY =
  "/subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/locations/{locationName}/checkNameAvailability";
const P_SERVICES_BY_SUBSCRIPTION =
  "/subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices";
const P_SERVICES_BY_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices";
const P_STORAGE_SYNC_SERVICE = `${P_SERVICES_BY_RESOURCE_GROUP}/{storageSyncServiceName}`;
const P_REGISTERED_SERVERS = `${P_STORAGE_SYNC_SERVICE}/registeredServers`;
const P_REGISTERED_SERVER = `${P_REGISTERED_SERVERS}/{serverId}`;
const P_SYNC_GROUPS = `${P_STORAGE_SYNC_SERVICE}/syncGroups`;
const P_SYNC_GROUP = `${P_SYNC_GROUPS}/{syncGroupName}`;
const P_CLOUD_ENDPOINTS = `${P_SYNC_GROUP}/cloudEndpoints`;
const P_CLOUD_ENDPOINT = `${P_CLOUD_ENDPOINTS}/{cloudEndpointName}`;
const P_SERVER_ENDPOINTS = `${P_SYNC_GROUP}/serverEndpoints`;
const P_SERVER_ENDPOINT = `${P_SERVER_ENDPOINTS}/{serverEndpointName}`;
const P_WORKFLOWS = `${P_STORAGE_SYNC_SERVICE}/workflows`;
const P_WORKFLOW = `${P_WORKFLOWS}/{workflowId}`;

/* ------------------------------------------------------------------ */
/* Tool catalogue                                                      */
/* ------------------------------------------------------------------ */

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [
    defineTool(client, {
      name: "operations_list",
      description: "Lists all of the available Storage Sync REST API operations.",
      method: "GET",
      path: P_OPERATIONS,
      operationId: "Operations_List",
      inputSchema: z.object({ apiVersion }).strict(),
      execute: (c, input) => c.operationsList({ apiVersion: input.apiVersion }),
    }),
    defineTool(client, {
      name: "storage_sync_services_check_name_availability",
      description: "Checks whether the given namespace name is available for a Storage Sync service.",
      method: "POST",
      path: P_CHECK_NAME_AVAILABILITY,
      operationId: "StorageSyncServices_CheckNameAvailability",
      inputSchema: z
        .object({
          subscriptionId,
          locationName,
          apiVersion,
          body: z
            .object({
              name: z.string().min(1),
              type: z.literal("Microsoft.StorageSync/storageSyncServices"),
            })
            .strict(),
        })
        .strict(),
      execute: (c, input) =>
        c.storageSyncServicesCheckNameAvailability(
          { subscriptionId: input.subscriptionId, locationName: input.locationName, apiVersion: input.apiVersion },
          input.body
        ),
    }),
    defineTool(client, {
      name: "storage_sync_services_list_by_subscription",
      description: "Gets a StorageSyncService list by subscription.",
      method: "GET",
      path: P_SERVICES_BY_SUBSCRIPTION,
      operationId: "StorageSyncServices_ListBySubscription",
      inputSchema: z.object(subscriptionFields).strict(),
      execute: (c, input) =>
        c.storageSyncServicesListBySubscription({
          subscriptionId: input.subscriptionId,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "storage_sync_services_list_by_resource_group",
      description: "Gets a StorageSyncService list by resource group name.",
      method: "GET",
      path: P_SERVICES_BY_RESOURCE_GROUP,
      operationId: "StorageSyncServices_ListByResourceGroup",
      inputSchema: z.object(resourceGroupFields).strict(),
      execute: (c, input) =>
        c.storageSyncServicesListByResourceGroup({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "storage_sync_services_delete",
      description: "Deletes a given StorageSyncService.",
      method: "DELETE",
      path: P_STORAGE_SYNC_SERVICE,
      operationId: "StorageSyncServices_Delete",
      inputSchema: z.object(serviceFields).strict(),
      execute: (c, input) =>
        c.storageSyncServicesDelete({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          storageSyncServiceName: input.storageSyncServiceName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "storage_sync_services_get",
      description: "Gets a given StorageSyncService.",
      method: "GET",
      path: P_STORAGE_SYNC_SERVICE,
      operationId: "StorageSyncServices_Get",
      inputSchema: z.object(serviceFields).strict(),
      execute: (c, input) =>
        c.storageSyncServicesGet({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          storageSyncServiceName: input.storageSyncServiceName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "storage_sync_services_update",
      description: "Patches a given StorageSyncService.",
      method: "PATCH",
      path: P_STORAGE_SYNC_SERVICE,
      operationId: "StorageSyncServices_Update",
      inputSchema: z
        .object({
          ...serviceFields,
          body: z.object({ tags: stringMap.optional(), properties: jsonObject.optional() }).strict().optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.storageSyncServicesUpdate(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            storageSyncServiceName: input.storageSyncServiceName,
            apiVersion: input.apiVersion,
          },
          input.body ?? {}
        ),
    }),
    defineTool(client, {
      name: "storage_sync_services_create",
      description: "Creates a new StorageSyncService.",
      method: "PUT",
      path: P_STORAGE_SYNC_SERVICE,
      operationId: "StorageSyncServices_Create",
      inputSchema: z
        .object({
          ...serviceFields,
          body: z
            .object({
              location: z.string().min(1),
              tags: stringMap.optional(),
              properties: jsonObject.optional(),
            })
            .strict(),
        })
        .strict(),
      execute: (c, input) =>
        c.storageSyncServicesCreate(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            storageSyncServiceName: input.storageSyncServiceName,
            apiVersion: input.apiVersion,
          },
          input.body
        ),
    }),
    defineTool(client, {
      name: "registered_servers_list_by_storage_sync_service",
      description: "Gets a given registered server list.",
      method: "GET",
      path: P_REGISTERED_SERVERS,
      operationId: "RegisteredServers_ListByStorageSyncService",
      inputSchema: z.object(serviceFields).strict(),
      execute: (c, input) =>
        c.registeredServersListByStorageSyncService({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          storageSyncServiceName: input.storageSyncServiceName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "registered_servers_delete",
      description: "Deletes the given registered server.",
      method: "DELETE",
      path: P_REGISTERED_SERVER,
      operationId: "RegisteredServers_Delete",
      inputSchema: z.object(registeredServerFields).strict(),
      execute: (c, input) =>
        c.registeredServersDelete({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          storageSyncServiceName: input.storageSyncServiceName,
          serverId: input.serverId,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "registered_servers_get",
      description: "Gets a given registered server.",
      method: "GET",
      path: P_REGISTERED_SERVER,
      operationId: "RegisteredServers_Get",
      inputSchema: z.object(registeredServerFields).strict(),
      execute: (c, input) =>
        c.registeredServersGet({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          storageSyncServiceName: input.storageSyncServiceName,
          serverId: input.serverId,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "registered_servers_create",
      description: "Adds a new registered server.",
      method: "PUT",
      path: P_REGISTERED_SERVER,
      operationId: "RegisteredServers_Create",
      inputSchema: z
        .object({
          ...registeredServerFields,
          body: z.object({ properties: jsonObject.optional() }).strict().optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.registeredServersCreate(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            storageSyncServiceName: input.storageSyncServiceName,
            serverId: input.serverId,
            apiVersion: input.apiVersion,
          },
          input.body ?? {}
        ),
    }),
    defineTool(client, {
      name: "registered_servers_trigger_rollover",
      description: "Triggers server certificate rollover.",
      method: "POST",
      path: `${P_REGISTERED_SERVER}/triggerRollover`,
      operationId: "RegisteredServers_triggerRollover",
      inputSchema: z
        .object({
          ...registeredServerFields,
          body: z.object({ serverCertificate: z.string().optional() }).strict().optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.registeredServersTriggerRollover(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            storageSyncServiceName: input.storageSyncServiceName,
            serverId: input.serverId,
            apiVersion: input.apiVersion,
          },
          input.body ?? {}
        ),
    }),
    defineTool(client, {
      name: "sync_groups_list_by_storage_sync_service",
      description: "Gets a SyncGroup list.",
      method: "GET",
      path: P_SYNC_GROUPS,
      operationId: "SyncGroups_ListByStorageSyncService",
      inputSchema: z.object(serviceFields).strict(),
      execute: (c, input) =>
        c.syncGroupsListByStorageSyncService({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          storageSyncServiceName: input.storageSyncServiceName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "sync_groups_delete",
      description: "Deletes a given SyncGroup.",
      method: "DELETE",
      path: P_SYNC_GROUP,
      operationId: "SyncGroups_Delete",
      inputSchema: z.object(syncGroupFields).strict(),
      execute: (c, input) =>
        c.syncGroupsDelete({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          storageSyncServiceName: input.storageSyncServiceName,
          syncGroupName: input.syncGroupName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "sync_groups_get",
      description: "Gets a given SyncGroup.",
      method: "GET",
      path: P_SYNC_GROUP,
      operationId: "SyncGroups_Get",
      inputSchema: z.object(syncGroupFields).strict(),
      execute: (c, input) =>
        c.syncGroupsGet({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          storageSyncServiceName: input.storageSyncServiceName,
          syncGroupName: input.syncGroupName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "sync_groups_create",
      description: "Creates a new SyncGroup.",
      method: "PUT",
      path: P_SYNC_GROUP,
      operationId: "SyncGroups_Create",
      inputSchema: z
        .object({
          ...syncGroupFields,
          body: z.object({ properties: jsonObject.optional() }).strict().optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.syncGroupsCreate(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            storageSyncServiceName: input.storageSyncServiceName,
            syncGroupName: input.syncGroupName,
            apiVersion: input.apiVersion,
          },
          input.body ?? {}
        ),
    }),
    defineTool(client, {
      name: "cloud_endpoints_list_by_sync_group",
      description: "Gets a CloudEndpoint list.",
      method: "GET",
      path: P_CLOUD_ENDPOINTS,
      operationId: "CloudEndpoints_ListBySyncGroup",
      inputSchema: z.object(syncGroupFields).strict(),
      execute: (c, input) =>
        c.cloudEndpointsListBySyncGroup({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          storageSyncServiceName: input.storageSyncServiceName,
          syncGroupName: input.syncGroupName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "cloud_endpoints_delete",
      description: "Deletes a given CloudEndpoint.",
      method: "DELETE",
      path: P_CLOUD_ENDPOINT,
      operationId: "CloudEndpoints_Delete",
      inputSchema: z.object(cloudEndpointFields).strict(),
      execute: (c, input) =>
        c.cloudEndpointsDelete({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          storageSyncServiceName: input.storageSyncServiceName,
          syncGroupName: input.syncGroupName,
          cloudEndpointName: input.cloudEndpointName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "cloud_endpoints_get",
      description: "Gets a given CloudEndpoint.",
      method: "GET",
      path: P_CLOUD_ENDPOINT,
      operationId: "CloudEndpoints_Get",
      inputSchema: z.object(cloudEndpointFields).strict(),
      execute: (c, input) =>
        c.cloudEndpointsGet({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          storageSyncServiceName: input.storageSyncServiceName,
          syncGroupName: input.syncGroupName,
          cloudEndpointName: input.cloudEndpointName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "cloud_endpoints_create",
      description: "Creates a new CloudEndpoint.",
      method: "PUT",
      path: P_CLOUD_ENDPOINT,
      operationId: "CloudEndpoints_Create",
      inputSchema: z
        .object({
          ...cloudEndpointFields,
          body: z
            .object({
              properties: z
                .object({
                  storageAccountResourceId: z.string().optional(),
                  storageAccountShareName: z.string().optional(),
                  storageAccountTenantId: z.string().optional(),
                })
                .strict()
                .optional(),
            })
            .strict()
            .optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.cloudEndpointsCreate(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            storageSyncServiceName: input.storageSyncServiceName,
            syncGroupName: input.syncGroupName,
            cloudEndpointName: input.cloudEndpointName,
            apiVersion: input.apiVersion,
          },
          input.body ?? {}
        ),
    }),
    defineTool(client, {
      name: "cloud_endpoints_post_backup",
      description: "Post Backup a given CloudEndpoint.",
      method: "POST",
      path: `${P_CLOUD_ENDPOINT}/postbackup`,
      operationId: "CloudEndpoints_PostBackup",
      inputSchema: z
        .object({
          ...cloudEndpointFields,
          body: z.object({ azureFileShare: z.string().optional() }).strict().optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.cloudEndpointsPostBackup(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            storageSyncServiceName: input.storageSyncServiceName,
            syncGroupName: input.syncGroupName,
            cloudEndpointName: input.cloudEndpointName,
            apiVersion: input.apiVersion,
          },
          input.body ?? {}
        ),
    }),
    defineTool(client, {
      name: "cloud_endpoints_post_restore",
      description: "Post Restore a given CloudEndpoint.",
      method: "POST",
      path: `${P_CLOUD_ENDPOINT}/postrestore`,
      operationId: "CloudEndpoints_PostRestore",
      inputSchema: z
        .object({
          ...cloudEndpointFields,
          body: z
            .object({ ...restoreFields, failedFileList: z.string().optional() })
            .strict()
            .optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.cloudEndpointsPostRestore(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            storageSyncServiceName: input.storageSyncServiceName,
            syncGroupName: input.syncGroupName,
            cloudEndpointName: input.cloudEndpointName,
            apiVersion: input.apiVersion,
          },
          input.body ?? {}
        ),
    }),
    defineTool(client, {
      name: "cloud_endpoints_pre_backup",
      description: "Pre Backup a given CloudEndpoint.",
      method: "POST",
      path: `${P_CLOUD_ENDPOINT}/prebackup`,
      operationId: "CloudEndpoints_PreBackup",
      inputSchema: z
        .object({
          ...cloudEndpointFields,
          body: z.object({ azureFileShare: z.string().optional() }).strict().optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.cloudEndpointsPreBackup(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            storageSyncServiceName: input.storageSyncServiceName,
            syncGroupName: input.syncGroupName,
            cloudEndpointName: input.cloudEndpointName,
            apiVersion: input.apiVersion,
          },
          input.body ?? {}
        ),
    }),
    defineTool(client, {
      name: "cloud_endpoints_pre_restore",
      description: "Pre Restore a given CloudEndpoint.",
      method: "POST",
      path: `${P_CLOUD_ENDPOINT}/prerestore`,
      operationId: "CloudEndpoints_PreRestore",
      inputSchema: z
        .object({
          ...cloudEndpointFields,
          body: z
            .object({
              ...restoreFields,
              backupMetadataPropertyBag: z.string().optional(),
              pauseWaitForSyncDrainTimePeriodInSeconds: z.number().int().optional(),
            })
            .strict()
            .optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.cloudEndpointsPreRestore(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            storageSyncServiceName: input.storageSyncServiceName,
            syncGroupName: input.syncGroupName,
            cloudEndpointName: input.cloudEndpointName,
            apiVersion: input.apiVersion,
          },
          input.body ?? {}
        ),
    }),
    defineTool(client, {
      name: "cloud_endpoints_restore_heartbeat",
      description: "Restore Heartbeat a given CloudEndpoint.",
      method: "POST",
      path: `${P_CLOUD_ENDPOINT}/restoreheartbeat`,
      operationId: "CloudEndpoints_restoreheartbeat",
      inputSchema: z.object(cloudEndpointFields).strict(),
      execute: (c, input) =>
        c.cloudEndpointsRestoreHeartbeat({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          storageSyncServiceName: input.storageSyncServiceName,
          syncGroupName: input.syncGroupName,
          cloudEndpointName: input.cloudEndpointName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "server_endpoints_list_by_sync_group",
      description: "Gets a ServerEndpoint list.",
      method: "GET",
      path: P_SERVER_ENDPOINTS,
      operationId: "ServerEndpoints_ListBySyncGroup",
      inputSchema: z.object(syncGroupFields).strict(),
      execute: (c, input) =>
        c.serverEndpointsListBySyncGroup({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          storageSyncServiceName: input.storageSyncServiceName,
          syncGroupName: input.syncGroupName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "server_endpoints_delete",
      description: "Deletes a given ServerEndpoint.",
      method: "DELETE",
      path: P_SERVER_ENDPOINT,
      operationId: "ServerEndpoints_Delete",
      inputSchema: z.object(serverEndpointFields).strict(),
      execute: (c, input) =>
        c.serverEndpointsDelete({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          storageSyncServiceName: input.storageSyncServiceName,
          syncGroupName: input.syncGroupName,
          serverEndpointName: input.serverEndpointName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "server_endpoints_get",
      description: "Gets a ServerEndpoint.",
      method: "GET",
      path: P_SERVER_ENDPOINT,
      operationId: "ServerEndpoints_Get",
      inputSchema: z.object(serverEndpointFields).strict(),
      execute: (c, input) =>
        c.serverEndpointsGet({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          storageSyncServiceName: input.storageSyncServiceName,
          syncGroupName: input.syncGroupName,
          serverEndpointName: input.serverEndpointName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "server_endpoints_update",
      description: "Patches a given ServerEndpoint.",
      method: "PATCH",
      path: P_SERVER_ENDPOINT,
      operationId: "ServerEndpoints_Update",
      inputSchema: z
        .object({
          ...serverEndpointFields,
          body: z
            .object({
              properties: z
                .object({
                  cloudTiering: z.enum(["on", "off"]).optional(),
                  offlineDataTransfer: z.enum(["on", "off"]).optional(),
                  offlineDataTransferShareName: z.string().optional(),
                  tierFilesOlderThanDays: z.number().int().min(0).optional(),
                  volumeFreeSpacePercent: z.number().int().min(0).max(100).optional(),
                })
                .strict()
                .optional(),
            })
            .strict()
            .optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.serverEndpointsUpdate(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            storageSyncServiceName: input.storageSyncServiceName,
            syncGroupName: input.syncGroupName,
            serverEndpointName: input.serverEndpointName,
            apiVersion: input.apiVersion,
          },
          input.body ?? {}
        ),
    }),
    defineTool(client, {
      name: "server_endpoints_create",
      description: "Creates a new ServerEndpoint.",
      method: "PUT",
      path: P_SERVER_ENDPOINT,
      operationId: "ServerEndpoints_Create",
      inputSchema: z
        .object({
          ...serverEndpointFields,
          body: z
            .object({
              properties: z
                .object({
                  cloudTiering: z.enum(["on", "off"]).optional(),
                  friendlyName: z.string().optional(),
                  offlineDataTransfer: z.enum(["on", "off"]).optional(),
                  offlineDataTransferShareName: z.string().optional(),
                  serverLocalPath: z.string().optional(),
                  serverResourceId: z.string().optional(),
                  tierFilesOlderThanDays: z.number().int().min(0).optional(),
                  volumeFreeSpacePercent: z.number().int().min(0).max(100).optional(),
                })
                .strict()
                .optional(),
            })
            .strict()
            .optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.serverEndpointsCreate(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            storageSyncServiceName: input.storageSyncServiceName,
            syncGroupName: input.syncGroupName,
            serverEndpointName: input.serverEndpointName,
            apiVersion: input.apiVersion,
          },
          input.body ?? {}
        ),
    }),
    defineTool(client, {
      name: "server_endpoints_recall_action",
      description: "Recalls a server endpoint.",
      method: "POST",
      path: `${P_SERVER_ENDPOINT}/recallAction`,
      operationId: "ServerEndpoints_recallAction",
      inputSchema: z
        .object({
          ...serverEndpointFields,
          body: z
            .object({ pattern: z.string().optional(), recallPath: z.string().optional() })
            .strict()
            .optional(),
        })
        .strict(),
      execute: (c, input) =>
        c.serverEndpointsRecallAction(
          {
            subscriptionId: input.subscriptionId,
            resourceGroupName: input.resourceGroupName,
            storageSyncServiceName: input.storageSyncServiceName,
            syncGroupName: input.syncGroupName,
            serverEndpointName: input.serverEndpointName,
            apiVersion: input.apiVersion,
          },
          input.body ?? {}
        ),
    }),
    defineTool(client, {
      name: "workflows_list_by_storage_sync_service",
      description: "Gets a Workflow List.",
      method: "GET",
      path: P_WORKFLOWS,
      operationId: "Workflows_ListByStorageSyncService",
      inputSchema: z.object(serviceFields).strict(),
      execute: (c, input) =>
        c.workflowsListByStorageSyncService({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          storageSyncServiceName: input.storageSyncServiceName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "workflows_get",
      description: "Gets a Workflow resource.",
      method: "GET",
      path: P_WORKFLOW,
      operationId: "Workflows_Get",
      inputSchema: z.object(workflowFields).strict(),
      execute: (c, input) =>
        c.workflowsGet({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          storageSyncServiceName: input.storageSyncServiceName,
          workflowId: input.workflowId,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool(client, {
      name: "workflows_abort",
      description: "Aborts the given workflow.",
      method: "POST",
      path: `${P_WORKFLOW}/abort`,
      operationId: "Workflows_Abort",
      inputSchema: z.object(workflowFields).strict(),
      execute: (c, input) =>
        c.workflowsAbort({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          storageSyncServiceName: input.storageSyncServiceName,
          workflowId: input.workflowId,
          apiVersion: input.apiVersion,
        }),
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

export type { ClientOptions };
