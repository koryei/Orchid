import { z } from "zod";
import {
  ApiError,
  SqlQueriesClient,
  type DatabaseScope,
  type QueryScope,
  type QueryStatisticListResult,
  type QueryTextListResult,
  type TopQueriesListResult,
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

/** Semantic MCP server exposing every operation of the Azure SQL Queries API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-queries-2014-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const databaseScopeShape = {
  subscriptionId: z.string().min(1).describe("The subscription ID that identifies an Azure subscription."),
  resourceGroupName: z
    .string()
    .min(1)
    .describe("The name of the resource group that contains the resource."),
  serverName: z.string().min(1).describe("The name of the server."),
  databaseName: z.string().min(1).describe("The name of the database."),
};

const databaseScopeSchema = z.object(databaseScopeShape).strict();

const queryScopeSchema = z
  .object({
    ...databaseScopeShape,
    queryId: z.string().min(1).describe("The id of the query."),
  })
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

function toDatabaseScope(parsed: z.infer<typeof databaseScopeSchema>): DatabaseScope {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serverName: parsed.serverName,
    databaseName: parsed.databaseName,
  };
}

function toQueryScope(parsed: z.infer<typeof queryScopeSchema>): QueryScope {
  return { ...toDatabaseScope(parsed), queryId: parsed.queryId };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SqlQueriesClient): readonly McpTool[] {
  return [
    {
      name: "queries_list_by_database",
      description: "Gets a list of top queries by database.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/topQueries",
      operationId: "Queries_ListByDatabase",
      inputSchema: databaseScopeSchema,
      handler: (input) =>
        run(
          databaseScopeSchema,
          input,
          async (parsed): Promise<TopQueriesListResult> => client.listTopQueries(toDatabaseScope(parsed))
        ),
    },
    {
      name: "query_texts_list_by_query",
      description: "Gets a query's text.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/topQueries/{queryId}/queryText",
      operationId: "QueryTexts_ListByQuery",
      inputSchema: queryScopeSchema,
      handler: (input) =>
        run(
          queryScopeSchema,
          input,
          async (parsed): Promise<QueryTextListResult> => client.listQueryText(toQueryScope(parsed))
        ),
    },
    {
      name: "query_statistics_list_by_query",
      description: "Lists a query's statistics.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/topQueries/{queryId}/statistics",
      operationId: "QueryStatistics_ListByQuery",
      inputSchema: queryScopeSchema,
      handler: (input) =>
        run(
          queryScopeSchema,
          input,
          async (parsed): Promise<QueryStatisticListResult> =>
            client.listQueryStatistics(toQueryScope(parsed))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SqlQueriesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SqlQueriesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SqlQueriesClient());
