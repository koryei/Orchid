import { z } from "zod";
import {
  PdfBrokerClient,
  type ClientOptions,
  type ImageResponseDto,
  type PdfResponseDto,
} from "./client.js";

const colorSchema = z
  .object({
    r: z.number().int().min(0).max(255).optional().describe("Red channel value 0-255."),
    g: z.number().int().min(0).max(255).optional().describe("Green channel value 0-255."),
    b: z.number().int().min(0).max(255).optional().describe("Blue channel value 0-255."),
  })
  .strict();

const fontStyleSchema = z
  .union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)])
  .describe("Font style enum: 0 Regular, 1 Bold, 2 Italic, 3 BoldItalic.");

const fontSchema = z
  .object({
    name: z.string().min(1).optional().describe("Font family name, for example Arial."),
    size: z.number().positive().optional().describe("Font size in points."),
    style: fontStyleSchema.optional(),
  })
  .strict();

const originPointSchema = z
  .union([z.literal(0), z.literal(1), z.literal(2)])
  .describe("Origin point enum: 0 TopLeft, 1 TopRight, 2 BottomLeft.");

const metadataSchema = z
  .object({
    title: z.string().optional().describe("Pdf document title metadata."),
    author: z.string().optional().describe("Pdf document author metadata."),
    subject: z.string().optional().describe("Pdf document subject metadata."),
    keywords: z.array(z.string()).optional().describe("Pdf document keywords metadata."),
    enableAdd: z.boolean().optional().describe("Allow adding or modifying annotations and form fields."),
    enableCopy: z.boolean().optional().describe("Allow copying of text and graphics."),
    enableModify: z.boolean().optional().describe("Allow modifying document contents."),
    enablePrinting: z.boolean().optional().describe("Allow printing the document."),
    ownerPassword: z.string().optional().describe("Owner password protecting full access to the document."),
    userPassword: z.string().optional().describe("User password protecting access to the document."),
  })
  .strict();

const resourcesSchema = z
  .record(z.string(), z.string().nullable())
  .describe("Digital resources keyed by file name, each value a Base64 encoded file.");

export const PdfIsUpInput = z.object({}).strict();
export type PdfIsUpInput = z.infer<typeof PdfIsUpInput>;

export const PdfConcatInput = z
  .object({
    pdfDocumentsAsBase64String: z
      .array(z.string().min(1))
      .min(1)
      .describe("The list of Pdf documents encoded as Base64 strings."),
  })
  .strict();
export type PdfConcatInput = z.infer<typeof PdfConcatInput>;

export const PdfToImageOptionsInput = z
  .object({
    pageNumber: z.number().int().min(1).optional().describe("Which page of the pdf to render, default first page."),
    imageFormat: z
      .string()
      .optional()
      .describe('Output format, one of "image/jpeg", "image/png" or "image/gif". Default "image/png".'),
    horizontalResolution: z.number().positive().optional().describe("Horizontal resolution in dpi, default 96."),
    verticalResolution: z.number().positive().optional().describe("Vertical resolution in dpi, default 96."),
    width: z.number().int().positive().optional().describe("Output image width in pixels."),
    height: z.number().int().positive().optional().describe("Output image height in pixels."),
    transparent: z.boolean().optional().describe("Keep the image background transparent (not for JPEG)."),
    jpegQuality: z.number().int().min(0).max(100).optional().describe("Jpeg quality 0-100, default 75."),
    pngCompressionLevel: z.number().int().min(1).max(9).optional().describe("Png compression level 1-9, default 6."),
  })
  .strict();
export type PdfToImageOptionsInput = z.infer<typeof PdfToImageOptionsInput>;

export const PdfToImageInput = z
  .object({
    pdfFileBase64String: z.string().min(1).describe("The pdf file to generate an image from, Base64 encoded."),
    options: PdfToImageOptionsInput.optional().describe("Rendering options for the generated image."),
  })
  .strict();
export type PdfToImageInput = z.infer<typeof PdfToImageInput>;

export const PdfWriteStringOptionsInput = z
  .object({
    text: z.string().describe("The text to write in the pdf."),
    textColor: colorSchema.optional().describe("Rgb color of the written text."),
    font: fontSchema.optional().describe("Font used to style the written text."),
    pageNumber: z.number().int().min(1).optional().describe("Page to write on, default first page."),
    xPosition: z.number().optional().describe("X axis position in reference to xOrigin."),
    yPosition: z.number().optional().describe("Y axis position in reference to yOrigin."),
    xOrigin: originPointSchema.optional(),
    yOrigin: originPointSchema.optional(),
  })
  .strict();
export type PdfWriteStringOptionsInput = z.infer<typeof PdfWriteStringOptionsInput>;

export const PdfWriteStringInput = z
  .object({
    pdfFileBase64String: z.string().min(1).describe("The pdf file to add text to, Base64 encoded."),
    options: PdfWriteStringOptionsInput.describe("Options controlling text, position, color and font."),
    fontFileBase64String: z
      .string()
      .optional()
      .describe("Optional TrueType font file to embed, Base64 encoded."),
  })
  .strict();
export type PdfWriteStringInput = z.infer<typeof PdfWriteStringInput>;

export const WkHtmlToPdfInput = z
  .object({
    url: z.string().url().optional().describe("Url to render. Takes precedence over htmlBase64String."),
    htmlBase64String: z.string().optional().describe("Html document to render, Base64 encoded."),
    wkHtmlToPdfArguments: z
      .record(z.string(), z.string().nullable())
      .optional()
      .describe("Command line arguments passed to wkhtmltopdf."),
    resources: resourcesSchema.optional(),
  })
  .strict()
  .refine((value) => Boolean(value.url) || Boolean(value.htmlBase64String), {
    message: "either url or htmlBase64String must be provided",
  });
