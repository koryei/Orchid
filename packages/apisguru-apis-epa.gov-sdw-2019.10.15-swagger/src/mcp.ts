import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Meta1,
  type ResultsRoot,
  type Sdw02,
  type Sdw03,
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

/** Semantic MCP server exposing every operation of the SDWA REST services. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-epa.gov-sdw-2019.10.15-swagger";
const SERVER_VERSION = "2019.10.15";

/** Output format flag shared by every operation. */
const outputSchema = z
  .enum(["JSON", "JSONP", "XML", "CSV"])
  .optional()
  .describe("Output format: JSON (default), JSONP, XML, or CSV for downloads");

/** JSON-P callback name. */
const callbackSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[A-Za-z_$][\w$]*$/, "callback must be a valid JavaScript identifier")
  .optional()
  .describe("JSON-P callback function name");

/** Column projection list. */
const qcolumnsSchema = z
  .string()
  .min(1)
  .max(4000)
  .optional()
  .describe("Comma-separated column ids from the metadata service to include in the output");

/** Query id selector. */
const qidSchema = z
  .string()
  .min(1)
  .max(40)
  .describe("Query id returned by a previous get_systems call (valid ~30 minutes)");

const boolishSchema = z.enum(["Y", "N"]).optional();

const systemsShape = {
  output: outputSchema,
  p_fn: z.string().max(2000).optional().describe("Facility name filter (comma-delimited, case-insensitive)"),
  p_ct: z.string().max(200).optional().describe("Facility city filter"),
  p_co: z.string().max(200).optional().describe("Facility county filter, used together with p_st"),
  p_fips: z.string().regex(/^\d{5}$/, "p_fips must be a 5-character state+county FIPS code").optional(),
  p_st: z.string().max(400).optional().describe("USPS state abbreviations (comma-delimited)"),
  p_zip: z.string().max(2000).optional().describe("5-digit ZIP codes (comma-delimited)"),
  p_reg: z.enum(["01", "02", "03", "04", "05", "06", "07", "08", "09", "10"]).optional(),
  p_trb: z.string().max(200).optional().describe("Tribe name"),
  p_act: z.enum(["Y", "N", "A"]).optional(),
  p_qiv: z.enum(["0", "GT1", "GT2", "GT4", "GT8", "12"]).optional(),
  p_ico: boolishSchema,
  p_pid: z.string().max(20000).optional().describe("Nine-digit permit ids (comma-delimited)"),
  p_owop: z.enum(["F", "S", "L", "M", "N", "P"]).optional(),
  p_systyp: z.enum(["CWS", "NCWS", "NTCWS", "TNCWS"]).optional(),
  p_swtyp: z.enum(["SW", "GW", "GU", "SWP", "GWP", "GUP"]).optional(),
  p_popsv: z.string().max(200).optional().describe("Population-served band codes (comma-delimited)"),
  p_cntysv: z.string().max(200).optional(),
  p_cs: z.string().max(40).optional().describe("Current violation codes (comma-delimited)"),
  p_mr: boolishSchema,
  p_health: boolishSchema,
  p_other: boolishSchema,
  p_pn: boolishSchema,
  p_sv: boolishSchema,
  p_qs: z.string().max(400).optional().describe("Quick search over city, state and/or ZIP code"),
  p_sfs: z.string().max(400).optional().describe("Single facility search filter"),
  p_pswpol: z.string().max(2000).optional().describe("Contaminant codes (comma-delimited)"),
  p_pswvio: boolishSchema,
  p_pbale: z.string().max(10).optional().describe("Lead action level exceedance flag"),
  p_cuale: z.string().max(10).optional().describe("Copper action level exceedance flag"),
  p_rc350v: z.string().max(10).optional().describe("Rule code 350 violation flag"),
  p_pbv: z.string().max(10).optional().describe("Lead violation flag"),
  p_cuv: z.string().max(10).optional().describe("Copper violation flag"),
  p_lcrv: z.string().max(10).optional().describe("Lead or copper rule violation flag"),
  p_fea: z.enum(["W", "N"]).optional(),
  p_feay: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).optional(),
  p_feaa: z.enum(["A", "E", "S"]).optional(),
  p_iea: z.enum(["W", "N"]).optional(),
  p_ieay: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).optional(),
  p_ieaa: z.enum(["E", "S"]).optional(),
  p_qis: z
    .enum(["Z", "GE1", "GT1", "GE2", "GT2", "GE4", "GT4", "GE8", "GT8", "GE12", "GT12", "12"])
    .optional(),
  p_pfead1: z.string().max(20).optional().describe("Formal enforcement action range start (MM/DD/YYYY)"),
  p_pfead2: z.string().max(20).optional().describe("Formal enforcement action range end (MM/DD/YYYY)"),
  p_pfeat: z.string().max(400).optional().describe("Formal enforcement action codes (comma-delimited)"),
  p_ss5yr: z.string().max(10).optional().describe("Sanitary surveys in the past 5 years flag or count"),
  p_sdc: z.string().max(10).optional().describe("Significant deficiency count flag or threshold"),
  p_sdc_ils: z.string().max(40).optional(),
  p_ysl: z.enum(["W", "N", "NV"]).optional(),
  p_ysly: z.enum(["1", "2", "3", "4", "5"]).optional(),
  p_ysla: z.enum(["E", "S", "A"]).optional(),
  p_idt1: z.string().max(20).optional().describe("Most recent inspection range start"),
  p_idt2: z.string().max(20).optional().describe("Most recent inspection range end"),
  p_cms_flag: z.string().max(10).optional(),
  queryset: z.number().int().min(1).max(70_000).optional().describe("Record limit per query (max 70,000)"),
  responseset: z.number().int().min(1).max(1_000).optional().describe("Records per page (max 1,000)"),
  callback: callbackSchema,
  qcolumns: qcolumnsSchema,
};

