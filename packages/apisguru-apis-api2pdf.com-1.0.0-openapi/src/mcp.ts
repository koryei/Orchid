/**
 * Semantic MCP server for the Api2Pdf PDF generation API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { Api2PdfClient, type ApiResponseSuccess, type ClientOptions } from "./client.js";

/** Advanced Headless Chrome rendering options. */
export const chromeAdvancedOptionsSchema = z
  .object({
    landscape: z.string().min(1).optional().describe("Render the page in landscape orientation when true."),
    printBackground: z.boolean().optional().describe("Print CSS backgrounds such as colors and images."),
  })
  .strict();

/** Advanced wkhtmltopdf rendering options. */
export const wkHtmlToPdfAdvancedOptionsSchema = z
  .object({
    orientation: z.string().min(1).optional().describe("Page orientation, for example landscape."),
    pageSize: z.string().min(1).optional().describe("Paper size, for example A4 or Letter."),
  })
  .strict();

/** Shared output options for every conversion request. */
const outputFields = {
  fileName: z.string().min(1).optional().describe("File name for the output PDF. Random when omitted."),
  inlinePdf: z.boolean().optional().describe("Open the PDF in a browser window instead of returning a link."),
};

/** Body for POST /chrome/html. */
export const chromeHtmlToPdfInput = z
  .object({
    html: z.string().min(1).describe("Raw HTML to convert to PDF."),
    options: chromeAdvancedOptionsSchema.optional(),
    ...outputFields,
  })
  .strict();

/** Body for POST /chrome/url. */
export const chromeUrlToPdfInput = z
  .object({
    url: z.string().min(1).describe("URL of the web page to convert to PDF."),
    options: chromeAdvancedOptionsSchema.optional(),
    ...outputFields,
  })
  .strict();

/** Body for POST /libreoffice/convert. */
export const libreOfficeConvertInput = z
  .object({
    url: z
      .string()
      .min(1)
      .describe("Direct URL to an office document (Word, Excel, Powerpoint) or image (jpg, gif, png)."),
    ...outputFields,
  })
  .strict();

/** Body for POST /merge. */
export const mergeInput = z
  .object({
    urls: z.array(z.string().min(1)).min(1).describe("Direct URLs to the PDFs that will be merged in order."),
    ...outputFields,
  })
  .strict();

/** Body for POST /wkhtmltopdf/html. */
export const wkHtmlToPdfHtmlInput = z
  .object({
    html: z.string().min(1).describe("Raw HTML to convert to PDF."),
    options: wkHtmlToPdfAdvancedOptionsSchema.optional(),
    ...outputFields,
  })
  .strict();

/** Body for POST /wkhtmltopdf/url. */
export const wkHtmlToPdfUrlInput = z
  .object({
    url: z.string().min(1).describe("URL of the web page to convert to PDF."),
    options: wkHtmlToPdfAdvancedOptionsSchema.optional(),
    ...outputFields,
  })
  .strict();

/** Query for GET /chrome/url. */
export const chromeFromUrlGetInput = z
  .object({
    url: z.string().min(1).describe("URL of the page to convert. Must start with http:// or https://."),
    output: z.string().min(1).optional().describe("Pass output=json to receive JSON instead of a PDF file."),
    apikey: z.string().min(1).optional().describe("API key sent as the apikey query parameter."),
  })
  .strict();

/** Query for GET /wkhtmltopdf/url. */
export const wkHtmlToPdfFromUrlGetInput = z
  .object({
    url: z.string().min(1).describe("URL of the page to convert. Must start with http:// or https://."),
    output: z.string().min(1).optional().describe("Pass output=json to receive JSON instead of a PDF file."),
    apikey: z.string().min(1).optional().describe("API key sent as the apikey query parameter."),
  })
  .strict();

/** Query for GET /zebra. */
export const zebraInput = z
  .object({
    format: z.string().min(1).describe("Barcode format, most common are CODE_39 and QR_CODE."),
    value: z.string().min(1).describe("Text value encoded into the barcode or QR code."),
    showlabel: z.boolean().optional().describe("Show the text label below the barcode."),
    height: z.number().int().positive().optional().describe("Height in pixels of the generated image."),
    width: z.number().int().positive().optional().describe("Width in pixels of the generated image."),
    apikey: z.string().min(1).optional().describe("API key sent as the apikey query parameter."),
  })
  .strict();

export type ChromeHtmlToPdfInput = z.infer<typeof chromeHtmlToPdfInput>;
export type ChromeUrlToPdfInput = z.infer<typeof chromeUrlToPdfInput>;
export type LibreOfficeConvertInput = z.infer<typeof libreOfficeConvertInput>;
export type MergeInput = z.infer<typeof mergeInput>;
export type WkHtmlToPdfHtmlInput = z.infer<typeof wkHtmlToPdfHtmlInput>;
export type WkHtmlToPdfUrlInput = z.infer<typeof wkHtmlToPdfUrlInput>;
export type ChromeFromUrlGetInput = z.infer<typeof chromeFromUrlGetInput>;
export type WkHtmlToPdfFromUrlGetInput = z.infer<typeof wkHtmlToPdfFromUrlGetInput>;
export type ZebraInput = z.infer<typeof zebraInput>;

