import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import {
  MAX_JSON_LENGTH,
  MAX_PARAM_LENGTH,
  sanitizeJsonBody,
} from "./security";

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

/** Semantic MCP server exposing every operation of the Storage Sync API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storagesync-2018-04-02-swagger";
const SERVER_VERSION = "0.0.1";

/** Root of every Storage Sync management resource. */
const BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}";
const SYNC_GROUP = `${BASE}/syncGroups/{syncGroupName}`;
const CLOUD_ENDPOINT = `${SYNC_GROUP}/cloudEndpoints/{cloudEndpointName}`;
const SERVER_ENDPOINT = `${SYNC_GROUP}/serverEndpoints/{serverEndpointName}`;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const TRAVERSAL = /\.\.|%2e|%2f|%5c|%00/i;

/**
 * Bounded identifier schema: rejects control characters, path traversal and
 * oversized values before they ever reach the SDK (ReDoS-safe regexes only).
 */
function identifier(description: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_PARAM_LENGTH)
    .refine((value) => !CONTROL_CHARS.test(value), "control characters are not allowed")
    .refine((value) => !TRAVERSAL.test(value), "path traversal is not allowed")
    .describe(description);
}

const subscriptionShape = {
  subscriptionId: identifier("The ID of the target subscription."),
};

const resourceGroupShape = {
  ...subscriptionShape,
  resourceGroupName: identifier("The name of the resource group. The name is case insensitive."),
};

const serviceShape = {
  ...resourceGroupShape,
  storageSyncServiceName: identifier("Name of Storage Sync Service resource."),
};

const registeredServerShape = {
  ...serviceShape,
  serverId: identifier("GUID identifying the on-premises server."),
};

const syncGroupShape = {
  ...serviceShape,
  syncGroupName: identifier("Name of Sync Group resource."),
};

const cloudEndpointShape = {
  ...syncGroupShape,
  cloudEndpointName: identifier("Name of Cloud Endpoint object."),
};

const serverEndpointShape = {
  ...syncGroupShape,
  serverEndpointName: identifier("Name of Server Endpoint object."),
};

const workflowShape = {
  ...serviceShape,
  workflowId: identifier("Workflow Id."),
};

/**
 * JSON body schema: bounded serialized size, bounded nesting depth, bounded
 * string length and prototype-pollution-safe keys (via `sanitizeJsonBody`).
 */
const bodySchema = z
  .record(z.unknown())
  .superRefine((value, ctx) => {
    try {
      sanitizeJsonBody(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Invalid JSON body",
      });
    }
  })
  .describe("JSON request body as defined by the OpenAPI operation.");

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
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

