import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CompleteDatabaseRestoreDefinition,
  type ManagedDatabase,
  type ManagedDatabaseListResult,
  type ManagedDatabaseUpdate,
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

/** Semantic MCP server exposing every operation of the Azure SQL Managed Databases API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-manageddatabases-2017-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const COMPLETE_RESTORE_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Sql/locations/{locationName}/managedDatabaseRestoreAzureAsyncOperation/{operationId}/completeRestore";
const INSTANCE_DATABASES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases";
const DATABASE_PATH = `${INSTANCE_DATABASES_PATH}/{databaseName}`;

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
  .describe("The name of the resource group that contains the resource");

const managedInstanceNameSchema = z
  .string()
  .min(1)
  .describe("The name of the managed instance");

const databaseNameSchema = z.string().min(1).describe("The name of the database");

const propertiesSchema = z
  .object({
    catalogCollation: z.enum(["DATABASE_DEFAULT", "SQL_Latin1_General_CP1_CI_AS"]).optional(),
    collation: z.string().optional(),
    createMode: z.enum(["Default", "RestoreExternalBackup", "PointInTimeRestore", "Recovery"]).optional(),
    creationDate: z.string().optional(),
    defaultSecondaryLocation: z.string().optional(),
    earliestRestorePoint: z.string().optional(),
    failoverGroupId: z.string().optional(),
    recoverableDatabaseId: z.string().optional(),
    restorableDroppedDatabaseId: z.string().optional(),
    restorePointInTime: z.string().optional(),
    sourceDatabaseId: z.string().optional(),
    status: z
      .enum(["Online", "Offline", "Shutdown", "Creating", "Inaccessible", "Updating"])
      .optional(),
    storageContainerSasToken: z.string().optional(),
    storageContainerUri: z.string().optional(),
  })
  .strict();

const tagsSchema = z.record(z.string()).describe("Resource tags");

const databaseBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    tags: tagsSchema.optional(),
    properties: propertiesSchema.optional(),
  })
  .strict();

const databaseUpdateBodySchema = z
  .object({
    tags: tagsSchema.optional(),
    properties: propertiesSchema.optional(),
  })
  .strict();

const completeRestoreSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    locationName: z.string().min(1).describe("The name of the region where the resource is located"),
    operationId: z.string().min(1).describe("Management operation id that this request tries to complete"),
    lastBackupName: z.string().min(1).describe("The last backup name to apply"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByInstanceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const databaseSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    databaseName: databaseNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    databaseName: databaseNameSchema,
    body: databaseBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    databaseName: databaseNameSchema,
    body: databaseUpdateBodySchema,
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
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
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
      name: "managed_databases_complete_restore",
      description: `Completes the restore operation on a managed database from POST ${COMPLETE_RESTORE_PATH}.`,
      method: "POST",
      path: COMPLETE_RESTORE_PATH,
      operationId: "ManagedDatabases_CompleteRestore",
      inputSchema: completeRestoreSchema,
      handler: (input) =>
        run(completeRestoreSchema, input, async (parsed): Promise<void> => {
          const body: CompleteDatabaseRestoreDefinition = { lastBackupName: parsed.lastBackupName };
          await client.managedDatabasesCompleteRestore({
            subscriptionId: parsed.subscriptionId,
            locationName: parsed.locationName,
            operationId: parsed.operationId,
            body,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "managed_databases_list_by_instance",
      description: `Gets a list of managed databases from GET ${INSTANCE_DATABASES_PATH}.`,
      method: "GET",
      path: INSTANCE_DATABASES_PATH,
      operationId: "ManagedDatabases_ListByInstance",
      inputSchema: listByInstanceSchema,
      handler: (input) =>
        run(
          listByInstanceSchema,
          input,
          async (parsed): Promise<ManagedDatabaseListResult> =>
            client.managedDatabasesListByInstance({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              managedInstanceName: parsed.managedInstanceName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "managed_databases_delete",
      description: `Deletes a managed database from DELETE ${DATABASE_PATH}.`,
      method: "DELETE",
      path: DATABASE_PATH,
      operationId: "ManagedDatabases_Delete",
      inputSchema: databaseSchema,
      handler: (input) =>
        run(databaseSchema, input, async (parsed): Promise<void> => {
          await client.managedDatabasesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            managedInstanceName: parsed.managedInstanceName,
            databaseName: parsed.databaseName,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "managed_databases_get",
      description: `Gets a managed database from GET ${DATABASE_PATH}.`,
      method: "GET",
      path: DATABASE_PATH,
      operationId: "ManagedDatabases_Get",
      inputSchema: databaseSchema,
      handler: (input) =>
        run(
          databaseSchema,
          input,
          async (parsed): Promise<ManagedDatabase> =>
            client.managedDatabasesGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              managedInstanceName: parsed.managedInstanceName,
              databaseName: parsed.databaseName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "managed_databases_update",
      description: `Updates an existing database from PATCH ${DATABASE_PATH}.`,
      method: "PATCH",
      path: DATABASE_PATH,
      operationId: "ManagedDatabases_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<ManagedDatabase> => {
            const body: ManagedDatabaseUpdate = {
              tags: parsed.body.tags,
              properties: parsed.body.properties,
            };
            return client.managedDatabasesUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              managedInstanceName: parsed.managedInstanceName,
              databaseName: parsed.databaseName,
              body,
              apiVersion: parsed.apiVersion,
            });
          }
        ),
    },
    {
      name: "managed_databases_create_or_update",
      description: `Creates a new database or updates an existing database from PUT ${DATABASE_PATH}.`,
      method: "PUT",
      path: DATABASE_PATH,
      operationId: "ManagedDatabases_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ManagedDatabase> => {
            const body: ManagedDatabase = {
              location: parsed.body.location,
              tags: parsed.body.tags,
              properties: parsed.body.properties,
            };
            return client.managedDatabasesCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              managedInstanceName: parsed.managedInstanceName,
              databaseName: parsed.databaseName,
              body,
              apiVersion: parsed.apiVersion,
            });
          }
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
