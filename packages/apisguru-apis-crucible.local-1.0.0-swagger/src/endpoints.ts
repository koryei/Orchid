/**
 * Operation table for the Crucible REST API
 * (`apisguru-apis-crucible.local-1.0.0-swagger`).
 *
 * Every `(METHOD, path)` pair of the OpenAPI document is listed exactly once so
 * that the SDK and the MCP server share a single source of truth.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  /** Names of the `{placeholder}` segments of {@link path}. */
  readonly pathParams: readonly string[];
  /** Names of the accepted query-string parameters. */
  readonly queryParams: readonly string[];
}

type RawEndpoint = readonly [
  method: string,
  path: string,
  operationId: string,
  pathParams: string,
  queryParams: string,
];

const RAW: readonly RawEndpoint[] = [
  ["GET", "/rest-service/auth-v1/login", "login", "", "userName,password"],
  ["POST", "/rest-service/auth-v1/login", "loginPost", "", ""],
  ["GET", "/rest-service/projects-v1", "getAllProjects", "", "excludeAllowedReviewers"],
  ["GET", "/rest-service/projects-v1/{key}", "getProject", "key", "excludeAllowedReviewers"],
  ["GET", "/rest-service/repositories-v1", "getAllRepositories", "", "name,enabled,available,type,limit"],
  ["GET", "/rest-service/repositories-v1/browse/{repository}/{path}", "browse", "repository,path", ""],
  ["GET", "/rest-service/repositories-v1/change/{repository}/{revision}", "change", "repository,revision", ""],
  ["GET", "/rest-service/repositories-v1/changes/{repository}/{path}", "changes", "repository,path", "oldestCsid,includeOldest,newestCsid,includeNewest,max"],
  ["GET", "/rest-service/repositories-v1/content/{repository}/{revision}/{path}", "getContents", "repository,revision,path", ""],
  ["GET", "/rest-service/repositories-v1/history/{repository}/{revision}/{path}", "history", "repository,revision,path", ""],
  ["GET", "/rest-service/repositories-v1/{repository}", "getRepositoryDetails", "repository", ""],
  ["GET", "/rest-service/repositories-v1/{repository}/svn", "getSvnRepositoryDetails", "repository", ""],
  ["GET", "/rest-service/repositories-v1/{repository}/{revision}/{path}", "details", "repository,revision,path", ""],
  ["GET", "/rest-service/reviews-v1", "getAllReviews", "", "state"],
  ["POST", "/rest-service/reviews-v1", "createReview", "", ""],
  ["GET", "/rest-service/reviews-v1/details", "getAllDetailedReviews", "", "state"],
  ["GET", "/rest-service/reviews-v1/filter", "getCustomFilterReviews", "", "title,author,moderator,creator,states,reviewer,orRoles,complete,allReviewersComplete,project,fromDate,toDate"],
  ["POST", "/rest-service/reviews-v1/filter", "postCustomFilterReviews", "", ""],
  ["GET", "/rest-service/reviews-v1/filter/details", "getDetailedCustomFilterReviews", "", "title,author,moderator,creator,states,reviewer,orRoles,complete,allReviewersComplete,project,fromDate,toDate"],
  ["POST", "/rest-service/reviews-v1/filter/details", "postDetailedCustomFilterReviews", "", ""],
  ["GET", "/rest-service/reviews-v1/filter/{filter}", "getFilteredReviewsForUser", "filter", ""],
  ["GET", "/rest-service/reviews-v1/filter/{filter}/details", "getDetailedFilteredReviewsForUser", "filter", ""],
  ["GET", "/rest-service/reviews-v1/metrics/{version}", "getMetrics", "version", ""],
  ["GET", "/rest-service/reviews-v1/search/{repository}", "getReviewsForPath", "repository", "path"],
  ["GET", "/rest-service/reviews-v1/search/{repository}/details", "getReviewsDetailsForPath", "repository", "path"],
  ["GET", "/rest-service/reviews-v1/versionInfo", "getVersionInfo", "", ""],
  ["DELETE", "/rest-service/reviews-v1/{id}", "deleteReview", "id", ""],
  ["GET", "/rest-service/reviews-v1/{id}", "getReview", "id", ""],
  ["GET", "/rest-service/reviews-v1/{id}/actions", "getAvailableActions", "id", ""],
  ["POST", "/rest-service/reviews-v1/{id}/addChangeset", "addChangesetToReview", "id", ""],
  ["POST", "/rest-service/reviews-v1/{id}/addFile", "addFile", "id", ""],
  ["POST", "/rest-service/reviews-v1/{id}/addPatch", "addPatchReview0", "id", ""],
  ["POST", "/rest-service/reviews-v1/{id}/close", "closeReviewWithComment", "id", ""],
  ["GET", "/rest-service/reviews-v1/{id}/comments", "getAllComments", "id", "render"],
  ["POST", "/rest-service/reviews-v1/{id}/comments", "addGeneralComment", "id", ""],
  ["GET", "/rest-service/reviews-v1/{id}/comments/general", "getGeneralComments", "id", "render"],
  ["POST", "/rest-service/reviews-v1/{id}/comments/markAllAsRead", "markAllCommentsAsRead", "id", ""],
  ["GET", "/rest-service/reviews-v1/{id}/comments/versioned", "getVersionedComments", "id", "render"],
  ["DELETE", "/rest-service/reviews-v1/{id}/comments/{cId}", "removeComment", "id,cId", ""],
  ["GET", "/rest-service/reviews-v1/{id}/comments/{cId}", "getComment", "id,cId", "render"],
  ["POST", "/rest-service/reviews-v1/{id}/comments/{cId}", "updateComment", "id,cId", ""],
  ["POST", "/rest-service/reviews-v1/{id}/comments/{cId}/markAsLeaveUnread", "markCommentAsLeaveUnread", "id,cId", ""],
  ["POST", "/rest-service/reviews-v1/{id}/comments/{cId}/markAsRead", "markCommentAsRead", "id,cId", ""],
  ["GET", "/rest-service/reviews-v1/{id}/comments/{cId}/replies", "getReplies", "id,cId", "render"],
  ["POST", "/rest-service/reviews-v1/{id}/comments/{cId}/replies", "addReply", "id,cId", ""],
  ["DELETE", "/rest-service/reviews-v1/{id}/comments/{cId}/replies/{rId}", "removeReply", "id,cId,rId", ""],
  ["POST", "/rest-service/reviews-v1/{id}/comments/{cId}/replies/{rId}", "updateReply", "id,cId,rId", ""],
  ["POST", "/rest-service/reviews-v1/{id}/complete", "completeReview", "id", "ignoreWarnings"],
  ["GET", "/rest-service/reviews-v1/{id}/details", "getDetailedReview", "id", ""],
  ["GET", "/rest-service/reviews-v1/{id}/patch", "getReviewPatches", "id", ""],
  ["POST", "/rest-service/reviews-v1/{id}/patch", "addPatchToReview", "id", ""],
  ["DELETE", "/rest-service/reviews-v1/{id}/patch/{patchId}", "removePatch", "id,patchId", ""],
  ["POST", "/rest-service/reviews-v1/{id}/publish", "publishAllComments", "id", ""],
  ["POST", "/rest-service/reviews-v1/{id}/publish/{cId}", "publishComment", "id,cId", ""],
  ["POST", "/rest-service/reviews-v1/{id}/remind", "remindIncompleteReviewers", "id", ""],
  ["GET", "/rest-service/reviews-v1/{id}/reviewers", "getReviewers", "id", ""],
  ["POST", "/rest-service/reviews-v1/{id}/reviewers", "addReviewers", "id", ""],
  ["GET", "/rest-service/reviews-v1/{id}/reviewers/completed", "getCompletedReviewers", "id", ""],
  ["GET", "/rest-service/reviews-v1/{id}/reviewers/uncompleted", "getUncompletedReviewers", "id", ""],
  ["DELETE", "/rest-service/reviews-v1/{id}/reviewers/{username}", "removeReviewer", "id,username", ""],
  ["GET", "/rest-service/reviews-v1/{id}/reviewitems", "getReviewItemsForReview", "id", ""],
  ["POST", "/rest-service/reviews-v1/{id}/reviewitems", "addFisheyeReviewItem", "id", ""],
  ["POST", "/rest-service/reviews-v1/{id}/reviewitems/details", "addReviewItem", "id", ""],
  ["POST", "/rest-service/reviews-v1/{id}/reviewitems/revisions", "addReviewItems", "id", ""],
  ["DELETE", "/rest-service/reviews-v1/{id}/reviewitems/{riId}", "removeReviewItem", "id,riId", ""],
  ["GET", "/rest-service/reviews-v1/{id}/reviewitems/{riId}", "getReviewItem", "id,riId", ""],
  ["GET", "/rest-service/reviews-v1/{id}/reviewitems/{riId}/comments", "getReviewItemsComments", "id,riId", "render"],
  ["POST", "/rest-service/reviews-v1/{id}/reviewitems/{riId}/comments", "addVersionedComment", "id,riId", ""],
  ["PUT", "/rest-service/reviews-v1/{id}/reviewitems/{riId}/details", "setReviewItem", "id,riId", ""],
  ["DELETE", "/rest-service/reviews-v1/{id}/reviewitems/{riId}/revisions", "removeReviewItemRevisions", "id,riId", "rev"],
  ["POST", "/rest-service/reviews-v1/{id}/reviewitems/{riId}/revisions", "addReviewItemRevisions", "id,riId", ""],
  ["POST", "/rest-service/reviews-v1/{id}/transition", "changeState", "id", "action,ignoreWarnings"],
  ["GET", "/rest-service/reviews-v1/{id}/transitions", "getAvailableTransitions", "id", ""],
  ["POST", "/rest-service/reviews-v1/{id}/uncomplete", "uncompleteReview", "id", "ignoreWarnings"],
  ["GET", "/rest-service/search-v1/reviews", "getReviewsForTerm", "", "term,maxReturn"],
  ["GET", "/rest-service/search-v1/reviewsForIssue", "getReviewsForIssueKey", "", "jiraKey,maxReturn"],
  ["GET", "/rest-service/users-v1", "getUsers", "", "username"],
  ["GET", "/rest-service/users-v1/{repository}/{username}", "getMappedUser", "repository,username", ""],
  ["GET", "/rest-service/users-v1/{username}", "getUserProfile", "username", ""],
];

function splitList(value: string): readonly string[] {
  return value.length === 0 ? [] : value.split(",");
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = RAW.map(
  ([method, path, operationId, pathParams, queryParams]) => ({
    method,
    path,
    operationId,
    pathParams: splitList(pathParams),
    queryParams: splitList(queryParams),
  })
);

/** Lookup table keyed by `operationId`. */
export const ENDPOINT_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Substitute `{name}` placeholders with URL-encoded path parameter values. */
export function fillPath(template: string, params: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined || String(value).length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}