function inputSize(input: unknown): number {
  try {
    const serialized = JSON.stringify(input);
    return typeof serialized === "string" ? serialized.length : 0;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  if (inputSize(input) > MAX_JSON_LENGTH) {
    return errorResult(new Error("MCP tool input too large"));
  }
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

interface ToolConfig<Shape extends z.ZodRawShape> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly shape: Shape;
  readonly call: (client: OrchidClient, input: z.infer<z.ZodObject<Shape>>) => Promise<unknown>;
}

function makeTool<Shape extends z.ZodRawShape>(
  client: OrchidClient,
  config: ToolConfig<Shape>
): McpTool<z.ZodObject<Shape>> {
  const schema = z.object(config.shape).strict();
  return {
    name: config.name,
    description: config.description,
    method: config.method.toUpperCase(),
    path: config.path,
    operationId: config.operationId,
    inputSchema: schema,
    handler: (input) => run(schema, input, (parsed) => config.call(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool(client, {
      name: "operations_list",
      description:
        "Lists all of the available Storage Sync REST API operations (GET /providers/Microsoft.StorageSync/operations).",
      method: "GET",
      path: "/providers/Microsoft.StorageSync/operations",
      operationId: "Operations_List",
      shape: {},
      call: (sdk) => sdk.operationsList(),
    }),
    makeTool(client, {
      name: "storage_sync_services_check_name_availability",
      description:
        "Checks whether the given Storage Sync Service namespace name is available in a region.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/locations/{locationName}/checkNameAvailability",
      operationId: "StorageSyncServices_CheckNameAvailability",
      shape: {
        ...subscriptionShape,
        locationName: identifier("The desired region for the name check."),
        body: bodySchema,
      },
      call: (sdk, input) => sdk.storageSyncServices_CheckNameAvailability(input, input.body),
    }),
    makeTool(client, {
      name: "storage_sync_services_list_by_subscription",
      description: "Gets the Storage Sync Services registered in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices",
      operationId: "StorageSyncServices_ListBySubscription",
      shape: { ...subscriptionShape },
      call: (sdk, input) => sdk.storageSyncServices_ListBySubscription(input),
    }),
    makeTool(client, {
      name: "storage_sync_services_list_by_resource_group",
      description: "Gets the Storage Sync Services registered in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices",
      operationId: "StorageSyncServices_ListByResourceGroup",
      shape: { ...resourceGroupShape },
      call: (sdk, input) => sdk.storageSyncServices_ListByResourceGroup(input),
    }),
    makeTool(client, {
      name: "storage_sync_services_delete",
      description: "Deletes a given Storage Sync Service.",
      method: "DELETE",
      path: BASE,
      operationId: "StorageSyncServices_Delete",
      shape: { ...serviceShape },
      call: (sdk, input) => sdk.storageSyncServices_Delete(input),
    }),
    makeTool(client, {
      name: "storage_sync_services_get",
      description: "Gets a given Storage Sync Service.",
      method: "GET",
      path: BASE,
      operationId: "StorageSyncServices_Get",
      shape: { ...serviceShape },
      call: (sdk, input) => sdk.storageSyncServices_Get(input),
    }),
    makeTool(client, {
      name: "storage_sync_services_update",
      description: "Patches the tags and properties of a given Storage Sync Service.",
      method: "PATCH",
      path: BASE,
      operationId: "StorageSyncServices_Update",
      shape: { ...serviceShape, body: bodySchema.optional() },
      call: (sdk, input) => sdk.storageSyncServices_Update(input, input.body ?? {}),
    }),
    makeTool(client, {
      name: "storage_sync_services_create",
      description: "Creates a new Storage Sync Service.",
      method: "PUT",
      path: BASE,
      operationId: "StorageSyncServices_Create",
      shape: { ...serviceShape, body: bodySchema },
      call: (sdk, input) => sdk.storageSyncServices_Create(input, input.body),
    }),
    makeTool(client, {
      name: "registered_servers_list_by_storage_sync_service",
      description: "Lists the registered servers of a Storage Sync Service.",
      method: "GET",
      path: `${BASE}/registeredServers`,
      operationId: "RegisteredServers_ListByStorageSyncService",
      shape: { ...serviceShape },
      call: (sdk, input) => sdk.registeredServers_ListByStorageSyncService(input),
    }),
    makeTool(client, {
      name: "registered_servers_delete",
      description: "Deletes the given registered server.",
      method: "DELETE",
      path: `${BASE}/registeredServers/{serverId}`,
      operationId: "RegisteredServers_Delete",
      shape: { ...registeredServerShape },
      call: (sdk, input) => sdk.registeredServers_Delete(input),
    }),
    makeTool(client, {
      name: "registered_servers_get",
      description: "Gets a given registered server.",
      method: "GET",
      path: `${BASE}/registeredServers/{serverId}`,
      operationId: "RegisteredServers_Get",
      shape: { ...registeredServerShape },
      call: (sdk, input) => sdk.registeredServers_Get(input),
    }),
    makeTool(client, {
      name: "registered_servers_create",
      description: "Adds a new registered server to a Storage Sync Service.",
      method: "PUT",
      path: `${BASE}/registeredServers/{serverId}`,
      operationId: "RegisteredServers_Create",
      shape: { ...registeredServerShape, body: bodySchema },
      call: (sdk, input) => sdk.registeredServers_Create(input, input.body),
    }),
    makeTool(client, {
      name: "sync_groups_list_by_storage_sync_service",
      description: "Lists the Sync Groups of a Storage Sync Service.",
      method: "GET",
      path: `${BASE}/syncGroups`,
      operationId: "SyncGroups_ListByStorageSyncService",
      shape: { ...serviceShape },
      call: (sdk, input) => sdk.syncGroups_ListByStorageSyncService(input),
    }),
    makeTool(client, {
      name: "sync_groups_delete",
      description: "Deletes a given Sync Group.",
      method: "DELETE",
      path: SYNC_GROUP,
      operationId: "SyncGroups_Delete",
      shape: { ...syncGroupShape },
      call: (sdk, input) => sdk.syncGroups_Delete(input),
    }),
    makeTool(client, {
      name: "sync_groups_get",
      description: "Gets a given Sync Group.",
      method: "GET",
      path: SYNC_GROUP,
      operationId: "SyncGroups_Get",
      shape: { ...syncGroupShape },
      call: (sdk, input) => sdk.syncGroups_Get(input),
    }),
    makeTool(client, {
      name: "sync_groups_create",
      description: "Creates a new Sync Group inside a Storage Sync Service.",
      method: "PUT",
      path: SYNC_GROUP,
      operationId: "SyncGroups_Create",
      shape: { ...syncGroupShape, body: bodySchema },
      call: (sdk, input) => sdk.syncGroups_Create(input, input.body),
    }),
    makeTool(client, {
      name: "cloud_endpoints_list_by_sync_group",
      description: "Lists the Cloud Endpoints of a Sync Group.",
      method: "GET",
      path: `${SYNC_GROUP}/cloudEndpoints`,
      operationId: "CloudEndpoints_ListBySyncGroup",
      shape: { ...syncGroupShape },
      call: (sdk, input) => sdk.cloudEndpoints_ListBySyncGroup(input),
    }),
    makeTool(client, {
      name: "cloud_endpoints_delete",
      description: "Deletes a given Cloud Endpoint.",
      method: "DELETE",
      path: CLOUD_ENDPOINT,
      operationId: "CloudEndpoints_Delete",
      shape: { ...cloudEndpointShape },
      call: (sdk, input) => sdk.cloudEndpoints_Delete(input),
    }),
    makeTool(client, {
      name: "cloud_endpoints_get",
      description: "Gets a given Cloud Endpoint.",
      method: "GET",
      path: CLOUD_ENDPOINT,
      operationId: "CloudEndpoints_Get",
      shape: { ...cloudEndpointShape },
      call: (sdk, input) => sdk.cloudEndpoints_Get(input),
    }),
    makeTool(client, {
      name: "cloud_endpoints_create",
      description: "Creates a new Cloud Endpoint inside a Sync Group.",
      method: "PUT",
      path: CLOUD_ENDPOINT,
      operationId: "CloudEndpoints_Create",
      shape: { ...cloudEndpointShape, body: bodySchema },
      call: (sdk, input) => sdk.cloudEndpoints_Create(input, input.body),
    }),
    makeTool(client, {
      name: "cloud_endpoints_post_backup",
      description: "Runs the post-backup action against a Cloud Endpoint.",
      method: "POST",
      path: `${CLOUD_ENDPOINT}/postbackup`,
      operationId: "CloudEndpoints_PostBackup",
      shape: { ...cloudEndpointShape, body: bodySchema.optional() },
      call: (sdk, input) => sdk.cloudEndpoints_PostBackup(input, input.body ?? {}),
    }),
    makeTool(client, {
      name: "cloud_endpoints_post_restore",
      description: "Runs the post-restore action against a Cloud Endpoint.",
      method: "POST",
      path: `${CLOUD_ENDPOINT}/postrestore`,
      operationId: "CloudEndpoints_PostRestore",
      shape: { ...cloudEndpointShape, body: bodySchema },
      call: (sdk, input) => sdk.cloudEndpoints_PostRestore(input, input.body),
    }),
    makeTool(client, {
      name: "cloud_endpoints_pre_backup",
      description: "Runs the pre-backup action against a Cloud Endpoint.",
      method: "POST",
      path: `${CLOUD_ENDPOINT}/prebackup`,
      operationId: "CloudEndpoints_PreBackup",
      shape: { ...cloudEndpointShape, body: bodySchema.optional() },
      call: (sdk, input) => sdk.cloudEndpoints_PreBackup(input, input.body ?? {}),
    }),
    makeTool(client, {
      name: "cloud_endpoints_pre_restore",
      description: "Runs the pre-restore action against a Cloud Endpoint.",
      method: "POST",
      path: `${CLOUD_ENDPOINT}/prerestore`,
      operationId: "CloudEndpoints_PreRestore",
      shape: { ...cloudEndpointShape, body: bodySchema },
      call: (sdk, input) => sdk.cloudEndpoints_PreRestore(input, input.body),
    }),
    makeTool(client, {
      name: "cloud_endpoints_restore_heartbeat",
      description: "Restores the heartbeat of a given Cloud Endpoint.",
      method: "POST",
      path: `${CLOUD_ENDPOINT}/restoreheartbeat`,
      operationId: "CloudEndpoints_restoreheartbeat",
      shape: { ...cloudEndpointShape },
      call: (sdk, input) => sdk.cloudEndpoints_restoreheartbeat(input),
    }),
    makeTool(client, {
      name: "server_endpoints_list_by_sync_group",
      description: "Lists the Server Endpoints of a Sync Group.",
      method: "GET",
      path: `${SYNC_GROUP}/serverEndpoints`,
      operationId: "ServerEndpoints_ListBySyncGroup",
      shape: { ...syncGroupShape },
      call: (sdk, input) => sdk.serverEndpoints_ListBySyncGroup(input),
    }),
    makeTool(client, {
      name: "server_endpoints_delete",
      description: "Deletes a given Server Endpoint.",
      method: "DELETE",
      path: SERVER_ENDPOINT,
      operationId: "ServerEndpoints_Delete",
      shape: { ...serverEndpointShape },
      call: (sdk, input) => sdk.serverEndpoints_Delete(input),
    }),
    makeTool(client, {
      name: "server_endpoints_get",
      description: "Gets a given Server Endpoint.",
      method: "GET",
      path: SERVER_ENDPOINT,
      operationId: "ServerEndpoints_Get",
      shape: { ...serverEndpointShape },
      call: (sdk, input) => sdk.serverEndpoints_Get(input),
    }),
    makeTool(client, {
      name: "server_endpoints_update",
      description: "Patches a given Server Endpoint.",
      method: "PATCH",
      path: SERVER_ENDPOINT,
      operationId: "ServerEndpoints_Update",
      shape: { ...serverEndpointShape, body: bodySchema.optional() },
      call: (sdk, input) => sdk.serverEndpoints_Update(input, input.body ?? {}),
    }),
    makeTool(client, {
      name: "server_endpoints_create",
      description: "Creates a new Server Endpoint inside a Sync Group.",
      method: "PUT",
      path: SERVER_ENDPOINT,
      operationId: "ServerEndpoints_Create",
      shape: { ...serverEndpointShape, body: bodySchema },
      call: (sdk, input) => sdk.serverEndpoints_Create(input, input.body),
    }),
    makeTool(client, {
      name: "server_endpoints_recall_action",
      description: "Recalls files matching a pattern from a Server Endpoint.",
      method: "POST",
      path: `${SERVER_ENDPOINT}/recallAction`,
      operationId: "ServerEndpoints_recallAction",
      shape: { ...serverEndpointShape, body: bodySchema },
      call: (sdk, input) => sdk.serverEndpoints_recallAction(input, input.body),
    }),
    makeTool(client, {
      name: "workflows_get",
      description: "Gets a Workflow resource of a Storage Sync Service.",
      method: "GET",
      path: `${BASE}/workflows/{workflowId}`,
      operationId: "Workflows_Get",
      shape: { ...workflowShape },
      call: (sdk, input) => sdk.workflows_Get(input),
    }),
    makeTool(client, {
      name: "workflows_abort",
      description: "Aborts the given workflow.",
      method: "POST",
      path: `${BASE}/workflows/{workflowId}/abort`,
      operationId: "Workflows_Abort",
      shape: { ...workflowShape },
      call: (sdk, input) => sdk.workflows_Abort(input),
    }),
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
