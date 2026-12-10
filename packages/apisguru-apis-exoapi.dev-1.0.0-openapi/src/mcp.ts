import { z } from "zod";
import {
  ExoApiClient,
  type BarcodeRequest,
  type BinaryResult,
  type ClientOptions,
  type HtmlRenderRequest,
  type ReverseGeocodingResult,
  type UnitConverterResult,
} from "./client.js";

const barcodeType = z
  .string()
  .min(1)
  .describe("Barcode symbology, for example qrcode, code128, ean13, datamatrix or pdf417.");

export const GenerateBarcodeInput = z
  .object({
    type: barcodeType,
    value: z.string().min(1).describe("Content encoded into the generated code."),
    backgroundColor: z.string().min(1).optional().describe("Image background color in hexadecimal format."),
    fitWidth: z
      .boolean()
      .optional()
      .describe("Stretch the barcode to exactly fit the requested width."),
    foregroundColor: z.string().min(1).optional().describe("Barcode color in hexadecimal format."),
    format: z.enum(["png", "svg"]).optional().describe("Output image format."),
    height: z.number().int().positive().optional().describe("Height of the PNG code image in pixels."),
    showText: z.boolean().optional().describe("Display human-readable text under the barcode."),
    width: z.number().int().positive().optional().describe("Width of the PNG code image in pixels."),
  })
  .strict();

export const RenderHtmlInput = z
  .object({
    html: z.string().min(1).describe("HTML content to render."),
    css: z.string().optional().describe("Custom CSS style content."),
    footer: z.string().optional().describe("HTML page footer content for the rendered document."),
    format: z.enum(["pdf", "png"]).optional().describe("Output format: PDF document or PNG image."),
    header: z.string().optional().describe("HTML page header content for the rendered document."),
    imageHeight: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("PNG image height in pixels; adapts to the content when omitted."),
    imageWidth: z.number().int().positive().optional().describe("PNG image width in pixels."),
    landscape: z.boolean().optional().describe("Render the PDF document in landscape orientation."),
    margin: z.string().optional().describe("PDF page margin, for example 1in, 25mm or 0."),
    marginBottom: z.string().optional().describe("PDF bottom margin."),
    marginLeft: z.string().optional().describe("PDF left margin."),
    marginRight: z.string().optional().describe("PDF right margin."),
    marginTop: z.string().optional().describe("PDF top margin."),
    pageHeight: z.string().optional().describe("Explicit PDF page height, for example 256px or 4.5cm."),
    pageSize: z
      .enum(["letter", "legal", "tabloid", "ledger", "a0", "a1", "a2", "a3", "a4", "a5", "a6"])
      .optional()
      .describe("Default page size of the generated PDF document."),
    pageWidth: z.string().optional().describe("Explicit PDF page width, for example 100px or 4.5cm."),
    title: z.string().optional().describe("Title of the generated PDF document or PNG image."),
  })
  .strict();

export const ReverseGeocodingInput = z
  .object({
    lat: z.number().min(-90).max(90).describe("Latitude of the coordinate to resolve."),
    lon: z.number().min(-180).max(180).describe("Longitude of the coordinate to resolve."),
    locale: z.string().min(1).optional().describe("BCP 47 language/country code, for example en-US or fr-FR."),
  })
  .strict();

export const UnitConverterInput = z
  .object({
    from: z.string().min(1).describe("Source unit, for example km, USD, kg or Cel."),
    to: z.string().min(1).describe("Target unit, for example mi, EUR, lb or F."),
    value: z.number().describe("Value to convert."),
  })
  .strict();

export type GenerateBarcodeInput = z.infer<typeof GenerateBarcodeInput>;
export type RenderHtmlInput = z.infer<typeof RenderHtmlInput>;
export type ReverseGeocodingInput = z.infer<typeof ReverseGeocodingInput>;
export type UnitConverterInput = z.infer<typeof UnitConverterInput>;

export interface BinaryArtifact {
  contentType: string;
  byteLength: number;
  base64: string;
}

export function toArtifact(result: BinaryResult): BinaryArtifact {
  let binary = "";
  for (const byte of result.bytes) {
    binary += String.fromCharCode(byte);
  }
  return {
    contentType: result.contentType,
    byteLength: result.bytes.length,
    base64: btoa(binary),
  };
}

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export type McpToolEntry =
  | McpTool<GenerateBarcodeInput, BinaryArtifact>
  | McpTool<RenderHtmlInput, BinaryArtifact>
  | McpTool<ReverseGeocodingInput, ReverseGeocodingResult>
  | McpTool<UnitConverterInput, UnitConverterResult>;

