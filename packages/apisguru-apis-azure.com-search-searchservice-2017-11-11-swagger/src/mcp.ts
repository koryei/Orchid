import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AnalyzeRequest,
  type ClientOptions,
  type DataSource,
  type Indexer,
  type SearchIndex,
  type SynonymMap,
  type WriteOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-search-searchservice-2017-11-11-swagger";
const SERVER_VERSION = "0.0.1";

/** Common header parameters accepted by every operation. */
const base = {
  clientRequestId: z
    .string()
    .uuid()
    .optional()
    .describe("Tracking ID sent with the request to help with debugging."),
};

/** ETag precondition headers accepted by read/write operations. */
const etag = {
  ifMatch: z
    .string()
    .min(1)
    .optional()
    .describe("Perform the operation only if the server ETag matches this value."),
  ifNoneMatch: z
    .string()
    .min(1)
    .optional()
    .describe("Perform the operation only if the server ETag does not match this value."),
};

const dataSourceName = {
  dataSourceName: z.string().min(1).describe("The name of the datasource."),
};

const indexerName = {
  indexerName: z.string().min(1).describe("The name of the indexer."),
};

const indexName = {
  indexName: z.string().min(1).describe("The name of the index."),
};

const synonymMapName = {
  synonymMapName: z.string().min(1).describe("The name of the synonym map."),
};

const dataSourceSchema = z
  .object({
    name: z.string().min(1).describe("The name of the datasource."),
    type: z
      .string()
      .min(1)
      .describe("The datasource type, for example azuresql, documentdb, azureblob or azuretable."),
    credentials: z
      .object({ connectionString: z.string().min(1).describe("The connection string.") })
      .strict(),
    container: z
      .object({
        name: z.string().min(1).describe("The table, view or collection to index."),
        query: z.string().optional().describe("An optional datasource specific query."),
      })
      .strict(),
    description: z.string().optional(),
    dataChangeDetectionPolicy: z.record(z.unknown()).optional(),
    dataDeletionDetectionPolicy: z.record(z.unknown()).optional(),
  })
  .strict();