/** A single MCP tool definition. */
export interface McpTool<TInput = unknown, TOutput = unknown> {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  /** Validates the arguments and executes the operation against the SDK client. */
  readonly handler: (input: unknown) => Promise<TOutput>;
}

/** Build the MCP tool manifest bound to one SDK client. */
export function createTools(client: Api2PdfClient): readonly McpTool[] {
  return [
    {
      name: "chrome_from_html",
      description: "Convert raw HTML to a PDF using Headless Chrome on AWS Lambda.",
      method: "POST",
      path: "/chrome/html",
      operationId: "chromeFromHtmlPost",
      inputSchema: chromeHtmlToPdfInput,
      handler: async (input: unknown): Promise<ApiResponseSuccess> =>
        client.chromeFromHtml(chromeHtmlToPdfInput.parse(input)),
    },
    {
      name: "chrome_from_url_get",
      description: "Convert a URL to a PDF using Headless Chrome with query string authorization.",
      method: "GET",
      path: "/chrome/url",
      operationId: "chromeFromUrlGET",
      inputSchema: chromeFromUrlGetInput,
      handler: async (input: unknown): Promise<ApiResponseSuccess> =>
        client.chromeFromUrlGET(chromeFromUrlGetInput.parse(input)),
    },
    {
      name: "chrome_from_url_post",
      description: "Convert a URL to a PDF using Headless Chrome with advanced options.",
      method: "POST",
      path: "/chrome/url",
      operationId: "chromeFromUrlPost",
      inputSchema: chromeUrlToPdfInput,
      handler: async (input: unknown): Promise<ApiResponseSuccess> =>
        client.chromeFromUrlPost(chromeUrlToPdfInput.parse(input)),
    },
    {
      name: "libreoffice_convert",
      description: "Convert an office document or image to a PDF using LibreOffice on AWS Lambda.",
      method: "POST",
      path: "/libreoffice/convert",
      operationId: "libreConvertPost",
      inputSchema: libreOfficeConvertInput,
      handler: async (input: unknown): Promise<ApiResponseSuccess> =>
        client.libreConvert(libreOfficeConvertInput.parse(input)),
    },
    {
      name: "merge_pdfs",
      description: "Merge two or more PDFs into a single document on AWS Lambda.",
      method: "POST",
      path: "/merge",
      operationId: "mergePost",
      inputSchema: mergeInput,
      handler: async (input: unknown): Promise<ApiResponseSuccess> => client.merge(mergeInput.parse(input)),
    },
    {
      name: "wkhtmltopdf_from_html",
      description: "Convert raw HTML to a PDF using wkhtmltopdf on AWS Lambda.",
      method: "POST",
      path: "/wkhtmltopdf/html",
      operationId: "wkhtmltopdfFromHtmlPost",
      inputSchema: wkHtmlToPdfHtmlInput,
      handler: async (input: unknown): Promise<ApiResponseSuccess> =>
        client.wkhtmltopdfFromHtml(wkHtmlToPdfHtmlInput.parse(input)),
    },
    {
      name: "wkhtmltopdf_from_url_get",
      description: "Convert a URL to a PDF using wkhtmltopdf with query string authorization.",
      method: "GET",
      path: "/wkhtmltopdf/url",
      operationId: "wkhtmltopdfFromUrlGET",
      inputSchema: wkHtmlToPdfFromUrlGetInput,
      handler: async (input: unknown): Promise<ApiResponseSuccess> =>
        client.wkhtmltopdfFromUrlGET(wkHtmlToPdfFromUrlGetInput.parse(input)),
    },
    {
      name: "wkhtmltopdf_from_url_post",
      description: "Convert a URL to a PDF using wkhtmltopdf with advanced options.",
      method: "POST",
      path: "/wkhtmltopdf/url",
      operationId: "wkhtmltopdfFromUrlPost",
      inputSchema: wkHtmlToPdfUrlInput,
      handler: async (input: unknown): Promise<ApiResponseSuccess> =>
        client.wkhtmltopdfFromUrlPost(wkHtmlToPdfUrlInput.parse(input)),
    },
    {
      name: "zebra_barcode",
      description: "Generate bar codes and QR codes with ZXING (Zebra Crossing).",
      method: "GET",
      path: "/zebra",
      operationId: "zebraGET",
      inputSchema: zebraInput,
      handler: async (input: unknown): Promise<string> => client.zebraGET(zebraInput.parse(input)),
    },
  ];
}

/** Default tool manifest using a client configured from the environment. */
export const MCP_TOOLS: readonly McpTool[] = createTools(new Api2PdfClient());

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to a client built from the given options. */
export function createMcpServer(options: ClientOptions = {}): McpServer {
  const tools = createTools(new Api2PdfClient(options));
  return {
    tools,
    callTool: async (name: string, args: unknown): Promise<unknown> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`Unknown MCP tool: ${name}`);
      }
      return tool.handler(args);
    },
  };
}
