import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ChartImage,
  type ChartJsParams,
  type ChartParams,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Image-Charts API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-image-charts.com-6.1.19-swagger";
const SERVER_VERSION = "6.1.19";

const chartTypeSchema = z.enum([
  "bvs",
  "bvg",
  "bhs",
  "bhg",
  "bvo",
  "p",
  "p3",
  "pc",
  "pd",
  "ls",
  "lc",
  "lxy",
  "ls:nda",
  "lc:nda",
  "lxy:nda",
  "pa",
  "bb",
  "gv",
  "gv:dot",
  "gv:neato",
  "gv:circo",
  "gv:fdp",
  "gv:osage",
  "gv:twopi",
  "qr",
  "r",
]);

const hexColorSchema = z.string().regex(/^[0-9A-Fa-f]{6}(?:[0-9A-Fa-f]{2})?$/);

const chartSchema = z
  .object({
    cht: chartTypeSchema.describe("Chart type, e.g. p (pie), bvg (grouped bars), lc (line), qr (QR code)"),
    chd: z
      .string()
      .min(1)
      .optional()
      .describe("Chart data, e.g. a:-100,200.5,75.55 or t:10,20,30|15,25,35 or s:BTb19_"),
    chds: z.string().optional().describe("Data format with custom scaling, e.g. -80,140 or a"),
    choe: z.literal("UTF-8").optional().describe("QRCode data encoding (only UTF-8 is supported)"),
    chld: z
      .string()
      .regex(/^[LMQH]{1}(?:\|[0-9]+)?$/)
      .optional()
      .describe("QRCode error correction level and optional margin, e.g. L|4"),
    chxr: z.string().optional().describe("Axis data-range, e.g. 0,0,200 or 0,0,500|1,0,200"),
    chxp: z.string().optional().describe("Axis label positions"),
    chof: z.string().optional().describe("Image output format extension: .png, .svg or .gif"),
    chs: z
      .string()
      .regex(/^[1-9][0-9]{0,2}x[1-9][0-9]{0,2}$/)
      .optional()
      .describe("Chart size as <width>x<height>, e.g. 400x400"),
    chdl: z.string().optional().describe("Legend text per series separated by |"),
    chdls: z
      .string()
      .regex(/^[0-9A-Fa-f]{6}(?:[0-9A-Fa-f]{2})?(?:,[0-9]+)?$/)
      .optional()
      .describe("Legend text color and font size, e.g. 9e9e9e,17"),
    chg: z.string().optional().describe("Solid or dotted grid lines, e.g. 1,1 or 0,1,1,5"),
    chco: z.string().optional().describe("Series colors as comma separated RRGGBB values"),
    chtt: z.string().optional().describe("Chart title"),
    chts: z.string().optional().describe("Chart title color, font size and optional font family"),
    chxt: z
      .string()
      .regex(/^[xytr](?:,[xytr])*$/)
      .optional()
      .describe("Visible axes in order, e.g. x,y or x,y,t,r"),
    chxl: z.string().optional().describe("Custom string axis labels, e.g. 0:|Jan|July|Jan"),
    chxs: z.string().optional().describe("Font size and color for axis labels"),
    chm: z.string().optional().describe("Compound charts, line fills and markers"),
    chls: z.string().optional().describe("Line thickness and solid/dashed style"),
    chl: z.string().min(1).describe("Bar, pie slice, doughnut slice and polar slice chart labels separated by |"),
    chlps: z.string().optional().describe("Position and style of labels on data"),
    chma: z.string().optional().describe("Chart margins, e.g. 30,30,30,30"),
    chdlp: z
      .string()
      .regex(/^(?:tv?|bv?|r|l)(?:\|(?:l|r|a|[0-9][0-9,]*))?$/)
      .optional()
      .describe("Position of the legend and order of the legend entries"),
    chf: z.string().optional().describe("Background fills, e.g. bg,s,FFFFFF"),
    chbh: z.string().optional().describe("Bar width and spacing"),
    chbr: z
      .string()
      .regex(/^[0-9]{1,3}$/)
      .optional()
      .describe("Bar corner radius in pixels"),
    chan: z.string().optional().describe("GIF animation duration and optional easing, e.g. 1300|easeInOutSine"),
    chli: z.string().optional().describe("Doughnut chart inside label, e.g. 45%"),
    icac: z.string().optional().describe("Image-Charts enterprise account id"),
    ichm: z.string().optional().describe("HMAC-SHA256 signature required to activate paid features"),
    icff: z.string().optional().describe("Default font family for all text from Google Fonts"),
    icfs: z.enum(["normal", "italic"]).optional().describe("Default font style for all text"),
    iclocale: z.enum(["fr", "de", "en"]).optional().describe("Localization ISO 639-1 code"),
    icwt: z
      .union([z.boolean(), z.enum(["0", "1"])])
      .optional()
      .describe("Force the watermark to be displayed even for a signed enterprise account"),
    icretina: z.enum(["0", "1"]).optional().describe("Retina mode"),
    icqrb: hexColorSchema.optional().describe("Background color for QR codes"),
    icqrf: hexColorSchema.optional().describe("Foreground color for QR codes"),
  })
  .strict();

const chartJsSchema = z
  .object({
    c: z.string().min(1).optional().describe("Chart.js configuration object as a JavaScript/JSON string"),
    chart: z.string().min(1).optional().describe("Chart.js configuration object as a JavaScript/JSON string"),
    width: z.number().int().min(1).optional().describe("Width of the chart in pixels (default 500)"),
    height: z.number().int().min(1).optional().describe("Height of the chart in pixels (default 300)"),
    backgroundColor: z
      .string()
      .optional()
      .describe("Background of the chart canvas: rgb(), color name or url-encoded hex"),
    bkg: z.string().optional().describe("Abbreviation of backgroundColor"),
    encoding: z.enum(["url", "base64"]).optional().describe("Encoding of the chart parameter"),
    icac: z.string().optional().describe("Image-Charts enterprise account id"),
    ichm: z.string().optional().describe("HMAC-SHA256 signature required to activate paid features"),
    icretina: z.enum(["0", "1"]).optional().describe("Retina mode"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function imageResult(image: ChartImage): McpToolResult {
  const base64 = Buffer.from(image.bytes).toString("base64");
  return textResult({ contentType: image.contentType, encoding: "base64", data: base64 });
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
  execute: (parsed: z.infer<Schema>) => Promise<McpToolResult>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return await execute(parsed);
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_chart",
      description:
        "Render an Image-Charts classic chart (bar, line, pie, QR code, graph, radar, ...) from GET /chart and return the image as base64.",
      method: "GET",
      path: "/chart",
      operationId: "getChart",
      inputSchema: chartSchema,
      handler: (input) =>
        run(chartSchema, input, async (parsed): Promise<McpToolResult> => {
          const { cht, ...rest } = parsed;
          return imageResult(await client.getChart({ cht, ...rest } as ChartParams));
        }),
    },
    {
      name: "get_chartjs_2_8_0",
      description:
        "Render a Chart.js 2.8.0 configuration object as an image from GET /chart.js/2.8.0 and return it as base64.",
      method: "GET",
      path: "/chart.js/2.8.0",
      operationId: "getChartjs280",
      inputSchema: chartJsSchema,
      handler: (input) =>
        run(chartJsSchema, input, async (parsed): Promise<McpToolResult> =>
          imageResult(await client.getChartjs280(parsed as ChartJsParams))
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

export type { ClientOptions };
