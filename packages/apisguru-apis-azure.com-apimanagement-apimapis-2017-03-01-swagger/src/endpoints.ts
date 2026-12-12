/**
 * The single source of truth for every OpenAPI operation of the API entity
 * service. One row per operation drives the SDK methods, the endpoint manifest
 * and the MCP tool catalogue, so parity cannot drift.
 */

import type { EndpointSpec, RequestOptions } from "./types";

export const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
export const APIS_PATH = `${SERVICE_BASE}/apis`;
export const API_PATH = `${APIS_PATH}/{apiId}`;
export const OPERATIONS_PATH = `${API_PATH}/operations`;
export const OPERATION_PATH = `${OPERATIONS_PATH}/{operationId}`;
export const OPERATION_POLICIES_PATH = `${OPERATION_PATH}/policies`;
export const OPERATION_POLICY_PATH = `${OPERATION_POLICIES_PATH}/{policyId}`;
export const API_POLICIES_PATH = `${API_PATH}/policies`;
export const API_POLICY_PATH = `${API_POLICIES_PATH}/{policyId}`;
export const API_DIAGNOSTICS_PATH = `${API_PATH}/diagnostics`;
export const API_DIAGNOSTIC_PATH = `${API_DIAGNOSTICS_PATH}/{diagnosticId}`;
export const API_DIAGNOSTIC_LOGGERS_PATH = `${API_DIAGNOSTIC_PATH}/loggers`;
export const API_DIAGNOSTIC_LOGGER_PATH = `${API_DIAGNOSTIC_LOGGERS_PATH}/{loggerid}`;
export const API_ISSUES_PATH = `${API_PATH}/issues`;
export const API_ISSUE_PATH = `${API_ISSUES_PATH}/{issueId}`;
export const API_ISSUE_ATTACHMENTS_PATH = `${API_ISSUE_PATH}/attachments`;
export const API_ISSUE_ATTACHMENT_PATH = `${API_ISSUE_ATTACHMENTS_PATH}/{attachmentId}`;
export const API_ISSUE_COMMENTS_PATH = `${API_ISSUE_PATH}/comments`;
export const API_ISSUE_COMMENT_PATH = `${API_ISSUE_COMMENTS_PATH}/{commentId}`;
export const API_RELEASES_PATH = `${API_PATH}/releases`;
export const API_RELEASE_PATH = `${API_RELEASES_PATH}/{releaseId}`;
export const API_REVISIONS_PATH = `${API_PATH}/revisions`;
export const API_SCHEMAS_PATH = `${API_PATH}/schemas`;
export const API_SCHEMA_PATH = `${API_SCHEMAS_PATH}/{schemaId}`;
export const API_PRODUCTS_PATH = `${API_PATH}/products`;
export const APIS_BY_TAGS_PATH = `${SERVICE_BASE}/apisByTags`;

/**
 * One row per OpenAPI operation: `[METHOD, path template, operationId, shape]`.
 *
 * The shape letter selects how the trailing arguments become a request:
 *
 * - `r` read: `(params, options?)`
 * - `l` list: `(params, list?, options?)`
 * - `h` head: `(params, options?)`, resolves the ETag response header
 * - `t` text: `(params, options?)`, resolves the raw response body
 * - `d` delete with If-Match: `(params, ifMatch, options?)`
 * - `z` delete without If-Match: `(params, options?)`
 * - `p` patch: `(params, body, ifMatch, options?)`
 * - `q` policy put: `(params, policy, ifMatch, options?)`
 * - `v` put without If-Match: `(params, body, options?)`
 * - `w` put with optional If-Match: `(params, body, ifMatch?, options?)`
 * - `y` put without a body: `(params, options?)`
 * - `e` export: `(params, accept, options?)`, adds `export=true`
 */
