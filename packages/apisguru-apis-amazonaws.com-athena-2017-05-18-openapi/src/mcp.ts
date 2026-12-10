/**
 * Semantic MCP server for the Amazon Athena API (2017-05-18).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { AthenaClient, type JsonObject, type MethodName, type OperationId } from "./client";

const workGroupSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/[a-zA-Z0-9._-]{1,128}/)
  .describe("The name of the Athena workgroup.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Opaque pagination token from a previous truncated response.");

const queryExecutionIdSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/\S+/)
  .describe("The unique ID of the query execution.");

const sessionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The notebook session ID.");

const calculationExecutionIdSchema = z
  .string()
  .min(1)
  .max(36)
  .describe("The calculation execution UUID.");

const catalogNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The name of the data catalog.");

const statementNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/[a-zA-Z_][a-zA-Z0-9_@:]{1,256}/)
  .describe("The name of the prepared statement.");

const notebookIdSchema = z
  .string()
  .min(1)
  .max(36)
  .describe("The unique ID of the notebook.");

const capacityReservationNameSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The name of the capacity reservation.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("The ARN of the Athena resource.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key, unique per resource."),
    Value: z.string().max(256).describe("Tag value."),
  })
  .describe("A key/value tag attached to an Athena resource.");

const tagListSchema = z.array(tagSchema).describe("A collection of tags.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AthenaClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AthenaClient) => Promise<unknown>;
}

interface ToolDef {
  readonly name: OperationId;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

let sharedClient: AthenaClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AthenaClient {
  if (sharedClient === null) {
    sharedClient = new AthenaClient();
  }
  return sharedClient;
}

/** Resets the lazily created shared client (useful in tests). */
export function resetSharedClient(): void {
  sharedClient = null;
}

/** Calls the SDK method that corresponds to `operationId`. */
export function invokeOperation(
  client: AthenaClient,
  operationId: OperationId,
  input: JsonObject
): Promise<JsonObject> {
  const method: MethodName<OperationId> = `${operationId.charAt(
    0
  ).toLowerCase()}${operationId.slice(1)}` as MethodName<OperationId>;
  const body: JsonObject = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) {
      body[key] = value;
    }
  }
  return client[method](body);
}

const POST = "POST";

/** Builds the spec path for an operation, e.g. `/#X-Amz-Target=AmazonAthena.GetSession`. */
function op(operationId: OperationId): string {
  return `/#X-Amz-Target=AmazonAthena.${operationId}`;
}

function defineTool(def: ToolDef): McpTool {
  return {
    name: def.name,
    description: def.description,
    method: POST,
    path: op(def.name),
    inputSchema: def.inputSchema,
    handler: (input: unknown, client?: AthenaClient): Promise<unknown> => {
      const parsed = def.inputSchema.parse(input) as JsonObject;
      return invokeOperation(client ?? getSharedClient(), def.name, parsed);
    },
  };
}

/**
 * Declarative table of every MCP tool. Each entry maps one OpenAPI operation to
 * a strict Zod schema; the handler dispatches to the matching SDK method.
 */
