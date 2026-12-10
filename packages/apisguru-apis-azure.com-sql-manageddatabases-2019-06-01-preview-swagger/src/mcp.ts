import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every operation of the Managed Databases API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-manageddatabases-2019-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const INSTANCE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}";
const DATABASE_PATH = `${INSTANCE_BASE}/databases/{databaseName}`;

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

const managedInstanceNameSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[A-Za-z0-9][A-Za-z0-9-]*$/)
  .describe("The name of the managed instance.");

const databaseNameSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The name of the managed database.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-06-01-preview).");

const catalogCollationSchema = z
  .enum(["DATABASE_DEFAULT", "SQL_Latin1_General_CP1_CI_AS"])
  .describe("Collation of the metadata catalog.");

const createModeSchema = z
  .enum(["Default", "RestoreExternalBackup", "PointInTimeRestore", "Recovery"])
  .describe("Managed database create mode used when the database is created.");

const databasePropertiesSchema = z
  .object({
    catalogCollation: catalogCollationSchema.optional(),
    collation: z.string().describe("Collation of the managed database.").optional(),
    createMode: createModeSchema.optional(),
    recoverableDatabaseId: z.string().describe("Recoverable database resource identifier.").optional(),
    restorableDroppedDatabaseId: z.string().describe("Restorable dropped database resource id.").optional(),
    restorePointInTime: z
      .string()
      .datetime({ offset: true })
      .describe("Point in time (ISO8601) of the source database to restore.")
      .optional(),
    sourceDatabaseId: z.string().describe("Source database resource identifier.").optional(),
    storageContainerSasToken: z.string().describe("Storage container SAS token.").optional(),
    storageContainerUri: z.string().describe("Storage container URI holding the backups.").optional(),
  })
  .strict();

const managedDatabaseBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags: z.record(z.string()).describe("Resource tags.").optional(),
    properties: databasePropertiesSchema.optional(),
  })
  .strict();

const managedDatabaseUpdateBodySchema = z
  .object({
    tags: z.record(z.string()).describe("Resource tags.").optional(),
    properties: databasePropertiesSchema.optional(),
  })
  .strict();

const completeRestoreBodySchema = z
  .object({
    lastBackupName: z.string().min(1).describe("The last backup name to apply."),
  })
  .strict();

const instanceSchema = z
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

const databaseWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    databaseName: databaseNameSchema,
    body: managedDatabaseBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const databaseWithUpdateBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    databaseName: databaseNameSchema,
    body: managedDatabaseUpdateBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const databaseWithRestoreBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    databaseName: databaseNameSchema,
    body: completeRestoreBodySchema,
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

function instanceParams(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  managedInstanceName: string;
}): { subscriptionId: string; resourceGroupName: string; managedInstanceName: string } {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    managedInstanceName: parsed.managedInstanceName,
  };
}

function databaseParams(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  managedInstanceName: string;
  databaseName: string;
}): {
  subscriptionId: string;
  resourceGroupName: string;
  managedInstanceName: string;
  databaseName: string;
} {
  return { ...instanceParams(parsed), databaseName: parsed.databaseName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "managed_databases_list_by_instance",
      description:
        "Gets a list of managed databases in a managed instance (GET .../managedInstances/{managedInstanceName}/databases).",
      method: "GET",
      path: `${INSTANCE_BASE}/databases`,
      operationId: "ManagedDatabases_ListByInstance",
      inputSchema: instanceSchema,
      handler: (input) =>
        run(instanceSchema, input, async (parsed): Promise<ManagedDatabaseListResult> =>
          client.managedDatabasesListByInstance(instanceParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "managed_databases_delete",
      description: "Deletes a managed database (long running operation).",
      method: "DELETE",
      path: DATABASE_PATH,
      operationId: "ManagedDatabases_Delete",
      inputSchema: databaseSchema,
      handler: (input) =>
        run(databaseSchema, input, async (parsed): Promise<void> =>
          client.managedDatabasesDelete(databaseParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "managed_databases_get",
      description: "Gets a managed database by name.",
      method: "GET",
      path: DATABASE_PATH,
      operationId: "ManagedDatabases_Get",
      inputSchema: databaseSchema,
      handler: (input) =>
        run(databaseSchema, input, async (parsed): Promise<ManagedDatabase> =>
          client.managedDatabasesGet(databaseParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "managed_databases_update",
      description: "Updates an existing managed database (long running operation).",
      method: "PATCH",
      path: DATABASE_PATH,
      operationId: "ManagedDatabases_Update",
      inputSchema: databaseWithUpdateBodySchema,
      handler: (input) =>
        run(databaseWithUpdateBodySchema, input, async (parsed): Promise<ManagedDatabase> =>
          client.managedDatabasesUpdate(
            databaseParams(parsed),
            parsed.body as ManagedDatabaseUpdate,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "managed_databases_create_or_update",
      description: "Creates a new managed database or updates an existing one (long running operation).",
      method: "PUT",
      path: DATABASE_PATH,
      operationId: "ManagedDatabases_CreateOrUpdate",
      inputSchema: databaseWithBodySchema,
      handler: (input) =>
        run(databaseWithBodySchema, input, async (parsed): Promise<ManagedDatabase> =>
          client.managedDatabasesCreateOrUpdate(
            databaseParams(parsed),
            parsed.body as ManagedDatabase,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "managed_databases_complete_restore",
      description: "Completes the restore operation on a managed database (long running operation).",
      method: "POST",
      path: `${DATABASE_PATH}/completeRestore`,
      operationId: "ManagedDatabases_CompleteRestore",
      inputSchema: databaseWithRestoreBodySchema,
      handler: (input) =>
        run(databaseWithRestoreBodySchema, input, async (parsed): Promise<void> =>
          client.managedDatabasesCompleteRestore(
            databaseParams(parsed),
            parsed.body as CompleteDatabaseRestoreDefinition,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "managed_databases_list_inaccessible_by_instance",
      description: "Gets a list of inaccessible managed databases in a managed instance.",
      method: "GET",
      path: `${INSTANCE_BASE}/inaccessibleManagedDatabases`,
      operationId: "ManagedDatabases_ListInaccessibleByInstance",
      inputSchema: instanceSchema,
      handler: (input) =>
        run(instanceSchema, input, async (parsed): Promise<ManagedDatabaseListResult> =>
          client.managedDatabasesListInaccessibleByInstance(instanceParams(parsed), {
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

export type { ClientOptions } from "./client";
