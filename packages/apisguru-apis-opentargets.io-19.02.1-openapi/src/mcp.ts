import { z } from "zod";
import {
  ApiError,
  OpenTargetsClient,
  type ClientOptions,
  type JsonValue,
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

/** Semantic MCP server exposing every operation of the Open Targets Platform API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-opentargets.io-19.02.1-openapi";
const SERVER_VERSION = "19.02.1";

const identifier = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, `${label} must be a plain identifier`)
    .describe(`${label} (example: ${example})`);

const fullTextQuery = z.string().min(1).max(500).describe("A full text query.");
const resultSize = z
  .string()
  .regex(/^\d+$/, "size must be a non-negative integer")
  .describe("Maximum amount of results to return.")
  .optional();
const jsonPayload = (label: string): z.ZodType<JsonValue> =>
  z
    .union([z.string(), z.number(), z.boolean(), z.null(), z.array(z.unknown()), z.record(z.unknown())])
    .describe(label) as z.ZodType<JsonValue>;

const emptySchema = z.object({}).strict();

const autocompleteSchema = z.object({ q: fullTextQuery, size: resultSize }).strict();

const drugSchema = z
  .object({
    drugId: identifier("drugId", "CHEMBL1201583"),
    drug_id: identifier("drug_id", "CHEMBL1201583"),
  })
  .strict();

const expressionQuerySchema = z.object({ gene: identifier("gene", "ENSG00000157764") }).strict();

const searchSchema = z
  .object({
    q: fullTextQuery,
    size: z.string().regex(/^\d+$/).describe("Maximum amount of results to return.").optional(),
    from: z.string().regex(/^\d+$/).describe("How many initial results should be skipped.").optional(),
    filter: z.string().min(1).describe("Restrict the search to the type requested.").optional(),
  })
  .strict();

const associationFilterSchema = z
  .object({
    target: z.string().optional(),
    disease: z.string().optional(),
    therapeutic_area: z.string().optional(),
    datasource: z.string().optional(),
    datatype: z.string().optional(),
    pathway: z.string().optional(),
    target_class: z.string().optional(),
    uniprotkw: z.string().optional(),
    direct: z.boolean().optional(),
    datastructure: z.string().optional(),
    fields: z.string().optional(),
    facets: z.boolean().optional(),
    scorevalue_min: z.number().optional(),
    scorevalue_max: z.number().optional(),
    scorevalue_types: z.string().optional(),
    size: z.number().int().optional(),
    from: z.number().int().optional(),
    format: z.string().optional(),
    sort: z.string().optional(),
    search: z.string().optional(),
  })
  .strict();

const evidenceFilterSchema = z
  .object({
    target: z.string().optional(),
    disease: z.string().optional(),
    dataSource: z.string().optional(),
    datatype: z.string().optional(),
    pathway: z.string().optional(),
    uniprotkw: z.string().optional(),
    datastructure: z.string().optional(),
    fields: z.string().optional(),
    scorevalue_min: z.number().optional(),
    scorevalue_max: z.number().optional(),
    sort: z.string().optional(),
    size: z.number().int().optional(),
    from: z.number().int().optional(),
    format: z.string().optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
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
export function createMcpTools(client: OpenTargetsClient): readonly McpTool[] {
  return [
    {
      name: "get_api_docs",
      description: "Browse the Redoc API documentation from GET /platform/docs.",
      method: "GET",
      path: "/platform/docs",
      operationId: "getApiDocs",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getApiDocs()),
    },
    {
      name: "get_api_swagger_ui",
      description: "Browse the interactive Swagger-UI documentation from GET /platform/docs/swagger-ui.",
      method: "GET",
      path: "/platform/docs/swagger-ui",
      operationId: "getApiSwaggerUI",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getApiSwaggerUI()),
    },
    {
      name: "get_autocomplete",
      description: "Return the closest terms for a search-box query from GET /platform/private/autocomplete.",
      method: "GET",
      path: "/platform/private/autocomplete",
      operationId: "getAutocomplete",
      inputSchema: autocompleteSchema,
      handler: (input) =>
        run(autocompleteSchema, input, async (parsed) => client.getAutocomplete(parsed)),
    },
    {
      name: "post_best_hit_search",
      description: "Find the best hit for a list of strings from POST /platform/private/besthitsearch.",
      method: "POST",
      path: "/platform/private/besthitsearch",
      operationId: "postBestHitSearch",
      inputSchema: z.object({ body: jsonPayload("list of strings to search for") }).strict(),
      handler: (input) =>
        run(
          z.object({ body: jsonPayload("list of strings to search for") }).strict(),
          input,
          async (parsed) => client.postBestHitSearch(parsed.body)
        ),
    },
    {
      name: "post_disease_by_id",
      description: "Find information about a list of diseases from POST /platform/private/disease.",
      method: "POST",
      path: "/platform/private/disease",
      operationId: "postDiseaseById",
      inputSchema: z.object({ body: jsonPayload("EFO identifiers and options") }).strict(),
      handler: (input) =>
        run(
          z.object({ body: jsonPayload("EFO identifiers and options") }).strict(),
          input,
          async (parsed) => client.postDiseaseById(parsed.body)
        ),
    },
    {
      name: "get_disease_by_id",
      description: "Find information about one disease from GET /platform/private/disease/{disease}.",
      method: "GET",
      path: "/platform/private/disease/{disease}",
      operationId: "getDiseaseById",
      inputSchema: z.object({ disease: identifier("disease", "EFO_0003767") }).strict(),
      handler: (input) =>
        run(z.object({ disease: identifier("disease", "EFO_0003767") }).strict(), input, async (parsed) =>
          client.getDiseaseById(parsed.disease)
        ),
    },
    {
      name: "get_drug_by_id",
      description: "Get one drug by ID from GET /platform/private/drug/{DRUG_ID}.",
      method: "GET",
      path: "/platform/private/drug/{DRUG_ID}",
      operationId: "getDrugByID",
      inputSchema: drugSchema,
      handler: (input) =>
        run(drugSchema, input, async (parsed) => client.getDrugByID(parsed.drugId, { drug_id: parsed.drug_id })),
    },
    {
      name: "get_eco_by_id",
      description: "Get evidence code by ID from GET /platform/private/eco/{ECO_ID}.",
      method: "GET",
      path: "/platform/private/eco/{ECO_ID}",
      operationId: "getECObyID",
      inputSchema: z.object({ ecoId: identifier("ecoId", "ECO_0000316") }).strict(),
      handler: (input) =>
        run(z.object({ ecoId: identifier("ecoId", "ECO_0000316") }).strict(), input, async (parsed) =>
          client.getEcoById(parsed.ecoId)
        ),
    },
    {
      name: "post_enrichment_target",
      description: "Run an enrichment analysis for a list of targets from POST /platform/private/enrichment/targets.",
      method: "POST",
      path: "/platform/private/enrichment/targets",
      operationId: "postEnrichmentTarget",
      inputSchema: z.object({ body: jsonPayload("targets, pvalue and size") }).strict(),
      handler: (input) =>
        run(
          z.object({ body: jsonPayload("targets, pvalue and size") }).strict(),
          input,
          async (parsed) => client.postEnrichmentTarget(parsed.body)
        ),
    },
    {
      name: "get_quick_search",
      description: "Search the most relevant results from GET /platform/private/quicksearch.",
      method: "GET",
      path: "/platform/private/quicksearch",
      operationId: "getQuickSearch",
      inputSchema: autocompleteSchema,
      handler: (input) =>
        run(autocompleteSchema, input, async (parsed) => client.getQuickSearch(parsed)),
    },
    {
      name: "post_relation",
      description: "Find related entities for a list of subjects from POST /platform/private/relation.",
      method: "POST",
      path: "/platform/private/relation",
      operationId: "postRelation",
      inputSchema: z.object({ body: jsonPayload("subject identifiers") }).strict(),
      handler: (input) =>
        run(
          z.object({ body: jsonPayload("subject identifiers") }).strict(),
          input,
          async (parsed) => client.postRelation(parsed.body)
        ),
    },
    {
      name: "get_relation_by_efo_id",
      description: "Find related entities starting from a disease from GET /platform/private/relation/disease/{disease}.",
      method: "GET",
      path: "/platform/private/relation/disease/{disease}",
      operationId: "getRelationByEFOID",
      inputSchema: z.object({ disease: identifier("disease", "EFO_0003767") }).strict(),
      handler: (input) =>
        run(z.object({ disease: identifier("disease", "EFO_0003767") }).strict(), input, async (parsed) =>
          client.getRelationByEFOID(parsed.disease)
        ),
    },
    {
      name: "get_relation_by_ensg_id",
      description: "Find related entities starting from a target from GET /platform/private/relation/target/{target}.",
      method: "GET",
      path: "/platform/private/relation/target/{target}",
      operationId: "getRelationByENSGID",
      inputSchema: z.object({ target: identifier("target", "ENSG00000157764") }).strict(),
      handler: (input) =>
        run(z.object({ target: identifier("target", "ENSG00000157764") }).strict(), input, async (parsed) =>
          client.getRelationByENSGID(parsed.target)
        ),
    },
    {
      name: "post_target_by_ensg_id",
      description: "Find information about a list of targets from POST /platform/private/target.",
      method: "POST",
      path: "/platform/private/target",
      operationId: "postTargetByENSGID",
      inputSchema: z.object({ body: jsonPayload("Ensembl gene identifiers and options") }).strict(),
      handler: (input) =>
        run(
          z.object({ body: jsonPayload("Ensembl gene identifiers and options") }).strict(),
          input,
          async (parsed) => client.postTargetByENSGID(parsed.body)
        ),
    },
    {
      name: "get_target_expression",
      description: "Query expression levels for a gene from GET /platform/private/target/expression.",
      method: "GET",
      path: "/platform/private/target/expression",
      operationId: "getTargetExpressionByENSGID",
      inputSchema: expressionQuerySchema,
      handler: (input) =>
        run(expressionQuerySchema, input, async (parsed) =>
          client.getTargetExpressionByENSGID({ gene: parsed.gene })
        ),
    },
    {
      name: "post_target_expression",
      description: "Batch query expression levels from POST /platform/private/target/expression.",
      method: "POST",
      path: "/platform/private/target/expression",
      operationId: "postTargetExpressionByENSGID",
      inputSchema: z.object({ body: jsonPayload("genes to query") }).strict(),
      handler: (input) =>
        run(
          z.object({ body: jsonPayload("genes to query") }).strict(),
          input,
          async (parsed) => client.postTargetExpressionByENSGID(parsed.body)
        ),
    },
    {
      name: "get_target_by_ensg_id",
      description: "Find information about one target from GET /platform/private/target/{target}.",
      method: "GET",
      path: "/platform/private/target/{target}",
      operationId: "getTargetByENSGID",
      inputSchema: z.object({ target: identifier("target", "ENSG00000157764") }).strict(),
      handler: (input) =>
        run(z.object({ target: identifier("target", "ENSG00000157764") }).strict(), input, async (parsed) =>
          client.getTargetByENSGID(parsed.target)
        ),
    },
    {
      name: "get_association_by_id",
      description: "Get an association by ID from GET /platform/public/association.",
      method: "GET",
      path: "/platform/public/association",
      operationId: "getAssociationById",
      inputSchema: z.object({ id: identifier("id", "ENSG00000073756-EFO_0003767") }).strict(),
      handler: (input) =>
        run(
          z.object({ id: identifier("id", "ENSG00000073756-EFO_0003767") }).strict(),
          input,
          async (parsed) => client.getAssociationById({ id: parsed.id })
        ),
    },
    {
      name: "get_association_filter",
      description: "Filter available associations from GET /platform/public/association/filter.",
      method: "GET",
      path: "/platform/public/association/filter",
      operationId: "getAssociationFilter",
      inputSchema: associationFilterSchema,
      handler: (input) =>
        run(associationFilterSchema, input, async (parsed) => client.getAssociationFilter(parsed)),
    },
    {
      name: "post_association_filter",
      description: "Batch query available associations from POST /platform/public/association/filter.",
      method: "POST",
      path: "/platform/public/association/filter",
      operationId: "postAssociationFilter",
      inputSchema: z.object({ body: jsonPayload("association filters") }).strict(),
      handler: (input) =>
        run(
          z.object({ body: jsonPayload("association filters") }).strict(),
          input,
          async (parsed) => client.postAssociationFilter(parsed.body)
        ),
    },
    {
      name: "get_evidence_by_id",
      description: "Get one evidence string by ID from GET /platform/public/evidence.",
      method: "GET",
      path: "/platform/public/evidence",
      operationId: "getEvidenceById",
      inputSchema: z.object({ id: identifier("id", "8ed3d7568a8c6cac9c95cfb869bac762") }).strict(),
      handler: (input) =>
        run(
          z.object({ id: identifier("id", "8ed3d7568a8c6cac9c95cfb869bac762") }).strict(),
          input,
          async (parsed) => client.getEvidenceById({ id: parsed.id })
        ),
    },
    {
      name: "post_evidence_by_id",
      description: "Get evidence for a list of IDs from POST /platform/public/evidence.",
      method: "POST",
      path: "/platform/public/evidence",
      operationId: "postEvidenceById",
      inputSchema: z.object({ body: jsonPayload("evidence IDs") }).strict(),
      handler: (input) =>
        run(
          z.object({ body: jsonPayload("evidence IDs") }).strict(),
          input,
          async (parsed) => client.postEvidenceById(parsed.body)
        ),
    },
    {
      name: "get_evidence_filter",
      description: "Filter available evidence from GET /platform/public/evidence/filter.",
      method: "GET",
      path: "/platform/public/evidence/filter",
      operationId: "getEvidenceFilter",
      inputSchema: evidenceFilterSchema,
      handler: (input) =>
        run(evidenceFilterSchema, input, async (parsed) =>
          client.getEvidenceFilter({
            target: parsed.target,
            disease: parsed.disease,
            "data source": parsed.dataSource,
            datatype: parsed.datatype,
            pathway: parsed.pathway,
            uniprotkw: parsed.uniprotkw,
            datastructure: parsed.datastructure,
            fields: parsed.fields,
            scorevalue_min: parsed.scorevalue_min,
            scorevalue_max: parsed.scorevalue_max,
            sort: parsed.sort,
            size: parsed.size,
            from: parsed.from,
            format: parsed.format,
          })
        ),
    },
    {
      name: "post_evidence_filter",
      description: "Batch filter available evidence from POST /platform/public/evidence/filter.",
      method: "POST",
      path: "/platform/public/evidence/filter",
      operationId: "postEvidenceFilter",
      inputSchema: z.object({ body: jsonPayload("evidence filters") }).strict(),
      handler: (input) =>
        run(
          z.object({ body: jsonPayload("evidence filters") }).strict(),
          input,
          async (parsed) => client.postEvidenceFilter(parsed.body)
        ),
    },
    {
      name: "get_search",
      description: "Search for a disease or a target from GET /platform/public/search.",
      method: "GET",
      path: "/platform/public/search",
      operationId: "getSearch",
      inputSchema: searchSchema,
      handler: (input) => run(searchSchema, input, async (parsed) => client.getSearch(parsed)),
    },
    {
      name: "get_data_metrics",
      description: "Get metrics about the current data release from GET /platform/public/utils/metrics.",
      method: "GET",
      path: "/platform/public/utils/metrics",
      operationId: "getDataMetrics",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getDataMetrics()),
    },
    {
      name: "get_ping",
      description: "Check whether the API is up from GET /platform/public/utils/ping.",
      method: "GET",
      path: "/platform/public/utils/ping",
      operationId: "getPing",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getPing()),
    },
    {
      name: "get_data_stats",
      description: "Get statistics about the current data release from GET /platform/public/utils/stats.",
      method: "GET",
      path: "/platform/public/utils/stats",
      operationId: "getDataStats",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getDataStats()),
    },
    {
      name: "get_therapeutic_areas",
      description: "List therapeutic areas of the current data release from GET /platform/public/utils/therapeuticareas.",
      method: "GET",
      path: "/platform/public/utils/therapeuticareas",
      operationId: "getTherapeuticAreas",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getTherapeuticAreas()),
    },
    {
      name: "get_version",
      description: "Get the current API version from GET /platform/public/utils/version.",
      method: "GET",
      path: "/platform/public/utils/version",
      operationId: "getVersion",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getVersion()),
    },
    {
      name: "get_swagger",
      description: "Get the OpenAPI schema of the API from GET /platform/swagger.",
      method: "GET",
      path: "/platform/swagger",
      operationId: "getSwagger",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getSwagger()),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OpenTargetsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OpenTargetsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OpenTargetsClient());

export type { ClientOptions };
