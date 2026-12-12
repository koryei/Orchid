/** Endpoint table of the DocSpring MCP tool surface, one row per operation. */
import { z } from "zod";
import {
  LIST_QUERY_KEYS,
  dataRequestFieldsSchema,
  id,
  jsonObjectSchema,
  listQueryShape,
  obj,
  page,
  perPage,
  sourcePdfSchema,
  templateDataSchema,
  templateSchema,
} from "./schemas";

/** One MCP tool: its OpenAPI operation, schema and how to split parsed input. */
export interface ToolRow {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodTypeAny;
  /** Input keys forwarded as query parameters. */
  readonly query?: readonly string[];
  /** `"rest"` forwards every unconsumed key as the body, a string picks one key. */
  readonly body?: "rest" | string;
  /** Encode the body as `application/x-www-form-urlencoded`. */
  readonly form?: boolean;
}

export const TOOL_ROWS: readonly ToolRow[] = [
  { name: "test_authentication", method: "GET", path: "/authentication", operationId: "testAuthentication", schema: obj({}) },
  { name: "list_combined_submissions", method: "GET", path: "/combined_submissions", operationId: "listCombinedSubmissions", schema: obj({ page, per_page: perPage }), query: ["page", "per_page"] },
  { name: "combine_submissions", method: "POST", path: "/combined_submissions", operationId: "combineSubmissions", schema: obj({ submission_ids: z.array(z.string().min(1)).min(1), expires_in: z.number().int().optional(), metadata: jsonObjectSchema.optional(), password: z.string().optional(), test: z.boolean().optional() }), body: "rest" },
  { name: "expire_combined_submission", method: "DELETE", path: "/combined_submissions/{combined_submission_id}", operationId: "expireCombinedSubmission", schema: obj({ combined_submission_id: id("Combined submission") }) },
  { name: "get_combined_submission", method: "GET", path: "/combined_submissions/{combined_submission_id}", operationId: "getCombinedSubmission", schema: obj({ combined_submission_id: id("Combined submission") }) },
  { name: "combine_pdfs", method: "POST", path: "/combined_submissions?v=2", operationId: "combinePdfs", schema: obj({ source_pdfs: z.array(sourcePdfSchema).min(1), delete_custom_files: z.boolean().optional(), expires_in: z.number().int().optional(), metadata: jsonObjectSchema.optional(), password: z.string().optional(), test: z.boolean().optional() }), body: "rest" },
  { name: "create_custom_file_from_upload", method: "POST", path: "/custom_files", operationId: "createCustomFileFromUpload", schema: obj({ cache_id: z.string().min(1) }), body: "rest" },
  { name: "get_data_request", method: "GET", path: "/data_requests/{data_request_id}", operationId: "getDataRequest", schema: obj({ data_request_id: id("Data request") }) },
  { name: "update_data_request", method: "PUT", path: "/data_requests/{data_request_id}", operationId: "updateDataRequest", schema: obj({ data_request_id: id("Data request"), data_request: dataRequestFieldsSchema }), body: "data_request" },
  { name: "create_data_request_token", method: "POST", path: "/data_requests/{data_request_id}/tokens", operationId: "createDataRequestToken", schema: obj({ data_request_id: id("Data request") }) },
  { name: "list_folders", method: "GET", path: "/folders/", operationId: "listFolders", schema: obj({ parent_folder_id: z.string().optional() }), query: ["parent_folder_id"] },
  { name: "create_folder", method: "POST", path: "/folders/", operationId: "createFolder", schema: obj({ folder: obj({ name: z.string().min(1), parent_folder_id: z.string().optional() }) }), body: "rest" },
  { name: "delete_folder", method: "DELETE", path: "/folders/{folder_id}", operationId: "deleteFolder", schema: obj({ folder_id: id("Folder") }) },
  { name: "move_folder", method: "POST", path: "/folders/{folder_id}/move", operationId: "moveFolderToFolder", schema: obj({ folder_id: id("Folder"), parent_folder_id: z.string().optional() }), body: "rest" },
  { name: "rename_folder", method: "POST", path: "/folders/{folder_id}/rename", operationId: "renameFolder", schema: obj({ folder_id: id("Folder"), name: z.string().min(1) }), body: "rest" },
  { name: "list_submissions", method: "GET", path: "/submissions", operationId: "listSubmissions", schema: obj(listQueryShape), query: LIST_QUERY_KEYS },
  { name: "batch_generate_pdfs", method: "POST", path: "/submissions/batches", operationId: "batchGeneratePdfs", schema: obj({ batch: jsonObjectSchema }), body: "batch" },
  { name: "get_submission_batch", method: "GET", path: "/submissions/batches/{submission_batch_id}", operationId: "getSubmissionBatch", schema: obj({ submission_batch_id: id("Submission batch"), include_submissions: z.boolean().optional() }), query: ["include_submissions"] },
  { name: "expire_submission", method: "DELETE", path: "/submissions/{submission_id}", operationId: "expireSubmission", schema: obj({ submission_id: id("Submission") }) },
  { name: "get_submission", method: "GET", path: "/submissions/{submission_id}", operationId: "getSubmission", schema: obj({ submission_id: id("Submission"), include_data: z.boolean().optional() }), query: ["include_data"] },
  { name: "list_templates", method: "GET", path: "/templates", operationId: "listTemplates", schema: obj({ query: z.string().optional(), parent_folder_id: z.string().optional(), page, per_page: perPage }), query: ["query", "parent_folder_id", "page", "per_page"] },
  { name: "create_pdf_template", method: "POST", path: "/templates", operationId: "createPDFTemplate", schema: obj({ "template[name]": z.string().min(1), "template[document]": z.string().min(1), "template[parent_folder_id]": z.string().optional() }), body: "rest", form: true },
  { name: "get_template", method: "GET", path: "/templates/{template_id}", operationId: "getTemplate", schema: obj({ template_id: id("Template") }) },
  { name: "update_template", method: "PUT", path: "/templates/{template_id}", operationId: "updateTemplate", schema: obj({ template_id: id("Template"), template: templateDataSchema }), body: "rest" },
  { name: "add_fields_to_template", method: "PUT", path: "/templates/{template_id}/add_fields", operationId: "addFieldsToTemplate", schema: obj({ template_id: id("Template"), fields: z.array(jsonObjectSchema).min(1) }), body: "rest" },
  { name: "copy_template", method: "POST", path: "/templates/{template_id}/copy", operationId: "copyTemplate", schema: obj({ template_id: id("Template"), parent_folder_id: z.string().min(1), name: z.string().optional() }), body: "rest" },
  { name: "move_template", method: "POST", path: "/templates/{template_id}/move", operationId: "moveTemplateToFolder", schema: obj({ template_id: id("Template"), parent_folder_id: z.string().min(1) }), body: "rest" },
  { name: "get_template_schema", method: "GET", path: "/templates/{template_id}/schema", operationId: "getTemplateSchema", schema: obj({ template_id: id("Template") }) },
  { name: "list_template_submissions", method: "GET", path: "/templates/{template_id}/submissions", operationId: "listTemplateSubmissions", schema: obj({ template_id: id("Template"), ...listQueryShape }), query: LIST_QUERY_KEYS },
  { name: "generate_pdf", method: "POST", path: "/templates/{template_id}/submissions", operationId: "generatePDF", schema: obj({ template_id: id("Template"), data: jsonObjectSchema, metadata: jsonObjectSchema.optional(), expires_in: z.number().int().optional(), password: z.string().optional(), test: z.boolean().optional(), css: z.string().optional(), html: z.string().optional(), field_overrides: jsonObjectSchema.optional(), data_requests: z.array(dataRequestFieldsSchema).optional() }), body: "rest" },
  { name: "batch_generate_pdf_v1", method: "POST", path: "/templates/{template_id}/submissions/batch", operationId: "batchGeneratePdfV1", schema: obj({ template_id: id("Template"), submissions: z.array(jsonObjectSchema).min(1) }), body: "submissions" },
  { name: "get_full_template", method: "GET", path: "/templates/{template_id}?full=true", operationId: "getFullTemplate", schema: obj({ template_id: id("Template") }) },
  { name: "create_pdf_template_from_upload", method: "POST", path: "/templates?desc=cached_upload", operationId: "createPDFTemplateFromUpload", schema: obj({ template: templateSchema }), body: "rest" },
  { name: "create_html_template", method: "POST", path: "/templates?desc=html", operationId: "createHTMLTemplate", schema: obj({ template: templateSchema }), body: "rest" },
  { name: "get_presign_url", method: "GET", path: "/uploads/presign", operationId: "getPresignUrl", schema: obj({}) },
];
