import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BackupLongTermRetentionPolicy,
  type ClientOptions,
  type DatabaseState,
  type LongTermRetentionBackup,
  type LongTermRetentionBackupListResult,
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

/** Semantic MCP server exposing every operation of the Azure SQL LTR API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-longtermretention-2017-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; falls back to the client subscription id");

const resourceGroupName = z
  .string()
  .min(1)
  .describe("Resource group containing the Azure SQL resource");

const locationName = z.string().min(1).describe("Azure region of the long term retention backups");
const serverName = z.string().min(1).describe("Long term retention server name");
const databaseName = z.string().min(1).describe("Long term retention database name");
const backupName = z
  .string()
  .min(1)
  .describe("Backup name, e.g. 55555555-6666-7777-8888-999999999999;131637960820000000");
const onlyLatestPerDatabase = z
  .boolean()
  .optional()
  .describe("Only return the latest backup for each database");
const databaseState = z
  .enum(["All", "Live", "Deleted"])
  .optional()
  .describe("Query live databases, deleted databases, or all databases");

const listByLocationSchema = z.object({ subscriptionId, locationName, onlyLatestPerDatabase, databaseState }).strict();
const listByServerSchema = z
  .object({ subscriptionId, locationName, serverName, onlyLatestPerDatabase, databaseState })
  .strict();
const listByDatabaseSchema = z
  .object({ subscriptionId, locationName, serverName, databaseName, onlyLatestPerDatabase, databaseState })
  .strict();
const backupTargetSchema = z.object({ subscriptionId, locationName, serverName, databaseName, backupName }).strict();
const listByResourceGroupLocationSchema = z
  .object({ subscriptionId, resourceGroupName, locationName, onlyLatestPerDatabase, databaseState })
  .strict();
const listByResourceGroupServerSchema = z
  .object({ subscriptionId, resourceGroupName, locationName, serverName, onlyLatestPerDatabase, databaseState })
  .strict();
const listByResourceGroupDatabaseSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    locationName,
    serverName,
    databaseName,
    onlyLatestPerDatabase,
    databaseState,
  })
  .strict();
const resourceGroupBackupTargetSchema = z
  .object({ subscriptionId, resourceGroupName, locationName, serverName, databaseName, backupName })
  .strict();
const policyTargetSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serverName,
    databaseName,
    policyName: z.string().min(1).describe("Policy name, always default"),
  })
  .strict();
const policyBodySchema = z
  .object({
    monthlyRetention: z.string().optional().describe("Monthly retention in ISO 8601 duration form, e.g. P1Y"),
    weekOfYear: z.number().int().optional().describe("Week of year used for the yearly backup"),
    weeklyRetention: z.string().optional().describe("Weekly retention in ISO 8601 duration form, e.g. P1M"),
    yearlyRetention: z.string().optional().describe("Yearly retention in ISO 8601 duration form, e.g. P5Y"),
  })
  .strict();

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

function listOptions(parsed: {
  onlyLatestPerDatabase?: boolean;
  databaseState?: DatabaseState;
}): { onlyLatestPerDatabase?: boolean; databaseState?: DatabaseState } {
  return { onlyLatestPerDatabase: parsed.onlyLatestPerDatabase, databaseState: parsed.databaseState };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "long_term_retention_backups_list_by_location",
      description:
        "Lists the long term retention backups for a given location from GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionBackups.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionBackups",
      operationId: "LongTermRetentionBackups_ListByLocation",
      inputSchema: listByLocationSchema,
      handler: (input) =>
        run(listByLocationSchema, input, async (parsed): Promise<LongTermRetentionBackupListResult> =>
          client.listByLocation(parsed.locationName, listOptions(parsed), parsed.subscriptionId)
        ),
    },
    {
      name: "long_term_retention_backups_list_by_server",
      description:
        "Lists the long term retention backups for a given server from GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionBackups.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionBackups",
      operationId: "LongTermRetentionBackups_ListByServer",
      inputSchema: listByServerSchema,
      handler: (input) =>
        run(listByServerSchema, input, async (parsed): Promise<LongTermRetentionBackupListResult> =>
          client.listByServer(parsed.locationName, parsed.serverName, listOptions(parsed), parsed.subscriptionId)
        ),
    },
    {
      name: "long_term_retention_backups_list_by_database",
      description:
        "Lists all long term retention backups for a database from GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups",
      operationId: "LongTermRetentionBackups_ListByDatabase",
      inputSchema: listByDatabaseSchema,
      handler: (input) =>
        run(listByDatabaseSchema, input, async (parsed): Promise<LongTermRetentionBackupListResult> =>
          client.listByDatabase(
            parsed.locationName,
            parsed.serverName,
            parsed.databaseName,
            listOptions(parsed),
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "long_term_retention_backups_delete",
      description:
        "Deletes a long term retention backup from DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups/{backupName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups/{backupName}",
      operationId: "LongTermRetentionBackups_Delete",
      inputSchema: backupTargetSchema,
      handler: (input) =>
        run(backupTargetSchema, input, async (parsed): Promise<null> => {
          await client.delete(
            parsed.locationName,
            parsed.serverName,
            parsed.databaseName,
            parsed.backupName,
            {},
            parsed.subscriptionId
          );
          return null;
        }),
    },
    {
      name: "long_term_retention_backups_get",
      description:
        "Gets a long term retention backup from GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups/{backupName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups/{backupName}",
      operationId: "LongTermRetentionBackups_Get",
      inputSchema: backupTargetSchema,
      handler: (input) =>
        run(backupTargetSchema, input, async (parsed): Promise<LongTermRetentionBackup> =>
          client.get(
            parsed.locationName,
            parsed.serverName,
            parsed.databaseName,
            parsed.backupName,
            {},
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "long_term_retention_backups_list_by_resource_group_location",
      description:
        "Lists the long term retention backups for a location inside a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionBackups.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionBackups",
      operationId: "LongTermRetentionBackups_ListByResourceGroupLocation",
      inputSchema: listByResourceGroupLocationSchema,
      handler: (input) =>
        run(listByResourceGroupLocationSchema, input, async (parsed): Promise<LongTermRetentionBackupListResult> =>
          client.listByResourceGroupLocation(
            parsed.resourceGroupName,
            parsed.locationName,
            listOptions(parsed),
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "long_term_retention_backups_list_by_resource_group_server",
      description:
        "Lists the long term retention backups for a server inside a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionBackups.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionBackups",
      operationId: "LongTermRetentionBackups_ListByResourceGroupServer",
      inputSchema: listByResourceGroupServerSchema,
      handler: (input) =>
        run(listByResourceGroupServerSchema, input, async (parsed): Promise<LongTermRetentionBackupListResult> =>
          client.listByResourceGroupServer(
            parsed.resourceGroupName,
            parsed.locationName,
            parsed.serverName,
            listOptions(parsed),
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "long_term_retention_backups_list_by_resource_group_database",
      description:
        "Lists all long term retention backups for a database inside a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups",
      operationId: "LongTermRetentionBackups_ListByResourceGroupDatabase",
      inputSchema: listByResourceGroupDatabaseSchema,
      handler: (input) =>
        run(listByResourceGroupDatabaseSchema, input, async (parsed): Promise<LongTermRetentionBackupListResult> =>
          client.listByResourceGroupDatabase(
            parsed.resourceGroupName,
            parsed.locationName,
            parsed.serverName,
            parsed.databaseName,
            listOptions(parsed),
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "long_term_retention_backups_delete_by_resource_group",
      description:
        "Deletes a long term retention backup inside a resource group from DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups/{backupName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups/{backupName}",
      operationId: "LongTermRetentionBackups_DeleteByResourceGroup",
      inputSchema: resourceGroupBackupTargetSchema,
      handler: (input) =>
        run(resourceGroupBackupTargetSchema, input, async (parsed): Promise<null> => {
          await client.deleteByResourceGroup(
            parsed.resourceGroupName,
            parsed.locationName,
            parsed.serverName,
            parsed.databaseName,
            parsed.backupName,
            {},
            parsed.subscriptionId
          );
          return null;
        }),
    },
    {
      name: "long_term_retention_backups_get_by_resource_group",
      description:
        "Gets a long term retention backup inside a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups/{backupName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/longTermRetentionServers/{longTermRetentionServerName}/longTermRetentionDatabases/{longTermRetentionDatabaseName}/longTermRetentionBackups/{backupName}",
      operationId: "LongTermRetentionBackups_GetByResourceGroup",
      inputSchema: resourceGroupBackupTargetSchema,
      handler: (input) =>
        run(resourceGroupBackupTargetSchema, input, async (parsed): Promise<LongTermRetentionBackup> =>
          client.getByResourceGroup(
            parsed.resourceGroupName,
            parsed.locationName,
            parsed.serverName,
            parsed.databaseName,
            parsed.backupName,
            {},
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "backup_long_term_retention_policies_list_by_database",
      description:
        "Gets a database's long term retention policy from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies",
      operationId: "BackupLongTermRetentionPolicies_ListByDatabase",
      inputSchema: policyTargetSchema.omit({ policyName: true }),
      handler: (input) => {
        const schema = policyTargetSchema.omit({ policyName: true });
        return run(schema, input, async (parsed): Promise<BackupLongTermRetentionPolicy> =>
          client.listPolicies(
            parsed.resourceGroupName,
            parsed.serverName,
            parsed.databaseName,
            {},
            parsed.subscriptionId
          )
        );
      },
    },
    {
      name: "backup_long_term_retention_policies_get",
      description:
        "Gets a database's long term retention policy by name from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies/{policyName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies/{policyName}",
      operationId: "BackupLongTermRetentionPolicies_Get",
      inputSchema: policyTargetSchema,
      handler: (input) =>
        run(policyTargetSchema, input, async (parsed): Promise<BackupLongTermRetentionPolicy> =>
          client.getPolicy(
            parsed.resourceGroupName,
            parsed.serverName,
            parsed.databaseName,
            parsed.policyName,
            {},
            parsed.subscriptionId
          )
        ),
    },
    {
      name: "backup_long_term_retention_policies_create_or_update",
      description:
        "Sets a database's long term retention policy from PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies/{policyName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies/{policyName}",
      operationId: "BackupLongTermRetentionPolicies_CreateOrUpdate",
      inputSchema: policyTargetSchema.extend({ policy: policyBodySchema }),
      handler: (input) => {
        const schema = policyTargetSchema.extend({ policy: policyBodySchema });
        return run(schema, input, async (parsed): Promise<BackupLongTermRetentionPolicy> =>
          client.createOrUpdatePolicy(
            parsed.resourceGroupName,
            parsed.serverName,
            parsed.databaseName,
            parsed.policyName,
            { properties: parsed.policy },
            {},
            parsed.subscriptionId
          )
        );
      },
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
