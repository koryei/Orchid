import { z } from "zod";
import { ApiError, OrchidClient } from "./client";
import type { Catalog, Database, RenameTableRequest, Table } from "./client";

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

/** Semantic MCP server exposing every operation of the BigLake API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-biglake-v1-openapi";
const SERVER_VERSION = "0.0.1";

const resourceName = z
  .string()
  .min(1)
  .describe(
    "Resource name, e.g. projects/{project}/locations/{location}/catalogs/{catalog}/databases/{database}/tables/{table}"
  );
const parentName = z
  .string()
  .min(1)
  .describe("Parent resource, e.g. projects/{project}/locations/{location}");
const pageSize = z.number().int().min(1).optional().describe("Maximum number of resources to return");
const pageToken = z.string().min(1).optional().describe("Token from a previous list call");

const stringMap = z.record(z.string()).describe("User supplied key/value parameters");

const serdeInfoSchema = z
  .object({ serializationLib: z.string().optional() })
  .strict()
  .describe("Serializer and deserializer information");

const storageDescriptorSchema = z
  .object({
    inputFormat: z.string().optional(),
    outputFormat: z.string().optional(),
    locationUri: z.string().optional(),
    serdeInfo: serdeInfoSchema.optional(),
  })
  .strict()
  .describe("Physical storage information of the data");

const hiveTableOptionsSchema = z
  .object({
    parameters: stringMap.optional(),
    storageDescriptor: storageDescriptorSchema.optional(),
    tableType: z.string().optional(),
  })
  .strict()
  .describe("Options of a Hive table");

const tableBodySchema = z
  .object({
    name: z.string().optional(),
    etag: z.string().optional(),
    type: z.enum(["TYPE_UNSPECIFIED", "HIVE"]).optional(),
    hiveOptions: hiveTableOptionsSchema.optional(),
  })
  .strict()
  .describe("Table payload");

const catalogBodySchema = z.object({}).strict().describe("Catalog payload (server populated fields)");

const databaseBodySchema = z
  .object({
    type: z.enum(["TYPE_UNSPECIFIED", "HIVE"]).optional(),
    hiveOptions: z
      .object({ locationUri: z.string().optional(), parameters: stringMap.optional() })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Database payload");

const deleteTableSchema = z.object({ name: resourceName }).strict();
const getTableSchema = z.object({ name: resourceName }).strict();
const patchTableSchema = z
  .object({
    name: resourceName,
    updateMask: z.string().min(1).optional().describe("Field mask of the fields to update"),
    body: tableBodySchema,
  })
  .strict();
const renameTableSchema = z
  .object({
    name: resourceName,
    body: z.object({ newName: z.string().min(1) }).strict().describe("Rename request"),
  })
  .strict();
const listCatalogsSchema = z.object({ parent: parentName, pageSize, pageToken }).strict();
const createCatalogSchema = z
  .object({ parent: parentName, catalogId: z.string().min(1).optional(), body: catalogBodySchema })
  .strict();
const listDatabasesSchema = z.object({ parent: parentName, pageSize, pageToken }).strict();
const createDatabaseSchema = z
  .object({ parent: parentName, databaseId: z.string().min(1).optional(), body: databaseBodySchema })
  .strict();
const listTablesSchema = z
  .object({
    parent: parentName,
    pageSize,
    pageToken,
    view: z.enum(["TABLE_VIEW_UNSPECIFIED", "BASIC", "FULL"]).optional(),
  })
  .strict();
const createTableSchema = z
  .object({ parent: parentName, tableId: z.string().min(1).optional(), body: tableBodySchema })
  .strict();

function textResult(data: unknown): McpToolResult {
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
      name: "delete_table",
      description: "Deletes an existing table specified by the table ID (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "biglake.projects.locations.catalogs.databases.tables.delete",
      inputSchema: deleteTableSchema,
      handler: (input) =>
        run(deleteTableSchema, input, async (parsed): Promise<Table> => client.deleteTable(parsed.name)),
    },
    {
      name: "get_table",
      description: "Gets the table specified by the resource name (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "biglake.projects.locations.catalogs.databases.tables.get",
      inputSchema: getTableSchema,
      handler: (input) =>
        run(getTableSchema, input, async (parsed): Promise<Table> => client.getTable(parsed.name)),
    },
    {
      name: "patch_table",
      description: "Updates an existing table specified by the table ID (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "biglake.projects.locations.catalogs.databases.tables.patch",
      inputSchema: patchTableSchema,
      handler: (input) =>
        run(patchTableSchema, input, async (parsed): Promise<Table> =>
          client.patchTable(
            parsed.name,
            parsed.body as Table,
            parsed.updateMask === undefined ? {} : { updateMask: parsed.updateMask }
          )
        ),
    },
    {
      name: "rename_table",
      description: "Renames an existing table specified by the table ID (POST /v1/{name}:rename).",
      method: "POST",
      path: "/v1/{name}:rename",
      operationId: "biglake.projects.locations.catalogs.databases.tables.rename",
      inputSchema: renameTableSchema,
      handler: (input) =>
        run(renameTableSchema, input, async (parsed): Promise<Table> =>
          client.renameTable(parsed.name, parsed.body as RenameTableRequest)
        ),
    },
    {
      name: "list_catalogs",
      description: "Lists all catalogs in a specified project (GET /v1/{parent}/catalogs).",
      method: "GET",
      path: "/v1/{parent}/catalogs",
      operationId: "biglake.projects.locations.catalogs.list",
      inputSchema: listCatalogsSchema,
      handler: (input) =>
        run(listCatalogsSchema, input, async (parsed) =>
          client.listCatalogs(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "create_catalog",
      description: "Creates a new catalog (POST /v1/{parent}/catalogs).",
      method: "POST",
      path: "/v1/{parent}/catalogs",
      operationId: "biglake.projects.locations.catalogs.create",
      inputSchema: createCatalogSchema,
      handler: (input) =>
        run(createCatalogSchema, input, async (parsed): Promise<Catalog> =>
          client.createCatalog(
            parsed.parent,
            parsed.body as Catalog,
            parsed.catalogId === undefined ? {} : { catalogId: parsed.catalogId }
          )
        ),
    },
    {
      name: "list_databases",
      description: "Lists all databases in a specified catalog (GET /v1/{parent}/databases).",
      method: "GET",
      path: "/v1/{parent}/databases",
      operationId: "biglake.projects.locations.catalogs.databases.list",
      inputSchema: listDatabasesSchema,
      handler: (input) =>
        run(listDatabasesSchema, input, async (parsed) =>
          client.listDatabases(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "create_database",
      description: "Creates a new database (POST /v1/{parent}/databases).",
      method: "POST",
      path: "/v1/{parent}/databases",
      operationId: "biglake.projects.locations.catalogs.databases.create",
      inputSchema: createDatabaseSchema,
      handler: (input) =>
        run(createDatabaseSchema, input, async (parsed): Promise<Database> =>
          client.createDatabase(
            parsed.parent,
            parsed.body as Database,
            parsed.databaseId === undefined ? {} : { databaseId: parsed.databaseId }
          )
        ),
    },
    {
      name: "list_tables",
      description: "Lists all tables in a specified database (GET /v1/{parent}/tables).",
      method: "GET",
      path: "/v1/{parent}/tables",
      operationId: "biglake.projects.locations.catalogs.databases.tables.list",
      inputSchema: listTablesSchema,
      handler: (input) =>
        run(listTablesSchema, input, async (parsed) =>
          client.listTables(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            view: parsed.view,
          })
        ),
    },
    {
      name: "create_table",
      description: "Creates a new table (POST /v1/{parent}/tables).",
      method: "POST",
      path: "/v1/{parent}/tables",
      operationId: "biglake.projects.locations.catalogs.databases.tables.create",
      inputSchema: createTableSchema,
      handler: (input) =>
        run(createTableSchema, input, async (parsed): Promise<Table> =>
          client.createTable(
            parsed.parent,
            parsed.body as Table,
            parsed.tableId === undefined ? {} : { tableId: parsed.tableId }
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
