import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-storagesync-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const SVC = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices/{storageSyncServiceName}";
const SG = `${SVC}/syncGroups/{syncGroupName}`;
const CE = `${SG}/cloudEndpoints/{cloudEndpointName}`;
const SE = `${SG}/serverEndpoints/{serverEndpointName}`;
const WF = `${SVC}/workflows/{workflowId}`;

const MAX_SEGMENT_LENGTH = 512;
const MAX_STRING_LENGTH = 65_536;
const MAX_ARRAY_ITEMS = 1_000;
const MAX_JSON_DEPTH = 16;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Bounded, regex-free string schema for a URL path segment. Uses only linear
 * string scans so hostile megabyte inputs cannot trigger ReDoS, and rejects
 * traversal / control-character payloads that would escape the endpoint path.
 */
function segmentSchema(description: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_SEGMENT_LENGTH)
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), {
      message: "control characters are not allowed",
    })
    .refine((value) => !value.includes("..") && !value.includes("/") && !value.includes("\\"), {
      message: "path traversal sequences are not allowed",
    })
    .refine((value) => !/%2e|%2f|%5c|%00/i.test(value), {
      message: "encoded path traversal sequences are not allowed",
    })
    .describe(description);
}

function rejectForbiddenKeys(value: Record<string, unknown>, ctx: z.RefinementCtx): void {
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `prototype pollution key "${key}" is not allowed`,
        path: [key],
      });
    }
  }
}

/**
 * Depth-bounded JSON schema. Nesting is limited by the schema itself, so a
 * deeply nested hostile payload fails after at most `MAX_JSON_DEPTH` levels of
 * recursion instead of exhausting the stack.
 */
function jsonValueSchema(depth: number): z.ZodTypeAny {
  const primitive = z.union([
    z.string().max(MAX_STRING_LENGTH),
    z.number().finite(),
    z.boolean(),
    z.null(),
  ]);
  if (depth <= 0) {
    return primitive;
  }
  return z.union([
    z.string().max(MAX_STRING_LENGTH),
    z.number().finite(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema(depth - 1)).max(MAX_ARRAY_ITEMS),
    z
      .record(jsonValueSchema(depth - 1))
      .superRefine((value, ctx) => rejectForbiddenKeys(value, ctx)),
  ]);
}

const jsonBody = jsonValueSchema(MAX_JSON_DEPTH)
  .optional()
  .describe("JSON request body forwarded to the ARM endpoint (depth and size bounded)");

const apiVersionField = z
  .string()
  .min(1)
  .max(64)
  .optional()
  .describe("Azure api-version query value, defaults to 2019-02-01");

interface ToolDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly pathArgs: readonly string[];
  readonly schema: z.ZodTypeAny;
}

const sub = { subscriptionId: segmentSchema("The ID of the target subscription") };
const rg = {
  resourceGroupName: segmentSchema("The name of the resource group"),
};
const svc = {
  storageSyncServiceName: segmentSchema("Name of Storage Sync Service resource"),
};
const sg = { syncGroupName: segmentSchema("Name of Sync Group resource") };
const ce = { cloudEndpointName: segmentSchema("Name of Cloud Endpoint object") };
const se = { serverEndpointName: segmentSchema("Name of Server Endpoint object") };
const wf = { workflowId: segmentSchema("workflow Id") };

function toolSchema(shape: z.ZodRawShape): z.ZodTypeAny {
  return z.object({ ...shape, apiVersion: apiVersionField, body: jsonBody }).strict();
}

function def(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  pathArgs: readonly string[],
  shape: z.ZodRawShape
): ToolDef {
  return { name, description, method, path, operationId, pathArgs, schema: toolSchema(shape) };
}

