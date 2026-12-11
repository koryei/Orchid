/**
 * Table of every operation defined in the Azure API Management
 * `2022-09-01-preview` OpenAPI document.
 *
 * Paths are composed from shared prefixes so each operation stays a single
 * short row instead of a hand-written method.
 */

/** One OpenAPI operation: HTTP method, templated path and operation id. */
export interface EndpointRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const API = `${SERVICE}/apis/{apiId}`;
const OPERATION = `${API}/operations/{operationId}`;
const RELEASE = `${API}/releases/{releaseId}`;
const OP_POLICY = `${OPERATION}/policies/{policyId}`;
const OP_TAG = `${OPERATION}/tags/{tagId}`;
const RESOLVER = `${API}/resolvers/{resolverId}`;
const RESOLVER_POLICY = `${RESOLVER}/policies/{policyId}`;
const API_POLICY = `${API}/policies/{policyId}`;
const SCHEMA = `${API}/schemas/{schemaId}`;
const DIAGNOSTIC = `${API}/diagnostics/{diagnosticId}`;
const ISSUE = `${API}/issues/{issueId}`;
const COMMENT = `${ISSUE}/comments/{commentId}`;
const ATTACHMENT = `${ISSUE}/attachments/{attachmentId}`;
const TAG_DESCRIPTION = `${API}/tagDescriptions/{tagDescriptionId}`;
const API_TAG = `${API}/tags/{tagId}`;
const WIKI = `${API}/wikis/default`;

