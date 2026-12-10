import { z } from "zod";
import {
  EnanoMapperClient,
  type ClientOptions,
  type Dataset,
  type Facet,
  type Investigation,
  type SolrResponse,
  type Substance,
  type SubstanceComposition,
  type SubstanceStudy,
  type SubstanceStudySummary,
} from "./client.js";

const DatabaseSchema = z
  .enum([
    "calibrate",
    "enanomapper",
    "enpra",
    "marina",
    "nanogenotox",
    "nanoinformatix",
    "nanoreg1",
    "nanoreg2",
    "nanotest",
  ])
  .describe("Database ID selecting which eNanoMapper instance to query.");

const UuidSchema = z.string().min(1).describe("Substance UUID.");

const PageShape = {
  page: z.number().int().min(0).optional().describe("Starting page (zero based)."),
  pagesize: z.number().int().min(1).optional().describe("Number of results per page."),
};

const TopCategorySchema = z
  .enum(["P-CHEM", "ECOTOX", "ENV FATE", "TOX", "EXPOSURE"])
  .describe("Top endpoint category.");

export const InvestigationInput = z
  .object({
    db: DatabaseSchema,
    type: z
      .enum([
        "byinvestigation",
        "byassay",
        "bysubstance",
        "byprovider",
        "bycitation",
        "bystudytype",
        "bystructure_inchikey",
        "bystructure_smiles",
        "bystructure_name",
        "bysubstance_name",
        "bysubstance_type",
      ])
      .describe("Query type controlling how the search value is interpreted."),
    search: z.string().min(1).describe("Search value: an investigation UUID or a substance identifier."),
    inchikey: z.string().min(1).optional().describe("Comma delimited InChI keys of substance components."),
    id: z.string().min(1).optional().describe("Comma delimited chemical structures or substance identifiers."),
    ...PageShape,
  })
  .strict();

export const CompoundSearchInput = z
  .object({
    db: DatabaseSchema,
    term: z.enum(["search", "url", "inchikey"]).describe("Search term type."),
    representation: z
      .enum([
        "all",
        "smiles",
        "reach",
        "stdinchi",
        "stdinchikey",
        "names",
        "iupac_name",
        "synonym",
        "cas",
        "einecs",
      ])
      .describe("Structure representation returned for each compound."),
    search: z.string().min(1).optional().describe("Compound identifier: SMILES, InChI, name or registry id."),
    b64search: z.string().min(1).optional().describe("Base64 encoded mol file, used instead of 'search'."),
    casesens: z.boolean().optional().describe("Perform a case sensitive search."),
    bundle_uri: z.string().min(1).optional().describe("Bundle URI used to tag the selection."),
    sameas: z.string().min(1).optional().describe("Ontology URI used to group columns."),
    ...PageShape,
  })
  .strict();

const StructureShape = {
  search: z.string().min(1).optional().describe("Compound identifier: SMILES, InChI, name or registry id."),
  b64search: z.string().min(1).optional().describe("Base64 encoded mol file, used instead of 'search'."),
  type: z.enum(["smiles", "mol", "url"]).optional().describe("Expected content of the search parameter."),
  dataset_uri: z.string().min(1).optional().describe("Restrict the search to the AMBIT dataset URI."),
  filterBySubstance: z.boolean().optional().describe("Restrict to structures with assigned substances."),
  bundle_uri: z.string().min(1).optional().describe("Bundle URI used to tag the selection."),
  sameas: z.string().min(1).optional().describe("Ontology URI used to group columns."),
  mol: z.boolean().optional().describe("Include the mol block as a JSON field."),
  ...PageShape,
};

export const SimilaritySearchInput = z
  .object({
    db: DatabaseSchema,
    threshold: z.number().min(0).max(1).optional().describe("Similarity threshold between 0 and 1."),
    ...StructureShape,
  })
  .strict();

