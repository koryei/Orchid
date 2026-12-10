import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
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

const SERVER_NAME = "apisguru-apis-azure.com-cosmos-db-2016-03-31-swagger";
const SERVER_VERSION = "2016-03-31";

/** Strict schema per path parameter of the OpenAPI document. */
const PARAMS: Record<string, z.ZodTypeAny> = {
  subscriptionId: z.string().min(1).describe("Azure subscription ID."),
  resourceGroupName: z.string().min(1).max(90).describe("Name of an Azure resource group."),
  accountName: z
    .string()
    .min(3)
    .max(50)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    .describe("Cosmos DB database account name."),
  keyspaceName: z.string().min(1).describe("Cosmos DB Cassandra keyspace name."),
  tableName: z.string().min(1).describe("Cosmos DB table name."),
  databaseName: z.string().min(1).describe("Cosmos DB database name."),
  graphName: z.string().min(1).describe("Cosmos DB Gremlin graph name."),
  collectionName: z.string().min(1).describe("Cosmos DB MongoDB collection name."),
  containerName: z.string().min(1).describe("Cosmos DB SQL container name."),
  databaseRid: z.string().min(1).describe("Cosmos DB database resource id."),
  collectionRid: z.string().min(1).describe("Cosmos DB collection resource id."),
  partitionKeyRangeId: z.string().min(1).describe("Partition key range id to read metrics for."),
  region: z.string().min(1).describe("Cosmos DB region, words capitalized and space separated."),
  sourceRegion: z.string().min(1).describe("Source region from which data is written."),
  targetRegion: z.string().min(1).describe("Target region to which data is written."),
};

/** Body schema for operations that accept an ARM request payload. */
const bodySchema = z
  .custom<Record<string, unknown>>((value) => typeof value === "object" && value !== null, {
    message: "body must be a JSON object",
  })
  .describe("ARM request payload for the operation.");

/** One declarative operation row of the OpenAPI document. */
interface Row {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly description: string;
  readonly body: boolean;
  readonly filter: "required" | "optional" | "none";
}

/** Describe one OpenAPI operation; flags default to no body and no filter. */
function row(
  method: string,
  path: string,
  operationId: string,
  description: string,
  flags: { body?: boolean; filter?: "required" | "optional" } = {}
): Row {
  return {
    method,
    path,
    operationId,
    description,
    body: flags.body ?? false,
    filter: flags.filter ?? "none",
  };
}

const A =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}";

