import { z } from "zod";
import {
  ApiError,
  COLUMN_DATA_TYPES,
  SqlManagedDatabaseSchemaClient,
  type DatabaseColumn,
  type DatabaseColumnListResult,
  type DatabaseSchema,
  type DatabaseSchemaListResult,
  type DatabaseTable,
  type DatabaseTableListResult,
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

/** A tool listing entry as returned by the MCP `tools/list` method. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the managed database schema API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-manageddatabaseschema-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const scopeShape = {
  subscriptionId: z.string().min(1).describe("The subscription ID that identifies an Azure subscription."),
  resourceGroupName: z
    .string()
    .min(1)
    .describe("The name of the resource group that contains the resource."),
  managedInstanceName: z.string().min(1).describe("The name of the managed instance."),
  databaseName: z.string().min(1).describe("The name of the database."),
};

const filterSchema = z
  .string()
  .describe("An OData filter expression that filters elements in the collection.")
  .optional();

const scopeSchema = z.object(scopeShape).strict();

const schemaScopeSchema = z.object({ ...scopeShape, schemaName: z.string().min(1).describe("The name of the schema.") }).strict();

const tableScopeSchema = z
  .object({
    ...scopeShape,
    schemaName: z.string().min(1).describe("The name of the schema."),
    tableName: z.string().min(1).describe("The name of the table."),
  })
  .strict();

const columnScopeSchema = z
  .object({
    ...scopeShape,
    schemaName: z.string().min(1).describe("The name of the schema."),
    tableName: z.string().min(1).describe("The name of the table."),
    columnName: z.string().min(1).describe("The name of the column."),
  })
  .strict();

const listSchema = z.object({ ...scopeShape, filter: filterSchema }).strict();

const schemaListSchema = z.object({ ...scopeShape, schemaName: z.string().min(1), filter: filterSchema }).strict();

const tableListSchema = z
  .object({ ...scopeShape, schemaName: z.string().min(1), tableName: z.string().min(1), filter: filterSchema })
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

/**
 * Describe the semantic shape of one managed database column resource.
 *
 * @param column A column returned by the API.
 * @returns A compact, human readable summary of the column.
 */
export function describeColumn(column: DatabaseColumn): string {
  const kind = column.properties?.columnType;
  const label = column.name ?? column.id ?? "unknown";
  return kind === undefined ? label : `${label}: ${kind}`;
}

/** Every column data type the API can return, as exposed to MCP clients. */
export const MCP_COLUMN_DATA_TYPES: readonly string[] = COLUMN_DATA_TYPES;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SqlManagedDatabaseSchemaClient): readonly McpTool[] {
  return [
    {
      name: "managed_database_schemas_list_by_database",
      description:
        "Lists the schemas of a managed database. Supports an OData $filter expression and returns the value array plus nextLink.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas",
      operationId: "ManagedDatabaseSchemas_ListByDatabase",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<DatabaseSchemaListResult> =>
            client.listDatabaseSchemas(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                managedInstanceName: parsed.managedInstanceName,
                databaseName: parsed.databaseName,
              },
              { filter: parsed.filter }
            )
        ),
    },
    {
      name: "managed_database_schemas_get",
      description: "Gets a single schema of a managed database by name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}",
      operationId: "ManagedDatabaseSchemas_Get",
      inputSchema: schemaScopeSchema,
      handler: (input) =>
        run(
          schemaScopeSchema,
          input,
          async (parsed): Promise<DatabaseSchema> =>
            client.getDatabaseSchema({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              managedInstanceName: parsed.managedInstanceName,
              databaseName: parsed.databaseName,
              schemaName: parsed.schemaName,
            })
        ),
    },
    {
      name: "managed_database_tables_list_by_schema",
      description:
        "Lists the tables of a schema in a managed database. Supports an OData $filter expression and returns the value array plus nextLink.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}/tables",
      operationId: "ManagedDatabaseTables_ListBySchema",
      inputSchema: schemaListSchema,
      handler: (input) =>
        run(
          schemaListSchema,
          input,
          async (parsed): Promise<DatabaseTableListResult> =>
            client.listDatabaseTables(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                managedInstanceName: parsed.managedInstanceName,
                databaseName: parsed.databaseName,
                schemaName: parsed.schemaName,
              },
              { filter: parsed.filter }
            )
        ),
    },
    {
      name: "managed_database_tables_get",
      description: "Gets a single table of a schema in a managed database by name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}",
      operationId: "ManagedDatabaseTables_Get",
      inputSchema: tableScopeSchema,
      handler: (input) =>
        run(
          tableScopeSchema,
          input,
          async (parsed): Promise<DatabaseTable> =>
            client.getDatabaseTable({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              managedInstanceName: parsed.managedInstanceName,
              databaseName: parsed.databaseName,
              schemaName: parsed.schemaName,
              tableName: parsed.tableName,
            })
        ),
    },
    {
      name: "managed_database_columns_list_by_table",
      description:
        "Lists the columns of a table in a managed database. Supports an OData $filter expression and returns the value array plus nextLink.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/columns",
      operationId: "ManagedDatabaseColumns_ListByTable",
      inputSchema: tableListSchema,
      handler: (input) =>
        run(
          tableListSchema,
          input,
          async (parsed): Promise<DatabaseColumnListResult> =>
            client.listDatabaseColumns(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                managedInstanceName: parsed.managedInstanceName,
                databaseName: parsed.databaseName,
                schemaName: parsed.schemaName,
                tableName: parsed.tableName,
              },
              { filter: parsed.filter }
            )
        ),
    },
    {
      name: "managed_database_columns_get",
      description: "Gets a single column of a table in a managed database by name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/columns/{columnName}",
      operationId: "ManagedDatabaseColumns_Get",
      inputSchema: columnScopeSchema,
      handler: (input) =>
        run(
          columnScopeSchema,
          input,
          async (parsed): Promise<DatabaseColumn> =>
            client.getDatabaseColumn({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              managedInstanceName: parsed.managedInstanceName,
              databaseName: parsed.databaseName,
              schemaName: parsed.schemaName,
              tableName: parsed.tableName,
              columnName: parsed.columnName,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SqlManagedDatabaseSchemaClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SqlManagedDatabaseSchemaClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SqlManagedDatabaseSchemaClient());
