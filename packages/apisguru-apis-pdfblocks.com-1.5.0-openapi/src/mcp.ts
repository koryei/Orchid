import { z } from "zod";
import {
  PdfBlocksClient,
  type ClientOptions,
  type FilePart,
  type PdfResult,
} from "./client.js";

const fileSchema = z
  .union([z.instanceof(Uint8Array), z.string().min(1)])
  .describe("The input PDF document as raw bytes or a non-empty inline payload.");

const passwordSchema = z
  .string()
  .min(4)
  .max(32)
  .regex(/^[\x20-\x7e]{4,32}$/, "Password must be 4-32 printable ASCII characters.")
  .describe("The password required to open the file.");

const encryptionAlgorithmSchema = z
  .enum(["AES-128", "AES-256"])
  .optional()
  .describe("The algorithm used to encrypt the PDF document.");

const pageNumberSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("1-based page number. Defaults to the first or last page of the document.");

export const AddPasswordInput = z
  .object({
    file: fileSchema,
    password: passwordSchema,
    encryptionAlgorithm: encryptionAlgorithmSchema,
  })
  .strict();

export const AddRestrictionsInput = z
  .object({
    file: fileSchema,
    ownerPassword: passwordSchema,
    userPassword: z
      .string()
      .min(4)
      .max(32)
      .regex(/^[\x20-\x7e]{4,32}$/)
      .optional()
      .describe("The password required to open the PDF document."),
    encryptionAlgorithm: encryptionAlgorithmSchema,
    allowAccessibility: z.boolean().optional(),
    allowAssembleDocument: z.boolean().optional(),
    allowChangeContent: z.boolean().optional(),
    allowCommentAndFillForm: z.boolean().optional(),
    allowCopyContent: z.boolean().optional(),
    allowFillForm: z.boolean().optional(),
    allowPrint: z.boolean().optional(),
    allowPrintHighResolution: z.boolean().optional(),
  })
  .strict();

export const AddImageWatermarkInput = z
  .object({
    file: fileSchema,
    image: z
      .union([z.instanceof(Uint8Array), z.string().min(1)])
      .describe("The PNG or JPEG image to add as a watermark."),
    margin: z.number().min(0).optional().describe("Distance in inches from the page border."),
    transparency: z.number().int().min(0).max(100).optional(),
  })
  .strict();

export const AddTextWatermarkInput = z
  .object({
    file: fileSchema,
    line1: z.string().max(32).describe("The first line of text of the watermark."),
    line2: z.string().max(32).optional(),
    line3: z.string().max(32).optional(),
    color: z.enum(["Red", "Blue", "Gray", "Black"]).optional(),
    margin: z.number().min(0).optional(),
    template: z.number().int().min(1001).max(66537).optional(),
    transparency: z.number().int().min(0).max(100).optional(),
  })
  .strict();

export const PageRangeInput = z
  .object({
    file: fileSchema,
    firstPage: pageNumberSchema,
    lastPage: pageNumberSchema,
  })
  .strict();

export const MergeDocumentsInput = z
  .object({
    file: z
      .array(z.union([z.instanceof(Uint8Array), z.string().min(1)]))
      .min(1)
      .describe("The PDF documents, merged in array order."),
  })
  .strict();

export const RemovePasswordInput = z
  .object({
    file: fileSchema,
    password: z.string().min(1).max(256).describe("The password required to open the file."),
  })
  .strict();

export const SingleFileInput = z.object({ file: fileSchema }).strict();

export const RotatePagesInput = z
  .object({
    file: fileSchema,
    angle: z.union([
      z.literal(0),
      z.literal(90),
      z.literal(180),
      z.literal(270),
      z.literal(-90),
      z.literal(-180),
      z.literal(-270),
    ]),
    firstPage: pageNumberSchema,
    lastPage: pageNumberSchema,
  })
  .strict();

export type AddPasswordInput = z.infer<typeof AddPasswordInput>;
export type AddRestrictionsInput = z.infer<typeof AddRestrictionsInput>;
export type AddImageWatermarkInput = z.infer<typeof AddImageWatermarkInput>;
export type AddTextWatermarkInput = z.infer<typeof AddTextWatermarkInput>;
export type PageRangeInput = z.infer<typeof PageRangeInput>;
export type MergeDocumentsInput = z.infer<typeof MergeDocumentsInput>;
export type RemovePasswordInput = z.infer<typeof RemovePasswordInput>;
export type SingleFileInput = z.infer<typeof SingleFileInput>;
export type RotatePagesInput = z.infer<typeof RotatePagesInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<PdfResult>;
}