const indexerSchema = z
  .object({
    name: z.string().min(1),
    dataSourceName: z.string().min(1),
    targetIndexName: z.string().min(1),
    description: z.string().optional(),
    disabled: z.boolean().optional(),
    schedule: z
      .object({
        interval: z.string().min(1).describe("ISO 8601 duration, for example PT1H."),
        startTime: z.string().optional().describe("ISO 8601 date-time when the indexer should start."),
      })
      .strict()
      .optional(),
    parameters: z
      .object({
        batchSize: z.number().int().positive().optional(),
        maxFailedItems: z.number().int().optional(),
        maxFailedItemsPerBatch: z.number().int().optional(),
        base64EncodeKeys: z.boolean().optional(),
        configuration: z.record(z.unknown()).optional(),
      })
      .strict()
      .optional(),
    fieldMappings: z
      .array(
        z
          .object({
            sourceFieldName: z.string().min(1),
            targetFieldName: z.string().optional(),
            mappingFunction: z
              .object({
                name: z.string().min(1),
                parameters: z.record(z.unknown()).optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const indexFieldSchema = z
  .object({
    name: z.string().min(1),
    type: z.string().min(1).describe("An Edm type, for example Edm.String or Edm.Int32."),
    key: z.boolean().optional(),
    searchable: z.boolean().optional(),
    filterable: z.boolean().optional(),
    sortable: z.boolean().optional(),
    facetable: z.boolean().optional(),
    retrievable: z.boolean().optional(),
    analyzer: z.string().optional(),
    searchAnalyzer: z.string().optional(),
    indexAnalyzer: z.string().optional(),
    synonymMaps: z.array(z.string()).optional(),
  })
  .strict();

const indexSchema = z
  .object({
    name: z.string().min(1),
    fields: z.array(indexFieldSchema).min(1),
    defaultScoringProfile: z.string().optional(),
    corsOptions: z
      .object({
        allowedOrigins: z.array(z.string()).min(1),
        maxAgeInSeconds: z.number().int().nonnegative().optional(),
      })
      .strict()
      .optional(),
    suggesters: z.array(z.record(z.unknown())).optional(),
    scoringProfiles: z.array(z.record(z.unknown())).optional(),
    analyzers: z.array(z.record(z.unknown())).optional(),
    tokenizers: z.array(z.record(z.unknown())).optional(),
    tokenFilters: z.array(z.record(z.unknown())).optional(),
    charFilters: z.array(z.record(z.unknown())).optional(),
  })
  .strict();

const analyzeRequestSchema = z
  .object({
    text: z.string().min(1).describe("The text to break into tokens."),
    analyzer: z.string().optional(),
    tokenizer: z.string().optional(),
    tokenFilters: z.array(z.string()).optional(),
    charFilters: z.array(z.string()).optional(),
  })
  .strict();

const synonymMapSchema = z
  .object({
    name: z.string().min(1),
    format: z.literal("solr"),
    synonyms: z.string().min(1).describe("Newline separated synonym rules in solr format."),
  })
  .strict();

const emptySchema = z.object({ ...base }).strict();
const dataSourceRead = z.object({ ...base, ...dataSourceName, ...etag }).strict();
const dataSourceWrite = z
  .object({ ...base, ...dataSourceName, ...etag, body: dataSourceSchema })
  .strict();
const dataSourceCreate = z.object({ ...base, body: dataSourceSchema }).strict();
const indexerRead = z.object({ ...base, ...indexerName, ...etag }).strict();
const indexerWrite = z.object({ ...base, ...indexerName, ...etag, body: indexerSchema }).strict();
const indexerCreate = z.object({ ...base, body: indexerSchema }).strict();
const indexerAction = z.object({ ...base, ...indexerName }).strict();
const indexList = z
  .object({
    ...base,
    select: z
      .string()
      .optional()
      .describe("Comma separated JSON property names, or '*' for all properties."),
  })
  .strict();
const indexCreate = z.object({ ...base, body: indexSchema }).strict();
const indexRead = z.object({ ...base, ...indexName, ...etag }).strict();
const indexWrite = z
  .object({
    ...base,
    ...indexName,
    ...etag,
    allowIndexDowntime: z
      .boolean()
      .optional()
      .describe("Take the index offline briefly to allow new analysis components."),
    body: indexSchema,
  })
  .strict();
const analyzeParams = z.object({ ...base, ...indexName, body: analyzeRequestSchema }).strict();
const synonymMapRead = z.object({ ...base, ...synonymMapName, ...etag }).strict();
const synonymMapWrite = z
  .object({ ...base, ...synonymMapName, ...etag, body: synonymMapSchema })
  .strict();
const synonymMapCreate = z.object({ ...base, body: synonymMapSchema }).strict();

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

function writeOptions(parsed: { clientRequestId?: string; ifMatch?: string; ifNoneMatch?: string }): WriteOptions {
  return {
    clientRequestId: parsed.clientRequestId,
    ifMatch: parsed.ifMatch,
    ifNoneMatch: parsed.ifNoneMatch,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "datasources_list",
      description: "List all datasources available for the Azure Search service (GET /datasources).",
      method: "GET",
      path: "/datasources",
      operationId: "DataSources_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) =>
          client.listDataSources({ clientRequestId: parsed.clientRequestId })
        ),
    },
    {
      name: "datasources_create",
      description: "Create a new Azure Search datasource (POST /datasources).",
      method: "POST",
      path: "/datasources",
      operationId: "DataSources_Create",
      inputSchema: dataSourceCreate,
      handler: (input) =>
        run(dataSourceCreate, input, async (parsed) =>
          client.createDataSource(parsed.body as DataSource, {
            clientRequestId: parsed.clientRequestId,
          })
        ),
    },
    {
      name: "datasources_delete",
      description: "Delete an Azure Search datasource (DELETE /datasources('{dataSourceName}')).",
      method: "DELETE",
      path: "/datasources('{dataSourceName}')",
      operationId: "DataSources_Delete",
      inputSchema: dataSourceRead,
      handler: (input) =>
        run(dataSourceRead, input, async (parsed) => {
          await client.deleteDataSource(parsed.dataSourceName, writeOptions(parsed));
          return { deleted: parsed.dataSourceName };
        }),
    },
    {
      name: "datasources_get",
      description: "Retrieve a datasource definition from Azure Search (GET /datasources('{dataSourceName}')).",
      method: "GET",
      path: "/datasources('{dataSourceName}')",
      operationId: "DataSources_Get",
      inputSchema: dataSourceRead,
      handler: (input) =>
        run(dataSourceRead, input, async (parsed) =>
          client.getDataSource(parsed.dataSourceName, {
            clientRequestId: parsed.clientRequestId,
          })
        ),
    },
    {
      name: "datasources_create_or_update",
      description:
        "Create a datasource or update it when it already exists (PUT /datasources('{dataSourceName}')).",
      method: "PUT",
      path: "/datasources('{dataSourceName}')",
      operationId: "DataSources_CreateOrUpdate",
      inputSchema: dataSourceWrite,
      handler: (input) =>
        run(dataSourceWrite, input, async (parsed) =>
          client.createOrUpdateDataSource(
            parsed.dataSourceName,
            parsed.body as DataSource,
            writeOptions(parsed)
          )
        ),
    },
    {
      name: "indexers_list",
      description: "List all indexers available for the Azure Search service (GET /indexers).",
      method: "GET",
      path: "/indexers",
      operationId: "Indexers_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) =>
          client.listIndexers({ clientRequestId: parsed.clientRequestId })
        ),
    },
    {
      name: "indexers_create",
      description: "Create a new Azure Search indexer (POST /indexers).",
      method: "POST",
      path: "/indexers",
      operationId: "Indexers_Create",
      inputSchema: indexerCreate,
      handler: (input) =>
        run(indexerCreate, input, async (parsed) =>
          client.createIndexer(parsed.body as Indexer, {
            clientRequestId: parsed.clientRequestId,
          })
        ),
    },
    {
      name: "indexers_delete",
      description: "Delete an Azure Search indexer (DELETE /indexers('{indexerName}')).",
      method: "DELETE",
      path: "/indexers('{indexerName}')",
      operationId: "Indexers_Delete",
      inputSchema: indexerRead,
      handler: (input) =>
        run(indexerRead, input, async (parsed) => {
          await client.deleteIndexer(parsed.indexerName, writeOptions(parsed));
          return { deleted: parsed.indexerName };
        }),
    },
    {
      name: "indexers_get",
      description: "Retrieve an indexer definition from Azure Search (GET /indexers('{indexerName}')).",
      method: "GET",
      path: "/indexers('{indexerName}')",
      operationId: "Indexers_Get",
      inputSchema: indexerRead,
      handler: (input) =>
        run(indexerRead, input, async (parsed) =>
          client.getIndexer(parsed.indexerName, { clientRequestId: parsed.clientRequestId })
        ),
    },
    {
      name: "indexers_create_or_update",
      description:
        "Create an indexer or update it when it already exists (PUT /indexers('{indexerName}')).",
      method: "PUT",
      path: "/indexers('{indexerName}')",
      operationId: "Indexers_CreateOrUpdate",
      inputSchema: indexerWrite,
      handler: (input) =>
        run(indexerWrite, input, async (parsed) =>
          client.createOrUpdateIndexer(parsed.indexerName, parsed.body as Indexer, writeOptions(parsed))
        ),
    },
    {
      name: "indexers_reset",
      description:
        "Reset the change tracking state associated with an indexer (POST /indexers('{indexerName}')/search.reset).",
      method: "POST",
      path: "/indexers('{indexerName}')/search.reset",
      operationId: "Indexers_Reset",
      inputSchema: indexerAction,
      handler: (input) =>
        run(indexerAction, input, async (parsed) => {
          await client.resetIndexer(parsed.indexerName, {
            clientRequestId: parsed.clientRequestId,
          });
          return { reset: parsed.indexerName };
        }),
    },
    {
      name: "indexers_run",
      description: "Run an Azure Search indexer on-demand (POST /indexers('{indexerName}')/search.run).",
      method: "POST",
      path: "/indexers('{indexerName}')/search.run",
      operationId: "Indexers_Run",
      inputSchema: indexerAction,
      handler: (input) =>
        run(indexerAction, input, async (parsed) => {
          await client.runIndexer(parsed.indexerName, { clientRequestId: parsed.clientRequestId });
          return { started: parsed.indexerName };
        }),
    },
    {
      name: "indexers_get_status",
      description:
        "Return the current status and execution history of an indexer (GET /indexers('{indexerName}')/search.status).",
      method: "GET",
      path: "/indexers('{indexerName}')/search.status",
      operationId: "Indexers_GetStatus",
      inputSchema: indexerAction,
      handler: (input) =>
        run(indexerAction, input, async (parsed) =>
          client.getIndexerStatus(parsed.indexerName, {
            clientRequestId: parsed.clientRequestId,
          })
        ),
    },
    {
      name: "indexes_list",
      description: "List all indexes available for the Azure Search service (GET /indexes).",
      method: "GET",
      path: "/indexes",
      operationId: "Indexes_List",
      inputSchema: indexList,
      handler: (input) =>
        run(indexList, input, async (parsed) =>
          client.listIndexes({ select: parsed.select, clientRequestId: parsed.clientRequestId })
        ),
    },
    {
      name: "indexes_create",
      description: "Create a new Azure Search index (POST /indexes).",
      method: "POST",
      path: "/indexes",
      operationId: "Indexes_Create",
      inputSchema: indexCreate,
      handler: (input) =>
        run(indexCreate, input, async (parsed) =>
          client.createIndex(parsed.body as SearchIndex, {
            clientRequestId: parsed.clientRequestId,
          })
        ),
    },
    {
      name: "indexes_delete",
      description:
        "Delete an Azure Search index and all its documents (DELETE /indexes('{indexName}')).",
      method: "DELETE",
      path: "/indexes('{indexName}')",
      operationId: "Indexes_Delete",
      inputSchema: indexRead,
      handler: (input) =>
        run(indexRead, input, async (parsed) => {
          await client.deleteIndex(parsed.indexName, writeOptions(parsed));
          return { deleted: parsed.indexName };
        }),
    },
    {
      name: "indexes_get",
      description: "Retrieve an index definition from Azure Search (GET /indexes('{indexName}')).",
      method: "GET",
      path: "/indexes('{indexName}')",
      operationId: "Indexes_Get",
      inputSchema: indexRead,
      handler: (input) =>
        run(indexRead, input, async (parsed) =>
          client.getIndex(parsed.indexName, { clientRequestId: parsed.clientRequestId })
        ),
    },
    {
      name: "indexes_create_or_update",
      description:
        "Create an index or update it when it already exists (PUT /indexes('{indexName}')).",
      method: "PUT",
      path: "/indexes('{indexName}')",
      operationId: "Indexes_CreateOrUpdate",
      inputSchema: indexWrite,
      handler: (input) =>
        run(indexWrite, input, async (parsed) =>
          client.createOrUpdateIndex(parsed.indexName, parsed.body as SearchIndex, {
            ...writeOptions(parsed),
            allowIndexDowntime: parsed.allowIndexDowntime,
          })
        ),
    },
    {
      name: "indexes_analyze",
      description:
        "Show how an analyzer breaks text into tokens (POST /indexes('{indexName}')/search.analyze).",
      method: "POST",
      path: "/indexes('{indexName}')/search.analyze",
      operationId: "Indexes_Analyze",
      inputSchema: analyzeParams,
      handler: (input) =>
        run(analyzeParams, input, async (parsed) =>
          client.analyzeIndex(parsed.indexName, parsed.body as AnalyzeRequest, {
            clientRequestId: parsed.clientRequestId,
          })
        ),
    },
    {
      name: "indexes_get_statistics",
      description:
        "Return statistics for an index including document count and storage usage (GET /indexes('{indexName}')/search.stats).",
      method: "GET",
      path: "/indexes('{indexName}')/search.stats",
      operationId: "Indexes_GetStatistics",
      inputSchema: indexRead,
      handler: (input) =>
        run(indexRead, input, async (parsed) =>
          client.getIndexStatistics(parsed.indexName, {
            clientRequestId: parsed.clientRequestId,
          })
        ),
    },
    {
      name: "get_service_statistics",
      description: "Get service level statistics for the Azure Search service (GET /servicestats).",
      method: "GET",
      path: "/servicestats",
      operationId: "GetServiceStatistics",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) =>
          client.getServiceStatistics({ clientRequestId: parsed.clientRequestId })
        ),
    },
    {
      name: "synonymmaps_list",
      description: "List all synonym maps available for the service (GET /synonymmaps).",
      method: "GET",
      path: "/synonymmaps",
      operationId: "SynonymMaps_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) =>
          client.listSynonymMaps({ clientRequestId: parsed.clientRequestId })
        ),
    },
    {
      name: "synonymmaps_create",
      description: "Create a new Azure Search synonym map (POST /synonymmaps).",
      method: "POST",
      path: "/synonymmaps",
      operationId: "SynonymMaps_Create",
      inputSchema: synonymMapCreate,
      handler: (input) =>
        run(synonymMapCreate, input, async (parsed) =>
          client.createSynonymMap(parsed.body as SynonymMap, {
            clientRequestId: parsed.clientRequestId,
          })
        ),
    },
    {
      name: "synonymmaps_delete",
      description: "Delete an Azure Search synonym map (DELETE /synonymmaps('{synonymMapName}')).",
      method: "DELETE",
      path: "/synonymmaps('{synonymMapName}')",
      operationId: "SynonymMaps_Delete",
      inputSchema: synonymMapRead,
      handler: (input) =>
        run(synonymMapRead, input, async (parsed) => {
          await client.deleteSynonymMap(parsed.synonymMapName, writeOptions(parsed));
          return { deleted: parsed.synonymMapName };
        }),
    },
    {
      name: "synonymmaps_get",
      description: "Retrieve a synonym map definition (GET /synonymmaps('{synonymMapName}')).",
      method: "GET",
      path: "/synonymmaps('{synonymMapName}')",
      operationId: "SynonymMaps_Get",
      inputSchema: synonymMapRead,
      handler: (input) =>
        run(synonymMapRead, input, async (parsed) =>
          client.getSynonymMap(parsed.synonymMapName, {
            clientRequestId: parsed.clientRequestId,
          })
        ),
    },
    {
      name: "synonymmaps_create_or_update",
      description:
        "Create a synonym map or update it when it already exists (PUT /synonymmaps('{synonymMapName}')).",
      method: "PUT",
      path: "/synonymmaps('{synonymMapName}')",
      operationId: "SynonymMaps_CreateOrUpdate",
      inputSchema: synonymMapWrite,
      handler: (input) =>
        run(synonymMapWrite, input, async (parsed) =>
          client.createOrUpdateSynonymMap(
            parsed.synonymMapName,
            parsed.body as SynonymMap,
            writeOptions(parsed)
          )
        ),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
