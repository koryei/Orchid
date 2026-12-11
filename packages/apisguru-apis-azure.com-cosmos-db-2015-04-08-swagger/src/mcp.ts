/**
 * Semantic MCP server for the Azure Cosmos DB Resource Provider API.
 *
 * One strict tool per OpenAPI operation. Each tool's Zod input schema is
 * generated from the operation's path template, and each handler is wired to
 * the SDK client, so 100% endpoint coverage is structural.
 */
import { z } from "zod";
import { ApiError, CosmosDbClient, SDK_ENDPOINTS, type ClientOptions } from "./client";
import { pathParamNames } from "./endpoints";
import {
  DEFAULT_LIMITS,
  MAX_PATH_PARAM_LENGTH,
  assertSafePathSegment,
  redactSecrets,
  sanitizeJsonValue,
} from "./security";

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

/** Semantic MCP server exposing every operation of the Cosmos DB API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cosmos-db-2015-04-08-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_TOOL_INPUT_BYTES = DEFAULT_LIMITS.maxBytes;

/** Human readable descriptions keyed by operationId. */
const DESCRIPTIONS: Readonly<Record<string, string>> = {
  DatabaseAccounts_CheckNameExists: "Check whether a Cosmos DB account name already exists.",
  Operations_List: "List all available Cosmos DB resource provider operations.",
  DatabaseAccounts_List: "List all Cosmos DB database accounts in a subscription.",
  DatabaseAccounts_ListByResourceGroup: "List all Cosmos DB database accounts in a resource group.",
  DatabaseAccounts_Delete: "Delete an existing Cosmos DB database account.",
  DatabaseAccounts_Get: "Retrieve the properties of an existing Cosmos DB database account.",
  DatabaseAccounts_Patch: "Patch the tags and capabilities of an existing Cosmos DB database account.",
  DatabaseAccounts_CreateOrUpdate: "Create or update a Cosmos DB database account.",
  DatabaseAccounts_ListCassandraKeyspaces: "List the Cassandra keyspaces of a database account.",
  DatabaseAccounts_DeleteCassandraKeyspace: "Delete a Cassandra keyspace.",
  DatabaseAccounts_GetCassandraKeyspace: "Get a Cassandra keyspace by name.",
  DatabaseAccounts_CreateUpdateCassandraKeyspace: "Create or update a Cassandra keyspace.",
  DatabaseAccounts_GetCassandraKeyspaceThroughput: "Get the RU/s of a Cassandra keyspace.",
  DatabaseAccounts_UpdateCassandraKeyspaceThroughput: "Update the RU/s of a Cassandra keyspace.",
  DatabaseAccounts_ListCassandraTables: "List the Cassandra tables of a keyspace.",
  DatabaseAccounts_DeleteCassandraTable: "Delete a Cassandra table.",
  DatabaseAccounts_GetCassandraTable: "Get a Cassandra table by name.",
  DatabaseAccounts_CreateUpdateCassandraTable: "Create or update a Cassandra table.",
  DatabaseAccounts_GetCassandraTableThroughput: "Get the RU/s of a Cassandra table.",
  DatabaseAccounts_UpdateCassandraTableThroughput: "Update the RU/s of a Cassandra table.",
  DatabaseAccounts_ListGremlinDatabases: "List the Gremlin databases of a database account.",
  DatabaseAccounts_DeleteGremlinDatabase: "Delete a Gremlin database.",
  DatabaseAccounts_GetGremlinDatabase: "Get a Gremlin database by name.",
  DatabaseAccounts_CreateUpdateGremlinDatabase: "Create or update a Gremlin database.",
  DatabaseAccounts_ListGremlinGraphs: "List the Gremlin graphs of a database.",
  DatabaseAccounts_DeleteGremlinGraph: "Delete a Gremlin graph.",
  DatabaseAccounts_GetGremlinGraph: "Get a Gremlin graph by name.",
  DatabaseAccounts_CreateUpdateGremlinGraph: "Create or update a Gremlin graph.",
  DatabaseAccounts_GetGremlinGraphThroughput: "Get the RU/s of a Gremlin graph.",
  DatabaseAccounts_UpdateGremlinGraphThroughput: "Update the RU/s of a Gremlin graph.",
  DatabaseAccounts_GetGremlinDatabaseThroughput: "Get the RU/s of a Gremlin database.",
  DatabaseAccounts_UpdateGremlinDatabaseThroughput: "Update the RU/s of a Gremlin database.",
  DatabaseAccounts_ListMongoDBDatabases: "List the MongoDB databases of a database account.",
  DatabaseAccounts_DeleteMongoDBDatabase: "Delete a MongoDB database.",
  DatabaseAccounts_GetMongoDBDatabase: "Get a MongoDB database by name.",
  DatabaseAccounts_CreateUpdateMongoDBDatabase: "Create or update a MongoDB database.",
  DatabaseAccounts_ListMongoDBCollections: "List the MongoDB collections of a database.",
  DatabaseAccounts_DeleteMongoDBCollection: "Delete a MongoDB collection.",
  DatabaseAccounts_GetMongoDBCollection: "Get a MongoDB collection by name.",
  DatabaseAccounts_CreateUpdateMongoDBCollection: "Create or update a MongoDB collection.",
  DatabaseAccounts_GetMongoDBCollectionThroughput: "Get the RU/s of a MongoDB collection.",
  DatabaseAccounts_UpdateMongoDBCollectionThroughput: "Update the RU/s of a MongoDB collection.",
  DatabaseAccounts_GetMongoDBDatabaseThroughput: "Get the RU/s of a MongoDB database.",
  DatabaseAccounts_UpdateMongoDBDatabaseThroughput: "Update the RU/s of a MongoDB database.",
  DatabaseAccounts_ListSqlDatabases: "List the SQL databases of a database account.",
  DatabaseAccounts_DeleteSqlDatabase: "Delete a SQL database.",
  DatabaseAccounts_GetSqlDatabase: "Get a SQL database by name.",
  DatabaseAccounts_CreateUpdateSqlDatabase: "Create or update a SQL database.",
  DatabaseAccounts_ListSqlContainers: "List the SQL containers of a database.",
  DatabaseAccounts_DeleteSqlContainer: "Delete a SQL container.",
  DatabaseAccounts_GetSqlContainer: "Get a SQL container by name.",
  DatabaseAccounts_CreateUpdateSqlContainer: "Create or update a SQL container.",
  DatabaseAccounts_GetSqlContainerThroughput: "Get the RU/s of a SQL container.",
  DatabaseAccounts_UpdateSqlContainerThroughput: "Update the RU/s of a SQL container.",
  DatabaseAccounts_GetSqlDatabaseThroughput: "Get the RU/s of a SQL database.",
  DatabaseAccounts_UpdateSqlDatabaseThroughput: "Update the RU/s of a SQL database.",
  DatabaseAccounts_ListTables: "List the tables of a database account.",
  DatabaseAccounts_DeleteTable: "Delete a table.",
  DatabaseAccounts_GetTable: "Get a table by name.",
  DatabaseAccounts_CreateUpdateTable: "Create or update a table.",
  DatabaseAccounts_GetTableThroughput: "Get the RU/s of a table.",
  DatabaseAccounts_UpdateTableThroughput: "Update the RU/s of a table.",
  Collection_ListMetricDefinitions: "List metric definitions for a collection.",
  Collection_ListMetrics: "List metrics for a collection.",
  PartitionKeyRangeId_ListMetrics: "List metrics for a partition key range id.",
  CollectionPartition_ListMetrics: "List metrics for a collection split by partition.",
  CollectionPartition_ListUsages: "List storage usages for a collection split by partition.",
  Collection_ListUsages: "List storage usages for a collection.",
  Database_ListMetricDefinitions: "List metric definitions for a database.",
  Database_ListMetrics: "List metrics for a database.",
  Database_ListUsages: "List usages for a database.",
  DatabaseAccounts_FailoverPriorityChange: "Change the failover priorities of a database account.",
  DatabaseAccounts_ListConnectionStrings: "List the connection strings of a database account.",
  DatabaseAccounts_ListKeys: "List the access keys of a database account.",
  DatabaseAccounts_ListMetricDefinitions: "List metric definitions for a database account.",
  DatabaseAccounts_ListMetrics: "List metrics for a database account.",
  DatabaseAccounts_OfflineRegion: "Take a region of a database account offline.",
  DatabaseAccounts_OnlineRegion: "Bring a region of a database account online.",
  Percentile_ListMetrics: "List percentile metrics (PBS and replication latency) for an account.",
  DatabaseAccounts_GetReadOnlyKeys: "Get the read-only access keys of a database account.",
  DatabaseAccounts_ListReadOnlyKeys: "List the read-only access keys of a database account.",
  DatabaseAccounts_RegenerateKey: "Regenerate an access key of a database account.",
  CollectionRegion_ListMetrics: "List metrics for a collection in a region.",
  PartitionKeyRangeIdRegion_ListMetrics: "List metrics for a partition key range id in a region.",
  CollectionPartitionRegion_ListMetrics: "List partition-level metrics for a collection in a region.",
  DatabaseAccountRegion_ListMetrics: "List metrics for a database account in a region.",
  PercentileSourceTarget_ListMetrics: "List percentile metrics for a source and target region pair.",
  PercentileTarget_ListMetrics: "List percentile metrics for a target region.",
  DatabaseAccounts_ListUsages: "List usages for a database account.",
};

