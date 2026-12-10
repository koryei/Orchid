/**
 * Zero-dependency TypeScript SDK for the GitLab v3 API
 * (`apisguru-apis-gitlab.com-v3-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `URLSearchParams` and
 * `AbortController`. The full OpenAPI operation surface is described by
 * {@link SDK_ENDPOINTS} and executed through {@link OrchidClient.request}.
 */

/** HTTP verbs used by the OpenAPI document. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

/** Value accepted as a query-string or form parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

type Operation = readonly [method: HttpMethod, operationId: string];
type Route = readonly [path: string, operations: readonly Operation[]];

const ROUTES = [
  ["/v3/application/settings", [["GET", "getV3ApplicationSettings"], ["PUT", "putV3ApplicationSettings"]]],
  ["/v3/ci/lint", [["POST", "postV3CiLint"]]],
  ["/v3/deploy_keys", [["GET", "getV3DeployKeys"]]],
  ["/v3/dockerfiles", [["GET", "getV3Dockerfiles"]]],
  ["/v3/dockerfiles/{name}", [["GET", "getV3DockerfilesName"]]],
  ["/v3/gitignores", [["GET", "getV3Gitignores"]]],
  ["/v3/gitignores/{name}", [["GET", "getV3GitignoresName"]]],
  ["/v3/gitlab_ci_ymls", [["GET", "getV3GitlabCiYmls"]]],
  ["/v3/gitlab_ci_ymls/{name}", [["GET", "getV3GitlabCiYmlsName"]]],
  ["/v3/groups", [["GET", "getV3Groups"], ["POST", "postV3Groups"]]],
  ["/v3/groups/owned", [["GET", "getV3GroupsOwned"]]],
  ["/v3/groups/{id}", [["GET", "getV3GroupsId"], ["PUT", "putV3GroupsId"], ["DELETE", "deleteV3GroupsId"]]],
  [
    "/v3/groups/{id}/access_requests",
    [["GET", "getV3GroupsIdAccessRequests"], ["POST", "postV3GroupsIdAccessRequests"]],
  ],
  ["/v3/groups/{id}/access_requests/{user_id}", [["DELETE", "deleteV3GroupsIdAccessRequestsUserId"]]],
  ["/v3/groups/{id}/access_requests/{user_id}/approve", [["PUT", "putV3GroupsIdAccessRequestsUserIdApprove"]]],
  ["/v3/groups/{id}/issues", [["GET", "getV3GroupsIdIssues"]]],
  ["/v3/groups/{id}/members", [["GET", "getV3GroupsIdMembers"], ["POST", "postV3GroupsIdMembers"]]],
  [
    "/v3/groups/{id}/members/{user_id}",
    [
      ["GET", "getV3GroupsIdMembersUserId"],
      ["PUT", "putV3GroupsIdMembersUserId"],
      ["DELETE", "deleteV3GroupsIdMembersUserId"],
    ],
  ],
  [
    "/v3/groups/{id}/notification_settings",
    [["GET", "getV3GroupsIdNotificationSettings"], ["PUT", "putV3GroupsIdNotificationSettings"]],
  ],
  ["/v3/groups/{id}/projects", [["GET", "getV3GroupsIdProjects"]]],
  ["/v3/groups/{id}/projects/{project_id}", [["POST", "postV3GroupsIdProjectsProjectId"]]],
  ["/v3/hooks", [["GET", "getV3Hooks"], ["POST", "postV3Hooks"]]],
  ["/v3/hooks/{id}", [["GET", "getV3HooksId"], ["DELETE", "deleteV3HooksId"]]],
  ["/v3/internal/allowed", [["POST", "postV3InternalAllowed"]]],
  ["/v3/internal/broadcast_message", [["GET", "getV3InternalBroadcastMessage"]]],
  ["/v3/internal/check", [["GET", "getV3InternalCheck"]]],
  ["/v3/internal/discover", [["GET", "getV3InternalDiscover"]]],
  ["/v3/internal/lfs_authenticate", [["POST", "postV3InternalLfsAuthenticate"]]],
  ["/v3/internal/merge_request_urls", [["GET", "getV3InternalMergeRequestUrls"]]],
  ["/v3/internal/two_factor_recovery_codes", [["POST", "postV3InternalTwoFactorRecoveryCodes"]]],
  ["/v3/issues", [["GET", "getV3Issues"]]],
  ["/v3/keys/{id}", [["GET", "getV3KeysId"]]],
  ["/v3/licenses", [["GET", "getV3Licenses"]]],
  ["/v3/licenses/{name}", [["GET", "getV3LicensesName"]]],
  ["/v3/namespaces", [["GET", "getV3Namespaces"]]],
  ["/v3/notification_settings", [["GET", "getV3NotificationSettings"], ["PUT", "putV3NotificationSettings"]]],
  ["/v3/projects", [["GET", "getV3Projects"], ["POST", "postV3Projects"]]],
  ["/v3/projects/all", [["GET", "getV3ProjectsAll"]]],
  ["/v3/projects/fork/{id}", [["POST", "postV3ProjectsForkId"]]],
  ["/v3/projects/owned", [["GET", "getV3ProjectsOwned"]]],
  ["/v3/projects/search/{query}", [["GET", "getV3ProjectsSearchQuery"]]],
  ["/v3/projects/starred", [["GET", "getV3ProjectsStarred"]]],
  ["/v3/projects/user/{user_id}", [["POST", "postV3ProjectsUserUserId"]]],
  ["/v3/projects/visible", [["GET", "getV3ProjectsVisible"]]],
  [
    "/v3/projects/{id}",
    [["GET", "getV3ProjectsId"], ["PUT", "putV3ProjectsId"], ["DELETE", "deleteV3ProjectsId"]],
  ],
  ["/v3/projects/{id}/(ref/{ref}/)trigger/builds", [["POST", "postV3ProjectsId(refRef)triggerBuilds"]]],
  [
    "/v3/projects/{id}/access_requests",
    [["GET", "getV3ProjectsIdAccessRequests"], ["POST", "postV3ProjectsIdAccessRequests"]],
  ],
  ["/v3/projects/{id}/access_requests/{user_id}", [["DELETE", "deleteV3ProjectsIdAccessRequestsUserId"]]],
  [
    "/v3/projects/{id}/access_requests/{user_id}/approve",
    [["PUT", "putV3ProjectsIdAccessRequestsUserIdApprove"]],
  ],
  ["/v3/projects/{id}/archive", [["POST", "postV3ProjectsIdArchive"]]],
  ["/v3/projects/{id}/boards", [["GET", "getV3ProjectsIdBoards"]]],
  [
    "/v3/projects/{id}/boards/{board_id}/lists",
    [["GET", "getV3ProjectsIdBoardsBoardIdLists"], ["POST", "postV3ProjectsIdBoardsBoardIdLists"]],
  ],
  [
    "/v3/projects/{id}/boards/{board_id}/lists/{list_id}",
    [
      ["GET", "getV3ProjectsIdBoardsBoardIdListsListId"],
      ["PUT", "putV3ProjectsIdBoardsBoardIdListsListId"],
      ["DELETE", "deleteV3ProjectsIdBoardsBoardIdListsListId"],
    ],
  ],
  ["/v3/projects/{id}/builds", [["GET", "getV3ProjectsIdBuilds"]]],
  [
    "/v3/projects/{id}/builds/artifacts/{ref_name}/download",
    [["GET", "getV3ProjectsIdBuildsArtifactsRefNameDownload"]],
  ],
  ["/v3/projects/{id}/builds/{build_id}", [["GET", "getV3ProjectsIdBuildsBuildId"]]],
  ["/v3/projects/{id}/builds/{build_id}/artifacts", [["GET", "getV3ProjectsIdBuildsBuildIdArtifacts"]]],
  ["/v3/projects/{id}/builds/{build_id}/artifacts/keep", [["POST", "postV3ProjectsIdBuildsBuildIdArtifactsKeep"]]],
  ["/v3/projects/{id}/builds/{build_id}/cancel", [["POST", "postV3ProjectsIdBuildsBuildIdCancel"]]],
  ["/v3/projects/{id}/builds/{build_id}/erase", [["POST", "postV3ProjectsIdBuildsBuildIdErase"]]],
  ["/v3/projects/{id}/builds/{build_id}/play", [["POST", "postV3ProjectsIdBuildsBuildIdPlay"]]],
  ["/v3/projects/{id}/builds/{build_id}/retry", [["POST", "postV3ProjectsIdBuildsBuildIdRetry"]]],
  ["/v3/projects/{id}/builds/{build_id}/trace", [["GET", "getV3ProjectsIdBuildsBuildIdTrace"]]],
  [
    "/v3/projects/{id}/deploy_keys",
    [["GET", "getV3ProjectsIdDeployKeys"], ["POST", "postV3ProjectsIdDeployKeys"]],
  ],
  [
    "/v3/projects/{id}/deploy_keys/{key_id}",
    [["GET", "getV3ProjectsIdDeployKeysKeyId"], ["DELETE", "deleteV3ProjectsIdDeployKeysKeyId"]],
  ],
  ["/v3/projects/{id}/deploy_keys/{key_id}/disable", [["DELETE", "deleteV3ProjectsIdDeployKeysKeyIdDisable"]]],
  ["/v3/projects/{id}/deploy_keys/{key_id}/enable", [["POST", "postV3ProjectsIdDeployKeysKeyIdEnable"]]],
  ["/v3/projects/{id}/deployments", [["GET", "getV3ProjectsIdDeployments"]]],
  ["/v3/projects/{id}/deployments/{deployment_id}", [["GET", "getV3ProjectsIdDeploymentsDeploymentId"]]],
  [
    "/v3/projects/{id}/environments",
    [["GET", "getV3ProjectsIdEnvironments"], ["POST", "postV3ProjectsIdEnvironments"]],
  ],
  [
    "/v3/projects/{id}/environments/{environment_id}",
    [
      ["PUT", "putV3ProjectsIdEnvironmentsEnvironmentId"],
      ["DELETE", "deleteV3ProjectsIdEnvironmentsEnvironmentId"],
    ],
  ],
  ["/v3/projects/{id}/events", [["GET", "getV3ProjectsIdEvents"]]],
  ["/v3/projects/{id}/fork", [["DELETE", "deleteV3ProjectsIdFork"]]],
  ["/v3/projects/{id}/fork/{forked_from_id}", [["POST", "postV3ProjectsIdForkForkedFromId"]]],
  ["/v3/projects/{id}/hooks", [["GET", "getV3ProjectsIdHooks"], ["POST", "postV3ProjectsIdHooks"]]],
  [
    "/v3/projects/{id}/hooks/{hook_id}",
    [
      ["GET", "getV3ProjectsIdHooksHookId"],
      ["PUT", "putV3ProjectsIdHooksHookId"],
      ["DELETE", "deleteV3ProjectsIdHooksHookId"],
    ],
  ],
  ["/v3/projects/{id}/issues", [["GET", "getV3ProjectsIdIssues"], ["POST", "postV3ProjectsIdIssues"]]],
  [
    "/v3/projects/{id}/issues/{issue_id}",
    [
      ["GET", "getV3ProjectsIdIssuesIssueId"],
      ["PUT", "putV3ProjectsIdIssuesIssueId"],
      ["DELETE", "deleteV3ProjectsIdIssuesIssueId"],
    ],
  ],
  ["/v3/projects/{id}/issues/{issue_id}/add_spent_time", [["POST", "postV3ProjectsIdIssuesIssueIdAddSpentTime"]]],
  [
    "/v3/projects/{id}/issues/{issue_id}/award_emoji",
    [["GET", "getV3ProjectsIdIssuesIssueIdAwardEmoji"], ["POST", "postV3ProjectsIdIssuesIssueIdAwardEmoji"]],
  ],
  [
    "/v3/projects/{id}/issues/{issue_id}/award_emoji/{award_id}",
    [
      ["GET", "getV3ProjectsIdIssuesIssueIdAwardEmojiAwardId"],
      ["DELETE", "deleteV3ProjectsIdIssuesIssueIdAwardEmojiAwardId"],
    ],
  ],
  ["/v3/projects/{id}/issues/{issue_id}/move", [["POST", "postV3ProjectsIdIssuesIssueIdMove"]]],
  [
    "/v3/projects/{id}/issues/{issue_id}/notes/{note_id}/award_emoji",
    [
      ["GET", "getV3ProjectsIdIssuesIssueIdNotesNoteIdAwardEmoji"],
      ["POST", "postV3ProjectsIdIssuesIssueIdNotesNoteIdAwardEmoji"],
    ],
  ],
  [
    "/v3/projects/{id}/issues/{issue_id}/notes/{note_id}/award_emoji/{award_id}",
    [
      ["GET", "getV3ProjectsIdIssuesIssueIdNotesNoteIdAwardEmojiAwardId"],
      ["DELETE", "deleteV3ProjectsIdIssuesIssueIdNotesNoteIdAwardEmojiAwardId"],
    ],
  ],
  ["/v3/projects/{id}/issues/{issue_id}/reset_spent_time", [["POST", "postV3ProjectsIdIssuesIssueIdResetSpentTime"]]],
  [
    "/v3/projects/{id}/issues/{issue_id}/reset_time_estimate",
    [["POST", "postV3ProjectsIdIssuesIssueIdResetTimeEstimate"]],
  ],
  ["/v3/projects/{id}/issues/{issue_id}/time_estimate", [["POST", "postV3ProjectsIdIssuesIssueIdTimeEstimate"]]],
  ["/v3/projects/{id}/issues/{issue_id}/time_stats", [["GET", "getV3ProjectsIdIssuesIssueIdTimeStats"]]],
  ["/v3/projects/{id}/issues/{issue_id}/todo", [["POST", "postV3ProjectsIdIssuesIssueIdTodo"]]],
  [
    "/v3/projects/{id}/issues/{noteable_id}/notes",
    [["GET", "getV3ProjectsIdIssuesNoteableIdNotes"], ["POST", "postV3ProjectsIdIssuesNoteableIdNotes"]],
  ],
  [
    "/v3/projects/{id}/issues/{noteable_id}/notes/{note_id}",
    [
      ["GET", "getV3ProjectsIdIssuesNoteableIdNotesNoteId"],
      ["PUT", "putV3ProjectsIdIssuesNoteableIdNotesNoteId"],
      ["DELETE", "deleteV3ProjectsIdIssuesNoteableIdNotesNoteId"],
    ],
  ],
  [
    "/v3/projects/{id}/issues/{subscribable_id}/subscription",
    [
      ["POST", "postV3ProjectsIdIssuesSubscribableIdSubscription"],
      ["DELETE", "deleteV3ProjectsIdIssuesSubscribableIdSubscription"],
    ],
  ],
  ["/v3/projects/{id}/keys", [["GET", "getV3ProjectsIdKeys"], ["POST", "postV3ProjectsIdKeys"]]],
  [
    "/v3/projects/{id}/keys/{key_id}",
    [["GET", "getV3ProjectsIdKeysKeyId"], ["DELETE", "deleteV3ProjectsIdKeysKeyId"]],
  ],
  ["/v3/projects/{id}/keys/{key_id}/disable", [["DELETE", "deleteV3ProjectsIdKeysKeyIdDisable"]]],
  ["/v3/projects/{id}/keys/{key_id}/enable", [["POST", "postV3ProjectsIdKeysKeyIdEnable"]]],
  [
    "/v3/projects/{id}/labels",
    [
      ["GET", "getV3ProjectsIdLabels"],
      ["POST", "postV3ProjectsIdLabels"],
      ["PUT", "putV3ProjectsIdLabels"],
      ["DELETE", "deleteV3ProjectsIdLabels"],
    ],
  ],
  [
    "/v3/projects/{id}/labels/{subscribable_id}/subscription",
    [
      ["POST", "postV3ProjectsIdLabelsSubscribableIdSubscription"],
      ["DELETE", "deleteV3ProjectsIdLabelsSubscribableIdSubscription"],
    ],
  ],
  ["/v3/projects/{id}/members", [["GET", "getV3ProjectsIdMembers"], ["POST", "postV3ProjectsIdMembers"]]],
  [
    "/v3/projects/{id}/members/{user_id}",
    [
      ["GET", "getV3ProjectsIdMembersUserId"],
      ["PUT", "putV3ProjectsIdMembersUserId"],
      ["DELETE", "deleteV3ProjectsIdMembersUserId"],
    ],
  ],
] as const;

const ROUTES_2 = [
  [
    "/v3/projects/{id}/merge_request/{merge_request_id}",
    [
      ["GET", "getV3ProjectsIdMergeRequestMergeRequestId"],
      ["PUT", "putV3ProjectsIdMergeRequestMergeRequestId"],
    ],
  ],
  [
    "/v3/projects/{id}/merge_request/{merge_request_id}/cancel_merge_when_build_succeeds",
    [["POST", "postV3ProjectsIdMergeRequestMergeRequestIdCancelMergeWhenBuildSucceeds"]],
  ],
  [
    "/v3/projects/{id}/merge_request/{merge_request_id}/changes",
    [["GET", "getV3ProjectsIdMergeRequestMergeRequestIdChanges"]],
  ],
  [
    "/v3/projects/{id}/merge_request/{merge_request_id}/closes_issues",
    [["GET", "getV3ProjectsIdMergeRequestMergeRequestIdClosesIssues"]],
  ],
  [
    "/v3/projects/{id}/merge_request/{merge_request_id}/comments",
    [
      ["GET", "getV3ProjectsIdMergeRequestMergeRequestIdComments"],
      ["POST", "postV3ProjectsIdMergeRequestMergeRequestIdComments"],
    ],
  ],
  [
    "/v3/projects/{id}/merge_request/{merge_request_id}/commits",
    [["GET", "getV3ProjectsIdMergeRequestMergeRequestIdCommits"]],
  ],
  [
    "/v3/projects/{id}/merge_request/{merge_request_id}/merge",
    [["PUT", "putV3ProjectsIdMergeRequestMergeRequestIdMerge"]],
  ],
  [
    "/v3/projects/{id}/merge_request/{subscribable_id}/subscription",
    [
      ["POST", "postV3ProjectsIdMergeRequestSubscribableIdSubscription"],
      ["DELETE", "deleteV3ProjectsIdMergeRequestSubscribableIdSubscription"],
    ],
  ],
  [
    "/v3/projects/{id}/merge_requests",
    [["GET", "getV3ProjectsIdMergeRequests"], ["POST", "postV3ProjectsIdMergeRequests"]],
  ],
  [
    "/v3/projects/{id}/merge_requests/{merge_request_id}",
    [
      ["GET", "getV3ProjectsIdMergeRequestsMergeRequestId"],
      ["PUT", "putV3ProjectsIdMergeRequestsMergeRequestId"],
      ["DELETE", "deleteV3ProjectsIdMergeRequestsMergeRequestId"],
    ],
  ],
  [
    "/v3/projects/{id}/merge_requests/{merge_request_id}/add_spent_time",
    [["POST", "postV3ProjectsIdMergeRequestsMergeRequestIdAddSpentTime"]],
  ],
  [
    "/v3/projects/{id}/merge_requests/{merge_request_id}/award_emoji",
    [
      ["GET", "getV3ProjectsIdMergeRequestsMergeRequestIdAwardEmoji"],
      ["POST", "postV3ProjectsIdMergeRequestsMergeRequestIdAwardEmoji"],
    ],
  ],
  [
    "/v3/projects/{id}/merge_requests/{merge_request_id}/award_emoji/{award_id}",
    [
      ["GET", "getV3ProjectsIdMergeRequestsMergeRequestIdAwardEmojiAwardId"],
      ["DELETE", "deleteV3ProjectsIdMergeRequestsMergeRequestIdAwardEmojiAwardId"],
    ],
  ],
  [
    "/v3/projects/{id}/merge_requests/{merge_request_id}/cancel_merge_when_build_succeeds",
    [["POST", "postV3ProjectsIdMergeRequestsMergeRequestIdCancelMergeWhenBuildSucceeds"]],
  ],
  [
    "/v3/projects/{id}/merge_requests/{merge_request_id}/changes",
    [["GET", "getV3ProjectsIdMergeRequestsMergeRequestIdChanges"]],
  ],
  [
    "/v3/projects/{id}/merge_requests/{merge_request_id}/closes_issues",
    [["GET", "getV3ProjectsIdMergeRequestsMergeRequestIdClosesIssues"]],
  ],
  [
    "/v3/projects/{id}/merge_requests/{merge_request_id}/comments",
    [
      ["GET", "getV3ProjectsIdMergeRequestsMergeRequestIdComments"],
      ["POST", "postV3ProjectsIdMergeRequestsMergeRequestIdComments"],
    ],
  ],
  [
    "/v3/projects/{id}/merge_requests/{merge_request_id}/commits",
    [["GET", "getV3ProjectsIdMergeRequestsMergeRequestIdCommits"]],
  ],
  [
    "/v3/projects/{id}/merge_requests/{merge_request_id}/merge",
    [["PUT", "putV3ProjectsIdMergeRequestsMergeRequestIdMerge"]],
  ],
  [
    "/v3/projects/{id}/merge_requests/{merge_request_id}/notes/{note_id}/award_emoji",
    [
      ["GET", "getV3ProjectsIdMergeRequestsMergeRequestIdNotesNoteIdAwardEmoji"],
      ["POST", "postV3ProjectsIdMergeRequestsMergeRequestIdNotesNoteIdAwardEmoji"],
    ],
  ],
  [
    "/v3/projects/{id}/merge_requests/{merge_request_id}/notes/{note_id}/award_emoji/{award_id}",
    [
      ["GET", "getV3ProjectsIdMergeRequestsMergeRequestIdNotesNoteIdAwardEmojiAwardId"],
      ["DELETE", "deleteV3ProjectsIdMergeRequestsMergeRequestIdNotesNoteIdAwardEmojiAwardId"],
    ],
  ],
  [
    "/v3/projects/{id}/merge_requests/{merge_request_id}/reset_spent_time",
    [["POST", "postV3ProjectsIdMergeRequestsMergeRequestIdResetSpentTime"]],
  ],
  [
    "/v3/projects/{id}/merge_requests/{merge_request_id}/reset_time_estimate",
    [["POST", "postV3ProjectsIdMergeRequestsMergeRequestIdResetTimeEstimate"]],
  ],
  [
    "/v3/projects/{id}/merge_requests/{merge_request_id}/time_estimate",
    [["POST", "postV3ProjectsIdMergeRequestsMergeRequestIdTimeEstimate"]],
  ],
  [
    "/v3/projects/{id}/merge_requests/{merge_request_id}/time_stats",
    [["GET", "getV3ProjectsIdMergeRequestsMergeRequestIdTimeStats"]],
  ],
  [
    "/v3/projects/{id}/merge_requests/{merge_request_id}/todo",
    [["POST", "postV3ProjectsIdMergeRequestsMergeRequestIdTodo"]],
  ],
  [
    "/v3/projects/{id}/merge_requests/{merge_request_id}/versions",
    [["GET", "getV3ProjectsIdMergeRequestsMergeRequestIdVersions"]],
  ],
  [
    "/v3/projects/{id}/merge_requests/{merge_request_id}/versions/{version_id}",
    [["GET", "getV3ProjectsIdMergeRequestsMergeRequestIdVersionsVersionId"]],
  ],
  [
    "/v3/projects/{id}/merge_requests/{noteable_id}/notes",
    [
      ["GET", "getV3ProjectsIdMergeRequestsNoteableIdNotes"],
      ["POST", "postV3ProjectsIdMergeRequestsNoteableIdNotes"],
    ],
  ],
  [
    "/v3/projects/{id}/merge_requests/{noteable_id}/notes/{note_id}",
    [
      ["GET", "getV3ProjectsIdMergeRequestsNoteableIdNotesNoteId"],
      ["PUT", "putV3ProjectsIdMergeRequestsNoteableIdNotesNoteId"],
      ["DELETE", "deleteV3ProjectsIdMergeRequestsNoteableIdNotesNoteId"],
    ],
  ],
  [
    "/v3/projects/{id}/merge_requests/{subscribable_id}/subscription",
    [
      ["POST", "postV3ProjectsIdMergeRequestsSubscribableIdSubscription"],
      ["DELETE", "deleteV3ProjectsIdMergeRequestsSubscribableIdSubscription"],
    ],
  ],
  [
    "/v3/projects/{id}/milestones",
    [["GET", "getV3ProjectsIdMilestones"], ["POST", "postV3ProjectsIdMilestones"]],
  ],
  [
    "/v3/projects/{id}/milestones/{milestone_id}",
    [["GET", "getV3ProjectsIdMilestonesMilestoneId"], ["PUT", "putV3ProjectsIdMilestonesMilestoneId"]],
  ],
  [
    "/v3/projects/{id}/milestones/{milestone_id}/issues",
    [["GET", "getV3ProjectsIdMilestonesMilestoneIdIssues"]],
  ],
  [
    "/v3/projects/{id}/notification_settings",
    [["GET", "getV3ProjectsIdNotificationSettings"], ["PUT", "putV3ProjectsIdNotificationSettings"]],
  ],
  ["/v3/projects/{id}/pipeline", [["POST", "postV3ProjectsIdPipeline"]]],
  ["/v3/projects/{id}/pipelines", [["GET", "getV3ProjectsIdPipelines"]]],
  ["/v3/projects/{id}/pipelines/{pipeline_id}", [["GET", "getV3ProjectsIdPipelinesPipelineId"]]],
  ["/v3/projects/{id}/pipelines/{pipeline_id}/cancel", [["POST", "postV3ProjectsIdPipelinesPipelineIdCancel"]]],
  ["/v3/projects/{id}/pipelines/{pipeline_id}/retry", [["POST", "postV3ProjectsIdPipelinesPipelineIdRetry"]]],
  ["/v3/projects/{id}/repository/archive", [["GET", "getV3ProjectsIdRepositoryArchive"]]],
  ["/v3/projects/{id}/repository/blobs/{sha}", [["GET", "getV3ProjectsIdRepositoryBlobsSha"]]],
  [
    "/v3/projects/{id}/repository/branches",
    [["GET", "getV3ProjectsIdRepositoryBranches"], ["POST", "postV3ProjectsIdRepositoryBranches"]],
  ],
  [
    "/v3/projects/{id}/repository/branches/{branch}",
    [
      ["GET", "getV3ProjectsIdRepositoryBranchesBranch"],
      ["DELETE", "deleteV3ProjectsIdRepositoryBranchesBranch"],
    ],
  ],
  [
    "/v3/projects/{id}/repository/branches/{branch}/protect",
    [["PUT", "putV3ProjectsIdRepositoryBranchesBranchProtect"]],
  ],
  [
    "/v3/projects/{id}/repository/branches/{branch}/unprotect",
    [["PUT", "putV3ProjectsIdRepositoryBranchesBranchUnprotect"]],
  ],
  [
    "/v3/projects/{id}/repository/commits",
    [["GET", "getV3ProjectsIdRepositoryCommits"], ["POST", "postV3ProjectsIdRepositoryCommits"]],
  ],
  ["/v3/projects/{id}/repository/commits/{sha}", [["GET", "getV3ProjectsIdRepositoryCommitsSha"]]],
  ["/v3/projects/{id}/repository/commits/{sha}/blob", [["GET", "getV3ProjectsIdRepositoryCommitsShaBlob"]]],
  ["/v3/projects/{id}/repository/commits/{sha}/builds", [["GET", "getV3ProjectsIdRepositoryCommitsShaBuilds"]]],
  [
    "/v3/projects/{id}/repository/commits/{sha}/cherry_pick",
    [["POST", "postV3ProjectsIdRepositoryCommitsShaCherryPick"]],
  ],
  [
    "/v3/projects/{id}/repository/commits/{sha}/comments",
    [
      ["GET", "getV3ProjectsIdRepositoryCommitsShaComments"],
      ["POST", "postV3ProjectsIdRepositoryCommitsShaComments"],
    ],
  ],
  ["/v3/projects/{id}/repository/commits/{sha}/diff", [["GET", "getV3ProjectsIdRepositoryCommitsShaDiff"]]],
  [
    "/v3/projects/{id}/repository/commits/{sha}/statuses",
    [["GET", "getV3ProjectsIdRepositoryCommitsShaStatuses"]],
  ],
  ["/v3/projects/{id}/repository/compare", [["GET", "getV3ProjectsIdRepositoryCompare"]]],
  ["/v3/projects/{id}/repository/contributors", [["GET", "getV3ProjectsIdRepositoryContributors"]]],
  [
    "/v3/projects/{id}/repository/files",
    [
      ["GET", "getV3ProjectsIdRepositoryFiles"],
      ["POST", "postV3ProjectsIdRepositoryFiles"],
      ["PUT", "putV3ProjectsIdRepositoryFiles"],
      ["DELETE", "deleteV3ProjectsIdRepositoryFiles"],
    ],
  ],
  ["/v3/projects/{id}/repository/merged_branches", [["DELETE", "deleteV3ProjectsIdRepositoryMergedBranches"]]],
  ["/v3/projects/{id}/repository/raw_blobs/{sha}", [["GET", "getV3ProjectsIdRepositoryRawBlobsSha"]]],
  [
    "/v3/projects/{id}/repository/tags",
    [["GET", "getV3ProjectsIdRepositoryTags"], ["POST", "postV3ProjectsIdRepositoryTags"]],
  ],
  [
    "/v3/projects/{id}/repository/tags/{tag_name}",
    [
      ["GET", "getV3ProjectsIdRepositoryTagsTagName"],
      ["DELETE", "deleteV3ProjectsIdRepositoryTagsTagName"],
    ],
  ],
  [
    "/v3/projects/{id}/repository/tags/{tag_name}/release",
    [
      ["POST", "postV3ProjectsIdRepositoryTagsTagNameRelease"],
      ["PUT", "putV3ProjectsIdRepositoryTagsTagNameRelease"],
    ],
  ],
  ["/v3/projects/{id}/repository/tree", [["GET", "getV3ProjectsIdRepositoryTree"]]],
  ["/v3/projects/{id}/runners", [["GET", "getV3ProjectsIdRunners"], ["POST", "postV3ProjectsIdRunners"]]],
  ["/v3/projects/{id}/runners/{runner_id}", [["DELETE", "deleteV3ProjectsIdRunnersRunnerId"]]],
] as const;

const SERVICE_SLUG_PATHS: readonly (readonly [string, readonly Operation[]])[] = [
  ["asana", [["PUT", "putV3ProjectsIdServicesAsana"]]],
  ["assembla", [["PUT", "putV3ProjectsIdServicesAssembla"]]],
  ["bamboo", [["PUT", "putV3ProjectsIdServicesBamboo"]]],
  ["bugzilla", [["PUT", "putV3ProjectsIdServicesBugzilla"]]],
  ["buildkite", [["PUT", "putV3ProjectsIdServicesBuildkite"]]],
  ["builds-email", [["PUT", "putV3ProjectsIdServicesBuildsEmail"]]],
  ["campfire", [["PUT", "putV3ProjectsIdServicesCampfire"]]],
  ["custom-issue-tracker", [["PUT", "putV3ProjectsIdServicesCustomIssueTracker"]]],
  ["drone-ci", [["PUT", "putV3ProjectsIdServicesDroneCi"]]],
  ["emails-on-push", [["PUT", "putV3ProjectsIdServicesEmailsOnPush"]]],
  ["external-wiki", [["PUT", "putV3ProjectsIdServicesExternalWiki"]]],
  ["flowdock", [["PUT", "putV3ProjectsIdServicesFlowdock"]]],
  ["gemnasium", [["PUT", "putV3ProjectsIdServicesGemnasium"]]],
  ["hipchat", [["PUT", "putV3ProjectsIdServicesHipchat"]]],
  ["irker", [["PUT", "putV3ProjectsIdServicesIrker"]]],
  ["jira", [["PUT", "putV3ProjectsIdServicesJira"]]],
  ["kubernetes", [["PUT", "putV3ProjectsIdServicesKubernetes"]]],
  ["mattermost", [["PUT", "putV3ProjectsIdServicesMattermost"]]],
  ["mattermost-slash-commands", [["PUT", "putV3ProjectsIdServicesMattermostSlashCommands"]]],
  [
    "mattermost_slash_commands/trigger",
    [["POST", "postV3ProjectsIdServicesMattermostSlashCommandsTrigger"]],
  ],
  ["pipelines-email", [["PUT", "putV3ProjectsIdServicesPipelinesEmail"]]],
  ["pivotaltracker", [["PUT", "putV3ProjectsIdServicesPivotaltracker"]]],
  ["pushover", [["PUT", "putV3ProjectsIdServicesPushover"]]],
  ["redmine", [["PUT", "putV3ProjectsIdServicesRedmine"]]],
  ["slack", [["PUT", "putV3ProjectsIdServicesSlack"]]],
  ["slack-slash-commands", [["PUT", "putV3ProjectsIdServicesSlackSlashCommands"]]],
  ["slack_slash_commands/trigger", [["POST", "postV3ProjectsIdServicesSlackSlashCommandsTrigger"]]],
  ["teamcity", [["PUT", "putV3ProjectsIdServicesTeamcity"]]],
  [
    "{service_slug}",
    [["GET", "getV3ProjectsIdServicesServiceSlug"], ["DELETE", "deleteV3ProjectsIdServicesServiceSlug"]],
  ],
];

const ROUTES_3: readonly Route[] = [
  ...SERVICE_SLUG_PATHS.map(
    ([suffix, ops]): Route => [`/v3/projects/{id}/services/${suffix}`, ops]
  ),
  ["/v3/projects/{id}/share", [["POST", "postV3ProjectsIdShare"]]],
  ["/v3/projects/{id}/share/{group_id}", [["DELETE", "deleteV3ProjectsIdShareGroupId"]]],
  ["/v3/projects/{id}/snippets", [["GET", "getV3ProjectsIdSnippets"], ["POST", "postV3ProjectsIdSnippets"]]],
  [
    "/v3/projects/{id}/snippets/{noteable_id}/notes",
    [
      ["GET", "getV3ProjectsIdSnippetsNoteableIdNotes"],
      ["POST", "postV3ProjectsIdSnippetsNoteableIdNotes"],
    ],
  ],
  [
    "/v3/projects/{id}/snippets/{noteable_id}/notes/{note_id}",
    [
      ["GET", "getV3ProjectsIdSnippetsNoteableIdNotesNoteId"],
      ["PUT", "putV3ProjectsIdSnippetsNoteableIdNotesNoteId"],
      ["DELETE", "deleteV3ProjectsIdSnippetsNoteableIdNotesNoteId"],
    ],
  ],
  [
    "/v3/projects/{id}/snippets/{snippet_id}",
    [
      ["GET", "getV3ProjectsIdSnippetsSnippetId"],
      ["PUT", "putV3ProjectsIdSnippetsSnippetId"],
      ["DELETE", "deleteV3ProjectsIdSnippetsSnippetId"],
    ],
  ],
  [
    "/v3/projects/{id}/snippets/{snippet_id}/award_emoji",
    [
      ["GET", "getV3ProjectsIdSnippetsSnippetIdAwardEmoji"],
      ["POST", "postV3ProjectsIdSnippetsSnippetIdAwardEmoji"],
    ],
  ],
  [
    "/v3/projects/{id}/snippets/{snippet_id}/award_emoji/{award_id}",
    [
      ["GET", "getV3ProjectsIdSnippetsSnippetIdAwardEmojiAwardId"],
      ["DELETE", "deleteV3ProjectsIdSnippetsSnippetIdAwardEmojiAwardId"],
    ],
  ],
  [
    "/v3/projects/{id}/snippets/{snippet_id}/notes/{note_id}/award_emoji",
    [
      ["GET", "getV3ProjectsIdSnippetsSnippetIdNotesNoteIdAwardEmoji"],
      ["POST", "postV3ProjectsIdSnippetsSnippetIdNotesNoteIdAwardEmoji"],
    ],
  ],
  [
    "/v3/projects/{id}/snippets/{snippet_id}/notes/{note_id}/award_emoji/{award_id}",
    [
      ["GET", "getV3ProjectsIdSnippetsSnippetIdNotesNoteIdAwardEmojiAwardId"],
      ["DELETE", "deleteV3ProjectsIdSnippetsSnippetIdNotesNoteIdAwardEmojiAwardId"],
    ],
  ],
  ["/v3/projects/{id}/snippets/{snippet_id}/raw", [["GET", "getV3ProjectsIdSnippetsSnippetIdRaw"]]],
  ["/v3/projects/{id}/star", [["POST", "postV3ProjectsIdStar"], ["DELETE", "deleteV3ProjectsIdStar"]]],
  ["/v3/projects/{id}/statuses/{sha}", [["POST", "postV3ProjectsIdStatusesSha"]]],
  ["/v3/projects/{id}/triggers", [["GET", "getV3ProjectsIdTriggers"], ["POST", "postV3ProjectsIdTriggers"]]],
  [
    "/v3/projects/{id}/triggers/{token}",
    [["GET", "getV3ProjectsIdTriggersToken"], ["DELETE", "deleteV3ProjectsIdTriggersToken"]],
  ],
  ["/v3/projects/{id}/unarchive", [["POST", "postV3ProjectsIdUnarchive"]]],
  ["/v3/projects/{id}/uploads", [["POST", "postV3ProjectsIdUploads"]]],
  ["/v3/projects/{id}/users", [["GET", "getV3ProjectsIdUsers"]]],
  [
    "/v3/projects/{id}/variables",
    [["GET", "getV3ProjectsIdVariables"], ["POST", "postV3ProjectsIdVariables"]],
  ],
  [
    "/v3/projects/{id}/variables/{key}",
    [
      ["GET", "getV3ProjectsIdVariablesKey"],
      ["PUT", "putV3ProjectsIdVariablesKey"],
      ["DELETE", "deleteV3ProjectsIdVariablesKey"],
    ],
  ],
  ["/v3/runners", [["GET", "getV3Runners"]]],
  ["/v3/runners/all", [["GET", "getV3RunnersAll"]]],
  [
    "/v3/runners/{id}",
    [["GET", "getV3RunnersId"], ["PUT", "putV3RunnersId"], ["DELETE", "deleteV3RunnersId"]],
  ],
  ["/v3/session", [["POST", "postV3Session"]]],
  ["/v3/sidekiq/compound_metrics", [["GET", "getV3SidekiqCompoundMetrics"]]],
  ["/v3/sidekiq/job_stats", [["GET", "getV3SidekiqJobStats"]]],
  ["/v3/sidekiq/process_metrics", [["GET", "getV3SidekiqProcessMetrics"]]],
  ["/v3/sidekiq/queue_metrics", [["GET", "getV3SidekiqQueueMetrics"]]],
  ["/v3/snippets", [["GET", "getV3Snippets"], ["POST", "postV3Snippets"]]],
  ["/v3/snippets/public", [["GET", "getV3SnippetsPublic"]]],
  [
    "/v3/snippets/{id}",
    [["GET", "getV3SnippetsId"], ["PUT", "putV3SnippetsId"], ["DELETE", "deleteV3SnippetsId"]],
  ],
  ["/v3/snippets/{id}/raw", [["GET", "getV3SnippetsIdRaw"]]],
  ["/v3/templates/dockerfiles", [["GET", "getV3TemplatesDockerfiles"]]],
  ["/v3/templates/dockerfiles/{name}", [["GET", "getV3TemplatesDockerfilesName"]]],
  ["/v3/templates/gitignores", [["GET", "getV3TemplatesGitignores"]]],
  ["/v3/templates/gitignores/{name}", [["GET", "getV3TemplatesGitignoresName"]]],
  ["/v3/templates/gitlab_ci_ymls", [["GET", "getV3TemplatesGitlabCiYmls"]]],
  ["/v3/templates/gitlab_ci_ymls/{name}", [["GET", "getV3TemplatesGitlabCiYmlsName"]]],
  ["/v3/templates/licenses", [["GET", "getV3TemplatesLicenses"]]],
  ["/v3/templates/licenses/{name}", [["GET", "getV3TemplatesLicensesName"]]],
  ["/v3/todos", [["GET", "getV3Todos"], ["DELETE", "deleteV3Todos"]]],
  ["/v3/todos/{id}", [["DELETE", "deleteV3TodosId"]]],
  ["/v3/user", [["GET", "getV3User"]]],
  ["/v3/user/emails", [["GET", "getV3UserEmails"], ["POST", "postV3UserEmails"]]],
  ["/v3/user/emails/{email_id}", [["GET", "getV3UserEmailsEmailId"], ["DELETE", "deleteV3UserEmailsEmailId"]]],
  ["/v3/user/keys", [["GET", "getV3UserKeys"], ["POST", "postV3UserKeys"]]],
  ["/v3/user/keys/{key_id}", [["GET", "getV3UserKeysKeyId"], ["DELETE", "deleteV3UserKeysKeyId"]]],
  ["/v3/users", [["GET", "getV3Users"], ["POST", "postV3Users"]]],
  [
    "/v3/users/{id}",
    [["GET", "getV3UsersId"], ["PUT", "putV3UsersId"], ["DELETE", "deleteV3UsersId"]],
  ],
  ["/v3/users/{id}/block", [["PUT", "putV3UsersIdBlock"]]],
  ["/v3/users/{id}/emails", [["GET", "getV3UsersIdEmails"], ["POST", "postV3UsersIdEmails"]]],
  ["/v3/users/{id}/emails/{email_id}", [["DELETE", "deleteV3UsersIdEmailsEmailId"]]],
  ["/v3/users/{id}/events", [["GET", "getV3UsersIdEvents"]]],
  ["/v3/users/{id}/keys", [["GET", "getV3UsersIdKeys"], ["POST", "postV3UsersIdKeys"]]],
  ["/v3/users/{id}/keys/{key_id}", [["DELETE", "deleteV3UsersIdKeysKeyId"]]],
  ["/v3/users/{id}/unblock", [["PUT", "putV3UsersIdUnblock"]]],
  ["/v3/version", [["GET", "getV3Version"]]],
];

const ALL_ROUTES: readonly Route[] = [...ROUTES, ...ROUTES_2, ...ROUTES_3];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ALL_ROUTES.flatMap(([path, ops]) =>
  ops.map(([method, operationId]): EndpointSpec => ({ method, path, operationId }))
);

/** Lookup of `operationId` to its OpenAPI operation. */
export const OPERATIONS_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://gitlab.com/api`. */
  baseUrl?: string;
  /** Private token sent in the `PRIVATE-TOKEN` header. */
  privateToken?: string;
  /** Query parameter name used instead of the header when set (e.g. `private_token`). */
  tokenQueryParam?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for any single backoff wait in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  /** Caller supplied abort signal, forwarded to the underlying fetch. */
  signal?: AbortSignal;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
}

