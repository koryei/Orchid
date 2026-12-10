import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type QueryParams } from "./client";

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

/** Semantic MCP server exposing every operation of the ECHO CWA services. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-epa.gov-cwa-2019.10.15-swagger";
const SERVER_VERSION = "2019.10.15";

const outputField = z
  .string()
  .min(1)
  .optional()
  .describe("Output format flag: JSON (default), JSONP or XML; CSV/GEOJSON where supported.");
const callbackField = z.string().min(1).optional().describe("JSONP callback function name.");
const qcolumnsField = z
  .string()
  .min(1)
  .optional()
  .describe("Comma-separated column IDs used to customize the service output.");
const searchTermField = z.string().min(1).optional().describe("Partial or complete search phrase.");
const searchCodeField = z.string().min(1).optional().describe("Partial or complete code value.");
const wbdLevelField = z
  .string()
  .regex(/^(4|6|8|10|12)$/)
  .optional()
  .describe("Number of digits of the HUC returned in ValueCode (even, 4-12).");

const lookupSchema = z
  .object({
    output: outputField,
    callback: callbackField,
    search_term: searchTermField,
    search_code: searchCodeField,
  })
  .strict();

const lawSectionsSchema = z
  .object({
    output: outputField,
    callback: callbackField,
    statute_code: z.string().min(1).optional().describe("ICIS statute code."),
    status_flag: z.string().min(1).optional().describe("Status flag filter."),
    search_term: searchTermField,
    search_code: searchCodeField,
    sort_order: z.number().int().optional().describe("Sort order for the returned rows."),
  })
  .strict();

const wbdCodeSchema = z
  .object({
    wbd_code: z.string().min(1).optional().describe("Two-digit watershed code (HUC)."),
    wbd_level: wbdLevelField,
    output: outputField,
    callback: callbackField,
  })
  .strict();

const wbdNameSchema = z
  .object({
    wbd_name: z.string().min(1).describe("Watershed name filter."),
    wbd_level: wbdLevelField,
    output: outputField,
    callback: callbackField,
  })
  .strict();

const metadataSchema = z.object({ output: outputField, callback: callbackField }).strict();

const qidSchema = z
  .object({
    qid: z.string().min(1).describe("Query ID from a previous get_facilities query."),
    pageno: z.number().int().min(1).optional().describe("Page number to display."),
    newsort: z.number().int().optional().describe("Output sort column number."),
    descending: z.enum(["Y", "N"]).optional().describe("Sort descending when Y."),
    callback: callbackField,
    qcolumns: qcolumnsField,
    output: outputField,
  })
  .strict();

const downloadSchema = z
  .object({
    qid: z.string().min(1).describe("Query ID from a previous get_facilities query."),
    qcolumns: qcolumnsField,
    p_pretty_print: z.number().int().optional().describe("Pretty print GeoJSON output (costly)."),
    output: outputField,
  })
  .strict();

const infoClustersSchema = z
  .object({
    p_qid: z.string().min(1).describe("Query ID from a clustered get_facility_info query."),
    p_pretty_print: z.number().int().optional().describe("Pretty print GeoJSON output (costly)."),
    output: outputField,
  })
  .strict();

const mapSchema = z
  .object({
    qid: z.string().min(1).describe("Query ID from a previous get_facilities query."),
    p_id: z.string().min(1).describe("Nine-character NPDES facility identifier."),
    tablelist: z.enum(["Y", "N"]).optional().describe("Display the first page of facility results."),
    c1_lat: z.number().optional().describe("Latitude of the 1st bounding box corner."),
    c1_long: z.number().optional().describe("Longitude of the 1st bounding box corner."),
    c2_lat: z.number().optional().describe("Latitude of the 2nd bounding box corner."),
    c2_long: z.number().optional().describe("Longitude of the 2nd bounding box corner."),
    callback: callbackField,
    output: outputField,
  })
  .strict();

const geojsonSchema = z
  .object({
    qid: z.string().min(1).describe("Query ID from a previous get_facilities query."),
    newsort: z.number().int().optional().describe("Output sort column number."),
    descending: z.enum(["Y", "N"]).optional().describe("Sort descending when Y."),
    callback: callbackField,
    qcolumns: qcolumnsField,
    p_pretty_print: z.number().int().optional().describe("Pretty print GeoJSON output (costly)."),
    output: outputField,
  })
  .strict();

const facilitiesSchema = z
  .object({
    output: outputField,
    callback: callbackField,
    qcolumns: qcolumnsField,
    queryset: z.number().int().min(0).max(70_000).optional().describe("Query limiter (max 70,000)."),
    responseset: z.number().int().min(0).max(1_000).optional().describe("Response set limiter (max 1,000)."),
    p_fn: z.string().optional().describe("Facility name filter."),
    p_fntype: z.enum(["ALL", "CONTAINS", "EXACT", "BEGINS"]).optional().describe("Facility name match mode."),
    p_st: z.string().optional().describe("State postal abbreviations, comma-delimited."),
    p_co: z.string().optional().describe("County name (used with p_st)."),
    p_ct: z.string().optional().describe("City name."),
    p_zip: z.string().optional().describe("5-digit ZIP codes, comma-delimited."),
    p_frs: z.string().optional().describe("12-digit Facility Registry Service ID."),
    p_reg: z
      .enum(["01", "02", "03", "04", "05", "06", "07", "08", "09", "10"])
      .optional()
      .describe("EPA region."),
    p_sic: z.string().optional().describe("4-digit SIC code."),
    p_ncs: z.string().optional().describe("NAICS code prefix (2-6 digits)."),
    p_med: z.enum(["A", "M", "R", "S", "ALL"]).optional().describe("Media filter."),
    p_act: z.string().optional().describe("Active permits flag (Y/N)."),
    p_maj: z.enum(["Y", "N"]).optional().describe("Major facility flag."),
    p_ico: z.enum(["Y", "N"]).optional().describe("Indian country flag."),
    p_qs: z.string().optional().describe("Quick search: city, state and/or zip."),
    p_pid: z.string().optional().describe("Nine-digit permit IDs, comma-delimited."),
    p_ptype: z.string().optional().describe("Permit type codes, comma-delimited."),
    p_pstat: z.string().optional().describe("Permit status codes, comma-delimited."),
    p_huc: z.string().optional().describe("2-, 4-, 6- or 8-character watershed code."),
    p_wbd: z.string().optional().describe("2- to 12-character watershed code."),
    p_vio_last_year: z.enum(["Y", "N"]).optional().describe("Violation in the last year flag."),
    p_bio_vio_last_year: z.enum(["Y", "N"]).optional().describe("Biosolids violation in the last year flag."),
    p_lat: z.number().optional().describe("Latitude in decimal degrees."),
    p_long: z.number().optional().describe("Longitude in decimal degrees."),
    p_radius: z.number().min(0).max(100).optional().describe("Spatial search radius in miles (max 100)."),
    xmin: z.number().optional().describe("Minimum longitude of the bounding box."),
    ymin: z.number().optional().describe("Minimum latitude of the bounding box."),
    xmax: z.number().optional().describe("Maximum longitude of the bounding box."),
    ymax: z.number().optional().describe("Maximum latitude of the bounding box."),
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolDef<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: "GET" | "POST";
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
}

function bind<Schema extends z.ZodTypeAny>(client: OrchidClient, def: ToolDef<Schema>): McpTool<Schema> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input) =>
      run(def.schema, input, (parsed) => client.invoke(def.method, def.path, parsed as QueryParams)),
  };
}

function tools(client: OrchidClient, defs: readonly ToolDef<z.ZodTypeAny>[]): readonly McpTool[] {
  return defs.map((def) => bind(client, def));
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    ...tools(client, [
      {
        name: "get_download",
        description: "Download facility data as CSV or GeoJSON for a query ID (GET).",
        method: "GET",
        path: "/cwa_rest_services.get_download",
        operationId: "getDownload",
        schema: downloadSchema,
      },
      {
        name: "post_download",
        description: "Download facility data as CSV or GeoJSON for a query ID (POST form).",
        method: "POST",
        path: "/cwa_rest_services.get_download",
        operationId: "postDownload",
        schema: downloadSchema,
      },
      {
        name: "get_facilities",
        description: "Validate search parameters and return summary statistics plus a query ID (GET).",
        method: "GET",
        path: "/cwa_rest_services.get_facilities",
        operationId: "getFacilities",
        schema: facilitiesSchema,
      },
      {
        name: "post_facilities",
        description: "Validate search parameters and return summary statistics plus a query ID (POST form).",
        method: "POST",
        path: "/cwa_rest_services.get_facilities",
        operationId: "postFacilities",
        schema: facilitiesSchema,
      },
      {
        name: "get_facility_info",
        description: "Return an array of facilities or clusters matching the search criteria (GET).",
        method: "GET",
        path: "/cwa_rest_services.get_facility_info",
        operationId: "getFacilityInfo",
        schema: facilitiesSchema,
      },
      {
        name: "post_facility_info",
        description: "Return an array of facilities or clusters matching the search criteria (POST form).",
        method: "POST",
        path: "/cwa_rest_services.get_facility_info",
        operationId: "postFacilityInfo",
        schema: facilitiesSchema,
      },
      {
        name: "get_geojson",
        description: "Return GeoJSON of the facilities matching a query ID (GET).",
        method: "GET",
        path: "/cwa_rest_services.get_geojson",
        operationId: "getGeojson",
        schema: geojsonSchema,
      },
      {
        name: "post_geojson",
        description: "Return GeoJSON of the facilities matching a query ID (POST form).",
        method: "POST",
        path: "/cwa_rest_services.get_geojson",
        operationId: "postGeojson",
        schema: geojsonSchema,
      },
      {
        name: "get_info_clusters",
        description: "Download clustered facility information as CSV or GeoJSON (GET).",
        method: "GET",
        path: "/cwa_rest_services.get_info_clusters",
        operationId: "getInfoClusters",
        schema: infoClustersSchema,
      },
      {
        name: "post_info_clusters",
        description: "Download clustered facility information as CSV or GeoJSON (POST form).",
        method: "POST",
        path: "/cwa_rest_services.get_info_clusters",
        operationId: "postInfoClusters",
        schema: infoClustersSchema,
      },
      {
        name: "get_map",
        description: "Return clustered or individual facility map coordinates for a query ID (GET).",
        method: "GET",
        path: "/cwa_rest_services.get_map",
        operationId: "getMap",
        schema: mapSchema,
      },
      {
        name: "post_map",
        description: "Return clustered or individual facility map coordinates for a query ID (POST form).",
        method: "POST",
        path: "/cwa_rest_services.get_map",
        operationId: "postMap",
        schema: mapSchema,
      },
      {
        name: "get_qid",
        description: "Return a page of facility results for a query ID with sorting and paging (GET).",
        method: "GET",
        path: "/cwa_rest_services.get_qid",
        operationId: "getQid",
        schema: qidSchema,
      },
      {
        name: "post_qid",
        description: "Return a page of facility results for a query ID with sorting and paging (POST form).",
        method: "POST",
        path: "/cwa_rest_services.get_qid",
        operationId: "postQid",
        schema: qidSchema,
      },
      {
        name: "get_metadata",
        description: "Return JSON object names and column IDs usable with the qcolumns parameter (GET).",
        method: "GET",
        path: "/cwa_rest_services.metadata",
        operationId: "getMetadata",
        schema: metadataSchema,
      },
      {
        name: "post_metadata",
        description: "Return JSON object names and column IDs usable with the qcolumns parameter (POST form).",
        method: "POST",
        path: "/cwa_rest_services.metadata",
        operationId: "postMetadata",
        schema: metadataSchema,
      },
    ]),
    ...tools(client, [
      {
        name: "get_bp_tribes",
        description: "Look up EPA standard Indian Tribes and Native Alaskan Villages (GET).",
        method: "GET",
        path: "/rest_lookups.bp_tribes",
        operationId: "getBpTribes",
        schema: lookupSchema,
      },
      {
        name: "post_bp_tribes",
        description: "Look up EPA standard Indian Tribes and Native Alaskan Villages (POST form).",
        method: "POST",
        path: "/rest_lookups.bp_tribes",
        operationId: "postBpTribes",
        schema: lookupSchema,
      },
      {
        name: "get_cwa_parameters",
        description: "Look up Clean Water Act parameter codes and descriptions (GET).",
        method: "GET",
        path: "/rest_lookups.cwa_parameters",
        operationId: "getCwaParameters",
        schema: lookupSchema,
      },
      {
        name: "post_cwa_parameters",
        description: "Look up Clean Water Act parameter codes and descriptions (POST form).",
        method: "POST",
        path: "/rest_lookups.cwa_parameters",
        operationId: "postCwaParameters",
        schema: lookupSchema,
      },
      {
        name: "get_cwa_pollutants",
        description: "Look up Clean Water Act pollutants by name (GET).",
        method: "GET",
        path: "/rest_lookups.cwa_pollutants",
        operationId: "getCwaPollutants",
        schema: lookupSchema,
      },
      {
        name: "post_cwa_pollutants",
        description: "Look up Clean Water Act pollutants by name (POST form).",
        method: "POST",
        path: "/rest_lookups.cwa_pollutants",
        operationId: "postCwaPollutants",
        schema: lookupSchema,
      },
      {
        name: "get_federal_agencies",
        description: "Look up federal agency codes and descriptions (GET).",
        method: "GET",
        path: "/rest_lookups.federal_agencies",
        operationId: "getFederalAgencies",
        schema: lookupSchema,
      },
      {
        name: "post_federal_agencies",
        description: "Look up federal agency codes and descriptions (POST form).",
        method: "POST",
        path: "/rest_lookups.federal_agencies",
        operationId: "postFederalAgencies",
        schema: lookupSchema,
      },
      {
        name: "get_icis_inspection_types",
        description: "Look up ICIS NPDES compliance monitoring type codes (GET).",
        method: "GET",
        path: "/rest_lookups.icis_inspection_types",
        operationId: "getIcisInspectionTypes",
        schema: lookupSchema,
      },
      {
        name: "post_icis_inspection_types",
        description: "Look up ICIS NPDES compliance monitoring type codes (POST form).",
        method: "POST",
        path: "/rest_lookups.icis_inspection_types",
        operationId: "postIcisInspectionTypes",
        schema: lookupSchema,
      },
      {
        name: "get_icis_law_sections",
        description: "Look up ICIS NPDES law section descriptions (GET).",
        method: "GET",
        path: "/rest_lookups.icis_law_sections",
        operationId: "getIcisLawSections",
        schema: lawSectionsSchema,
      },
      {
        name: "post_icis_law_sections",
        description: "Look up ICIS NPDES law section descriptions (POST form).",
        method: "POST",
        path: "/rest_lookups.icis_law_sections",
        operationId: "postIcisLawSections",
        schema: lawSectionsSchema,
      },
      {
        name: "get_naics_codes",
        description: "Look up NAICS codes and descriptions (GET).",
        method: "GET",
        path: "/rest_lookups.naics_codes",
        operationId: "getNaicsCodes",
        schema: lookupSchema,
      },
      {
        name: "post_naics_codes",
        description: "Look up NAICS codes and descriptions (POST form).",
        method: "POST",
        path: "/rest_lookups.naics_codes",
        operationId: "postNaicsCodes",
        schema: lookupSchema,
      },
      {
        name: "get_npdes_parameters",
        description: "Look up ICIS NPDES limit parameter codes and names (GET).",
        method: "GET",
        path: "/rest_lookups.npdes_parameters",
        operationId: "getNpdesParameters",
        schema: lookupSchema,
      },
      {
        name: "post_npdes_parameters",
        description: "Look up ICIS NPDES limit parameter codes and names (POST form).",
        method: "POST",
        path: "/rest_lookups.npdes_parameters",
        operationId: "postNpdesParameters",
        schema: lookupSchema,
      },
      {
        name: "get_wbd_code_lu",
        description: "Look up Watershed Boundary Dataset names by HUC code and level (GET).",
        method: "GET",
        path: "/rest_lookups.wbd_code_lu",
        operationId: "getWbdCodeLu",
        schema: wbdCodeSchema,
      },
      {
        name: "post_wbd_code_lu",
        description: "Look up Watershed Boundary Dataset names by HUC code and level (POST form).",
        method: "POST",
        path: "/rest_lookups.wbd_code_lu",
        operationId: "postWbdCodeLu",
        schema: wbdCodeSchema,
      },
      {
        name: "get_wbd_name_lu",
        description: "Look up Watershed Boundary Dataset HUC codes by watershed name and level (GET).",
        method: "GET",
        path: "/rest_lookups.wbd_name_lu",
        operationId: "getWbdNameLu",
        schema: wbdNameSchema,
      },
      {
        name: "post_wbd_name_lu",
        description: "Look up Watershed Boundary Dataset HUC codes by watershed name and level (POST form).",
        method: "POST",
        path: "/rest_lookups.wbd_name_lu",
        operationId: "postWbdNameLu",
        schema: wbdNameSchema,
      },
    ]),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const catalogue = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools: catalogue,
    listTools: () =>
      catalogue.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = catalogue.find((entry) => entry.name === name);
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