/** Operations of the OpenAPI document that accept a JSON request body. */
const OPERATIONS_WITH_BODY: ReadonlySet<string> = new Set([
  "DatabaseAccounts_Patch",
  "DatabaseAccounts_CreateOrUpdate",
  "DatabaseAccounts_FailoverPriorityChange",
  "DatabaseAccounts_OfflineRegion",
  "DatabaseAccounts_OnlineRegion",
  "DatabaseAccounts_RegenerateKey",
  "DatabaseAccounts_CreateUpdateCassandraKeyspace",
  "DatabaseAccounts_UpdateCassandraKeyspaceThroughput",
  "DatabaseAccounts_CreateUpdateCassandraTable",
  "DatabaseAccounts_UpdateCassandraTableThroughput",
  "DatabaseAccounts_CreateUpdateGremlinDatabase",
  "DatabaseAccounts_CreateUpdateGremlinGraph",
  "DatabaseAccounts_UpdateGremlinGraphThroughput",
  "DatabaseAccounts_UpdateGremlinDatabaseThroughput",
  "DatabaseAccounts_CreateUpdateMongoDBDatabase",
  "DatabaseAccounts_CreateUpdateMongoDBCollection",
  "DatabaseAccounts_UpdateMongoDBCollectionThroughput",
  "DatabaseAccounts_UpdateMongoDBDatabaseThroughput",
  "DatabaseAccounts_CreateUpdateSqlDatabase",
  "DatabaseAccounts_CreateUpdateSqlContainer",
  "DatabaseAccounts_UpdateSqlContainerThroughput",
  "DatabaseAccounts_UpdateSqlDatabaseThroughput",
  "DatabaseAccounts_CreateUpdateTable",
  "DatabaseAccounts_UpdateTableThroughput",
]);