export const SmartsSearchInput = z
  .object({
    db: DatabaseSchema,
    ...StructureShape,
  })
  .strict();

export const EndpointSummaryInput = z
  .object({
    db: DatabaseSchema,
    top: TopCategorySchema.optional(),
    category: z.string().min(1).optional().describe("Endpoint category code from protocol.category.code."),
  })
  .strict();

export const SubstancesInput = z
  .object({
    db: DatabaseSchema,
    search: z.string().min(1).optional().describe("Search parameter value."),
    type: z
      .enum([
        "substancetype",
        "name",
        "like",
        "regexp",
        "uuif",
        "CompTox",
        "DOI",
        "reliability",
        "purposeFlag",
        "studyResultType",
        "isRobustStudy",
        "citation",
        "citationowner",
        "topcategory",
        "endpointcategory",
        "params",
        "owner_name",
        "owner_uuid",
        "related",
        "reference",
        "facet",
      ])
      .optional()
      .describe("Interpretation of the search parameter."),
    compound_uri: z
      .string()
      .min(1)
      .optional()
      .describe("Compound URI used when type is 'related' or 'reference'."),
    bundle_uri: z.string().min(1).optional().describe("Retrieve substances selected in this bundle."),
    addDummySubstance: z
      .boolean()
      .optional()
      .describe("Adds a compound record as a substance in JSON; only when type is 'related'."),
    studysummary: z.boolean().optional().describe("Retrieve study summary for each substance."),
    ...PageShape,
  })
  .strict();

export const SubstanceInput = z
  .object({
    db: DatabaseSchema,
    uuid: UuidSchema,
    property_uris: z.array(z.string().min(1)).optional().describe("Property URIs to include."),
    ...PageShape,
  })
  .strict();

export const CompositionInput = z
  .object({
    db: DatabaseSchema,
    uuid: UuidSchema,
    all: z.boolean().optional().describe("Show all compositions, including hidden ones."),
    ...PageShape,
  })
  .strict();

export const StructuresInput = z
  .object({
    db: DatabaseSchema,
    uuid: UuidSchema,
    ...PageShape,
  })
  .strict();

export const SubstanceStudyInput = z
  .object({
    db: DatabaseSchema,
    uuid: UuidSchema,
    top: TopCategorySchema.optional(),
    category: z.string().min(1).optional().describe("Endpoint category code from protocol.category.code."),
    property_uri: z
      .string()
      .min(1)
      .optional()
      .describe("Property URI as https://data.enanomapper.net/property/{UUID}."),
    property: z.string().min(1).optional().describe("Property UUID."),
    investigation_uuid: z.string().min(1).optional().describe("Investigation UUID linking different studies."),
    ...PageShape,
  })
  .strict();

export const SubstanceStudySummaryInput = z
  .object({
    db: DatabaseSchema,
    uuid: UuidSchema,
    top: TopCategorySchema.optional(),
    category: z.string().min(1).optional().describe("Endpoint category code from protocol.category.code."),
    property_uri: z
      .string()
      .min(1)
      .optional()
      .describe("Property URI as https://data.enanomapper.net/property/{UUID}."),
    property: z.string().min(1).optional().describe("Property UUID."),
    result: z
      .boolean()
      .optional()
      .describe("Group by topcategory, endpointcategory and interpretation result."),
    ...PageShape,
  })
  .strict();

export const SolrGetInput = z
  .object({
    q: z.string().min(1).optional().describe("The Solr query, for example *:*."),
    fq: z.string().min(1).optional().describe("Filter query."),
    fl: z.string().min(1).optional().describe("Field list."),
    start: z.number().int().min(0).optional().describe("Starting row."),
    rows: z.number().int().min(1).optional().describe("Number of rows to return."),
    wt: z.enum(["json", "xml", "csv"]).optional().describe("Response format."),
  })
  .strict();

