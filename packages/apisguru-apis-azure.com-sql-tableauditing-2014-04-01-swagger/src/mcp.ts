import { z } from "zod";
import {
  ApiError,
  SqlTableAuditingClient,
  type DatabaseConnectionPolicy,
  type DatabaseTableAuditingPolicy,
  type DatabaseTableAuditingPolicyListResult,
  type ServerTableAuditingPolicy,
  type ServerTableAuditingPolicyListResult,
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

/** Semantic MCP server exposing every operation of the SQL table auditing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-tableauditing-2014-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group that contains the resource.");
const serverNameSchema = z.string().min(1).describe("The name of the server.");
const databaseNameSchema = z.string().min(1).describe("The name of the database.");
const tableAuditingPolicyNameSchema = z
  .string()
  .min(1)
  .describe("The name of the table auditing policy, for example default.");
const connectionPolicyNameSchema = z
  .string()
  .min(1)
  .describe("The name of the connection policy, for example default.");

const tableAuditingPolicyPropertiesSchema = z
  .object({
    auditLogsTableName: z.string().optional().describe("The audit logs table name."),
    auditingState: z.string().optional().describe("The state of the policy."),
    eventTypesToAudit: z.string().optional().describe("Comma-separated list of event types to audit."),
    fullAuditLogsTableName: z.string().optional().describe("The full audit logs table name."),
    retentionDays: z.string().optional().describe("The number of days to keep in the audit logs."),
    storageAccountKey: z.string().optional().describe("The key of the auditing storage account."),
    storageAccountName: z.string().optional().describe("The table storage account name."),
    storageAccountResourceGroupName: z
      .string()
      .optional()
      .describe("The table storage account resource group name."),
    storageAccountSecondaryKey: z.string().optional().describe("The secondary key of the auditing storage account."),
    storageAccountSubscriptionId: z.string().optional().describe("The table storage subscription Id."),
    storageTableEndpoint: z.string().optional().describe("The storage table endpoint."),
  })
  .strict();

const proxyResourceSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
  })
  .strict();

const serverAuditingPolicySchema: z.ZodType<ServerTableAuditingPolicy> = proxyResourceSchema
  .extend({
    kind: z.string().optional().describe("Resource kind."),
    location: z.string().optional().describe("Resource location."),
    properties: tableAuditingPolicyPropertiesSchema.optional().describe("The server table auditing policy properties."),
  })
  .strict();

const databaseAuditingPolicySchema: z.ZodType<DatabaseTableAuditingPolicy> = proxyResourceSchema
  .extend({
    kind: z.string().optional().describe("Resource kind."),
    location: z.string().optional().describe("Resource location."),
    properties: tableAuditingPolicyPropertiesSchema
      .extend({ useServerDefault: z.string().optional().describe("Whether server default is enabled or disabled.") })
      .strict()
      .optional()
      .describe("The database table auditing policy properties."),
  })
  .strict();

const connectionPolicySchema: z.ZodType<DatabaseConnectionPolicy> = proxyResourceSchema
  .extend({
    kind: z.string().optional().describe("Resource kind."),
    location: z.string().optional().describe("Resource location."),
    properties: z
      .object({
        proxyDnsName: z.string().optional().describe("The fully qualified host name of the auditing proxy."),
        proxyPort: z.string().optional().describe("The port number of the auditing proxy."),
        redirectionState: z.string().optional().describe("The state of proxy redirection."),
        securityEnabledAccess: z.string().optional().describe("The state of security access."),
        state: z.string().optional().describe("The connection policy state."),
        useServerDefault: z.string().optional().describe("Whether server default is enabled or disabled."),
        visibility: z.string().optional().describe("The visibility of the auditing proxy."),
      })
      .strict()
      .optional()
      .describe("The database connection policy properties."),
  })
  .strict();

const serverScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
  })
  .strict();

const serverPolicyKeySchema = serverScopeSchema
  .extend({ tableAuditingPolicyName: tableAuditingPolicyNameSchema })
  .strict();

const serverPolicyCreateSchema = serverPolicyKeySchema
  .extend({ body: serverAuditingPolicySchema.describe("The server table auditing policy.") })
  .strict();

const databaseScopeSchema = serverScopeSchema.extend({ databaseName: databaseNameSchema }).strict();

const databasePolicyKeySchema = databaseScopeSchema
  .extend({ tableAuditingPolicyName: tableAuditingPolicyNameSchema })
  .strict();

const databasePolicyCreateSchema = databasePolicyKeySchema
  .extend({ body: databaseAuditingPolicySchema.describe("The database table auditing policy.") })
  .strict();

const connectionPolicyKeySchema = databaseScopeSchema
  .extend({ connectionPolicyName: connectionPolicyNameSchema })
  .strict();

const connectionPolicyCreateSchema = connectionPolicyKeySchema
  .extend({ body: connectionPolicySchema.describe("The database connection policy.") })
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

const SERVER_AUDITING_POLICIES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/auditingPolicies";
const DATABASE_AUDITING_POLICIES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/auditingPolicies";
const DATABASE_CONNECTION_POLICIES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/connectionPolicies/{connectionPolicyName}";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SqlTableAuditingClient): readonly McpTool[] {
  return [
    {
      name: "server_table_auditing_policies_list_by_server",
      description: "Lists a server's table auditing policies.",
      method: "GET",
      path: SERVER_AUDITING_POLICIES,
      operationId: "ServerTableAuditingPolicies_ListByServer",
      inputSchema: serverScopeSchema,
      handler: (input) =>
        run(
          serverScopeSchema,
          input,
          async (parsed): Promise<ServerTableAuditingPolicyListResult> =>
            client.listServerAuditingPolicies(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName)
        ),
    },
    {
      name: "server_table_auditing_policies_get",
      description: "Gets a server's table auditing policy.",
      method: "GET",
      path: `${SERVER_AUDITING_POLICIES}/{tableAuditingPolicyName}`,
      operationId: "ServerTableAuditingPolicies_Get",
      inputSchema: serverPolicyKeySchema,
      handler: (input) =>
        run(
          serverPolicyKeySchema,
          input,
          async (parsed): Promise<ServerTableAuditingPolicy> => client.getServerAuditingPolicy(parsed)
        ),
    },
    {
      name: "server_table_auditing_policies_create_or_update",
      description: "Creates or updates a server's table auditing policy.",
      method: "PUT",
      path: `${SERVER_AUDITING_POLICIES}/{tableAuditingPolicyName}`,
      operationId: "ServerTableAuditingPolicies_CreateOrUpdate",
      inputSchema: serverPolicyCreateSchema,
      handler: (input) =>
        run(
          serverPolicyCreateSchema,
          input,
          async (parsed): Promise<ServerTableAuditingPolicy> => client.createOrUpdateServerAuditingPolicy(parsed, parsed.body)
        ),
    },
    {
      name: "database_table_auditing_policies_list_by_database",
      description: "Lists a database's table auditing policies.",
      method: "GET",
      path: DATABASE_AUDITING_POLICIES,
      operationId: "DatabaseTableAuditingPolicies_ListByDatabase",
      inputSchema: databaseScopeSchema,
      handler: (input) =>
        run(
          databaseScopeSchema,
          input,
          async (parsed): Promise<DatabaseTableAuditingPolicyListResult> =>
            client.listDatabaseAuditingPolicies(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.databaseName
            )
        ),
    },
    {
      name: "database_table_auditing_policies_get",
      description: "Gets a database's table auditing policy.",
      method: "GET",
      path: `${DATABASE_AUDITING_POLICIES}/{tableAuditingPolicyName}`,
      operationId: "DatabaseTableAuditingPolicies_Get",
      inputSchema: databasePolicyKeySchema,
      handler: (input) =>
        run(
          databasePolicyKeySchema,
          input,
          async (parsed): Promise<DatabaseTableAuditingPolicy> => client.getDatabaseAuditingPolicy(parsed)
        ),
    },
    {
      name: "database_table_auditing_policies_create_or_update",
      description: "Creates or updates a database's table auditing policy.",
      method: "PUT",
      path: `${DATABASE_AUDITING_POLICIES}/{tableAuditingPolicyName}`,
      operationId: "DatabaseTableAuditingPolicies_CreateOrUpdate",
      inputSchema: databasePolicyCreateSchema,
      handler: (input) =>
        run(
          databasePolicyCreateSchema,
          input,
          async (parsed): Promise<DatabaseTableAuditingPolicy> =>
            client.createOrUpdateDatabaseAuditingPolicy(parsed, parsed.body)
        ),
    },
    {
      name: "database_connection_policies_get",
      description: "Gets a database's connection policy, which is used with table auditing.",
      method: "GET",
      path: DATABASE_CONNECTION_POLICIES,
      operationId: "DatabaseConnectionPolicies_Get",
      inputSchema: connectionPolicyKeySchema,
      handler: (input) =>
        run(
          connectionPolicyKeySchema,
          input,
          async (parsed): Promise<DatabaseConnectionPolicy> => client.getDatabaseConnectionPolicy(parsed)
        ),
    },
    {
      name: "database_connection_policies_create_or_update",
      description: "Creates or updates a database's connection policy, which is used with table auditing.",
      method: "PUT",
      path: DATABASE_CONNECTION_POLICIES,
      operationId: "DatabaseConnectionPolicies_CreateOrUpdate",
      inputSchema: connectionPolicyCreateSchema,
      handler: (input) =>
        run(
          connectionPolicyCreateSchema,
          input,
          async (parsed): Promise<DatabaseConnectionPolicy> =>
            client.createOrUpdateDatabaseConnectionPolicy(parsed, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SqlTableAuditingClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SqlTableAuditingClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SqlTableAuditingClient());
