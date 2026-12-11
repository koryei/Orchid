/**
 * Semantic MCP server for the DocSpring API v1.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Raw tool input is guarded against prototype pollution before Zod parses it.
 */
import { z } from "zod";
import { ApiError, DocspringClient, assertSafePayload, type JsonObject } from "./client";

/** A free-form JSON object payload; keys are strings, values are caller-supplied. */
const jsonObjectSchema = z.record(z.string(), z.unknown()) as unknown as z.ZodType<JsonObject>;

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
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  /** Executes the tool against the bound SDK client. */
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the DocSpring API v1. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-formapi.io-v1-openapi";
const SERVER_VERSION = "v1";

const emptySchema = z.object({}).strict();

const combinedSubmissionIdSchema = z
  .object({
    combined_submission_id: z
      .string()
      .min(1)
      .describe("Combined submission id (example: com_000000000000000001)."),
  })
  .strict();

const dataRequestIdSchema = z
  .object({
    data_request_id: z
      .string()
      .min(1)
      .describe("Submission data request id (example: drq_000000000000000001)."),
  })
  .strict();

const folderIdSchema = z
  .object({ folder_id: z.string().min(1).describe("Folder id (example: fld_000000000000000001).") })
  .strict();

const submissionIdSchema = z
  .object({
    submission_id: z.string().min(1).describe("Submission id (example: sub_000000000000000001)."),
  })
  .strict();

const templateIdSchema = z
  .object({
    template_id: z.string().min(1).describe("Template id (example: tpl_000000000000000001)."),
  })
  .strict();

const paginationSchema = z
  .object({
    page: z.number().int().min(1).describe("Page number (default: 1).").optional(),
    per_page: z
      .number()
      .int()
      .min(1)
      .max(50)
      .describe("Items per page, 1-50 (default: 50).")
      .optional(),
  })
  .strict();

const submissionListQuerySchema = z
  .object({
    cursor: z.string().describe("Opaque cursor returned by a previous page.").optional(),
    limit: z.number().describe("Maximum number of submissions to return.").optional(),
    created_after: z.string().describe("Only submissions created after this timestamp.").optional(),
    created_before: z
      .string()
      .describe("Only submissions created before this timestamp.")
      .optional(),
    type: z.string().describe("Filter by submission type (example: test).").optional(),
    include_data: z.boolean().describe("Include the submitted data in each record.").optional(),
  })
  .strict();

const sourcePdfSchema = z.union([
  z
    .object({
      type: z.enum(["submission", "combined_submission", "template", "custom_file"]),
      id: z.string().min(1),
    })
    .strict(),
  z.object({ type: z.literal("url"), url: z.string().url() }).strict(),
]);

const templateSchema = z
  .object({
    name: z.string().min(1).describe("Template name."),
    document: z
      .object({
        id: z.string().min(1).describe("Cached upload id."),
        storage: z.literal("cache"),
        metadata: z
          .object({
            filename: z.string().min(1),
            mime_type: z.literal("application/pdf"),
            size: z.number().int().nonnegative(),
          })
          .strict(),
      })
      .strict()
      .describe("Cached document reference for the template.")
      .optional(),
    description: z.string().nullable().optional(),
    html: z.string().nullable().optional(),
    scss: z.string().nullable().optional(),
    header_html: z.string().nullable().optional(),
    footer_html: z.string().nullable().optional(),
    expiration_interval: z.enum(["minutes", "hours", "days"]).optional(),
    expire_after: z.number().optional(),
    expire_submissions: z.boolean().optional(),
    allow_additional_properties: z.boolean().optional(),
    editable_submissions: z.boolean().optional(),
    public_submissions: z.boolean().optional(),
    public_web_form: z.boolean().optional(),
    redirect_url: z.string().nullable().optional(),
    slack_webhook_url: z.string().nullable().optional(),
    webhook_url: z.string().nullable().optional(),
    template_type: z.enum(["pdf", "html"]).optional(),
  })
  .strict();

const templateDataSchema = z
  .object({
    allow_additional_properties: z.boolean().optional(),
    description: z.string().nullable().optional(),
    editable_submissions: z.boolean().optional(),
    expiration_interval: z.enum(["minutes", "hours", "days"]).optional(),
    expire_after: z.number().optional(),
    expire_submissions: z.boolean().optional(),
    footer_html: z.string().nullable().optional(),
    header_html: z.string().nullable().optional(),
    html: z.string().nullable().optional(),
    name: z.string().nullable().optional(),
    public_submissions: z.boolean().optional(),
    public_web_form: z.boolean().optional(),
    redirect_url: z.string().nullable().optional(),
    scss: z.string().nullable().optional(),
    slack_webhook_url: z.string().nullable().optional(),
    webhook_url: z.string().nullable().optional(),
  })
  .strict();

