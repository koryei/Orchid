import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type SyncGroup,
  type SyncGroupLogListResult,
  type SyncGroupLogType,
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

/** Semantic MCP server exposing every operation of the sync groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-syncgroups-2015-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/syncDatabaseIds";
const DATABASE_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/syncGroups";
const GROUP_PATH = `${DATABASE_PATH}/{syncGroupName}`;

const databaseParams = {
  resourceGroupName: z.string().min(1).describe("The name of the resource group that contains the resource."),
  serverName: z.string().min(1).describe("The name of the server."),
  databaseName: z.string().min(1).describe("The name of the database on which the sync group is hosted."),
};

const groupParams = {
  ...databaseParams,
  syncGroupName: z.string().min(1).describe("The name of the sync group."),
};

const columnSchema = z
  .object({
    dataSize: z.string().optional().describe("Data size of the column."),
    dataType: z.string().optional().describe("Data type of the column."),
    quotedName: z.string().optional().describe("Quoted name of the column."),
  })
  .strict();

const tableSchema = z
  .object({
    columns: z.array(columnSchema).optional().describe("List of columns in the table."),
    quotedName: z.string().optional().describe("Quoted name of the table."),
  })
  .strict();

const schemaSchema = z
  .object({
    masterSyncMemberName: z.string().optional().describe("Name of the master sync member the schema comes from."),
    tables: z.array(tableSchema).optional().describe("List of tables in the sync group schema."),
  })
  .strict();

const syncGroupPropertiesSchema = z
  .object({
    conflictResolutionPolicy: z.enum(["HubWin", "MemberWin"]).optional().describe("Conflict resolution policy."),
    hubDatabasePassword: z.string().optional().describe("Password for the hub database credential."),
    hubDatabaseUserName: z.string().optional().describe("User name for the hub database credential."),
    interval: z.number().int().optional().describe("Sync interval in seconds."),
    schema: schemaSchema.optional().describe("Sync group schema."),
    syncDatabaseId: z.string().optional().describe("ARM resource id of the sync database."),
  })
  .strict();

const syncGroupSchema = z
  .object({
    properties: syncGroupPropertiesSchema.optional().describe("Properties of the sync group."),
  })
  .strict();

const listSyncDatabaseIdsSchema = z
  .object({
    locationName: z.string().min(1).describe("The name of the region where the resource is located, e.g. westus."),
  })
  .strict();

const listByDatabaseSchema = z.object({ ...databaseParams }).strict();
const groupSchema = z.object({ ...groupParams }).strict();
const groupWithBodySchema = z
  .object({
    ...groupParams,
    body: syncGroupSchema.describe("The requested sync group resource state."),
  })
  .strict();

const listLogsSchema = z
  .object({
    ...groupParams,
    startTime: z.string().min(1).describe("Get logs generated after this time."),
    endTime: z.string().min(1).describe("Get logs generated before this time."),
    type: z.enum(["All", "Error", "Warning", "Success"]).describe("The types of logs to retrieve."),
    continuationToken: z.string().optional().describe("Continuation token for paging."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "sync_groups_list_sync_database_ids",
      description: "Gets a collection of sync database ids for a region.",
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "SyncGroups_ListSyncDatabaseIds",
      inputSchema: listSyncDatabaseIdsSchema,
      handler: (input) =>
        run(listSyncDatabaseIdsSchema, input, (parsed) => client.listSyncDatabaseIds(parsed.locationName)),
    },
    {
      name: "sync_groups_list_by_database",
      description: "Lists sync groups under a hub database.",
      method: "GET",
      path: DATABASE_PATH,
      operationId: "SyncGroups_ListByDatabase",
      inputSchema: listByDatabaseSchema,
      handler: (input) => run(listByDatabaseSchema, input, (parsed) => client.listByDatabase(parsed)),
    },
    {
      name: "sync_groups_get",
      description: "Gets a sync group.",
      method: "GET",
      path: GROUP_PATH,
      operationId: "SyncGroups_Get",
      inputSchema: groupSchema,
      handler: (input) => run(groupSchema, input, (parsed) => client.get(parsed)),
    },
    {
      name: "sync_groups_create_or_update",
      description: "Creates or updates a sync group.",
      method: "PUT",
      path: GROUP_PATH,
      operationId: "SyncGroups_CreateOrUpdate",
      inputSchema: groupWithBodySchema,
      handler: (input) =>
        run(groupWithBodySchema, input, (parsed) =>
          client.createOrUpdate(parsed, parsed.body as SyncGroup)
        ),
    },
    {
      name: "sync_groups_update",
      description: "Updates a sync group.",
      method: "PATCH",
      path: GROUP_PATH,
      operationId: "SyncGroups_Update",
      inputSchema: groupWithBodySchema,
      handler: (input) =>
        run(groupWithBodySchema, input, (parsed) => client.update(parsed, parsed.body as SyncGroup)),
    },
    {
      name: "sync_groups_delete",
      description: "Deletes a sync group.",
      method: "DELETE",
      path: GROUP_PATH,
      operationId: "SyncGroups_Delete",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed) => {
          await client.delete(parsed);
          return { deleted: true };
        }),
    },
    {
      name: "sync_groups_cancel_sync",
      description: "Cancels a sync group synchronization.",
      method: "POST",
      path: `${GROUP_PATH}/cancelSync`,
      operationId: "SyncGroups_CancelSync",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed) => {
          await client.cancelSync(parsed);
          return { cancelled: true };
        }),
    },
    {
      name: "sync_groups_trigger_sync",
      description: "Triggers a sync group synchronization.",
      method: "POST",
      path: `${GROUP_PATH}/triggerSync`,
      operationId: "SyncGroups_TriggerSync",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed) => {
          await client.triggerSync(parsed);
          return { triggered: true };
        }),
    },
    {
      name: "sync_groups_refresh_hub_schema",
      description: "Refreshes a hub database schema.",
      method: "POST",
      path: `${GROUP_PATH}/refreshHubSchema`,
      operationId: "SyncGroups_RefreshHubSchema",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed) => {
          await client.refreshHubSchema(parsed);
          return { refreshed: true };
        }),
    },
    {
      name: "sync_groups_list_hub_schemas",
      description: "Gets a collection of hub database schemas.",
      method: "GET",
      path: `${GROUP_PATH}/hubSchemas`,
      operationId: "SyncGroups_ListHubSchemas",
      inputSchema: groupSchema,
      handler: (input) => run(groupSchema, input, (parsed) => client.listHubSchemas(parsed)),
    },
    {
      name: "sync_groups_list_logs",
      description: "Gets a collection of sync group logs.",
      method: "GET",
      path: `${GROUP_PATH}/logs`,
      operationId: "SyncGroups_ListLogs",
      inputSchema: listLogsSchema,
      handler: (input) =>
        run(
          listLogsSchema,
          input,
          (parsed): Promise<SyncGroupLogListResult> =>
            client.listLogs(
              {
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
                databaseName: parsed.databaseName,
                syncGroupName: parsed.syncGroupName,
              },
              {
                startTime: parsed.startTime,
                endTime: parsed.endTime,
                type: parsed.type as SyncGroupLogType,
                continuationToken: parsed.continuationToken,
              }
            )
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