/** Arguments shared by every generated SDK method. */
export interface CallArgs {
  /** Values for `{param}` placeholders of the path template. */
  path?: Record<string, string | number | boolean>;
  /** Query-string parameters. */
  query?: Record<string, QueryValue | readonly QueryValue[]>;
  /** Form-urlencoded request body. */
  body?: Record<string, QueryValue | readonly QueryValue[]>;
  /** Raw multipart body parts (used by upload endpoints). */
  form?: FormData;
  /** Per-call options. */
  options?: RequestOptions;
}

/** Response wrapper returned by {@link OrchidClient.requestRaw}. */
export interface RawResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Headers;
  readonly text: string;
  readonly data: unknown;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Error thrown when the per-attempt timeout (or the caller signal) aborts a request. */
export class TimeoutError extends Error {
  readonly timedOut: boolean;

  constructor(message: string, timedOut: boolean) {
    super(message);
    this.name = "TimeoutError";
    this.timedOut = timedOut;
  }
}

const DEFAULT_BASE_URL = "https://gitlab.com/api";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodePathParam(name: string, value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter for ${name}: ${raw}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error(`Control character in path parameter ${name}`);
  }
  return encodeURIComponent(raw);
}

function appendQuery(url: URL, query: Record<string, QueryValue | readonly QueryValue[]> | undefined): void {
  if (!query) {
    return;
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined && item !== null) {
          url.searchParams.append(key, String(item));
        }
      }
    } else {
      url.searchParams.set(key, String(value));
    }
  }
}