/** Every operation of the Cosmos DB OpenAPI document, in document order. */
const ROWS: readonly Row[] = [
  row("HEAD", "/providers/Microsoft.DocumentDB/databaseAccountNames/{accountName}", "DatabaseAccounts_CheckNameExists", "Checks whether a Cosmos DB account name already exists."),
  row("GET", "/providers/Microsoft.DocumentDB/operations", "Operations_List", "Lists all available Cosmos DB resource provider operations."),
  row("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.DocumentDB/databaseAccounts", "DatabaseAccounts_List", "Lists every Cosmos DB account in a subscription."),
  row("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts", "DatabaseAccounts_ListByResourceGroup", "Lists Cosmos DB accounts in a resource group."),
  row("DELETE", A, "DatabaseAccounts_Delete", "Deletes an existing Cosmos DB database account."),
  row("GET", A, "DatabaseAccounts_Get", "Retrieves one Cosmos DB database account."),
  row("PATCH", A, "DatabaseAccounts_Patch", "Patches tags and capabilities of a database account.", { body: true }),
  row("PUT", A, "DatabaseAccounts_CreateOrUpdate", "Creates or updates a Cosmos DB database account.", { body: true }),
  row("GET", `${A}/apis/cassandra/keyspaces`, "DatabaseAccounts_ListCassandraKeyspaces", "Lists Cassandra keyspaces of an account."),
  row("DELETE", `${A}/apis/cassandra/keyspaces/{keyspaceName}`, "DatabaseAccounts_DeleteCassandraKeyspace", "Deletes a Cassandra keyspace."),
  row("GET", `${A}/apis/cassandra/keyspaces/{keyspaceName}`, "DatabaseAccounts_GetCassandraKeyspace", "Gets one Cassandra keyspace."),
  row("PUT", `${A}/apis/cassandra/keyspaces/{keyspaceName}`, "DatabaseAccounts_CreateUpdateCassandraKeyspace", "Creates or updates a Cassandra keyspace.", { body: true }),
  row("GET", `${A}/apis/cassandra/keyspaces/{keyspaceName}/settings/throughput`, "DatabaseAccounts_GetCassandraKeyspaceThroughput", "Gets Cassandra keyspace throughput in RU/s."),
  row("PUT", `${A}/apis/cassandra/keyspaces/{keyspaceName}/settings/throughput`, "DatabaseAccounts_UpdateCassandraKeyspaceThroughput", "Updates Cassandra keyspace throughput.", { body: true }),
  row("GET", `${A}/apis/cassandra/keyspaces/{keyspaceName}/tables`, "DatabaseAccounts_ListCassandraTables", "Lists Cassandra tables of a keyspace."),
  row("DELETE", `${A}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`, "DatabaseAccounts_DeleteCassandraTable", "Deletes a Cassandra table."),
  row("GET", `${A}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`, "DatabaseAccounts_GetCassandraTable", "Gets one Cassandra table."),
  row("PUT", `${A}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}`, "DatabaseAccounts_CreateUpdateCassandraTable", "Creates or updates a Cassandra table.", { body: true }),
  row("GET", `${A}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}/settings/throughput`, "DatabaseAccounts_GetCassandraTableThroughput", "Gets Cassandra table throughput in RU/s."),
  row("PUT", `${A}/apis/cassandra/keyspaces/{keyspaceName}/tables/{tableName}/settings/throughput`, "DatabaseAccounts_UpdateCassandraTableThroughput", "Updates Cassandra table throughput.", { body: true }),
  row("GET", `${A}/apis/gremlin/databases`, "DatabaseAccounts_ListGremlinDatabases", "Lists Gremlin databases of an account."),
  row("DELETE", `${A}/apis/gremlin/databases/{databaseName}`, "DatabaseAccounts_DeleteGremlinDatabase", "Deletes a Gremlin database."),
  row("GET", `${A}/apis/gremlin/databases/{databaseName}`, "DatabaseAccounts_GetGremlinDatabase", "Gets one Gremlin database."),
  row("PUT", `${A}/apis/gremlin/databases/{databaseName}`, "DatabaseAccounts_CreateUpdateGremlinDatabase", "Creates or updates a Gremlin database.", { body: true }),
  row("GET", `${A}/apis/gremlin/databases/{databaseName}/graphs`, "DatabaseAccounts_ListGremlinGraphs", "Lists Gremlin graphs of a database."),
  row("DELETE", `${A}/apis/gremlin/databases/{databaseName}/graphs/{graphName}`, "DatabaseAccounts_DeleteGremlinGraph", "Deletes a Gremlin graph."),
  row("GET", `${A}/apis/gremlin/databases/{databaseName}/graphs/{graphName}`, "DatabaseAccounts_GetGremlinGraph", "Gets one Gremlin graph."),
  row("PUT", `${A}/apis/gremlin/databases/{databaseName}/graphs/{graphName}`, "DatabaseAccounts_CreateUpdateGremlinGraph", "Creates or updates a Gremlin graph.", { body: true }),
  row("GET", `${A}/apis/gremlin/databases/{databaseName}/graphs/{graphName}/settings/throughput`, "DatabaseAccounts_GetGremlinGraphThroughput", "Gets Gremlin graph throughput in RU/s."),
  row("PUT", `${A}/apis/gremlin/databases/{databaseName}/graphs/{graphName}/settings/throughput`, "DatabaseAccounts_UpdateGremlinGraphThroughput", "Updates Gremlin graph throughput.", { body: true }),
  row("GET", `${A}/apis/gremlin/databases/{databaseName}/settings/throughput`, "DatabaseAccounts_GetGremlinDatabaseThroughput", "Gets Gremlin database throughput in RU/s."),
  row("PUT", `${A}/apis/gremlin/databases/{databaseName}/settings/throughput`, "DatabaseAccounts_UpdateGremlinDatabaseThroughput", "Updates Gremlin database throughput.", { body: true }),
  row("GET", `${A}/apis/mongodb/databases`, "DatabaseAccounts_ListMongoDBDatabases", "Lists MongoDB databases of an account."),
  row("DELETE", `${A}/apis/mongodb/databases/{databaseName}`, "DatabaseAccounts_DeleteMongoDBDatabase", "Deletes a MongoDB database."),
  row("GET", `${A}/apis/mongodb/databases/{databaseName}`, "DatabaseAccounts_GetMongoDBDatabase", "Gets one MongoDB database."),
  row("PUT", `${A}/apis/mongodb/databases/{databaseName}`, "DatabaseAccounts_CreateUpdateMongoDBDatabase", "Creates or updates a MongoDB database.", { body: true }),
  row("GET", `${A}/apis/mongodb/databases/{databaseName}/collections`, "DatabaseAccounts_ListMongoDBCollections", "Lists MongoDB collections of a database."),
  row("DELETE", `${A}/apis/mongodb/databases/{databaseName}/collections/{collectionName}`, "DatabaseAccounts_DeleteMongoDBCollection", "Deletes a MongoDB collection."),
  row("GET", `${A}/apis/mongodb/databases/{databaseName}/collections/{collectionName}`, "DatabaseAccounts_GetMongoDBCollection", "Gets one MongoDB collection."),
  row("PUT", `${A}/apis/mongodb/databases/{databaseName}/collections/{collectionName}`, "DatabaseAccounts_CreateUpdateMongoDBCollection", "Creates or updates a MongoDB collection.", { body: true }),
  row("GET", `${A}/apis/mongodb/databases/{databaseName}/collections/{collectionName}/settings/throughput`, "DatabaseAccounts_GetMongoDBCollectionThroughput", "Gets MongoDB collection throughput in RU/s."),
  row("PUT", `${A}/apis/mongodb/databases/{databaseName}/collections/{collectionName}/settings/throughput`, "DatabaseAccounts_UpdateMongoDBCollectionThroughput", "Updates MongoDB collection throughput.", { body: true }),
  row("GET", `${A}/apis/mongodb/databases/{databaseName}/settings/throughput`, "DatabaseAccounts_GetMongoDBDatabaseThroughput", "Gets MongoDB database throughput in RU/s."),
  row("PUT", `${A}/apis/mongodb/databases/{databaseName}/settings/throughput`, "DatabaseAccounts_UpdateMongoDBDatabaseThroughput", "Updates MongoDB database throughput.", { body: true }),
  row("GET", `${A}/apis/sql/databases`, "DatabaseAccounts_ListSqlDatabases", "Lists SQL databases of an account."),
  row("DELETE", `${A}/apis/sql/databases/{databaseName}`, "DatabaseAccounts_DeleteSqlDatabase", "Deletes a SQL database."),
  row("GET", `${A}/apis/sql/databases/{databaseName}`, "DatabaseAccounts_GetSqlDatabase", "Gets one SQL database."),
  row("PUT", `${A}/apis/sql/databases/{databaseName}`, "DatabaseAccounts_CreateUpdateSqlDatabase", "Creates or updates a SQL database.", { body: true }),
  row("GET", `${A}/apis/sql/databases/{databaseName}/containers`, "DatabaseAccounts_ListSqlContainers", "Lists SQL containers of a database."),
  row("DELETE", `${A}/apis/sql/databases/{databaseName}/containers/{containerName}`, "DatabaseAccounts_DeleteSqlContainer", "Deletes a SQL container."),
  row("GET", `${A}/apis/sql/databases/{databaseName}/containers/{containerName}`, "DatabaseAccounts_GetSqlContainer", "Gets one SQL container."),
  row("PUT", `${A}/apis/sql/databases/{databaseName}/containers/{containerName}`, "DatabaseAccounts_CreateUpdateSqlContainer", "Creates or updates a SQL container.", { body: true }),
  row("GET", `${A}/apis/sql/databases/{databaseName}/containers/{containerName}/settings/throughput`, "DatabaseAccounts_GetSqlContainerThroughput", "Gets SQL container throughput in RU/s."),
  row("PUT", `${A}/apis/sql/databases/{databaseName}/containers/{containerName}/settings/throughput`, "DatabaseAccounts_UpdateSqlContainerThroughput", "Updates SQL container throughput.", { body: true }),
  row("GET", `${A}/apis/sql/databases/{databaseName}/settings/throughput`, "DatabaseAccounts_GetSqlDatabaseThroughput", "Gets SQL database throughput in RU/s."),
  row("PUT", `${A}/apis/sql/databases/{databaseName}/settings/throughput`, "DatabaseAccounts_UpdateSqlDatabaseThroughput", "Updates SQL database throughput.", { body: true }),
  row("GET", `${A}/apis/table/tables`, "DatabaseAccounts_ListTables", "Lists Tables of an account."),
  row("DELETE", `${A}/apis/table/tables/{tableName}`, "DatabaseAccounts_DeleteTable", "Deletes a Table."),
  row("GET", `${A}/apis/table/tables/{tableName}`, "DatabaseAccounts_GetTable", "Gets one Table."),
  row("PUT", `${A}/apis/table/tables/{tableName}`, "DatabaseAccounts_CreateUpdateTable", "Creates or updates a Table.", { body: true }),
  row("GET", `${A}/apis/table/tables/{tableName}/settings/throughput`, "DatabaseAccounts_GetTableThroughput", "Gets Table throughput in RU/s."),
  row("PUT", `${A}/apis/table/tables/{tableName}/settings/throughput`, "DatabaseAccounts_UpdateTableThroughput", "Updates Table throughput.", { body: true }),
  row("GET", `${A}/databases/{databaseRid}/collections/{collectionRid}/metricDefinitions`, "Collection_ListMetricDefinitions", "Lists metric definitions of a collection."),
  row("GET", `${A}/databases/{databaseRid}/collections/{collectionRid}/metrics`, "Collection_ListMetrics", "Lists collection metrics for an OData filter.", { filter: "required" }),
  row("GET", `${A}/databases/{databaseRid}/collections/{collectionRid}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`, "PartitionKeyRangeId_ListMetrics", "Lists metrics of one partition key range.", { filter: "required" }),
  row("GET", `${A}/databases/{databaseRid}/collections/{collectionRid}/partitions/metrics`, "CollectionPartition_ListMetrics", "Lists collection metrics split by partition.", { filter: "required" }),
  row("GET", `${A}/databases/{databaseRid}/collections/{collectionRid}/partitions/usages`, "CollectionPartition_ListUsages", "Lists collection usages split by partition.", { filter: "optional" }),
  row("GET", `${A}/databases/{databaseRid}/collections/{collectionRid}/usages`, "Collection_ListUsages", "Lists collection usages.", { filter: "optional" }),
  row("GET", `${A}/databases/{databaseRid}/metricDefinitions`, "Database_ListMetricDefinitions", "Lists metric definitions of a database."),
  row("GET", `${A}/databases/{databaseRid}/metrics`, "Database_ListMetrics", "Lists database metrics for an OData filter.", { filter: "required" }),
  row("GET", `${A}/databases/{databaseRid}/usages`, "Database_ListUsages", "Lists database usages.", { filter: "optional" }),
  row("POST", `${A}/failoverPriorityChange`, "DatabaseAccounts_FailoverPriorityChange", "Changes failover priorities of a database account.", { body: true }),
  row("POST", `${A}/listConnectionStrings`, "DatabaseAccounts_ListConnectionStrings", "Lists connection strings of a database account."),
  row("POST", `${A}/listKeys`, "DatabaseAccounts_ListKeys", "Lists access keys of a database account."),
  row("GET", `${A}/metricDefinitions`, "DatabaseAccounts_ListMetricDefinitions", "Lists metric definitions of an account."),
  row("GET", `${A}/metrics`, "DatabaseAccounts_ListMetrics", "Lists account metrics for an OData filter.", { filter: "required" }),
  row("POST", `${A}/offlineRegion`, "DatabaseAccounts_OfflineRegion", "Takes one region of a database account offline.", { body: true }),
  row("POST", `${A}/onlineRegion`, "DatabaseAccounts_OnlineRegion", "Brings one region of a database account online.", { body: true }),
  row("GET", `${A}/percentile/metrics`, "Percentile_ListMetrics", "Lists percentile metrics for PBS and replication latency.", { filter: "required" }),
  row("GET", `${A}/readonlykeys`, "DatabaseAccounts_GetReadOnlyKeys", "Gets read-only access keys of a database account."),
  row("POST", `${A}/readonlykeys`, "DatabaseAccounts_ListReadOnlyKeys", "Lists read-only access keys of a database account."),
  row("POST", `${A}/regenerateKey`, "DatabaseAccounts_RegenerateKey", "Regenerates one access key of a database account.", { body: true }),
  row("GET", `${A}/region/{region}/databases/{databaseRid}/collections/{collectionRid}/metrics`, "CollectionRegion_ListMetrics", "Lists collection metrics of one region.", { filter: "required" }),
  row("GET", `${A}/region/{region}/databases/{databaseRid}/collections/{collectionRid}/partitionKeyRangeId/{partitionKeyRangeId}/metrics`, "PartitionKeyRangeIdRegion_ListMetrics", "Lists metrics of a partition key range in one region.", { filter: "required" }),
  row("GET", `${A}/region/{region}/databases/{databaseRid}/collections/{collectionRid}/partitions/metrics`, "CollectionPartitionRegion_ListMetrics", "Lists collection metrics per partition in one region.", { filter: "required" }),
  row("GET", `${A}/region/{region}/metrics`, "DatabaseAccountRegion_ListMetrics", "Lists account metrics of one region.", { filter: "required" }),
  row("GET", `${A}/sourceRegion/{sourceRegion}/targetRegion/{targetRegion}/percentile/metrics`, "PercentileSourceTarget_ListMetrics", "Lists percentile metrics between source and target region.", { filter: "required" }),
  row("GET", `${A}/targetRegion/{targetRegion}/percentile/metrics`, "PercentileTarget_ListMetrics", "Lists percentile metrics of a target region.", { filter: "required" }),
  row("GET", `${A}/usages`, "DatabaseAccounts_ListUsages", "Lists usages of a database account.", { filter: "optional" }),
];