const TOOL_DEFS: readonly ToolDef[] = [
  def(
    "operations_list",
    "List all of the available Storage Sync REST API operations.",
    "GET",
    "/providers/Microsoft.StorageSync/operations",
    "Operations_List",
    [],
    {}
  ),
  def(
    "storage_sync_services_check_name_availability",
    "Check whether a Storage Sync Service namespace name is available in a region.",
    "POST",
    "/subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/locations/{locationName}/checkNameAvailability",
    "StorageSyncServices_CheckNameAvailability",
    ["subscriptionId", "locationName"],
    { ...sub, locationName: segmentSchema("The desired region for the name check") }
  ),
  def(
    "storage_sync_services_list_by_subscription",
    "Get a StorageSyncService list by subscription.",
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.StorageSync/storageSyncServices",
    "StorageSyncServices_ListBySubscription",
    ["subscriptionId"],
    sub
  ),
  def(
    "storage_sync_services_list_by_resource_group",
    "Get a StorageSyncService list by resource group name.",
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.StorageSync/storageSyncServices",
    "StorageSyncServices_ListByResourceGroup",
    ["subscriptionId", "resourceGroupName"],
    { ...sub, ...rg }
  ),
  def(
    "storage_sync_services_delete",
    "Delete a given StorageSyncService.",
    "DELETE",
    SVC,
    "StorageSyncServices_Delete",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName"],
    { ...sub, ...rg, ...svc }
  ),
  def(
    "storage_sync_services_get",
    "Get a given StorageSyncService.",
    "GET",
    SVC,
    "StorageSyncServices_Get",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName"],
    { ...sub, ...rg, ...svc }
  ),
  def(
    "storage_sync_services_update",
    "Patch a given StorageSyncService.",
    "PATCH",
    SVC,
    "StorageSyncServices_Update",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName"],
    { ...sub, ...rg, ...svc }
  ),
  def(
    "storage_sync_services_create",
    "Create a new StorageSyncService.",
    "PUT",
    SVC,
    "StorageSyncServices_Create",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName"],
    { ...sub, ...rg, ...svc }
  ),
  def(
    "registered_servers_list_by_storage_sync_service",
    "Get a given registered server list.",
    "GET",
    `${SVC}/registeredServers`,
    "RegisteredServers_ListByStorageSyncService",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName"],
    { ...sub, ...rg, ...svc }
  ),
  def(
    "registered_servers_delete",
    "Delete the given registered server.",
    "DELETE",
    `${SVC}/registeredServers/{serverId}`,
    "RegisteredServers_Delete",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "serverId"],
    { ...sub, ...rg, ...svc, serverId: segmentSchema("GUID identifying the on-premises server") }
  ),
  def(
    "registered_servers_get",
    "Get a given registered server.",
    "GET",
    `${SVC}/registeredServers/{serverId}`,
    "RegisteredServers_Get",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "serverId"],
    { ...sub, ...rg, ...svc, serverId: segmentSchema("GUID identifying the on-premises server") }
  ),
  def(
    "registered_servers_create",
    "Add a new registered server.",
    "PUT",
    `${SVC}/registeredServers/{serverId}`,
    "RegisteredServers_Create",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "serverId"],
    { ...sub, ...rg, ...svc, serverId: segmentSchema("GUID identifying the on-premises server") }
  ),
  def(
    "registered_servers_trigger_rollover",
    "Trigger server certificate rollover for a registered server.",
    "POST",
    `${SVC}/registeredServers/{serverId}/triggerRollover`,
    "RegisteredServers_triggerRollover",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "serverId"],
    { ...sub, ...rg, ...svc, serverId: segmentSchema("Server Id") }
  ),
  def(
    "sync_groups_list_by_storage_sync_service",
    "Get a SyncGroup List.",
    "GET",
    `${SVC}/syncGroups`,
    "SyncGroups_ListByStorageSyncService",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName"],
    { ...sub, ...rg, ...svc }
  ),
  def(
    "sync_groups_delete",
    "Delete a given SyncGroup.",
    "DELETE",
    SG,
    "SyncGroups_Delete",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "syncGroupName"],
    { ...sub, ...rg, ...svc, ...sg }
  ),
  def(
    "sync_groups_get",
    "Get a given SyncGroup.",
    "GET",
    SG,
    "SyncGroups_Get",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "syncGroupName"],
    { ...sub, ...rg, ...svc, ...sg }
  ),
  def(
    "sync_groups_create",
    "Create a new SyncGroup.",
    "PUT",
    SG,
    "SyncGroups_Create",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "syncGroupName"],
    { ...sub, ...rg, ...svc, ...sg }
  ),
  def(
    "cloud_endpoints_list_by_sync_group",
    "Get a CloudEndpoint List.",
    "GET",
    `${SG}/cloudEndpoints`,
    "CloudEndpoints_ListBySyncGroup",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "syncGroupName"],
    { ...sub, ...rg, ...svc, ...sg }
  ),
  def(
    "cloud_endpoints_delete",
    "Delete a given CloudEndpoint.",
    "DELETE",
    CE,
    "CloudEndpoints_Delete",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "syncGroupName", "cloudEndpointName"],
    { ...sub, ...rg, ...svc, ...sg, ...ce }
  ),
  def(
    "cloud_endpoints_get",
    "Get a given CloudEndpoint.",
    "GET",
    CE,
    "CloudEndpoints_Get",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "syncGroupName", "cloudEndpointName"],
    { ...sub, ...rg, ...svc, ...sg, ...ce }
  ),
  def(
    "cloud_endpoints_create",
    "Create a new CloudEndpoint.",
    "PUT",
    CE,
    "CloudEndpoints_Create",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "syncGroupName", "cloudEndpointName"],
    { ...sub, ...rg, ...svc, ...sg, ...ce }
  ),
  def(
    "cloud_endpoints_post_backup",
    "Post Backup a given CloudEndpoint.",
    "POST",
    `${CE}/postbackup`,
    "CloudEndpoints_PostBackup",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "syncGroupName", "cloudEndpointName"],
    { ...sub, ...rg, ...svc, ...sg, ...ce }
  ),
  def(
    "cloud_endpoints_post_restore",
    "Post Restore a given CloudEndpoint.",
    "POST",
    `${CE}/postrestore`,
    "CloudEndpoints_PostRestore",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "syncGroupName", "cloudEndpointName"],
    { ...sub, ...rg, ...svc, ...sg, ...ce }
  ),
  def(
    "cloud_endpoints_pre_backup",
    "Pre Backup a given CloudEndpoint.",
    "POST",
    `${CE}/prebackup`,
    "CloudEndpoints_PreBackup",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "syncGroupName", "cloudEndpointName"],
    { ...sub, ...rg, ...svc, ...sg, ...ce }
  ),
  def(
    "cloud_endpoints_pre_restore",
    "Pre Restore a given CloudEndpoint.",
    "POST",
    `${CE}/prerestore`,
    "CloudEndpoints_PreRestore",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "syncGroupName", "cloudEndpointName"],
    { ...sub, ...rg, ...svc, ...sg, ...ce }
  ),
  def(
    "cloud_endpoints_restore_heartbeat",
    "Restore Heartbeat a given CloudEndpoint.",
    "POST",
    `${CE}/restoreheartbeat`,
    "CloudEndpoints_restoreheartbeat",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "syncGroupName", "cloudEndpointName"],
    { ...sub, ...rg, ...svc, ...sg, ...ce }
  ),
  def(
    "server_endpoints_list_by_sync_group",
    "Get a ServerEndpoint list.",
    "GET",
    `${SG}/serverEndpoints`,
    "ServerEndpoints_ListBySyncGroup",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "syncGroupName"],
    { ...sub, ...rg, ...svc, ...sg }
  ),
  def(
    "server_endpoints_delete",
    "Delete a given ServerEndpoint.",
    "DELETE",
    SE,
    "ServerEndpoints_Delete",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "syncGroupName", "serverEndpointName"],
    { ...sub, ...rg, ...svc, ...sg, ...se }
  ),
  def(
    "server_endpoints_get",
    "Get a ServerEndpoint.",
    "GET",
    SE,
    "ServerEndpoints_Get",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "syncGroupName", "serverEndpointName"],
    { ...sub, ...rg, ...svc, ...sg, ...se }
  ),
  def(
    "server_endpoints_update",
    "Patch a given ServerEndpoint.",
    "PATCH",
    SE,
    "ServerEndpoints_Update",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "syncGroupName", "serverEndpointName"],
    { ...sub, ...rg, ...svc, ...sg, ...se }
  ),
  def(
    "server_endpoints_create",
    "Create a new ServerEndpoint.",
    "PUT",
    SE,
    "ServerEndpoints_Create",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "syncGroupName", "serverEndpointName"],
    { ...sub, ...rg, ...svc, ...sg, ...se }
  ),
  def(
    "server_endpoints_recall_action",
    "Recall a server endpoint.",
    "POST",
    `${SE}/recallAction`,
    "ServerEndpoints_recallAction",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "syncGroupName", "serverEndpointName"],
    { ...sub, ...rg, ...svc, ...sg, ...se }
  ),
  def(
    "workflows_list_by_storage_sync_service",
    "Get a Workflow List.",
    "GET",
    `${SVC}/workflows`,
    "Workflows_ListByStorageSyncService",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName"],
    { ...sub, ...rg, ...svc }
  ),
  def(
    "workflows_get",
    "Get Workflows resource.",
    "GET",
    WF,
    "Workflows_Get",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "workflowId"],
    { ...sub, ...rg, ...svc, ...wf }
  ),
  def(
    "workflows_abort",
    "Abort the given workflow.",
    "POST",
    `${WF}/abort`,
    "Workflows_Abort",
    ["subscriptionId", "resourceGroupName", "storageSyncServiceName", "workflowId"],
    { ...sub, ...rg, ...svc, ...wf }
  ),
];

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function redactSecrets(text: string): string {
  return text
    .replace(/Bearer\s+\S+/gi, "Bearer [REDACTED]")
    .replace(/eyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/g, "[REDACTED]");
}

function errorResult(error: unknown): McpToolResult {
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: unknown;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  if (typeof parsed !== "object" || parsed === null) {
    return errorResult(new Error("Tool input must be an object"));
  }
  try {
    return textResult(await execute(parsed as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

function bindTool(client: OrchidClient, definition: ToolDef): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.schema,
    handler: (input) =>
      run(definition.schema, input, async (parsed) => {
        const pathValues = definition.pathArgs.map((key) => String(parsed[key] ?? ""));
        const apiVersion = typeof parsed.apiVersion === "string" ? parsed.apiVersion : undefined;
        return client.request(definition.method, definition.path, pathValues, {
          apiVersion,
          body: parsed.body,
        });
      }),
  };
}

/** Build the MCP tool catalogue (100% of OpenAPI operations) for a client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_DEFS.map((definition) => bindTool(client, definition));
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