const systemsInputSchema = z.object(systemsShape).strict();

const qidInputSchema = z
  .object({
    output: outputSchema,
    qid: qidSchema,
    pageno: z.number().int().min(1).max(10_000).optional().describe("Page number of the result set"),
    callback: callbackSchema,
    newsort: z.number().int().min(1).optional().describe("Column number to sort on"),
    descending: z.enum(["Y", "N"]).optional().describe("Descending (Y) or ascending (N) sort order"),
    qcolumns: qcolumnsSchema,
  })
  .strict();

const downloadInputSchema = z
  .object({
    output: z.enum(["CSV"]).optional().describe("Output format flag; CSV is the only supported download format"),
    qid: qidSchema,
    qcolumns: qcolumnsSchema,
  })
  .strict();

const metadataInputSchema = z
  .object({
    output: outputSchema,
    callback: callbackSchema,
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
      name: "get_systems",
      description:
        "Search public drinking water systems by state, county, ZIP, system type, source water, population served, violation status and enforcement history. Returns summary counts plus a query id (QID) for pagination and download (GET /sdw_rest_services.get_systems).",
      method: "GET",
      path: "/sdw_rest_services.get_systems",
      operationId: "getSystems",
      inputSchema: systemsInputSchema,
      handler: (input) =>
        run(
          systemsInputSchema,
          input,
          async (parsed): Promise<ResultsRoot<Sdw03>> => client.getSystems(parsed)
        ),
    },
    {
      name: "post_systems",
      description:
        "Same as get_systems but with the search criteria submitted as an application/x-www-form-urlencoded body (POST /sdw_rest_services.get_systems).",
      method: "POST",
      path: "/sdw_rest_services.get_systems",
      operationId: "postSystems",
      inputSchema: systemsInputSchema,
      handler: (input) =>
        run(
          systemsInputSchema,
          input,
          async (parsed): Promise<ResultsRoot<Sdw03>> => client.postSystems(parsed)
        ),
    },
    {
      name: "get_qid",
      description:
        "Page through the water systems matching a QID returned by get_systems, with column selection and sorting (GET /sdw_rest_services.get_qid).",
      method: "GET",
      path: "/sdw_rest_services.get_qid",
      operationId: "getQid",
      inputSchema: qidInputSchema,
      handler: (input) =>
        run(
          qidInputSchema,
          input,
          async (parsed): Promise<ResultsRoot<Sdw02>> => client.getQid(parsed)
        ),
    },
    {
      name: "post_qid",
      description:
        "Same as get_qid but with the parameters submitted as an application/x-www-form-urlencoded body (POST /sdw_rest_services.get_qid).",
      method: "POST",
      path: "/sdw_rest_services.get_qid",
      operationId: "postQid",
      inputSchema: qidInputSchema,
      handler: (input) =>
        run(
          qidInputSchema,
          input,
          async (parsed): Promise<ResultsRoot<Sdw02>> => client.postQid(parsed)
        ),
    },
    {
      name: "get_download",
      description:
        "Generate a CSV file of the water systems matching a QID obtained from get_systems (GET /sdw_rest_services.get_download).",
      method: "GET",
      path: "/sdw_rest_services.get_download",
      operationId: "getDownload",
      inputSchema: downloadInputSchema,
      handler: (input) =>
        run(downloadInputSchema, input, async (parsed): Promise<string> => client.getDownload(parsed)),
    },
    {
      name: "post_download",
      description:
        "Generate a CSV file of the water systems matching a QID, submitting the parameters as a form body (POST /sdw_rest_services.get_download).",
      method: "POST",
      path: "/sdw_rest_services.get_download",
      operationId: "postDownload",
      inputSchema: downloadInputSchema,
      handler: (input) =>
        run(downloadInputSchema, input, async (parsed): Promise<string> => client.postDownload(parsed)),
    },
    {
      name: "get_metadata",
      description:
        "List the JSON object names and column ids accepted by the qcolumns parameter (GET /sdw_rest_services.metadata).",
      method: "GET",
      path: "/sdw_rest_services.metadata",
      operationId: "getMetadata",
      inputSchema: metadataInputSchema,
      handler: (input) =>
        run(
          metadataInputSchema,
          input,
          async (parsed): Promise<ResultsRoot<Meta1>> => client.getMetadata(parsed)
        ),
    },
    {
      name: "post_metadata",
      description:
        "List the JSON object names and column ids accepted by qcolumns, with parameters in the form body (POST /sdw_rest_services.metadata).",
      method: "POST",
      path: "/sdw_rest_services.metadata",
      operationId: "postMetadata",
      inputSchema: metadataInputSchema,
      handler: (input) =>
        run(
          metadataInputSchema,
          input,
          async (parsed): Promise<ResultsRoot<Meta1>> => client.postMetadata(parsed)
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

export type { Meta1, Meta3, Sdw02, Sdw03, WaterSystem } from "./client";
