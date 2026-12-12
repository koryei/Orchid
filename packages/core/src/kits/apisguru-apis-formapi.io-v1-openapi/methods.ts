/**
 * Per-operation methods of the DocSpring API v1 SDK.
 *
 * Each method is a thin wrapper over `DocspringClient.dispatch`, which is
 * driven by the `ROWS` endpoint table. `installMethods` puts them on the
 * prototype and `DocspringClientMethods` types them.
 */
import type { DocspringClient } from "./transport";
import type { DocspringClientMethods } from "./methods-types";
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

/** Implementations of the method surface, bound to the client instance. */
type MethodImpl = {
  [K in keyof DocspringClientMethods]: (
    this: DocspringClient,
    ...args: Parameters<DocspringClientMethods[K]>
  ) => ReturnType<DocspringClientMethods[K]>;
};

/** Reject a pagination pair that the API would answer with a 400 anyway. */
function assertPagination(page: number | undefined, perPage: number | undefined): void {
  if (page !== undefined && (!Number.isInteger(page) || page < 1)) {
    throw new Error("page must be an integer >= 1");
  }
  if (perPage !== undefined && (!Number.isInteger(perPage) || perPage < 1 || perPage > 50)) {
    throw new Error("per_page must be an integer between 1 and 50");
  }
}

/** Refuse an empty or blank required string argument. */
function requiredText(value: string, label: string): void {
  if (value.trim().length === 0) {
    throw new Error(`${label} must be a non-empty string`);
  }
}

/** Refuse an empty required array argument. */
function requiredList(value: readonly unknown[], label: string, hint: string): void {
  if (value.length === 0) {
    throw new Error(`${label} must contain at least one ${hint}`);
  }
}

