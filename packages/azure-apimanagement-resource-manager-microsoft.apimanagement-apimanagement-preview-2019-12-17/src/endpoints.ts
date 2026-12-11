/**
 * Table of every operation defined by the Azure API Management (2019-12-01-preview)
 * OpenAPI document. Each row is `[METHOD, path, operationId]`; the SDK client and
 * the MCP server are both generated from this single table.
 */

/** Shared resource-path prefix of every operation in this specification. */
export const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** Shorthand used by the rows below. */
const P = SERVICE_PREFIX;

/** One OpenAPI operation: HTTP method, templated path and operation id. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** 100% of the operations of the specification, in document order. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ["GET", `${P}/apis`, "Api_ListByService"],
  ["HEAD", `${P}/apis/{apiId}`, "Api_GetEntityTag"],
  ["GET", `${P}/apis/{apiId}`, "Api_Get"],
  ["PUT", `${P}/apis/{apiId}`, "Api_CreateOrUpdate"],
  ["PATCH", `${P}/apis/{apiId}`, "Api_Update"],
  ["DELETE", `${P}/apis/{apiId}`, "Api_Delete"],
  ["GET", `${P}/apis/{apiId}/revisions`, "ApiRevision_ListByService"],
  ["GET", `${P}/apis/{apiId}/releases`, "ApiRelease_ListByService"],
  ["HEAD", `${P}/apis/{apiId}/releases/{releaseId}`, "ApiRelease_GetEntityTag"],
  ["GET", `${P}/apis/{apiId}/releases/{releaseId}`, "ApiRelease_Get"],
  ["PUT", `${P}/apis/{apiId}/releases/{releaseId}`, "ApiRelease_CreateOrUpdate"],
  ["PATCH", `${P}/apis/{apiId}/releases/{releaseId}`, "ApiRelease_Update"],
  ["DELETE", `${P}/apis/{apiId}/releases/{releaseId}`, "ApiRelease_Delete"],
  ["GET", `${P}/apis/{apiId}/operations`, "ApiOperation_ListByApi"],
  ["HEAD", `${P}/apis/{apiId}/operations/{operationId}`, "ApiOperation_GetEntityTag"],
  ["GET", `${P}/apis/{apiId}/operations/{operationId}`, "ApiOperation_Get"],
  ["PUT", `${P}/apis/{apiId}/operations/{operationId}`, "ApiOperation_CreateOrUpdate"],
  ["PATCH", `${P}/apis/{apiId}/operations/{operationId}`, "ApiOperation_Update"],
  ["DELETE", `${P}/apis/{apiId}/operations/{operationId}`, "ApiOperation_Delete"],
  ["GET", `${P}/apis/{apiId}/operations/{operationId}/policies`, "ApiOperationPolicy_ListByOperation"],
  ["HEAD", `${P}/apis/{apiId}/operations/{operationId}/policies/{policyId}`, "ApiOperationPolicy_GetEntityTag"],
  ["GET", `${P}/apis/{apiId}/operations/{operationId}/policies/{policyId}`, "ApiOperationPolicy_Get"],
  ["PUT", `${P}/apis/{apiId}/operations/{operationId}/policies/{policyId}`, "ApiOperationPolicy_CreateOrUpdate"],
  ["DELETE", `${P}/apis/{apiId}/operations/{operationId}/policies/{policyId}`, "ApiOperationPolicy_Delete"],
  ["GET", `${P}/apis/{apiId}/operations/{operationId}/tags`, "Tag_ListByOperation"],
  ["HEAD", `${P}/apis/{apiId}/operations/{operationId}/tags/{tagId}`, "Tag_GetEntityStateByOperation"],
  ["GET", `${P}/apis/{apiId}/operations/{operationId}/tags/{tagId}`, "Tag_GetByOperation"],
  ["PUT", `${P}/apis/{apiId}/operations/{operationId}/tags/{tagId}`, "Tag_AssignToOperation"],
  ["DELETE", `${P}/apis/{apiId}/operations/{operationId}/tags/{tagId}`, "Tag_DetachFromOperation"],
  ["GET", `${P}/apis/{apiId}/products`, "ApiProduct_ListByApis"],
  ["GET", `${P}/apis/{apiId}/policies`, "ApiPolicy_ListByApi"],
  ["HEAD", `${P}/apis/{apiId}/policies/{policyId}`, "ApiPolicy_GetEntityTag"],
  ["GET", `${P}/apis/{apiId}/policies/{policyId}`, "ApiPolicy_Get"],
  ["PUT", `${P}/apis/{apiId}/policies/{policyId}`, "ApiPolicy_CreateOrUpdate"],
  ["DELETE", `${P}/apis/{apiId}/policies/{policyId}`, "ApiPolicy_Delete"],
  ["GET", `${P}/apis/{apiId}/schemas`, "ApiSchema_ListByApi"],
  ["HEAD", `${P}/apis/{apiId}/schemas/{schemaId}`, "ApiSchema_GetEntityTag"],
  ["GET", `${P}/apis/{apiId}/schemas/{schemaId}`, "ApiSchema_Get"],
  ["PUT", `${P}/apis/{apiId}/schemas/{schemaId}`, "ApiSchema_CreateOrUpdate"],
  ["DELETE", `${P}/apis/{apiId}/schemas/{schemaId}`, "ApiSchema_Delete"],
  ["GET", `${P}/apis/{apiId}/diagnostics`, "ApiDiagnostic_ListByService"],
  ["HEAD", `${P}/apis/{apiId}/diagnostics/{diagnosticId}`, "ApiDiagnostic_GetEntityTag"],
  ["GET", `${P}/apis/{apiId}/diagnostics/{diagnosticId}`, "ApiDiagnostic_Get"],
  ["PUT", `${P}/apis/{apiId}/diagnostics/{diagnosticId}`, "ApiDiagnostic_CreateOrUpdate"],
  ["PATCH", `${P}/apis/{apiId}/diagnostics/{diagnosticId}`, "ApiDiagnostic_Update"],
  ["DELETE", `${P}/apis/{apiId}/diagnostics/{diagnosticId}`, "ApiDiagnostic_Delete"],
  ["GET", `${P}/apis/{apiId}/issues`, "ApiIssue_ListByService"],
  ["HEAD", `${P}/apis/{apiId}/issues/{issueId}`, "ApiIssue_GetEntityTag"],
  ["GET", `${P}/apis/{apiId}/issues/{issueId}`, "ApiIssue_Get"],
  ["PUT", `${P}/apis/{apiId}/issues/{issueId}`, "ApiIssue_CreateOrUpdate"],
  ["PATCH", `${P}/apis/{apiId}/issues/{issueId}`, "ApiIssue_Update"],
  ["DELETE", `${P}/apis/{apiId}/issues/{issueId}`, "ApiIssue_Delete"],
  ["GET", `${P}/apis/{apiId}/issues/{issueId}/comments`, "ApiIssueComment_ListByService"],
  ["HEAD", `${P}/apis/{apiId}/issues/{issueId}/comments/{commentId}`, "ApiIssueComment_GetEntityTag"],
  ["GET", `${P}/apis/{apiId}/issues/{issueId}/comments/{commentId}`, "ApiIssueComment_Get"],
  ["PUT", `${P}/apis/{apiId}/issues/{issueId}/comments/{commentId}`, "ApiIssueComment_CreateOrUpdate"],
  ["DELETE", `${P}/apis/{apiId}/issues/{issueId}/comments/{commentId}`, "ApiIssueComment_Delete"],
  ["GET", `${P}/apis/{apiId}/issues/{issueId}/attachments`, "ApiIssueAttachment_ListByService"],
  ["HEAD", `${P}/apis/{apiId}/issues/{issueId}/attachments/{attachmentId}`, "ApiIssueAttachment_GetEntityTag"],
  ["GET", `${P}/apis/{apiId}/issues/{issueId}/attachments/{attachmentId}`, "ApiIssueAttachment_Get"],
  ["PUT", `${P}/apis/{apiId}/issues/{issueId}/attachments/{attachmentId}`, "ApiIssueAttachment_CreateOrUpdate"],
  ["DELETE", `${P}/apis/{apiId}/issues/{issueId}/attachments/{attachmentId}`, "ApiIssueAttachment_Delete"],
  ["GET", `${P}/apis/{apiId}/tagDescriptions`, "ApiTagDescription_ListByService"],
  ["HEAD", `${P}/apis/{apiId}/tagDescriptions/{tagDescriptionId}`, "ApiTagDescription_GetEntityTag"],
  ["GET", `${P}/apis/{apiId}/tagDescriptions/{tagDescriptionId}`, "ApiTagDescription_Get"],
  ["PUT", `${P}/apis/{apiId}/tagDescriptions/{tagDescriptionId}`, "ApiTagDescription_CreateOrUpdate"],
  ["DELETE", `${P}/apis/{apiId}/tagDescriptions/{tagDescriptionId}`, "ApiTagDescription_Delete"],
  ["GET", `${P}/apis/{apiId}/tags`, "Tag_ListByApi"],
  ["HEAD", `${P}/apis/{apiId}/tags/{tagId}`, "Tag_GetEntityStateByApi"],
  ["GET", `${P}/apis/{apiId}/tags/{tagId}`, "Tag_GetByApi"],
  ["PUT", `${P}/apis/{apiId}/tags/{tagId}`, "Tag_AssignToApi"],
  ["DELETE", `${P}/apis/{apiId}/tags/{tagId}`, "Tag_DetachFromApi"],
  ["GET", `${P}/apis/{apiId}/operationsByTags`, "Operation_ListByTags"],
  ["GET", `${P}/apis/{apiId}?export=true`, "ApiExport_Get"],
];

/** Path parameter names of a templated path, in order of appearance. */
export function pathParams(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) names.push(name);
  }
  return names;
}

/** snake_case MCP tool name derived from an operation id. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}