/**
 * A path parameter schema: bounded length, no control characters, no
 * backslash, plus a refinement running the same traversal validator the SDK
 * uses. Both checks are linear scans with no nested quantifiers, so a hostile
 * value cannot drive them into catastrophic backtracking.
 */
function pathParamSchema(name: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(MAX_PATH_PARAM_LENGTH)
    .refine((value: string) => !/[\u0000-\u001f\u007f]/.test(value), { message: `Control character in ${name}` })
    .refine(
      (value: string) => {
        try {
          assertSafePathSegment(name, value);
          return true;
        } catch {
          return false;
        }
      },
      { message: `Unsafe path parameter: ${name}` }
    )
    .describe(`Path parameter \`${name}\``);
}

/** Build a strict Zod schema for one operation: required path params plus body. */
function buildSchema(template: string, hasBody: boolean): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(template)) {
    shape[name] = pathParamSchema(name);
  }
  shape["body"] = hasBody
    ? z
        .unknown()
        .refine((value: unknown): boolean => value !== undefined, "body is required for this operation")
        .describe("JSON request body for the operation")
    : z.unknown().optional().describe("Unused: this operation has no request body");
  shape["signal"] = z.unknown().optional().describe("Optional AbortSignal forwarded to fetch");
  return z.object(shape).strict();
}

/** Tool name for an operation id: `DatabaseAccounts_Get` becomes `database_accounts_get`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, token?: string): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw, [token]);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CosmosDbClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint): McpTool => {
    const hasBody = OPERATIONS_WITH_BODY.has(endpoint.operationId);
    const schema = buildSchema(endpoint.path, hasBody);
    const names = pathParamNames(endpoint.path);
    return {
      name: toolName(endpoint.operationId),
      description: DESCRIPTIONS[endpoint.operationId] ?? `${endpoint.method} ${endpoint.path}`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        try {
          const parsed = schema.safeParse(input);
          if (!parsed.success) {
            return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
          }
          const values = parsed.data as Record<string, unknown>;
          if (JSON.stringify(values).length > MAX_TOOL_INPUT_BYTES) {
            return errorResult(new Error("Tool input too large"));
          }
          const pathValues: Record<string, string> = {};
          for (const name of names) {
            const value = values[name];
            if (typeof value === "string") {
              pathValues[name] = value;
            }
          }
          const body = values["body"] === undefined ? undefined : sanitizeJsonValue(values["body"]);
          return textResult(await client.invoke(endpoint.operationId, pathValues, body));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CosmosDbClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CosmosDbClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CosmosDbClient());

export type { ClientOptions };
