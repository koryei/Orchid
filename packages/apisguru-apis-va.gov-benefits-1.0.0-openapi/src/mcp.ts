import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type DocumentUploadMetadata,
  type DocumentUploadPath,
  type DocumentUploadStatus,
  type DocumentUploadStatusReport,
  type DocumentValidationResult,
  type UploadReceipt,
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

/** Semantic MCP server exposing every operation of the Benefits Intake API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-va.gov-benefits-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const uuidSchema = z
  .string()
  .uuid()
  .describe("Upload identifier (GUID) returned by a previous create upload request");

const statusOverrideSchema = z
  .enum(["pending", "uploaded", "received", "processing", "success", "vbms", "error"])
  .optional()
  .describe("Sandbox only: simulate a status transition for the submission");

const businessLineSchema = z
  .enum(["CMP", "PMC", "INS", "EDU", "VRE", "BVA", "FID", "NCA", "OTH"])
  .optional()
  .describe("Business line routing the claim; OTH is treated as CMP");

const metadataSchema = z
  .object({
    veteranFirstName: z
      .string()
      .regex(/^[a-zA-Z\-/\s]{1,50}$/)
      .describe("Veteran first name, at most 50 characters"),
    veteranLastName: z
      .string()
      .regex(/^[a-zA-Z\-/\s]{1,50}$/)
      .describe("Veteran last name, at most 50 characters"),
    fileNumber: z
      .string()
      .regex(/^\d{8,9}$/)
      .describe("Veteran file number: 8 or 9 digits, no punctuation"),
    zipCode: z
      .string()
      .regex(/^\d{5}(-\d{4})?$|^00000$/)
      .describe("Veteran zip code (XXXXX or XXXXX-XXXX); 00000 for non-US addresses"),
    source: z.string().min(1).describe("System, installation, or entity submitting the document"),
    docType: z.string().min(1).optional().describe("VBA form number of the document, e.g. 21-22"),
    businessLine: businessLineSchema,
  })
  .strict();

const base64PdfSchema = z
  .string()
  .min(1)
  .describe("Base64-encoded PDF bytes (single document, no data URL prefix)");

const putInputSchema = z
  .object({
    metadata: metadataSchema,
    content: base64PdfSchema,
    attachments: z
      .array(base64PdfSchema)
      .optional()
      .describe("Additional base64-encoded PDF attachments"),
    contentMd5: z
      .string()
      .optional()
      .describe("Base64-encoded 128-bit MD5 digest of the payload, for integrity control"),
    location: z
      .string()
      .url()
      .optional()
      .describe("Signed upload location from POST /uploads; defaults to the configured base URL"),
  })
  .strict();

const emptyInputSchema = z.object({}).strict();

const reportInputSchema = z
  .object({
    ids: z
      .array(uuidSchema)
      .min(1)
      .max(1000)
      .describe("GUIDs of previous submissions to report on (1-1000 entries)"),
  })
  .strict();

const validateInputSchema = z
  .object({
    document: base64PdfSchema.describe("Base64-encoded PDF to validate, max 100 MB"),
  })
  .strict();

const statusInputSchema = z
  .object({
    id: uuidSchema,
    statusOverride: statusOverrideSchema,
  })
  .strict();

const downloadInputSchema = z
  .object({
    id: uuidSchema,
  })
  .strict();

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "put_benefits_document_upload",
      description:
        "Stages a multipart document package (JSON metadata, one PDF document, optional PDF attachments) at the signed upload location (PUT /path).",
      method: "PUT",
      path: "/path",
      operationId: "putBenefitsDocumentUpload",
      inputSchema: putInputSchema,
      handler: (input) =>
        run(putInputSchema, input, async (parsed): Promise<UploadReceipt> => {
          const metadata: DocumentUploadMetadata = {
            veteranFirstName: parsed.metadata.veteranFirstName,
            veteranLastName: parsed.metadata.veteranLastName,
            fileNumber: parsed.metadata.fileNumber,
            zipCode: parsed.metadata.zipCode,
            source: parsed.metadata.source,
            docType: parsed.metadata.docType,
            businessLine: parsed.metadata.businessLine,
          };
          return client.putBenefitsDocumentUpload({
            metadata,
            content: decodeBase64(parsed.content),
            attachments: (parsed.attachments ?? []).map(decodeBase64),
            contentMd5: parsed.contentMd5,
            location: parsed.location,
          });
        }),
    },
    {
      name: "post_benefits_document_upload",
      description:
        "Creates a submission and returns its GUID plus the signed location to which the payload must be uploaded (POST /uploads).",
      method: "POST",
      path: "/uploads",
      operationId: "postBenefitsDocumentUpload",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(emptyInputSchema, input, async (): Promise<DocumentUploadPath> =>
          client.postBenefitsDocumentUpload()
        ),
    },
    {
      name: "get_benefits_document_upload_status_report",
      description:
        "Returns the cached (one hour) status report for up to 1000 previously created submissions (POST /uploads/report).",
      method: "POST",
      path: "/uploads/report",
      operationId: "getBenefitsDocumentUploadStatusReport",
      inputSchema: reportInputSchema,
      handler: (input) =>
        run(reportInputSchema, input, async (parsed): Promise<DocumentUploadStatusReport> =>
          client.getBenefitsDocumentUploadStatusReport({ ids: parsed.ids })
        ),
    },
    {
      name: "post_benefits_document_upload_validate_document",
      description:
        "Validates one PDF (valid PDF, no user password, at most 100 MB, at most 21in x 21in) before submission (POST /uploads/validate_document).",
      method: "POST",
      path: "/uploads/validate_document",
      operationId: "postBenefitsDocumentUploadValidateDocument",
      inputSchema: validateInputSchema,
      handler: (input) =>
        run(validateInputSchema, input, async (parsed): Promise<DocumentValidationResult> =>
          client.postBenefitsDocumentUploadValidateDocument(decodeBase64(parsed.document))
        ),
    },
    {
      name: "get_benefits_document_upload_status",
      description:
        "Returns the real-time status of one submission; in the sandbox a Status-Override header simulates transitions (GET /uploads/{id}).",
      method: "GET",
      path: "/uploads/{id}",
      operationId: "getBenefitsDocumentUploadStatus",
      inputSchema: statusInputSchema,
      handler: (input) =>
        run(statusInputSchema, input, async (parsed): Promise<DocumentUploadStatus> =>
          client.getBenefitsDocumentUploadStatus(parsed.id, {
            statusOverride: parsed.statusOverride,
          })
        ),
    },
    {
      name: "get_benefits_document_upload_download",
      description:
        "Returns a zip of every document and metadata the server parsed from a submission, base64 encoded; testing environments only (GET /uploads/{id}/download).",
      method: "GET",
      path: "/uploads/{id}/download",
      operationId: "getBenefitsDocumentUploadDownload",
      inputSchema: downloadInputSchema,
      handler: (input) =>
        run(downloadInputSchema, input, async (parsed): Promise<string> => {
          const bytes = await client.getBenefitsDocumentUploadDownload(parsed.id);
          return encodeBase64(bytes);
        }),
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
