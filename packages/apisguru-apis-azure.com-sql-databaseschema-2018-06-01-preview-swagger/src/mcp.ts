import { z } from "zod";
import {
  ApiError,
  COLUMN_PATH,
  COLUMNS_PATH,
  OrchidClient,
  SCHEMA_PATH,
  SCHEMAS_PATH,
  TABLE_PATH,
  TABLES_PATH,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Database Schema API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-sql-databaseschema-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const databaseFields = {
  resourceGroupName: z
    .string()
    .min(1)
    .max(90)
    .describe("The name of the resource group that contains the resource, e.g. myRG"),
  serverName: z.string().min(1).max(63).describe("The name of the SQL server, e.g. serverName"),
  databaseName: z.string().min(1).max(128).describe("The name of the database, e.g. myDatabase"),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("The API version to use for the request, e.g. 2018-06-01-preview"),
};

const filterField = z
  .string()
  .min(1)
  .optional()
  .describe("An OData filter expression that filters elements in the collection");

const schemaFields = {
  ...databaseFields,
  schemaName: z.string().min(1).max(128).describe("The name of the schema, e.g. dbo"),
};

const tableFields = {
  ...schemaFields,
  tableName: z.string().min(1).max(128).describe("The name of the table, e.g. table1"),
};

const columnFields = {
  ...tableFields,
  columnName: z.string().min(1).max(128).describe("The name of the column, e.g. column1"),
};

const listSchemasSchema = z.object({ ...databaseFields, filter: filterField }).strict();

const getSchemaSchema = z.object({ ...schemaFields }).strict();

const listTablesSchema = z.object({ ...schemaFields, filter: filterField }).strict();

const getTableSchema = z.object({ ...tableFields }).strict();

const listColumnsSchema = z.object({ ...tableFields, filter: filterField }).strict();

const getColumnSchema = z.object({ ...columnFields }).strict();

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
      name: "database_schemas_list_by_database",
      description:
        "Lists the database schemas of a SQL database (GET .../databases/{databaseName}/schemas).",
      method: "GET",
      path: SCHEMAS_PATH,
      operationId: "DatabaseSchemas_ListByDatabase",
      inputSchema: listSchemasSchema,
      handler: (input) =>
        run(listSchemasSchema, input, async (parsed): Promise<DatabaseSchemaListResult> =>
          client.databaseSchemasListByDatabase({
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            databaseName: parsed.databaseName,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "database_schemas_get",
      description: "Gets one database schema by name (GET .../schemas/{schemaName}).",
      method: "GET",
      path: SCHEMA_PATH,
      operationId: "DatabaseSchemas_Get",
      inputSchema: getSchemaSchema,
      handler: (input) =>
        run(getSchemaSchema, input, async (parsed): Promise<DatabaseSchema> =>
          client.databaseSchemasGet({
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            databaseName: parsed.databaseName,
            schemaName: parsed.schemaName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "database_tables_list_by_schema",
      description:
        "Lists the tables of a database schema (GET .../schemas/{schemaName}/tables).",
      method: "GET",
      path: TABLES_PATH,
      operationId: "DatabaseTables_ListBySchema",
      inputSchema: listTablesSchema,
      handler: (input) =>
        run(listTablesSchema, input, async (parsed): Promise<DatabaseTableListResult> =>
          client.databaseTablesListBySchema({
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            databaseName: parsed.databaseName,
            schemaName: parsed.schemaName,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "database_tables_get",
      description: "Gets one database table by name (GET .../tables/{tableName}).",
      method: "GET",
      path: TABLE_PATH,
      operationId: "DatabaseTables_Get",
      inputSchema: getTableSchema,
      handler: (input) =>
        run(getTableSchema, input, async (parsed): Promise<DatabaseTable> =>
          client.databaseTablesGet({
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            databaseName: parsed.databaseName,
            schemaName: parsed.schemaName,
            tableName: parsed.tableName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "database_columns_list_by_table",
      description:
        "Lists the columns of a database table (GET .../tables/{tableName}/columns).",
      method: "GET",
      path: COLUMNS_PATH,
      operationId: "DatabaseColumns_ListByTable",
      inputSchema: listColumnsSchema,
      handler: (input) =>
        run(listColumnsSchema, input, async (parsed): Promise<DatabaseColumnListResult> =>
          client.databaseColumnsListByTable({
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            databaseName: parsed.databaseName,
            schemaName: parsed.schemaName,
            tableName: parsed.tableName,
            filter: parsed.filter,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "database_columns_get",
      description: "Gets one database column by name (GET .../columns/{columnName}).",
      method: "GET",
      path: COLUMN_PATH,
      operationId: "DatabaseColumns_Get",
      inputSchema: getColumnSchema,
      handler: (input) =>
        run(getColumnSchema, input, async (parsed): Promise<DatabaseColumn> =>
          client.databaseColumnsGet({
            resourceGroupName: parsed.resourceGroupName,
            serverName: parsed.serverName,
            databaseName: parsed.databaseName,
            schemaName: parsed.schemaName,
            tableName: parsed.tableName,
            columnName: parsed.columnName,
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

export type { ClientOptions };
