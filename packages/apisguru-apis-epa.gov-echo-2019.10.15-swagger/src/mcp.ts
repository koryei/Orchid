import { z } from "zod";
import { ApiError, EchoClient, type ClientOptions, type EchoPayload } from "./client";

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

/** Semantic MCP server exposing every operation of the EPA ECHO API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-epa.gov-echo-2019.10.15-swagger";
const SERVER_VERSION = "2019.10.15";

const outputSchema = z.string().max(64).describe("Output format keyword");
const qidSchema = z.string().min(1).max(64).describe("Query ID from a previous search");
const qcolumnsSchema = z.string().max(4000).describe("Comma-separated output column IDs");
const callbackSchema = z.string().max(128).describe("JSONP callback function name");
const prettyPrintSchema = z.number().int().min(0).max(1).describe("Pretty-print GeoJSON output");
const newsortSchema = z.number().int().min(1).describe("Output sort column number");
const descendingSchema = z.enum(["Y", "N"]).describe("Y for descending sort, N for ascending");
const responsesetSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Records per page, max 1000");
const querysetSchema = z.number().int().min(1).max(70000).describe("Record limit, max 70000");

const downloadSchema = z
  .object({
    output: outputSchema.optional(),
    qid: qidSchema.optional(),
    qcolumns: qcolumnsSchema.optional(),
    p_pretty_print: prettyPrintSchema.optional(),
  })
  .strict();

const facilitiesSchema = z
  .object({
    output: z.enum(["JSONP", "JSON", "XML"]).optional(),
    p_fn: z.string().max(512).optional().describe("Facility name filter"),
    p_sa: z.string().max(512).optional().describe("Facility street address"),
    p_ct: z.string().max(128).optional().describe("Facility city"),
    p_co: z.string().max(128).optional().describe("Facility county"),
    p_fips: z.string().regex(/^\d{5}$/).optional().describe("5-character FIPS code"),
    p_st: z.string().max(128).optional().describe("State postal abbreviations"),
    p_zip: z.string().max(512).optional().describe("5-digit ZIP codes"),
    p_frs: z.string().max(32).optional().describe("12-digit FRS registry ID"),
    p_reg: z.enum(["01", "02", "03", "04", "05", "06", "07", "08", "09", "10"]).optional(),
    p_sic: z.string().max(8).optional().describe("4-digit SIC code"),
    p_ncs: z.string().max(8).optional().describe("NAICS code prefix"),
    p_pen: z.string().max(16).optional().describe("Last penalty date qualifier"),
    p_c1lat: z.number().optional().describe("Bounding box corner 1 latitude"),
    p_c1lon: z.number().optional().describe("Bounding box corner 1 longitude"),
    p_c2lat: z.number().optional().describe("Bounding box corner 2 latitude"),
    p_c2lon: z.number().optional().describe("Bounding box corner 2 longitude"),
    p_usmex: z.enum(["Y", "N"]).optional().describe("US-Mexico border flag"),
    p_maj: z.enum(["Y", "N"]).optional().describe("Major facility flag"),
    p_fea: z.enum(["W", "N"]).optional().describe("Formal enforcement action date range"),
    p_feay: z.number().int().min(1).max(5).optional().describe("FEA year range"),
    p_iea: z.enum(["W", "N"]).optional().describe("Informal enforcement action date range"),
    p_ieay: z.number().int().min(1).max(5).optional().describe("IEA year range"),
    p_med: z
      .enum(["A", "C", "E", "G", "M", "R", "S", "T", "TSCA", "W", "ALL"])
      .optional()
      .describe("Media filter"),
    p_ysl: z.enum(["W", "N", "NV"]).optional().describe("Last inspection date range"),
    p_ysly: z.number().int().min(1).max(5).optional().describe("Years since last inspection"),
    p_qs: z.string().max(256).optional().describe("Quick search on city, state or ZIP"),
    p_sfs: z.string().max(256).optional().describe("Single facility search filter"),
    p_tribeid: z.number().int().optional().describe("Tribe numeric code"),
    p_tribename: z.string().max(256).optional().describe("Tribe name"),
    p_tribedist: z.number().min(0).max(25).optional().describe("Miles from tribal land"),
    p_lat: z.number().min(-90).max(90).optional().describe("Latitude in decimal degrees"),
    p_long: z.number().min(-180).max(180).optional().describe("Longitude in decimal degrees"),
    p_radius: z.number().min(0).max(100).optional().describe("Spatial search radius in miles"),
    p_agoo: z.enum(["AND", "OR"]).optional().describe("Owner/operator and agency combinator"),
    p_neiu: z.string().max(64).optional(),
    queryset: querysetSchema.optional(),
    responseset: responsesetSchema.optional(),
    tablelist: z.enum(["Y", "N"]).optional().describe("Display the first page of results"),
    maplist: z.enum(["Y", "N"]).optional().describe("Return mappable coordinates"),
    summarylist: z.enum(["Y", "N"]).optional().describe("Return summary statistics"),
    callback: callbackSchema.optional(),
    qcolumns: qcolumnsSchema.optional(),
  })
  .strict();

const facilityInfoSchema = z
  .object({
    output: outputSchema.optional(),
    p_fn: z.string().max(512).optional().describe("Facility name filter"),
    p_st: z.string().max(128).optional().describe("State postal abbreviations"),
    p_zip: z.string().max(512).optional().describe("5-digit ZIP codes"),
    p_frs: z.string().max(32).optional().describe("12-digit FRS registry ID"),
    p_reg: z.enum(["01", "02", "03", "04", "05", "06", "07", "08", "09", "10"]).optional(),
    p_maj: z.enum(["Y", "N"]).optional().describe("Major facility flag"),
    p_med: z
      .enum(["A", "C", "E", "G", "M", "R", "S", "T", "TSCA", "W", "ALL"])
      .optional()
      .describe("Media filter"),
    xmin: z.number().optional().describe("Minimum longitude"),
    ymin: z.number().optional().describe("Minimum latitude"),
    xmax: z.number().optional().describe("Maximum longitude"),
    ymax: z.number().optional().describe("Maximum latitude"),
    p_lat: z.number().min(-90).max(90).optional().describe("Latitude in decimal degrees"),
    p_long: z.number().min(-180).max(180).optional().describe("Longitude in decimal degrees"),
    p_radius: z.number().min(0).max(100).optional().describe("Spatial search radius in miles"),
    responseset: responsesetSchema.optional(),
    callback: callbackSchema.optional(),
    qcolumns: qcolumnsSchema.optional(),
    p_pretty_print: prettyPrintSchema.optional(),
  })
  .strict();

const geojsonSchema = z
  .object({
    output: outputSchema.optional(),
    qid: qidSchema.optional(),
    callback: callbackSchema.optional(),
    newsort: newsortSchema.optional(),
    descending: descendingSchema.optional(),
    qcolumns: qcolumnsSchema.optional(),
    p_pretty_print: prettyPrintSchema.optional(),
  })
  .strict();

const infoClustersSchema = z
  .object({
    output: outputSchema.optional(),
    p_qid: z.string().min(1).max(64).describe("Query ID of a clustered search"),
    p_pretty_print: prettyPrintSchema.optional(),
  })
  .strict();

const mapSchema = z
  .object({
    output: z.enum(["JSONP", "JSON", "XML"]).optional(),
    qid: qidSchema.optional(),
    callback: callbackSchema.optional(),
    tablelist: z.enum(["Y", "N"]).optional().describe("Display the first page of results"),
    c1_lat: z.number().min(-90).max(90).optional().describe("Bounding box corner 1 latitude"),
    c1_long: z.number().min(-180).max(180).optional().describe("Bounding box corner 1 longitude"),
    c2_lat: z.number().min(-90).max(90).optional().describe("Bounding box corner 2 latitude"),
    c2_long: z.number().min(-180).max(180).optional().describe("Bounding box corner 2 longitude"),
    p_id: z.string().min(1).max(64).describe("Identifier for the service"),
  })
  .strict();

const qidResultSchema = z
  .object({
    output: z.enum(["JSONP", "JSON", "XML"]).optional(),
    qid: qidSchema.optional(),
    pageno: z.number().int().min(1).optional().describe("Page number to display"),
    callback: callbackSchema.optional(),
    newsort: newsortSchema.optional(),
    descending: descendingSchema.optional(),
    qcolumns: qcolumnsSchema.optional(),
  })
  .strict();

const metadataSchema = z
  .object({
    output: z.enum(["JSONP", "JSON", "XML"]).optional(),
    callback: callbackSchema.optional(),
  })
  .strict();

function textResult(data: EchoPayload): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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

/** A tool definition without the bound handler, used to build both variants. */
interface ToolDescriptor<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
}

