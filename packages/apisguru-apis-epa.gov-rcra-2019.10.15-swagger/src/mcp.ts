import { z } from "zod";
import { ENDPOINT_ROWS, type EndpointRow } from "./endpoints/table";
import { RcraClient, createClient, type RequestOptions, type SdkResponse } from "./client";

export const QUERY_PARAM_NAMES: readonly string[] = [
  "output",
  "qid",
  "p_qid",
  "qcolumns",
  "p_pretty_print",
  "callback",
  "pageno",
  "newsort",
  "descending",
  "tablelist",
  "c1_lat",
  "c1_long",
  "c2_lat",
  "c2_long",
  "p_id",
  "xmin",
  "ymin",
  "xmax",
  "ymax",
  "queryset",
  "responseset",
  "summarylist",
  "p_fn",
  "p_sa",
  "p_sa1",
  "p_ct",
  "p_co",
  "p_fips",
  "p_st",
  "p_stdist",
  "p_zip",
  "p_frs",
  "p_reg",
  "p_sic",
  "p_sic2",
  "p_sic4",
  "p_ncs",
  "p_pen",
  "p_usmex",
  "p_fa",
  "p_act",
  "p_fea",
  "p_feay",
  "p_feaa",
  "p_iea",
  "p_ieay",
  "p_ieaa",
  "p_cmps",
  "p_law",
  "p_section",
  "p_qiv",
  "p_impw",
  "p_trep",
  "p_olr",
  "p_oct",
  "p_trichem",
  "p_tri_lr_pol",
  "p_tri_lr_yr",
  "p_tri_lr_amt",
  "p_pm",
  "p_pd",
  "p_ico",
  "p_huc",
  "p_wbd",
  "p_pid",
  "p_med",
  "p_owc",
  "p_owd",
  "p_opc",
  "p_opd",
  "p_ysl",
  "p_ysly",
  "p_ysla",
  "p_qs",
  "p_sfs",
  "p_tribeid",
  "p_tribename",
  "p_tribedist",
  "p_owop",
  "p_agoo",
  "p_idt1",
  "p_idt2",
  "p_pityp",
  "p_cifdi",
  "p_pfead1",
  "p_pfead2",
  "p_pfeat",
  "p_psncq",
  "p_dwd",
  "p_violy",
  "p_ncv",
  "p_fcv",
  "p_violt",
  "p_des",
  "p_fntype",
  "p_pidall",
  "p_fac_ico",
  "p_icoo",
  "p_fac_icos",
  "p_ejscreen",
  "p_limit_addr",
  "p_lat",
  "p_long",
  "p_radius",
  "p_decouple",
  "p_ejscreen_over80cnt",
  "p_c1lat",
  "p_c1lon",
  "p_c2lat",
  "p_c2lon",
];

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

export type QueryInput = Record<string, string | number | boolean>;

export const queryParamsSchema = z
  .object(Object.fromEntries(QUERY_PARAM_NAMES.map((name) => [name, queryValueSchema.optional()])))
  .strict();

export interface McpToolResult {
  readonly content: readonly { readonly type: "text"; readonly text: string }[];
  readonly isError?: boolean;
}

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<QueryInput>;
  handler(input: Record<string, unknown>, client?: RcraClient): Promise<McpToolResult>;
}

function toolName(row: EndpointRow): string {
  const service = row.path.replace(/^\//, "").replace(/[^a-zA-Z0-9]+/g, "_");
  return `${service}_${row.method.toLowerCase()}`;
}

export function buildRequestOptions(input: Record<string, unknown>): RequestOptions {
  const parsed = queryParamsSchema.parse(input);
  const query: QueryInput = {};
  for (const name of QUERY_PARAM_NAMES) {
    const value = parsed[name];
    if (value !== undefined) query[name] = value;
  }
  return { query, body: query };
}

function describeResponse(method: string, path: string, response: SdkResponse): McpToolResult {
  const text = `${method} ${path} -> ${response.status}\n${response.text.slice(0, 20000)}`;
  return { content: [{ type: "text", text }], isError: !response.ok };
}

export function createTool(row: EndpointRow): McpTool {
  return {
    name: toolName(row),
    description: `${row.summary} (${row.method} ${row.path})`,
    method: row.method,
    path: row.path,
    inputSchema: queryParamsSchema as unknown as z.ZodType<QueryInput>,
    async handler(input: Record<string, unknown>, client: RcraClient = createClient()): Promise<McpToolResult> {
      const options = buildRequestOptions(input);
      const response = await client.request(row.method, row.path, options);
      return describeResponse(row.method, row.path, response);
    },
  };
}

export const MCP_TOOLS: readonly McpTool[] = ENDPOINT_ROWS.map((row) => createTool(row));

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