export const ROWS = [
  ["GET", APIS_PATH, "Api_ListByService", "l"],
  ["DELETE", API_PATH, "Api_Delete", "d"],
  ["GET", API_PATH, "Api_Get", "r"],
  ["HEAD", API_PATH, "Api_GetEntityTag", "h"],
  ["PATCH", API_PATH, "Api_Update", "p"],
  ["PUT", API_PATH, "Api_CreateOrUpdate", "w"],
  ["GET", API_DIAGNOSTICS_PATH, "ApiDiagnostic_ListByService", "l"],
  ["DELETE", API_DIAGNOSTIC_PATH, "ApiDiagnostic_Delete", "d"],
  ["GET", API_DIAGNOSTIC_PATH, "ApiDiagnostic_Get", "r"],
  ["HEAD", API_DIAGNOSTIC_PATH, "ApiDiagnostic_Head", "h"],
  ["PATCH", API_DIAGNOSTIC_PATH, "ApiDiagnostic_Update", "p"],
  ["PUT", API_DIAGNOSTIC_PATH, "ApiDiagnostic_CreateOrUpdate", "w"],
  ["GET", API_DIAGNOSTIC_LOGGERS_PATH, "ApiDiagnosticLogger_ListByService", "l"],
  ["DELETE", API_DIAGNOSTIC_LOGGER_PATH, "ApiDiagnosticLogger_Delete", "z"],
  ["HEAD", API_DIAGNOSTIC_LOGGER_PATH, "ApiDiagnosticLogger_CheckEntityExists", "h"],
  ["PUT", API_DIAGNOSTIC_LOGGER_PATH, "ApiDiagnosticLogger_CreateOrUpdate", "y"],
  ["GET", API_ISSUES_PATH, "ApiIssues_ListByService", "l"],
  ["DELETE", API_ISSUE_PATH, "ApiIssue_Delete", "d"],
  ["GET", API_ISSUE_PATH, "ApiIssue_Get", "r"],
  ["HEAD", API_ISSUE_PATH, "ApiIssue_Head", "h"],
  ["PUT", API_ISSUE_PATH, "ApiIssue_CreateOrUpdate", "w"],
  ["GET", API_ISSUE_ATTACHMENTS_PATH, "ApiIssueAttachments_ListByService", "l"],
  ["DELETE", API_ISSUE_ATTACHMENT_PATH, "ApiIssueAttachment_Delete", "d"],
  ["GET", API_ISSUE_ATTACHMENT_PATH, "ApiIssueAttachment_Get", "r"],
  ["HEAD", API_ISSUE_ATTACHMENT_PATH, "ApiIssuAttachment_Head", "h"],
  ["PUT", API_ISSUE_ATTACHMENT_PATH, "ApiIssueAttachment_CreateOrUpdate", "w"],
  ["GET", API_ISSUE_COMMENTS_PATH, "ApiIssueComments_ListByService", "l"],
  ["DELETE", API_ISSUE_COMMENT_PATH, "ApiIssueComment_Delete", "d"],
  ["GET", API_ISSUE_COMMENT_PATH, "ApiIssueComment_Get", "r"],
  ["HEAD", API_ISSUE_COMMENT_PATH, "ApiIssuComment_Head", "h"],
  ["PUT", API_ISSUE_COMMENT_PATH, "ApiIssueComment_CreateOrUpdate", "w"],
  ["GET", OPERATIONS_PATH, "ApiOperation_ListByApi", "l"],
  ["DELETE", OPERATION_PATH, "ApiOperation_Delete", "d"],
  ["GET", OPERATION_PATH, "ApiOperation_Get", "r"],
  ["HEAD", OPERATION_PATH, "ApiOperation_GetEntityTag", "h"],
  ["PATCH", OPERATION_PATH, "ApiOperation_Update", "p"],
  ["PUT", OPERATION_PATH, "ApiOperation_CreateOrUpdate", "v"],
  ["GET", OPERATION_POLICIES_PATH, "ApiOperationPolicy_ListByOperation", "r"],
  ["DELETE", OPERATION_POLICY_PATH, "ApiOperationPolicy_Delete", "d"],
  ["GET", OPERATION_POLICY_PATH, "ApiOperationPolicy_Get", "t"],
  ["HEAD", OPERATION_POLICY_PATH, "ApiOperationPolicy_GetEntityTag", "h"],
  ["PUT", OPERATION_POLICY_PATH, "ApiOperationPolicy_CreateOrUpdate", "q"],
  ["GET", API_POLICIES_PATH, "ApiPolicy_ListByApi", "r"],
  ["DELETE", API_POLICY_PATH, "ApiPolicy_Delete", "d"],
  ["GET", API_POLICY_PATH, "ApiPolicy_Get", "t"],
  ["HEAD", API_POLICY_PATH, "ApiPolicy_GetEntityTag", "h"],
  ["PUT", API_POLICY_PATH, "ApiPolicy_CreateOrUpdate", "q"],
  ["GET", API_PRODUCTS_PATH, "ApiProduct_ListByApis", "l"],
  ["GET", API_RELEASES_PATH, "ApiRelease_List", "l"],
  ["DELETE", API_RELEASE_PATH, "ApiRelease_Delete", "d"],
  ["GET", API_RELEASE_PATH, "ApiRelease_Get", "r"],
  ["PATCH", API_RELEASE_PATH, "ApiRelease_Update", "p"],
  ["PUT", API_RELEASE_PATH, "ApiRelease_Create", "v"],
  ["GET", API_REVISIONS_PATH, "ApiRevisions_List", "l"],
  ["GET", API_SCHEMAS_PATH, "ApiSchema_ListByApi", "r"],
  ["DELETE", API_SCHEMA_PATH, "ApiSchema_Delete", "d"],
  ["GET", API_SCHEMA_PATH, "ApiSchema_Get", "r"],
  ["HEAD", API_SCHEMA_PATH, "ApiSchema_GetEntityTag", "h"],
  ["PUT", API_SCHEMA_PATH, "ApiSchema_CreateOrUpdate", "w"],
  ["GET", APIS_BY_TAGS_PATH, "Api_ListByTags", "l"],
  ["GET", `${API_PATH}?export=true`, "ApiExport_Get", "e"],
] as const;

