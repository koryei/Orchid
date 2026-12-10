import { z } from "zod";
import {
  ApiError,
  SelectPdfClient,
  pdfToText,
  type ClientOptions,
  type ConversionParameters,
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

/** Semantic MCP server exposing every operation of the SelectPdf HTML To PDF API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-selectpdf.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const orientationSchema = z
  .enum(["Portrait", "Landscape"])
  .describe("Page orientation of the generated pdf document");

const pageSizeSchema = z
  .enum(["A1", "A2", "A3", "A4", "A5", "Letter", "HalfLetter", "Ledger", "Legal"])
  .describe("Page size of the generated pdf document");

const marginSchema = z
  .number()
  .int()
  .min(0)
  .describe("Margin of the generated PDF document in points (1 point = 1/72 inch)");

const sharedShape = {
  key: z.string().min(1).optional().describe("License key; defaults to the key configured on the client"),
  base_url: z
    .string()
    .min(1)
    .optional()
    .describe("Optional base url used to resolve relative paths from the html string"),
  margin_top: marginSchema.optional(),
  margin_bottom: marginSchema.optional(),
  margin_left: marginSchema.optional(),
  margin_right: marginSchema.optional(),
  page_orientation: orientationSchema.optional(),
  page_size: pageSizeSchema.optional(),
};

const convertHtmlSchema = z
  .object({
    html: z.string().min(1).describe("The raw html string that will be converted to PDF"),
    ...sharedShape,
  })
  .strict();

const convertUrlSchema = z
  .object({
    url: z.string().min(1).describe("The url that will be converted to PDF"),
    ...sharedShape,
  })
  .strict();

function textResult(data: string): McpToolResult {
  return { content: [{ type: "text", text: data }] };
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
  execute: (parsed: z.infer<Schema>) => Promise<Uint8Array>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(pdfToText(await execute(parsed)));
  } catch (error) {
    return errorResult(error);
  }
}

function toParams(
  parsed: {
    key?: string;
    base_url?: string;
    margin_top?: number;
    margin_bottom?: number;
    margin_left?: number;
    margin_right?: number;
    page_orientation?: "Portrait" | "Landscape";
    page_size?: "A1" | "A2" | "A3" | "A4" | "A5" | "Letter" | "HalfLetter" | "Ledger" | "Legal";
  },
  source: { html?: string; url?: string }
): ConversionParameters {
  const params: ConversionParameters = { key: parsed.key ?? "", ...source };
  if (parsed.base_url !== undefined) params.base_url = parsed.base_url;
  if (parsed.margin_top !== undefined) params.margin_top = parsed.margin_top;
  if (parsed.margin_bottom !== undefined) params.margin_bottom = parsed.margin_bottom;
  if (parsed.margin_left !== undefined) params.margin_left = parsed.margin_left;
  if (parsed.margin_right !== undefined) params.margin_right = parsed.margin_right;
  if (parsed.page_orientation !== undefined) params.page_orientation = parsed.page_orientation;
  if (parsed.page_size !== undefined) params.page_size = parsed.page_size;
  return params;
}

async function convert(
  client: SelectPdfClient,
  parsed: { key?: string },
  params: ConversionParameters
): Promise<Uint8Array> {
  if (parsed.key) {
    return client.convert({ ...params, key: parsed.key });
  }
  const { key: _unused, ...rest } = params;
  return client.convertWithKey(rest);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SelectPdfClient): readonly McpTool[] {
  return [
    {
      name: "convert_html_to_pdf",
      description:
        "Convert a raw html string into a PDF document through POST /api2/convert and return the PDF text content.",
      method: "POST",
      path: "/api2/convert",
      operationId: "post_api2_convert",
      inputSchema: convertHtmlSchema,
      handler: (input) =>
        run(convertHtmlSchema, input, async (parsed) =>
          convert(client, parsed, toParams(parsed, { html: parsed.html }))
        ),
    },
    {
      name: "convert_url_to_pdf",
      description:
        "Convert a web page url into a PDF document through POST /api2/convert and return the PDF text content.",
      method: "POST",
      path: "/api2/convert",
      operationId: "post_api2_convert",
      inputSchema: convertUrlSchema,
      handler: (input) =>
        run(convertUrlSchema, input, async (parsed) =>
          convert(client, parsed, toParams(parsed, { url: parsed.url }))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SelectPdfClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SelectPdfClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SelectPdfClient());

export type { ClientOptions };
