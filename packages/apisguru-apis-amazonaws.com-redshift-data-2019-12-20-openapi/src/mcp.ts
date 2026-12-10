/**
 * Semantic MCP server for the Amazon Redshift Data API (2019-12-20).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  RedshiftDataClient,
  SERVICE_TARGET_PREFIX,
  operationPath,
  type BatchExecuteStatementInput,
  type CancelStatementRequest,
  type DescribeStatementRequest,
  type DescribeTableRequest,
  type ExecuteStatementInput,
  type GetStatementResultRequest,
  type JsonObject,
  type ListDatabasesRequest,
  type ListSchemasRequest,
  type ListStatementsRequest,
  type ListTablesRequest,
} from "./client";

const databaseSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Name of the database the SQL statements run against.");

const clusterIdentifierSchema = z
  .string()
  .min(1)
  .max(63)
  .describe("Cluster identifier; omitted when connecting to a serverless workgroup.");

const dbUserSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("Database user name used with temporary credentials.");

const secretArnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^arn:aws[a-z-]*:secretsmanager:/)
  .describe("ARN of the Secrets Manager secret holding the database credentials.");

const workgroupNameSchema = z
  .string()
  .min(3)
  .max(128)
  .describe("Serverless workgroup name or its Amazon Resource Name.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Case-sensitive idempotency token for the request.");

const statementNameSchema = z
  .string()
  .max(500)
  .describe("Name identifying the SQL statement.");

const withEventSchema = z
  .boolean()
  .describe("Send an EventBridge event once the SQL statements have run.");

const statementIdSchema = z
  .string()
  .regex(/^[a-z0-9]{8}(-[a-z0-9]{4}){3}-[a-z0-9]{12}(:\d+)?$/)
  .describe("Statement identifier returned by ExecuteStatement or ListStatements.");

const pageSizeSchema = z
  .number()
  .int()
  .min(0)
  .max(1000)
  .describe("Maximum number of entries returned in one page (0-1000).");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1048576)
  .describe("Opaque pagination token returned by a previous call.");

const sqlParameterSchema = z
  .object({
    name: z
      .string()
      .regex(/^[0-9a-zA-Z_]+$/)
      .describe("Name of the parameter as referenced in the SQL text."),
    value: z.string().min(1).describe("Value bound to the parameter."),
  })
  .describe("One named parameter bound into a SQL statement.");

const sqlParametersSchema = z
  .array(sqlParameterSchema)
  .min(1)
  .describe("Parameters for the SQL statement.");

const statusSchema = z
  .enum(["SUBMITTED", "PICKED", "STARTED", "FINISHED", "ABORTED", "FAILED", "ALL"])
  .describe("Statement status filter; ALL includes every status.");

const connectionShape = {
  ClusterIdentifier: clusterIdentifierSchema.optional(),
  DbUser: dbUserSchema.optional(),
  SecretArn: secretArnSchema.optional(),
  WorkgroupName: workgroupNameSchema.optional(),
};

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: RedshiftDataClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: RedshiftDataClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: RedshiftDataClient) => Promise<unknown>;
}

let sharedClient: RedshiftDataClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): RedshiftDataClient {
  if (sharedClient === null) {
    sharedClient = new RedshiftDataClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: RedshiftDataClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchExecuteStatement",
    description: "Runs one or more SQL statements as a single transaction.",
    method: "POST",
    path: operationPath("BatchExecuteStatement"),
    inputSchema: z.object({
      Database: databaseSchema,
      Sqls: z
        .array(z.string().min(1))
        .min(1)
        .max(40)
        .describe("One or more SQL statements run serially in a single transaction."),
      ClientToken: clientTokenSchema.optional(),
      StatementName: statementNameSchema.optional(),
      WithEvent: withEventSchema.optional(),
      ...connectionShape,
    }),
    handler: (input, client) =>
      client.batchExecuteStatement(input as BatchExecuteStatementInput),
  }),
  defineTool({
    name: "CancelStatement",
    description: "Cancels a running query; the query must still be running.",
    method: "POST",
    path: operationPath("CancelStatement"),
    inputSchema: z.object({ Id: statementIdSchema }),
    handler: (input, client) => client.cancelStatement(input as CancelStatementRequest),
  }),
  defineTool({
    name: "DescribeStatement",
    description: "Describes a statement: timings, status, row counts and SQL text.",
    method: "POST",
    path: operationPath("DescribeStatement"),
    inputSchema: z.object({ Id: statementIdSchema }),
    handler: (input, client) => client.describeStatement(input as DescribeStatementRequest),
  }),
  defineTool({
    name: "DescribeTable",
    description: "Describes the columns of a table from the cluster metadata.",
    method: "POST",
    path: operationPath("DescribeTable"),
    inputSchema: z.object({
      Database: databaseSchema,
      ConnectedDatabase: z
        .string()
        .min(1)
        .max(64)
        .optional()
        .describe("Database to connect to when it differs from the one holding the table."),
      MaxResults: pageSizeSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Schema: z
        .string()
        .min(1)
        .max(127)
        .optional()
        .describe("Schema containing the table; all schemas when omitted."),
      Table: z
        .string()
        .min(1)
        .max(127)
        .optional()
        .describe("Table to describe; every table when omitted."),
      ...connectionShape,
    }),
    handler: (input, client) => client.describeTable(input as DescribeTableRequest),
  }),
  defineTool({
    name: "ExecuteStatement",
    description: "Runs a single SQL statement, which must be a single statement.",
    method: "POST",
    path: operationPath("ExecuteStatement"),
    inputSchema: z.object({
      Database: databaseSchema,
      Sql: z.string().min(1).max(1000000).describe("SQL statement text to run."),
      ClientToken: clientTokenSchema.optional(),
      Parameters: sqlParametersSchema.optional(),
      StatementName: statementNameSchema.optional(),
      WithEvent: withEventSchema.optional(),
      ...connectionShape,
    }),
    handler: (input, client) => client.executeStatement(input as ExecuteStatementInput),
  }),
  defineTool({
    name: "GetStatementResult",
    description: "Fetches the temporarily cached result of a SQL statement.",
    method: "POST",
    path: operationPath("GetStatementResult"),
    inputSchema: z.object({ Id: statementIdSchema, NextToken: nextTokenSchema.optional() }),
    handler: (input, client) => client.getStatementResult(input as GetStatementResultRequest),
  }),
  defineTool({
    name: "ListDatabases",
    description: "Lists the databases in a cluster, one page at a time.",
    method: "POST",
    path: operationPath("ListDatabases"),
    inputSchema: z.object({
      Database: databaseSchema,
      MaxResults: pageSizeSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      ...connectionShape,
    }),
    handler: (input, client) => client.listDatabases(input as ListDatabasesRequest),
  }),
  defineTool({
    name: "ListSchemas",
    description: "Lists the schemas in a database, one page at a time.",
    method: "POST",
    path: operationPath("ListSchemas"),
    inputSchema: z.object({
      Database: databaseSchema,
      ConnectedDatabase: z
        .string()
        .min(1)
        .max(64)
        .optional()
        .describe("Database to connect to when it differs from the one being listed."),
      MaxResults: pageSizeSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      SchemaPattern: z
        .string()
        .min(1)
        .max(127)
        .optional()
        .describe("Pattern filtering schema names; % matches any substring, _ one character."),
      ...connectionShape,
    }),
    handler: (input, client) => client.listSchemas(input as ListSchemasRequest),
  }),
  defineTool({
    name: "ListStatements",
    description: "Lists SQL statements, finished statements only by default.",
    method: "POST",
    path: operationPath("ListStatements"),
    inputSchema: z.object({
      MaxResults: z
        .number()
        .int()
        .min(0)
        .max(100)
        .optional()
        .describe("Maximum number of SQL statements returned in one page (0-100)."),
      NextToken: nextTokenSchema.optional(),
      RoleLevel: z
        .boolean()
        .optional()
        .describe("When true list all statements of the IAM role, else only this session's."),
      StatementName: statementNameSchema.optional(),
      Status: statusSchema.optional(),
    }),
    handler: (input, client) => client.listStatements(input as ListStatementsRequest),
  }),
  defineTool({
    name: "ListTables",
    description: "Lists the tables in a database, optionally filtered by pattern.",
    method: "POST",
    path: operationPath("ListTables"),
    inputSchema: z.object({
      Database: databaseSchema,
      ConnectedDatabase: z
        .string()
        .min(1)
        .max(64)
        .optional()
        .describe("Database to connect to when it differs from the one being listed."),
      MaxResults: pageSizeSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      SchemaPattern: z
        .string()
        .min(1)
        .max(127)
        .optional()
        .describe("Pattern filtering schema names; % matches any substring, _ one character."),
      TablePattern: z
        .string()
        .min(1)
        .max(127)
        .optional()
        .describe("Pattern filtering table names; % matches any substring, _ one character."),
      ...connectionShape,
    }),
    handler: (input, client) => client.listTables(input as ListTablesRequest),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: RedshiftDataClient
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

/** Prefix shared by every `X-Amz-Target` selector of this service. */
export const MCP_SERVICE_TARGET_PREFIX = SERVICE_TARGET_PREFIX;
