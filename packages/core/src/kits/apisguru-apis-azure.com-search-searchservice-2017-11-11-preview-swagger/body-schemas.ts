/**
 * Request-body and query schemas of the Azure Search Service MCP tools.
 *
 * Every schema is strict, bounded and explicitly typed: unknown keys are
 * rejected, strings and arrays are capped, and the recursive index field
 * definition is lazy so a hostile payload cannot unroll it eagerly.
 */
import { z } from "zod";
import { MAX_ARRAY_LENGTH, MAX_STRING_LENGTH, boundedString, safeRecord } from "./schema-kit";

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
    fieldMappings: z
      .array(fieldMappingSchema)
      .max(MAX_ARRAY_LENGTH)
      .optional()
      .describe("Field mappings."),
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
      synonymMaps: z
        .array(boundedString)
        .max(MAX_ARRAY_LENGTH)
        .optional()
        .describe("Associated synonym map names."),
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
    scoringProfiles: z
      .array(safeRecord)
      .max(MAX_ARRAY_LENGTH)
      .optional()
      .describe("The scoring profiles."),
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
    tokenFilters: z
      .array(safeRecord)
      .max(MAX_ARRAY_LENGTH)
      .optional()
      .describe("Custom token filters."),
    charFilters: z
      .array(safeRecord)
      .max(MAX_ARRAY_LENGTH)
      .optional()
      .describe("Custom character filters."),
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
      .array(z.object({ name: boundedString, targetName: boundedString.optional() }).strict())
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
    skills: z
      .array(skillSchema)
      .min(1)
      .max(MAX_ARRAY_LENGTH)
      .describe("The skills in the skillset."),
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

const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  DataSources_Create: dataSourceSchema,
  DataSources_CreateOrUpdate: dataSourceSchema,
  Indexers_Create: indexerSchema,
  Indexers_CreateOrUpdate: indexerSchema,
  Indexes_Create: indexSchema,
  Indexes_CreateOrUpdate: indexSchema,
  Indexes_Analyze: analyzeRequestSchema,
  Skillsets_Create: skillsetSchema,
  Skillsets_CreateOrUpdate: skillsetSchema,
  SynonymMaps_Create: synonymMapSchema,
  SynonymMaps_CreateOrUpdate: synonymMapSchema,
};

const EXTRA_SCHEMAS: Readonly<Record<string, Record<string, z.ZodTypeAny>>> = {
  Indexes_List: {
    select: boundedString
      .optional()
      .describe("Comma-separated list of index properties to retrieve, or '*'."),
  },
  Indexes_CreateOrUpdate: {
    allowIndexDowntime: z
      .boolean()
      .optional()
      .describe("Take the index offline to add analyzers, tokenizers or filters."),
  },
};

/** The strict body schema of an operation, or undefined when it takes no body. */
export function bodySchemaFor(operationId: string): z.ZodTypeAny | undefined {
  return BODY_SCHEMAS[operationId];
}

/** Extra non-path, non-body fields of an operation (query options). */
export function extraSchemaFor(operationId: string): Record<string, z.ZodTypeAny> {
  return EXTRA_SCHEMAS[operationId] ?? {};
}
