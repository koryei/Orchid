/**
 * Table of every OpenAPI operation of the API Management (2021-01-01-preview)
 * document. `SDK_ENDPOINTS` and the MCP tool catalogue are both derived from
 * this single source of truth.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Resource path shared by every operation of the service. */
const SVC = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const API = `${SVC}/apis`;
const API_ID = `${API}/{apiId}`;
const OP = `${API_ID}/operations/{operationId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: API, operationId: "Api_ListByService" },
  { method: "HEAD", path: API_ID, operationId: "Api_GetEntityTag" },
  { method: "GET", path: API_ID, operationId: "Api_Get" },
  { method: "PUT", path: API_ID, operationId: "Api_CreateOrUpdate" },
  { method: "PATCH", path: API_ID, operationId: "Api_Update" },
  { method: "DELETE", path: API_ID, operationId: "Api_Delete" },
  { method: "GET", path: `${API_ID}/revisions`, operationId: "ApiRevision_ListByService" },
  { method: "GET", path: `${API_ID}/releases`, operationId: "ApiRelease_ListByService" },
  { method: "HEAD", path: `${API_ID}/releases/{releaseId}`, operationId: "ApiRelease_GetEntityTag" },
  { method: "GET", path: `${API_ID}/releases/{releaseId}`, operationId: "ApiRelease_Get" },
  { method: "PUT", path: `${API_ID}/releases/{releaseId}`, operationId: "ApiRelease_CreateOrUpdate" },
  { method: "PATCH", path: `${API_ID}/releases/{releaseId}`, operationId: "ApiRelease_Update" },
  { method: "DELETE", path: `${API_ID}/releases/{releaseId}`, operationId: "ApiRelease_Delete" },
  { method: "GET", path: `${API_ID}/operations`, operationId: "ApiOperation_ListByApi" },
  { method: "HEAD", path: OP, operationId: "ApiOperation_GetEntityTag" },
  { method: "GET", path: OP, operationId: "ApiOperation_Get" },
  { method: "PUT", path: OP, operationId: "ApiOperation_CreateOrUpdate" },
  { method: "PATCH", path: OP, operationId: "ApiOperation_Update" },
  { method: "DELETE", path: OP, operationId: "ApiOperation_Delete" },
  { method: "GET", path: `${OP}/policies`, operationId: "ApiOperationPolicy_ListByOperation" },
  { method: "HEAD", path: `${OP}/policies/{policyId}`, operationId: "ApiOperationPolicy_GetEntityTag" },
  { method: "GET", path: `${OP}/policies/{policyId}`, operationId: "ApiOperationPolicy_Get" },
  { method: "PUT", path: `${OP}/policies/{policyId}`, operationId: "ApiOperationPolicy_CreateOrUpdate" },
  { method: "DELETE", path: `${OP}/policies/{policyId}`, operationId: "ApiOperationPolicy_Delete" },
  { method: "GET", path: `${OP}/tags`, operationId: "Tag_ListByOperation" },
  { method: "HEAD", path: `${OP}/tags/{tagId}`, operationId: "Tag_GetEntityStateByOperation" },
  { method: "GET", path: `${OP}/tags/{tagId}`, operationId: "Tag_GetByOperation" },
  { method: "PUT", path: `${OP}/tags/{tagId}`, operationId: "Tag_AssignToOperation" },
  { method: "DELETE", path: `${OP}/tags/{tagId}`, operationId: "Tag_DetachFromOperation" },
  { method: "GET", path: `${API_ID}/products`, operationId: "ApiProduct_ListByApis" },
  { method: "GET", path: `${API_ID}/policies`, operationId: "ApiPolicy_ListByApi" },
  { method: "HEAD", path: `${API_ID}/policies/{policyId}`, operationId: "ApiPolicy_GetEntityTag" },
  { method: "GET", path: `${API_ID}/policies/{policyId}`, operationId: "ApiPolicy_Get" },
  { method: "PUT", path: `${API_ID}/policies/{policyId}`, operationId: "ApiPolicy_CreateOrUpdate" },
  { method: "DELETE", path: `${API_ID}/policies/{policyId}`, operationId: "ApiPolicy_Delete" },
  { method: "GET", path: `${API_ID}/schemas`, operationId: "ApiSchema_ListByApi" },
  { method: "HEAD", path: `${API_ID}/schemas/{schemaId}`, operationId: "ApiSchema_GetEntityTag" },
  { method: "GET", path: `${API_ID}/schemas/{schemaId}`, operationId: "ApiSchema_Get" },
  { method: "PUT", path: `${API_ID}/schemas/{schemaId}`, operationId: "ApiSchema_CreateOrUpdate" },
  { method: "DELETE", path: `${API_ID}/schemas/{schemaId}`, operationId: "ApiSchema_Delete" },
  { method: "GET", path: `${API_ID}/diagnostics`, operationId: "ApiDiagnostic_ListByService" },
  { method: "HEAD", path: `${API_ID}/diagnostics/{diagnosticId}`, operationId: "ApiDiagnostic_GetEntityTag" },
  { method: "GET", path: `${API_ID}/diagnostics/{diagnosticId}`, operationId: "ApiDiagnostic_Get" },
  { method: "PUT", path: `${API_ID}/diagnostics/{diagnosticId}`, operationId: "ApiDiagnostic_CreateOrUpdate" },
  { method: "PATCH", path: `${API_ID}/diagnostics/{diagnosticId}`, operationId: "ApiDiagnostic_Update" },
  { method: "DELETE", path: `${API_ID}/diagnostics/{diagnosticId}`, operationId: "ApiDiagnostic_Delete" },
  { method: "GET", path: `${API_ID}/issues`, operationId: "ApiIssue_ListByService" },
  { method: "HEAD", path: `${API_ID}/issues/{issueId}`, operationId: "ApiIssue_GetEntityTag" },
  { method: "GET", path: `${API_ID}/issues/{issueId}`, operationId: "ApiIssue_Get" },
  { method: "PUT", path: `${API_ID}/issues/{issueId}`, operationId: "ApiIssue_CreateOrUpdate" },
  { method: "PATCH", path: `${API_ID}/issues/{issueId}`, operationId: "ApiIssue_Update" },
  { method: "DELETE", path: `${API_ID}/issues/{issueId}`, operationId: "ApiIssue_Delete" },
  { method: "GET", path: `${API_ID}/issues/{issueId}/comments`, operationId: "ApiIssueComment_ListByService" },
  { method: "HEAD", path: `${API_ID}/issues/{issueId}/comments/{commentId}`, operationId: "ApiIssueComment_GetEntityTag" },
  { method: "GET", path: `${API_ID}/issues/{issueId}/comments/{commentId}`, operationId: "ApiIssueComment_Get" },
  { method: "PUT", path: `${API_ID}/issues/{issueId}/comments/{commentId}`, operationId: "ApiIssueComment_CreateOrUpdate" },
  { method: "DELETE", path: `${API_ID}/issues/{issueId}/comments/{commentId}`, operationId: "ApiIssueComment_Delete" },
  { method: "GET", path: `${API_ID}/issues/{issueId}/attachments`, operationId: "ApiIssueAttachment_ListByService" },
  { method: "HEAD", path: `${API_ID}/issues/{issueId}/attachments/{attachmentId}`, operationId: "ApiIssueAttachment_GetEntityTag" },
  { method: "GET", path: `${API_ID}/issues/{issueId}/attachments/{attachmentId}`, operationId: "ApiIssueAttachment_Get" },
  { method: "PUT", path: `${API_ID}/issues/{issueId}/attachments/{attachmentId}`, operationId: "ApiIssueAttachment_CreateOrUpdate" },
  { method: "DELETE", path: `${API_ID}/issues/{issueId}/attachments/{attachmentId}`, operationId: "ApiIssueAttachment_Delete" },
  { method: "GET", path: `${API_ID}/tagDescriptions`, operationId: "ApiTagDescription_ListByService" },
  { method: "HEAD", path: `${API_ID}/tagDescriptions/{tagDescriptionId}`, operationId: "ApiTagDescription_GetEntityTag" },
  { method: "GET", path: `${API_ID}/tagDescriptions/{tagDescriptionId}`, operationId: "ApiTagDescription_Get" },
  { method: "PUT", path: `${API_ID}/tagDescriptions/{tagDescriptionId}`, operationId: "ApiTagDescription_CreateOrUpdate" },
  { method: "DELETE", path: `${API_ID}/tagDescriptions/{tagDescriptionId}`, operationId: "ApiTagDescription_Delete" },
  { method: "GET", path: `${API_ID}/tags`, operationId: "Tag_ListByApi" },
  { method: "HEAD", path: `${API_ID}/tags/{tagId}`, operationId: "Tag_GetEntityStateByApi" },
  { method: "GET", path: `${API_ID}/tags/{tagId}`, operationId: "Tag_GetByApi" },
  { method: "PUT", path: `${API_ID}/tags/{tagId}`, operationId: "Tag_AssignToApi" },
  { method: "DELETE", path: `${API_ID}/tags/{tagId}`, operationId: "Tag_DetachFromApi" },
  { method: "GET", path: `${API_ID}/operationsByTags`, operationId: "Operation_ListByTags" },
  { method: "GET", path: `${API_ID}?export=true`, operationId: "ApiExport_Get" },
];