const TOOL_DEFS: ToolDef[] = [
  {
    name: "BatchGetNamedQuery",
    description: "Returns the details of one or more named queries by query ID.",
    inputSchema: z.object({
      NamedQueryIds: z
        .array(z.string().min(1).max(128))
        .min(1)
        .max(50)
        .describe("An array of named query IDs."),
    }),
  },
  {
    name: "BatchGetPreparedStatement",
    description: "Returns the details of one or more prepared statements by name.",
    inputSchema: z.object({
      PreparedStatementNames: z
        .array(statementNameSchema)
        .min(1)
        .describe("A list of prepared statement names to return."),
      WorkGroup: workGroupSchema,
    }),
  },
  {
    name: "BatchGetQueryExecution",
    description: "Returns the details of one or more query executions by execution ID.",
    inputSchema: z.object({
      QueryExecutionIds: z
        .array(queryExecutionIdSchema)
        .min(1)
        .max(50)
        .describe("An array of query execution IDs."),
    }),
  },
  {
    name: "CancelCapacityReservation",
    description: "Cancels the capacity reservation with the specified name.",
    inputSchema: z.object({ Name: capacityReservationNameSchema }),
  },
  {
    name: "CreateCapacityReservation",
    description: "Creates a capacity reservation with a name and requested DPU count.",
    inputSchema: z.object({
      TargetDpus: z.number().int().min(24).describe("The number of requested data processing units."),
      Name: capacityReservationNameSchema,
      Tags: tagListSchema.optional(),
    }),
  },
  {
    name: "CreateDataCatalog",
    description: "Creates (registers) a data catalog with the specified name and properties.",
    inputSchema: z.object({
      Name: catalogNameSchema,
      Type: z.enum(["LAMBDA", "GLUE", "HIVE"]).describe("The type of data catalog to create."),
      Description: z.string().min(1).max(1024).optional().describe("A description of the catalog."),
      Parameters: z
        .record(z.string().max(51200))
        .optional()
        .describe("Lambda function or catalog parameters for the catalog type."),
      Tags: tagListSchema.optional(),
    }),
  },
  {
    name: "CreateNamedQuery",
    description: "Creates a named query in the specified workgroup.",
    inputSchema: z.object({
      Name: z.string().min(1).max(128).describe("The query name."),
      Description: z.string().min(1).max(1024).optional().describe("The query description."),
      Database: z.string().min(1).max(255).describe("The database to which the query belongs."),
      QueryString: z.string().min(1).max(262144).describe("The SQL contents of the query."),
      ClientRequestToken: z
        .string()
        .min(32)
        .max(128)
        .optional()
        .describe("Idempotency token for the create request."),
      WorkGroup: workGroupSchema.optional(),
    }),
  },
  {
    name: "CreateNotebook",
    description: "Creates an empty notebook file in a Spark enabled workgroup.",
    inputSchema: z.object({
      WorkGroup: workGroupSchema,
      Name: z.string().min(1).max(255).describe("The notebook file name, without extension."),
      ClientRequestToken: z
        .string()
        .min(32)
        .max(128)
        .optional()
        .describe("Idempotency token for the create request."),
    }),
  },
  {
    name: "CreatePreparedStatement",
    description: "Creates a prepared statement for use with SQL queries in Athena.",
    inputSchema: z.object({
      StatementName: statementNameSchema,
      WorkGroup: workGroupSchema,
      QueryStatement: z.string().min(1).max(262144).describe("The query string for the statement."),
      Description: z.string().min(1).max(1024).optional(),
    }),
  },
  {
    name: "CreatePresignedNotebookUrl",
    description: "Gets an authentication token and URL at which a notebook can be accessed.",
    inputSchema: z.object({ SessionId: sessionIdSchema }),
  },
  {
    name: "CreateWorkGroup",
    description: "Creates a workgroup with the specified name.",
    inputSchema: z.object({
      Name: workGroupSchema,
      Configuration: z.record(z.unknown()).optional().describe("Workgroup configuration."),
      Description: z.string().max(1024).optional().describe("The workgroup description."),
      Tags: tagListSchema.optional(),
    }),
  },
  {
    name: "DeleteCapacityReservation",
    description: "Deletes a cancelled capacity reservation.",
    inputSchema: z.object({ Name: capacityReservationNameSchema }),
  },
  {
    name: "DeleteDataCatalog",
    description: "Deletes a data catalog.",
    inputSchema: z.object({ Name: catalogNameSchema }),
  },
  {
    name: "DeleteNamedQuery",
    description: "Deletes the named query with the specified ID.",
    inputSchema: z.object({
      NamedQueryId: z.string().min(1).max(128).describe("The unique ID of the query to delete."),
    }),
  },
  {
    name: "DeleteNotebook",
    description: "Deletes the specified notebook.",
    inputSchema: z.object({ NotebookId: notebookIdSchema }),
  },
  {
    name: "DeletePreparedStatement",
    description: "Deletes the prepared statement with the specified name from a workgroup.",
    inputSchema: z.object({ StatementName: statementNameSchema, WorkGroup: workGroupSchema }),
  },
  {
    name: "DeleteWorkGroup",
    description: "Deletes the workgroup with the specified name.",
    inputSchema: z.object({
      WorkGroup: workGroupSchema,
      RecursiveDeleteOption: z
        .boolean()
        .optional()
        .describe("Delete the workgroup and its contents even if it is not empty."),
    }),
  },
  {
    name: "ExportNotebook",
    description: "Exports the specified notebook and its metadata.",
    inputSchema: z.object({ NotebookId: notebookIdSchema }),
  },
  {
    name: "GetCalculationExecution",
    description: "Describes a previously submitted calculation execution.",
    inputSchema: z.object({ CalculationExecutionId: calculationExecutionIdSchema }),
  },
  {
    name: "GetCalculationExecutionCode",
    description: "Retrieves the unencrypted code that was executed for the calculation.",
    inputSchema: z.object({ CalculationExecutionId: calculationExecutionIdSchema }),
  },
  {
    name: "GetCalculationExecutionStatus",
    description: "Gets the status of a current calculation.",
    inputSchema: z.object({ CalculationExecutionId: calculationExecutionIdSchema }),
  },
  {
    name: "GetCapacityAssignmentConfiguration",
    description: "Gets the capacity assignment configuration for a capacity reservation.",
    inputSchema: z.object({ CapacityReservationName: capacityReservationNameSchema }),
  },
  {
    name: "GetCapacityReservation",
    description: "Returns information about the capacity reservation with the specified name.",
    inputSchema: z.object({ Name: capacityReservationNameSchema }),
  },
  {
    name: "GetDataCatalog",
    description: "Returns the specified data catalog.",
    inputSchema: z.object({ Name: catalogNameSchema }),
  },
  {
    name: "GetDatabase",
    description: "Returns a database object for the specified database and data catalog.",
    inputSchema: z.object({
      CatalogName: catalogNameSchema,
      DatabaseName: z.string().min(1).max(128).describe("The name of the database to return."),
    }),
  },
  {
    name: "GetNamedQuery",
    description: "Returns information about a single named query.",
    inputSchema: z.object({
      NamedQueryId: z.string().min(1).max(128).describe("The unique ID of the query."),
    }),
  },
  {
    name: "GetNotebookMetadata",
    description: "Retrieves notebook metadata for the specified notebook ID.",
    inputSchema: z.object({ NotebookId: notebookIdSchema }),
  },
  {
    name: "GetPreparedStatement",
    description: "Retrieves the prepared statement with the specified name.",
    inputSchema: z.object({ StatementName: statementNameSchema, WorkGroup: workGroupSchema }),
  },
  {
    name: "GetQueryExecution",
    description: "Returns information about a single execution of a query.",
    inputSchema: z.object({ QueryExecutionId: queryExecutionIdSchema }),
  },
  {
    name: "GetQueryResults",
    description: "Streams the results of a single query execution from the results location.",
    inputSchema: z.object({
      QueryExecutionId: queryExecutionIdSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: z.number().int().min(1).max(1000).optional(),
    }),
  },
  {
    name: "GetQueryRuntimeStatistics",
    description: "Returns query execution runtime statistics for a single query execution.",
    inputSchema: z.object({ QueryExecutionId: queryExecutionIdSchema }),
  },
  {
    name: "GetSession",
    description: "Gets the full details of a previously created session.",
    inputSchema: z.object({ SessionId: sessionIdSchema }),
  },
  {
    name: "GetSessionStatus",
    description: "Gets the current status of a session.",
    inputSchema: z.object({ SessionId: sessionIdSchema }),
  },
  {
    name: "GetTableMetadata",
    description: "Returns table metadata for the specified catalog, database, and table.",
    inputSchema: z.object({
      CatalogName: catalogNameSchema,
      DatabaseName: z.string().min(1).max(128).describe("The name of the database."),
      TableName: z.string().min(1).max(128).describe("The name of the table."),
    }),
  },
  {
    name: "GetWorkGroup",
    description: "Returns information about the workgroup with the specified name.",
    inputSchema: z.object({ WorkGroup: workGroupSchema }),
  },
  {
    name: "ImportNotebook",
    description: "Imports a single notebook file to a Spark enabled workgroup.",
    inputSchema: z.object({
      WorkGroup: workGroupSchema,
      Name: z.string().min(1).max(255).describe("The name of the notebook to import."),
      Payload: z.string().min(1).max(10485760).describe("The notebook content to import."),
      Type: z.enum(["IPYNB"]).describe("The notebook content type."),
      ClientRequestToken: z.string().min(32).max(128).optional(),
    }),
  },
  {
    name: "ListApplicationDPUSizes",
    description: "Returns the supported DPU sizes for the supported application runtimes.",
    inputSchema: z.object({
      MaxResults: z.number().int().min(1).max(100).optional(),
      NextToken: nextTokenSchema.optional(),
    }),
  },
  {
    name: "ListCalculationExecutions",
    description: "Lists the calculations submitted to a session in descending order.",
    inputSchema: z.object({
      SessionId: sessionIdSchema,
      StateFilter: z
        .enum([
          "CREATING",
          "CREATED",
          "QUEUED",
          "RUNNING",
          "CANCELING",
          "CANCELED",
          "COMPLETED",
          "FAILED",
        ])
        .optional(),
      MaxResults: z.number().int().min(1).max(100).optional(),
      NextToken: nextTokenSchema.optional(),
    }),
  },
  {
    name: "ListCapacityReservations",
    description: "Lists the capacity reservations for the current account.",
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: z.number().int().min(1).max(50).optional(),
    }),
  },
  {
    name: "ListDataCatalogs",
    description: "Lists the data catalogs in the current account.",
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: z.number().int().min(2).max(50).optional(),
    }),
  },
  {
    name: "ListDatabases",
    description: "Lists the databases in the specified data catalog.",
    inputSchema: z.object({
      CatalogName: catalogNameSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: z.number().int().min(1).max(50).optional(),
    }),
  },
  {
    name: "ListEngineVersions",
    description: "Returns a list of engine versions that are available to choose from.",
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: z.number().int().min(1).max(10).optional(),
    }),
  },
  {
    name: "ListExecutors",
    description: "Lists the executors that joined a session, optionally filtered by state.",
    inputSchema: z.object({
      SessionId: sessionIdSchema,
      ExecutorStateFilter: z
        .enum(["CREATING", "CREATED", "REGISTERED", "TERMINATING", "TERMINATED", "FAILED"])
        .optional(),
      MaxResults: z.number().int().min(1).max(100).optional(),
      NextToken: nextTokenSchema.optional(),
    }),
  },
  {
    name: "ListNamedQueries",
    description: "Provides the query IDs of the queries saved in a workgroup.",
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: z.number().int().min(0).max(50).optional(),
      WorkGroup: workGroupSchema.optional(),
    }),
  },
  {
    name: "ListNotebookMetadata",
    description: "Displays the notebook files for the specified workgroup in paginated format.",
    inputSchema: z.object({
      Filters: z
        .object({ Name: z.string().min(1).max(255).optional() })
        .optional()
        .describe("Search filter for notebook names."),
      NextToken: nextTokenSchema.optional(),
      MaxResults: z.number().int().min(1).max(50).optional(),
      WorkGroup: workGroupSchema,
    }),
  },
  {
    name: "ListNotebookSessions",
    description: "Lists the sessions created in a notebook that are in an active state.",
    inputSchema: z.object({
      NotebookId: notebookIdSchema,
      MaxResults: z.number().int().min(1).max(100).optional(),
      NextToken: nextTokenSchema.optional(),
    }),
  },
  {
    name: "ListPreparedStatements",
    description: "Lists the prepared statements in the specified workgroup.",
    inputSchema: z.object({
      WorkGroup: workGroupSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: z.number().int().min(1).max(50).optional(),
    }),
  },
  {
    name: "ListQueryExecutions",
    description: "Provides the query execution IDs for the queries in a workgroup.",
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: z.number().int().min(0).max(50).optional(),
      WorkGroup: workGroupSchema.optional(),
    }),
  },
  {
    name: "ListSessions",
    description: "Lists the sessions in a workgroup that are in an active state.",
    inputSchema: z.object({
      WorkGroup: workGroupSchema,
      StateFilter: z
        .enum([
          "CREATING",
          "CREATED",
          "IDLE",
          "BUSY",
          "TERMINATING",
          "TERMINATED",
          "DEGRADED",
          "FAILED",
        ])
        .optional(),
      MaxResults: z.number().int().min(1).max(100).optional(),
      NextToken: nextTokenSchema.optional(),
    }),
  },
  {
    name: "ListTableMetadata",
    description: "Lists the metadata for the tables in the specified data catalog database.",
    inputSchema: z.object({
      CatalogName: catalogNameSchema,
      DatabaseName: z.string().min(1).max(128),
      Expression: z
        .string()
        .max(256)
        .optional()
        .describe("A regex filter that pattern-matches table names."),
      NextToken: nextTokenSchema.optional(),
      MaxResults: z.number().int().min(1).max(50).optional(),
    }),
  },
  {
    name: "ListTagsForResource",
    description: "Lists the tags associated with an Athena resource.",
    inputSchema: z.object({
      ResourceARN: resourceArnSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: z.number().int().min(75).optional(),
    }),
  },
  {
    name: "ListWorkGroups",
    description: "Lists available workgroups for the account.",
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: z.number().int().min(1).max(50).optional(),
    }),
  },
  {
    name: "PutCapacityAssignmentConfiguration",
    description: "Puts a new capacity assignment configuration for a capacity reservation.",
    inputSchema: z.object({
      CapacityReservationName: capacityReservationNameSchema,
      CapacityAssignments: z
        .array(
          z.object({
            WorkGroupNames: z.array(workGroupSchema).optional(),
          })
        )
        .min(1)
        .describe("The list of assignments for the capacity assignment configuration."),
    }),
  },
  {
    name: "StartCalculationExecution",
    description: "Submits a calculation for execution within a session.",
    inputSchema: z.object({
      SessionId: sessionIdSchema,
      Description: z.string().min(1).max(1024).optional(),
      CodeBlock: z.string().max(68000).optional().describe("The code of the calculation."),
      ClientRequestToken: z.string().min(32).max(128).optional(),
    }),
  },
  {
    name: "StartQueryExecution",
    description: "Runs the SQL query statements contained in the request.",
    inputSchema: z.object({
      QueryString: z.string().min(1).max(262144).describe("The SQL query statements to execute."),
      ClientRequestToken: z.string().min(32).max(128).optional(),
      QueryExecutionContext: z
        .object({
          Database: z.string().min(1).max(255).optional(),
          Catalog: catalogNameSchema.optional(),
        })
        .optional(),
      ResultConfiguration: z.record(z.unknown()).optional(),
      WorkGroup: workGroupSchema.optional(),
      ExecutionParameters: z.array(z.string().min(1).max(1024)).min(1).optional(),
      ResultReuseConfiguration: z.record(z.unknown()).optional(),
    }),
  },
  {
    name: "StartSession",
    description: "Creates a session for running calculations within a workgroup.",
    inputSchema: z.object({
      WorkGroup: workGroupSchema,
      EngineConfiguration: z
        .object({
          CoordinatorDpuSize: z.number().int().min(1).max(1).optional(),
          MaxConcurrentDpus: z.number().int().min(2).max(5000),
          DefaultExecutorDpuSize: z.number().int().min(1).max(1).optional(),
          AdditionalConfigs: z.record(z.string().max(51200)).optional(),
          SparkProperties: z.record(z.string().max(51200)).optional(),
        })
        .describe("DPU configuration settings and parameter mappings."),
      Description: z.string().min(1).max(1024).optional(),
      NotebookVersion: z.string().min(1).max(128).optional(),
      SessionIdleTimeoutInMinutes: z.number().int().min(1).max(480).optional(),
      ClientRequestToken: z.string().min(32).max(128).optional(),
    }),
  },
  {
    name: "StopCalculationExecution",
    description: "Requests the cancellation of a calculation.",
    inputSchema: z.object({ CalculationExecutionId: calculationExecutionIdSchema }),
  },
  {
    name: "StopQueryExecution",
    description: "Stops a query execution.",
    inputSchema: z.object({ QueryExecutionId: queryExecutionIdSchema }),
  },
  {
    name: "TagResource",
    description: "Adds one or more tags to an Athena resource.",
    inputSchema: z.object({ ResourceARN: resourceArnSchema, Tags: tagListSchema }),
  },
  {
    name: "TerminateSession",
    description: "Terminates an active session.",
    inputSchema: z.object({ SessionId: sessionIdSchema }),
  },
  {
    name: "UntagResource",
    description: "Removes one or more tags from an Athena resource.",
    inputSchema: z.object({
      ResourceARN: resourceArnSchema,
      TagKeys: z
        .array(z.string().min(1).max(128))
        .min(1)
        .describe("The tag keys whose tags are to be removed."),
    }),
  },
  {
    name: "UpdateCapacityReservation",
    description: "Updates the DPU count of a capacity reservation.",
    inputSchema: z.object({
      TargetDpus: z.number().int().min(24).describe("The new number of requested DPUs."),
      Name: capacityReservationNameSchema,
    }),
  },
  {
    name: "UpdateDataCatalog",
    description: "Updates the data catalog that has the specified name.",
    inputSchema: z.object({
      Name: catalogNameSchema,
      Type: z.enum(["LAMBDA", "GLUE", "HIVE"]).describe("The type of data catalog to update."),
      Description: z.string().min(1).max(1024).optional(),
      Parameters: z.record(z.string().max(51200)).optional(),
    }),
  },
  {
    name: "UpdateNamedQuery",
    description: "Updates a named query object.",
    inputSchema: z.object({
      NamedQueryId: z.string().min(1).max(128).describe("The unique identifier of the query."),
      Name: z.string().min(1).max(128).describe("The name of the query."),
      Description: z.string().max(1024).optional(),
      QueryString: z.string().min(1).max(262144).describe("The SQL contents of the query."),
    }),
  },
  {
    name: "UpdateNotebook",
    description: "Updates the contents of a Spark notebook.",
    inputSchema: z.object({
      NotebookId: notebookIdSchema,
      Payload: z.string().min(1).max(10485760).describe("The updated notebook content."),
      Type: z.enum(["IPYNB"]).describe("The notebook content type."),
      SessionId: sessionIdSchema.optional(),
      ClientRequestToken: z.string().min(32).max(128).optional(),
    }),
  },
  {
    name: "UpdateNotebookMetadata",
    description: "Updates the metadata for a notebook.",
    inputSchema: z.object({
      NotebookId: notebookIdSchema,
      ClientRequestToken: z.string().min(32).max(128).optional(),
      Name: z.string().min(1).max(255).describe("The name to update the notebook to."),
    }),
  },
  {
    name: "UpdatePreparedStatement",
    description: "Updates a prepared statement.",
    inputSchema: z.object({
      StatementName: statementNameSchema,
      WorkGroup: workGroupSchema,
      QueryStatement: z.string().min(1).max(262144),
      Description: z.string().min(1).max(1024).optional(),
    }),
  },
  {
    name: "UpdateWorkGroup",
    description: "Updates the workgroup with the specified name.",
    inputSchema: z.object({
      WorkGroup: workGroupSchema,
      Description: z.string().max(1024).optional(),
      ConfigurationUpdates: z.record(z.unknown()).optional(),
      State: z.enum(["ENABLED", "DISABLED"]).optional(),
    }),
  },
];

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = TOOL_DEFS.map(defineTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: AthenaClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