/** Heterogeneous view of an MCP tool used by the registry. */
export interface AnyMcpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: never) => Promise<PdfResult>;
}

function asFilePart(value: Uint8Array | string): FilePart {
  return typeof value === "string" ? new Blob([value], { type: "application/pdf" }) : value;
}

export function createAddPasswordTool(options: ClientOptions = {}): McpTool<AddPasswordInput> {
  return {
    name: "add_password",
    description: "Protect a PDF document with a password so it can no longer be opened freely.",
    method: "POST",
    path: "/v1/add_password",
    operationId: "addPasswordV1",
    inputSchema: AddPasswordInput,
    handler: async (input) => {
      const parsed = AddPasswordInput.parse(input);
      return new PdfBlocksClient(options).addPassword({
        file: asFilePart(parsed.file),
        password: parsed.password,
        encryptionAlgorithm: parsed.encryptionAlgorithm,
      });
    },
  };
}

export function createAddRestrictionsTool(options: ClientOptions = {}): McpTool<AddRestrictionsInput> {
  return {
    name: "add_restrictions",
    description: "Add restrictions that prevent copying, printing and modifying a PDF document.",
    method: "POST",
    path: "/v1/add_restrictions",
    operationId: "addRestrictionsV1",
    inputSchema: AddRestrictionsInput,
    handler: async (input) => {
      const parsed = AddRestrictionsInput.parse(input);
      return new PdfBlocksClient(options).addRestrictions({
        file: asFilePart(parsed.file),
        ownerPassword: parsed.ownerPassword,
        userPassword: parsed.userPassword,
        encryptionAlgorithm: parsed.encryptionAlgorithm,
        allowAccessibility: parsed.allowAccessibility,
        allowAssembleDocument: parsed.allowAssembleDocument,
        allowChangeContent: parsed.allowChangeContent,
        allowCommentAndFillForm: parsed.allowCommentAndFillForm,
        allowCopyContent: parsed.allowCopyContent,
        allowFillForm: parsed.allowFillForm,
        allowPrint: parsed.allowPrint,
        allowPrintHighResolution: parsed.allowPrintHighResolution,
      });
    },
  };
}

export function createAddImageWatermarkTool(
  options: ClientOptions = {}
): McpTool<AddImageWatermarkInput> {
  return {
    name: "add_image_watermark",
    description: "Add a PNG or JPEG image watermark to each page of a PDF document.",
    method: "POST",
    path: "/v1/add_watermark/image",
    operationId: "addImageWatermarkV1",
    inputSchema: AddImageWatermarkInput,
    handler: async (input) => {
      const parsed = AddImageWatermarkInput.parse(input);
      return new PdfBlocksClient(options).addImageWatermark({
        file: asFilePart(parsed.file),
        image: asFilePart(parsed.image),
        margin: parsed.margin,
        transparency: parsed.transparency,
      });
    },
  };
}

export function createAddTextWatermarkTool(
  options: ClientOptions = {}
): McpTool<AddTextWatermarkInput> {
  return {
    name: "add_text_watermark",
    description: "Add a templated text watermark to each page of a PDF document.",
    method: "POST",
    path: "/v1/add_watermark/text",
    operationId: "addTextWatermarkV1",
    inputSchema: AddTextWatermarkInput,
    handler: async (input) => {
      const parsed = AddTextWatermarkInput.parse(input);
      return new PdfBlocksClient(options).addTextWatermark({
        file: asFilePart(parsed.file),
        line1: parsed.line1,
        line2: parsed.line2,
        line3: parsed.line3,
        color: parsed.color,
        margin: parsed.margin,
        template: parsed.template,
        transparency: parsed.transparency,
      });
    },
  };
}

export function createExtractPagesTool(options: ClientOptions = {}): McpTool<PageRangeInput> {
  return {
    name: "extract_pages",
    description: "Extract one or more pages from a PDF document into a new PDF document.",
    method: "POST",
    path: "/v1/extract_pages",
    operationId: "extractPagesV1",
    inputSchema: PageRangeInput,
    handler: async (input) => {
      const parsed = PageRangeInput.parse(input);
      return new PdfBlocksClient(options).extractPages({
        file: asFilePart(parsed.file),
        firstPage: parsed.firstPage,
        lastPage: parsed.lastPage,
      });
    },
  };
}