export function createGenerateBarcodeTool(options: ClientOptions = {}): McpTool<GenerateBarcodeInput, BinaryArtifact> {
  return {
    name: "generate_barcode",
    description: "Generate a QR code or barcode image from a symbology and a value using ExoAPI.",
    method: "POST",
    path: "/barcode-generator",
    operationId: "barcode-generator-post",
    inputSchema: GenerateBarcodeInput,
    handler: async (input: GenerateBarcodeInput): Promise<BinaryArtifact> => {
      const parsed = GenerateBarcodeInput.parse(input);
      const client = new ExoApiClient(options);
      const request: BarcodeRequest = { type: parsed.type, value: parsed.value };
      if (parsed.backgroundColor !== undefined) request.backgroundColor = parsed.backgroundColor;
      if (parsed.fitWidth !== undefined) request.fitWidth = parsed.fitWidth;
      if (parsed.foregroundColor !== undefined) request.foregroundColor = parsed.foregroundColor;
      if (parsed.format !== undefined) request.format = parsed.format;
      if (parsed.height !== undefined) request.height = parsed.height;
      if (parsed.showText !== undefined) request.showText = parsed.showText;
      if (parsed.width !== undefined) request.width = parsed.width;
      return toArtifact(await client.generateBarcode(request));
    },
  };
}

export function createRenderHtmlTool(options: ClientOptions = {}): McpTool<RenderHtmlInput, BinaryArtifact> {
  return {
    name: "render_html",
    description: "Render HTML markup into a PDF document or PNG image using ExoAPI.",
    method: "POST",
    path: "/html-renderer",
    operationId: "html-renderer-post",
    inputSchema: RenderHtmlInput,
    handler: async (input: RenderHtmlInput): Promise<BinaryArtifact> => {
      const parsed = RenderHtmlInput.parse(input);
      const client = new ExoApiClient(options);
      const request: HtmlRenderRequest = { html: parsed.html };
      if (parsed.css !== undefined) request.css = parsed.css;
      if (parsed.footer !== undefined) request.footer = parsed.footer;
      if (parsed.format !== undefined) request.format = parsed.format;
      if (parsed.header !== undefined) request.header = parsed.header;
      if (parsed.imageHeight !== undefined) request.imageHeight = parsed.imageHeight;
      if (parsed.imageWidth !== undefined) request.imageWidth = parsed.imageWidth;
      if (parsed.landscape !== undefined) request.landscape = parsed.landscape;
      if (parsed.margin !== undefined) request.margin = parsed.margin;
      if (parsed.marginBottom !== undefined) request.marginBottom = parsed.marginBottom;
      if (parsed.marginLeft !== undefined) request.marginLeft = parsed.marginLeft;
      if (parsed.marginRight !== undefined) request.marginRight = parsed.marginRight;
      if (parsed.marginTop !== undefined) request.marginTop = parsed.marginTop;
      if (parsed.pageHeight !== undefined) request.pageHeight = parsed.pageHeight;
      if (parsed.pageSize !== undefined) request.pageSize = parsed.pageSize;
      if (parsed.pageWidth !== undefined) request.pageWidth = parsed.pageWidth;
      if (parsed.title !== undefined) request.title = parsed.title;
      return toArtifact(await client.renderHtml(request));
    },
  };
}

export function createReverseGeocodingTool(
  options: ClientOptions = {}
): McpTool<ReverseGeocodingInput, ReverseGeocodingResult> {
  return {
    name: "reverse_geocoding",
    description: "Convert GPS coordinates into a human-readable address using ExoAPI.",
    method: "GET",
    path: "/reverse-geocoding",
    operationId: "reverse-geocoding-get",
    inputSchema: ReverseGeocodingInput,
    handler: async (input: ReverseGeocodingInput): Promise<ReverseGeocodingResult> => {
      const parsed = ReverseGeocodingInput.parse(input);
      const client = new ExoApiClient(options);
      const params: { lat: number; lon: number; locale?: string } = { lat: parsed.lat, lon: parsed.lon };
      if (parsed.locale !== undefined) params.locale = parsed.locale;
      return client.reverseGeocode(params);
    },
  };
}

export function createUnitConverterTool(
  options: ClientOptions = {}
): McpTool<UnitConverterInput, UnitConverterResult> {
  return {
    name: "unit_converter",
    description: "Convert a numeric value between measurement or currency units using ExoAPI.",
    method: "GET",
    path: "/unit-converter",
    operationId: "unit-converter-get",
    inputSchema: UnitConverterInput,
    handler: async (input: UnitConverterInput): Promise<UnitConverterResult> => {
      const parsed = UnitConverterInput.parse(input);
      const client = new ExoApiClient(options);
      return client.convertUnit({ from: parsed.from, to: parsed.to, value: parsed.value });
    },
  };
}

export const MCP_TOOLS: readonly McpToolEntry[] = [
  createGenerateBarcodeTool(),
  createRenderHtmlTool(),
  createReverseGeocodingTool(),
  createUnitConverterTool(),
];

export function findTool(name: string): McpToolEntry | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
