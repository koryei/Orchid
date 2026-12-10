import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Json, type QueryParams } from "./client";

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

/** Semantic MCP server exposing every operation of the FireBrowse Beta API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-firebrowse.org-1.1.38-swagger";
const SERVER_VERSION = "1.1.38";

const listOrString = z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]);

const querySchema = z
  .object({
    format: z.enum(["json", "tsv", "csv"]).optional().describe("Format of result."),
    cohort: listOrString.optional().describe("TCGA disease cohort abbreviation(s)."),
    gene: listOrString.optional().describe("Gene name(s)."),
    tcga_participant_barcode: listOrString.optional().describe("TCGA participant barcode(s)."),
    page: z
      .union([z.number().int().min(1), z.array(z.number().int().min(1)).min(1)])
      .optional()
      .describe("Which page (slice) of the entire results set to return."),
    page_size: z
      .union([z.number().int().min(1).max(2000), z.array(z.number().int().min(1).max(2000)).min(1)])
      .optional()
      .describe("Number of records per page (max 2000)."),
    sort_by: z.string().min(1).optional().describe("Column used for sorting paginated results."),
    q: z.number().max(1).optional().describe("Only return results with Q-value <= threshold."),
    tool: listOrString.optional().describe("Firehose tool name(s)."),
    column: listOrString.optional().describe("Which data columns/fields to return."),
    date: listOrString.optional().describe("Run date stamp(s), e.g. 2016_01_28."),
    name: listOrString.optional().describe("Report name(s)."),
    type: listOrString.optional().describe("Report type(s)."),
    protocol: listOrString.optional().describe("Sample characterization protocol(s)."),
    sample_type: listOrString.optional().describe("TCGA sample type(s)."),
    Exclude: listOrString.optional().describe("Participant barcodes to exclude."),
    rank: z.number().int().optional().describe("Number of significant genes to return."),
    data_type: listOrString.optional().describe("TCGA data type(s)."),
    platform: listOrString.optional().describe("TCGA data generation platform(s)."),
    center: listOrString.optional().describe("TCGA center domain name(s)."),
    level: z
      .union([z.number().int(), z.array(z.number().int()).min(1)])
      .optional()
      .describe("TCGA data level(s)."),
    tss_code: listOrString.optional().describe("Tissue source site code(s)."),
    cde_name: listOrString.optional().describe("Clinical data element name(s)."),
    fh_cde_name: listOrString.optional().describe("Firehose-normalized clinical data element name(s)."),
    mir: listOrString.optional().describe("miR name(s), e.g. hsa-let-7b-5p."),
    totals: z.boolean().optional().describe("Output an entry providing the totals for each data type."),
  })
  .strict();

const barcodeSchema = querySchema
  .extend({
    tcga_barcode: z
      .string()
      .min(1)
      .describe("A single TCGA barcode of any form, e.g. TCGA-GF-A4EO-06 or TCGA-EL-A3D5-01A-22D-A202-08."),
  })
  .strict();

const codeSchema = querySchema
  .extend({
    code: listOrString.describe("TCGA numeric sample type code(s), e.g. 01 or [01, 02]."),
  })
  .strict();

const shortLetterCodeSchema = querySchema
  .extend({
    short_letter_code: listOrString.describe("TCGA symbolic sample type code(s), e.g. TP or [TP, NB]."),
  })
  .strict();

function toList(value: string | readonly string[]): readonly string[] {
  return typeof value === "string" ? [value] : value;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : (JSON.stringify(data) ?? "null");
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

interface QueryToolSpec {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly operationId: string;
  readonly call: (client: OrchidClient, params: QueryParams) => Promise<Json>;
}

const QUERY_TOOLS: readonly QueryToolSpec[] = [
  {
    name: "analyses_copy_number_genes_all",
    description: "Retrieve all data by genes Gistic2 results from GET /Analyses/CopyNumber/Genes/All.",
    path: "/Analyses/CopyNumber/Genes/All",
    operationId: "All",
    call: (client, params) => client.copyNumberGenesAll(params),
  },
  {
    name: "analyses_copy_number_genes_amplified",
    description: "Retrieve Gistic2 significantly amplified genes results from GET /Analyses/CopyNumber/Genes/Amplified.",
    path: "/Analyses/CopyNumber/Genes/Amplified",
    operationId: "Amplified",
    call: (client, params) => client.copyNumberGenesAmplified(params),
  },
  {
    name: "analyses_copy_number_genes_deleted",
    description: "Retrieve Gistic2 significantly deleted genes results from GET /Analyses/CopyNumber/Genes/Deleted.",
    path: "/Analyses/CopyNumber/Genes/Deleted",
    operationId: "Deleted",
    call: (client, params) => client.copyNumberGenesDeleted(params),
  },
  {
    name: "analyses_copy_number_genes_focal",
    description: "Retrieve focal data by genes Gistic2 results from GET /Analyses/CopyNumber/Genes/Focal.",
    path: "/Analyses/CopyNumber/Genes/Focal",
    operationId: "Focal",
    call: (client, params) => client.copyNumberGenesFocal(params),
  },
  {
    name: "analyses_copy_number_genes_thresholded",
    description: "Retrieve all thresholded by genes Gistic2 results from GET /Analyses/CopyNumber/Genes/Thresholded.",
    path: "/Analyses/CopyNumber/Genes/Thresholded",
    operationId: "Thresholded",
    call: (client, params) => client.copyNumberGenesThresholded(params),
  },
  {
    name: "analyses_feature_table",
    description: "Retrieve the aggregated analysis feature table from GET /Analyses/FeatureTable.",
    path: "/Analyses/FeatureTable",
    operationId: "FeatureTable",
    call: (client, params) => client.featureTable(params),
  },
  {
    name: "analyses_mutation_maf",
    description: "Retrieve the MutSig final analysis MAF from GET /Analyses/Mutation/MAF.",
    path: "/Analyses/Mutation/MAF",
    operationId: "MAF",
    call: (client, params) => client.mutationMaf(params),
  },
  {
    name: "analyses_mutation_smg",
    description: "Retrieve Significantly Mutated Genes (SMG) from GET /Analyses/Mutation/SMG.",
    path: "/Analyses/Mutation/SMG",
    operationId: "SMG",
    call: (client, params) => client.mutationSmg(params),
  },
  {
    name: "analyses_reports",
    description: "Retrieve links to summary reports from Firehose analysis runs via GET /Analyses/Reports.",
    path: "/Analyses/Reports",
    operationId: "Reports",
    call: (client, params) => client.analysisReports(params),
  },
  {
    name: "analyses_mrna_seq_quartiles",
    description: "Returns RNASeq expression quartiles suitable for drawing a boxplot from GET /Analyses/mRNASeq/Quartiles.",
    path: "/Analyses/mRNASeq/Quartiles",
    operationId: "mRNASeq/Quartiles",
    call: (client, params) => client.mrnaSeqQuartiles(params),
  },
  {
    name: "archives_standard_data",
    description: "Retrieve standard data archive URLs from GET /Archives/StandardData.",
    path: "/Archives/StandardData",
    operationId: "StandardData",
    call: (client, params) => client.standardDataArchives(params),
  },
  {
    name: "metadata_centers",
    description: "Obtain identities of TCGA consortium member centers from GET /Metadata/Centers.",
    path: "/Metadata/Centers",
    operationId: "Centers",
    call: (client, params) => client.centers(params),
  },
  {
    name: "metadata_clinical_names",
    description: "Retrieve names of all TCGA clinical data elements (CDEs) from GET /Metadata/ClinicalNames.",
    path: "/Metadata/ClinicalNames",
    operationId: "ClinicalNames",
    call: (client, params) => client.clinicalNames(params),
  },
  {
    name: "metadata_clinical_names_fh",
    description: "Retrieve names of CDEs normalized by Firehose from GET /Metadata/ClinicalNames_FH.",
    path: "/Metadata/ClinicalNames_FH",
    operationId: "ClinicalNames_FH",
    call: (client, params) => client.clinicalNamesFh(params),
  },
  {
    name: "metadata_cohorts",
    description: "Translate TCGA cohort abbreviations to full disease names via GET /Metadata/Cohorts.",
    path: "/Metadata/Cohorts",
    operationId: "Cohorts",
    call: (client, params) => client.cohorts(params),
  },
  {
    name: "metadata_counts",
    description: "Retrieve aliquot sample counts per cohort, sample type and data type from GET /Metadata/Counts.",
    path: "/Metadata/Counts",
    operationId: "Counts",
    call: (client, params) => client.counts(params),
  },
  {
    name: "metadata_dates",
    description: "Retrieve dates of all GDAC Firehose stddata and analyses runs from GET /Metadata/Dates.",
    path: "/Metadata/Dates",
    operationId: "Dates",
    call: (client, params) => client.dates(params),
  },
  {
    name: "metadata_heart_beat",
    description: "Simple way to discern whether the FireBrowse API server is up and running via GET /Metadata/HeartBeat.",
    path: "/Metadata/HeartBeat",
    operationId: "HeartBeat",
    call: (client, params) => client.heartBeat(params),
  },
  {
    name: "metadata_maf_col_names",
    description: "Retrieve names of all columns in the mutation annotation files (MAFs) from GET /Metadata/MAFColNames.",
    path: "/Metadata/MAFColNames",
    operationId: "MAFColNames",
    call: (client, params) => client.mafColumnNames(params),
  },
  {
    name: "metadata_patients",
    description: "Retrieve the list of all TCGA patient barcodes from GET /Metadata/Patients.",
    path: "/Metadata/Patients",
    operationId: "Patients",
    call: (client, params) => client.patients(params),
  },
  {
    name: "metadata_platforms",
    description: "Translate TCGA platform codes to full platform names via GET /Metadata/Platforms.",
    path: "/Metadata/Platforms",
    operationId: "Platforms",
    call: (client, params) => client.platforms(params),
  },
  {
    name: "metadata_sample_types",
    description: "Return all TCGA sample type codes, numeric and symbolic, from GET /Metadata/SampleTypes.",
    path: "/Metadata/SampleTypes",
    operationId: "SampleTypes",
    call: (client, params) => client.sampleTypes(params),
  },
  {
    name: "metadata_ts_sites",
    description: "Obtain identities of tissue source sites in TCGA from GET /Metadata/TSSites.",
    path: "/Metadata/TSSites",
    operationId: "TSSites",
    call: (client, params) => client.tssSites(params),
  },
  {
    name: "samples_clinical",
    description: "Retrieve TCGA CDEs verbatim from GET /Samples/Clinical.",
    path: "/Samples/Clinical",
    operationId: "Clinical",
    call: (client, params) => client.clinicalSamples(params),
  },
  {
    name: "samples_clinical_fh",
    description: "Retrieve CDEs normalized by Firehose from GET /Samples/Clinical_FH.",
    path: "/Samples/Clinical_FH",
    operationId: "Clinical_FH",
    call: (client, params) => client.clinicalSamplesFh(params),
  },
  {
    name: "samples_mrna_seq",
    description: "Retrieve sample-level log2 mRNASeq expression values from GET /Samples/mRNASeq.",
    path: "/Samples/mRNASeq",
    operationId: "mRNASeq",
    call: (client, params) => client.mrnaSeqSamples(params),
  },
  {
    name: "samples_mir_seq",
    description: "Retrieve sample-level log2 miRSeq expression values from GET /Samples/miRSeq.",
    path: "/Samples/miRSeq",
    operationId: "miRSeq",
    call: (client, params) => client.mirSeqSamples(params),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const queryTools: readonly McpTool[] = QUERY_TOOLS.map((spec) => ({
    name: spec.name,
    description: spec.description,
    method: "GET",
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: querySchema,
    handler: (input) => run(querySchema, input, async (parsed) => spec.call(client, parsed)),
  }));

  const pathTools: readonly McpTool[] = [
    {
      name: "metadata_sample_type_barcode",
      description: "Given a TCGA barcode, return its short letter sample type code via GET /Metadata/SampleType/Barcode/{TCGA_Barcode}.",
      method: "GET",
      path: "/Metadata/SampleType/Barcode/{TCGA_Barcode}",
      operationId: "Barcode",
      inputSchema: barcodeSchema,
      handler: (input) =>
        run(barcodeSchema, input, async (parsed) => {
          const { tcga_barcode: barcode, ...query } = parsed;
          return client.sampleTypeByBarcode(barcode, query);
        }),
    },
    {
      name: "metadata_sample_type_code",
      description: "Translate numeric TCGA sample type codes to symbolic codes via GET /Metadata/SampleType/Code/{code}.",
      method: "GET",
      path: "/Metadata/SampleType/Code/{code}",
      operationId: "Code",
      inputSchema: codeSchema,
      handler: (input) =>
        run(codeSchema, input, async (parsed) => {
          const { code, ...query } = parsed;
          return client.sampleTypeByCode(toList(code), query);
        }),
    },
    {
      name: "metadata_sample_type_short_letter_code",
      description: "Translate symbolic TCGA sample type codes to numeric codes via GET /Metadata/SampleType/ShortLetterCode/{short_letter_code}.",
      method: "GET",
      path: "/Metadata/SampleType/ShortLetterCode/{short_letter_code}",
      operationId: "ShortLetterCode",
      inputSchema: shortLetterCodeSchema,
      handler: (input) =>
        run(shortLetterCodeSchema, input, async (parsed) => {
          const { short_letter_code: shortLetterCode, ...query } = parsed;
          return client.sampleTypeByShortLetterCode(toList(shortLetterCode), query);
        }),
    },
  ];

  return [...queryTools, ...pathTools];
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