function bindHandler<Schema extends z.ZodTypeAny>(
  descriptor: ToolDescriptor<Schema>,
  execute: (parsed: z.infer<Schema>) => Promise<EchoPayload>
): McpTool<Schema> {
  return {
    name: descriptor.name,
    description: descriptor.description,
    method: descriptor.method,
    path: descriptor.path,
    operationId: descriptor.operationId,
    inputSchema: descriptor.inputSchema,
    handler: (input: unknown) => run(descriptor.inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: EchoClient): readonly McpTool[] {
  const download: ToolDescriptor<typeof downloadSchema> = {
    name: "get_download",
    description:
      "Based on the QID obtained from a get_facilities or get_facility_info query, return a CSV file or GeoJSON feature collection of the facilities found (GET /echo_rest_services.get_download).",
    method: "GET",
    path: "/echo_rest_services.get_download",
    operationId: "get_echo_rest_services_get_download",
    inputSchema: downloadSchema,
  };
  const downloadPost: ToolDescriptor<typeof downloadSchema> = {
    ...download,
    name: "post_download",
    description:
      "Form-encoded variant of get_download: return a CSV file or GeoJSON feature collection for a query ID (POST /echo_rest_services.get_download).",
    method: "POST",
    operationId: "post_echo_rest_services_get_download",
  };
  const facilities: ToolDescriptor<typeof facilitiesSchema> = {
    name: "get_facilities",
    description:
      "Validate query search parameters and return summary statistics plus a query identifier (QID) for pagination with get_qid, get_map and get_download (GET /echo_rest_services.get_facilities).",
    method: "GET",
    path: "/echo_rest_services.get_facilities",
    operationId: "get_echo_rest_services_get_facilities",
    inputSchema: facilitiesSchema,
  };
  const facilitiesPost: ToolDescriptor<typeof facilitiesSchema> = {
    ...facilities,
    name: "post_facilities",
    description:
      "Form-encoded variant of get_facilities: validate search parameters and return summary statistics plus a QID (POST /echo_rest_services.get_facilities).",
    method: "POST",
    operationId: "post_echo_rest_services_get_facilities",
  };
  const facilityInfo: ToolDescriptor<typeof facilityInfoSchema> = {
    name: "get_facility_info",
    description:
      "Return either an array of facilities or an array of state, county or ZIP clusters with summary statistics that meet the search criteria, self-contained without a QID (GET /echo_rest_services.get_facility_info).",
    method: "GET",
    path: "/echo_rest_services.get_facility_info",
    operationId: "get_echo_rest_services_get_facility_info",
    inputSchema: facilityInfoSchema,
  };
  const facilityInfoPost: ToolDescriptor<typeof facilityInfoSchema> = {
    ...facilityInfo,
    name: "post_facility_info",
    description:
      "Form-encoded variant of get_facility_info: return facilities or clusters with summary statistics (POST /echo_rest_services.get_facility_info).",
    method: "POST",
    operationId: "post_echo_rest_services_get_facility_info",
  };
  const geojson: ToolDescriptor<typeof geojsonSchema> = {
    name: "get_geojson",
    description:
      "Based on the QID obtained from a get_facilities or get_facility_info query, return a GeoJSON feature collection of the facilities found (GET /echo_rest_services.get_geojson).",
    method: "GET",
    path: "/echo_rest_services.get_geojson",
    operationId: "get_echo_rest_services_get_geojson",
    inputSchema: geojsonSchema,
  };
  const geojsonPost: ToolDescriptor<typeof geojsonSchema> = {
    ...geojson,
    name: "post_geojson",
    description:
      "Form-encoded variant of get_geojson: return a GeoJSON feature collection for a query ID (POST /echo_rest_services.get_geojson).",
    method: "POST",
    operationId: "post_echo_rest_services_get_geojson",
  };
  const infoClusters: ToolDescriptor<typeof infoClustersSchema> = {
    name: "get_info_clusters",
    description:
      "Based on the QID obtained from a clustered get_facility_info query, download cluster facility information as a CSV or GeoJSON file (GET /echo_rest_services.get_info_clusters).",
    method: "GET",
    path: "/echo_rest_services.get_info_clusters",
    operationId: "get_echo_rest_services_get_info_clusters",
    inputSchema: infoClustersSchema,
  };
  const infoClustersPost: ToolDescriptor<typeof infoClustersSchema> = {
    ...infoClusters,
    name: "post_info_clusters",
    description:
      "Form-encoded variant of get_info_clusters: download cluster facility information for a clustered query ID (POST /echo_rest_services.get_info_clusters).",
    method: "POST",
    operationId: "post_echo_rest_services_get_info_clusters",
  };
  const map: ToolDescriptor<typeof mapSchema> = {
    name: "get_map",
    description:
      "Display facility coordinates and facility clusters related to a get_facilities query, automatically clustered at state, county and ZIP level with a maximum of 500 coordinates (GET /echo_rest_services.get_map).",
    method: "GET",
    path: "/echo_rest_services.get_map",
    operationId: "get_echo_rest_services_get_map",
    inputSchema: mapSchema,
  };
  const mapPost: ToolDescriptor<typeof mapSchema> = {
    ...map,
    name: "post_map",
    description:
      "Form-encoded variant of get_map: display facility coordinates and clusters for a query ID (POST /echo_rest_services.get_map).",
    method: "POST",
    operationId: "post_echo_rest_services_get_map",
  };
  const qid: ToolDescriptor<typeof qidResultSchema> = {
    name: "get_qid",
    description:
      "Pass a query ID from a get_facilities query to page through matching facilities, select columns and sort the output (GET /echo_rest_services.get_qid).",
    method: "GET",
    path: "/echo_rest_services.get_qid",
    operationId: "get_echo_rest_services_get_qid",
    inputSchema: qidResultSchema,
  };
  const qidPost: ToolDescriptor<typeof qidResultSchema> = {
    ...qid,
    name: "post_qid",
    description:
      "Form-encoded variant of get_qid: page through, select and sort the facilities of a query ID (POST /echo_rest_services.get_qid).",
    method: "POST",
    operationId: "post_echo_rest_services_get_qid",
  };
  const metadata: ToolDescriptor<typeof metadataSchema> = {
    name: "get_metadata",
    description:
      "Return the JSON object names and column IDs usable with the qcolumns parameter of get_qid, get_facility_info and other service endpoints (GET /echo_rest_services.metadata).",
    method: "GET",
    path: "/echo_rest_services.metadata",
    operationId: "get_echo_rest_services_metadata",
    inputSchema: metadataSchema,
  };
  const metadataPost: ToolDescriptor<typeof metadataSchema> = {
    ...metadata,
    name: "post_metadata",
    description:
      "Form-encoded variant of metadata: return object names and column IDs for qcolumns (POST /echo_rest_services.metadata).",
    method: "POST",
    operationId: "post_echo_rest_services_metadata",
  };

  return [
    bindHandler(download, (p) => client.getDownload(p)),
    bindHandler(downloadPost, (p) => client.postDownload(p)),
    bindHandler(facilities, (p) => client.getFacilities(p)),
    bindHandler(facilitiesPost, (p) => client.postFacilities(p)),
    bindHandler(facilityInfo, (p) => client.getFacilityInfo(p)),
    bindHandler(facilityInfoPost, (p) => client.postFacilityInfo(p)),
    bindHandler(geojson, (p) => client.getGeoJson(p)),
    bindHandler(geojsonPost, (p) => client.postGeoJson(p)),
    bindHandler(infoClusters, (p) => client.getInfoClusters(p)),
    bindHandler(infoClustersPost, (p) => client.postInfoClusters(p)),
    bindHandler(map, (p) => client.getMap(p)),
    bindHandler(mapPost, (p) => client.postMap(p)),
    bindHandler(qid, (p) => client.getQid(p)),
    bindHandler(qidPost, (p) => client.postQid(p)),
    bindHandler(metadata, (p) => client.getMetadata(p)),
    bindHandler(metadataPost, (p) => client.postMetadata(p)),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: EchoClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new EchoClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new EchoClient());

export type { ClientOptions };