/** 100% of the operations of the OpenAPI document. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  // Api
  { method: "GET", path: `${SERVICE}/apis`, operationId: "Api_ListByService" },
  { method: "HEAD", path: API, operationId: "Api_GetEntityTag" },
  { method: "GET", path: API, operationId: "Api_Get" },
  { method: "PUT", path: API, operationId: "Api_CreateOrUpdate" },
  { method: "PATCH", path: API, operationId: "Api_Update" },
  { method: "DELETE", path: API, operationId: "Api_Delete" },
  // ApiRevision / ApiRelease
  { method: "GET", path: `${API}/revisions`, operationId: "ApiRevision_ListByService" },
  { method: "GET", path: `${API}/releases`, operationId: "ApiRelease_ListByService" },
  { method: "HEAD", path: RELEASE, operationId: "ApiRelease_GetEntityTag" },
  { method: "GET", path: RELEASE, operationId: "ApiRelease_Get" },
  { method: "PUT", path: RELEASE, operationId: "ApiRelease_CreateOrUpdate" },
  { method: "PATCH", path: RELEASE, operationId: "ApiRelease_Update" },
  { method: "DELETE", path: RELEASE, operationId: "ApiRelease_Delete" },
  // ApiOperation
  { method: "GET", path: `${API}/operations`, operationId: "ApiOperation_ListByApi" },
  { method: "HEAD", path: OPERATION, operationId: "ApiOperation_GetEntityTag" },
  { method: "GET", path: OPERATION, operationId: "ApiOperation_Get" },
  { method: "PUT", path: OPERATION, operationId: "ApiOperation_CreateOrUpdate" },
  { method: "PATCH", path: OPERATION, operationId: "ApiOperation_Update" },
  { method: "DELETE", path: OPERATION, operationId: "ApiOperation_Delete" },
  // ApiOperationPolicy
  { method: "GET", path: `${OPERATION}/policies`, operationId: "ApiOperationPolicy_ListByOperation" },
  { method: "HEAD", path: OP_POLICY, operationId: "ApiOperationPolicy_GetEntityTag" },
  { method: "GET", path: OP_POLICY, operationId: "ApiOperationPolicy_Get" },
  { method: "PUT", path: OP_POLICY, operationId: "ApiOperationPolicy_CreateOrUpdate" },
  { method: "DELETE", path: OP_POLICY, operationId: "ApiOperationPolicy_Delete" },
  // ApiOperationTag
  { method: "GET", path: `${OPERATION}/tags`, operationId: "Tag_ListByOperation" },
  { method: "HEAD", path: OP_TAG, operationId: "Tag_GetEntityStateByOperation" },
  { method: "GET", path: OP_TAG, operationId: "Tag_GetByOperation" },
  { method: "PUT", path: OP_TAG, operationId: "Tag_AssignToOperation" },
  { method: "DELETE", path: OP_TAG, operationId: "Tag_DetachFromOperation" },
  // GraphQLApiResolver
  { method: "GET", path: `${API}/resolvers`, operationId: "GraphQLApiResolver_ListByApi" },
  { method: "HEAD", path: RESOLVER, operationId: "GraphQLApiResolver_GetEntityTag" },
  { method: "GET", path: RESOLVER, operationId: "GraphQLApiResolver_Get" },
  { method: "PUT", path: RESOLVER, operationId: "GraphQLApiResolver_CreateOrUpdate" },
  { method: "PATCH", path: RESOLVER, operationId: "GraphQLApiResolver_Update" },
  { method: "DELETE", path: RESOLVER, operationId: "GraphQLApiResolver_Delete" },
  // GraphQLApiResolverPolicy
  { method: "GET", path: `${RESOLVER}/policies`, operationId: "GraphQLApiResolverPolicy_ListByResolver" },
  { method: "HEAD", path: RESOLVER_POLICY, operationId: "GraphQLApiResolverPolicy_GetEntityTag" },
  { method: "GET", path: RESOLVER_POLICY, operationId: "GraphQLApiResolverPolicy_Get" },
  { method: "PUT", path: RESOLVER_POLICY, operationId: "GraphQLApiResolverPolicy_CreateOrUpdate" },
  { method: "DELETE", path: RESOLVER_POLICY, operationId: "GraphQLApiResolverPolicy_Delete" },
  // ApiProduct / ApiPolicy
  { method: "GET", path: `${API}/products`, operationId: "ApiProduct_ListByApis" },
  { method: "GET", path: `${API}/policies`, operationId: "ApiPolicy_ListByApi" },
  { method: "HEAD", path: API_POLICY, operationId: "ApiPolicy_GetEntityTag" },
  { method: "GET", path: API_POLICY, operationId: "ApiPolicy_Get" },
  { method: "PUT", path: API_POLICY, operationId: "ApiPolicy_CreateOrUpdate" },
  { method: "DELETE", path: API_POLICY, operationId: "ApiPolicy_Delete" },
  // ApiSchema
  { method: "GET", path: `${API}/schemas`, operationId: "ApiSchema_ListByApi" },
  { method: "HEAD", path: SCHEMA, operationId: "ApiSchema_GetEntityTag" },
  { method: "GET", path: SCHEMA, operationId: "ApiSchema_Get" },
  { method: "PUT", path: SCHEMA, operationId: "ApiSchema_CreateOrUpdate" },
  { method: "DELETE", path: SCHEMA, operationId: "ApiSchema_Delete" },
  // ApiDiagnostic
  { method: "GET", path: `${API}/diagnostics`, operationId: "ApiDiagnostic_ListByService" },
  { method: "HEAD", path: DIAGNOSTIC, operationId: "ApiDiagnostic_GetEntityTag" },
  { method: "GET", path: DIAGNOSTIC, operationId: "ApiDiagnostic_Get" },
  { method: "PUT", path: DIAGNOSTIC, operationId: "ApiDiagnostic_CreateOrUpdate" },
  { method: "PATCH", path: DIAGNOSTIC, operationId: "ApiDiagnostic_Update" },
  { method: "DELETE", path: DIAGNOSTIC, operationId: "ApiDiagnostic_Delete" },
  // ApiIssue
  { method: "GET", path: `${API}/issues`, operationId: "ApiIssue_ListByService" },
  { method: "HEAD", path: ISSUE, operationId: "ApiIssue_GetEntityTag" },
  { method: "GET", path: ISSUE, operationId: "ApiIssue_Get" },
  { method: "PUT", path: ISSUE, operationId: "ApiIssue_CreateOrUpdate" },
  { method: "PATCH", path: ISSUE, operationId: "ApiIssue_Update" },
  { method: "DELETE", path: ISSUE, operationId: "ApiIssue_Delete" },
  // ApiIssueComment
  { method: "GET", path: `${ISSUE}/comments`, operationId: "ApiIssueComment_ListByService" },
  { method: "HEAD", path: COMMENT, operationId: "ApiIssueComment_GetEntityTag" },
  { method: "GET", path: COMMENT, operationId: "ApiIssueComment_Get" },
  { method: "PUT", path: COMMENT, operationId: "ApiIssueComment_CreateOrUpdate" },
  { method: "DELETE", path: COMMENT, operationId: "ApiIssueComment_Delete" },
  // ApiIssueAttachment
  { method: "GET", path: `${ISSUE}/attachments`, operationId: "ApiIssueAttachment_ListByService" },
  { method: "HEAD", path: ATTACHMENT, operationId: "ApiIssueAttachment_GetEntityTag" },
  { method: "GET", path: ATTACHMENT, operationId: "ApiIssueAttachment_Get" },
  { method: "PUT", path: ATTACHMENT, operationId: "ApiIssueAttachment_CreateOrUpdate" },
  { method: "DELETE", path: ATTACHMENT, operationId: "ApiIssueAttachment_Delete" },
  // ApiTagDescription
  { method: "GET", path: `${API}/tagDescriptions`, operationId: "ApiTagDescription_ListByService" },
  { method: "HEAD", path: TAG_DESCRIPTION, operationId: "ApiTagDescription_GetEntityTag" },
  { method: "GET", path: TAG_DESCRIPTION, operationId: "ApiTagDescription_Get" },
  { method: "PUT", path: TAG_DESCRIPTION, operationId: "ApiTagDescription_CreateOrUpdate" },
  { method: "DELETE", path: TAG_DESCRIPTION, operationId: "ApiTagDescription_Delete" },
  // ApiTag
  { method: "GET", path: `${API}/tags`, operationId: "Tag_ListByApi" },
  { method: "HEAD", path: API_TAG, operationId: "Tag_GetEntityStateByApi" },
  { method: "GET", path: API_TAG, operationId: "Tag_GetByApi" },
  { method: "PUT", path: API_TAG, operationId: "Tag_AssignToApi" },
  { method: "DELETE", path: API_TAG, operationId: "Tag_DetachFromApi" },
  // ApiOperationsByTag / ApiWiki
  { method: "GET", path: `${API}/operationsByTags`, operationId: "Operation_ListByTags" },
  { method: "HEAD", path: WIKI, operationId: "ApiWiki_GetEntityTag" },
  { method: "GET", path: WIKI, operationId: "ApiWiki_Get" },
  { method: "PUT", path: WIKI, operationId: "ApiWiki_CreateOrUpdate" },
  { method: "PATCH", path: WIKI, operationId: "ApiWiki_Update" },
  { method: "DELETE", path: WIKI, operationId: "ApiWiki_Delete" },
  { method: "GET", path: `${API}/wikis`, operationId: "ApiWikis_List" },
];
