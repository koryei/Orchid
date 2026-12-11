import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AclList,
  type USqlAssembly,
  type USqlAssemblyList,
  type USqlCredential,
  type USqlCredentialList,
  type USqlDatabase,
  type USqlDatabaseList,
  type USqlExternalDataSource,
  type USqlExternalDataSourceList,
  type USqlPackage,
  type USqlPackageList,
  type USqlProcedure,
  type USqlProcedureList,
  type USqlSchema,
  type USqlSchemaList,
  type USqlSecret,
  type USqlTable,
  type USqlTableFragmentList,
  type USqlTableList,
  type USqlTablePartition,
  type USqlTablePartitionList,
  type USqlTablePreview,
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
import { MAX_INPUT_DEPTH, assertSafeInput, redactSecrets } from "./guards";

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

/** Semantic MCP server exposing every catalog operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-datalake-analytics-catalog-2016-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const DATABASES_PATH = "/catalog/usql/databases";
const DATABASE_PATH = `${DATABASES_PATH}/{databaseName}`;
const SCHEMAS_PATH = `${DATABASE_PATH}/schemas`;
const SCHEMA_PATH = `${SCHEMAS_PATH}/{schemaName}`;
const TABLES_PATH = `${SCHEMA_PATH}/tables`;
const TABLE_PATH = `${TABLES_PATH}/{tableName}`;
const TABLE_PARTITIONS_PATH = `${TABLE_PATH}/partitions`;
const TABLE_PARTITION_PATH = `${TABLE_PARTITIONS_PATH}/{partitionName}`;
const TABLE_STATISTICS_PATH = `${TABLE_PATH}/statistics`;
const TABLE_STATISTICS_ITEM_PATH = `${TABLE_STATISTICS_PATH}/{statisticsName}`;
const CREDENTIALS_PATH = `${DATABASE_PATH}/credentials`;
const CREDENTIAL_PATH = `${CREDENTIALS_PATH}/{credentialName}`;
const SECRETS_PATH = `${DATABASE_PATH}/secrets`;
const SECRET_PATH = `${SECRETS_PATH}/{secretName}`;
const EXTERNAL_DATA_SOURCES_PATH = `${DATABASE_PATH}/externaldatasources`;
const EXTERNAL_DATA_SOURCE_PATH = `${EXTERNAL_DATA_SOURCES_PATH}/{externalDataSourceName}`;
const PACKAGES_PATH = `${SCHEMA_PATH}/packages`;
const PACKAGE_PATH = `${PACKAGES_PATH}/{packageName}`;
const PROCEDURES_PATH = `${SCHEMA_PATH}/procedures`;
const PROCEDURE_PATH = `${PROCEDURES_PATH}/{procedureName}`;
const TABLE_TYPES_PATH = `${SCHEMA_PATH}/tabletypes`;
const TABLE_TYPE_PATH = `${TABLE_TYPES_PATH}/{tableTypeName}`;
const TABLE_VALUED_FUNCTIONS_PATH = `${SCHEMA_PATH}/tablevaluedfunctions`;
const TABLE_VALUED_FUNCTION_PATH = `${TABLE_VALUED_FUNCTIONS_PATH}/{tableValuedFunctionName}`;
const VIEWS_PATH = `${SCHEMA_PATH}/views`;
const VIEW_PATH = `${VIEWS_PATH}/{viewName}`;
const ACL_PATH = "/catalog/usql/acl";
const DATABASE_ACL_PATH = `${DATABASE_PATH}/acl`;

const NAME_PATTERN = /^[0-9a-zA-Z._ -]+$/;
const PATH_SEPARATOR_PATTERN = /[/\\\u0000-\u001f\u007f]/;

const nameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(NAME_PATTERN, "Must contain only letters, digits, dots, underscores, spaces and dashes")
  .refine((value) => !value.includes(".."), "Must not contain path traversal sequences")
  .refine((value) => !PATH_SEPARATOR_PATTERN.test(value), "Must not contain path separators or control characters");

const databaseNameSchema = nameSchema.describe("The name of the U-SQL database");
const schemaNameSchema = nameSchema.describe("The name of the schema within the database");
const tableNameSchema = nameSchema.describe("The name of the table");
const partitionNameSchema = nameSchema.describe("The name of the table partition");
const statisticsNameSchema = nameSchema.describe("The name of the table statistics");
const assemblyNameSchema = nameSchema.describe("The name of the assembly");
const credentialNameSchema = nameSchema.describe("The name of the credential");
const secretNameSchema = nameSchema.describe("The name of the secret");
const externalDataSourceNameSchema = nameSchema.describe("The name of the external data source");
const packageNameSchema = nameSchema.describe("The name of the package");
const procedureNameSchema = nameSchema.describe("The name of the procedure");
const tableTypeNameSchema = nameSchema.describe("The name of the table type");
const tableValuedFunctionNameSchema = nameSchema.describe("The name of the table valued function");
const viewNameSchema = nameSchema.describe("The name of the view");

const apiVersionSchema = z
  .string()
  .max(64)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}[0-9a-zA-Z.-]*$/, "Must be an API version such as 2016-11-01")
  .optional()
  .describe("Client API version override (defaults to 2016-11-01)");

const filterSchema = z.string().max(2_048).optional().describe("OData filter expression");
const topSchema = z.number().int().min(1).optional().describe("The number of items to return");
const skipSchema = z.number().int().min(0).optional().describe("The number of items to skip");
const selectSchema = z.string().max(2_048).optional().describe("OData select statement");
const orderbySchema = z.string().max(2_048).optional().describe("OData orderby clause");
const countSchema = z
  .boolean()
  .optional()
  .describe("Request a count of matching resources alongside the results");
const basicSchema = z
  .boolean()
  .optional()
  .describe("When true only database, schema, table name and version are returned for each table");
const maxRowsSchema = z.number().int().min(0).optional().describe("The maximum number of preview rows");
const maxColumnsSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("The maximum number of preview columns");
const cascadeSchema = z
  .boolean()
  .optional()
  .describe("Cascade the credential deletion to all dependent resources");

const listFields = {
  filter: filterSchema,
  top: topSchema,
  skip: skipSchema,
  select: selectSchema,
  orderby: orderbySchema,
  count: countSchema,
};

const listShape = { ...listFields, apiVersion: apiVersionSchema };
const tableListShape = { ...listShape, basic: basicSchema };
const previewShape = { maxRows: maxRowsSchema, maxColumns: maxColumnsSchema, apiVersion: apiVersionSchema };

const dbShape = { databaseName: databaseNameSchema, apiVersion: apiVersionSchema };
const schemaShape = { ...dbShape, schemaName: schemaNameSchema };
const tableShape = { ...schemaShape, tableName: tableNameSchema };

const aclTypeSchema = z.enum(["UserObj", "GroupObj", "Other", "User", "Group"]);
const permissionSchema = z.enum(["None", "Use", "Create", "Drop", "Alter", "Write", "All"]);

const aclGrantSchema = z
  .object({
    aceType: aclTypeSchema.describe("The ACL entry type"),
    principalId: z.string().uuid().describe("The Azure AD object ID of the user or group"),
    permission: permissionSchema.describe("The permission granted by the ACL entry"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const aclRevokeSchema = z
  .object({
    aceType: aclTypeSchema.describe("The ACL entry type"),
    principalId: z.string().uuid().describe("The Azure AD object ID of the user or group"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const aclGrantToDatabaseSchema = z.object({ databaseName: databaseNameSchema, ...aclGrantSchema.shape }).strict();
const aclRevokeFromDatabaseSchema = z
  .object({ databaseName: databaseNameSchema, ...aclRevokeSchema.shape })
  .strict();

const credentialCreateSchema = z
  .object({
    databaseName: databaseNameSchema,
    credentialName: credentialNameSchema,
    password: z.string().min(1).max(2_048).describe("The password for the credential"),
    uri: z.string().min(1).max(2_048).describe("The URI identifier of the data source, in the format host:port"),
    userId: z.string().min(1).max(2_048).describe("The object identifier of the user associated with the credential"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const credentialUpdateSchema = z
  .object({
    databaseName: databaseNameSchema,
    credentialName: credentialNameSchema,
    newPassword: z.string().max(2_048).optional().describe("The new password for the credential"),
    password: z.string().max(2_048).optional().describe("The current password for the credential"),
    uri: z.string().max(2_048).optional().describe("The URI identifier of the data source, in the format host:port"),
    userId: z.string().max(2_048).optional().describe("The object identifier of the user associated with the credential"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const credentialDeleteSchema = z
  .object({
    databaseName: databaseNameSchema,
    credentialName: credentialNameSchema,
    cascade: cascadeSchema,
    password: z.string().max(2_048).optional().describe("The current password, required when not the account owner"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const secretWriteSchema = z
  .object({
    databaseName: databaseNameSchema,
    secretName: secretNameSchema,
    password: z.string().min(1).max(2_048).describe("The password for the secret"),
    uri: z.string().max(2_048).optional().describe("The URI identifier for the secret, in the format host:port"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const secretPathSchema = z
  .object({ databaseName: databaseNameSchema, secretName: secretNameSchema, apiVersion: apiVersionSchema })
  .strict();

const dbSchema = z.object(dbShape).strict();
const schemaSchema = z.object(schemaShape).strict();
const tableSchema = z.object(tableShape).strict();
const dbListSchema = z.object({ databaseName: databaseNameSchema, ...listShape }).strict();
const schemaListSchema = z.object({ ...schemaShape, ...listShape }).strict();
const schemaTableListSchema = z.object({ ...schemaShape, ...tableListShape }).strict();
const dbTableListSchema = z.object({ databaseName: databaseNameSchema, ...tableListShape }).strict();
const tableListSchema = z.object({ ...tableShape, ...listShape }).strict();
const partitionSchema = z.object({ ...tableShape, partitionName: partitionNameSchema, apiVersion: apiVersionSchema }).strict();
const partitionPreviewSchema = z.object({ ...tableShape, partitionName: partitionNameSchema, ...previewShape }).strict();
const tablePreviewSchema = z.object({ ...tableShape, ...previewShape }).strict();
const statisticsSchema = z
  .object({ ...tableShape, statisticsName: statisticsNameSchema, apiVersion: apiVersionSchema })
  .strict();
const assemblySchema = z
  .object({ databaseName: databaseNameSchema, assemblyName: assemblyNameSchema, apiVersion: apiVersionSchema })
  .strict();
const externalDataSourceSchema = z
  .object({
    databaseName: databaseNameSchema,
    externalDataSourceName: externalDataSourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const packageSchema = z
  .object({ ...schemaShape, packageName: packageNameSchema })
  .strict();
const procedureSchema = z
  .object({ ...schemaShape, procedureName: procedureNameSchema })
  .strict();
const tableTypeSchema = z
  .object({ ...schemaShape, tableTypeName: tableTypeNameSchema })
  .strict();
const tableValuedFunctionSchema = z
  .object({ ...schemaShape, tableValuedFunctionName: tableValuedFunctionNameSchema })
  .strict();
const viewSchema = z.object({ ...schemaShape, viewName: viewNameSchema }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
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
    assertSafeInput(input);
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

function listArgs(parsed: {
  filter?: string;
  top?: number;
  skip?: number;
  select?: string;
  orderby?: string;
  count?: boolean;
}): { filter?: string; top?: number; skip?: number; select?: string; orderby?: string; count?: boolean } {
  return {
    filter: parsed.filter,
    top: parsed.top,
    skip: parsed.skip,
    select: parsed.select,
    orderby: parsed.orderby,
    count: parsed.count,
  };
}

/** Maximum nesting depth accepted by every tool payload. */
export const MCP_MAX_INPUT_DEPTH = MAX_INPUT_DEPTH;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "catalog_list_acls",
      description: "Retrieves the list of access control list (ACL) entries for the Data Lake Analytics catalog.",
      method: "GET",
      path: ACL_PATH,
      operationId: "Catalog_ListAcls",
      inputSchema: z.object(listShape).strict(),
      handler: (input) =>
        run(z.object(listShape).strict(), input, async (parsed): Promise<AclList> =>
          client.catalogListAcls(listArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "catalog_list_databases",
      description: "Retrieves the list of databases from the Data Lake Analytics catalog.",
      method: "GET",
      path: DATABASES_PATH,
      operationId: "Catalog_ListDatabases",
      inputSchema: z.object(listShape).strict(),
      handler: (input) =>
        run(z.object(listShape).strict(), input, async (parsed): Promise<USqlDatabaseList> =>
          client.catalogListDatabases(listArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "catalog_get_database",
      description: "Retrieves the specified database from the Data Lake Analytics catalog.",
      method: "GET",
      path: DATABASE_PATH,
      operationId: "Catalog_GetDatabase",
      inputSchema: dbSchema,
      handler: (input) =>
        run(dbSchema, input, async (parsed): Promise<USqlDatabase> =>
          client.catalogGetDatabase(parsed.databaseName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "catalog_list_acls_by_database",
      description: "Retrieves the list of ACL entries for the database from the Data Lake Analytics catalog.",
      method: "GET",
      path: `${DATABASE_PATH}/acl`,
      operationId: "Catalog_ListAclsByDatabase",
      inputSchema: dbListSchema,
      handler: (input) =>
        run(dbListSchema, input, async (parsed): Promise<AclList> =>
          client.catalogListAclsByDatabase(parsed.databaseName, listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_list_assemblies",
      description: "Retrieves the list of assemblies from the Data Lake Analytics catalog.",
      method: "GET",
      path: `${DATABASE_PATH}/assemblies`,
      operationId: "Catalog_ListAssemblies",
      inputSchema: dbListSchema,
      handler: (input) =>
        run(dbListSchema, input, async (parsed): Promise<USqlAssemblyList> =>
          client.catalogListAssemblies(parsed.databaseName, listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_get_assembly",
      description: "Retrieves the specified assembly from the Data Lake Analytics catalog.",
      method: "GET",
      path: `${DATABASE_PATH}/assemblies/{assemblyName}`,
      operationId: "Catalog_GetAssembly",
      inputSchema: assemblySchema,
      handler: (input) =>
        run(assemblySchema, input, async (parsed): Promise<USqlAssembly> =>
          client.catalogGetAssembly(parsed.databaseName, parsed.assemblyName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_list_credentials",
      description: "Retrieves the list of credentials from the Data Lake Analytics catalog.",
      method: "GET",
      path: CREDENTIALS_PATH,
      operationId: "Catalog_ListCredentials",
      inputSchema: dbListSchema,
      handler: (input) =>
        run(dbListSchema, input, async (parsed): Promise<USqlCredentialList> =>
          client.catalogListCredentials(parsed.databaseName, listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_get_credential",
      description: "Retrieves the specified credential from the Data Lake Analytics catalog.",
      method: "GET",
      path: CREDENTIAL_PATH,
      operationId: "Catalog_GetCredential",
      inputSchema: z
        .object({
          databaseName: databaseNameSchema,
          credentialName: credentialNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              databaseName: databaseNameSchema,
              credentialName: credentialNameSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<USqlCredential> =>
            client.catalogGetCredential(parsed.databaseName, parsed.credentialName, {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "catalog_update_credential",
      description: "Modifies the specified credential for use with external data sources in the specified database.",
      method: "PATCH",
      path: CREDENTIAL_PATH,
      operationId: "Catalog_UpdateCredential",
      inputSchema: credentialUpdateSchema,
      handler: (input) =>
        run(credentialUpdateSchema, input, async (parsed): Promise<string> => {
          await client.catalogUpdateCredential(
            parsed.databaseName,
            parsed.credentialName,
            { newPassword: parsed.newPassword, password: parsed.password, uri: parsed.uri, userId: parsed.userId },
            { apiVersion: parsed.apiVersion }
          );
          return "Credential updated";
        }),
    },
    {
      name: "catalog_delete_credential",
      description: "Deletes the specified credential in the specified database.",
      method: "POST",
      path: CREDENTIAL_PATH,
      operationId: "Catalog_DeleteCredential",
      inputSchema: credentialDeleteSchema,
      handler: (input) =>
        run(credentialDeleteSchema, input, async (parsed): Promise<string> => {
          await client.catalogDeleteCredential(
            parsed.databaseName,
            parsed.credentialName,
            { password: parsed.password },
            parsed.cascade ?? false,
            { apiVersion: parsed.apiVersion }
          );
          return "Credential deleted";
        }),
    },
    {
      name: "catalog_create_credential",
      description: "Creates the specified credential for use with external data sources in the specified database.",
      method: "PUT",
      path: CREDENTIAL_PATH,
      operationId: "Catalog_CreateCredential",
      inputSchema: credentialCreateSchema,
      handler: (input) =>
        run(credentialCreateSchema, input, async (parsed): Promise<string> => {
          await client.catalogCreateCredential(
            parsed.databaseName,
            parsed.credentialName,
            { password: parsed.password, uri: parsed.uri, userId: parsed.userId },
            { apiVersion: parsed.apiVersion }
          );
          return "Credential created";
        }),
    },
    {
      name: "catalog_list_external_data_sources",
      description: "Retrieves the list of external data sources from the Data Lake Analytics catalog.",
      method: "GET",
      path: EXTERNAL_DATA_SOURCES_PATH,
      operationId: "Catalog_ListExternalDataSources",
      inputSchema: dbListSchema,
      handler: (input) =>
        run(dbListSchema, input, async (parsed): Promise<USqlExternalDataSourceList> =>
          client.catalogListExternalDataSources(parsed.databaseName, listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_get_external_data_source",
      description: "Retrieves the specified external data source from the Data Lake Analytics catalog.",
      method: "GET",
      path: EXTERNAL_DATA_SOURCE_PATH,
      operationId: "Catalog_GetExternalDataSource",
      inputSchema: externalDataSourceSchema,
      handler: (input) =>
        run(externalDataSourceSchema, input, async (parsed): Promise<USqlExternalDataSource> =>
          client.catalogGetExternalDataSource(parsed.databaseName, parsed.externalDataSourceName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_list_schemas",
      description: "Retrieves the list of schemas from the Data Lake Analytics catalog.",
      method: "GET",
      path: SCHEMAS_PATH,
      operationId: "Catalog_ListSchemas",
      inputSchema: dbListSchema,
      handler: (input) =>
        run(dbListSchema, input, async (parsed): Promise<USqlSchemaList> =>
          client.catalogListSchemas(parsed.databaseName, listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_get_schema",
      description: "Retrieves the specified schema from the Data Lake Analytics catalog.",
      method: "GET",
      path: SCHEMA_PATH,
      operationId: "Catalog_GetSchema",
      inputSchema: schemaSchema,
      handler: (input) =>
        run(schemaSchema, input, async (parsed): Promise<USqlSchema> =>
          client.catalogGetSchema(parsed.databaseName, parsed.schemaName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_list_packages",
      description: "Retrieves the list of packages from the Data Lake Analytics catalog.",
      method: "GET",
      path: PACKAGES_PATH,
      operationId: "Catalog_ListPackages",
      inputSchema: schemaListSchema,
      handler: (input) =>
        run(schemaListSchema, input, async (parsed): Promise<USqlPackageList> =>
          client.catalogListPackages(parsed.databaseName, parsed.schemaName, listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_get_package",
      description: "Retrieves the specified package from the Data Lake Analytics catalog.",
      method: "GET",
      path: PACKAGE_PATH,
      operationId: "Catalog_GetPackage",
      inputSchema: packageSchema,
      handler: (input) =>
        run(packageSchema, input, async (parsed): Promise<USqlPackage> =>
          client.catalogGetPackage(parsed.databaseName, parsed.schemaName, parsed.packageName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_list_procedures",
      description: "Retrieves the list of procedures from the Data Lake Analytics catalog.",
      method: "GET",
      path: PROCEDURES_PATH,
      operationId: "Catalog_ListProcedures",
      inputSchema: schemaListSchema,
      handler: (input) =>
        run(schemaListSchema, input, async (parsed): Promise<USqlProcedureList> =>
          client.catalogListProcedures(parsed.databaseName, parsed.schemaName, listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_get_procedure",
      description: "Retrieves the specified procedure from the Data Lake Analytics catalog.",
      method: "GET",
      path: PROCEDURE_PATH,
      operationId: "Catalog_GetProcedure",
      inputSchema: procedureSchema,
      handler: (input) =>
        run(procedureSchema, input, async (parsed): Promise<USqlProcedure> =>
          client.catalogGetProcedure(parsed.databaseName, parsed.schemaName, parsed.procedureName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_list_table_statistics_by_database_and_schema",
      description: "Retrieves the list of all table statistics within the specified schema.",
      method: "GET",
      path: `${SCHEMA_PATH}/statistics`,
      operationId: "Catalog_ListTableStatisticsByDatabaseAndSchema",
      inputSchema: schemaListSchema,
      handler: (input) =>
        run(schemaListSchema, input, async (parsed): Promise<USqlTableStatisticsList> =>
          client.catalogListTableStatisticsByDatabaseAndSchema(
            parsed.databaseName,
            parsed.schemaName,
            listArgs(parsed),
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "catalog_list_tables",
      description: "Retrieves the list of tables from the Data Lake Analytics catalog.",
      method: "GET",
      path: TABLES_PATH,
      operationId: "Catalog_ListTables",
      inputSchema: schemaTableListSchema,
      handler: (input) =>
        run(schemaTableListSchema, input, async (parsed): Promise<USqlTableList> =>
          client.catalogListTables(
            parsed.databaseName,
            parsed.schemaName,
            { ...listArgs(parsed), basic: parsed.basic },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "catalog_get_table",
      description: "Retrieves the specified table from the Data Lake Analytics catalog.",
      method: "GET",
      path: TABLE_PATH,
      operationId: "Catalog_GetTable",
      inputSchema: tableSchema,
      handler: (input) =>
        run(tableSchema, input, async (parsed): Promise<USqlTable> =>
          client.catalogGetTable(parsed.databaseName, parsed.schemaName, parsed.tableName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_list_table_partitions",
      description: "Retrieves the list of table partitions from the Data Lake Analytics catalog.",
      method: "GET",
      path: TABLE_PARTITIONS_PATH,
      operationId: "Catalog_ListTablePartitions",
      inputSchema: tableListSchema,
      handler: (input) =>
        run(tableListSchema, input, async (parsed): Promise<USqlTablePartitionList> =>
          client.catalogListTablePartitions(
            parsed.databaseName,
            parsed.schemaName,
            parsed.tableName,
            listArgs(parsed),
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "catalog_get_table_partition",
      description: "Retrieves the specified table partition from the Data Lake Analytics catalog.",
      method: "GET",
      path: TABLE_PARTITION_PATH,
      operationId: "Catalog_GetTablePartition",
      inputSchema: partitionSchema,
      handler: (input) =>
        run(partitionSchema, input, async (parsed): Promise<USqlTablePartition> =>
          client.catalogGetTablePartition(
            parsed.databaseName,
            parsed.schemaName,
            parsed.tableName,
            parsed.partitionName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "catalog_preview_table_partition",
      description: "Retrieves a preview set of rows in the given partition.",
      method: "GET",
      path: `${TABLE_PARTITION_PATH}/previewrows`,
      operationId: "Catalog_PreviewTablePartition",
      inputSchema: partitionPreviewSchema,
      handler: (input) =>
        run(partitionPreviewSchema, input, async (parsed): Promise<USqlTablePreview> =>
          client.catalogPreviewTablePartition(
            parsed.databaseName,
            parsed.schemaName,
            parsed.tableName,
            parsed.partitionName,
            { maxRows: parsed.maxRows, maxColumns: parsed.maxColumns },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "catalog_preview_table",
      description: "Retrieves a preview set of rows in the given table.",
      method: "GET",
      path: `${TABLE_PATH}/previewrows`,
      operationId: "Catalog_PreviewTable",
      inputSchema: tablePreviewSchema,
      handler: (input) =>
        run(tablePreviewSchema, input, async (parsed): Promise<USqlTablePreview> =>
          client.catalogPreviewTable(
            parsed.databaseName,
            parsed.schemaName,
            parsed.tableName,
            { maxRows: parsed.maxRows, maxColumns: parsed.maxColumns },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "catalog_list_table_statistics",
      description: "Retrieves the list of table statistics from the Data Lake Analytics catalog.",
      method: "GET",
      path: TABLE_STATISTICS_PATH,
      operationId: "Catalog_ListTableStatistics",
      inputSchema: tableListSchema,
      handler: (input) =>
        run(tableListSchema, input, async (parsed): Promise<USqlTableStatisticsList> =>
          client.catalogListTableStatistics(
            parsed.databaseName,
            parsed.schemaName,
            parsed.tableName,
            listArgs(parsed),
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "catalog_get_table_statistic",
      description: "Retrieves the specified table statistics from the Data Lake Analytics catalog.",
      method: "GET",
      path: TABLE_STATISTICS_ITEM_PATH,
      operationId: "Catalog_GetTableStatistic",
      inputSchema: statisticsSchema,
      handler: (input) =>
        run(statisticsSchema, input, async (parsed): Promise<USqlTableStatistics> =>
          client.catalogGetTableStatistic(
            parsed.databaseName,
            parsed.schemaName,
            parsed.tableName,
            parsed.statisticsName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "catalog_list_table_fragments",
      description: "Retrieves the list of table fragments from the Data Lake Analytics catalog.",
      method: "GET",
      path: `${TABLE_PATH}/tablefragments`,
      operationId: "Catalog_ListTableFragments",
      inputSchema: tableListSchema,
      handler: (input) =>
        run(tableListSchema, input, async (parsed): Promise<USqlTableFragmentList> =>
          client.catalogListTableFragments(
            parsed.databaseName,
            parsed.schemaName,
            parsed.tableName,
            listArgs(parsed),
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "catalog_list_table_types",
      description: "Retrieves the list of table types from the Data Lake Analytics catalog.",
      method: "GET",
      path: TABLE_TYPES_PATH,
      operationId: "Catalog_ListTableTypes",
      inputSchema: schemaListSchema,
      handler: (input) =>
        run(schemaListSchema, input, async (parsed): Promise<USqlTableTypeList> =>
          client.catalogListTableTypes(parsed.databaseName, parsed.schemaName, listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_get_table_type",
      description: "Retrieves the specified table type from the Data Lake Analytics catalog.",
      method: "GET",
      path: TABLE_TYPE_PATH,
      operationId: "Catalog_GetTableType",
      inputSchema: tableTypeSchema,
      handler: (input) =>
        run(tableTypeSchema, input, async (parsed): Promise<USqlTableType> =>
          client.catalogGetTableType(parsed.databaseName, parsed.schemaName, parsed.tableTypeName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_list_table_valued_functions",
      description: "Retrieves the list of table valued functions from the Data Lake Analytics catalog.",
      method: "GET",
      path: TABLE_VALUED_FUNCTIONS_PATH,
      operationId: "Catalog_ListTableValuedFunctions",
      inputSchema: schemaListSchema,
      handler: (input) =>
        run(schemaListSchema, input, async (parsed): Promise<USqlTableValuedFunctionList> =>
          client.catalogListTableValuedFunctions(parsed.databaseName, parsed.schemaName, listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_get_table_valued_function",
      description: "Retrieves the specified table valued function from the Data Lake Analytics catalog.",
      method: "GET",
      path: TABLE_VALUED_FUNCTION_PATH,
      operationId: "Catalog_GetTableValuedFunction",
      inputSchema: tableValuedFunctionSchema,
      handler: (input) =>
        run(tableValuedFunctionSchema, input, async (parsed): Promise<USqlTableValuedFunction> =>
          client.catalogGetTableValuedFunction(
            parsed.databaseName,
            parsed.schemaName,
            parsed.tableValuedFunctionName,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "catalog_list_types",
      description: "Retrieves the list of types within the specified database and schema.",
      method: "GET",
      path: `${SCHEMA_PATH}/types`,
      operationId: "Catalog_ListTypes",
      inputSchema: schemaListSchema,
      handler: (input) =>
        run(schemaListSchema, input, async (parsed): Promise<USqlTypeList> =>
          client.catalogListTypes(parsed.databaseName, parsed.schemaName, listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_list_views",
      description: "Retrieves the list of views from the Data Lake Analytics catalog.",
      method: "GET",
      path: VIEWS_PATH,
      operationId: "Catalog_ListViews",
      inputSchema: schemaListSchema,
      handler: (input) =>
        run(schemaListSchema, input, async (parsed): Promise<USqlViewList> =>
          client.catalogListViews(parsed.databaseName, parsed.schemaName, listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_get_view",
      description: "Retrieves the specified view from the Data Lake Analytics catalog.",
      method: "GET",
      path: VIEW_PATH,
      operationId: "Catalog_GetView",
      inputSchema: viewSchema,
      handler: (input) =>
        run(viewSchema, input, async (parsed): Promise<USqlView> =>
          client.catalogGetView(parsed.databaseName, parsed.schemaName, parsed.viewName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_delete_all_secrets",
      description: "Deletes all secrets in the specified database. Deprecated: use catalog_delete_credential instead.",
      method: "DELETE",
      path: SECRETS_PATH,
      operationId: "Catalog_DeleteAllSecrets",
      inputSchema: dbSchema,
      handler: (input) =>
        run(dbSchema, input, async (parsed): Promise<string> => {
          await client.catalogDeleteAllSecrets(parsed.databaseName, { apiVersion: parsed.apiVersion });
          return "All secrets deleted";
        }),
    },
    {
      name: "catalog_delete_secret",
      description: "Deletes the specified secret in the specified database. Deprecated: use catalog_delete_credential.",
      method: "DELETE",
      path: SECRET_PATH,
      operationId: "Catalog_DeleteSecret",
      inputSchema: secretPathSchema,
      handler: (input) =>
        run(secretPathSchema, input, async (parsed): Promise<string> => {
          await client.catalogDeleteSecret(parsed.databaseName, parsed.secretName, {
            apiVersion: parsed.apiVersion,
          });
          return "Secret deleted";
        }),
    },
    {
      name: "catalog_get_secret",
      description: "Gets the specified secret in the specified database. Deprecated: use catalog_get_credential.",
      method: "GET",
      path: SECRET_PATH,
      operationId: "Catalog_GetSecret",
      inputSchema: secretPathSchema,
      handler: (input) =>
        run(secretPathSchema, input, async (parsed): Promise<USqlSecret> =>
          client.catalogGetSecret(parsed.databaseName, parsed.secretName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_update_secret",
      description: "Modifies the specified secret for use with external data sources. Deprecated: use catalog_update_credential.",
      method: "PATCH",
      path: SECRET_PATH,
      operationId: "Catalog_UpdateSecret",
      inputSchema: secretWriteSchema,
      handler: (input) =>
        run(secretWriteSchema, input, async (parsed): Promise<string> => {
          await client.catalogUpdateSecret(
            parsed.databaseName,
            parsed.secretName,
            { password: parsed.password, uri: parsed.uri },
            { apiVersion: parsed.apiVersion }
          );
          return "Secret updated";
        }),
    },
    {
      name: "catalog_create_secret",
      description: "Creates the specified secret for use with external data sources. Deprecated: use catalog_create_credential.",
      method: "PUT",
      path: SECRET_PATH,
      operationId: "Catalog_CreateSecret",
      inputSchema: secretWriteSchema,
      handler: (input) =>
        run(secretWriteSchema, input, async (parsed): Promise<string> => {
          await client.catalogCreateSecret(
            parsed.databaseName,
            parsed.secretName,
            { password: parsed.password, uri: parsed.uri },
            { apiVersion: parsed.apiVersion }
          );
          return "Secret created";
        }),
    },
    {
      name: "catalog_list_table_statistics_by_database",
      description: "Retrieves the list of all statistics in a database from the Data Lake Analytics catalog.",
      method: "GET",
      path: `${DATABASE_PATH}/statistics`,
      operationId: "Catalog_ListTableStatisticsByDatabase",
      inputSchema: dbListSchema,
      handler: (input) =>
        run(dbListSchema, input, async (parsed): Promise<USqlTableStatisticsList> =>
          client.catalogListTableStatisticsByDatabase(parsed.databaseName, listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_list_tables_by_database",
      description: "Retrieves the list of all tables in a database from the Data Lake Analytics catalog.",
      method: "GET",
      path: `${DATABASE_PATH}/tables`,
      operationId: "Catalog_ListTablesByDatabase",
      inputSchema: dbTableListSchema,
      handler: (input) =>
        run(dbTableListSchema, input, async (parsed): Promise<USqlTableList> =>
          client.catalogListTablesByDatabase(
            parsed.databaseName,
            { ...listArgs(parsed), basic: parsed.basic },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "catalog_list_table_valued_functions_by_database",
      description: "Retrieves the list of all table valued functions in a database from the Data Lake Analytics catalog.",
      method: "GET",
      path: `${DATABASE_PATH}/tablevaluedfunctions`,
      operationId: "Catalog_ListTableValuedFunctionsByDatabase",
      inputSchema: dbListSchema,
      handler: (input) =>
        run(dbListSchema, input, async (parsed): Promise<USqlTableValuedFunctionList> =>
          client.catalogListTableValuedFunctionsByDatabase(parsed.databaseName, listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_list_views_by_database",
      description: "Retrieves the list of all views in a database from the Data Lake Analytics catalog.",
      method: "GET",
      path: `${DATABASE_PATH}/views`,
      operationId: "Catalog_ListViewsByDatabase",
      inputSchema: dbListSchema,
      handler: (input) =>
        run(dbListSchema, input, async (parsed): Promise<USqlViewList> =>
          client.catalogListViewsByDatabase(parsed.databaseName, listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "catalog_grant_acl",
      description: "Grants an access control list (ACL) entry to the Data Lake Analytics catalog.",
      method: "POST",
      path: ACL_PATH,
      operationId: "Catalog_GrantAcl",
      inputSchema: aclGrantSchema,
      handler: (input) =>
        run(aclGrantSchema, input, async (parsed): Promise<string> => {
          await client.catalogGrantAcl(
            { aceType: parsed.aceType, principalId: parsed.principalId, permission: parsed.permission },
            { apiVersion: parsed.apiVersion }
          );
          return "ACL entry granted";
        }),
    },
    {
      name: "catalog_revoke_acl",
      description: "Revokes an access control list (ACL) entry from the Data Lake Analytics catalog.",
      method: "POST",
      path: ACL_PATH,
      operationId: "Catalog_RevokeAcl",
      inputSchema: aclRevokeSchema,
      handler: (input) =>
        run(aclRevokeSchema, input, async (parsed): Promise<string> => {
          await client.catalogRevokeAcl(
            { aceType: parsed.aceType, principalId: parsed.principalId },
            { apiVersion: parsed.apiVersion }
          );
          return "ACL entry revoked";
        }),
    },
    {
      name: "catalog_grant_acl_to_database",
      description: "Grants an access control list (ACL) entry to the database from the Data Lake Analytics catalog.",
      method: "POST",
      path: DATABASE_ACL_PATH,
      operationId: "Catalog_GrantAclToDatabase",
      inputSchema: aclGrantToDatabaseSchema,
      handler: (input) =>
        run(aclGrantToDatabaseSchema, input, async (parsed): Promise<string> => {
          await client.catalogGrantAclToDatabase(
            parsed.databaseName,
            { aceType: parsed.aceType, principalId: parsed.principalId, permission: parsed.permission },
            { apiVersion: parsed.apiVersion }
          );
          return "Database ACL entry granted";
        }),
    },
    {
      name: "catalog_revoke_acl_from_database",
      description: "Revokes an access control list (ACL) entry for the database from the Data Lake Analytics catalog.",
      method: "POST",
      path: DATABASE_ACL_PATH,
      operationId: "Catalog_RevokeAclFromDatabase",
      inputSchema: aclRevokeFromDatabaseSchema,
      handler: (input) =>
        run(aclRevokeFromDatabaseSchema, input, async (parsed): Promise<string> => {
          await client.catalogRevokeAclFromDatabase(
            parsed.databaseName,
            { aceType: parsed.aceType, principalId: parsed.principalId },
            { apiVersion: parsed.apiVersion }
          );
          return "Database ACL entry revoked";
        }),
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