const dataRequestFieldsSchema = z
  .object({
    auth_phone_number_hash: z.string().nullable().optional(),
    auth_provider: z.string().nullable().optional(),
    auth_second_factor_type: z
      .enum(["none", "phone_number", "totp", "mobile_push", "security_key", "fingerprint"])
      .optional(),
    auth_session_id_hash: z.string().nullable().optional(),
    auth_session_started_at: z.string().nullable().optional(),
    auth_type: z
      .enum(["none", "password", "oauth", "email_link", "phone_number", "ldap", "saml"])
      .optional(),
    auth_user_id_hash: z.string().nullable().optional(),
    auth_username_hash: z.string().nullable().optional(),
    email: z.string().nullable().optional(),
    fields: z.array(z.string()).optional(),
    metadata: jsonObjectSchema.optional(),
    name: z.string().nullable().optional(),
    order: z.number().int().optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

/**
 * Guard raw tool input before Zod parses it: Zod object parsing silently drops
 * `__proto__` keys, so a pollution attempt must be refused up front instead of
 * being quietly discarded.
 */
export function guardToolInput(input: unknown): McpToolResult | null {
  try {
    assertSafePayload(input);
    return null;
  } catch (error) {
    return errorResult(error);
  }
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const guarded = guardToolInput(input);
  if (guarded !== null) {
    return guarded;
  }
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

/** Tool catalogue bound to a specific SDK client (100% of OpenAPI operations). */
export function createMcpTools(client: DocspringClient): readonly McpTool[] {
  return [
    {
      name: "test_authentication",
      description:
        'Test that the configured API token is valid via GET /authentication. Returns { status: "success" } when authorised.',
      method: "GET",
      path: "/authentication",
      operationId: "testAuthentication",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.testAuthentication()),
    },
    {
      name: "list_combined_submissions",
      description:
        "Enumerate all combined submissions via GET /combined_submissions, with page/per_page pagination.",
      method: "GET",
      path: "/combined_submissions",
      operationId: "listCombinedSubmissions",
      inputSchema: paginationSchema,
      handler: (input) =>
        run(paginationSchema, input, async (parsed) => client.listCombinedSubmissions(parsed)),
    },
    {
      name: "combine_submissions",
      description:
        "Merge already-generated submission PDFs into one combined submission via POST /combined_submissions.",
      method: "POST",
      path: "/combined_submissions",
      operationId: "combineSubmissions",
      inputSchema: z
        .object({
          submission_ids: z.array(z.string().min(1)).min(1).describe("Submission ids to merge."),
          expires_in: z.number().int().optional(),
          metadata: jsonObjectSchema.optional(),
          password: z.string().optional(),
          test: z.boolean().optional(),
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            submission_ids: z.array(z.string().min(1)).min(1),
            expires_in: z.number().int().optional(),
            metadata: jsonObjectSchema.optional(),
            password: z.string().optional(),
            test: z.boolean().optional(),
          })
          .strict();
        return run(schema, input, async (parsed) => client.combineSubmissions(parsed));
      },
    },
    {
      name: "expire_combined_submission",
      description:
        "Expire a combined submission via DELETE /combined_submissions/{combined_submission_id}. Requires a live API token.",
      method: "DELETE",
      path: "/combined_submissions/{combined_submission_id}",
      operationId: "expireCombinedSubmission",
      inputSchema: combinedSubmissionIdSchema,
      handler: (input) =>
        run(combinedSubmissionIdSchema, input, async (parsed) =>
          client.expireCombinedSubmission(parsed.combined_submission_id)
        ),
    },
    {
      name: "get_combined_submission",
      description:
        "Check the status of a combined submission (merged PDFs) via GET /combined_submissions/{combined_submission_id}.",
      method: "GET",
      path: "/combined_submissions/{combined_submission_id}",
      operationId: "getCombinedSubmission",
      inputSchema: combinedSubmissionIdSchema,
      handler: (input) =>
        run(combinedSubmissionIdSchema, input, async (parsed) =>
          client.getCombinedSubmission(parsed.combined_submission_id)
        ),
    },
    {
      name: "combine_pdfs",
      description:
        "Merge submission PDFs, template PDFs, custom files or remote URLs into a combined submission via POST /combined_submissions?v=2.",
      method: "POST",
      path: "/combined_submissions?v=2",
      operationId: "combinePdfs",
      inputSchema: z
        .object({
          source_pdfs: z.array(sourcePdfSchema).min(1).describe("PDF sources to merge."),
          delete_custom_files: z.boolean().optional(),
          expires_in: z.number().int().optional(),
          metadata: jsonObjectSchema.optional(),
          password: z.string().optional(),
          test: z.boolean().optional(),
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            source_pdfs: z.array(sourcePdfSchema).min(1),
            delete_custom_files: z.boolean().optional(),
            expires_in: z.number().int().optional(),
            metadata: jsonObjectSchema.optional(),
            password: z.string().optional(),
            test: z.boolean().optional(),
          })
          .strict();
        return run(schema, input, async (parsed) => client.combinePdfs(parsed));
      },
    },
    {
      name: "create_custom_file_from_upload",
      description:
        "Create a custom file from a cached presign upload via POST /custom_files. Returns the custom file id and url.",
      method: "POST",
      path: "/custom_files",
      operationId: "createCustomFileFromUpload",
      inputSchema: z
        .object({
          cache_id: z.string().min(1).describe("Cached upload id, e.g. 00000000000000001.pdf."),
        })
        .strict(),
      handler: (input) => {
        const schema = z.object({ cache_id: z.string().min(1) }).strict();
        return run(schema, input, async (parsed) => client.createCustomFileFromUpload(parsed));
      },
    },
    {
      name: "get_data_request",
      description: "Look up a submission data request via GET /data_requests/{data_request_id}.",
      method: "GET",
      path: "/data_requests/{data_request_id}",
      operationId: "getDataRequest",
      inputSchema: dataRequestIdSchema,
      handler: (input) =>
        run(dataRequestIdSchema, input, async (parsed) =>
          client.getDataRequest(parsed.data_request_id)
        ),
    },
    {
      name: "update_data_request",
      description: "Update a submission data request via PUT /data_requests/{data_request_id}.",
      method: "PUT",
      path: "/data_requests/{data_request_id}",
      operationId: "updateDataRequest",
      inputSchema: z
        .object({
          data_request_id: z.string().min(1),
          data_request: dataRequestFieldsSchema.describe("Attributes to update."),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ data_request_id: z.string().min(1), data_request: dataRequestFieldsSchema })
            .strict(),
          input,
          async (parsed) =>
            client.updateDataRequest(
              parsed.data_request_id,
              parsed.data_request as unknown as JsonObject
            )
        ),
    },
    {
      name: "create_data_request_token",
      description:
        "Create a new data request token for form authentication via POST /data_requests/{data_request_id}/tokens.",
      method: "POST",
      path: "/data_requests/{data_request_id}/tokens",
      operationId: "createDataRequestToken",
      inputSchema: dataRequestIdSchema,
      handler: (input) =>
        run(dataRequestIdSchema, input, async (parsed) =>
          client.createDataRequestToken(parsed.data_request_id)
        ),
    },
    {
      name: "list_folders",
      description:
        "Get a list of all folders via GET /folders/, optionally filtered by parent folder id.",
      method: "GET",
      path: "/folders/",
      operationId: "listFolders",
      inputSchema: z
        .object({ parent_folder_id: z.string().describe("Filter by folder id.").optional() })
        .strict(),
      handler: (input) =>
        run(
          z.object({ parent_folder_id: z.string().optional() }).strict(),
          input,
          async (parsed) => client.listFolders(parsed)
        ),
    },
    {
      name: "create_folder",
      description: "Create a folder via POST /folders/.",
      method: "POST",
      path: "/folders/",
      operationId: "createFolder",
      inputSchema: z
        .object({
          folder: z
            .object({
              name: z.string().min(1).describe("Folder name."),
              parent_folder_id: z.string().optional(),
            })
            .strict(),
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            folder: z
              .object({ name: z.string().min(1), parent_folder_id: z.string().optional() })
              .strict(),
          })
          .strict();
        return run(schema, input, async (parsed) => client.createFolder(parsed));
      },
    },
    {
      name: "delete_folder",
      description: "Delete an empty folder via DELETE /folders/{folder_id}.",
      method: "DELETE",
      path: "/folders/{folder_id}",
      operationId: "deleteFolder",
      inputSchema: folderIdSchema,
      handler: (input) =>
        run(folderIdSchema, input, async (parsed) => client.deleteFolder(parsed.folder_id)),
    },
    {
      name: "move_folder",
      description: "Move a folder into another folder via POST /folders/{folder_id}/move.",
      method: "POST",
      path: "/folders/{folder_id}/move",
      operationId: "moveFolderToFolder",
      inputSchema: z
        .object({ folder_id: z.string().min(1), parent_folder_id: z.string().optional() })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ folder_id: z.string().min(1), parent_folder_id: z.string().optional() })
            .strict(),
          input,
          async (parsed) =>
            client.moveFolderToFolder(parsed.folder_id, {
              parent_folder_id: parsed.parent_folder_id,
            })
        ),
    },
    {
      name: "rename_folder",
      description: "Rename a folder via POST /folders/{folder_id}/rename.",
      method: "POST",
      path: "/folders/{folder_id}/rename",
      operationId: "renameFolder",
      inputSchema: z.object({ folder_id: z.string().min(1), name: z.string().min(1) }).strict(),
      handler: (input) =>
        run(
          z.object({ folder_id: z.string().min(1), name: z.string().min(1) }).strict(),
          input,
          async (parsed) => client.renameFolder(parsed.folder_id, { name: parsed.name })
        ),
    },
    {
      name: "list_submissions",
      description:
        "List all submissions via GET /submissions with cursor pagination and optional filters.",
      method: "GET",
      path: "/submissions",
      operationId: "listSubmissions",
      inputSchema: submissionListQuerySchema,
      handler: (input) =>
        run(submissionListQuerySchema, input, async (parsed) => client.listSubmissions(parsed)),
    },
    {
      name: "batch_generate_pdfs",
      description: "Generate multiple PDFs in one call via POST /submissions/batches.",
      method: "POST",
      path: "/submissions/batches",
      operationId: "batchGeneratePdfs",
      inputSchema: z.object({ batch: jsonObjectSchema.describe("Batch payload.") }).strict(),
      handler: (input) =>
        run(
          z.object({ batch: jsonObjectSchema }).strict(),
          input,
          async (parsed) => client.batchGeneratePdfs(parsed.batch)
        ),
    },
    {
      name: "get_submission_batch",
      description:
        "Check the status of a submission batch job via GET /submissions/batches/{submission_batch_id}.",
      method: "GET",
      path: "/submissions/batches/{submission_batch_id}",
      operationId: "getSubmissionBatch",
      inputSchema: z
        .object({
          submission_batch_id: z.string().min(1).describe("Submission batch id (sbb_...)."),
          include_submissions: z
            .boolean()
            .describe("Include the submissions in the response.")
            .optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              submission_batch_id: z.string().min(1),
              include_submissions: z.boolean().optional(),
            })
            .strict(),
          input,
          async (parsed) =>
            client.getSubmissionBatch(parsed.submission_batch_id, {
              include_submissions: parsed.include_submissions,
            })
        ),
    },
    {
      name: "expire_submission",
      description:
        "Expire a PDF submission via DELETE /submissions/{submission_id}. Requires a live API token.",
      method: "DELETE",
      path: "/submissions/{submission_id}",
      operationId: "expireSubmission",
      inputSchema: submissionIdSchema,
      handler: (input) =>
        run(submissionIdSchema, input, async (parsed) =>
          client.expireSubmission(parsed.submission_id)
        ),
    },
    {
      name: "get_submission",
      description:
        "Check the status of a PDF submission via GET /submissions/{submission_id}, optionally including the submitted data.",
      method: "GET",
      path: "/submissions/{submission_id}",
      operationId: "getSubmission",
      inputSchema: z
        .object({ submission_id: z.string().min(1), include_data: z.boolean().optional() })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ submission_id: z.string().min(1), include_data: z.boolean().optional() })
            .strict(),
          input,
          async (parsed) =>
            client.getSubmission(parsed.submission_id, { include_data: parsed.include_data })
        ),
    },
    {
      name: "list_templates",
      description:
        "Get a list of all templates via GET /templates, searchable by name and filterable by folder.",
      method: "GET",
      path: "/templates",
      operationId: "listTemplates",
      inputSchema: z
        .object({
          query: z.string().describe("Search by name.").optional(),
          parent_folder_id: z.string().describe("Filter by folder id.").optional(),
          page: z.number().int().min(1).optional(),
          per_page: z.number().int().min(1).max(50).optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              query: z.string().optional(),
              parent_folder_id: z.string().optional(),
              page: z.number().int().min(1).optional(),
              per_page: z.number().int().min(1).max(50).optional(),
            })
            .strict(),
          input,
          async (parsed) => client.listTemplates(parsed)
        ),
    },
    {
      name: "create_pdf_template",
      description:
        "Create a new PDF template with a form POST file upload via POST /templates (multipart/form-data).",
      method: "POST",
      path: "/templates",
      operationId: "createPDFTemplate",
      inputSchema: z
        .object({
          "template[name]": z.string().min(1).describe("Template name."),
          "template[document]": z.string().min(1).describe("Uploaded document reference."),
          "template[parent_folder_id]": z.string().optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              "template[name]": z.string().min(1),
              "template[document]": z.string().min(1),
              "template[parent_folder_id]": z.string().optional(),
            })
            .strict(),
          input,
          async (parsed) => client.createPDFTemplate(parsed)
        ),
    },
    {
      name: "get_template",
      description: "Check the status of an uploaded template via GET /templates/{template_id}.",
      method: "GET",
      path: "/templates/{template_id}",
      operationId: "getTemplate",
      inputSchema: templateIdSchema,
      handler: (input) =>
        run(templateIdSchema, input, async (parsed) => client.getTemplate(parsed.template_id)),
    },
    {
      name: "update_template",
      description: "Update a template via PUT /templates/{template_id}.",
      method: "PUT",
      path: "/templates/{template_id}",
      operationId: "updateTemplate",
      inputSchema: z
        .object({ template_id: z.string().min(1), template: templateDataSchema })
        .strict(),
      handler: (input) =>
        run(
          z.object({ template_id: z.string().min(1), template: templateDataSchema }).strict(),
          input,
          async (parsed) =>
            client.updateTemplate(parsed.template_id, {
              template: parsed.template as unknown as JsonObject,
            })
        ),
    },
    {
      name: "add_fields_to_template",
      description: "Add new fields to a template via PUT /templates/{template_id}/add_fields.",
      method: "PUT",
      path: "/templates/{template_id}/add_fields",
      operationId: "addFieldsToTemplate",
      inputSchema: z
        .object({
          template_id: z.string().min(1),
          fields: z.array(jsonObjectSchema).min(1).describe("Field definitions to add."),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ template_id: z.string().min(1), fields: z.array(jsonObjectSchema).min(1) })
            .strict(),
          input,
          async (parsed) =>
            client.addFieldsToTemplate(parsed.template_id, { fields: parsed.fields })
        ),
    },
    {
      name: "copy_template",
      description: "Copy a template via POST /templates/{template_id}/copy.",
      method: "POST",
      path: "/templates/{template_id}/copy",
      operationId: "copyTemplate",
      inputSchema: z
        .object({
          template_id: z.string().min(1),
          parent_folder_id: z.string().min(1).describe("Destination folder id."),
          name: z.string().optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              template_id: z.string().min(1),
              parent_folder_id: z.string().min(1),
              name: z.string().optional(),
            })
            .strict(),
          input,
          async (parsed) =>
            client.copyTemplate(parsed.template_id, {
              parent_folder_id: parsed.parent_folder_id,
              name: parsed.name,
            })
        ),
    },
    {
      name: "move_template",
      description: "Move a template to a folder via POST /templates/{template_id}/move.",
      method: "POST",
      path: "/templates/{template_id}/move",
      operationId: "moveTemplateToFolder",
      inputSchema: z
        .object({ template_id: z.string().min(1), parent_folder_id: z.string().min(1) })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ template_id: z.string().min(1), parent_folder_id: z.string().min(1) })
            .strict(),
          input,
          async (parsed) =>
            client.moveTemplateToFolder(parsed.template_id, {
              parent_folder_id: parsed.parent_folder_id,
            })
        ),
    },
    {
      name: "get_template_schema",
      description: "Fetch the JSON schema for a template via GET /templates/{template_id}/schema.",
      method: "GET",
      path: "/templates/{template_id}/schema",
      operationId: "getTemplateSchema",
      inputSchema: templateIdSchema,
      handler: (input) =>
        run(templateIdSchema, input, async (parsed) => client.getTemplateSchema(parsed.template_id)),
    },
    {
      name: "list_template_submissions",
      description:
        "List all submissions for a given template via GET /templates/{template_id}/submissions.",
      method: "GET",
      path: "/templates/{template_id}/submissions",
      operationId: "listTemplateSubmissions",
      inputSchema: z
        .object({
          template_id: z.string().min(1),
          cursor: z.string().optional(),
          limit: z.number().optional(),
          created_after: z.string().optional(),
          created_before: z.string().optional(),
          type: z.string().optional(),
          include_data: z.boolean().optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              template_id: z.string().min(1),
              cursor: z.string().optional(),
              limit: z.number().optional(),
              created_after: z.string().optional(),
              created_before: z.string().optional(),
              type: z.string().optional(),
              include_data: z.boolean().optional(),
            })
            .strict(),
          input,
          async (parsed) => {
            const { template_id: templateIdValue, ...query } = parsed;
            return client.listTemplateSubmissions(templateIdValue, query);
          }
        ),
    },
    {
      name: "generate_pdf",
      description: "Generate a new PDF from a template via POST /templates/{template_id}/submissions.",
      method: "POST",
      path: "/templates/{template_id}/submissions",
      operationId: "generatePDF",
      inputSchema: z
        .object({
          template_id: z.string().min(1),
          data: jsonObjectSchema.describe("Field values used to fill the template."),
          metadata: jsonObjectSchema.optional(),
          expires_in: z.number().int().optional(),
          password: z.string().optional(),
          test: z.boolean().optional(),
          css: z.string().optional(),
          html: z.string().optional(),
          field_overrides: jsonObjectSchema.optional(),
          data_requests: z.array(dataRequestFieldsSchema).optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              template_id: z.string().min(1),
              data: jsonObjectSchema,
              metadata: jsonObjectSchema.optional(),
              expires_in: z.number().int().optional(),
              password: z.string().optional(),
              test: z.boolean().optional(),
              css: z.string().optional(),
              html: z.string().optional(),
              field_overrides: jsonObjectSchema.optional(),
              data_requests: z.array(dataRequestFieldsSchema).optional(),
            })
            .strict(),
          input,
          async (parsed) => {
            const { template_id: templateIdValue, ...body } = parsed;
            return client.generatePDF(templateIdValue, body as unknown as JsonObject);
          }
        ),
    },
    {
      name: "batch_generate_pdf_v1",
      description:
        "Generate multiple PDFs for one template via POST /templates/{template_id}/submissions/batch.",
      method: "POST",
      path: "/templates/{template_id}/submissions/batch",
      operationId: "batchGeneratePdfV1",
      inputSchema: z
        .object({
          template_id: z.string().min(1),
          submissions: z
            .array(jsonObjectSchema)
            .min(1)
            .describe("One entry per PDF to generate."),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              template_id: z.string().min(1),
              submissions: z.array(jsonObjectSchema).min(1),
            })
            .strict(),
          input,
          async (parsed) => client.batchGeneratePdfV1(parsed.template_id, parsed.submissions)
        ),
    },
    {
      name: "get_full_template",
      description:
        "Fetch the full template attributes (fields, defaults, html, scss) via GET /templates/{template_id}?full=true.",
      method: "GET",
      path: "/templates/{template_id}?full=true",
      operationId: "getFullTemplate",
      inputSchema: templateIdSchema,
      handler: (input) =>
        run(templateIdSchema, input, async (parsed) => client.getFullTemplate(parsed.template_id)),
    },
    {
      name: "create_pdf_template_from_upload",
      description:
        "Create a new PDF template from a cached presign upload via POST /templates?desc=cached_upload.",
      method: "POST",
      path: "/templates?desc=cached_upload",
      operationId: "createPDFTemplateFromUpload",
      inputSchema: z.object({ template: templateSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ template: templateSchema }).strict(),
          input,
          async (parsed) => client.createPDFTemplateFromUpload(parsed as unknown as JsonObject)
        ),
    },
    {
      name: "create_html_template",
      description: "Create a new HTML template via POST /templates?desc=html.",
      method: "POST",
      path: "/templates?desc=html",
      operationId: "createHTMLTemplate",
      inputSchema: z.object({ template: templateSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ template: templateSchema }).strict(),
          input,
          async (parsed) => client.createHTMLTemplate(parsed as unknown as JsonObject)
        ),
    },
    {
      name: "get_presign_url",
      description:
        "Get a presigned URL so that a file can be uploaded to the DocSpring S3 bucket via GET /uploads/presign.",
      method: "GET",
      path: "/uploads/presign",
      operationId: "getPresignUrl",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getPresignUrl()),
    },
  ];
}

/** Build a semantic MCP server over an SDK client (raw inputs are guarded). */
export function createMcpServer(client: DocspringClient): McpServer {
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
      const guarded = guardToolInput(input);
      if (guarded !== null) {
        return guarded;
      }
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DocspringClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DocspringClient());