/** Convert an operation id to a stable snake_case MCP tool name. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

/** Build the strict input schema of one operation from its path template. */
function schemaFor(entry: Row): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const match of entry.path.matchAll(/\{([^}]+)\}/g)) {
    const token = match[1];
    if (token === undefined) continue;
    shape[token] = PARAMS[token] ?? z.string().min(1);
  }
  if (entry.filter === "required") {
    shape.filter = z.string().min(1).describe("OData $filter expression selecting metrics or usages.");
  } else if (entry.filter === "optional") {
    shape.filter = z.string().min(1).optional().describe("Optional OData $filter expression selecting usages.");
  }
  if (entry.body) {
    shape.body = bodySchema;
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text =
    data === undefined
      ? JSON.stringify({ status: "accepted" })
      : typeof data === "string"
        ? data
        : (JSON.stringify(data) ?? "null");
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const status = error instanceof ApiError ? error.status : 0;
  let message = "Unknown error";
  if (error instanceof z.ZodError) {
    message = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ");
  } else if (error instanceof Error) {
    message = error.message;
  }
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build one MCP tool with a strict schema and an executable SDK-backed handler. */
function buildTool(client: OrchidClient, entry: Row): McpTool {
  const inputSchema = schemaFor(entry);
  return {
    name: toolName(entry.operationId),
    description: `${entry.description} (${entry.method} ${entry.path})`,
    method: entry.method,
    path: entry.path,
    operationId: entry.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const data: Record<string, unknown> = parsed.data;
      const filter = typeof data.filter === "string" ? data.filter : undefined;
      const body = data.body;
      const params: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(data)) {
        if (key === "filter" || key === "body") continue;
        params[key] = value;
      }
      try {
        const response = await client.request(entry.method, entry.path, params, { filter }, body);
        return textResult(response);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROWS.map((entry) => buildTool(client, entry));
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

export type { ClientOptions };
