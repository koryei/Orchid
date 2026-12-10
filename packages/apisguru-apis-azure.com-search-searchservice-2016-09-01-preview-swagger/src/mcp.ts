import { z } from "zod";
import {
  ApiError,
  SearchServiceClient,
  type AnalyzeRequest,
  type AnalyzeResult,
  type ClientOptions,
  type DataSource,
  type DataSourceListResult,
  type Index,
  type IndexGetStatisticsResult,
  type IndexListResult,
  type Indexer,
  type IndexerExecutionInfo,
  type IndexerListResult,
  type ServiceStatistics,
  type SynonymMap,
  type SynonymMapListResult,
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

/** Semantic MCP server exposing every operation of the Azure Search Service API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-search-searchservice-2016-09-01-preview-swagger";
const SERVER_VERSION = "2016-09-01-Preview";

const noInput = z.object({}).strict();
const accessConditions = {
  ifMatch: z.string().min(1).optional().describe("ETag the server resource must match"),
  ifNoneMatch: z.string().min(1).optional().describe("ETag the server resource must not match"),
};
const dataSourceName = z.string().min(1).describe("The name of the datasource");
const indexerName = z.string().min(1).describe("The name of the indexer");
const indexName = z.string().min(1).describe("The name of the index");
const synonymMapName = z.string().min(1).describe("The name of the synonym map");
const jsonBody = z.record(z.unknown()).describe("JSON request body");

const datasourceBody = z
  .object({
    name: z.string().min(1),
    type: z.string().min(1),
    description: z.string().optional(),
    credentials: z.object({ connectionString: z.string().min(1) }).strict(),
    container: z.object({ name: z.string().min(1), query: z.string().optional() }).strict(),
    dataChangeDetectionPolicy: z.record(z.unknown()).optional(),
    dataDeletionDetectionPolicy: z.record(z.unknown()).optional(),
    "@odata.etag": z.string().optional(),
  })
  .strict();

const indexerBody = z
  .object({
    name: z.string().min(1),
    dataSourceName: z.string().min(1),
    targetIndexName: z.string().min(1),
    description: z.string().optional(),
    disabled: z.boolean().optional(),
    schedule: z.object({ interval: z.string().min(1), startTime: z.string().optional() }).strict().optional(),
    parameters: z.record(z.unknown()).optional(),
    fieldMappings: z.array(z.record(z.unknown())).optional(),
    "@odata.etag": z.string().optional(),
  })
  .strict();

const indexBody = z
  .object({
    name: z.string().min(1),
    fields: z.array(z.record(z.unknown())).min(1),
    scoringProfiles: z.array(z.record(z.unknown())).optional(),
    defaultScoringProfile: z.string().optional(),
    corsOptions: z
      .object({ allowedOrigins: z.array(z.string()).min(1), maxAgeInSeconds: z.number().int().optional() })
      .strict()
      .optional(),
    suggesters: z.array(z.record(z.unknown())).optional(),
    analyzers: z.array(z.record(z.unknown())).optional(),
    tokenizers: z.array(z.record(z.unknown())).optional(),
    tokenFilters: z.array(z.record(z.unknown())).optional(),
    charFilters: z.array(z.record(z.unknown())).optional(),
    "@odata.etag": z.string().optional(),
  })
  .strict();

const synonymMapBody = z
  .object({
    name: z.string().min(1),
    format: z.string().min(1),
    synonyms: z.string().min(1),
    "@odata.etag": z.string().optional(),
  })
  .strict();

const analyzeBody = z
  .object({
    text: z.string(),
    analyzer: z.string().optional(),
    tokenizer: z.string().optional(),
    tokenFilters: z.array(z.string()).optional(),
    charFilters: z.array(z.string()).optional(),
  })
  .strict();

const listIndexesInput = z
  .object({ select: z.string().optional().describe("Comma-separated property names, or '*' for all") })
  .strict();

const updateIndexInput = z
  .object({
    indexName,
    allowIndexDowntime: z.boolean().optional().describe("Take the index offline briefly to add analysis components"),
    ifMatch: accessConditions.ifMatch,
    ifNoneMatch: accessConditions.ifNoneMatch,
    body: indexBody,
  })
  .strict();

function asModel<T>(value: Record<string, unknown>): T {
  return value as unknown as T;
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
export function createMcpTools(client: SearchServiceClient): readonly McpTool[] {
  return [
    {
      name: "datasources_list",
      description: "List every datasource available for the search service.",
      method: "GET",
      path: "/datasources",
      operationId: "DataSources_List",
      inputSchema: noInput,
      handler: (input) =>
        run(noInput, input, async (): Promise<DataSourceListResult> => client.listDataSources()),
    },
    {
      name: "datasources_create",
      description: "Create a new datasource describing where an indexer reads documents from.",
      method: "POST",
      path: "/datasources",
      operationId: "DataSources_Create",
      inputSchema: z.object({ body: datasourceBody }).strict(),
      handler: (input) =>
        run(z.object({ body: datasourceBody }).strict(), input, async (parsed): Promise<DataSource> =>
          client.createDataSource(asModel<DataSource>(parsed.body))
        ),
    },
    {
      name: "datasources_delete",
      description: "Delete a datasource by name.",
      method: "DELETE",
      path: "/datasources('{dataSourceName}')",
      operationId: "DataSources_Delete",
      inputSchema: z.object({ dataSourceName, ...accessConditions }).strict(),
      handler: (input) =>
        run(z.object({ dataSourceName, ...accessConditions }).strict(), input, async (parsed): Promise<void> => {
          await client.deleteDataSource(parsed.dataSourceName, {
            ifMatch: parsed.ifMatch,
            ifNoneMatch: parsed.ifNoneMatch,
          });
        }),
    },
    {
      name: "datasources_get",
      description: "Retrieve a datasource definition by name.",
      method: "GET",
      path: "/datasources('{dataSourceName}')",
      operationId: "DataSources_Get",
      inputSchema: z.object({ dataSourceName }).strict(),
      handler: (input) =>
        run(z.object({ dataSourceName }).strict(), input, async (parsed): Promise<DataSource> =>
          client.getDataSource(parsed.dataSourceName)
        ),
    },
    {
      name: "datasources_create_or_update",
      description: "Create a datasource or update it when it already exists.",
      method: "PUT",
      path: "/datasources('{dataSourceName}')",
      operationId: "DataSources_CreateOrUpdate",
      inputSchema: z.object({ dataSourceName, ...accessConditions, body: datasourceBody }).strict(),
      handler: (input) =>
        run(
          z.object({ dataSourceName, ...accessConditions, body: datasourceBody }).strict(),
          input,
          async (parsed): Promise<DataSource> =>
            client.createOrUpdateDataSource(parsed.dataSourceName, asModel<DataSource>(parsed.body), {
              ifMatch: parsed.ifMatch,
              ifNoneMatch: parsed.ifNoneMatch,
            })
        ),
    },
    {
      name: "indexers_list",
      description: "List every indexer available for the search service.",
      method: "GET",
      path: "/indexers",
      operationId: "Indexers_List",
      inputSchema: noInput,
      handler: (input) => run(noInput, input, async (): Promise<IndexerListResult> => client.listIndexers()),
    },
    {
      name: "indexers_create",
      description: "Create a new indexer that pulls documents from a datasource into an index.",
      method: "POST",
      path: "/indexers",
      operationId: "Indexers_Create",
      inputSchema: z.object({ body: indexerBody }).strict(),
      handler: (input) =>
        run(z.object({ body: indexerBody }).strict(), input, async (parsed): Promise<Indexer> =>
          client.createIndexer(asModel<Indexer>(parsed.body))
        ),
    },
    {
      name: "indexers_delete",
      description: "Delete an indexer by name.",
      method: "DELETE",
      path: "/indexers('{indexerName}')",
      operationId: "Indexers_Delete",
      inputSchema: z.object({ indexerName, ...accessConditions }).strict(),
      handler: (input) =>
        run(z.object({ indexerName, ...accessConditions }).strict(), input, async (parsed): Promise<void> => {
          await client.deleteIndexer(parsed.indexerName, { ifMatch: parsed.ifMatch, ifNoneMatch: parsed.ifNoneMatch });
        }),
    },
    {
      name: "indexers_get",
      description: "Retrieve an indexer definition by name.",
      method: "GET",
      path: "/indexers('{indexerName}')",
      operationId: "Indexers_Get",
      inputSchema: z.object({ indexerName }).strict(),
      handler: (input) =>
        run(z.object({ indexerName }).strict(), input, async (parsed): Promise<Indexer> =>
          client.getIndexer(parsed.indexerName)
        ),
    },
    {
      name: "indexers_create_or_update",
      description: "Create an indexer or update it when it already exists.",
      method: "PUT",
      path: "/indexers('{indexerName}')",
      operationId: "Indexers_CreateOrUpdate",
      inputSchema: z.object({ indexerName, ...accessConditions, body: indexerBody }).strict(),
      handler: (input) =>
        run(
          z.object({ indexerName, ...accessConditions, body: indexerBody }).strict(),
          input,
          async (parsed): Promise<Indexer> =>
            client.createOrUpdateIndexer(parsed.indexerName, asModel<Indexer>(parsed.body), {
              ifMatch: parsed.ifMatch,
              ifNoneMatch: parsed.ifNoneMatch,
            })
        ),
    },
    {
      name: "indexers_reset",
      description: "Reset the change tracking state associated with an indexer.",
      method: "POST",
      path: "/indexers('{indexerName}')/search.reset",
      operationId: "Indexers_Reset",
      inputSchema: z.object({ indexerName }).strict(),
      handler: (input) =>
        run(z.object({ indexerName }).strict(), input, async (parsed): Promise<void> => {
          await client.resetIndexer(parsed.indexerName);
        }),
    },
    {
      name: "indexers_run",
      description: "Run an indexer on demand.",
      method: "POST",
      path: "/indexers('{indexerName}')/search.run",
      operationId: "Indexers_Run",
      inputSchema: z.object({ indexerName }).strict(),
      handler: (input) =>
        run(z.object({ indexerName }).strict(), input, async (parsed): Promise<void> => {
          await client.runIndexer(parsed.indexerName);
        }),
    },
    {
      name: "indexers_get_status",
      description: "Return the current status and execution history of an indexer.",
      method: "GET",
      path: "/indexers('{indexerName}')/search.status",
      operationId: "Indexers_GetStatus",
      inputSchema: z.object({ indexerName }).strict(),
      handler: (input) =>
        run(z.object({ indexerName }).strict(), input, async (parsed): Promise<IndexerExecutionInfo> =>
          client.getIndexerStatus(parsed.indexerName)
        ),
    },
    {
      name: "indexes_list",
      description: "List every index available for the search service, optionally selecting properties.",
      method: "GET",
      path: "/indexes",
      operationId: "Indexes_List",
      inputSchema: listIndexesInput,
      handler: (input) =>
        run(listIndexesInput, input, async (parsed): Promise<IndexListResult> =>
          client.listIndexes({ select: parsed.select })
        ),
    },
    {
      name: "indexes_create",
      description: "Create a new index describing fields and search behaviour.",
      method: "POST",
      path: "/indexes",
      operationId: "Indexes_Create",
      inputSchema: z.object({ body: indexBody }).strict(),
      handler: (input) =>
        run(z.object({ body: indexBody }).strict(), input, async (parsed): Promise<Index> =>
          client.createIndex(asModel<Index>(parsed.body))
        ),
    },
    {
      name: "indexes_delete",
      description: "Delete an index and all the documents it contains.",
      method: "DELETE",
      path: "/indexes('{indexName}')",
      operationId: "Indexes_Delete",
      inputSchema: z.object({ indexName, ...accessConditions }).strict(),
      handler: (input) =>
        run(z.object({ indexName, ...accessConditions }).strict(), input, async (parsed): Promise<void> => {
          await client.deleteIndex(parsed.indexName, { ifMatch: parsed.ifMatch, ifNoneMatch: parsed.ifNoneMatch });
        }),
    },
    {
      name: "indexes_get",
      description: "Retrieve an index definition by name.",
      method: "GET",
      path: "/indexes('{indexName}')",
      operationId: "Indexes_Get",
      inputSchema: z.object({ indexName }).strict(),
      handler: (input) =>
        run(z.object({ indexName }).strict(), input, async (parsed): Promise<Index> => client.getIndex(parsed.indexName)),
    },
    {
      name: "indexes_create_or_update",
      description: "Create an index or update it when it already exists.",
      method: "PUT",
      path: "/indexes('{indexName}')",
      operationId: "Indexes_CreateOrUpdate",
      inputSchema: updateIndexInput,
      handler: (input) =>
        run(updateIndexInput, input, async (parsed): Promise<Index> =>
          client.createOrUpdateIndex(
            parsed.indexName,
            asModel<Index>(parsed.body),
            { allowIndexDowntime: parsed.allowIndexDowntime },
            { ifMatch: parsed.ifMatch, ifNoneMatch: parsed.ifNoneMatch }
          )
        ),
    },
    {
      name: "indexes_analyze",
      description: "Show how an analyzer breaks text into tokens.",
      method: "POST",
      path: "/indexes('{indexName}')/search.analyze",
      operationId: "Indexes_Analyze",
      inputSchema: z.object({ indexName, body: analyzeBody }).strict(),
      handler: (input) =>
        run(
          z.object({ indexName, body: analyzeBody }).strict(),
          input,
          async (parsed): Promise<AnalyzeResult> =>
            client.analyzeIndex(parsed.indexName, parsed.body as AnalyzeRequest)
        ),
    },
    {
      name: "indexes_get_statistics",
      description: "Return document count and storage usage for an index.",
      method: "GET",
      path: "/indexes('{indexName}')/search.stats",
      operationId: "Indexes_GetStatistics",
      inputSchema: z.object({ indexName }).strict(),
      handler: (input) =>
        run(z.object({ indexName }).strict(), input, async (parsed): Promise<IndexGetStatisticsResult> =>
          client.getIndexStatistics(parsed.indexName)
        ),
    },
    {
      name: "get_service_statistics",
      description: "Get service level statistics such as counters and limits.",
      method: "GET",
      path: "/servicestats",
      operationId: "GetServiceStatistics",
      inputSchema: noInput,
      handler: (input) => run(noInput, input, async (): Promise<ServiceStatistics> => client.getServiceStatistics()),
    },
    {
      name: "synonym_maps_list",
      description: "List every synonym map available for the search service.",
      method: "GET",
      path: "/synonymmaps",
      operationId: "SynonymMaps_List",
      inputSchema: noInput,
      handler: (input) => run(noInput, input, async (): Promise<SynonymMapListResult> => client.listSynonymMaps()),
    },
    {
      name: "synonym_maps_create",
      description: "Create a new synonym map.",
      method: "POST",
      path: "/synonymmaps",
      operationId: "SynonymMaps_Create",
      inputSchema: z.object({ body: synonymMapBody }).strict(),
      handler: (input) =>
        run(z.object({ body: synonymMapBody }).strict(), input, async (parsed): Promise<SynonymMap> =>
          client.createSynonymMap(asModel<SynonymMap>(parsed.body))
        ),
    },
    {
      name: "synonym_maps_delete",
      description: "Delete a synonym map by name.",
      method: "DELETE",
      path: "/synonymmaps('{synonymMapName}')",
      operationId: "SynonymMaps_Delete",
      inputSchema: z.object({ synonymMapName, ...accessConditions }).strict(),
      handler: (input) =>
        run(z.object({ synonymMapName, ...accessConditions }).strict(), input, async (parsed): Promise<void> => {
          await client.deleteSynonymMap(parsed.synonymMapName, {
            ifMatch: parsed.ifMatch,
            ifNoneMatch: parsed.ifNoneMatch,
          });
        }),
    },
    {
      name: "synonym_maps_get",
      description: "Retrieve a synonym map definition by name.",
      method: "GET",
      path: "/synonymmaps('{synonymMapName}')",
      operationId: "SynonymMaps_Get",
      inputSchema: z.object({ synonymMapName }).strict(),
      handler: (input) =>
        run(z.object({ synonymMapName }).strict(), input, async (parsed): Promise<SynonymMap> =>
          client.getSynonymMap(parsed.synonymMapName)
        ),
    },
    {
      name: "synonym_maps_create_or_update",
      description: "Create a synonym map or update it when it already exists.",
      method: "PUT",
      path: "/synonymmaps('{synonymMapName}')",
      operationId: "SynonymMaps_CreateOrUpdate",
      inputSchema: z.object({ synonymMapName, ...accessConditions, body: synonymMapBody }).strict(),
      handler: (input) =>
        run(
          z.object({ synonymMapName, ...accessConditions, body: synonymMapBody }).strict(),
          input,
          async (parsed): Promise<SynonymMap> =>
            client.createOrUpdateSynonymMap(parsed.synonymMapName, asModel<SynonymMap>(parsed.body), {
              ifMatch: parsed.ifMatch,
              ifNoneMatch: parsed.ifNoneMatch,
            })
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SearchServiceClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SearchServiceClient());

export type { ClientOptions };
