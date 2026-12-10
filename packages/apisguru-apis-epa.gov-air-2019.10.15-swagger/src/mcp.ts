import { z } from "zod";
import { AIR_PATHS, AirClient, ApiError, type QueryValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Clean Air Act API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-epa.gov-air-2019.10.15-swagger";
const SERVER_VERSION = "0.0.1";

/**
 * Expand a space-separated parameter list into optional Zod fields.
 * Keeps the schema strict while covering every documented ECHO parameter.
 */
function optionalFields(names: string, kind: "string" | "number"): Record<string, z.ZodOptional<z.ZodString | z.ZodNumber>> {
  const out: Record<string, z.ZodOptional<z.ZodString | z.ZodNumber>> = {};
  for (const name of names.split(/\s+/).filter(Boolean)) {
    out[name] = kind === "string" ? z.string().optional() : z.number().optional();
  }
  return out;
}

const STRING_PARAMS = [
  "output",
  "qcolumns",
  "callback",
  "descending",
  "tablelist",
  "summarylist",
  "maplist",
  "p_fn",
  "p_sa",
  "p_sa1",
  "p_ct",
  "p_co",
  "p_fips",
  "p_st",
  "p_zip",
  "p_lcon",
  "p_frs",
  "p_reg",
  "p_sic",
  "p_ncs",
  "p_pen",
  "p_opst",
  "p_usmex",
  "p_sic2",
  "p_sic4",
  "p_fa",
  "p_act",
  "p_maj",
  "p_mact",
  "p_nsps",
  "p_nspsm",
  "p_prog",
  "p_fea",
  "p_feaa",
  "p_iea",
  "p_ieaa",
  "p_qiv",
  "p_naa",
  "p_impw",
  "p_trep",
  "p_tri_cat",
  "p_tri_amt",
  "p_tri_pol",
  "p_ghg_cat",
  "p_ghg_amt",
  "p_ghg_yr",
  "p_nei_pol",
  "p_nei_amt",
  "p_nei_yr",
  "p_nei_cat",
  "p_pm",
  "p_pd",
  "p_ico",
  "p_huc",
  "p_wbd",
  "p_pid",
  "p_med",
  "p_ysl",
  "p_ysla",
  "p_stsl",
  "p_stsla",
  "p_stres",
  "p_sttyp",
  "p_qs",
  "p_sfs",
  "p_tribename",
  "p_owop",
  "p_agoo",
  "p_idt1",
  "p_idt2",
  "p_stdt1",
  "p_stdt2",
  "p_pityp",
  "p_cifdi",
  "p_pfead1",
  "p_pfead2",
  "p_pfeat",
  "p_psncq",
  "p_pctrack",
  "p_swpa",
  "p_des",
  "p_fntype",
  "p_hpvmth",
  "p_recvio",
  "p_pollvio",
  "p_ar",
  "p_tri_yr",
  "p_pidall",
  "p_fac_ico",
  "p_icoo",
  "p_fac_icos",
  "p_ejscreen",
  "p_limit_addr",
  "p_decouple",
  "p_ejscreen_over80cnt",
].join(" ");

const NUMBER_PARAMS = [
  "p_qnc",
  "p_c1lat",
  "p_c1lon",
  "p_c2lat",
  "p_c2lon",
  "p_tri_any_amt",
  "p_ghg_any_amt",
  "p_nei_any_amt",
  "p_tribeid",
  "p_tribedist",
  "p_lat",
  "p_long",
  "p_radius",
  "queryset",
  "responseset",
  "p_feay",
  "p_ieay",
  "p_ysly",
  "p_stsly",
  "xmin",
  "ymin",
  "xmax",
  "ymax",
  "p_pretty_print",
  "newsort",
  "pageno",
  "c1_lat",
  "c1_long",
  "c2_lat",
  "c2_long",
].join(" ");

const commonFields = {
  ...optionalFields("output qcolumns callback descending tablelist summarylist maplist", "string"),
  ...optionalFields("newsort pageno p_pretty_print queryset responseset", "number"),
};

const searchFields = {
  ...commonFields,
  ...optionalFields(STRING_PARAMS, "string"),
  ...optionalFields(NUMBER_PARAMS, "number"),
};

const qidSchema = z
  .object({
    qid: z.string().min(1).describe("Query ID from a previous get_facilities or get_facility_info query"),
    ...commonFields,
  })
  .strict();

const searchSchema = z.object(searchFields).strict();

const clusterSchema = z
  .object({
    p_qid: z.string().min(1).describe("Query ID from a clustered get_facility_info query"),
    ...commonFields,
  })
  .strict();

const mapSchema = z
  .object({
    qid: z.string().min(1).describe("Query ID from a previous get_facilities query"),
    p_id: z.string().min(1).describe("Map service identifier"),
    ...commonFields,
    ...optionalFields("c1_lat c1_long c2_lat c2_long", "number"),
  })
  .strict();

const metadataSchema = z
  .object({
    ...optionalFields("output callback", "string"),
  })
  .strict();

/** Copy JSON-safe primitive values into a query/form parameter record. */
function toParams(input: object): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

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

async function run<S extends z.ZodTypeAny, Out>(
  schema: S,
  input: unknown,
  execute: (parsed: z.output<S>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ToolDef<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: "GET" | "POST";
  readonly path: string;
  readonly operationId: string;
  readonly schema: S;
  readonly call: (client: AirClient, input: z.output<S>) => Promise<unknown>;
}

const TOOL_DEFS: readonly ToolDef<z.ZodTypeAny>[] = [
  {
    name: "get_download",
    description: "Download facility results for a query ID as CSV or GeoJSON (GET).",
    method: "GET",
    path: AIR_PATHS.download,
    operationId: "getDownload",
    schema: qidSchema,
    call: (client, input) => client.getDownload({ ...toParams(input), qid: String(input.qid) }),
  },
  {
    name: "post_download",
    description: "Download facility results for a query ID as CSV or GeoJSON (POST).",
    method: "POST",
    path: AIR_PATHS.download,
    operationId: "postDownload",
    schema: qidSchema,
    call: (client, input) => client.postDownload({ ...toParams(input), qid: String(input.qid) }),
  },
  {
    name: "get_facilities",
    description: "Run a Clean Air Act facility search and return summary statistics plus a query ID (GET).",
    method: "GET",
    path: AIR_PATHS.facilities,
    operationId: "getFacilities",
    schema: searchSchema,
    call: (client, input) => client.getFacilities(toParams(input)),
  },
  {
    name: "post_facilities",
    description: "Run a Clean Air Act facility search and return summary statistics plus a query ID (POST).",
    method: "POST",
    path: AIR_PATHS.facilities,
    operationId: "postFacilities",
    schema: searchSchema,
    call: (client, input) => client.postFacilities(toParams(input)),
  },
  {
    name: "get_facility_info",
    description: "Return facilities or state/county/zip clusters matching the search criteria (GET).",
    method: "GET",
    path: AIR_PATHS.facilityInfo,
    operationId: "getFacilityInfo",
    schema: searchSchema,
    call: (client, input) => client.getFacilityInfo(toParams(input)),
  },
  {
    name: "post_facility_info",
    description: "Return facilities or state/county/zip clusters matching the search criteria (POST).",
    method: "POST",
    path: AIR_PATHS.facilityInfo,
    operationId: "postFacilityInfo",
    schema: searchSchema,
    call: (client, input) => client.postFacilityInfo(toParams(input)),
  },
  {
    name: "get_geojson",
    description: "Return a GeoJSON feature collection for a query ID (GET).",
    method: "GET",
    path: AIR_PATHS.geojson,
    operationId: "getGeojson",
    schema: qidSchema,
    call: (client, input) => client.getGeojson({ ...toParams(input), qid: String(input.qid) }),
  },
  {
    name: "post_geojson",
    description: "Return a GeoJSON feature collection for a query ID (POST).",
    method: "POST",
    path: AIR_PATHS.geojson,
    operationId: "postGeojson",
    schema: qidSchema,
    call: (client, input) => client.postGeojson({ ...toParams(input), qid: String(input.qid) }),
  },
  {
    name: "get_info_clusters",
    description: "Download cluster facility information for a clustered query ID (GET).",
    method: "GET",
    path: AIR_PATHS.infoClusters,
    operationId: "getInfoClusters",
    schema: clusterSchema,
    call: (client, input) => client.getInfoClusters({ ...toParams(input), p_qid: String(input.p_qid) }),
  },
  {
    name: "post_info_clusters",
    description: "Download cluster facility information for a clustered query ID (POST).",
    method: "POST",
    path: AIR_PATHS.infoClusters,
    operationId: "postInfoClusters",
    schema: clusterSchema,
    call: (client, input) => client.postInfoClusters({ ...toParams(input), p_qid: String(input.p_qid) }),
  },
  {
    name: "get_map",
    description: "Return mappable facility coordinates and clusters for a query ID (GET).",
    method: "GET",
    path: AIR_PATHS.map,
    operationId: "getMap",
    schema: mapSchema,
    call: (client, input) =>
      client.getMap({ ...toParams(input), p_id: String(input.p_id), qid: String(input.qid) }),
  },
  {
    name: "post_map",
    description: "Return mappable facility coordinates and clusters for a query ID (POST).",
    method: "POST",
    path: AIR_PATHS.map,
    operationId: "postMap",
    schema: mapSchema,
    call: (client, input) =>
      client.postMap({ ...toParams(input), p_id: String(input.p_id), qid: String(input.qid) }),
  },
  {
    name: "get_qid",
    description: "Page through facility results for a query ID with optional sorting (GET).",
    method: "GET",
    path: AIR_PATHS.qid,
    operationId: "getQid",
    schema: qidSchema,
    call: (client, input) => client.getQid({ ...toParams(input), qid: String(input.qid) }),
  },
  {
    name: "post_qid",
    description: "Page through facility results for a query ID with optional sorting (POST).",
    method: "POST",
    path: AIR_PATHS.qid,
    operationId: "postQid",
    schema: qidSchema,
    call: (client, input) => client.postQid({ ...toParams(input), qid: String(input.qid) }),
  },
  {
    name: "get_metadata",
    description: "List output objects and column IDs usable with the qcolumns parameter (GET).",
    method: "GET",
    path: AIR_PATHS.metadata,
    operationId: "getMetadata",
    schema: metadataSchema,
    call: (client, input) => client.getMetadata(toParams(input)),
  },
  {
    name: "post_metadata",
    description: "List output objects and column IDs usable with the qcolumns parameter (POST).",
    method: "POST",
    path: AIR_PATHS.metadata,
    operationId: "postMetadata",
    schema: metadataSchema,
    call: (client, input) => client.postMetadata(toParams(input)),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AirClient): readonly McpTool[] {
  return TOOL_DEFS.map((def) => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input: unknown) => run(def.schema, input, (parsed) => def.call(client, parsed)),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AirClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AirClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AirClient());
