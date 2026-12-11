import { z } from "zod";
import {
  SearchServiceClient,
  ApiError,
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
  type ServiceStatistics,
  type Skillset,
  type SkillsetListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-search-searchservice-2017-11-11-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Hard caps that keep hostile MCP payloads from exhausting memory or the stack. */
const MAX_STRING_LENGTH = 8192;
const MAX_ARRAY_LENGTH = 512;
const MAX_SCHEMA_DEPTH = 42;
const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** A bounded string: rejects oversize payloads and control characters early. */
const boundedString = z.string().max(MAX_STRING_LENGTH).regex(/^[^\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]*$/);

/** Recursively reject prototype-pollution keys and excessively deep input. */
function assertNoPollution(value: unknown, depth = 0): void {
  if (depth > MAX_SCHEMA_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertNoPollution(item, depth + 1);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  for (const key of Object.keys(value)) {
    if (POLLUTION_KEYS.has(key)) {
      throw new Error(`Prototype pollution key rejected: ${key}`);
    }
    assertNoPollution((value as Record<string, unknown>)[key], depth + 1);
  }
}

const etagSchema = boundedString.optional().describe("ETag precondition value.");
const preferSchema = boundedString
  .optional()
  .describe("Prefer header; use 'return=representation' to get the resource back.");
const clientRequestIdSchema = boundedString
  .optional()
  .describe("Tracking ID sent with the request to help with debugging.");

const conditionsShape = {
  clientRequestId: clientRequestIdSchema,
  ifMatch: etagSchema,
  ifNoneMatch: etagSchema,
  prefer: preferSchema,
} as const;

const dataSourceNameSchema = boundedString.min(1).describe("The name of the datasource.");
const indexerNameSchema = boundedString.min(1).describe("The name of the indexer.");
const indexNameSchema = boundedString.min(1).describe("The name of the index.");
const skillsetNameSchema = boundedString.min(1).describe("The name of the skillset.");
const synonymMapNameSchema = boundedString.min(1).describe("The name of the synonym map.");

const safeRecord = z.preprocess((value: unknown) => {
  assertNoPollution(value);
  return value;
}, z.record(z.unknown()));

const dataContainerSchema = z
  .object({
    name: boundedString.min(1).describe("The name of the table, view or collection to index."),
    query: boundedString.optional().describe("A datasource-specific query applied to the container."),
  })
  .strict();

const dataSourceSchema = z
  .object({
    "@odata.etag": boundedString.optional().describe("The ETag of the datasource."),
    name: boundedString.min(1).describe("The name of the datasource."),
    description: boundedString.optional().describe("The description of the datasource."),
    type: z
      .enum(["azuresql", "cosmosdb", "azureblob", "azuretable"])
      .describe("The type of the datasource."),
    credentials: z
      .object({ connectionString: boundedString.min(1).describe("The connection string.") })
      .strict()
      .describe("Credentials used to connect to the datasource."),
    container: dataContainerSchema.describe("The entity that will be indexed."),
    dataChangeDetectionPolicy: z
      .object({ "@odata.type": boundedString.min(1) })
      .passthrough()
      .optional()
      .describe("The data change detection policy."),
    dataDeletionDetectionPolicy: z
      .object({ "@odata.type": boundedString.min(1) })
      .passthrough()
      .optional()
      .describe("The data deletion detection policy."),
  })
  .strict();

const fieldMappingSchema = z
  .object({
    sourceFieldName: boundedString.min(1).describe("The name of the field in the data source."),
    targetFieldName: boundedString.optional().describe("The name of the target field in the index."),
    mappingFunction: z
      .object({
        name: boundedString.min(1).describe("The name of the field mapping function."),
        parameters: safeRecord.optional().describe("A dictionary of parameter name/value pairs."),
      })
      .strict()
      .optional()
      .describe("A function that transforms the source value before indexing."),
  })
  .strict();

const indexerSchema = z
  .object({
    "@odata.etag": boundedString.optional().describe("The ETag of the indexer."),
    name: boundedString.min(1).describe("The name of the indexer."),
    description: boundedString.optional().describe("The description of the indexer."),
    dataSourceName: boundedString.min(1).describe("The datasource this indexer reads from."),
    targetIndexName: boundedString.min(1).describe("The index this indexer writes to."),
    skillsetName: boundedString.optional().describe("The skillset executing with this indexer."),
    disabled: z.boolean().optional().describe("Whether the indexer is disabled."),
    schedule: z
      .object({
        interval: boundedString
          .min(1)
          .describe("The interval between executions (ISO 8601 duration)."),
        startTime: boundedString.optional().describe("When the indexer should start running."),
      })
      .strict()
      .optional()
      .describe("The execution schedule."),
    parameters: z
      .object({
        batchSize: z.number().int().optional().describe("Items indexed per batch."),
        maxFailedItems: z.number().int().optional().describe("Max failed items per execution."),
        maxFailedItemsPerBatch: z.number().int().optional().describe("Max failed items per batch."),
        base64EncodeKeys: z.boolean().optional().describe("Base64-encode key field values."),
        configuration: safeRecord.optional().describe("Indexer-specific configuration."),
      })
      .strict()
      .optional()
      .describe("Parameters for indexer execution."),
    fieldMappings: z.array(fieldMappingSchema).max(MAX_ARRAY_LENGTH).optional().describe("Field mappings."),
    outputFieldMappings: z
      .array(fieldMappingSchema)
      .max(MAX_ARRAY_LENGTH)
      .optional()
      .describe("Output field mappings applied after enrichment."),
  })
  .strict();

const fieldSchema: z.ZodType<unknown> = z.lazy(() =>
  z
    .object({
      name: boundedString.min(1).describe("The name of the field."),
      type: z
        .enum([
          "Edm.String",
          "Edm.Int32",
          "Edm.Int64",
          "Edm.Double",
          "Edm.Boolean",
          "Edm.DateTimeOffset",
          "Edm.GeographyPoint",
          "Edm.ComplexType",
        ])
        .describe("The data type of the field."),
      key: z.boolean().optional().describe("Whether the field is the document key."),
      searchable: z.boolean().optional().describe("Whether the field is full-text searchable."),
      filterable: z.boolean().optional().describe("Whether the field can be used in $filter."),
      sortable: z.boolean().optional().describe("Whether the field can be used in $orderby."),
      facetable: z.boolean().optional().describe("Whether the field can be used in facets."),
      retrievable: z.boolean().optional().describe("Whether the field is returned in results."),
      analyzer: boundedString.optional().describe("The analyzer used at indexing and query time."),
      searchAnalyzer: boundedString.optional().describe("The analyzer used at query time."),
      indexAnalyzer: boundedString.optional().describe("The analyzer used at indexing time."),
      synonymMaps: z.array(boundedString).max(MAX_ARRAY_LENGTH).optional().describe("Associated synonym map names."),
      fields: z
        .array(z.lazy(() => fieldSchema))
        .max(MAX_ARRAY_LENGTH)
        .optional()
        .describe("Sub-fields of a complex field."),
    })
    .strict()
);

const indexSchema = z
  .object({
    "@odata.etag": boundedString.optional().describe("The ETag of the index."),
    name: boundedString.min(1).describe("The name of the index."),
    fields: z.array(fieldSchema).min(1).max(MAX_ARRAY_LENGTH).describe("The fields of the index."),
    scoringProfiles: z.array(safeRecord).max(MAX_ARRAY_LENGTH).optional().describe("The scoring profiles."),
    defaultScoringProfile: boundedString.optional().describe("The default scoring profile name."),
    corsOptions: z
      .object({
        allowedOrigins: z
          .array(boundedString)
          .max(MAX_ARRAY_LENGTH)
          .describe("Origins allowed to call the index."),
        maxAgeInSeconds: z.number().int().optional().describe("CORS preflight cache duration."),
      })
      .strict()
      .optional()
      .describe("Cross-Origin Resource Sharing options."),
    suggesters: z.array(safeRecord).max(MAX_ARRAY_LENGTH).optional().describe("The suggesters."),
    analyzers: z.array(safeRecord).max(MAX_ARRAY_LENGTH).optional().describe("Custom analyzers."),
    tokenizers: z.array(safeRecord).max(MAX_ARRAY_LENGTH).optional().describe("Custom tokenizers."),
    tokenFilters: z.array(safeRecord).max(MAX_ARRAY_LENGTH).optional().describe("Custom token filters."),
    charFilters: z.array(safeRecord).max(MAX_ARRAY_LENGTH).optional().describe("Custom character filters."),
    encryptionKey: safeRecord.optional().describe("Customer-managed encryption key."),
  })
  .strict();

const analyzeRequestSchema = z
  .object({
    text: z.string().max(MAX_STRING_LENGTH).describe("The text to break into tokens."),
    analyzer: boundedString.optional().describe("The name of the analyzer to use."),
    tokenizer: boundedString.optional().describe("The name of the tokenizer to use."),
    tokenFilters: z
      .array(boundedString)
      .max(MAX_ARRAY_LENGTH)
      .optional()
      .describe("Token filters to apply."),
    charFilters: z
      .array(boundedString)
      .max(MAX_ARRAY_LENGTH)
      .optional()
      .describe("Character filters to apply."),
  })
  .strict();

const skillSchema = z
  .object({
    "@odata.type": boundedString.min(1).describe("The discriminator of the skill."),
    description: boundedString.optional().describe("The description of the skill."),
    context: boundedString.optional().describe("The level at which operations take place."),
    inputs: z
      .array(z.object({ name: boundedString, source: boundedString }).strict())
      .max(MAX_ARRAY_LENGTH)
      .optional()
      .describe("Inputs of the skill."),
    outputs: z
      .array(
        z.object({ name: boundedString, targetName: boundedString.optional() }).strict()
      )
      .max(MAX_ARRAY_LENGTH)
      .optional()
      .describe("Outputs of the skill."),
  })
  .passthrough();

const skillsetSchema = z
  .object({
    "@odata.etag": boundedString.optional().describe("The ETag of the skillset."),
    name: boundedString.min(1).describe("The name of the skillset."),
    description: boundedString.describe("The description of the skillset."),
    skills: z.array(skillSchema).min(1).max(MAX_ARRAY_LENGTH).describe("The skills in the skillset."),
    cognitiveServices: z
      .object({ "@odata.type": boundedString.min(1), key: boundedString.optional() })
      .passthrough()
      .optional()
      .describe("The cognitive services resource attached to the skillset."),
  })
  .strict();

const synonymMapSchema = z
  .object({
    "@odata.etag": boundedString.optional().describe("The ETag of the synonym map."),
    name: boundedString.min(1).describe("The name of the synonym map."),
    format: z.literal("solr").describe("The format of the synonym map."),
    synonyms: boundedString.min(1).describe("Synonym rules separated by newlines."),
    encryptionKey: safeRecord.optional().describe("Customer-managed encryption key."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/** Redact credentials and bound the size of anything echoed back to a caller. */
function safeMessage(client: SearchServiceClient, error: unknown): string {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const redacted = client.redact(raw);
  return redacted.length > 512 ? `${redacted.slice(0, 512)}[truncated]` : redacted;
}

function errorResult(client: SearchServiceClient, error: unknown): McpToolResult {
  const status = error instanceof ApiError ? error.status : 0;
  const message = safeMessage(client, error);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  client: SearchServiceClient,
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return errorResult(client, new Error("Tool input must be an object"));
  }
  try {
    assertNoPollution(input);
  } catch (error) {
    return errorResult(client, error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 8)
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(client, new Error(issues));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(client, error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SearchServiceClient): readonly McpTool[] {
  const conditions = z.object({ ...conditionsShape }).strict();
  const tools: McpTool[] = [
    {
      name: "datasources_list",
      description: "Lists all datasources available for an Azure Search service.",
      method: "GET",
      path: "/datasources",
      operationId: "DataSources_List",
      inputSchema: conditions,
      handler: (input) =>
        run(client, conditions, input, (): Promise<DataSourceListResult> => client.listDataSources()),
    },
    {
      name: "datasources_create",
      description: "Creates a new Azure Search datasource.",
      method: "POST",
      path: "/datasources",
      operationId: "DataSources_Create",
      inputSchema: z.object({ body: dataSourceSchema, ...conditionsShape }).strict(),
      handler: (input) =>
        run(
          client,
          z.object({ body: dataSourceSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<DataSource> =>
            client.createDataSource(parsed.body as DataSource, { clientRequestId: parsed.clientRequestId })
        ),
    },
    {
      name: "datasources_delete",
      description: "Deletes an Azure Search datasource.",
      method: "DELETE",
      path: "/datasources('{dataSourceName}')",
      operationId: "DataSources_Delete",
      inputSchema: z.object({ dataSourceName: dataSourceNameSchema, ...conditionsShape }).strict(),
      handler: (input) =>
        run(
          client,
          z.object({ dataSourceName: dataSourceNameSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<null> => {
            await client.deleteDataSource(parsed.dataSourceName, {
              clientRequestId: parsed.clientRequestId,
              ifMatch: parsed.ifMatch,
              ifNoneMatch: parsed.ifNoneMatch,
            });
            return null;
          }
        ),
    },
    {
      name: "datasources_get",
      description: "Retrieves a datasource definition from Azure Search.",
      method: "GET",
      path: "/datasources('{dataSourceName}')",
      operationId: "DataSources_Get",
      inputSchema: z.object({ dataSourceName: dataSourceNameSchema, ...conditionsShape }).strict(),
      handler: (input) =>
        run(
          client,
          z.object({ dataSourceName: dataSourceNameSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<DataSource> =>
            client.getDataSource(parsed.dataSourceName, { clientRequestId: parsed.clientRequestId })
        ),
    },
    {
      name: "datasources_create_or_update",
      description: "Creates a new datasource or updates it if it already exists.",
      method: "PUT",
      path: "/datasources('{dataSourceName}')",
      operationId: "DataSources_CreateOrUpdate",
      inputSchema: z
        .object({ dataSourceName: dataSourceNameSchema, body: dataSourceSchema, ...conditionsShape })
        .strict(),
      handler: (input) =>
        run(
          client,
          z
            .object({ dataSourceName: dataSourceNameSchema, body: dataSourceSchema, ...conditionsShape })
            .strict(),
          input,
          async (parsed): Promise<DataSource> =>
            client.createOrUpdateDataSource(parsed.dataSourceName, parsed.body as DataSource, {
              clientRequestId: parsed.clientRequestId,
              ifMatch: parsed.ifMatch,
              ifNoneMatch: parsed.ifNoneMatch,
              prefer: parsed.prefer,
            })
        ),
    },
    {
      name: "indexers_list",
      description: "Lists all indexers available for an Azure Search service.",
      method: "GET",
      path: "/indexers",
      operationId: "Indexers_List",
      inputSchema: conditions,
      handler: (input) =>
        run(client, conditions, input, (): Promise<IndexerListResult> => client.listIndexers()),
    },
    {
      name: "indexers_create",
      description: "Creates a new Azure Search indexer.",
      method: "POST",
      path: "/indexers",
      operationId: "Indexers_Create",
      inputSchema: z.object({ body: indexerSchema, ...conditionsShape }).strict(),
      handler: (input) =>
        run(
          client,
          z.object({ body: indexerSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<Indexer> =>
            client.createIndexer(parsed.body as Indexer, { clientRequestId: parsed.clientRequestId })
        ),
    },
    {
      name: "indexers_delete",
      description: "Deletes an Azure Search indexer.",
      method: "DELETE",
      path: "/indexers('{indexerName}')",
      operationId: "Indexers_Delete",
      inputSchema: z.object({ indexerName: indexerNameSchema, ...conditionsShape }).strict(),
      handler: (input) =>
        run(
          client,
          z.object({ indexerName: indexerNameSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<null> => {
            await client.deleteIndexer(parsed.indexerName, {
              clientRequestId: parsed.clientRequestId,
              ifMatch: parsed.ifMatch,
              ifNoneMatch: parsed.ifNoneMatch,
            });
            return null;
          }
        ),
    },
    {
      name: "indexers_get",
      description: "Retrieves an indexer definition from Azure Search.",
      method: "GET",
      path: "/indexers('{indexerName}')",
      operationId: "Indexers_Get",
      inputSchema: z.object({ indexerName: indexerNameSchema, ...conditionsShape }).strict(),
      handler: (input) =>
        run(
          client,
          z.object({ indexerName: indexerNameSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<Indexer> =>
            client.getIndexer(parsed.indexerName, { clientRequestId: parsed.clientRequestId })
        ),
    },
    {
      name: "indexers_create_or_update",
      description: "Creates a new indexer or updates it if it already exists.",
      method: "PUT",
      path: "/indexers('{indexerName}')",
      operationId: "Indexers_CreateOrUpdate",
      inputSchema: z
        .object({ indexerName: indexerNameSchema, body: indexerSchema, ...conditionsShape })
        .strict(),
      handler: (input) =>
        run(
          client,
          z.object({ indexerName: indexerNameSchema, body: indexerSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<Indexer> =>
            client.createOrUpdateIndexer(parsed.indexerName, parsed.body as Indexer, {
              clientRequestId: parsed.clientRequestId,
              ifMatch: parsed.ifMatch,
              ifNoneMatch: parsed.ifNoneMatch,
              prefer: parsed.prefer,
            })
        ),
    },
    {
      name: "indexers_reset",
      description: "Resets the change tracking state associated with an Azure Search indexer.",
      method: "POST",
      path: "/indexers('{indexerName}')/search.reset",
      operationId: "Indexers_Reset",
      inputSchema: z.object({ indexerName: indexerNameSchema, ...conditionsShape }).strict(),
      handler: (input) =>
        run(
          client,
          z.object({ indexerName: indexerNameSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<null> => {
            await client.resetIndexer(parsed.indexerName, {
              clientRequestId: parsed.clientRequestId,
            });
            return null;
          }
        ),
    },
    {
      name: "indexers_run",
      description: "Runs an Azure Search indexer on-demand.",
      method: "POST",
      path: "/indexers('{indexerName}')/search.run",
      operationId: "Indexers_Run",
      inputSchema: z.object({ indexerName: indexerNameSchema, ...conditionsShape }).strict(),
      handler: (input) =>
        run(
          client,
          z.object({ indexerName: indexerNameSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<null> => {
            await client.runIndexer(parsed.indexerName, { clientRequestId: parsed.clientRequestId });
            return null;
          }
        ),
    },
    {
      name: "indexers_get_status",
      description: "Returns the current status and execution history of an indexer.",
      method: "GET",
      path: "/indexers('{indexerName}')/search.status",
      operationId: "Indexers_GetStatus",
      inputSchema: z.object({ indexerName: indexerNameSchema, ...conditionsShape }).strict(),
      handler: (input) =>
        run(
          client,
          z.object({ indexerName: indexerNameSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<IndexerExecutionInfo> =>
            client.getIndexerStatus(parsed.indexerName, { clientRequestId: parsed.clientRequestId })
        ),
    },
    {
      name: "indexes_list",
      description: "Lists all indexes available for an Azure Search service.",
      method: "GET",
      path: "/indexes",
      operationId: "Indexes_List",
      inputSchema: z
        .object({
          select: boundedString
            .optional()
            .describe("Comma-separated list of index properties to retrieve, or '*'."),
          ...conditionsShape,
        })
        .strict(),
      handler: (input) =>
        run(
          client,
          z
            .object({
              select: boundedString
                .optional()
                .describe("Comma-separated list of index properties to retrieve, or '*'."),
              ...conditionsShape,
            })
            .strict(),
          input,
          async (parsed): Promise<IndexListResult> =>
            client.listIndexes({
              select: parsed.select,
              clientRequestId: parsed.clientRequestId,
            })
        ),
    },
    {
      name: "indexes_create",
      description: "Creates a new Azure Search index.",
      method: "POST",
      path: "/indexes",
      operationId: "Indexes_Create",
      inputSchema: z.object({ body: indexSchema, ...conditionsShape }).strict(),
      handler: (input) =>
        run(
          client,
          z.object({ body: indexSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<Index> =>
            client.createIndex(parsed.body as Index, { clientRequestId: parsed.clientRequestId })
        ),
    },
    {
      name: "indexes_delete",
      description: "Deletes an Azure Search index and all the documents it contains.",
      method: "DELETE",
      path: "/indexes('{indexName}')",
      operationId: "Indexes_Delete",
      inputSchema: z.object({ indexName: indexNameSchema, ...conditionsShape }).strict(),
      handler: (input) =>
        run(
          client,
          z.object({ indexName: indexNameSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<null> => {
            await client.deleteIndex(parsed.indexName, {
              clientRequestId: parsed.clientRequestId,
              ifMatch: parsed.ifMatch,
              ifNoneMatch: parsed.ifNoneMatch,
            });
            return null;
          }
        ),
    },
    {
      name: "indexes_get",
      description: "Retrieves an index definition from Azure Search.",
      method: "GET",
      path: "/indexes('{indexName}')",
      operationId: "Indexes_Get",
      inputSchema: z.object({ indexName: indexNameSchema, ...conditionsShape }).strict(),
      handler: (input) =>
        run(
          client,
          z.object({ indexName: indexNameSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<Index> =>
            client.getIndex(parsed.indexName, { clientRequestId: parsed.clientRequestId })
        ),
    },
    {
      name: "indexes_create_or_update",
      description: "Creates a new index or updates it if it already exists.",
      method: "PUT",
      path: "/indexes('{indexName}')",
      operationId: "Indexes_CreateOrUpdate",
      inputSchema: z
        .object({
          indexName: indexNameSchema,
          body: indexSchema,
          allowIndexDowntime: z
            .boolean()
            .optional()
            .describe("Take the index offline to add analyzers, tokenizers or filters."),
          ...conditionsShape,
        })
        .strict(),
      handler: (input) =>
        run(
          client,
          z
            .object({
              indexName: indexNameSchema,
              body: indexSchema,
              allowIndexDowntime: z
                .boolean()
                .optional()
                .describe("Take the index offline to add analyzers, tokenizers or filters."),
              ...conditionsShape,
            })
            .strict(),
          input,
          async (parsed): Promise<Index> =>
            client.createOrUpdateIndex(parsed.indexName, parsed.body as Index, {
              allowIndexDowntime: parsed.allowIndexDowntime,
              clientRequestId: parsed.clientRequestId,
              ifMatch: parsed.ifMatch,
              ifNoneMatch: parsed.ifNoneMatch,
              prefer: parsed.prefer,
            })
        ),
    },
    {
      name: "indexes_analyze",
      description: "Shows how an analyzer breaks text into tokens.",
      method: "POST",
      path: "/indexes('{indexName}')/search.analyze",
      operationId: "Indexes_Analyze",
      inputSchema: z
        .object({ indexName: indexNameSchema, body: analyzeRequestSchema, ...conditionsShape })
        .strict(),
      handler: (input) =>
        run(
          client,
          z.object({ indexName: indexNameSchema, body: analyzeRequestSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<AnalyzeResult> =>
            client.analyzeIndex(parsed.indexName, parsed.body as AnalyzeRequest, {
              clientRequestId: parsed.clientRequestId,
            })
        ),
    },
    {
      name: "indexes_get_statistics",
      description: "Returns statistics for an index, including document count and storage usage.",
      method: "GET",
      path: "/indexes('{indexName}')/search.stats",
      operationId: "Indexes_GetStatistics",
      inputSchema: z.object({ indexName: indexNameSchema, ...conditionsShape }).strict(),
      handler: (input) =>
        run(
          client,
          z.object({ indexName: indexNameSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<IndexGetStatisticsResult> =>
            client.getIndexStatistics(parsed.indexName, { clientRequestId: parsed.clientRequestId })
        ),
    },
    {
      name: "service_get_statistics",
      description: "Gets service level statistics for an Azure Search service.",
      method: "GET",
      path: "/servicestats",
      operationId: "GetServiceStatistics",
      inputSchema: conditions,
      handler: (input) =>
        run(client, conditions, input, (): Promise<ServiceStatistics> => client.getServiceStatistics()),
    },
    {
      name: "skillsets_list",
      description: "List all cognitive skillsets in an Azure Search service.",
      method: "GET",
      path: "/skillsets",
      operationId: "Skillsets_List",
      inputSchema: conditions,
      handler: (input) =>
        run(client, conditions, input, (): Promise<SkillsetListResult> => client.listSkillsets()),
    },
    {
      name: "skillsets_create",
      description: "Creates a new cognitive skillset in an Azure Search service.",
      method: "POST",
      path: "/skillsets",
      operationId: "Skillsets_Create",
      inputSchema: z.object({ body: skillsetSchema, ...conditionsShape }).strict(),
      handler: (input) =>
        run(
          client,
          z.object({ body: skillsetSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<Skillset> =>
            client.createSkillset(parsed.body as Skillset, { clientRequestId: parsed.clientRequestId })
        ),
    },
    {
      name: "skillsets_delete",
      description: "Deletes a cognitive skillset in an Azure Search service.",
      method: "DELETE",
      path: "/skillsets('{skillsetName}')",
      operationId: "Skillsets_Delete",
      inputSchema: z.object({ skillsetName: skillsetNameSchema, ...conditionsShape }).strict(),
      handler: (input) =>
        run(
          client,
          z.object({ skillsetName: skillsetNameSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<null> => {
            await client.deleteSkillset(parsed.skillsetName, {
              clientRequestId: parsed.clientRequestId,
            });
            return null;
          }
        ),
    },
    {
      name: "skillsets_get",
      description: "Retrieves a cognitive skillset in an Azure Search service.",
      method: "GET",
      path: "/skillsets('{skillsetName}')",
      operationId: "Skillsets_Get",
      inputSchema: z.object({ skillsetName: skillsetNameSchema, ...conditionsShape }).strict(),
      handler: (input) =>
        run(
          client,
          z.object({ skillsetName: skillsetNameSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<Skillset> =>
            client.getSkillset(parsed.skillsetName, { clientRequestId: parsed.clientRequestId })
        ),
    },
    {
      name: "skillsets_create_or_update",
      description: "Creates a new cognitive skillset or updates it if it already exists.",
      method: "PUT",
      path: "/skillsets('{skillsetName}')",
      operationId: "Skillsets_CreateOrUpdate",
      inputSchema: z
        .object({ skillsetName: skillsetNameSchema, body: skillsetSchema, ...conditionsShape })
        .strict(),
      handler: (input) =>
        run(
          client,
          z
            .object({ skillsetName: skillsetNameSchema, body: skillsetSchema, ...conditionsShape })
            .strict(),
          input,
          async (parsed): Promise<Skillset> =>
            client.createOrUpdateSkillset(parsed.skillsetName, parsed.body as Skillset, {
              clientRequestId: parsed.clientRequestId,
              prefer: parsed.prefer,
            })
        ),
    },
    {
      name: "synonymmaps_list",
      description: "Lists all synonym maps available for an Azure Search service.",
      method: "GET",
      path: "/synonymmaps",
      operationId: "SynonymMaps_List",
      inputSchema: conditions,
      handler: (input) =>
        run(client, conditions, input, (): Promise<SynonymMapListResult> => client.listSynonymMaps()),
    },
    {
      name: "synonymmaps_create",
      description: "Creates a new Azure Search synonym map.",
      method: "POST",
      path: "/synonymmaps",
      operationId: "SynonymMaps_Create",
      inputSchema: z.object({ body: synonymMapSchema, ...conditionsShape }).strict(),
      handler: (input) =>
        run(
          client,
          z.object({ body: synonymMapSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<SynonymMap> =>
            client.createSynonymMap(parsed.body as SynonymMap, {
              clientRequestId: parsed.clientRequestId,
            })
        ),
    },
    {
      name: "synonymmaps_delete",
      description: "Deletes an Azure Search synonym map.",
      method: "DELETE",
      path: "/synonymmaps('{synonymMapName}')",
      operationId: "SynonymMaps_Delete",
      inputSchema: z.object({ synonymMapName: synonymMapNameSchema, ...conditionsShape }).strict(),
      handler: (input) =>
        run(
          client,
          z.object({ synonymMapName: synonymMapNameSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<null> => {
            await client.deleteSynonymMap(parsed.synonymMapName, {
              clientRequestId: parsed.clientRequestId,
              ifMatch: parsed.ifMatch,
              ifNoneMatch: parsed.ifNoneMatch,
            });
            return null;
          }
        ),
    },
    {
      name: "synonymmaps_get",
      description: "Retrieves a synonym map definition from Azure Search.",
      method: "GET",
      path: "/synonymmaps('{synonymMapName}')",
      operationId: "SynonymMaps_Get",
      inputSchema: z.object({ synonymMapName: synonymMapNameSchema, ...conditionsShape }).strict(),
      handler: (input) =>
        run(
          client,
          z.object({ synonymMapName: synonymMapNameSchema, ...conditionsShape }).strict(),
          input,
          async (parsed): Promise<SynonymMap> =>
            client.getSynonymMap(parsed.synonymMapName, { clientRequestId: parsed.clientRequestId })
        ),
    },
    {
      name: "synonymmaps_create_or_update",
      description: "Creates a new synonym map or updates it if it already exists.",
      method: "PUT",
      path: "/synonymmaps('{synonymMapName}')",
      operationId: "SynonymMaps_CreateOrUpdate",
      inputSchema: z
        .object({ synonymMapName: synonymMapNameSchema, body: synonymMapSchema, ...conditionsShape })
        .strict(),
      handler: (input) =>
        run(
          client,
          z
            .object({ synonymMapName: synonymMapNameSchema, body: synonymMapSchema, ...conditionsShape })
            .strict(),
          input,
          async (parsed): Promise<SynonymMap> =>
            client.createOrUpdateSynonymMap(parsed.synonymMapName, parsed.body as SynonymMap, {
              clientRequestId: parsed.clientRequestId,
              ifMatch: parsed.ifMatch,
              ifNoneMatch: parsed.ifNoneMatch,
              prefer: parsed.prefer,
            })
        ),
    },
  ];
  return tools;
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
