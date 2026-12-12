/**
 * Per-operation methods of the DocSpring API v1 SDK.
 *
 * Each method is a thin wrapper over `DocspringClient.dispatch`, which is
 * driven by the `ROWS` endpoint table. The methods are installed on the
 * prototype by `installMethods` and typed by `DocspringClientMethods`.
 */
import type { DocspringClient } from "./transport";
import type {
  CombinedSubmission,
  Folder,
  JsonObject,
  ListSubmissionsResponse,
  RequestOptions,
  StatusResponse,
  Submission,
  SubmissionDataRequest,
  Template,
} from "./models";

/** Typed method surface added to `DocspringClient`. */
export interface DocspringClientMethods {
  testAuthentication(options?: RequestOptions): Promise<{ status: "success" }>;
  listCombinedSubmissions(
    query?: { page?: number; per_page?: number },
    options?: RequestOptions
  ): Promise<readonly CombinedSubmission[]>;
  combineSubmissions(
    body: {
      submission_ids: readonly string[];
      expires_in?: number;
      metadata?: JsonObject;
      password?: string;
      test?: boolean;
    },
    options?: RequestOptions
  ): Promise<{ status: "success" | "error"; combined_submission: CombinedSubmission }>;
  expireCombinedSubmission(
    combinedSubmissionId: string,
    options?: RequestOptions
  ): Promise<CombinedSubmission>;
  getCombinedSubmission(
    combinedSubmissionId: string,
    options?: RequestOptions
  ): Promise<CombinedSubmission>;
  combinePdfs(
    body: {
      source_pdfs: readonly JsonObject[];
      delete_custom_files?: boolean;
      expires_in?: number;
      metadata?: JsonObject;
      password?: string;
      test?: boolean;
    },
    options?: RequestOptions
  ): Promise<{ status: "success" | "error"; combined_submission: CombinedSubmission }>;
  createCustomFileFromUpload(
    body: { cache_id: string },
    options?: RequestOptions
  ): Promise<{ status: "success" | "error"; custom_file: { id: string; url: string } }>;
  getDataRequest(
    dataRequestId: string,
    options?: RequestOptions
  ): Promise<SubmissionDataRequest>;
  updateDataRequest(
    dataRequestId: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<{ status: "success" | "error"; data_request: SubmissionDataRequest }>;
  createDataRequestToken(
    dataRequestId: string,
    options?: RequestOptions
  ): Promise<{
    status: "success" | "error";
    token: { id: string; secret: string; expires_at: string; data_request_url: string };
  }>;
  listFolders(
    query?: { parent_folder_id?: string },
    options?: RequestOptions
  ): Promise<readonly Folder[]>;
  createFolder(
    body: { folder: { name: string; parent_folder_id?: string } },
    options?: RequestOptions
  ): Promise<Folder>;
  deleteFolder(folderId: string, options?: RequestOptions): Promise<Folder>;
  moveFolderToFolder(
    folderId: string,
    body: { parent_folder_id?: string },
    options?: RequestOptions
  ): Promise<Folder>;
  renameFolder(
    folderId: string,
    body: { name: string },
    options?: RequestOptions
  ): Promise<Folder>;
  listSubmissions(
    query?: {
      cursor?: string;
      limit?: number;
      created_after?: string;
      created_before?: string;
      type?: string;
      include_data?: boolean;
    },
    options?: RequestOptions
  ): Promise<ListSubmissionsResponse>;
  batchGeneratePdfs(body: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  getSubmissionBatch(
    submissionBatchId: string,
    query?: { include_submissions?: boolean },
    options?: RequestOptions
  ): Promise<JsonObject>;
  expireSubmission(submissionId: string, options?: RequestOptions): Promise<Submission>;
  getSubmission(
    submissionId: string,
    query?: { include_data?: boolean },
    options?: RequestOptions
  ): Promise<Submission>;
  listTemplates(
    query?: { query?: string; parent_folder_id?: string; page?: number; per_page?: number },
    options?: RequestOptions
  ): Promise<readonly Template[]>;
  createPDFTemplate(
    form: {
      "template[name]": string;
      "template[document]": string;
      "template[parent_folder_id]"?: string;
    },
    options?: RequestOptions
  ): Promise<Template>;
  getTemplate(templateId: string, options?: RequestOptions): Promise<Template>;
  updateTemplate(
    templateId: string,
    body: { template: JsonObject },
    options?: RequestOptions
  ): Promise<StatusResponse>;
  addFieldsToTemplate(
    templateId: string,
    body: { fields: readonly JsonObject[] },
    options?: RequestOptions
  ): Promise<{ status: "success" | "error"; new_field_ids?: readonly number[] }>;
  copyTemplate(
    templateId: string,
    body: { parent_folder_id: string; name?: string },
    options?: RequestOptions
  ): Promise<Template>;
  moveTemplateToFolder(
    templateId: string,
    body: { parent_folder_id: string },
    options?: RequestOptions
  ): Promise<Template>;
  getTemplateSchema(templateId: string, options?: RequestOptions): Promise<JsonObject>;
  listTemplateSubmissions(
    templateId: string,
    query?: {
      cursor?: string;
      limit?: number;
      created_after?: string;
      created_before?: string;
      type?: string;
      include_data?: boolean;
    },
    options?: RequestOptions
  ): Promise<ListSubmissionsResponse>;
  generatePDF(
    templateId: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<{ status: "success" | "error"; submission: Submission }>;
  batchGeneratePdfV1(
    templateId: string,
    body: readonly JsonObject[],
    options?: RequestOptions
  ): Promise<readonly { status: "success" | "error"; submission: Submission }[]>;
  getFullTemplate(templateId: string, options?: RequestOptions): Promise<JsonObject>;
  createPDFTemplateFromUpload(body: JsonObject, options?: RequestOptions): Promise<Template>;
  createHTMLTemplate(body: JsonObject, options?: RequestOptions): Promise<Template>;
  getPresignUrl(options?: RequestOptions): Promise<{
    fields: Record<string, string>;
    headers: Record<string, string>;
    method?: "post";
    url: string;
  }>;
}
