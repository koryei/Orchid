import { z } from "zod";
import {
  ApiError,
  SearchServiceClient,
  type AnalyzeRequest,
  type AnalyzeResult,
  type DataSource,
  type DataSourceListResult,
  type Index,
  type Indexer,
  type IndexerExecutionInfo,
  type IndexerListResult,
  type IndexGetStatisticsResult,
  type IndexListResult,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the Azure Search data plane. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-search-searchservice-2015-02-28-preview-swagger";
const SERVER_VERSION = "0.0.1";

const dataSourceNameSchema = z.string().min(1).describe("The name of the datasource.");
const indexerNameSchema = z.string().min(1).describe("The name of the indexer.");
const indexNameSchema = z.string().min(1).describe("The name of the index.");

const requestHeadersFields = {
  clientRequestId: z
    .string()
    .uuid()
    .optional()
    .describe("Tracking ID sent with the request to help with debugging."),
  ifMatch: z
    .string()
    .optional()
    .describe("If-Match condition: perform the operation only if the server ETag matches."),
  ifNoneMatch: z
    .string()
    .optional()
    .describe("If-None-Match condition: perform the operation only if the server ETag differs."),
};

const etagFields = {
  ifMatch: requestHeadersFields.ifMatch,
  ifNoneMatch: requestHeadersFields.ifNoneMatch,
};

const clientRequestIdField = { clientRequestId: requestHeadersFields.clientRequestId };

const dataSourceSchema: z.ZodType<JsonObject> = z
  .object({
    "@odata.etag": z.string().optional().describe("The ETag of the datasource."),
    name: z.string().optional().describe("The name of the datasource."),
    description: z.string().optional().describe("The description of the datasource."),
    type: z
      .union([z.string(), z.object({ name: z.string().optional() }).strict()])
      .optional()
      .describe("The datasource type, for example azuresql."),
    credentials: z
      .object({ connectionString: z.string().optional() })
      .strict()
      .optional()
      .describe("The credentials used to connect to the datasource."),
    container: z
      .object({ name: z.string().optional(), query: z.string().optional() })
      .strict()
      .optional()
      .describe("The entity that will be indexed."),
    dataChangeDetectionPolicy: z
      .record(z.unknown())
      .optional()
      .describe("The data change detection policy."),
    dataDeletionDetectionPolicy: z
      .record(z.unknown())
      .optional()
      .describe("The data deletion detection policy."),
  })
  .passthrough()
  .describe("The definition of the datasource.");

const indexerSchema: z.ZodType<JsonObject> = z
  .object({
    "@odata.etag": z.string().optional().describe("The ETag of the indexer."),
    name: z.string().optional().describe("The name of the indexer."),
    description: z.string().optional().describe("The description of the indexer."),
    dataSourceName: z.string().optional().describe("The datasource this indexer reads from."),
    targetIndexName: z.string().optional().describe("The index this indexer writes to."),
    disabled: z.boolean().optional().describe("Whether the indexer is disabled."),
    schedule: z
      .object({ interval: z.string(), startTime: z.string().optional() })
      .strict()
      .optional()
      .describe("The indexer execution schedule."),
    parameters: z.record(z.unknown()).optional().describe("Parameters for indexer execution."),
    fieldMappings: z.array(z.record(z.unknown())).optional().describe("Field mappings for indexing."),
  })
  .passthrough()
  .describe("The definition of the indexer.");

const indexSchema: z.ZodType<JsonObject> = z
  .object({
    "@odata.etag": z.string().optional().describe("The ETag of the index."),
    name: z.string().optional().describe("The name of the index."),
    fields: z.array(z.record(z.unknown())).optional().describe("The fields of the index."),
    suggesters: z.array(z.record(z.unknown())).optional().describe("The suggesters for the index."),
    scoringProfiles: z.array(z.record(z.unknown())).optional().describe("The scoring profiles."),
    defaultScoringProfile: z.string().optional().describe("The default scoring profile name."),
    corsOptions: z
      .object({ allowedOrigins: z.array(z.string()), maxAgeInSeconds: z.number().int().optional() })
      .strict()
      .optional()
      .describe("Cross-Origin Resource Sharing options."),
    analyzers: z.array(z.record(z.unknown())).optional().describe("The analyzers for the index."),
    charFilters: z.array(z.record(z.unknown())).optional().describe("The character filters."),
    tokenizers: z.array(z.record(z.unknown())).optional().describe("The tokenizers."),
    tokenFilters: z.array(z.record(z.unknown())).optional().describe("The token filters."),
  })
  .passthrough()
  .describe("The definition of the index.");

const analyzeRequestSchema: z.ZodType<AnalyzeRequest> = z
  .object({
    text: z.string().describe("The text to break into tokens."),
    analyzer: z.string().optional().describe("The name of the analyzer to use."),
    tokenizer: z.string().optional().describe("The name of the tokenizer to use."),
    tokenFilters: z.array(z.string()).optional().describe("The token filters to apply."),
    charFilters: z.array(z.string()).optional().describe("The character filters to apply."),
  })
  .strict();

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

const listDataSourcesSchema = z.object(clientRequestIdField).strict();

const createDataSourceSchema = z
  .object({ body: dataSourceSchema, ...clientRequestIdField })
  .strict();

const dataSourceKeySchema = z
  .object({ dataSourceName: dataSourceNameSchema, ...clientRequestIdField })
  .strict();

const updateDataSourceSchema = z
  .object({ dataSourceName: dataSourceNameSchema, body: dataSourceSchema, ...etagFields, ...clientRequestIdField })
  .strict();

const listIndexersSchema = z.object(clientRequestIdField).strict();

const createIndexerSchema = z.object({ body: indexerSchema, ...clientRequestIdField }).strict();

const indexerKeySchema = z
  .object({ indexerName: indexerNameSchema, ...clientRequestIdField })
  .strict();

const updateIndexerSchema = z
  .object({ indexerName: indexerNameSchema, body: indexerSchema, ...etagFields, ...clientRequestIdField })
  .strict();

const listIndexesSchema = z
  .object({
    select: z
      .string()
      .optional()
      .describe("Comma-separated list of index properties to retrieve, or '*' for all properties."),
    ...clientRequestIdField,
  })
  .strict();

const createIndexSchema = z.object({ body: indexSchema, ...clientRequestIdField }).strict();

const indexKeySchema = z.object({ indexName: indexNameSchema, ...clientRequestIdField }).strict();

const updateIndexSchema = z
  .object({
    indexName: indexNameSchema,
    body: indexSchema,
    allowIndexDowntime: z
      .boolean()
      .optional()
      .describe("Take the index offline briefly to add new analysis components."),
    ...etagFields,
    ...clientRequestIdField,
  })
  .strict();

const analyzeIndexSchema = z
  .object({ indexName: indexNameSchema, body: analyzeRequestSchema, ...clientRequestIdField })
  .strict();

function requestOptions(parsed: {
  clientRequestId?: string;
  ifMatch?: string;
  ifNoneMatch?: string;
}): { clientRequestId?: string; ifMatch?: string; ifNoneMatch?: string } {
  return {
    clientRequestId: parsed.clientRequestId,
    ifMatch: parsed.ifMatch,
    ifNoneMatch: parsed.ifNoneMatch,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SearchServiceClient): readonly McpTool[] {
  return [
    {
      name: "datasources_list",
      description: "Lists all datasources available for an Azure Search service.",
      method: "GET",
      path: "/datasources",
      operationId: "DataSources_List",
      inputSchema: listDataSourcesSchema,
      handler: (input) =>
        run(
          listDataSourcesSchema,
          input,
          async (parsed): Promise<DataSourceListResult> => client.listDataSources(requestOptions(parsed))
        ),
    },
    {
      name: "datasources_create",
      description: "Creates a new Azure Search datasource.",
      method: "POST",
      path: "/datasources",
      operationId: "DataSources_Create",
      inputSchema: createDataSourceSchema,
      handler: (input) =>
        run(
          createDataSourceSchema,
          input,
          async (parsed): Promise<DataSource> => client.createDataSource(parsed.body, requestOptions(parsed))
        ),
    },
    {
      name: "datasources_get",
      description: "Retrieves a datasource definition from Azure Search.",
      method: "GET",
      path: "/datasources('{dataSourceName}')",
      operationId: "DataSources_Get",
      inputSchema: dataSourceKeySchema,
      handler: (input) =>
        run(
          dataSourceKeySchema,
          input,
          async (parsed): Promise<DataSource> =>
            client.getDataSource(parsed.dataSourceName, requestOptions(parsed))
        ),
    },
    {
      name: "datasources_create_or_update",
      description: "Creates a new Azure Search datasource or updates an existing one.",
      method: "PUT",
      path: "/datasources('{dataSourceName}')",
      operationId: "DataSources_CreateOrUpdate",
      inputSchema: updateDataSourceSchema,
      handler: (input) =>
        run(
          updateDataSourceSchema,
          input,
          async (parsed): Promise<DataSource> =>
            client.createOrUpdateDataSource(parsed.dataSourceName, parsed.body, requestOptions(parsed))
        ),
    },
    {
      name: "datasources_delete",
      description: "Deletes an Azure Search datasource.",
      method: "DELETE",
      path: "/datasources('{dataSourceName}')",
      operationId: "DataSources_Delete",
      inputSchema: dataSourceKeySchema,
      handler: (input) =>
        run(dataSourceKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteDataSource(parsed.dataSourceName, requestOptions(parsed));
          return null;
        }),
    },
    {
      name: "indexers_list",
      description: "Lists all indexers available for an Azure Search service.",
      method: "GET",
      path: "/indexers",
      operationId: "Indexers_List",
      inputSchema: listIndexersSchema,
      handler: (input) =>
        run(
          listIndexersSchema,
          input,
          async (parsed): Promise<IndexerListResult> => client.listIndexers(requestOptions(parsed))
        ),
    },
    {
      name: "indexers_create",
      description: "Creates a new Azure Search indexer.",
      method: "POST",
      path: "/indexers",
      operationId: "Indexers_Create",
      inputSchema: createIndexerSchema,
      handler: (input) =>
        run(
          createIndexerSchema,
          input,
          async (parsed): Promise<Indexer> => client.createIndexer(parsed.body, requestOptions(parsed))
        ),
    },
    {
      name: "indexers_get",
      description: "Retrieves an indexer definition from Azure Search.",
      method: "GET",
      path: "/indexers('{indexerName}')",
      operationId: "Indexers_Get",
      inputSchema: indexerKeySchema,
      handler: (input) =>
        run(
          indexerKeySchema,
          input,
          async (parsed): Promise<Indexer> => client.getIndexer(parsed.indexerName, requestOptions(parsed))
        ),
    },
    {
      name: "indexers_create_or_update",
      description: "Creates a new Azure Search indexer or updates an existing one.",
      method: "PUT",
      path: "/indexers('{indexerName}')",
      operationId: "Indexers_CreateOrUpdate",
      inputSchema: updateIndexerSchema,
      handler: (input) =>
        run(
          updateIndexerSchema,
          input,
          async (parsed): Promise<Indexer> =>
            client.createOrUpdateIndexer(parsed.indexerName, parsed.body, requestOptions(parsed))
        ),
    },
    {
      name: "indexers_delete",
      description: "Deletes an Azure Search indexer.",
      method: "DELETE",
      path: "/indexers('{indexerName}')",
      operationId: "Indexers_Delete",
      inputSchema: indexerKeySchema,
      handler: (input) =>
        run(indexerKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteIndexer(parsed.indexerName, requestOptions(parsed));
          return null;
        }),
    },
    {
      name: "indexers_reset",
      description: "Resets the change tracking state associated with an Azure Search indexer.",
      method: "POST",
      path: "/indexers('{indexerName}')/search.reset",
      operationId: "Indexers_Reset",
      inputSchema: indexerKeySchema,
      handler: (input) =>
        run(indexerKeySchema, input, async (parsed): Promise<null> => {
          await client.resetIndexer(parsed.indexerName, requestOptions(parsed));
          return null;
        }),
    },
    {
      name: "indexers_run",
      description: "Runs an Azure Search indexer on-demand.",
      method: "POST",
      path: "/indexers('{indexerName}')/search.run",
      operationId: "Indexers_Run",
      inputSchema: indexerKeySchema,
      handler: (input) =>
        run(indexerKeySchema, input, async (parsed): Promise<null> => {
          await client.runIndexer(parsed.indexerName, requestOptions(parsed));
          return null;
        }),
    },
    {
      name: "indexers_get_status",
      description: "Returns the current status and execution history of an indexer.",
      method: "GET",
      path: "/indexers('{indexerName}')/search.status",
      operationId: "Indexers_GetStatus",
      inputSchema: indexerKeySchema,
      handler: (input) =>
        run(
          indexerKeySchema,
          input,
          async (parsed): Promise<IndexerExecutionInfo> =>
            client.getIndexerStatus(parsed.indexerName, requestOptions(parsed))
        ),
    },
    {
      name: "indexes_list",
      description: "Lists all indexes available for an Azure Search service.",
      method: "GET",
      path: "/indexes",
      operationId: "Indexes_List",
      inputSchema: listIndexesSchema,
      handler: (input) =>
        run(
          listIndexesSchema,
          input,
          async (parsed): Promise<IndexListResult> =>
            client.listIndexes({ ...requestOptions(parsed), select: parsed.select })
        ),
    },
    {
      name: "indexes_create",
      description: "Creates a new Azure Search index.",
      method: "POST",
      path: "/indexes",
      operationId: "Indexes_Create",
      inputSchema: createIndexSchema,
      handler: (input) =>
        run(
          createIndexSchema,
          input,
          async (parsed): Promise<Index> => client.createIndex(parsed.body, requestOptions(parsed))
        ),
    },
    {
      name: "indexes_get",
      description: "Retrieves an index definition from Azure Search.",
      method: "GET",
      path: "/indexes('{indexName}')",
      operationId: "Indexes_Get",
      inputSchema: indexKeySchema,
      handler: (input) =>
        run(
          indexKeySchema,
          input,
          async (parsed): Promise<Index> => client.getIndex(parsed.indexName, requestOptions(parsed))
        ),
    },
    {
      name: "indexes_create_or_update",
      description: "Creates a new Azure Search index or updates an existing one.",
      method: "PUT",
      path: "/indexes('{indexName}')",
      operationId: "Indexes_CreateOrUpdate",
      inputSchema: updateIndexSchema,
      handler: (input) =>
        run(
          updateIndexSchema,
          input,
          async (parsed): Promise<Index> =>
            client.createOrUpdateIndex(parsed.indexName, parsed.body, {
              ...requestOptions(parsed),
              allowIndexDowntime: parsed.allowIndexDowntime,
            })
        ),
    },
    {
      name: "indexes_delete",
      description: "Deletes an Azure Search index and all the documents it contains.",
      method: "DELETE",
      path: "/indexes('{indexName}')",
      operationId: "Indexes_Delete",
      inputSchema: indexKeySchema,
      handler: (input) =>
        run(indexKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteIndex(parsed.indexName, requestOptions(parsed));
          return null;
        }),
    },
    {
      name: "indexes_analyze",
      description: "Shows how an analyzer breaks text into tokens.",
      method: "POST",
      path: "/indexes('{indexName}')/search.analyze",
      operationId: "Indexes_Analyze",
      inputSchema: analyzeIndexSchema,
      handler: (input) =>
        run(
          analyzeIndexSchema,
          input,
          async (parsed): Promise<AnalyzeResult> =>
            client.analyzeIndex(parsed.indexName, parsed.body, requestOptions(parsed))
        ),
    },
    {
      name: "indexes_get_statistics",
      description: "Returns statistics for the given index, including document count and storage usage.",
      method: "GET",
      path: "/indexes('{indexName}')/search.stats",
      operationId: "Indexes_GetStatistics",
      inputSchema: indexKeySchema,
      handler: (input) =>
        run(
          indexKeySchema,
          input,
          async (parsed): Promise<IndexGetStatisticsResult> =>
            client.getIndexStatistics(parsed.indexName, requestOptions(parsed))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SearchServiceClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SearchServiceClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SearchServiceClient());