export const SolrPostInput = z
  .object({
    body: z
      .object({
        params: z
          .object({
            fl: z.array(z.string()).optional().describe("Field list."),
            rows: z.number().int().min(1).optional().describe("Number of rows to return."),
          })
          .catchall(z.unknown())
          .optional(),
        facet: z.record(z.unknown()).optional().describe("Faceted search definition."),
      })
      .catchall(z.unknown())
      .describe("Solr query parameters and facet definition."),
    wt: z.enum(["json", "xml"]).optional().describe("Response format."),
  })
  .strict();

export type InvestigationInput = z.infer<typeof InvestigationInput>;
export type CompoundSearchInput = z.infer<typeof CompoundSearchInput>;
export type SimilaritySearchInput = z.infer<typeof SimilaritySearchInput>;
export type SmartsSearchInput = z.infer<typeof SmartsSearchInput>;
export type EndpointSummaryInput = z.infer<typeof EndpointSummaryInput>;
export type SubstancesInput = z.infer<typeof SubstancesInput>;
export type SubstanceInput = z.infer<typeof SubstanceInput>;
export type CompositionInput = z.infer<typeof CompositionInput>;
export type StructuresInput = z.infer<typeof StructuresInput>;
export type SubstanceStudyInput = z.infer<typeof SubstanceStudyInput>;
export type SubstanceStudySummaryInput = z.infer<typeof SubstanceStudySummaryInput>;
export type SolrGetInput = z.infer<typeof SolrGetInput>;
export type SolrPostInput = z.infer<typeof SolrPostInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function tool<TInput, TOutput>(
  config: Omit<McpTool<TInput, TOutput>, "handler"> & {
    call: (client: EnanoMapperClient, input: TInput) => Promise<TOutput>;
  },
  options: ClientOptions
): McpTool<TInput, TOutput> {
  const { call, ...meta } = config;
  return {
    ...meta,
    handler: async (input: TInput): Promise<TOutput> => {
      const parsed = meta.inputSchema.parse(input);
      return call(new EnanoMapperClient(options), parsed);
    },
  };
}

