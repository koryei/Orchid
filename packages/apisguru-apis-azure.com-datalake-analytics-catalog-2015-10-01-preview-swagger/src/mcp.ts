import { z } from "zod";
import {
  ApiError,
  CatalogClient,
  type CatalogSecretParameters,
  type ListParams,
  type USqlAssembly,
  type USqlAssemblyList,
  type USqlCredential,
  type USqlCredentialList,
  type USqlDatabase,
  type USqlDatabaseList,
  type USqlExternalDataSource,
  type USqlExternalDataSourceList,
  type USqlProcedure,
  type USqlProcedureList,
  type USqlSchema,
  type USqlSchemaList,
  type USqlSecret,
  type USqlTable,
  type USqlTableList,
  type USqlTablePartition,
  type USqlTablePartitionList,
  type USqlTableStatistics,
  type USqlTableStatisticsList,
  type USqlTableType,
  type USqlTableTypeList,
  type USqlTableValuedFunction,
  type USqlTableValuedFunctionList,
  type USqlTypeList,
  type USqlView,
  type USqlViewList,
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

/** Semantic MCP server exposing every operation of the Data Lake Analytics Catalog API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-datalake-analytics-catalog-2015-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const databaseNameSchema = z.string().min(1).describe("The name of the database.");
const schemaNameSchema = z.string().min(1).describe("The name of the schema.");
const tableNameSchema = z.string().min(1).describe("The name of the table.");
const assemblyNameSchema = z.string().min(1).describe("The name of the assembly.");
const credentialNameSchema = z.string().min(1).describe("The name of the credential.");
const externalDataSourceNameSchema = z.string().min(1).describe("The name of the external data source.");
const procedureNameSchema = z.string().min(1).describe("The name of the procedure.");
const partitionNameSchema = z.string().min(1).describe("The name of the table partition.");
const statisticsNameSchema = z.string().min(1).describe("The name of the table statistics.");
const tableTypeNameSchema = z.string().min(1).describe("The name of the table type.");
const tableValuedFunctionNameSchema = z.string().min(1).describe("The name of the table valued function.");
const viewNameSchema = z.string().min(1).describe("The name of the view.");
const secretNameSchema = z.string().min(1).describe("The name of the secret.");

const listQueryFields = {
  filter: z.string().optional().describe("OData filter. Optional."),
  top: z.number().int().nonnegative().optional().describe("The number of items to return. Optional."),
  skip: z
    .number()
    .int()
    .nonnegative()
    .optional()
    .describe("The number of items to skip over before returning elements. Optional."),
  expand: z
    .string()
    .optional()
    .describe("OData expansion: expand related resources in line with the retrieved resources. Optional."),
  select: z
    .string()
    .optional()
    .describe("OData Select statement limiting the properties on each entry. Optional."),
  orderby: z
    .string()
    .optional()
    .describe("OrderBy clause: comma-separated expressions with optional asc (default) or desc. Optional."),
  count: z
    .boolean()
    .optional()
    .describe("When true, requests a count of the matching resources in the response. Optional."),
} as const;

type ListQuery = z.infer<z.ZodObject<typeof listQueryFields>>;

const listQuerySchema = z.object({ ...listQueryFields }).strict();

const databaseListSchema = z.object({ databaseName: databaseNameSchema, ...listQueryFields }).strict();
const schemaListSchema = z
  .object({ databaseName: databaseNameSchema, schemaName: schemaNameSchema, ...listQueryFields })
  .strict();
const tableListSchema = z
  .object({
    databaseName: databaseNameSchema,
    schemaName: schemaNameSchema,
    tableName: tableNameSchema,
    ...listQueryFields,
  })
  .strict();

const databaseKeySchema = z.object({ databaseName: databaseNameSchema }).strict();
const assemblyKeySchema = z
  .object({ databaseName: databaseNameSchema, assemblyName: assemblyNameSchema })
  .strict();
const credentialKeySchema = z
  .object({ databaseName: databaseNameSchema, credentialName: credentialNameSchema })
  .strict();
const externalDataSourceKeySchema = z
  .object({ databaseName: databaseNameSchema, externalDataSourceName: externalDataSourceNameSchema })
  .strict();
const schemaKeySchema = z
  .object({ databaseName: databaseNameSchema, schemaName: schemaNameSchema })
  .strict();
const procedureKeySchema = z
  .object({ databaseName: databaseNameSchema, schemaName: schemaNameSchema, procedureName: procedureNameSchema })
  .strict();
const tableKeySchema = z
  .object({ databaseName: databaseNameSchema, schemaName: schemaNameSchema, tableName: tableNameSchema })
  .strict();
const partitionKeySchema = z
  .object({
    databaseName: databaseNameSchema,
    schemaName: schemaNameSchema,
    tableName: tableNameSchema,
    partitionName: partitionNameSchema,
  })
  .strict();
const statisticsKeySchema = z
  .object({
    databaseName: databaseNameSchema,
    schemaName: schemaNameSchema,
    tableName: tableNameSchema,
    statisticsName: statisticsNameSchema,
  })
  .strict();
const tableTypeKeySchema = z
  .object({ databaseName: databaseNameSchema, schemaName: schemaNameSchema, tableTypeName: tableTypeNameSchema })
  .strict();
const tableValuedFunctionKeySchema = z
  .object({
    databaseName: databaseNameSchema,
    schemaName: schemaNameSchema,
    tableValuedFunctionName: tableValuedFunctionNameSchema,
  })
  .strict();
const viewKeySchema = z
  .object({ databaseName: databaseNameSchema, schemaName: schemaNameSchema, viewName: viewNameSchema })
  .strict();
const secretKeySchema = z
  .object({ databaseName: databaseNameSchema, secretName: secretNameSchema })
  .strict();
const secretBodySchema = z
  .object({
    password: z.string().describe("The password for the secret to pass in."),
    uri: z.string().optional().describe("The URI identifier for the secret in the format <hostname>:<port>."),
  })
  .strict();
const secretWriteSchema = z
  .object({
    databaseName: databaseNameSchema,
    secretName: secretNameSchema,
    body: secretBodySchema.describe("The parameters required to create or modify the secret."),
  })
  .strict();

function toListParams(parsed: ListQuery): ListParams {
  return {
    filter: parsed.filter,
    top: parsed.top,
    skip: parsed.skip,
    expand: parsed.expand,
    select: parsed.select,
    orderby: parsed.orderby,
    count: parsed.count,
  };
}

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

function nullResult(): null {
  return null;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CatalogClient): readonly McpTool[] {
  return [
    {
      name: "catalog_list_databases",
      description: "Retrieves the list of databases from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases",
      operationId: "Catalog_ListDatabases",
      inputSchema: listQuerySchema,
      handler: (input) =>
        run(listQuerySchema, input, (parsed): Promise<USqlDatabaseList> => client.listDatabases(toListParams(parsed))),
    },
    {
      name: "catalog_get_database",
      description: "Retrieves the specified database from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}",
      operationId: "Catalog_GetDatabase",
      inputSchema: databaseKeySchema,
      handler: (input) =>
        run(
          databaseKeySchema,
          input,
          (parsed): Promise<USqlDatabase> => client.getDatabase(parsed.databaseName)
        ),
    },
    {
      name: "catalog_list_assemblies",
      description: "Retrieves the list of assemblies from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/assemblies",
      operationId: "Catalog_ListAssemblies",
      inputSchema: databaseListSchema,
      handler: (input) =>
        run(databaseListSchema, input, (parsed): Promise<USqlAssemblyList> =>
          client.listAssemblies(parsed.databaseName, toListParams(parsed))
        ),
    },
    {
      name: "catalog_get_assembly",
      description: "Retrieves the specified assembly from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/assemblies/{assemblyName}",
      operationId: "Catalog_GetAssembly",
      inputSchema: assemblyKeySchema,
      handler: (input) =>
        run(assemblyKeySchema, input, (parsed): Promise<USqlAssembly> =>
          client.getAssembly(parsed.databaseName, parsed.assemblyName)
        ),
    },
    {
      name: "catalog_list_credentials",
      description: "Retrieves the list of credentials from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/credentials",
      operationId: "Catalog_ListCredentials",
      inputSchema: databaseListSchema,
      handler: (input) =>
        run(databaseListSchema, input, (parsed): Promise<USqlCredentialList> =>
          client.listCredentials(parsed.databaseName, toListParams(parsed))
        ),
    },
    {
      name: "catalog_get_credential",
      description: "Retrieves the specified credential from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/credentials/{credentialName}",
      operationId: "Catalog_GetCredential",
      inputSchema: credentialKeySchema,
      handler: (input) =>
        run(credentialKeySchema, input, (parsed): Promise<USqlCredential> =>
          client.getCredential(parsed.databaseName, parsed.credentialName)
        ),
    },
    {
      name: "catalog_list_external_data_sources",
      description: "Retrieves the list of external data sources from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/externaldatasources",
      operationId: "Catalog_ListExternalDataSources",
      inputSchema: databaseListSchema,
      handler: (input) =>
        run(databaseListSchema, input, (parsed): Promise<USqlExternalDataSourceList> =>
          client.listExternalDataSources(parsed.databaseName, toListParams(parsed))
        ),
    },
    {
      name: "catalog_get_external_data_source",
      description: "Retrieves the specified external data source from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/externaldatasources/{externalDataSourceName}",
      operationId: "Catalog_GetExternalDataSource",
      inputSchema: externalDataSourceKeySchema,
      handler: (input) =>
        run(externalDataSourceKeySchema, input, (parsed): Promise<USqlExternalDataSource> =>
          client.getExternalDataSource(parsed.databaseName, parsed.externalDataSourceName)
        ),
    },
    {
      name: "catalog_list_schemas",
      description: "Retrieves the list of schemas from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/schemas",
      operationId: "Catalog_ListSchemas",
      inputSchema: databaseListSchema,
      handler: (input) =>
        run(databaseListSchema, input, (parsed): Promise<USqlSchemaList> =>
          client.listSchemas(parsed.databaseName, toListParams(parsed))
        ),
    },
    {
      name: "catalog_get_schema",
      description: "Retrieves the specified schema from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}",
      operationId: "Catalog_GetSchema",
      inputSchema: schemaKeySchema,
      handler: (input) =>
        run(schemaKeySchema, input, (parsed): Promise<USqlSchema> =>
          client.getSchema(parsed.databaseName, parsed.schemaName)
        ),
    },
    {
      name: "catalog_list_procedures",
      description: "Retrieves the list of procedures from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/procedures",
      operationId: "Catalog_ListProcedures",
      inputSchema: schemaListSchema,
      handler: (input) =>
        run(schemaListSchema, input, (parsed): Promise<USqlProcedureList> =>
          client.listProcedures(parsed.databaseName, parsed.schemaName, toListParams(parsed))
        ),
    },
    {
      name: "catalog_get_procedure",
      description: "Retrieves the specified procedure from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/procedures/{procedureName}",
      operationId: "Catalog_GetProcedure",
      inputSchema: procedureKeySchema,
      handler: (input) =>
        run(procedureKeySchema, input, (parsed): Promise<USqlProcedure> =>
          client.getProcedure(parsed.databaseName, parsed.schemaName, parsed.procedureName)
        ),
    },
    {
      name: "catalog_list_tables",
      description: "Retrieves the list of tables from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables",
      operationId: "Catalog_ListTables",
      inputSchema: schemaListSchema,
      handler: (input) =>
        run(schemaListSchema, input, (parsed): Promise<USqlTableList> =>
          client.listTables(parsed.databaseName, parsed.schemaName, toListParams(parsed))
        ),
    },
    {
      name: "catalog_get_table",
      description: "Retrieves the specified table from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}",
      operationId: "Catalog_GetTable",
      inputSchema: tableKeySchema,
      handler: (input) =>
        run(tableKeySchema, input, (parsed): Promise<USqlTable> =>
          client.getTable(parsed.databaseName, parsed.schemaName, parsed.tableName)
        ),
    },
    {
      name: "catalog_list_table_partitions",
      description: "Retrieves the list of table partitions from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/partitions",
      operationId: "Catalog_ListTablePartitions",
      inputSchema: tableListSchema,
      handler: (input) =>
        run(tableListSchema, input, (parsed): Promise<USqlTablePartitionList> =>
          client.listTablePartitions(
            parsed.databaseName,
            parsed.schemaName,
            parsed.tableName,
            toListParams(parsed)
          )
        ),
    },
    {
      name: "catalog_get_table_partition",
      description: "Retrieves the specified table partition from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/partitions/{partitionName}",
      operationId: "Catalog_GetTablePartition",
      inputSchema: partitionKeySchema,
      handler: (input) =>
        run(partitionKeySchema, input, (parsed): Promise<USqlTablePartition> =>
          client.getTablePartition(
            parsed.databaseName,
            parsed.schemaName,
            parsed.tableName,
            parsed.partitionName
          )
        ),
    },
    {
      name: "catalog_list_table_statistics",
      description: "Retrieves the list of table statistics from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/statistics",
      operationId: "Catalog_ListTableStatistics",
      inputSchema: tableListSchema,
      handler: (input) =>
        run(tableListSchema, input, (parsed): Promise<USqlTableStatisticsList> =>
          client.listTableStatistics(
            parsed.databaseName,
            parsed.schemaName,
            parsed.tableName,
            toListParams(parsed)
          )
        ),
    },
    {
      name: "catalog_get_table_statistic",
      description: "Retrieves the specified table statistics from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tables/{tableName}/statistics/{statisticsName}",
      operationId: "Catalog_GetTableStatistic",
      inputSchema: statisticsKeySchema,
      handler: (input) =>
        run(statisticsKeySchema, input, (parsed): Promise<USqlTableStatistics> =>
          client.getTableStatistic(
            parsed.databaseName,
            parsed.schemaName,
            parsed.tableName,
            parsed.statisticsName
          )
        ),
    },
    {
      name: "catalog_list_table_types",
      description: "Retrieves the list of table types from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tabletypes",
      operationId: "Catalog_ListTableTypes",
      inputSchema: schemaListSchema,
      handler: (input) =>
        run(schemaListSchema, input, (parsed): Promise<USqlTableTypeList> =>
          client.listTableTypes(parsed.databaseName, parsed.schemaName, toListParams(parsed))
        ),
    },
    {
      name: "catalog_get_table_type",
      description: "Retrieves the specified table type from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tabletypes/{tableTypeName}",
      operationId: "Catalog_GetTableType",
      inputSchema: tableTypeKeySchema,
      handler: (input) =>
        run(tableTypeKeySchema, input, (parsed): Promise<USqlTableType> =>
          client.getTableType(parsed.databaseName, parsed.schemaName, parsed.tableTypeName)
        ),
    },
    {
      name: "catalog_list_table_valued_functions",
      description: "Retrieves the list of table valued functions from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tablevaluedfunctions",
      operationId: "Catalog_ListTableValuedFunctions",
      inputSchema: schemaListSchema,
      handler: (input) =>
        run(schemaListSchema, input, (parsed): Promise<USqlTableValuedFunctionList> =>
          client.listTableValuedFunctions(parsed.databaseName, parsed.schemaName, toListParams(parsed))
        ),
    },
    {
      name: "catalog_get_table_valued_function",
      description: "Retrieves the specified table valued function from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/tablevaluedfunctions/{tableValuedFunctionName}",
      operationId: "Catalog_GetTableValuedFunction",
      inputSchema: tableValuedFunctionKeySchema,
      handler: (input) =>
        run(tableValuedFunctionKeySchema, input, (parsed): Promise<USqlTableValuedFunction> =>
          client.getTableValuedFunction(
            parsed.databaseName,
            parsed.schemaName,
            parsed.tableValuedFunctionName
          )
        ),
    },
    {
      name: "catalog_list_types",
      description: "Retrieves the list of types within the specified database and schema from the catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/types",
      operationId: "Catalog_ListTypes",
      inputSchema: schemaListSchema,
      handler: (input) =>
        run(schemaListSchema, input, (parsed): Promise<USqlTypeList> =>
          client.listTypes(parsed.databaseName, parsed.schemaName, toListParams(parsed))
        ),
    },
    {
      name: "catalog_list_views",
      description: "Retrieves the list of views from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/views",
      operationId: "Catalog_ListViews",
      inputSchema: schemaListSchema,
      handler: (input) =>
        run(schemaListSchema, input, (parsed): Promise<USqlViewList> =>
          client.listViews(parsed.databaseName, parsed.schemaName, toListParams(parsed))
        ),
    },
    {
      name: "catalog_get_view",
      description: "Retrieves the specified view from the Data Lake Analytics catalog.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/schemas/{schemaName}/views/{viewName}",
      operationId: "Catalog_GetView",
      inputSchema: viewKeySchema,
      handler: (input) =>
        run(viewKeySchema, input, (parsed): Promise<USqlView> =>
          client.getView(parsed.databaseName, parsed.schemaName, parsed.viewName)
        ),
    },
    {
      name: "catalog_delete_all_secrets",
      description: "Deletes all secrets in the specified database.",
      method: "DELETE",
      path: "/catalog/usql/databases/{databaseName}/secrets",
      operationId: "Catalog_DeleteAllSecrets",
      inputSchema: databaseKeySchema,
      handler: (input) =>
        run(databaseKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteAllSecrets(parsed.databaseName);
          return nullResult();
        }),
    },
    {
      name: "catalog_delete_secret",
      description: "Deletes the specified secret in the specified database.",
      method: "DELETE",
      path: "/catalog/usql/databases/{databaseName}/secrets/{secretName}",
      operationId: "Catalog_DeleteSecret",
      inputSchema: secretKeySchema,
      handler: (input) =>
        run(secretKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteSecret(parsed.databaseName, parsed.secretName);
          return nullResult();
        }),
    },
    {
      name: "catalog_get_secret",
      description: "Gets the specified secret in the specified database.",
      method: "GET",
      path: "/catalog/usql/databases/{databaseName}/secrets/{secretName}",
      operationId: "Catalog_GetSecret",
      inputSchema: secretKeySchema,
      handler: (input) =>
        run(secretKeySchema, input, (parsed): Promise<USqlSecret> =>
          client.getSecret(parsed.databaseName, parsed.secretName)
        ),
    },
    {
      name: "catalog_update_secret",
      description: "Modifies the specified secret for use with external data sources in the specified database.",
      method: "PATCH",
      path: "/catalog/usql/databases/{databaseName}/secrets/{secretName}",
      operationId: "Catalog_UpdateSecret",
      inputSchema: secretWriteSchema,
      handler: (input) =>
        run(secretWriteSchema, input, (parsed): Promise<USqlSecret> =>
          client.updateSecret(parsed.databaseName, parsed.secretName, parsed.body as CatalogSecretParameters)
        ),
    },
    {
      name: "catalog_create_secret",
      description: "Creates the specified secret for use with external data sources in the specified database.",
      method: "PUT",
      path: "/catalog/usql/databases/{databaseName}/secrets/{secretName}",
      operationId: "Catalog_CreateSecret",
      inputSchema: secretWriteSchema,
      handler: (input) =>
        run(secretWriteSchema, input, (parsed): Promise<USqlSecret> =>
          client.createSecret(parsed.databaseName, parsed.secretName, parsed.body as CatalogSecretParameters)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CatalogClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CatalogClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CatalogClient());