export function createMergeDocumentsTool(
  options: ClientOptions = {}
): McpTool<MergeDocumentsInput> {
  return {
    name: "merge_documents",
    description: "Combine multiple PDF documents into a single PDF document.",
    method: "POST",
    path: "/v1/merge_documents",
    operationId: "mergeDocumentsV1",
    inputSchema: MergeDocumentsInput,
    handler: async (input) => {
      const parsed = MergeDocumentsInput.parse(input);
      return new PdfBlocksClient(options).mergeDocuments({
        file: parsed.file.map(asFilePart),
      });
    },
  };
}

export function createRemovePagesTool(options: ClientOptions = {}): McpTool<PageRangeInput> {
  return {
    name: "remove_pages",
    description: "Remove one or more pages from a PDF document.",
    method: "POST",
    path: "/v1/remove_pages",
    operationId: "removePagesV1",
    inputSchema: PageRangeInput,
    handler: async (input) => {
      const parsed = PageRangeInput.parse(input);
      return new PdfBlocksClient(options).removePages({
        file: asFilePart(parsed.file),
        firstPage: parsed.firstPage,
        lastPage: parsed.lastPage,
      });
    },
  };
}

export function createRemovePasswordTool(
  options: ClientOptions = {}
): McpTool<RemovePasswordInput> {
  return {
    name: "remove_password",
    description: "Remove the password from an encrypted PDF document.",
    method: "POST",
    path: "/v1/remove_password",
    operationId: "removePasswordV1",
    inputSchema: RemovePasswordInput,
    handler: async (input) => {
      const parsed = RemovePasswordInput.parse(input);
      return new PdfBlocksClient(options).removePassword({
        file: asFilePart(parsed.file),
        password: parsed.password,
      });
    },
  };
}

export function createRemoveRestrictionsTool(
  options: ClientOptions = {}
): McpTool<SingleFileInput> {
  return {
    name: "remove_restrictions",
    description: "Remove all the restrictions from a PDF document.",
    method: "POST",
    path: "/v1/remove_restrictions",
    operationId: "removeRestrictionsV1",
    inputSchema: SingleFileInput,
    handler: async (input) => {
      const parsed = SingleFileInput.parse(input);
      return new PdfBlocksClient(options).removeRestrictions({ file: asFilePart(parsed.file) });
    },
  };
}

export function createRemoveSignaturesTool(
  options: ClientOptions = {}
): McpTool<SingleFileInput> {
  return {
    name: "remove_signatures",
    description: "Remove the cryptographic signatures and timestamps from a PDF document.",
    method: "POST",
    path: "/v1/remove_signatures",
    operationId: "removeSignaturesV1",
    inputSchema: SingleFileInput,
    handler: async (input) => {
      const parsed = SingleFileInput.parse(input);
      return new PdfBlocksClient(options).removeSignatures({ file: asFilePart(parsed.file) });
    },
  };
}

export function createReversePagesTool(options: ClientOptions = {}): McpTool<SingleFileInput> {
  return {
    name: "reverse_pages",
    description: "Reverse the order of the pages of a PDF document.",
    method: "POST",
    path: "/v1/reverse_pages",
    operationId: "reversePagesV1",
    inputSchema: SingleFileInput,
    handler: async (input) => {
      const parsed = SingleFileInput.parse(input);
      return new PdfBlocksClient(options).reversePages({ file: asFilePart(parsed.file) });
    },
  };
}

export function createRotatePagesTool(options: ClientOptions = {}): McpTool<RotatePagesInput> {
  return {
    name: "rotate_pages",
    description: "Rotate one or more pages in a PDF document by a multiple of 90 degrees.",
    method: "POST",
    path: "/v1/rotate_pages",
    operationId: "rotatePagesV1",
    inputSchema: RotatePagesInput,
    handler: async (input) => {
      const parsed = RotatePagesInput.parse(input);
      return new PdfBlocksClient(options).rotatePages({
        file: asFilePart(parsed.file),
        angle: parsed.angle,
        firstPage: parsed.firstPage,
        lastPage: parsed.lastPage,
      });
    },
  };
}

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createAddPasswordTool(),
  createAddRestrictionsTool(),
  createAddImageWatermarkTool(),
  createAddTextWatermarkTool(),
  createExtractPagesTool(),
  createMergeDocumentsTool(),
  createRemovePagesTool(),
  createRemovePasswordTool(),
  createRemoveRestrictionsTool(),
  createRemoveSignaturesTool(),
  createReversePagesTool(),
  createRotatePagesTool(),
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
