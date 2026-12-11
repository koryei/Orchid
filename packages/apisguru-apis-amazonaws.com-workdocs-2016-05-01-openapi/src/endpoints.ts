/** HTTP verbs used by the Amazon WorkDocs REST surface. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

/** One OpenAPI operation: HTTP verb, templated path and canonical operationId. */
export interface SdkEndpoint {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Compact table row: [method, path, operationId]. */
export type EndpointRow = readonly [HttpMethod, string, string];

/**
 * Every (METHOD, path) pair declared by the Amazon WorkDocs 2016-05-01
 * OpenAPI document, one short row each.
 */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ["DELETE", "/api/v1/documents/{DocumentId}/versions/{VersionId}", "AbortDocumentVersionUpload"],
  ["GET", "/api/v1/documents/{DocumentId}/versions/{VersionId}", "GetDocumentVersion"],
  ["PATCH", "/api/v1/documents/{DocumentId}/versions/{VersionId}", "UpdateDocumentVersion"],
  ["POST", "/api/v1/users/{UserId}/activation", "ActivateUser"],
  ["DELETE", "/api/v1/users/{UserId}/activation", "DeactivateUser"],
  ["POST", "/api/v1/resources/{ResourceId}/permissions", "AddResourcePermissions"],
  ["GET", "/api/v1/resources/{ResourceId}/permissions", "DescribeResourcePermissions"],
  ["DELETE", "/api/v1/resources/{ResourceId}/permissions", "RemoveAllResourcePermissions"],
  ["POST", "/api/v1/documents/{DocumentId}/versions/{VersionId}/comment", "CreateComment"],
  ["PUT", "/api/v1/resources/{ResourceId}/customMetadata", "CreateCustomMetadata"],
  ["DELETE", "/api/v1/resources/{ResourceId}/customMetadata", "DeleteCustomMetadata"],
  ["POST", "/api/v1/folders", "CreateFolder"],
  ["PUT", "/api/v1/resources/{ResourceId}/labels", "CreateLabels"],
  ["DELETE", "/api/v1/resources/{ResourceId}/labels", "DeleteLabels"],
  ["POST", "/api/v1/organizations/{OrganizationId}/subscriptions", "CreateNotificationSubscription"],
  ["GET", "/api/v1/organizations/{OrganizationId}/subscriptions", "DescribeNotificationSubscriptions"],
  ["POST", "/api/v1/users", "CreateUser"],
  ["GET", "/api/v1/users", "DescribeUsers"],
  ["DELETE", "/api/v1/documents/{DocumentId}/versions/{VersionId}/comment/{CommentId}", "DeleteComment"],
  ["DELETE", "/api/v1/documents/{DocumentId}", "DeleteDocument"],
  ["GET", "/api/v1/documents/{DocumentId}", "GetDocument"],
  ["PATCH", "/api/v1/documents/{DocumentId}", "UpdateDocument"],
  ["DELETE", "/api/v1/documentVersions/{DocumentId}/versions/{VersionId}#deletePriorVersions", "DeleteDocumentVersion"],
  ["DELETE", "/api/v1/folders/{FolderId}", "DeleteFolder"],
  ["GET", "/api/v1/folders/{FolderId}", "GetFolder"],
  ["PATCH", "/api/v1/folders/{FolderId}", "UpdateFolder"],
  ["DELETE", "/api/v1/folders/{FolderId}/contents", "DeleteFolderContents"],
  ["GET", "/api/v1/folders/{FolderId}/contents", "DescribeFolderContents"],
  ["DELETE", "/api/v1/organizations/{OrganizationId}/subscriptions/{SubscriptionId}", "DeleteNotificationSubscription"],
  ["DELETE", "/api/v1/users/{UserId}", "DeleteUser"],
  ["PATCH", "/api/v1/users/{UserId}", "UpdateUser"],
  ["GET", "/api/v1/activities", "DescribeActivities"],
  ["GET", "/api/v1/documents/{DocumentId}/versions/{VersionId}/comments", "DescribeComments"],
  ["GET", "/api/v1/documents/{DocumentId}/versions", "DescribeDocumentVersions"],
  ["GET", "/api/v1/groups#searchQuery", "DescribeGroups"],
  ["GET", "/api/v1/me/root#Authentication", "DescribeRootFolders"],
  ["GET", "/api/v1/me#Authentication", "GetCurrentUser"],
  ["GET", "/api/v1/documents/{DocumentId}/path", "GetDocumentPath"],
  ["GET", "/api/v1/folders/{FolderId}/path", "GetFolderPath"],
  ["GET", "/api/v1/resources", "GetResources"],
  ["POST", "/api/v1/documents", "InitiateDocumentVersionUpload"],
  ["DELETE", "/api/v1/resources/{ResourceId}/permissions/{PrincipalId}", "RemoveResourcePermission"],
  ["POST", "/api/v1/documentVersions/restore/{DocumentId}", "RestoreDocumentVersions"],
  ["POST", "/api/v1/search", "SearchResources"],
];

/** Materialised endpoint manifest covering 100% of the OpenAPI operations. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Names of the `{Parameter}` placeholders embedded in a templated path. */
export function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => String(match[1]));
}
