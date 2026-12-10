import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type DataSource,
  type DataSourceListResult,
  type Index,
  type Indexer,
  type IndexerExecutionInfo,
  type IndexerListResult,
  type IndexGetStatisticsResult,
  type IndexListResult,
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

/** Semantic MCP server exposing every operation of the Azure Search service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-search-searchservice-2015-02-28-swagger";
const SERVER_VERSION = "2015-02-28";

const DATASOURCES = "/datasources";
const DATASOURCE_ITEM = "/datasources('{dataSourceName}')";
const INDEXERS = "/indexers";
const INDEXER_ITEM = "/indexers('{indexerName}')";
const INDEXER_RESET = "/indexers('{indexerName}')/search.reset";
const INDEXER_RUN = "/indexers('{indexerName}')/search.run";
const INDEXER_STATUS = "/indexers('{indexerName}')/search.status";
const INDEXES = "/indexes";
const INDEX_ITEM = "/indexes('{indexName}')";
const INDEX_STATS = "/indexes('{indexName}')/search.stats";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Overrides the client api-version query parameter (spec version 2015-02-28)");

const clientRequestIdSchema = z
  .string()
  .min(1)
  .max(64)
  .optional()
  .describe("Tracking ID sent as the client-request-id header to help with debugging");

const dataSourceNameSchema = z.string().min(1).describe("The name of the datasource");

const indexerNameSchema = z.string().min(1).describe("The name of the indexer");

const indexNameSchema = z.string().min(1).describe("The name of the index");

const commonShape = {
  apiVersion: apiVersionSchema,
  clientRequestId: clientRequestIdSchema,
};

const dataSourceCredentialsSchema = z
  .object({
    connectionString: z.string().min(1).describe("Connection string for the datasource"),
  })
  .strict();

const dataContainerSchema = z
  .object({
    name: z.string().min(1).describe("Table, view or collection name"),
    query: z.string().optional().describe("Query applied to this data container"),
  })
  .strict();

const detectionPolicySchema = z
  .object({
    "@odata.type": z.string().min(1).describe("Discriminator of the detection policy"),
  })
  .strict();

const dataSourceSchema = z
  .object({
    name: z.string().min(1).describe("The name of the datasource"),
    type: z.string().min(1).describe("The type of the datasource"),
    credentials: dataSourceCredentialsSchema,
    container: dataContainerSchema,
    description: z.string().optional(),
    dataChangeDetectionPolicy: detectionPolicySchema.optional(),
    dataDeletionDetectionPolicy: detectionPolicySchema.optional(),
  })
  .strict();

const indexingParametersSchema = z
  .object({
    maxFailedItems: z.number().int().optional(),
    maxFailedItemsPerBatch: z.number().int().optional(),
    base64EncodeKeys: z.boolean().optional(),
  })
  .strict();

const indexingScheduleSchema = z
  .object({
    interval: z.string().min(1).describe("Interval of time between indexer executions"),
    startTime: z.string().min(1).optional().describe("When the indexer should start running"),
  })
  .strict();

const indexerSchema = z
  .object({
    name: z.string().min(1).describe("The name of the indexer"),
    dataSourceName: z.string().min(1).describe("Datasource the indexer reads data from"),
    targetIndexName: z.string().min(1).describe("Index the indexer writes data to"),
    description: z.string().optional(),
    parameters: indexingParametersSchema.optional(),
    schedule: indexingScheduleSchema.optional(),
  })
  .strict();

const fieldSchema = z
  .object({
    name: z.string().min(1).describe("The name of the field"),
    type: z.string().min(1).describe("The data type of the field"),
    key: z.boolean().optional(),
    searchable: z.boolean().optional(),
    filterable: z.boolean().optional(),
    sortable: z.boolean().optional(),
    facetable: z.boolean().optional(),
    retrievable: z.boolean().optional(),
    analyzer: z.string().min(1).optional(),
  })
  .strict();

const suggesterSchema = z
  .object({
    name: z.string().min(1).describe("The name of the suggester"),
    searchMode: z.enum(["analyzingInfixMatching"]),
    sourceFields: z.array(z.string().min(1)).min(1),
  })
  .strict();

const scoringFunctionSchema = z
  .object({
    type: z.string().min(1),
    fieldName: z.string().min(1),
    boost: z.number(),
    interpolation: z.enum(["linear", "constant", "quadratic", "logarithmic"]).optional(),
  })
  .strict();

const scoringProfileSchema = z
  .object({
    name: z.string().min(1),
    text: z.object({ weights: z.record(z.number()) }).strict().optional(),
    functions: z.array(scoringFunctionSchema).optional(),
    functionAggregation: z
      .enum(["sum", "average", "minimum", "maximum", "firstMatching"])
      .optional(),
  })
  .strict();

const corsOptionsSchema = z
  .object({
    allowedOrigins: z.array(z.string().min(1)).min(1),
    maxAgeInSeconds: z.number().int().optional(),
  })
  .strict();

const indexSchema = z
  .object({
    name: z.string().min(1).describe("The name of the index"),
    fields: z.array(fieldSchema).min(1).describe("The fields of the index"),
    suggesters: z.array(suggesterSchema).optional(),
    scoringProfiles: z.array(scoringProfileSchema).optional(),
    defaultScoringProfile: z.string().optional(),
    corsOptions: corsOptionsSchema.optional(),
  })
  .strict();

const listInputSchema = z.object(commonShape).strict();

const dataSourceItemInputSchema = z
  .object({ dataSourceName: dataSourceNameSchema, ...commonShape })
  .strict();

const dataSourceCreateInputSchema = z
  .object({ body: dataSourceSchema, ...commonShape })
  .strict();

const dataSourcePutInputSchema = z
  .object({ dataSourceName: dataSourceNameSchema, body: dataSourceSchema, ...commonShape })
  .strict();

const indexerItemInputSchema = z
  .object({ indexerName: indexerNameSchema, ...commonShape })
  .strict();

const indexerCreateInputSchema = z.object({ body: indexerSchema, ...commonShape }).strict();

const indexerPutInputSchema = z
  .object({ indexerName: indexerNameSchema, body: indexerSchema, ...commonShape })
  .strict();

const indexListInputSchema = z
  .object({
    select: z
      .string()
      .min(1)
      .optional()
      .describe("Comma-separated list of index properties to retrieve, or '*' for all"),
    ...commonShape,
  })
  .strict();

const indexItemInputSchema = z.object({ indexName: indexNameSchema, ...commonShape }).strict();

const indexCreateInputSchema = z.object({ body: indexSchema, ...commonShape }).strict();

const indexPutInputSchema = z
  .object({ indexName: indexNameSchema, body: indexSchema, ...commonShape })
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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

function makeTool<Schema extends z.ZodTypeAny>(
  spec: {
    name: string;
    description: string;
    method: string;
    path: string;
    operationId: string;
    inputSchema: Schema;
  },
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return { ...spec, handler: (input) => run(spec.inputSchema, input, execute) };
}

const OK_RESULT = { ok: true };

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool(
      {
        name: "datasources_list",
        description:
          "List all datasources available for the Azure Search service (GET /datasources).",
        method: "GET",
        path: DATASOURCES,
        operationId: "DataSources_List",
        inputSchema: listInputSchema,
      },
      async (parsed): Promise<DataSourceListResult> => client.listDataSources(parsed)
    ),
    makeTool(
      {
        name: "datasources_create",
        description: "Create a new Azure Search datasource (POST /datasources).",
        method: "POST",
        path: DATASOURCES,
        operationId: "DataSources_Create",
        inputSchema: dataSourceCreateInputSchema,
      },
      async (parsed): Promise<DataSource> => client.createDataSource(parsed)
    ),
    makeTool(
      {
        name: "datasources_delete",
        description: "Delete an Azure Search datasource by name (DELETE /datasources).",
        method: "DELETE",
        path: DATASOURCE_ITEM,
        operationId: "DataSources_Delete",
        inputSchema: dataSourceItemInputSchema,
      },
      async (parsed): Promise<unknown> => {
        await client.deleteDataSource(parsed);
        return OK_RESULT;
      }
    ),
    makeTool(
      {
        name: "datasources_get",
        description: "Retrieve a datasource definition from Azure Search (GET /datasources).",
        method: "GET",
        path: DATASOURCE_ITEM,
        operationId: "DataSources_Get",
        inputSchema: dataSourceItemInputSchema,
      },
      async (parsed): Promise<DataSource> => client.getDataSource(parsed)
    ),
    makeTool(
      {
        name: "datasources_create_or_update",
        description:
          "Create a datasource or update it when it already exists (PUT /datasources).",
        method: "PUT",
        path: DATASOURCE_ITEM,
        operationId: "DataSources_CreateOrUpdate",
        inputSchema: dataSourcePutInputSchema,
      },
      async (parsed): Promise<DataSource> => client.createOrUpdateDataSource(parsed)
    ),
    makeTool(
      {
        name: "indexers_list",
        description: "List all indexers available for the Azure Search service (GET /indexers).",
        method: "GET",
        path: INDEXERS,
        operationId: "Indexers_List",
        inputSchema: listInputSchema,
      },
      async (parsed): Promise<IndexerListResult> => client.listIndexers(parsed)
    ),
    makeTool(
      {
        name: "indexers_create",
        description: "Create a new Azure Search indexer (POST /indexers).",
        method: "POST",
        path: INDEXERS,
        operationId: "Indexers_Create",
        inputSchema: indexerCreateInputSchema,
      },
      async (parsed): Promise<Indexer> => client.createIndexer(parsed)
    ),
    makeTool(
      {
        name: "indexers_delete",
        description: "Delete an Azure Search indexer by name (DELETE /indexers).",
        method: "DELETE",
        path: INDEXER_ITEM,
        operationId: "Indexers_Delete",
        inputSchema: indexerItemInputSchema,
      },
      async (parsed): Promise<unknown> => {
        await client.deleteIndexer(parsed);
        return OK_RESULT;
      }
    ),
    makeTool(
      {
        name: "indexers_get",
        description: "Retrieve an indexer definition from Azure Search (GET /indexers).",
        method: "GET",
        path: INDEXER_ITEM,
        operationId: "Indexers_Get",
        inputSchema: indexerItemInputSchema,
      },
      async (parsed): Promise<Indexer> => client.getIndexer(parsed)
    ),
    makeTool(
      {
        name: "indexers_create_or_update",
        description: "Create an indexer or update it when it already exists (PUT /indexers).",
        method: "PUT",
        path: INDEXER_ITEM,
        operationId: "Indexers_CreateOrUpdate",
        inputSchema: indexerPutInputSchema,
      },
      async (parsed): Promise<Indexer> => client.createOrUpdateIndexer(parsed)
    ),
    makeTool(
      {
        name: "indexers_reset",
        description:
          "Reset the change tracking state associated with an indexer (POST /indexers/{name}/search.reset).",
        method: "POST",
        path: INDEXER_RESET,
        operationId: "Indexers_Reset",
        inputSchema: indexerItemInputSchema,
      },
      async (parsed): Promise<unknown> => {
        await client.resetIndexer(parsed);
        return OK_RESULT;
      }
    ),
    makeTool(
      {
        name: "indexers_run",
        description: "Run an Azure Search indexer on-demand (POST /indexers/{name}/search.run).",
        method: "POST",
        path: INDEXER_RUN,
        operationId: "Indexers_Run",
        inputSchema: indexerItemInputSchema,
      },
      async (parsed): Promise<unknown> => {
        await client.runIndexer(parsed);
        return OK_RESULT;
      }
    ),
    makeTool(
      {
        name: "indexers_get_status",
        description:
          "Return the current status and execution history of an indexer (GET /indexers/{name}/search.status).",
        method: "GET",
        path: INDEXER_STATUS,
        operationId: "Indexers_GetStatus",
        inputSchema: indexerItemInputSchema,
      },
      async (parsed): Promise<IndexerExecutionInfo> => client.getIndexerStatus(parsed)
    ),
    makeTool(
      {
        name: "indexes_list",
        description:
          "List all indexes available for the Azure Search service, optionally projecting properties (GET /indexes).",
        method: "GET",
        path: INDEXES,
        operationId: "Indexes_List",
        inputSchema: indexListInputSchema,
      },
      async (parsed): Promise<IndexListResult> => client.listIndexes(parsed)
    ),
    makeTool(
      {
        name: "indexes_create",
        description: "Create a new Azure Search index (POST /indexes).",
        method: "POST",
        path: INDEXES,
        operationId: "Indexes_Create",
        inputSchema: indexCreateInputSchema,
      },
      async (parsed): Promise<Index> => client.createIndex(parsed)
    ),
    makeTool(
      {
        name: "indexes_delete",
        description:
          "Delete an Azure Search index and all the documents it contains (DELETE /indexes).",
        method: "DELETE",
        path: INDEX_ITEM,
        operationId: "Indexes_Delete",
        inputSchema: indexItemInputSchema,
      },
      async (parsed): Promise<unknown> => {
        await client.deleteIndex(parsed);
        return OK_RESULT;
      }
    ),
    makeTool(
      {
        name: "indexes_get",
        description: "Retrieve an index definition from Azure Search (GET /indexes).",
        method: "GET",
        path: INDEX_ITEM,
        operationId: "Indexes_Get",
        inputSchema: indexItemInputSchema,
      },
      async (parsed): Promise<Index> => client.getIndex(parsed)
    ),
    makeTool(
      {
        name: "indexes_create_or_update",
        description: "Create an index or update it when it already exists (PUT /indexes).",
        method: "PUT",
        path: INDEX_ITEM,
        operationId: "Indexes_CreateOrUpdate",
        inputSchema: indexPutInputSchema,
      },
      async (parsed): Promise<Index> => client.createOrUpdateIndex(parsed)
    ),
    makeTool(
      {
        name: "indexes_get_statistics",
        description:
          "Return document count and storage usage for an index (GET /indexes/{name}/search.stats).",
        method: "GET",
        path: INDEX_STATS,
        operationId: "Indexes_GetStatistics",
        inputSchema: indexItemInputSchema,
      },
      async (parsed): Promise<IndexGetStatisticsResult> => client.getIndexStatistics(parsed)
    ),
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

export type { DataSource, Index, Indexer };
