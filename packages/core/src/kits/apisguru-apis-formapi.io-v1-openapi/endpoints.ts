/** Endpoint table of the DocSpring API v1 SDK, one row per OpenAPI operation. */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** `[method, path, operationId]` rows indexed by the SDK client methods. */
export const ROWS: readonly (readonly [string, string, string])[] = [
  ["GET", "/authentication", "testAuthentication"],
  ["GET", "/combined_submissions", "listCombinedSubmissions"],
  ["POST", "/combined_submissions", "combineSubmissions"],
  ["DELETE", "/combined_submissions/{combined_submission_id}", "expireCombinedSubmission"],
  ["GET", "/combined_submissions/{combined_submission_id}", "getCombinedSubmission"],
  ["POST", "/combined_submissions?v=2", "combinePdfs"],
  ["POST", "/custom_files", "createCustomFileFromUpload"],
  ["GET", "/data_requests/{data_request_id}", "getDataRequest"],
  ["PUT", "/data_requests/{data_request_id}", "updateDataRequest"],
  ["POST", "/data_requests/{data_request_id}/tokens", "createDataRequestToken"],
  ["GET", "/folders/", "listFolders"],
  ["POST", "/folders/", "createFolder"],
  ["DELETE", "/folders/{folder_id}", "deleteFolder"],
  ["POST", "/folders/{folder_id}/move", "moveFolderToFolder"],
  ["POST", "/folders/{folder_id}/rename", "renameFolder"],
  ["GET", "/submissions", "listSubmissions"],
  ["POST", "/submissions/batches", "batchGeneratePdfs"],
  ["GET", "/submissions/batches/{submission_batch_id}", "getSubmissionBatch"],
  ["DELETE", "/submissions/{submission_id}", "expireSubmission"],
  ["GET", "/submissions/{submission_id}", "getSubmission"],
  ["GET", "/templates", "listTemplates"],
  ["POST", "/templates", "createPDFTemplate"],
  ["GET", "/templates/{template_id}", "getTemplate"],
  ["PUT", "/templates/{template_id}", "updateTemplate"],
  ["PUT", "/templates/{template_id}/add_fields", "addFieldsToTemplate"],
  ["POST", "/templates/{template_id}/copy", "copyTemplate"],
  ["POST", "/templates/{template_id}/move", "moveTemplateToFolder"],
  ["GET", "/templates/{template_id}/schema", "getTemplateSchema"],
  ["GET", "/templates/{template_id}/submissions", "listTemplateSubmissions"],
  ["POST", "/templates/{template_id}/submissions", "generatePDF"],
  ["POST", "/templates/{template_id}/submissions/batch", "batchGeneratePdfV1"],
  ["GET", "/templates/{template_id}?full=true", "getFullTemplate"],
  ["POST", "/templates?desc=cached_upload", "createPDFTemplateFromUpload"],
  ["POST", "/templates?desc=html", "createHTMLTemplate"],
  ["GET", "/uploads/presign", "getPresignUrl"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));