export function createMcpTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const investigation = tool<InvestigationInput, Investigation>(
    {
      name: "get_investigation_results",
      description: "Multiple studies in tabular form, filtered by investigation, assay, substance or structure.",
      method: "GET",
      path: "/enm/{db}/investigation",
      operationId: "getInvestigationResults",
      inputSchema: InvestigationInput,
      call: (client, input) => client.getInvestigationResults(input.db, input),
    },
    options
  );

  const compound = tool<CompoundSearchInput, Dataset>(
    {
      name: "search_compound_by_identifier",
      description: "Exact chemical structure search returning compounds in the requested representation.",
      method: "GET",
      path: "/enm/{db}/query/compound/{term}/{representation}",
      operationId: "searchByIdentifier",
      inputSchema: CompoundSearchInput,
      call: (client, input) => client.searchByIdentifier(input.db, input),
    },
    options
  );

  const similarity = tool<SimilaritySearchInput, Dataset>(
    {
      name: "search_by_similarity",
      description: "Similarity search over structures with an optional Tanimoto threshold.",
      method: "GET",
      path: "/enm/{db}/query/similarity",
      operationId: "searchBySimilarity",
      inputSchema: SimilaritySearchInput,
      call: (client, input) => client.searchBySimilarity(input.db, input),
    },
    options
  );

  const smarts = tool<SmartsSearchInput, Dataset>(
    {
      name: "search_by_smarts",
      description: "Substructure search returning compounds matching the given SMARTS or SMILES pattern.",
      method: "GET",
      path: "/enm/{db}/query/smarts",
      operationId: "searchBySmarts",
      inputSchema: SmartsSearchInput,
      call: (client, input) => client.searchBySmarts(input.db, input),
    },
    options
  );

  const summary = tool<EndpointSummaryInput, Facet>(
    {
      name: "get_endpoint_summary",
      description: "Endpoint summary facets grouped by top category and endpoint category.",
      method: "GET",
      path: "/enm/{db}/query/study",
      operationId: "getEndpointSummary",
      inputSchema: EndpointSummaryInput,
      call: (client, input) => client.getEndpointSummary(input.db, input),
    },
    options
  );

  const substances = tool<SubstancesInput, Substance>(
    {
      name: "list_substances",
      description: "List substances matching the search criteria.",
      method: "GET",
      path: "/enm/{db}/substance",
      operationId: "getSubstances",
      inputSchema: SubstancesInput,
      call: (client, input) => client.getSubstances(input.db, input),
    },
    options
  );

  const substance = tool<SubstanceInput, Substance>(
    {
      name: "get_substance",
      description: "Fetch a single substance representation by UUID.",
      method: "GET",
      path: "/enm/{db}/substance/{uuid}",
      operationId: "getSubstanceByUUID",
      inputSchema: SubstanceInput,
      call: (client, input) => client.getSubstanceByUUID(input.db, input.uuid, input),
    },
    options
  );

  const composition = tool<CompositionInput, SubstanceComposition>(
    {
      name: "get_substance_composition",
      description: "Fetch the composition records attached to a substance.",
      method: "GET",
      path: "/enm/{db}/substance/{uuid}/composition",
      operationId: "getSubstanceComposition",
      inputSchema: CompositionInput,
      call: (client, input) => client.getSubstanceComposition(input.db, input.uuid, input),
    },
    options
  );

  const structures = tool<StructuresInput, Dataset>(
    {
      name: "get_substance_structures",
      description: "Fetch the substance composition as a dataset of structures.",
      method: "GET",
      path: "/enm/{db}/substance/{uuid}/structures",
      operationId: "getSubstanceStructures",
      inputSchema: StructuresInput,
      call: (client, input) => client.getSubstanceStructures(input.db, input.uuid, input),
    },
    options
  );

  const study = tool<SubstanceStudyInput, SubstanceStudy>(
    {
      name: "get_substance_study",
      description: "Fetch study records for a substance, filtered by endpoint category or property.",
      method: "GET",
      path: "/enm/{db}/substance/{uuid}/study",
      operationId: "getSubstanceStudy",
      inputSchema: SubstanceStudyInput,
      call: (client, input) => client.getSubstanceStudy(input.db, input.uuid, input),
    },
    options
  );

  const studySummary = tool<SubstanceStudySummaryInput, SubstanceStudySummary>(
    {
      name: "get_substance_study_summary",
      description: "Fetch the study summary facets for a substance.",
      method: "GET",
      path: "/enm/{db}/substance/{uuid}/studySummary",
      operationId: "getSubstanceStudySummary",
      inputSchema: SubstanceStudySummaryInput,
      call: (client, input) => client.getSubstanceStudySummary(input.db, input.uuid, input),
    },
    options
  );

  const solrGet = tool<SolrGetInput, SolrResponse>(
    {
      name: "solr_search_get",
      description: "Apache Solr powered aggregated search using query string parameters.",
      method: "GET",
      path: "/select",
      operationId: "solrquery_get",
      inputSchema: SolrGetInput,
      call: (client, input) => client.solrQueryGet(input),
    },
    options
  );

  const solrPost = tool<SolrPostInput, SolrResponse>(
    {
      name: "solr_search_post",
      description: "Apache Solr powered aggregated search accepting a JSON query and facet body.",
      method: "POST",
      path: "/select",
      operationId: "solrquery_post",
      inputSchema: SolrPostInput,
      call: (client, input) => client.solrQueryPost(input.body, { wt: input.wt }),
    },
    options
  );

  return [
    investigation,
    compound,
    similarity,
    smarts,
    summary,
    substances,
    substance,
    composition,
    structures,
    study,
    studySummary,
    solrGet,
    solrPost,
  ] as McpTool<unknown, unknown>[];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createMcpTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