function toForm(body: Record<string, QueryValue | readonly QueryValue[]>): URLSearchParams {
  const form = new URLSearchParams();
  for (const [key, value] of Object.entries(body)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined && item !== null) {
          form.append(key, String(item));
        }
      }
    } else {
      form.set(key, String(value));
    }
  }
  return form;
}

/**
 * Typed client for the GitLab v3 API.
 *
 * @example
 * const client = new OrchidClient({ privateToken: process.env.GITLAB_TOKEN });
 * const projects = await client.call("getV3Projects", { query: { per_page: 20 } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly privateToken: string | undefined;
  private readonly tokenQueryParam: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.privateToken = options.privateToken;
    this.tokenQueryParam = options.tokenQueryParam;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = Math.max(0, options.maxRetries ?? 2);
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams?: Record<string, string | number | boolean>,
    query?: Record<string, QueryValue | readonly QueryValue[]>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(PATH_PARAM, (_match, name: string) => {
      const value = pathParams?.[name];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodePathParam(name, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    if (this.tokenQueryParam && this.privateToken) {
      url.searchParams.set(this.tokenQueryParam, this.privateToken);
    }
    return url;
  }

  /** Execute an operation by its OpenAPI `operationId`. */
  async call<T = unknown>(operationId: string, args: CallArgs = {}): Promise<T> {
    const endpoint = OPERATIONS_BY_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.invoke<T>(endpoint, args);
  }

  /** Execute an operation and return the unwrapped response envelope. */
  async requestRaw(operationId: string, args: CallArgs = {}): Promise<RawResponse> {
    const endpoint = OPERATIONS_BY_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.invokeRaw(endpoint, args);
  }

  /** Execute an explicit method/path pair (path may contain `{param}` placeholders). */
  async invoke<T = unknown>(endpoint: EndpointSpec, args: CallArgs = {}): Promise<T> {
    const raw = await this.invokeRaw(endpoint, args);
    return raw.data as T;
  }

  private async invokeRaw(endpoint: EndpointSpec, args: CallArgs): Promise<RawResponse> {
    const url = this.buildUrl(endpoint.path, args.path, args.query);
    const method = endpoint.method;
    const hasBody = args.form !== undefined || args.body !== undefined;
    const callerSignal = args.options?.signal;
    let lastError: unknown = undefined;

    if (callerSignal?.aborted) {
      throw new TimeoutError(`Request aborted before start: ${method} ${endpoint.path}`, false);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(args.options?.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.privateToken && !this.tokenQueryParam) {
          headers.set("PRIVATE-TOKEN", sanitizeHeaderValue(this.privateToken));
        }
        headers.set("Accept", "application/json");
        let payload: string | FormData | undefined;
        if (args.form !== undefined) {
          payload = args.form;
        } else if (args.body !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
          payload = toForm(args.body).toString();
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody && payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const data = this.parseBody(text, response.ok, response.status);
        const raw: RawResponse = {
          status: response.status,
          ok: response.ok,
          headers: response.headers,
          text,
          data,
        };
        if (response.ok) {
          return raw;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${endpoint.path}`, response.status, data);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        const aborted = timedOut || callerSignal?.aborted === true;
        const normalized =
          aborted && error instanceof Error
            ? new TimeoutError(
                timedOut
                  ? `Request timed out after ${this.timeoutMs}ms: ${method} ${endpoint.path}`
                  : `Request aborted: ${method} ${endpoint.path}`,
                timedOut
              )
            : error;
        lastError = normalized;
        const retryable = !callerSignal?.aborted && attempt < this.maxRetries;
        if (retryable) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw normalized;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${endpoint.path}`);
  }

  private parseBody(text: string, ok: boolean, status: number): unknown {
    if (text.length === 0) {
      return undefined;
    }
    try {
      return JSON.parse(text);
    } catch {
      if (ok) {
        throw new ApiError(`Malformed JSON response (${status})`, status, text);
      }
      return text;
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, this.maxDelayMs);
    }
    return Math.min(this.baseDelayMs * Math.pow(2, attempt), this.maxDelayMs);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