/** One table row. */
export type Row = (typeof ROWS)[number];

/** Shape letter of one row. */
export type Shape = Row[3];

/** `Api_ListByService` becomes `apiListByService` (SDK method name). */
export function camel(operationId: string): string {
  const pascal = operationId.replace(/_(.)/g, (_match, letter: string) => letter.toUpperCase());
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

/** `Api_ListByService` becomes `api_list_by_service` (MCP tool name). */
export function snake(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** Path parameter names of one path template, in template order. */
export function pathParamsOf(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    if (match[1] && !names.includes(match[1])) {
      names.push(match[1]);
    }
  }
  return names;
}

/**
 * Map validated MCP input onto the positional arguments of the SDK method that
 * the table row describes. Path parameters travel as the first argument and the
 * per-call options as the last one, exactly like the typed SDK signatures.
 */
export function argsFor(shape: Shape, input: Record<string, unknown>): unknown[] {
  const options: RequestOptions = { apiVersion: input.apiVersion as string | undefined };
  const list = {
    filter: input.filter as string | undefined,
    top: input.top as number | undefined,
    skip: input.skip as number | undefined,
  };
  switch (shape) {
    case "l":
      return [input, list, options];
    case "d":
      return [input, input.ifMatch, options];
    case "p":
      return [input, input.body, input.ifMatch, options];
    case "q":
      return [input, input.policy, input.ifMatch, options];
    case "v":
      return [input, input.body, options];
    case "w":
      return [input, input.body, input.ifMatch, options];
    case "e":
      return [input, input.accept, options];
    default:
      return [input, options];
  }
}

/** The endpoint manifest: every OpenAPI operation as `{ method, path, operationId }`. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));
