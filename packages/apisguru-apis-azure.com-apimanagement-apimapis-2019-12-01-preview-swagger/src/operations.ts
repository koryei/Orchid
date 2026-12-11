/**
 * Operation catalogue for the Azure API Management API entity provider.
 *
 * One entry per `(METHOD, path)` pair declared in the OpenAPI document,
 * including the path/query/header parameters each operation accepts.
 */

/** Declared type of a parameter as it appears in the OpenAPI document. */
export type ParamType = "string" | "integer" | "boolean";

/** One parameter accepted by an operation. */
export interface ParamSpec {
  readonly name: string;
  readonly type: ParamType;
  readonly required: boolean;
}

/** One OpenAPI operation with its full parameter surface. */
export interface OperationSpec {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly pathParams: readonly ParamSpec[];
  readonly query: readonly ParamSpec[];
  readonly headers: readonly ParamSpec[];
  readonly hasBody: boolean;
}

/** Union of every `operationId` declared in the OpenAPI document. */
export type OperationId =
  | "Api_ListByService"
  | "Api_Get"
  | "Api_CreateOrUpdate"
  | "Api_Update"
  | "Api_Delete"
  | "Api_GetEntityTag"
  | "ApiDiagnostic_ListByService"
  | "ApiDiagnostic_Get"
  | "ApiDiagnostic_CreateOrUpdate"
  | "ApiDiagnostic_Update"
  | "ApiDiagnostic_Delete"
  | "ApiDiagnostic_GetEntityTag"
  | "ApiIssue_ListByService"
  | "ApiIssue_Get"
  | "ApiIssue_CreateOrUpdate"
  | "ApiIssue_Update"
  | "ApiIssue_Delete"
  | "ApiIssue_GetEntityTag"
  | "ApiIssueAttachment_ListByService"
  | "ApiIssueAttachment_Get"
  | "ApiIssueAttachment_CreateOrUpdate"
  | "ApiIssueAttachment_Delete"
  | "ApiIssueAttachment_GetEntityTag"
  | "ApiIssueComment_ListByService"
  | "ApiIssueComment_Get"
  | "ApiIssueComment_CreateOrUpdate"
  | "ApiIssueComment_Delete"
  | "ApiIssueComment_GetEntityTag"
  | "ApiOperation_ListByApi"
  | "ApiOperation_Get"
  | "ApiOperation_CreateOrUpdate"
  | "ApiOperation_Update"
  | "ApiOperation_Delete"
  | "ApiOperation_GetEntityTag"
  | "ApiOperationPolicy_ListByOperation"
  | "ApiOperationPolicy_Get"
  | "ApiOperationPolicy_CreateOrUpdate"
  | "ApiOperationPolicy_Delete"
  | "ApiOperationPolicy_GetEntityTag"
  | "Tag_ListByOperation"
  | "Tag_GetByOperation"
  | "Tag_AssignToOperation"
  | "Tag_DetachFromOperation"
  | "Tag_GetEntityStateByOperation"
  | "Operation_ListByTags"
  | "ApiPolicy_ListByApi"
  | "ApiPolicy_Get"
  | "ApiPolicy_CreateOrUpdate"
  | "ApiPolicy_Delete"
  | "ApiPolicy_GetEntityTag"
  | "ApiProduct_ListByApis"
  | "ApiRelease_ListByService"
  | "ApiRelease_Get"
  | "ApiRelease_CreateOrUpdate"
  | "ApiRelease_Update"
  | "ApiRelease_Delete"
  | "ApiRelease_GetEntityTag"
  | "ApiRevision_ListByService"
  | "ApiSchema_ListByApi"
  | "ApiSchema_Get"
  | "ApiSchema_CreateOrUpdate"
  | "ApiSchema_Delete"
  | "ApiSchema_GetEntityTag"
  | "ApiTagDescription_ListByService"
  | "ApiTagDescription_Get"
  | "ApiTagDescription_CreateOrUpdate"
  | "ApiTagDescription_Delete"
  | "ApiTagDescription_GetEntityTag"
  | "Tag_ListByApi"
  | "Tag_GetByApi"
  | "Tag_AssignToApi"
  | "Tag_DetachFromApi"
  | "Tag_GetEntityStateByApi"
;

