/**
 * Semantic MCP server for Amazon RDS Data Service (2018-08-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  RdsDataClient,
  type BatchExecuteStatementRequest,
  type BeginTransactionRequest,
  type CommitTransactionRequest,
  type ExecuteSqlRequest,
  type ExecuteStatementRequest,
  type JsonObject,
  type RollbackTransactionRequest,
} from "./client";

const arnSchema = z
  .string()
  .min(11)
  .max(100)
  .describe("ARN of the Aurora Serverless DB cluster or of the secret holding its credentials.");

const databaseSchema = z
  .string()
  .max(64)
  .describe("Name of the database to run statements against.");

const schemaNameSchema = z
  .string()
  .max(64)
  .describe("Name of the database schema.");

const transactionIdSchema = z
  .string()
  .max(192)
  .describe("Transaction identifier returned by BeginTransaction.");

const sqlSchema = z
  .string()
  .max(65536)
  .describe("SQL statement to run. Don't include a semicolon at the end.");

const typeHintSchema = z
  .enum(["JSON", "UUID", "TIMESTAMP", "DATE", "TIME", "DECIMAL"])
  .describe("Hint that selects the database type of a string parameter value.");

const arrayValueSchema = z
  .object({
    booleanValues: z.array(z.boolean()).optional(),
    longValues: z.array(z.number().int()).optional(),
    doubleValues: z.array(z.number()).optional(),
    stringValues: z.array(z.string()).optional(),
    arrayValues: z.array(z.record(z.unknown())).optional(),
  })
  .strict()
  .describe("An array value.");

const fieldSchema = z
  .object({
    isNull: z.boolean().optional(),
    booleanValue: z.boolean().optional(),
    longValue: z.number().int().optional(),
    doubleValue: z.number().optional(),
    stringValue: z.string().optional(),
    blobValue: z.string().optional(),
    arrayValue: arrayValueSchema.optional(),
  })
  .strict()
  .describe("A typed value of one SQL parameter.");

const sqlParameterSchema = z
  .object({
    name: z.string().describe("Name of the parameter."),
    value: fieldSchema.describe("Value of the parameter."),
    typeHint: typeHintSchema.optional(),
  })
  .strict()
  .describe("One parameter used in a SQL statement.");

const parametersSchema = z
  .array(sqlParameterSchema)
  .describe("Parameters for the SQL statement. Array parameters are not supported.");

const parameterSetsSchema = z
  .array(parametersSchema)
  .describe("One parameter set per execution of the batch SQL statement.");

const resultSetOptionsSchema = z
  .object({
    decimalReturnType: z.enum(["STRING", "DOUBLE_OR_LONG"]).optional(),
    longReturnType: z.enum(["STRING", "LONG"]).optional(),
  })
  .strict()
  .describe("Options that control how the result set is returned.");

const formatRecordsAsSchema = z
  .enum(["NONE", "JSON"])
  .describe("Format the result set as a single JSON string (JSON) or as records (NONE).");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: RdsDataClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: RdsDataClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: RdsDataClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: RdsDataClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): RdsDataClient {
  if (sharedClient === null) {
    sharedClient = new RdsDataClient();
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
    handler: (input: unknown, client?: RdsDataClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "BatchExecuteStatement",
    description:
      "Runs one SQL statement over an array of parameter sets, for bulk inserts and updates.",
    method: "POST",
    path: "/BatchExecute",
    inputSchema: z
      .object({
        resourceArn: arnSchema,
        secretArn: arnSchema,
        sql: sqlSchema,
        database: databaseSchema.optional(),
        schema: schemaNameSchema.optional(),
        parameterSets: parameterSetsSchema.optional(),
        transactionId: transactionIdSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.batchExecuteStatement(input as BatchExecuteStatementRequest),
  }),
  defineTool({
    name: "BeginTransaction",
    description: "Starts a SQL transaction that later calls can join by transaction ID.",
    method: "POST",
    path: "/BeginTransaction",
    inputSchema: z
      .object({
        resourceArn: arnSchema,
        secretArn: arnSchema,
        database: databaseSchema.optional(),
        schema: schemaNameSchema.optional(),
      })
      .strict(),
    handler: (input, client) => client.beginTransaction(input as BeginTransactionRequest),
  }),
  defineTool({
    name: "CommitTransaction",
    description: "Ends a SQL transaction started with BeginTransaction and commits its changes.",
    method: "POST",
    path: "/CommitTransaction",
    inputSchema: z
      .object({
        resourceArn: arnSchema,
        secretArn: arnSchema,
        transactionId: transactionIdSchema,
      })
      .strict(),
    handler: (input, client) => client.commitTransaction(input as CommitTransactionRequest),
  }),
  defineTool({
    name: "ExecuteSql",
    description: "Runs one or more SQL statements against a DB cluster (deprecated operation).",
    method: "POST",
    path: "/ExecuteSql",
    inputSchema: z
      .object({
        dbClusterOrInstanceArn: arnSchema,
        awsSecretStoreArn: arnSchema,
        sqlStatements: sqlSchema,
        database: databaseSchema.optional(),
        schema: schemaNameSchema.optional(),
      })
      .strict(),
    handler: (input, client) => client.executeSql(input as ExecuteSqlRequest),
  }),
  defineTool({
    name: "ExecuteStatement",
    description:
      "Runs one SQL statement against a database, optionally inside a transaction.",
    method: "POST",
    path: "/Execute",
    inputSchema: z
      .object({
        resourceArn: arnSchema,
        secretArn: arnSchema,
        sql: sqlSchema,
        database: databaseSchema.optional(),
        schema: schemaNameSchema.optional(),
        parameters: parametersSchema.optional(),
        transactionId: transactionIdSchema.optional(),
        includeResultMetadata: z
          .boolean()
          .describe("Whether to include column metadata in the results.")
          .optional(),
        continueAfterTimeout: z
          .boolean()
          .describe("Whether to keep running the statement after the call times out.")
          .optional(),
        resultSetOptions: resultSetOptionsSchema.optional(),
        formatRecordsAs: formatRecordsAsSchema.optional(),
      })
      .strict(),
    handler: (input, client) => client.executeStatement(input as ExecuteStatementRequest),
  }),
  defineTool({
    name: "RollbackTransaction",
    description: "Rolls back a transaction, cancelling its changes.",
    method: "POST",
    path: "/RollbackTransaction",
    inputSchema: z
      .object({
        resourceArn: arnSchema,
        secretArn: arnSchema,
        transactionId: transactionIdSchema,
      })
      .strict(),
    handler: (input, client) => client.rollbackTransaction(input as RollbackTransactionRequest),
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
  client?: RdsDataClient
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