export type WkHtmlToPdfInput = z.infer<typeof WkHtmlToPdfInput>;

export const XslFoInput = z
  .object({
    foDocumentBase64String: z.string().min(1).describe("The complete XSL-FO document, Base64 encoded."),
    resources: resourcesSchema.optional(),
    metadata: metadataSchema.optional().describe("Pdf document metadata and protection settings."),
  })
  .strict();
export type XslFoInput = z.infer<typeof XslFoInput>;

export const XslFoWithTransformInput = z
  .object({
    foDocumentBase64String: z.string().min(1).describe("The XSL-FO transform document, Base64 encoded."),
    xmlDataDocumentBase64String: z
      .string()
      .min(1)
      .describe("The xml data document the transform is applied on, Base64 encoded."),
    resources: resourcesSchema.optional(),
    metadata: metadataSchema.optional().describe("Pdf document metadata and protection settings."),
  })
  .strict();
export type XslFoWithTransformInput = z.infer<typeof XslFoWithTransformInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function makeTool<TInput, TOutput>(
  options: ClientOptions,
  config: {
    name: string;
    description: string;
    method: string;
    path: string;
    operationId: string;
    inputSchema: z.ZodType<TInput>;
    call: (client: PdfBrokerClient, input: TInput) => Promise<TOutput>;
  }
): McpTool<TInput, TOutput> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: async (input: TInput): Promise<TOutput> => {
      const parsed = config.inputSchema.parse(input);
      return config.call(new PdfBrokerClient(options), parsed);
    },
  };
}

export function createPdfIsUpTool(options: ClientOptions = {}): McpTool<PdfIsUpInput, PdfResponseDto> {
  return makeTool<PdfIsUpInput, PdfResponseDto>(options, {
    name: "pdf_is_up",
    description: "Verify the PdfBroker.io api is up and running.",
    method: "GET",
    path: "/api/pdf",
    operationId: "pdfIsUp",
    inputSchema: PdfIsUpInput,
    call: (client) => client.pdfIsUp(),
  });
}

export function createPdfConcatTool(options: ClientOptions = {}): McpTool<PdfConcatInput, PdfResponseDto> {
  return makeTool<PdfConcatInput, PdfResponseDto>(options, {
    name: "pdf_concat",
    description: "Concatenate two or more pdf documents into a single pdf document.",
    method: "POST",
    path: "/api/pdf/pdfconcat",
    operationId: "pdfConcat",
    inputSchema: PdfConcatInput,
    call: (client, value) => client.pdfConcat(value),
  });
}

export function createPdfToImageTool(options: ClientOptions = {}): McpTool<PdfToImageInput, ImageResponseDto> {
  return makeTool<PdfToImageInput, ImageResponseDto>(options, {
    name: "pdf_to_image",
    description: "Generate an image of a page in an existing pdf document.",
    method: "POST",
    path: "/api/pdf/pdftoimage",
    operationId: "pdfToImage",
    inputSchema: PdfToImageInput,
    call: (client, value) => client.pdfToImage(value),
  });
}

export function createPdfWriteStringTool(options: ClientOptions = {}): McpTool<PdfWriteStringInput, PdfResponseDto> {
  return makeTool<PdfWriteStringInput, PdfResponseDto>(options, {
    name: "pdf_write_string",
    description: "Write a string on a page in a pdf document with optional color, font and position.",
    method: "POST",
    path: "/api/pdf/pdfwritestring",
    operationId: "pdfWriteString",
    inputSchema: PdfWriteStringInput,
    call: (client, value) => client.pdfWriteString(value),
  });
}

export function createWkHtmlToPdfTool(options: ClientOptions = {}): McpTool<WkHtmlToPdfInput, PdfResponseDto> {
  return makeTool<WkHtmlToPdfInput, PdfResponseDto>(options, {
    name: "wkhtml_to_pdf",
    description: "Generate a pdf file from a url or a Base64 encoded html document using wkhtmltopdf.",
    method: "POST",
    path: "/api/pdf/wkhtmltopdf",
    operationId: "wkHtmlToPdf",
    inputSchema: WkHtmlToPdfInput,
    call: (client, value) => client.wkHtmlToPdf(value),
  });
}

export function createXslFoTool(options: ClientOptions = {}): McpTool<XslFoInput, PdfResponseDto> {
  return makeTool<XslFoInput, PdfResponseDto>(options, {
    name: "xsl_fo",
    description: "Create a pdf file from a complete XSL-FO document with optional resources and metadata.",
    method: "POST",
    path: "/api/pdf/xslfo",
    operationId: "xslFo",
    inputSchema: XslFoInput,
    call: (client, value) => client.xslFo(value),
  });
}

export function createXslFoWithTransformTool(
  options: ClientOptions = {}
): McpTool<XslFoWithTransformInput, PdfResponseDto> {
  return makeTool<XslFoWithTransformInput, PdfResponseDto>(options, {
    name: "xsl_fo_with_transform",
    description: "Create a pdf file by transforming an xml data document with an XSL-FO transform document.",
    method: "POST",
    path: "/api/pdf/xslfowithtransform",
    operationId: "xslFoWithTransform",
    inputSchema: XslFoWithTransformInput,
    call: (client, value) => client.xslFoWithTransform(value),
  });
}

export const MCP_TOOLS = [
  createPdfIsUpTool(),
  createPdfConcatTool(),
  createPdfToImageTool(),
  createPdfWriteStringTool(),
  createWkHtmlToPdfTool(),
  createXslFoTool(),
  createXslFoWithTransformTool(),
] as const;

export function findTool(name: string): (typeof MCP_TOOLS)[number] | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
