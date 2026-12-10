import { z } from "zod";
import {
  ApiError,
  API_PATHS,
  OrchidClient,
  type CaseInfoResults,
  type CaseReportResults,
  type CasesResults,
  type CrCaseReportResults,
  type LawSectionsResults,
  type MapResults,
  type MetadataResults,
  type QidResults,
  type RelatedResults,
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

/** Semantic MCP server exposing every operation of the ECHO CASE API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-epa.gov-case-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const outputSchema = z.enum(["JSON", "JSONP", "XML"]).optional().describe("Output format flag");
const callbackSchema = z.string().min(1).optional().describe("JSONP callback function name");
const pIdSchema = z.string().min(1).describe("Service identifier (case number, prosecution id, facility id)");
const qidSchema = z.string().min(1).describe("Query ID from a previous get_cases query");

const caseSearchShape = {
  output: outputSchema,
  callback: callbackSchema,
  p_case_category: z.string().min(1).optional().describe("Case category codes, e.g. AFR,AIF,JDC"),
  p_case_status: z.string().min(1).optional().describe("Case status codes"),
  p_case_number: z.string().min(1).optional().describe("Case numbers, comma-delimited"),
  p_docket_number: z.string().min(1).optional().describe("DOJ docket number or partial with % wildcard"),
  p_activity_number: z.string().min(1).optional().describe("Case activity number"),
  p_name: z.string().min(1).optional().describe("Case names, requires p_name_type"),
  p_name_type: z.string().min(1).optional().describe("Case name filter modifier"),
  p_from_date: z.string().min(1).optional().describe("Milestone date range start (MM/DD/YYYY)"),
  p_to_date: z.string().min(1).optional().describe("Milestone date range end (MM/DD/YYYY)"),
  p_milestone: z.string().min(1).optional().describe("Milestone values, comma-delimited"),
  p_milestone_fy: z.string().min(1).optional().describe("Milestone fiscal year"),
  p_region: z
    .enum(["01", "02", "03", "04", "05", "06", "07", "08", "09", "10"])
    .optional()
    .describe("EPA region code"),
  p_state: z.string().min(1).optional().describe("State USPS codes, comma-delimited"),
  p_district: z.string().min(1).optional().describe("Court district code"),
  p_sic: z.string().min(1).optional().describe("4-digit SIC code"),
  p_naics: z.string().min(2).max(6).optional().describe("2-6 digit NAICS code"),
  p_law: z.string().min(1).optional().describe("Law statute code"),
  p_section: z.string().min(1).optional().describe("Law section codes"),
  p_enf_program: z.string().min(1).optional().describe("Enforcement program codes"),
  p_violation: z.string().min(1).optional().describe("Violation type codes"),
  p_priority_area: z.string().min(1).optional().describe("Case priority areas"),
  p_case_summary: z.string().min(1).optional().describe("Case summary search text"),
  p_case_summary_type: z.enum(["ALL", "CONTAINS", "WITHIN"]).optional().describe("Case summary search mode"),
  p_facility_id: z.string().min(1).optional().describe("Facility registration identifier"),
  p_fac_city: z.string().min(1).optional().describe("Facility city"),
  p_fac_zip: z.string().regex(/^\d{5}$/).optional().describe("Facility 5-digit ZIP code"),
  p_fac_county: z.string().min(1).optional().describe("Facility county"),
  p_c1lat: z.number().optional().describe("Latitude of bounding box corner 1"),
  p_c1lon: z.number().optional().describe("Longitude of bounding box corner 1"),
  p_c2lat: z.number().optional().describe("Latitude of bounding box corner 2"),
  p_c2lon: z.number().optional().describe("Longitude of bounding box corner 2"),
  p_civil_criminal_indicator: z
    .enum(["CI", "CR", "ALL"])
    .optional()
    .describe("Civil, criminal, or all cases"),
  p_fed_penalty: z
    .enum(["ANY", "LE5000", "GT5000", "GT50000", "GT100000", "GT500000", "GT1000000", "GT2500000"])
    .optional()
    .describe("Federal penalty bucket"),
  p_comp_act_val: z
    .enum(["ANY", "LE5000", "GT5000", "GT100000", "GT1000000", "GT50000000"])
    .optional()
    .describe("Compliance action cost bucket"),
  queryset: z.number().int().min(1).max(70_000).optional().describe("Max records per query"),
  responseset: z.number().int().min(1).max(1_000).optional().describe("Max records per page"),
  qcolumns: z.string().min(1).optional().describe("Comma-separated column IDs to return"),
  p_qs: z.string().min(1).optional().describe("Quick search on city, state and/or ZIP"),
  p_ocmap_fy: z.string().min(1).optional().describe("Fiscal year for the OCMAP map services"),
};

const caseSearchSchema = z.object(caseSearchShape).strict();

const reportSchema = z
  .object({
    p_id: pIdSchema.optional(),
    output: outputSchema,
    callback: callbackSchema,
    mapset: z.string().min(1).optional().describe("Maximum number of case facilities returned"),
  })
  .strict();

const facilityIdSchema = z
  .object({ p_id: pIdSchema, output: outputSchema, callback: callbackSchema })
  .strict();

const downloadSchema = z
  .object({
    qid: qidSchema,
    output: z.string().min(1).optional().describe("Output format, CSV by default"),
    qcolumns: z.string().min(1).optional().describe("Comma-separated column IDs"),
  })
  .strict();

const qidParamsSchema = z
  .object({
    qid: qidSchema,
    output: outputSchema,
    pageno: z.number().int().min(1).optional().describe("Page number to display"),
    callback: callbackSchema,
    newsort: z.number().int().min(1).optional().describe("Column number to sort on"),
    descending: z.enum(["Y", "N"]).optional().describe("Descending sort flag"),
    qcolumns: z.string().min(1).optional().describe("Comma-separated column IDs"),
  })
  .strict();

const mapSchema = z
  .object({
    qid: qidSchema,
    output: outputSchema,
    callback: callbackSchema,
    tablelist: z.enum(["Y", "N"]).optional().describe("Return the first page of results"),
    c1_lat: z.number().optional().describe("Latitude of bounding box corner 1"),
    c1_long: z.number().optional().describe("Longitude of bounding box corner 1"),
    c2_lat: z.number().optional().describe("Latitude of bounding box corner 2"),
    c2_long: z.number().optional().describe("Longitude of bounding box corner 2"),
    mapset: z.string().min(1).optional().describe("Maximum number of case facilities returned"),
  })
  .strict();

const metadataSchema = z.object({ output: outputSchema, callback: callbackSchema }).strict();

const lawSectionSchema = z
  .object({
    output: outputSchema,
    callback: callbackSchema,
    statute_code: z.string().min(1).optional().describe("Statute code filter"),
    status_flag: z.string().min(1).optional().describe("Status flag filter"),
    search_term: z.string().min(1).optional().describe("Partial or complete search phrase"),
    search_code: z.string().min(1).optional().describe("Partial or complete code value"),
    sort_order: z.number().int().optional().describe("Sort order of the lookup values"),
  })
  .strict();

const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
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
      name: "get_case_info",
      description: "Search civil and criminal cases and return individual cases or facility clusters.",
      method: "GET",
      path: API_PATHS.caseInfo,
      operationId: "getCaseInfo",
      inputSchema: caseSearchSchema,
      handler: (input) => run(caseSearchSchema, input, (p): Promise<CaseInfoResults> => client.getCaseInfo(p)),
    },
    {
      name: "post_case_info",
      description: "Form-encoded variant of get_case_info.",
      method: "POST",
      path: API_PATHS.caseInfo,
      operationId: "postCaseInfo",
      inputSchema: caseSearchSchema,
      handler: (input) => run(caseSearchSchema, input, (p): Promise<CaseInfoResults> => client.postCaseInfo(p)),
    },
    {
      name: "get_case_report",
      description: "Return the detailed civil enforcement case report for a case number.",
      method: "GET",
      path: API_PATHS.caseReport,
      operationId: "getCaseReport",
      inputSchema: reportSchema,
      handler: (input) => run(reportSchema, input, (p): Promise<CaseReportResults> => client.getCaseReport(p)),
    },
    {
      name: "post_case_report",
      description: "Form-encoded variant of get_case_report.",
      method: "POST",
      path: API_PATHS.caseReport,
      operationId: "postCaseReport",
      inputSchema: reportSchema,
      handler: (input) => run(reportSchema, input, (p): Promise<CaseReportResults> => client.postCaseReport(p)),
    },
    {
      name: "get_cases",
      description: "Search cases by criteria; returns a Query ID (QID) used by get_qid, get_map and get_download.",
      method: "GET",
      path: API_PATHS.cases,
      operationId: "getCases",
      inputSchema: caseSearchSchema,
      handler: (input) => run(caseSearchSchema, input, (p): Promise<CasesResults> => client.getCases(p)),
    },
    {
      name: "post_cases",
      description: "Form-encoded variant of get_cases.",
      method: "POST",
      path: API_PATHS.cases,
      operationId: "postCases",
      inputSchema: caseSearchSchema,
      handler: (input) => run(caseSearchSchema, input, (p): Promise<CasesResults> => client.postCases(p)),
    },
    {
      name: "get_cases_from_facility",
      description: "List the case numbers associated with a facility identifier.",
      method: "GET",
      path: API_PATHS.casesFromFacility,
      operationId: "getCasesFromFacility",
      inputSchema: facilityIdSchema,
      handler: (input) =>
        run(facilityIdSchema, input, (p): Promise<RelatedResults> => client.getCasesFromFacility(p)),
    },
    {
      name: "post_cases_from_facility",
      description: "Form-encoded variant of get_cases_from_facility.",
      method: "POST",
      path: API_PATHS.casesFromFacility,
      operationId: "postCasesFromFacility",
      inputSchema: facilityIdSchema,
      handler: (input) =>
        run(facilityIdSchema, input, (p): Promise<RelatedResults> => client.postCasesFromFacility(p)),
    },
    {
      name: "get_crcase_report",
      description: "Return the detailed criminal case report for a prosecution summary id.",
      method: "GET",
      path: API_PATHS.crCaseReport,
      operationId: "getCrCaseReport",
      inputSchema: reportSchema,
      handler: (input) => run(reportSchema, input, (p): Promise<CrCaseReportResults> => client.getCrCaseReport(p)),
    },
    {
      name: "post_crcase_report",
      description: "Form-encoded variant of get_crcase_report.",
      method: "POST",
      path: API_PATHS.crCaseReport,
      operationId: "postCrCaseReport",
      inputSchema: reportSchema,
      handler: (input) => run(reportSchema, input, (p): Promise<CrCaseReportResults> => client.postCrCaseReport(p)),
    },
    {
      name: "get_download",
      description: "Download the cases of a QID as a comma separated value file.",
      method: "GET",
      path: API_PATHS.download,
      operationId: "getDownload",
      inputSchema: downloadSchema,
      handler: (input) => run(downloadSchema, input, (p): Promise<string> => client.getDownload(p)),
    },
    {
      name: "post_download",
      description: "Form-encoded variant of get_download.",
      method: "POST",
      path: API_PATHS.download,
      operationId: "postDownload",
      inputSchema: downloadSchema,
      handler: (input) => run(downloadSchema, input, (p): Promise<string> => client.postDownload(p)),
    },
    {
      name: "get_facilities_from_case",
      description: "List the facility registry ids associated with a case number.",
      method: "GET",
      path: API_PATHS.facilitiesFromCase,
      operationId: "getFacilitiesFromCase",
      inputSchema: facilityIdSchema,
      handler: (input) =>
        run(facilityIdSchema, input, (p): Promise<RelatedResults> => client.getFacilitiesFromCase(p)),
    },
    {
      name: "post_facilities_from_case",
      description: "Form-encoded variant of get_facilities_from_case.",
      method: "POST",
      path: API_PATHS.facilitiesFromCase,
      operationId: "postFacilitiesFromCase",
      inputSchema: facilityIdSchema,
      handler: (input) =>
        run(facilityIdSchema, input, (p): Promise<RelatedResults> => client.postFacilitiesFromCase(p)),
    },
    {
      name: "get_map",
      description: "Return clustered or individual facility coordinates for a QID.",
      method: "GET",
      path: API_PATHS.map,
      operationId: "getMap",
      inputSchema: mapSchema,
      handler: (input) => run(mapSchema, input, (p): Promise<MapResults> => client.getMap(p)),
    },
    {
      name: "post_map",
      description: "Form-encoded variant of get_map.",
      method: "POST",
      path: API_PATHS.map,
      operationId: "postMap",
      inputSchema: mapSchema,
      handler: (input) => run(mapSchema, input, (p): Promise<MapResults> => client.postMap(p)),
    },
    {
      name: "get_qid",
      description: "Paginate, sort and column-select the results of a previous get_cases query.",
      method: "GET",
      path: API_PATHS.qid,
      operationId: "getQidResults",
      inputSchema: qidParamsSchema,
      handler: (input) => run(qidParamsSchema, input, (p): Promise<QidResults> => client.getQidResults(p)),
    },
    {
      name: "post_qid",
      description: "Form-encoded variant of get_qid.",
      method: "POST",
      path: API_PATHS.qid,
      operationId: "postQidResults",
      inputSchema: qidParamsSchema,
      handler: (input) => run(qidParamsSchema, input, (p): Promise<QidResults> => client.postQidResults(p)),
    },
    {
      name: "get_metadata",
      description: "Return the JSON object names and column ids usable with the qcolumns parameter.",
      method: "GET",
      path: API_PATHS.metadata,
      operationId: "getMetadata",
      inputSchema: metadataSchema,
      handler: (input) => run(metadataSchema, input, (p): Promise<MetadataResults> => client.getMetadata(p)),
    },
    {
      name: "post_metadata",
      description: "Form-encoded variant of metadata.",
      method: "POST",
      path: API_PATHS.metadata,
      operationId: "postMetadata",
      inputSchema: metadataSchema,
      handler: (input) => run(metadataSchema, input, (p): Promise<MetadataResults> => client.postMetadata(p)),
    },
    {
      name: "get_icis_law_sections",
      description: "Return the ICIS law section descriptions, optionally filtered by code or search term.",
      method: "GET",
      path: API_PATHS.icisLawSections,
      operationId: "getIcisLawSections",
      inputSchema: lawSectionSchema,
      handler: (input) =>
        run(lawSectionSchema, input, (p): Promise<LawSectionsResults> => client.getIcisLawSections(p)),
    },
    {
      name: "post_icis_law_sections",
      description: "Form-encoded variant of icis_law_sections.",
      method: "POST",
      path: API_PATHS.icisLawSections,
      operationId: "postIcisLawSections",
      inputSchema: lawSectionSchema,
      handler: (input) =>
        run(lawSectionSchema, input, (p): Promise<LawSectionsResults> => client.postIcisLawSections(p)),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

/** Strict empty schema for services without parameters. */
export const EMPTY_INPUT_SCHEMA = emptySchema;
