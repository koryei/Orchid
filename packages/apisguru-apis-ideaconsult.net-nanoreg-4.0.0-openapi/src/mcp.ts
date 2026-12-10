import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type DatabaseId,
  type JsonRecord,
  type SolrResponse,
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

/** Semantic MCP server exposing every operation of the eNanoMapper API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ideaconsult.net-nanoreg-4.0.0-openapi";
const SERVER_VERSION = "4.0.0";

const DATABASES = [
  "calibrate",
  "enanomapper",
  "enpra",
  "marina",
  "nanogenotox",
  "nanoinformatix",
  "nanoreg1",
  "nanoreg2",
  "nanotest",
] as const;

const dbSchema = z
  .enum(DATABASES)
  .optional()
  .describe("Database identifier; defaults to nanoreg1");

const pageSchema = z.number().int().min(0).optional().describe("Starting page (default 0)");
const pageSizeSchema = z.number().int().min(1).max(10_000).optional().describe("Page size (default 10)");
const uuidSchema = z.string().min(1).max(200).describe("Substance UUID");
const topSchema = z
  .enum(["P-CHEM", "ECOTOX", "ENV FATE", "TOX", "EXPOSURE"])
  .optional()
  .describe("Top endpoint category");
const categorySchema = z.string().min(1).optional().describe("Endpoint category (protocol.category.code)");
const propertyUriSchema = z.string().min(1).optional().describe("Property URI");
const propertySchema = z.string().min(1).optional().describe("Property UUID");
const bundleUriSchema = z.string().min(1).optional().describe("Bundle URI");
const sameasSchema = z.string().min(1).optional().describe("Ontology URI used to group columns");
const molSchema = z.boolean().optional().describe("Include the mol file as a JSON field");
const wtSchema = z.enum(["json", "xml"]).optional().describe("Response format (default xml)");

const investigationSchema = z
  .object({
    db: dbSchema,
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
      .describe("Query type"),
    search: z.string().min(1).describe("UUID of the investigation or a substance"),
    inchikey: z.string().min(1).optional().describe("InChI key(s) of the substance component(s), comma delimited"),
    id: z.string().min(1).optional().describe("Chemical structure or substance identifier(s), comma delimited"),
    page: pageSchema,
    pagesize: pageSizeSchema,
  })
  .strict();

const compoundSchema = z
  .object({
    db: dbSchema,
    term: z.enum(["search", "url", "inchikey"]).describe("Search term type"),
    representation: z
      .enum(["all", "smiles", "reach", "stdinchi", "stdinchikey", "names", "iupac_name", "synonym", "cas", "einecs"])
      .describe("Requested compound representation"),
    search: z.string().min(1).optional().describe("Compound identifier (SMILES, InChI, name, registry identifier)"),
    b64search: z.string().min(1).optional().describe("Base64 encoded mol file; overrides the search parameter"),
    casesens: z.boolean().optional().describe("Case sensitive search if true"),
    bundle_uri: bundleUriSchema,
    sameas: sameasSchema,
    page: pageSchema,
    pagesize: pageSizeSchema,
  })
  .strict();

const similaritySchema = z
  .object({
    db: dbSchema,
    search: z.string().min(1).optional().describe("Compound identifier (SMILES, InChI, name, registry identifier)"),
    b64search: z.string().min(1).optional().describe("Base64 encoded mol file; overrides the search parameter"),
    type: z.enum(["smiles", "mol", "url"]).optional().describe("Expected content of the search parameter"),
    threshold: z.number().min(0).max(1).optional().describe("Similarity threshold"),
    dataset_uri: z.string().min(1).optional().describe("Restrict the search within this AMBIT dataset URI"),
    filterBySubstance: z.boolean().optional().describe("Restrict to structures with assigned substances"),
    bundle_uri: bundleUriSchema,
    sameas: sameasSchema,
    mol: molSchema,
    page: pageSchema,
    pagesize: pageSizeSchema,
  })
  .strict();

const smartsSchema = z
  .object({
    db: dbSchema,
    search: z.string().min(1).optional().describe("SMARTS pattern or structure identifier"),
    b64search: z.string().min(1).optional().describe("Base64 encoded mol file; overrides the search parameter"),
    type: z.enum(["smiles", "mol", "url"]).optional().describe("Expected content of the search parameter"),
    dataset_uri: z.string().min(1).optional().describe("Restrict the search within this AMBIT dataset URI"),
    filterBySubstance: z.boolean().optional().describe("Restrict to structures with assigned substances"),
    bundle_uri: bundleUriSchema,
    sameas: sameasSchema,
    mol: molSchema,
    page: pageSchema,
    pagesize: pageSizeSchema,
  })
  .strict();

const endpointSummarySchema = z
  .object({ db: dbSchema, top: topSchema, category: categorySchema })
  .strict();

const substancesSchema = z
  .object({
    db: dbSchema,
    search: z.string().min(1).optional().describe("Search parameter"),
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
      .describe("Selector for the search parameter"),
    compound_uri: z.string().min(1).optional().describe("Compound URI used by related / reference searches"),
    bundle_uri: bundleUriSchema,
    addDummySubstance: z.boolean().optional().describe("Add a compound record as substance (only if type=related)"),
    studysummary: z.boolean().optional().describe("Retrieve the study summary for each substance"),
    page: pageSchema,
    pagesize: pageSizeSchema,
  })
  .strict();

const substanceByUuidSchema = z
  .object({
    db: dbSchema,
    uuid: uuidSchema,
    property_uris: z.array(z.string().min(1)).optional().describe("Property URIs"),
    page: pageSchema,
    pagesize: pageSizeSchema,
  })
  .strict();

const compositionSchema = z
  .object({
    db: dbSchema,
    uuid: uuidSchema,
    all: z.boolean().optional().describe("true shows all compositions, false hides hidden ones"),
    page: pageSchema,
    pagesize: pageSizeSchema,
  })
  .strict();

const structuresSchema = z
  .object({ db: dbSchema, uuid: uuidSchema, page: pageSchema, pagesize: pageSizeSchema })
  .strict();

const studySchema = z
  .object({
    db: dbSchema,
    uuid: uuidSchema,
    top: topSchema,
    category: categorySchema,
    property_uri: propertyUriSchema,
    property: propertySchema,
    investigation_uuid: z.string().min(1).optional().describe("Investigation UUID linking different studies"),
    page: pageSchema,
    pagesize: pageSizeSchema,
  })
  .strict();

const studySummarySchema = z
  .object({
    db: dbSchema,
    uuid: uuidSchema,
    top: topSchema,
    category: categorySchema,
    property_uri: propertyUriSchema,
    property: propertySchema,
    result: z.boolean().optional().describe("Group by topcategory, endpointcategory and interpretation result"),
    page: pageSchema,
    pagesize: pageSizeSchema,
  })
  .strict();

const solrGetSchema = z
  .object({
    q: z.string().min(1).optional().describe("The query, e.g. *:*"),
    start: z.number().int().min(0).optional().describe("Starting page"),
    rows: z.number().int().min(1).optional().describe("Page size"),
    wt: wtSchema,
  })
  .strict();

const solrPostSchema = z
  .object({
    wt: wtSchema,
    body: z
      .object({
        params: z
          .object({
            fl: z.array(z.string()).optional().describe("Field list"),
            rows: z.number().int().min(1).optional().describe("Page size"),
          })
          .strict()
          .optional(),
        facet: z.record(z.unknown()).optional().describe("Facet configuration object"),
        query: z.string().optional().describe("Raw query string"),
        filter: z.string().optional().describe("Filter query"),
        sort: z.string().optional().describe("Sort clause"),
        start: z.number().int().min(0).optional().describe("Starting page"),
      })
      .strict()
      .optional()
      .describe("Solr query body"),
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_investigation_results",
      description:
        "Return multiple studies in tabular form for an investigation, assay, substance, provider, citation or study type (GET /enm/{db}/investigation).",
      method: "GET",
      path: "/enm/{db}/investigation",
      operationId: "getInvestigationResults",
      inputSchema: investigationSchema,
      handler: (input) =>
        run(investigationSchema, input, (parsed): Promise<JsonRecord> =>
          client.getInvestigationResults({
            db: parsed.db as DatabaseId | undefined,
            type: parsed.type,
            search: parsed.search,
            inchikey: parsed.inchikey,
            id: parsed.id,
            page: parsed.page,
            pagesize: parsed.pagesize,
          })
        ),
    },
    {
      name: "search_compound_by_identifier",
      description:
        "Exact chemical structure search returning compounds found for a SMILES, InChI, name or registry identifier in a chosen representation (GET /enm/{db}/query/compound/{term}/{representation}).",
      method: "GET",
      path: "/enm/{db}/query/compound/{term}/{representation}",
      operationId: "searchByIdentifier",
      inputSchema: compoundSchema,
      handler: (input) =>
        run(compoundSchema, input, (parsed): Promise<JsonRecord> =>
          client.searchByIdentifier({
            db: parsed.db as DatabaseId | undefined,
            term: parsed.term,
            representation: parsed.representation,
            search: parsed.search,
            b64search: parsed.b64search,
            casesens: parsed.casesens,
            bundle_uri: parsed.bundle_uri,
            sameas: parsed.sameas,
            page: parsed.page,
            pagesize: parsed.pagesize,
          })
        ),
    },
    {
      name: "search_structures_by_similarity",
      description:
        "Return compounds similar to the given structure above a threshold, optionally restricted to a dataset or to structures with substances (GET /enm/{db}/query/similarity).",
      method: "GET",
      path: "/enm/{db}/query/similarity",
      operationId: "searchBySimilarity",
      inputSchema: similaritySchema,
      handler: (input) =>
        run(similaritySchema, input, (parsed): Promise<JsonRecord> =>
          client.searchBySimilarity({
            db: parsed.db as DatabaseId | undefined,
            search: parsed.search,
            b64search: parsed.b64search,
            type: parsed.type,
            threshold: parsed.threshold,
            dataset_uri: parsed.dataset_uri,
            filterBySubstance: parsed.filterBySubstance,
            bundle_uri: parsed.bundle_uri,
            sameas: parsed.sameas,
            mol: parsed.mol,
            page: parsed.page,
            pagesize: parsed.pagesize,
          })
        ),
    },
    {
      name: "search_structures_by_smarts",
      description:
        "Substructure search returning compounds matching a SMARTS pattern or molecule input (GET /enm/{db}/query/smarts).",
      method: "GET",
      path: "/enm/{db}/query/smarts",
      operationId: "searchBySmarts",
      inputSchema: smartsSchema,
      handler: (input) =>
        run(smartsSchema, input, (parsed): Promise<JsonRecord> =>
          client.searchBySmarts({
            db: parsed.db as DatabaseId | undefined,
            search: parsed.search,
            b64search: parsed.b64search,
            type: parsed.type,
            dataset_uri: parsed.dataset_uri,
            filterBySubstance: parsed.filterBySubstance,
            bundle_uri: parsed.bundle_uri,
            sameas: parsed.sameas,
            mol: parsed.mol,
            page: parsed.page,
            pagesize: parsed.pagesize,
          })
        ),
    },
    {
      name: "get_endpoint_summary",
      description:
        "Return the endpoint summary facet grouped by top category and endpoint category (GET /enm/{db}/query/study).",
      method: "GET",
      path: "/enm/{db}/query/study",
      operationId: "getEndpointSummary",
      inputSchema: endpointSummarySchema,
      handler: (input) =>
        run(endpointSummarySchema, input, (parsed): Promise<JsonRecord> =>
          client.getEndpointSummary({
            db: parsed.db as DatabaseId | undefined,
            top: parsed.top,
            category: parsed.category,
          })
        ),
    },
    {
      name: "list_substances",
      description:
        "List substances matching search criteria such as name, owner, citation, related compound or facet (GET /enm/{db}/substance).",
      method: "GET",
      path: "/enm/{db}/substance",
      operationId: "getSubstances",
      inputSchema: substancesSchema,
      handler: (input) =>
        run(substancesSchema, input, (parsed): Promise<JsonRecord> =>
          client.getSubstances({
            db: parsed.db as DatabaseId | undefined,
            search: parsed.search,
            type: parsed.type,
            compound_uri: parsed.compound_uri,
            bundle_uri: parsed.bundle_uri,
            addDummySubstance: parsed.addDummySubstance,
            studysummary: parsed.studysummary,
            page: parsed.page,
            pagesize: parsed.pagesize,
          })
        ),
    },
    {
      name: "get_substance",
      description: "Return the full representation of one substance by UUID (GET /enm/{db}/substance/{uuid}).",
      method: "GET",
      path: "/enm/{db}/substance/{uuid}",
      operationId: "getSubstanceByUUID",
      inputSchema: substanceByUuidSchema,
      handler: (input) =>
        run(substanceByUuidSchema, input, (parsed): Promise<JsonRecord> =>
          client.getSubstanceByUUID({
            db: parsed.db as DatabaseId | undefined,
            uuid: parsed.uuid,
            property_uris: parsed.property_uris,
            page: parsed.page,
            pagesize: parsed.pagesize,
          })
        ),
    },
    {
      name: "get_substance_composition",
      description:
        "Return the composition (constituents and their structures) of a substance (GET /enm/{db}/substance/{uuid}/composition).",
      method: "GET",
      path: "/enm/{db}/substance/{uuid}/composition",
      operationId: "getSubstanceComposition",
      inputSchema: compositionSchema,
      handler: (input) =>
        run(compositionSchema, input, (parsed): Promise<JsonRecord> =>
          client.getSubstanceComposition({
            db: parsed.db as DatabaseId | undefined,
            uuid: parsed.uuid,
            all: parsed.all,
            page: parsed.page,
            pagesize: parsed.pagesize,
          })
        ),
    },
    {
      name: "get_substance_structures",
      description:
        "Return the substance composition as a dataset of structures (GET /enm/{db}/substance/{uuid}/structures).",
      method: "GET",
      path: "/enm/{db}/substance/{uuid}/structures",
      operationId: "getSubstanceStructures",
      inputSchema: structuresSchema,
      handler: (input) =>
        run(structuresSchema, input, (parsed): Promise<JsonRecord> =>
          client.getSubstanceStructures({
            db: parsed.db as DatabaseId | undefined,
            uuid: parsed.uuid,
            page: parsed.page,
            pagesize: parsed.pagesize,
          })
        ),
    },
    {
      name: "get_substance_study",
      description:
        "Return the studies attached to a substance, filterable by top category, endpoint category, property or investigation (GET /enm/{db}/substance/{uuid}/study).",
      method: "GET",
      path: "/enm/{db}/substance/{uuid}/study",
      operationId: "getSubstanceStudy",
      inputSchema: studySchema,
      handler: (input) =>
        run(studySchema, input, (parsed): Promise<JsonRecord> =>
          client.getSubstanceStudy({
            db: parsed.db as DatabaseId | undefined,
            uuid: parsed.uuid,
            top: parsed.top,
            category: parsed.category,
            property_uri: parsed.property_uri,
            property: parsed.property,
            investigation_uuid: parsed.investigation_uuid,
            page: parsed.page,
            pagesize: parsed.pagesize,
          })
        ),
    },
    {
      name: "get_substance_study_summary",
      description:
        "Return the aggregated study summary facet for a substance, optionally grouped by interpretation result (GET /enm/{db}/substance/{uuid}/studySummary).",
      method: "GET",
      path: "/enm/{db}/substance/{uuid}/studySummary",
      operationId: "getSubstanceStudySummary",
      inputSchema: studySummarySchema,
      handler: (input) =>
        run(studySummarySchema, input, (parsed): Promise<JsonRecord> =>
          client.getSubstanceStudySummary({
            db: parsed.db as DatabaseId | undefined,
            uuid: parsed.uuid,
            top: parsed.top,
            category: parsed.category,
            property_uri: parsed.property_uri,
            property: parsed.property,
            result: parsed.result,
            page: parsed.page,
            pagesize: parsed.pagesize,
          })
        ),
    },
    {
      name: "solr_search_get",
      description:
        "Apache Solr powered free text and faceted search over the nanosafety data using query string parameters (GET /select).",
      method: "GET",
      path: "/select",
      operationId: "solrquery_get",
      inputSchema: solrGetSchema,
      handler: (input) =>
        run(solrGetSchema, input, (parsed): Promise<SolrResponse> =>
          client.solrQueryGet({ q: parsed.q, start: parsed.start, rows: parsed.rows, wt: parsed.wt })
        ),
    },
    {
      name: "solr_search_post",
      description:
        "Apache Solr powered search accepting a full JSON query body with field lists, facets and filters (POST /select).",
      method: "POST",
      path: "/select",
      operationId: "solrquery_post",
      inputSchema: solrPostSchema,
      handler: (input) =>
        run(solrPostSchema, input, (parsed): Promise<SolrResponse> =>
          client.solrQueryPost({ wt: parsed.wt, body: parsed.body })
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

export type { DatabaseId, JsonRecord, SolrResponse };