/** 100% of the operations declared in the OpenAPI document. */
export const OPERATIONS: readonly OperationSpec[] = [
  {
    operationId: "Api_ListByService",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "$filter", type: "string", required: false }, { name: "$top", type: "integer", required: false }, { name: "$skip", type: "integer", required: false }, { name: "tags", type: "string", required: false }, { name: "expandApiVersionSet", type: "boolean", required: false }, { name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "Api_Get",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "Api_CreateOrUpdate",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: false }],
    hasBody: true,
  },
  {
    operationId: "Api_Update",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: true }],
    hasBody: true,
  },
  {
    operationId: "Api_Delete",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "deleteRevisions", type: "boolean", required: false }, { name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: true }],
    hasBody: false,
  },
  {
    operationId: "Api_GetEntityTag",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiDiagnostic_ListByService",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/diagnostics",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "$filter", type: "string", required: false }, { name: "$top", type: "integer", required: false }, { name: "$skip", type: "integer", required: false }, { name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiDiagnostic_Get",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/diagnostics/{diagnosticId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "diagnosticId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiDiagnostic_CreateOrUpdate",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/diagnostics/{diagnosticId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "diagnosticId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: false }],
    hasBody: true,
  },
  {
    operationId: "ApiDiagnostic_Update",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/diagnostics/{diagnosticId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "diagnosticId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: true }],
    hasBody: true,
  },
  {
    operationId: "ApiDiagnostic_Delete",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/diagnostics/{diagnosticId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "diagnosticId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: true }],
    hasBody: false,
  },
  {
    operationId: "ApiDiagnostic_GetEntityTag",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/diagnostics/{diagnosticId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "diagnosticId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiIssue_ListByService",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/issues",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "$filter", type: "string", required: false }, { name: "expandCommentsAttachments", type: "boolean", required: false }, { name: "$top", type: "integer", required: false }, { name: "$skip", type: "integer", required: false }, { name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiIssue_Get",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/issues/{issueId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "issueId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "expandCommentsAttachments", type: "boolean", required: false }, { name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiIssue_CreateOrUpdate",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/issues/{issueId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "issueId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: false }],
    hasBody: true,
  },
  {
    operationId: "ApiIssue_Update",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/issues/{issueId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "issueId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: true }],
    hasBody: true,
  },
  {
    operationId: "ApiIssue_Delete",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/issues/{issueId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "issueId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: true }],
    hasBody: false,
  },
  {
    operationId: "ApiIssue_GetEntityTag",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/issues/{issueId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "issueId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiIssueAttachment_ListByService",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/issues/{issueId}/attachments",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "issueId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "$filter", type: "string", required: false }, { name: "$top", type: "integer", required: false }, { name: "$skip", type: "integer", required: false }, { name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiIssueAttachment_Get",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/issues/{issueId}/attachments/{attachmentId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "issueId", type: "string", required: true }, { name: "attachmentId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiIssueAttachment_CreateOrUpdate",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/issues/{issueId}/attachments/{attachmentId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "issueId", type: "string", required: true }, { name: "attachmentId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: false }],
    hasBody: true,
  },
  {
    operationId: "ApiIssueAttachment_Delete",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/issues/{issueId}/attachments/{attachmentId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "issueId", type: "string", required: true }, { name: "attachmentId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: true }],
    hasBody: false,
  },
  {
    operationId: "ApiIssueAttachment_GetEntityTag",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/issues/{issueId}/attachments/{attachmentId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "issueId", type: "string", required: true }, { name: "attachmentId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiIssueComment_ListByService",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/issues/{issueId}/comments",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "issueId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "$filter", type: "string", required: false }, { name: "$top", type: "integer", required: false }, { name: "$skip", type: "integer", required: false }, { name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiIssueComment_Get",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/issues/{issueId}/comments/{commentId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "issueId", type: "string", required: true }, { name: "commentId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiIssueComment_CreateOrUpdate",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/issues/{issueId}/comments/{commentId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "issueId", type: "string", required: true }, { name: "commentId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: false }],
    hasBody: true,
  },
  {
    operationId: "ApiIssueComment_Delete",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/issues/{issueId}/comments/{commentId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "issueId", type: "string", required: true }, { name: "commentId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: true }],
    hasBody: false,
  },
  {
    operationId: "ApiIssueComment_GetEntityTag",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/issues/{issueId}/comments/{commentId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "issueId", type: "string", required: true }, { name: "commentId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiOperation_ListByApi",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/operations",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "$filter", type: "string", required: false }, { name: "$top", type: "integer", required: false }, { name: "$skip", type: "integer", required: false }, { name: "tags", type: "string", required: false }, { name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiOperation_Get",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/operations/{operationId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "operationId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiOperation_CreateOrUpdate",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/operations/{operationId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "operationId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: false }],
    hasBody: true,
  },
  {
    operationId: "ApiOperation_Update",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/operations/{operationId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "operationId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: true }],
    hasBody: true,
  },
  {
    operationId: "ApiOperation_Delete",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/operations/{operationId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "operationId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: true }],
    hasBody: false,
  },
  {
    operationId: "ApiOperation_GetEntityTag",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/operations/{operationId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "operationId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiOperationPolicy_ListByOperation",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/operations/{operationId}/policies",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "operationId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiOperationPolicy_Get",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/operations/{operationId}/policies/{policyId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "operationId", type: "string", required: true }, { name: "policyId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "format", type: "string", required: false }, { name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiOperationPolicy_CreateOrUpdate",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/operations/{operationId}/policies/{policyId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "operationId", type: "string", required: true }, { name: "policyId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: false }],
    hasBody: true,
  },
  {
    operationId: "ApiOperationPolicy_Delete",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/operations/{operationId}/policies/{policyId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "operationId", type: "string", required: true }, { name: "policyId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: true }],
    hasBody: false,
  },
  {
    operationId: "ApiOperationPolicy_GetEntityTag",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/operations/{operationId}/policies/{policyId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "operationId", type: "string", required: true }, { name: "policyId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "Tag_ListByOperation",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/operations/{operationId}/tags",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "operationId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "$filter", type: "string", required: false }, { name: "$top", type: "integer", required: false }, { name: "$skip", type: "integer", required: false }, { name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "Tag_GetByOperation",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/operations/{operationId}/tags/{tagId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "operationId", type: "string", required: true }, { name: "tagId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "Tag_AssignToOperation",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/operations/{operationId}/tags/{tagId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "operationId", type: "string", required: true }, { name: "tagId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "Tag_DetachFromOperation",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/operations/{operationId}/tags/{tagId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "operationId", type: "string", required: true }, { name: "tagId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "Tag_GetEntityStateByOperation",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/operations/{operationId}/tags/{tagId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "operationId", type: "string", required: true }, { name: "tagId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "Operation_ListByTags",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/operationsByTags",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "$filter", type: "string", required: false }, { name: "$top", type: "integer", required: false }, { name: "$skip", type: "integer", required: false }, { name: "includeNotTaggedOperations", type: "boolean", required: false }, { name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiPolicy_ListByApi",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/policies",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiPolicy_Get",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/policies/{policyId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "policyId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "format", type: "string", required: false }, { name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiPolicy_CreateOrUpdate",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/policies/{policyId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "policyId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: false }],
    hasBody: true,
  },
  {
    operationId: "ApiPolicy_Delete",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/policies/{policyId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "policyId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: true }],
    hasBody: false,
  },
  {
    operationId: "ApiPolicy_GetEntityTag",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/policies/{policyId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "policyId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiProduct_ListByApis",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/products",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "$filter", type: "string", required: false }, { name: "$top", type: "integer", required: false }, { name: "$skip", type: "integer", required: false }, { name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiRelease_ListByService",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/releases",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "$filter", type: "string", required: false }, { name: "$top", type: "integer", required: false }, { name: "$skip", type: "integer", required: false }, { name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiRelease_Get",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/releases/{releaseId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "releaseId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiRelease_CreateOrUpdate",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/releases/{releaseId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "releaseId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: false }],
    hasBody: true,
  },
  {
    operationId: "ApiRelease_Update",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/releases/{releaseId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "releaseId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: true }],
    hasBody: true,
  },
  {
    operationId: "ApiRelease_Delete",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/releases/{releaseId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "releaseId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: true }],
    hasBody: false,
  },
  {
    operationId: "ApiRelease_GetEntityTag",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/releases/{releaseId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "releaseId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiRevision_ListByService",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/revisions",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "$filter", type: "string", required: false }, { name: "$top", type: "integer", required: false }, { name: "$skip", type: "integer", required: false }, { name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiSchema_ListByApi",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/schemas",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "$filter", type: "string", required: false }, { name: "$top", type: "integer", required: false }, { name: "$skip", type: "integer", required: false }, { name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiSchema_Get",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/schemas/{schemaId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "schemaId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiSchema_CreateOrUpdate",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/schemas/{schemaId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "schemaId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: false }],
    hasBody: true,
  },
  {
    operationId: "ApiSchema_Delete",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/schemas/{schemaId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "schemaId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "force", type: "boolean", required: false }, { name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: true }],
    hasBody: false,
  },
  {
    operationId: "ApiSchema_GetEntityTag",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/schemas/{schemaId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "schemaId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiTagDescription_ListByService",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/tagDescriptions",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "$filter", type: "string", required: false }, { name: "$top", type: "integer", required: false }, { name: "$skip", type: "integer", required: false }, { name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiTagDescription_Get",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/tagDescriptions/{tagDescriptionId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "tagDescriptionId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "ApiTagDescription_CreateOrUpdate",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/tagDescriptions/{tagDescriptionId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "tagDescriptionId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: false }],
    hasBody: true,
  },
  {
    operationId: "ApiTagDescription_Delete",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/tagDescriptions/{tagDescriptionId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "tagDescriptionId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [{ name: "If-Match", type: "string", required: true }],
    hasBody: false,
  },
  {
    operationId: "ApiTagDescription_GetEntityTag",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/tagDescriptions/{tagDescriptionId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "tagDescriptionId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "Tag_ListByApi",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/tags",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "$filter", type: "string", required: false }, { name: "$top", type: "integer", required: false }, { name: "$skip", type: "integer", required: false }, { name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "Tag_GetByApi",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/tags/{tagId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "tagId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "Tag_AssignToApi",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/tags/{tagId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "tagId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "Tag_DetachFromApi",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/tags/{tagId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "tagId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
  {
    operationId: "Tag_GetEntityStateByApi",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apis/{apiId}/tags/{tagId}",
    pathParams: [{ name: "resourceGroupName", type: "string", required: true }, { name: "serviceName", type: "string", required: true }, { name: "apiId", type: "string", required: true }, { name: "tagId", type: "string", required: true }, { name: "subscriptionId", type: "string", required: true }],
    query: [{ name: "api-version", type: "string", required: true }],
    headers: [],
    hasBody: false,
  },
];
