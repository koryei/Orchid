import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Database,
  type DatabaseListResult,
  type DatabaseProperties,
  type DatabaseUpdate,
  type ImportExportDatabaseDefinition,
  type ImportExportOperationResult,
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

/** Semantic MCP server exposing every operation of the SQL Database management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-databases-2017-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SERVER_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";
const DATABASE_PATH = `${SERVER_PREFIX}/databases/{databaseName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for the request, e.g. 2017-03-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe(
    "The name of the resource group that contains the resource. You can obtain this value from the Azure Resource Manager API or the portal."
  );

const serverNameSchema = z.string().min(1).describe("The name of the server");

const databaseNameSchema = z.string().min(1).describe("The name of the database");

const elasticPoolNameSchema = z.string().min(1).describe("The name of the elastic pool");

const serverScopeSchema = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serverName: serverNameSchema,
};

const skuSchema: z.ZodType<Sku> = z
  .object({
    capacity: z.number().int().optional().describe("Capacity of the particular SKU"),
    family: z.string().optional().describe("The hardware generation of the SKU"),
    name: z.string().min(1).describe("The name of the SKU, e.g. S0"),
    size: z.string().optional().describe("Size of the particular SKU"),
    tier: z.string().optional().describe("The tier or edition of the SKU, e.g. Standard"),
  })
  .strict();

const databasePropertiesSchema: z.ZodType<DatabaseProperties> = z
  .object({
    catalogCollation: z.enum(["DATABASE_DEFAULT", "SQL_Latin1_General_CP1_CI_AS"]).optional(),
    collation: z.string().optional(),
    createMode: z
      .enum([
        "Default",
        "Copy",
        "Secondary",
        "OnlineSecondary",
        "PointInTimeRestore",
        "Restore",
        "Recovery",
        "RestoreExternalBackup",
        "RestoreExternalBackupSecondary",
        "RestoreLongTermRetentionBackup",
      ])
      .optional(),
    creationDate: z.string().optional(),
    currentServiceObjectiveName: z.string().optional(),
    databaseId: z.string().optional(),
    defaultSecondaryLocation: z.string().optional(),
    elasticPoolId: z.string().optional(),
    failoverGroupId: z.string().optional(),
    longTermRetentionBackupResourceId: z.string().optional(),
    maxSizeBytes: z.number().int().optional(),
    recoverableDatabaseId: z.string().optional(),
    recoveryServicesRecoveryPointId: z.string().optional(),
    restorableDroppedDatabaseId: z.string().optional(),
    restorePointInTime: z.string().optional(),
    sampleName: z
      .enum(["AdventureWorksLT", "WideWorldImportersStd", "WideWorldImportersFull"])
      .optional(),
    sourceDatabaseDeletionDate: z.string().optional(),
    sourceDatabaseId: z.string().optional(),
    status: z
      .enum([
        "Online",
        "Restoring",
        "RecoveryPending",
        "Recovering",
        "Suspect",
        "Offline",
        "Standby",
        "Shutdown",
        "EmergencyMode",
        "AutoClosed",
        "Copying",
        "Creating",
        "Inaccessible",
        "OfflineSecondary",
        "Pausing",
        "Paused",
        "Resuming",
        "Scaling",
      ])
      .optional(),
    zoneRedundant: z.boolean().optional(),
  })
  .strict();

const databaseSchema: z.ZodType<Database> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().min(1).describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    kind: z.string().optional(),
    properties: databasePropertiesSchema.optional(),
    sku: skuSchema.optional(),
  })
  .strict();

const databaseUpdateSchema: z.ZodType<DatabaseUpdate> = z
  .object({
    properties: databasePropertiesSchema.optional(),
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict();

const importExportDefinitionSchema: z.ZodType<ImportExportDatabaseDefinition> = z
  .object({
    administratorLogin: z.string().min(1).describe("Administrator login name"),
    administratorLoginPassword: z.string().min(1).describe("Administrator login password"),
    authenticationType: z.string().optional().describe("Authentication type"),
    databaseName: z.string().optional().describe("Name of the import database"),
    edition: z.string().optional().describe("Edition of the import database"),
    maxSizeBytes: z.string().optional().describe("Max size in bytes for the import database"),
    serviceObjectiveName: z.string().optional().describe("Service level objective name"),
    storageKey: z.string().min(1).describe("Storage key"),
    storageKeyType: z.string().min(1).describe("Storage key type"),
    storageUri: z.string().min(1).describe("Storage Uri"),
  })
  .strict();

const listSchema = z
  .object({
    ...serverScopeSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByElasticPoolSchema = z
  .object({
    ...serverScopeSchema,
    elasticPoolName: elasticPoolNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const databaseSchemaParams = z
  .object({
    ...serverScopeSchema,
    databaseName: databaseNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...serverScopeSchema,
    databaseName: databaseNameSchema,
    body: databaseSchema.describe("The requested database resource state"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateSchema = z
  .object({
    ...serverScopeSchema,
    databaseName: databaseNameSchema,
    body: databaseUpdateSchema.describe("The requested database resource state"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const exportSchema = z
  .object({
    ...serverScopeSchema,
    databaseName: databaseNameSchema,
    body: importExportDefinitionSchema.describe("The database export request parameters"),
    apiVersion: apiVersionSchema,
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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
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
      description: `Gets a list of databases from GET ${SERVER_PREFIX}/databases.`,
      method: "GET",
      path: `${SERVER_PREFIX}/databases`,
      operationId: "Databases_ListByServer",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed): Promise<DatabaseListResult> =>
          client.databasesListByServer({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "databases_list_by_elastic_pool",
      description: `Gets a list of databases in an elastic pool from GET ${SERVER_PREFIX}/elasticPools/{elasticPoolName}/databases.`,
      method: "GET",
      path: `${SERVER_PREFIX}/elasticPools/{elasticPoolName}/databases`,
      operationId: "Databases_ListByElasticPool",
      inputSchema: listByElasticPoolSchema,
      handler: (input) =>
        run(listByElasticPoolSchema, input, (parsed): Promise<DatabaseListResult> =>
          client.databasesListByElasticPool({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            elasticPoolName: parsed.elasticPoolName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "databases_get",
      description: `Gets a database from GET ${DATABASE_PATH}.`,
      method: "GET",
      path: DATABASE_PATH,
      operationId: "Databases_Get",
      inputSchema: databaseSchemaParams,
      handler: (input) =>
        run(databaseSchemaParams, input, (parsed): Promise<Database> =>
          client.databasesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            databaseName: parsed.databaseName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "databases_create_or_update",
      description: `Creates a new database or updates an existing database from PUT ${DATABASE_PATH}.`,
      method: "PUT",
      path: DATABASE_PATH,
      operationId: "Databases_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, (parsed): Promise<Database> =>
          client.databasesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            databaseName: parsed.databaseName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "databases_update",
      description: `Updates an existing database from PATCH ${DATABASE_PATH}.`,
      method: "PATCH",
      path: DATABASE_PATH,
      operationId: "Databases_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, (parsed): Promise<Database> =>
          client.databasesUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            databaseName: parsed.databaseName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "databases_delete",
      description: `Deletes the database from DELETE ${DATABASE_PATH}.`,
      method: "DELETE",
      path: DATABASE_PATH,
      operationId: "Databases_Delete",
      inputSchema: databaseSchemaParams,
      handler: (input) =>
        run(databaseSchemaParams, input, async (parsed): Promise<null> => {
          await client.databasesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            databaseName: parsed.databaseName,
            apiVersion: parsed.apiVersion,
          });
          return null;
        }),
    },
    {
      name: "databases_export",
      description: `Exports a database from POST ${DATABASE_PATH}/export.`,
      method: "POST",
      path: `${DATABASE_PATH}/export`,
      operationId: "Databases_Export",
      inputSchema: exportSchema,
      handler: (input) =>
        run(exportSchema, input, (parsed): Promise<ImportExportOperationResult> =>
          client.databasesExport({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            databaseName: parsed.databaseName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "databases_pause",
      description: `Pauses a database from POST ${DATABASE_PATH}/pause.`,
      method: "POST",
      path: `${DATABASE_PATH}/pause`,
      operationId: "Databases_Pause",
      inputSchema: databaseSchemaParams,
      handler: (input) =>
        run(databaseSchemaParams, input, (parsed): Promise<Database> =>
          client.databasesPause({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            databaseName: parsed.databaseName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "databases_resume",
      description: `Resumes a database from POST ${DATABASE_PATH}/resume.`,
      method: "POST",
      path: `${DATABASE_PATH}/resume`,
      operationId: "Databases_Resume",
      inputSchema: databaseSchemaParams,
      handler: (input) =>
        run(databaseSchemaParams, input, (parsed): Promise<Database> =>
          client.databasesResume({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            databaseName: parsed.databaseName,
            apiVersion: parsed.apiVersion,
          })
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
