import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Database,
  type DatabaseListResult,
  type DatabaseProperties,
  type DatabaseUpdate,
  type ResourceMoveDefinition,
  type Sku,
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

/** Semantic MCP server exposing every operation of the Azure SQL Database API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-databases-2019-06-01-preview-swagger";
const SERVER_VERSION = "2019-06-01-preview";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z
  .string()
  .min(1)
  .optional()
  .describe("Name of the resource group that contains the resource");
const serverName = z.string().min(1).optional().describe("The name of the logical server");
const databaseName = z.string().min(1).describe("The name of the database");

const skuSchema = z
  .object({
    name: z.string().min(1).describe("The name of the SKU, e.g. S0 or GP_Gen5_2"),
    capacity: z.number().int().optional().describe("Capacity of the particular SKU"),
    family: z.string().optional().describe("Hardware generation of the SKU"),
    size: z.string().optional().describe("Size of the particular SKU"),
    tier: z.string().optional().describe("The tier or edition of the SKU"),
  })
  .strict();

const databasePropertiesSchema = z
  .object({
    collation: z.string().optional().describe("The collation of the database"),
    catalogCollation: z
      .enum(["DATABASE_DEFAULT", "SQL_Latin1_General_CP1_CI_AS"])
      .optional()
      .describe("Collation of the metadata catalog"),
    createMode: z
      .enum([
        "Default",
        "Copy",
        "Secondary",
        "PointInTimeRestore",
        "Restore",
        "Recovery",
        "RestoreExternalBackup",
        "RestoreExternalBackupSecondary",
        "RestoreLongTermRetentionBackup",
        "OnlineSecondary",
      ])
      .optional()
      .describe("Specifies the mode of database creation"),
    elasticPoolId: z.string().optional().describe("The resource identifier of the elastic pool"),
    licenseType: z.enum(["LicenseIncluded", "BasePrice"]).optional().describe("The license type to apply"),
    maxSizeBytes: z.number().int().optional().describe("The max size of the database expressed in bytes"),
    minCapacity: z.number().optional().describe("Minimal capacity that the database will always have allocated"),
    readScale: z.enum(["Enabled", "Disabled"]).optional().describe("The state of read-only routing"),
    restorePointInTime: z.string().optional().describe("Point in time (ISO8601) of the source database to restore"),
    sampleName: z
      .enum(["AdventureWorksLT", "WideWorldImportersStd", "WideWorldImportersFull"])
      .optional()
      .describe("The name of the sample schema to apply"),
    sourceDatabaseId: z.string().optional().describe("The resource identifier of the source database"),
    zoneRedundant: z.boolean().optional().describe("Whether the database is zone redundant"),
  })
  .strict();

const databaseBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    kind: z.string().optional().describe("Kind of database"),
    sku: skuSchema.optional(),
    properties: databasePropertiesSchema.optional(),
  })
  .strict();

const databaseUpdateBodySchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags"),
    sku: skuSchema.optional(),
    properties: databasePropertiesSchema.optional(),
  })
  .strict();

const resourceMoveDefinitionSchema = z
  .object({
    id: z.string().min(1).describe("The target ID for the resource (the new database resource id)"),
  })
  .strict();

const serverScopeSchema = z.object({ subscriptionId, resourceGroupName, serverName }).strict();
const databaseScopeSchema = z
  .object({ subscriptionId, resourceGroupName, serverName, databaseName })
  .strict();
const databaseMutationSchema = z
  .object({ subscriptionId, resourceGroupName, serverName, databaseName, body: databaseBodySchema })
  .strict();
const databasePatchSchema = z
  .object({ subscriptionId, resourceGroupName, serverName, databaseName, body: databaseUpdateBodySchema })
  .strict();
const databaseFailoverSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serverName,
    databaseName,
    replicaType: z
      .enum(["Primary", "ReadableSecondary"])
      .optional()
      .describe("The type of replica to be failed over"),
  })
  .strict();
const databaseRenameSchema = z
  .object({ subscriptionId, resourceGroupName, serverName, databaseName, body: resourceMoveDefinitionSchema })
  .strict();
const elasticPoolDatabasesSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serverName,
    elasticPoolName: z.string().min(1).describe("The name of the elastic pool"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "databases_list_by_server",
      description: "Gets a list of databases in a logical server.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases",
      operationId: "Databases_ListByServer",
      inputSchema: serverScopeSchema,
      handler: (input) =>
        run(
          serverScopeSchema,
          input,
          async (parsed): Promise<DatabaseListResult> => client.listByServer(parsed)
        ),
    },
    {
      name: "databases_delete",
      description: "Deletes the database.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}",
      operationId: "Databases_Delete",
      inputSchema: databaseScopeSchema,
      handler: (input) =>
        run(databaseScopeSchema, input, async (parsed): Promise<void> => {
          await client.deleteDatabase(parsed);
        }),
    },
    {
      name: "databases_get",
      description: "Gets a database.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}",
      operationId: "Databases_Get",
      inputSchema: databaseScopeSchema,
      handler: (input) =>
        run(databaseScopeSchema, input, async (parsed): Promise<Database> => client.getDatabase(parsed)),
    },
    {
      name: "databases_update",
      description: "Updates an existing database.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}",
      operationId: "Databases_Update",
      inputSchema: databasePatchSchema,
      handler: (input) =>
        run(databasePatchSchema, input, async (parsed): Promise<Database> => {
          const body: DatabaseUpdate = parsed.body;
          return client.updateDatabase(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
            },
            body
          );
        }),
    },
    {
      name: "databases_create_or_update",
      description: "Creates a new database or updates an existing database.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}",
      operationId: "Databases_CreateOrUpdate",
      inputSchema: databaseMutationSchema,
      handler: (input) =>
        run(databaseMutationSchema, input, async (parsed): Promise<Database> => {
          const body: Database = parsed.body;
          return client.createOrUpdateDatabase(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
            },
            body
          );
        }),
    },
    {
      name: "databases_failover",
      description: "Failovers a database.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/failover",
      operationId: "Databases_Failover",
      inputSchema: databaseFailoverSchema,
      handler: (input) =>
        run(databaseFailoverSchema, input, async (parsed): Promise<void> => {
          await client.failoverDatabase(parsed);
        }),
    },
    {
      name: "databases_rename",
      description: "Renames a database.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/move",
      operationId: "Databases_Rename",
      inputSchema: databaseRenameSchema,
      handler: (input) =>
        run(databaseRenameSchema, input, async (parsed): Promise<void> => {
          const body: ResourceMoveDefinition = parsed.body;
          await client.renameDatabase(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
              databaseName: parsed.databaseName,
            },
            body
          );
        }),
    },
    {
      name: "databases_pause",
      description: "Pauses a database.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/pause",
      operationId: "Databases_Pause",
      inputSchema: databaseScopeSchema,
      handler: (input) =>
        run(
          databaseScopeSchema,
          input,
          async (parsed): Promise<Database | undefined> => client.pauseDatabase(parsed)
        ),
    },
    {
      name: "databases_resume",
      description: "Resumes a database.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/resume",
      operationId: "Databases_Resume",
      inputSchema: databaseScopeSchema,
      handler: (input) =>
        run(
          databaseScopeSchema,
          input,
          async (parsed): Promise<Database | undefined> => client.resumeDatabase(parsed)
        ),
    },
    {
      name: "databases_upgrade_data_warehouse",
      description: "Upgrades a data warehouse.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/upgradeDataWarehouse",
      operationId: "Databases_UpgradeDataWarehouse",
      inputSchema: databaseScopeSchema,
      handler: (input) =>
        run(databaseScopeSchema, input, async (parsed): Promise<void> => {
          await client.upgradeDataWarehouse(parsed);
        }),
    },
    {
      name: "databases_list_by_elastic_pool",
      description: "Gets a list of databases in an elastic pool.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/elasticPools/{elasticPoolName}/databases",
      operationId: "Databases_ListByElasticPool",
      inputSchema: elasticPoolDatabasesSchema,
      handler: (input) =>
        run(
          elasticPoolDatabasesSchema,
          input,
          async (parsed): Promise<DatabaseListResult> =>
            client.listByElasticPool(parsed.elasticPoolName, {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
            })
        ),
    },
    {
      name: "databases_list_inaccessible_by_server",
      description: "Gets a list of inaccessible databases in a logical server.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/inaccessibleDatabases",
      operationId: "Databases_ListInaccessibleByServer",
      inputSchema: serverScopeSchema,
      handler: (input) =>
        run(
          serverScopeSchema,
          input,
          async (parsed): Promise<DatabaseListResult> => client.listInaccessibleByServer(parsed)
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

export type { ClientOptions, Database, DatabaseListResult, DatabaseProperties, DatabaseUpdate, Sku };