const METHODS: MethodImpl = {
  testAuthentication(options: RequestOptions = {}) {
    return this.dispatch<{ status: "success" }>(0, options);
  },

  listCombinedSubmissions(
    query: { page?: number; per_page?: number } = {},
    options: RequestOptions = {}
  ) {
    assertPagination(query.page, query.per_page);
    return this.dispatch<readonly CombinedSubmission[]>(1, options, {}, query);
  },

  combineSubmissions(
    body: {
      submission_ids: readonly string[];
      expires_in?: number;
      metadata?: JsonObject;
      password?: string;
      test?: boolean;
    },
    options: RequestOptions = {}
  ) {
    requiredList(body.submission_ids, "submission_ids", "id");
    return this.dispatch<{ status: "success" | "error"; combined_submission: CombinedSubmission }>(
      2,
      options,
      {},
      {},
      {
        submission_ids: body.submission_ids,
        expires_in: body.expires_in ?? null,
        metadata: body.metadata ?? {},
        password: body.password ?? null,
        test: body.test ?? null,
      }
    );
  },

  expireCombinedSubmission(combinedSubmissionId: string, options: RequestOptions = {}) {
    return this.dispatch<CombinedSubmission>(3, options, {
      combined_submission_id: combinedSubmissionId,
    });
  },

  getCombinedSubmission(combinedSubmissionId: string, options: RequestOptions = {}) {
    return this.dispatch<CombinedSubmission>(4, options, {
      combined_submission_id: combinedSubmissionId,
    });
  },

  combinePdfs(
    body: {
      source_pdfs: readonly JsonObject[];
      delete_custom_files?: boolean;
      expires_in?: number;
      metadata?: JsonObject;
      password?: string;
      test?: boolean;
    },
    options: RequestOptions = {}
  ) {
    requiredList(body.source_pdfs, "source_pdfs", "source");
    return this.dispatch<{ status: "success" | "error"; combined_submission: CombinedSubmission }>(
      5,
      options,
      {},
      {},
      {
        source_pdfs: body.source_pdfs,
        delete_custom_files: body.delete_custom_files ?? null,
        expires_in: body.expires_in ?? null,
        metadata: body.metadata ?? {},
        password: body.password ?? null,
        test: body.test ?? null,
      }
    );
  },

  createCustomFileFromUpload(body: { cache_id: string }, options: RequestOptions = {}) {
    if (body.cache_id.length === 0) {
      throw new Error("cache_id must be a non-empty string");
    }
    return this.dispatch<{ status: "success" | "error"; custom_file: { id: string; url: string } }>(
      6,
      options,
      {},
      {},
      body
    );
  },

  getDataRequest(dataRequestId: string, options: RequestOptions = {}) {
    return this.dispatch<SubmissionDataRequest>(7, options, { data_request_id: dataRequestId });
  },

  updateDataRequest(dataRequestId: string, body: JsonObject, options: RequestOptions = {}) {
    return this.dispatch<{ status: "success" | "error"; data_request: SubmissionDataRequest }>(
      8,
      options,
      { data_request_id: dataRequestId },
      {},
      body
    );
  },

  createDataRequestToken(dataRequestId: string, options: RequestOptions = {}) {
    return this.dispatch<{
      status: "success" | "error";
      token: { id: string; secret: string; expires_at: string; data_request_url: string };
    }>(9, options, { data_request_id: dataRequestId });
  },

  listFolders(query: { parent_folder_id?: string } = {}, options: RequestOptions = {}) {
    return this.dispatch<readonly Folder[]>(10, options, {}, query);
  },

  createFolder(
    body: { folder: { name: string; parent_folder_id?: string } },
    options: RequestOptions = {}
  ) {
    requiredText(body.folder.name, "folder.name");
    return this.dispatch<Folder>(11, options, {}, {}, body);
  },

  deleteFolder(folderId: string, options: RequestOptions = {}) {
    return this.dispatch<Folder>(12, options, { folder_id: folderId });
  },

  moveFolderToFolder(
    folderId: string,
    body: { parent_folder_id?: string },
    options: RequestOptions = {}
  ) {
    return this.dispatch<Folder>(13, options, { folder_id: folderId }, {}, body);
  },

  renameFolder(folderId: string, body: { name: string }, options: RequestOptions = {}) {
    requiredText(body.name, "name");
    return this.dispatch<Folder>(14, options, { folder_id: folderId }, {}, body);
  },

  listSubmissions(
    query: {
      cursor?: string;
      limit?: number;
      created_after?: string;
      created_before?: string;
      type?: string;
      include_data?: boolean;
    } = {},
    options: RequestOptions = {}
  ) {
    return this.dispatch<ListSubmissionsResponse>(15, options, {}, query);
  },

  batchGeneratePdfs(body: JsonObject, options: RequestOptions = {}) {
    return this.dispatch<JsonObject>(16, options, {}, {}, body);
  },

  getSubmissionBatch(
    submissionBatchId: string,
    query: { include_submissions?: boolean } = {},
    options: RequestOptions = {}
  ) {
    return this.dispatch<JsonObject>(17, options, { submission_batch_id: submissionBatchId }, query);
  },

  expireSubmission(submissionId: string, options: RequestOptions = {}) {
    return this.dispatch<Submission>(18, options, { submission_id: submissionId });
  },

  getSubmission(
    submissionId: string,
    query: { include_data?: boolean } = {},
    options: RequestOptions = {}
  ) {
    return this.dispatch<Submission>(19, options, { submission_id: submissionId }, query);
  },

  listTemplates(
    query: { query?: string; parent_folder_id?: string; page?: number; per_page?: number } = {},
    options: RequestOptions = {}
  ) {
    assertPagination(query.page, query.per_page);
    return this.dispatch<readonly Template[]>(20, options, {}, query);
  },

  createPDFTemplate(
    form: {
      "template[name]": string;
      "template[document]": string;
      "template[parent_folder_id]"?: string;
    },
    options: RequestOptions = {}
  ) {
    requiredText(form["template[name]"], "template[name]");
    requiredText(form["template[document]"], "template[document]");
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(form)) {
      if (value !== undefined) {
        params.set(key, value);
      }
    }
    return this.dispatch<Template>(
      21,
      options,
      {},
      {},
      undefined,
      params.toString(),
      "application/x-www-form-urlencoded"
    );
  },

  getTemplate(templateId: string, options: RequestOptions = {}) {
    return this.dispatch<Template>(22, options, { template_id: templateId });
  },

  updateTemplate(templateId: string, body: { template: JsonObject }, options: RequestOptions = {}) {
    return this.dispatch<StatusResponse>(23, options, { template_id: templateId }, {}, {
      template: body.template,
    });
  },

  addFieldsToTemplate(
    templateId: string,
    body: { fields: readonly JsonObject[] },
    options: RequestOptions = {}
  ) {
    requiredList(body.fields, "fields", "field");
    return this.dispatch<{ status: "success" | "error"; new_field_ids?: readonly number[] }>(
      24,
      options,
      { template_id: templateId },
      {},
      { fields: body.fields }
    );
  },

  copyTemplate(
    templateId: string,
    body: { parent_folder_id: string; name?: string },
    options: RequestOptions = {}
  ) {
    if (body.parent_folder_id.length === 0) {
      throw new Error("parent_folder_id must be a non-empty string");
    }
    return this.dispatch<Template>(25, options, { template_id: templateId }, {}, {
      parent_folder_id: body.parent_folder_id,
      name: body.name ?? null,
    });
  },

  moveTemplateToFolder(
    templateId: string,
    body: { parent_folder_id: string },
    options: RequestOptions = {}
  ) {
    return this.dispatch<Template>(26, options, { template_id: templateId }, {}, body);
  },

  getTemplateSchema(templateId: string, options: RequestOptions = {}) {
    return this.dispatch<JsonObject>(27, options, { template_id: templateId });
  },

  listTemplateSubmissions(
    templateId: string,
    query: {
      cursor?: string;
      limit?: number;
      created_after?: string;
      created_before?: string;
      type?: string;
      include_data?: boolean;
    } = {},
    options: RequestOptions = {}
  ) {
    return this.dispatch<ListSubmissionsResponse>(
      28,
      options,
      { template_id: templateId },
      query
    );
  },

  generatePDF(templateId: string, body: JsonObject, options: RequestOptions = {}) {
    if (body.data === undefined) {
      throw new Error("data is required to generate a PDF");
    }
    return this.dispatch<{ status: "success" | "error"; submission: Submission }>(
      29,
      options,
      { template_id: templateId },
      {},
      body
    );
  },

  batchGeneratePdfV1(
    templateId: string,
    body: readonly JsonObject[],
    options: RequestOptions = {}
  ) {
    requiredList(body, "batch payload", "submission");
    return this.dispatch<readonly { status: "success" | "error"; submission: Submission }[]>(
      30,
      options,
      { template_id: templateId },
      {},
      body
    );
  },

  getFullTemplate(templateId: string, options: RequestOptions = {}) {
    return this.dispatch<JsonObject>(31, options, { template_id: templateId });
  },

  createPDFTemplateFromUpload(body: JsonObject, options: RequestOptions = {}) {
    return this.dispatch<Template>(32, options, {}, {}, body);
  },

  createHTMLTemplate(body: JsonObject, options: RequestOptions = {}) {
    return this.dispatch<Template>(33, options, {}, {}, body);
  },

  getPresignUrl(options: RequestOptions = {}) {
    return this.dispatch<{
      fields: Record<string, string>;
      headers: Record<string, string>;
      method?: "post";
      url: string;
    }>(34, options);
  },
};

/** Add every operation method to the client prototype (idempotent). */
export function installMethods(client: { prototype: object }): void {
  Object.assign(client.prototype, METHODS);
}
