import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type SyncFullSchemaPropertiesListResult,
  type SyncMember,
  type SyncMemberListResult,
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

/** Semantic MCP server exposing every operation of the sync members API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-syncmembers-2015-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SYNC_MEMBERS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/syncGroups/{syncGroupName}/syncMembers";
const SYNC_MEMBER_PATH = `${SYNC_MEMBERS_BASE}/{syncMemberName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription ID that identifies an Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group that contains the resource.");

const serverNameSchema = z
  .string()
  .min(1)
  .max(200)
  .describe("The name of the Azure SQL server.");

const databaseNameSchema = z
  .string()
  .min(1)
  .max(200)
  .describe("The name of the database on which the sync group is hosted.");

const syncGroupNameSchema = z
  .string()
  .min(1)
  .max(200)
  .describe("The name of the sync group.");

const syncMemberNameSchema = z
  .string()
  .min(1)
  .max(200)
  .describe("The name of the sync member.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2015-05-01-preview).");

const syncMemberPropertiesSchema = z
  .object({
    databaseName: z.string().optional().describe("Database name of the member database in the sync member."),
    databaseType: z
      .enum(["AzureSqlDatabase", "SqlServerDatabase"])
      .optional()
      .describe("Database type of the sync member."),
    password: z.string().optional().describe("Password of the member database in the sync member."),
    serverName: z.string().optional().describe("Server name of the member database in the sync member."),
    sqlServerDatabaseId: z.string().optional().describe("SQL Server database id of the sync member."),
    syncAgentId: z.string().optional().describe("ARM resource id of the sync agent in the sync member."),
    syncDirection: z
      .enum(["Bidirectional", "OneWayMemberToHub", "OneWayHubToMember"])
      .optional()
      .describe("Sync direction of the sync member."),
    userName: z.string().optional().describe("User name of the member database in the sync member."),
  })
  .strict();

const syncMemberBodySchema = z
  .object({
    properties: syncMemberPropertiesSchema.optional(),
  })
  .strict();

const syncGroupParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
    syncGroupName: syncGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const syncMemberParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
    syncGroupName: syncGroupNameSchema,
    syncMemberName: syncMemberNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const syncMemberWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
    syncGroupName: syncGroupNameSchema,
    syncMemberName: syncMemberNameSchema,
    body: syncMemberBodySchema,
    apiVersion: apiVersionSchema,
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
      name: "sync_members_list_by_sync_group",
      description:
        "Lists the sync members of a sync group via GET .../syncGroups/{syncGroupName}/syncMembers.",
      method: "GET",
      path: SYNC_MEMBERS_BASE,
      operationId: "SyncMembers_ListBySyncGroup",
      inputSchema: syncGroupParamsSchema,
      handler: (input) =>
        run(syncGroupParamsSchema, input, async (parsed): Promise<SyncMemberListResult> =>
          client.syncMembersListBySyncGroup(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              syncGroupName: parsed.syncGroupName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "sync_members_delete",
      description: "Deletes a sync member (long running operation) via DELETE .../syncMembers/{syncMemberName}.",
      method: "DELETE",
      path: SYNC_MEMBER_PATH,
      operationId: "SyncMembers_Delete",
      inputSchema: syncMemberParamsSchema,
      handler: (input) =>
        run(syncMemberParamsSchema, input, async (parsed): Promise<void> =>
          client.syncMembersDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              syncGroupName: parsed.syncGroupName,
              syncMemberName: parsed.syncMemberName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "sync_members_get",
      description: "Gets a sync member via GET .../syncMembers/{syncMemberName}.",
      method: "GET",
      path: SYNC_MEMBER_PATH,
      operationId: "SyncMembers_Get",
      inputSchema: syncMemberParamsSchema,
      handler: (input) =>
        run(syncMemberParamsSchema, input, async (parsed): Promise<SyncMember> =>
          client.syncMembersGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              syncGroupName: parsed.syncGroupName,
              syncMemberName: parsed.syncMemberName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "sync_members_update",
      description:
        "Updates an existing sync member (long running operation) via PATCH .../syncMembers/{syncMemberName}.",
      method: "PATCH",
      path: SYNC_MEMBER_PATH,
      operationId: "SyncMembers_Update",
      inputSchema: syncMemberWithBodySchema,
      handler: (input) =>
        run(syncMemberWithBodySchema, input, async (parsed): Promise<SyncMember> =>
          client.syncMembersUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              syncGroupName: parsed.syncGroupName,
              syncMemberName: parsed.syncMemberName,
            },
            parsed.body as SyncMember,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "sync_members_create_or_update",
      description:
        "Creates or updates a sync member (long running operation) via PUT .../syncMembers/{syncMemberName}.",
      method: "PUT",
      path: SYNC_MEMBER_PATH,
      operationId: "SyncMembers_CreateOrUpdate",
      inputSchema: syncMemberWithBodySchema,
      handler: (input) =>
        run(syncMemberWithBodySchema, input, async (parsed): Promise<SyncMember> =>
          client.syncMembersCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              syncGroupName: parsed.syncGroupName,
              syncMemberName: parsed.syncMemberName,
            },
            parsed.body as SyncMember,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "sync_members_refresh_member_schema",
      description:
        "Refreshes a sync member database schema (long running operation) via POST .../syncMembers/{syncMemberName}/refreshSchema.",
      method: "POST",
      path: `${SYNC_MEMBERS_BASE}/{syncMemberName}/refreshSchema`,
      operationId: "SyncMembers_RefreshMemberSchema",
      inputSchema: syncMemberParamsSchema,
      handler: (input) =>
        run(syncMemberParamsSchema, input, async (parsed): Promise<void> =>
          client.syncMembersRefreshMemberSchema(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              syncGroupName: parsed.syncGroupName,
              syncMemberName: parsed.syncMemberName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "sync_members_list_member_schemas",
      description: "Gets a sync member database schema via GET .../syncMembers/{syncMemberName}/schemas.",
      method: "GET",
      path: `${SYNC_MEMBERS_BASE}/{syncMemberName}/schemas`,
      operationId: "SyncMembers_ListMemberSchemas",
      inputSchema: syncMemberParamsSchema,
      handler: (input) =>
        run(syncMemberParamsSchema, input, async (parsed): Promise<SyncFullSchemaPropertiesListResult> =>
          client.syncMembersListMemberSchemas(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
              syncGroupName: parsed.syncGroupName,
              syncMemberName: parsed.syncMemberName,
            },
            { apiVersion: parsed.apiVersion }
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
