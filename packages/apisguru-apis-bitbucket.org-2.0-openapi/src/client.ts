/**
 * Zero-dependency TypeScript SDK for the Bitbucket Cloud REST API 2.0
 * (`apisguru-apis-bitbucket.org-2.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Every `(METHOD, path)` pair of the OpenAPI document is
 * listed in {@link SDK_ENDPOINTS} and is callable through
 * {@link OrchidClient.request} / {@link OrchidClient.call}.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

type Row = readonly [method: string, path: string, operationId: string];

const ROWS: readonly Row[] = [
  ["PUT", "/addon", "updateAddonInstallation"],
  ["DELETE", "/addon", "deleteAddonInstallation"],
  ["GET", "/addon/linkers", "listLinkers"],
  ["GET", "/addon/linkers/{linker_key}", "getLinker"],
  ["GET", "/addon/linkers/{linker_key}/values", "listLinkerValues"],
  ["POST", "/addon/linkers/{linker_key}/values", "createLinkerValue"],
  ["PUT", "/addon/linkers/{linker_key}/values", "updateLinkerValues"],
  ["DELETE", "/addon/linkers/{linker_key}/values", "deleteLinkerValues"],
  ["GET", "/addon/linkers/{linker_key}/values/{value_id}", "getLinkerValue"],
  ["DELETE", "/addon/linkers/{linker_key}/values/{value_id}", "deleteLinkerValue"],
  ["GET", "/hook_events", "getHookEvents"],
  ["GET", "/hook_events/{subject_type}", "getHookEventsForSubject"],
  ["GET", "/pullrequests/{selected_user}", "listPullRequestsForUser"],
  ["GET", "/repositories", "listRepositories"],
  ["GET", "/repositories/{workspace}", "listRepositoriesInWorkspace"],
  ["GET", "/repositories/{workspace}/{repo_slug}", "getRepository"],
  ["POST", "/repositories/{workspace}/{repo_slug}", "createRepository"],
  ["PUT", "/repositories/{workspace}/{repo_slug}", "updateRepository"],
  ["DELETE", "/repositories/{workspace}/{repo_slug}", "deleteRepository"],
  ["GET", "/repositories/{workspace}/{repo_slug}/branch-restrictions", "listBranchRestrictions"],
  ["POST", "/repositories/{workspace}/{repo_slug}/branch-restrictions", "createBranchRestriction"],
  ["GET", "/repositories/{workspace}/{repo_slug}/branch-restrictions/{id}", "getBranchRestriction"],
  ["PUT", "/repositories/{workspace}/{repo_slug}/branch-restrictions/{id}", "updateBranchRestriction"],
  ["DELETE", "/repositories/{workspace}/{repo_slug}/branch-restrictions/{id}", "deleteBranchRestriction"],
  ["GET", "/repositories/{workspace}/{repo_slug}/branching-model", "getBranchingModel"],
  ["GET", "/repositories/{workspace}/{repo_slug}/branching-model/settings", "getBranchingModelSettings"],
  ["PUT", "/repositories/{workspace}/{repo_slug}/branching-model/settings", "updateBranchingModelSettings"],
  ["GET", "/repositories/{workspace}/{repo_slug}/commit/{commit}", "getCommit"],
  ["POST", "/repositories/{workspace}/{repo_slug}/commit/{commit}/approve", "approveCommit"],
  ["DELETE", "/repositories/{workspace}/{repo_slug}/commit/{commit}/approve", "unapproveCommit"],
  ["GET", "/repositories/{workspace}/{repo_slug}/commit/{commit}/comments", "listCommitComments"],
  ["POST", "/repositories/{workspace}/{repo_slug}/commit/{commit}/comments", "createCommitComment"],
  ["GET", "/repositories/{workspace}/{repo_slug}/commit/{commit}/comments/{comment_id}", "getCommitComment"],
  ["PUT", "/repositories/{workspace}/{repo_slug}/commit/{commit}/comments/{comment_id}", "updateCommitComment"],
  ["DELETE", "/repositories/{workspace}/{repo_slug}/commit/{commit}/comments/{comment_id}", "deleteCommitComment"],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/commit/{commit}/properties/{app_key}/{property_name}",
    "getCommitHostedPropertyValue",
  ],
  [
    "PUT",
    "/repositories/{workspace}/{repo_slug}/commit/{commit}/properties/{app_key}/{property_name}",
    "updateCommitHostedPropertyValue",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/commit/{commit}/properties/{app_key}/{property_name}",
    "deleteCommitHostedPropertyValue",
  ],
  ["GET", "/repositories/{workspace}/{repo_slug}/commit/{commit}/pullrequests", "getPullrequestsForCommit"],
  ["GET", "/repositories/{workspace}/{repo_slug}/commit/{commit}/reports", "getReportsForCommit"],
  ["GET", "/repositories/{workspace}/{repo_slug}/commit/{commit}/reports/{reportId}", "getReport"],
  ["PUT", "/repositories/{workspace}/{repo_slug}/commit/{commit}/reports/{reportId}", "createOrUpdateReport"],
  ["DELETE", "/repositories/{workspace}/{repo_slug}/commit/{commit}/reports/{reportId}", "deleteReport"],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/commit/{commit}/reports/{reportId}/annotations",
    "getAnnotationsForReport",
  ],
  [
    "POST",
    "/repositories/{workspace}/{repo_slug}/commit/{commit}/reports/{reportId}/annotations",
    "bulkCreateOrUpdateAnnotations",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/commit/{commit}/reports/{reportId}/annotations/{annotationId}",
    "getAnnotation",
  ],
  [
    "PUT",
    "/repositories/{workspace}/{repo_slug}/commit/{commit}/reports/{reportId}/annotations/{annotationId}",
    "createOrUpdateAnnotation",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/commit/{commit}/reports/{reportId}/annotations/{annotationId}",
    "deleteAnnotation",
  ],
  ["GET", "/repositories/{workspace}/{repo_slug}/commit/{commit}/statuses", "listCommitStatuses"],
  ["POST", "/repositories/{workspace}/{repo_slug}/commit/{commit}/statuses/build", "createCommitStatus"],
  ["GET", "/repositories/{workspace}/{repo_slug}/commit/{commit}/statuses/build/{key}", "getCommitStatus"],
  ["PUT", "/repositories/{workspace}/{repo_slug}/commit/{commit}/statuses/build/{key}", "updateCommitStatus"],
  ["GET", "/repositories/{workspace}/{repo_slug}/commits", "listCommits"],
  ["POST", "/repositories/{workspace}/{repo_slug}/commits", "listCommitsWithBody"],
  ["GET", "/repositories/{workspace}/{repo_slug}/commits/{revision}", "listCommitsForRevision"],
  ["POST", "/repositories/{workspace}/{repo_slug}/commits/{revision}", "listCommitsForRevisionWithBody"],
  ["GET", "/repositories/{workspace}/{repo_slug}/components", "listIssueComponents"],
  ["GET", "/repositories/{workspace}/{repo_slug}/components/{component_id}", "getIssueComponent"],
  ["GET", "/repositories/{workspace}/{repo_slug}/default-reviewers", "listDefaultReviewers"],
  ["GET", "/repositories/{workspace}/{repo_slug}/default-reviewers/{target_username}", "getDefaultReviewer"],
  ["PUT", "/repositories/{workspace}/{repo_slug}/default-reviewers/{target_username}", "addDefaultReviewer"],
  ["DELETE", "/repositories/{workspace}/{repo_slug}/default-reviewers/{target_username}", "removeDefaultReviewer"],
  ["GET", "/repositories/{workspace}/{repo_slug}/deploy-keys", "listDeployKeys"],
  ["POST", "/repositories/{workspace}/{repo_slug}/deploy-keys", "createDeployKey"],
  ["GET", "/repositories/{workspace}/{repo_slug}/deploy-keys/{key_id}", "getDeployKey"],
  ["PUT", "/repositories/{workspace}/{repo_slug}/deploy-keys/{key_id}", "updateDeployKey"],
  ["DELETE", "/repositories/{workspace}/{repo_slug}/deploy-keys/{key_id}", "deleteDeployKey"],
  ["GET", "/repositories/{workspace}/{repo_slug}/deployments", "getDeploymentsForRepository"],
  ["GET", "/repositories/{workspace}/{repo_slug}/deployments/{deployment_uuid}", "getDeploymentForRepository"],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/deployments_config/environments/{environment_uuid}/variables",
    "getDeploymentVariables",
  ],
  [
    "POST",
    "/repositories/{workspace}/{repo_slug}/deployments_config/environments/{environment_uuid}/variables",
    "createDeploymentVariable",
  ],
  [
    "PUT",
    "/repositories/{workspace}/{repo_slug}/deployments_config/environments/{environment_uuid}/variables/{variable_uuid}",
    "updateDeploymentVariable",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/deployments_config/environments/{environment_uuid}/variables/{variable_uuid}",
    "deleteDeploymentVariable",
  ],
  ["GET", "/repositories/{workspace}/{repo_slug}/diff/{spec}", "getDiff"],
  ["GET", "/repositories/{workspace}/{repo_slug}/diffstat/{spec}", "getDiffStat"],
  ["GET", "/repositories/{workspace}/{repo_slug}/downloads", "listDownloads"],
  ["POST", "/repositories/{workspace}/{repo_slug}/downloads", "uploadDownload"],
  ["GET", "/repositories/{workspace}/{repo_slug}/downloads/{filename}", "getDownload"],
  ["DELETE", "/repositories/{workspace}/{repo_slug}/downloads/{filename}", "deleteDownload"],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/effective-branching-model",
    "getEffectiveBranchingModel",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/effective-default-reviewers",
    "listEffectiveDefaultReviewers",
  ],
  ["GET", "/repositories/{workspace}/{repo_slug}/environments", "getEnvironmentsForRepository"],
  ["POST", "/repositories/{workspace}/{repo_slug}/environments", "createEnvironment"],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/environments/{environment_uuid}",
    "getEnvironmentForRepository",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/environments/{environment_uuid}",
    "deleteEnvironmentForRepository",
  ],
  [
    "POST",
    "/repositories/{workspace}/{repo_slug}/environments/{environment_uuid}/changes",
    "updateEnvironmentForRepository",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/filehistory/{commit}/{path}",
    "listFileHistory",
  ],
  ["GET", "/repositories/{workspace}/{repo_slug}/forks", "listForks"],
  ["POST", "/repositories/{workspace}/{repo_slug}/forks", "createFork"],
  ["GET", "/repositories/{workspace}/{repo_slug}/hooks", "listRepositoryHooks"],
  ["POST", "/repositories/{workspace}/{repo_slug}/hooks", "createRepositoryHook"],
  ["GET", "/repositories/{workspace}/{repo_slug}/hooks/{uid}", "getRepositoryHook"],
  ["PUT", "/repositories/{workspace}/{repo_slug}/hooks/{uid}", "updateRepositoryHook"],
  ["DELETE", "/repositories/{workspace}/{repo_slug}/hooks/{uid}", "deleteRepositoryHook"],
  ["GET", "/repositories/{workspace}/{repo_slug}/issues", "listIssues"],
  ["POST", "/repositories/{workspace}/{repo_slug}/issues", "createIssue"],
  ["POST", "/repositories/{workspace}/{repo_slug}/issues/export", "exportIssues"],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/issues/export/{repo_name}-issues-{task_id}.zip",
    "checkIssueExportStatus",
  ],
  ["GET", "/repositories/{workspace}/{repo_slug}/issues/import", "checkIssueImportStatus"],
  ["POST", "/repositories/{workspace}/{repo_slug}/issues/import", "importIssues"],
  ["GET", "/repositories/{workspace}/{repo_slug}/issues/{issue_id}", "getIssue"],
  ["PUT", "/repositories/{workspace}/{repo_slug}/issues/{issue_id}", "updateIssue"],
  ["DELETE", "/repositories/{workspace}/{repo_slug}/issues/{issue_id}", "deleteIssue"],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/issues/{issue_id}/attachments",
    "listIssueAttachments",
  ],
  [
    "POST",
    "/repositories/{workspace}/{repo_slug}/issues/{issue_id}/attachments",
    "uploadIssueAttachment",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/issues/{issue_id}/attachments/{path}",
    "getIssueAttachment",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/issues/{issue_id}/attachments/{path}",
    "deleteIssueAttachment",
  ],
  ["GET", "/repositories/{workspace}/{repo_slug}/issues/{issue_id}/changes", "listIssueChanges"],
  ["POST", "/repositories/{workspace}/{repo_slug}/issues/{issue_id}/changes", "createIssueChange"],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/issues/{issue_id}/changes/{change_id}",
    "getIssueChange",
  ],
  ["GET", "/repositories/{workspace}/{repo_slug}/issues/{issue_id}/comments", "listIssueComments"],
  ["POST", "/repositories/{workspace}/{repo_slug}/issues/{issue_id}/comments", "createIssueComment"],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/issues/{issue_id}/comments/{comment_id}",
    "getIssueComment",
  ],
  [
    "PUT",
    "/repositories/{workspace}/{repo_slug}/issues/{issue_id}/comments/{comment_id}",
    "updateIssueComment",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/issues/{issue_id}/comments/{comment_id}",
    "deleteIssueComment",
  ],
  ["GET", "/repositories/{workspace}/{repo_slug}/issues/{issue_id}/vote", "getIssueVote"],
  ["PUT", "/repositories/{workspace}/{repo_slug}/issues/{issue_id}/vote", "voteForIssue"],
  ["DELETE", "/repositories/{workspace}/{repo_slug}/issues/{issue_id}/vote", "unvoteForIssue"],
  ["GET", "/repositories/{workspace}/{repo_slug}/issues/{issue_id}/watch", "getIssueWatch"],
  ["PUT", "/repositories/{workspace}/{repo_slug}/issues/{issue_id}/watch", "watchIssue"],
  ["DELETE", "/repositories/{workspace}/{repo_slug}/issues/{issue_id}/watch", "stopWatchingIssue"],
  ["GET", "/repositories/{workspace}/{repo_slug}/merge-base/{revspec}", "getMergeBase"],
  ["GET", "/repositories/{workspace}/{repo_slug}/milestones", "listMilestones"],
  ["GET", "/repositories/{workspace}/{repo_slug}/milestones/{milestone_id}", "getMilestone"],
  ["GET", "/repositories/{workspace}/{repo_slug}/override-settings", "getRepositoryOverrideSettings"],
  ["PUT", "/repositories/{workspace}/{repo_slug}/override-settings", "setRepositoryOverrideSettings"],
  ["GET", "/repositories/{workspace}/{repo_slug}/patch/{spec}", "getPatch"],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/permissions-config/groups",
    "listRepositoryGroupPermissions",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/permissions-config/groups/{group_slug}",
    "getRepositoryGroupPermission",
  ],
  [
    "PUT",
    "/repositories/{workspace}/{repo_slug}/permissions-config/groups/{group_slug}",
    "updateRepositoryGroupPermission",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/permissions-config/groups/{group_slug}",
    "deleteRepositoryGroupPermission",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/permissions-config/users",
    "listRepositoryUserPermissions",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/permissions-config/users/{selected_user_id}",
    "getRepositoryUserPermission",
  ],
  [
    "PUT",
    "/repositories/{workspace}/{repo_slug}/permissions-config/users/{selected_user_id}",
    "updateRepositoryUserPermission",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/permissions-config/users/{selected_user_id}",
    "deleteRepositoryUserPermission",
  ],
  ["GET", "/repositories/{workspace}/{repo_slug}/pipelines", "getPipelinesForRepository"],
  ["POST", "/repositories/{workspace}/{repo_slug}/pipelines", "createPipelineForRepository"],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pipelines-config/caches",
    "getRepositoryPipelineCaches",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/pipelines-config/caches",
    "deleteRepositoryPipelineCaches",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/pipelines-config/caches/{cache_uuid}",
    "deleteRepositoryPipelineCache",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pipelines-config/caches/{cache_uuid}/content-uri",
    "getRepositoryPipelineCacheContentURI",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pipelines/{pipeline_uuid}",
    "getPipelineForRepository",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pipelines/{pipeline_uuid}/steps",
    "getPipelineStepsForRepository",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pipelines/{pipeline_uuid}/steps/{step_uuid}",
    "getPipelineStepForRepository",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pipelines/{pipeline_uuid}/steps/{step_uuid}/log",
    "getPipelineStepLogForRepository",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pipelines/{pipeline_uuid}/steps/{step_uuid}/logs/{log_uuid}",
    "getPipelineContainerLog",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pipelines/{pipeline_uuid}/steps/{step_uuid}/test_reports",
    "getPipelineTestReports",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pipelines/{pipeline_uuid}/steps/{step_uuid}/test_reports/test_cases",
    "getPipelineTestReportTestCases",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pipelines/{pipeline_uuid}/steps/{step_uuid}/test_reports/test_cases/{test_case_uuid}/test_case_reasons",
    "getPipelineTestReportTestCaseReasons",
  ],
  [
    "POST",
    "/repositories/{workspace}/{repo_slug}/pipelines/{pipeline_uuid}/stopPipeline",
    "stopPipeline",
  ],
  ["GET", "/repositories/{workspace}/{repo_slug}/pipelines_config", "getRepositoryPipelineConfig"],
  [
    "PUT",
    "/repositories/{workspace}/{repo_slug}/pipelines_config",
    "updateRepositoryPipelineConfig",
  ],
  [
    "PUT",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/build_number",
    "updateRepositoryBuildNumber",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/schedules",
    "getRepositoryPipelineSchedules",
  ],
  [
    "POST",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/schedules",
    "createRepositoryPipelineSchedule",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/schedules/{schedule_uuid}",
    "getRepositoryPipelineSchedule",
  ],
  [
    "PUT",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/schedules/{schedule_uuid}",
    "updateRepositoryPipelineSchedule",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/schedules/{schedule_uuid}",
    "deleteRepositoryPipelineSchedule",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/schedules/{schedule_uuid}/executions",
    "getRepositoryPipelineScheduleExecutions",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/ssh/key_pair",
    "getRepositoryPipelineSshKeyPair",
  ],
  [
    "PUT",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/ssh/key_pair",
    "updateRepositoryPipelineKeyPair",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/ssh/key_pair",
    "deleteRepositoryPipelineKeyPair",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/ssh/known_hosts",
    "getRepositoryPipelineKnownHosts",
  ],
  [
    "POST",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/ssh/known_hosts",
    "createRepositoryPipelineKnownHost",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/ssh/known_hosts/{known_host_uuid}",
    "getRepositoryPipelineKnownHost",
  ],
  [
    "PUT",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/ssh/known_hosts/{known_host_uuid}",
    "updateRepositoryPipelineKnownHost",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/ssh/known_hosts/{known_host_uuid}",
    "deleteRepositoryPipelineKnownHost",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/variables",
    "getRepositoryPipelineVariables",
  ],
  [
    "POST",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/variables",
    "createRepositoryPipelineVariable",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/variables/{variable_uuid}",
    "getRepositoryPipelineVariable",
  ],
  [
    "PUT",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/variables/{variable_uuid}",
    "updateRepositoryPipelineVariable",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/pipelines_config/variables/{variable_uuid}",
    "deleteRepositoryPipelineVariable",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/properties/{app_key}/{property_name}",
    "getRepositoryHostedPropertyValue",
  ],
  [
    "PUT",
    "/repositories/{workspace}/{repo_slug}/properties/{app_key}/{property_name}",
    "updateRepositoryHostedPropertyValue",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/properties/{app_key}/{property_name}",
    "deleteRepositoryHostedPropertyValue",
  ],
  ["GET", "/repositories/{workspace}/{repo_slug}/pullrequests", "listPullRequests"],
  ["POST", "/repositories/{workspace}/{repo_slug}/pullrequests", "createPullRequest"],
  ["GET", "/repositories/{workspace}/{repo_slug}/pullrequests/activity", "listPullRequestActivity"],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}",
    "getPullRequest",
  ],
  [
    "PUT",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}",
    "updatePullRequest",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/activity",
    "getPullRequestActivity",
  ],
  [
    "POST",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/approve",
    "approvePullRequest",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/approve",
    "unapprovePullRequest",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/comments",
    "listPullRequestComments",
  ],
  [
    "POST",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/comments",
    "createPullRequestComment",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/comments/{comment_id}",
    "getPullRequestComment",
  ],
  [
    "PUT",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/comments/{comment_id}",
    "updatePullRequestComment",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/comments/{comment_id}",
    "deletePullRequestComment",
  ],
  [
    "POST",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/comments/{comment_id}/resolve",
    "resolvePullRequestComment",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/comments/{comment_id}/resolve",
    "unresolvePullRequestComment",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/commits",
    "listPullRequestCommits",
  ],
  [
    "POST",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/decline",
    "declinePullRequest",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/diff",
    "getPullRequestDiff",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/diffstat",
    "getPullRequestDiffStat",
  ],
  [
    "POST",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/merge",
    "mergePullRequest",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/merge/task-status/{task_id}",
    "getPullRequestMergeTaskStatus",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/patch",
    "getPullRequestPatch",
  ],
  [
    "POST",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/request-changes",
    "requestPullRequestChanges",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/request-changes",
    "removePullRequestChangeRequest",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pull_request_id}/statuses",
    "listPullRequestStatuses",
  ],
  [
    "GET",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pullrequest_id}/properties/{app_key}/{property_name}",
    "getPullRequestHostedPropertyValue",
  ],
  [
    "PUT",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pullrequest_id}/properties/{app_key}/{property_name}",
    "updatePullRequestHostedPropertyValue",
  ],
  [
    "DELETE",
    "/repositories/{workspace}/{repo_slug}/pullrequests/{pullrequest_id}/properties/{app_key}/{property_name}",
    "deletePullRequestHostedPropertyValue",
  ],
  ["GET", "/repositories/{workspace}/{repo_slug}/refs", "listRefs"],
  ["GET", "/repositories/{workspace}/{repo_slug}/refs/branches", "listBranches"],
  ["POST", "/repositories/{workspace}/{repo_slug}/refs/branches", "createBranch"],
  ["GET", "/repositories/{workspace}/{repo_slug}/refs/branches/{name}", "getBranch"],
  ["DELETE", "/repositories/{workspace}/{repo_slug}/refs/branches/{name}", "deleteBranch"],
  ["GET", "/repositories/{workspace}/{repo_slug}/refs/tags", "listTags"],
  ["POST", "/repositories/{workspace}/{repo_slug}/refs/tags", "createTag"],
  ["GET", "/repositories/{workspace}/{repo_slug}/refs/tags/{name}", "getTag"],
  ["DELETE", "/repositories/{workspace}/{repo_slug}/refs/tags/{name}", "deleteTag"],
  ["GET", "/repositories/{workspace}/{repo_slug}/src", "getSource"],
  ["POST", "/repositories/{workspace}/{repo_slug}/src", "createSourceCommit"],
  ["GET", "/repositories/{workspace}/{repo_slug}/src/{commit}/{path}", "getSourceFile"],
  ["GET", "/repositories/{workspace}/{repo_slug}/versions", "listIssueVersions"],
  ["GET", "/repositories/{workspace}/{repo_slug}/versions/{version_id}", "getIssueVersion"],
  ["GET", "/repositories/{workspace}/{repo_slug}/watchers", "listRepositoryWatchers"],
  ["GET", "/snippets", "listSnippets"],
  ["POST", "/snippets", "createSnippet"],
  ["GET", "/snippets/{workspace}", "listWorkspaceSnippets"],
  ["POST", "/snippets/{workspace}", "createWorkspaceSnippet"],
  ["GET", "/snippets/{workspace}/{encoded_id}", "getSnippet"],
  ["PUT", "/snippets/{workspace}/{encoded_id}", "updateSnippet"],
  ["DELETE", "/snippets/{workspace}/{encoded_id}", "deleteSnippet"],
  ["GET", "/snippets/{workspace}/{encoded_id}/comments", "listSnippetComments"],
  ["POST", "/snippets/{workspace}/{encoded_id}/comments", "createSnippetComment"],
  ["GET", "/snippets/{workspace}/{encoded_id}/comments/{comment_id}", "getSnippetComment"],
  ["PUT", "/snippets/{workspace}/{encoded_id}/comments/{comment_id}", "updateSnippetComment"],
  ["DELETE", "/snippets/{workspace}/{encoded_id}/comments/{comment_id}", "deleteSnippetComment"],
  ["GET", "/snippets/{workspace}/{encoded_id}/commits", "listSnippetCommits"],
  ["GET", "/snippets/{workspace}/{encoded_id}/commits/{revision}", "getSnippetCommit"],
  ["GET", "/snippets/{workspace}/{encoded_id}/files/{path}", "getSnippetFile"],
  ["GET", "/snippets/{workspace}/{encoded_id}/watch", "getSnippetWatch"],
  ["PUT", "/snippets/{workspace}/{encoded_id}/watch", "watchSnippet"],
  ["DELETE", "/snippets/{workspace}/{encoded_id}/watch", "unwatchSnippet"],
  ["GET", "/snippets/{workspace}/{encoded_id}/watchers", "listSnippetWatchers"],
  ["GET", "/snippets/{workspace}/{encoded_id}/{node_id}", "getSnippetNode"],
  ["PUT", "/snippets/{workspace}/{encoded_id}/{node_id}", "updateSnippetNode"],
  ["DELETE", "/snippets/{workspace}/{encoded_id}/{node_id}", "deleteSnippetNode"],
  ["GET", "/snippets/{workspace}/{encoded_id}/{node_id}/files/{path}", "getSnippetNodeFile"],
  ["GET", "/snippets/{workspace}/{encoded_id}/{revision}/diff", "getSnippetDiff"],
  ["GET", "/snippets/{workspace}/{encoded_id}/{revision}/patch", "getSnippetPatch"],
  ["GET", "/teams/{username}/pipelines_config/variables", "getPipelineVariablesForTeam"],
  ["POST", "/teams/{username}/pipelines_config/variables", "createPipelineVariableForTeam"],
  ["GET", "/teams/{username}/pipelines_config/variables/{variable_uuid}", "getPipelineVariableForTeam"],
  [
    "PUT",
    "/teams/{username}/pipelines_config/variables/{variable_uuid}",
    "updatePipelineVariableForTeam",
  ],
  [
    "DELETE",
    "/teams/{username}/pipelines_config/variables/{variable_uuid}",
    "deletePipelineVariableForTeam",
  ],
  ["GET", "/teams/{username}/search/code", "searchTeam"],
  ["GET", "/user", "getCurrentUser"],
  ["GET", "/user/emails", "listEmailAddresses"],
  ["GET", "/user/emails/{email}", "getEmailAddress"],
  ["GET", "/user/permissions/repositories", "listUserRepositoryPermissions"],
  ["GET", "/user/permissions/workspaces", "listUserWorkspacePermissions"],
  ["GET", "/users/{selected_user}", "getUser"],
  ["GET", "/users/{selected_user}/pipelines_config/variables", "getPipelineVariablesForUser"],
  ["POST", "/users/{selected_user}/pipelines_config/variables", "createPipelineVariableForUser"],
  [
    "GET",
    "/users/{selected_user}/pipelines_config/variables/{variable_uuid}",
    "getPipelineVariableForUser",
  ],
  [
    "PUT",
    "/users/{selected_user}/pipelines_config/variables/{variable_uuid}",
    "updatePipelineVariableForUser",
  ],
  [
    "DELETE",
    "/users/{selected_user}/pipelines_config/variables/{variable_uuid}",
    "deletePipelineVariableForUser",
  ],
  [
    "GET",
    "/users/{selected_user}/properties/{app_key}/{property_name}",
    "retrieveUserHostedPropertyValue",
  ],
  [
    "PUT",
    "/users/{selected_user}/properties/{app_key}/{property_name}",
    "updateUserHostedPropertyValue",
  ],
  [
    "DELETE",
    "/users/{selected_user}/properties/{app_key}/{property_name}",
    "deleteUserHostedPropertyValue",
  ],
  ["GET", "/users/{selected_user}/search/code", "searchAccount"],
  ["GET", "/users/{selected_user}/ssh-keys", "listSshKeys"],
  ["POST", "/users/{selected_user}/ssh-keys", "createSshKey"],
  ["GET", "/users/{selected_user}/ssh-keys/{key_id}", "getSshKey"],
  ["PUT", "/users/{selected_user}/ssh-keys/{key_id}", "updateSshKey"],
  ["DELETE", "/users/{selected_user}/ssh-keys/{key_id}", "deleteSshKey"],
  ["GET", "/workspaces", "listWorkspaces"],
  ["GET", "/workspaces/{workspace}", "getWorkspace"],
  ["GET", "/workspaces/{workspace}/hooks", "listWorkspaceHooks"],
  ["POST", "/workspaces/{workspace}/hooks", "createWorkspaceHook"],
  ["GET", "/workspaces/{workspace}/hooks/{uid}", "getWorkspaceHook"],
  ["PUT", "/workspaces/{workspace}/hooks/{uid}", "updateWorkspaceHook"],
  ["DELETE", "/workspaces/{workspace}/hooks/{uid}", "deleteWorkspaceHook"],
  ["GET", "/workspaces/{workspace}/members", "listWorkspaceMembers"],
  ["GET", "/workspaces/{workspace}/members/{member}", "getWorkspaceMember"],
  ["GET", "/workspaces/{workspace}/permissions", "listWorkspacePermissions"],
  ["GET", "/workspaces/{workspace}/permissions/repositories", "listWorkspaceRepositoryPermissions"],
  [
    "GET",
    "/workspaces/{workspace}/permissions/repositories/{repo_slug}",
    "getWorkspaceRepositoryPermission",
  ],
  [
    "GET",
    "/workspaces/{workspace}/pipelines-config/identity/oidc/.well-known/openid-configuration",
    "getOIDCConfiguration",
  ],
  ["GET", "/workspaces/{workspace}/pipelines-config/identity/oidc/keys.json", "getOIDCKeys"],
  ["GET", "/workspaces/{workspace}/pipelines-config/variables", "getPipelineVariablesForWorkspace"],
  [
    "POST",
    "/workspaces/{workspace}/pipelines-config/variables",
    "createPipelineVariableForWorkspace",
  ],
  [
    "GET",
    "/workspaces/{workspace}/pipelines-config/variables/{variable_uuid}",
    "getPipelineVariableForWorkspace",
  ],
  [
    "PUT",
    "/workspaces/{workspace}/pipelines-config/variables/{variable_uuid}",
    "updatePipelineVariableForWorkspace",
  ],
  [
    "DELETE",
    "/workspaces/{workspace}/pipelines-config/variables/{variable_uuid}",
    "deletePipelineVariableForWorkspace",
  ],
  ["GET", "/workspaces/{workspace}/projects", "listProjects"],
  ["POST", "/workspaces/{workspace}/projects", "createProject"],
  ["GET", "/workspaces/{workspace}/projects/{project_key}", "getProject"],
  ["PUT", "/workspaces/{workspace}/projects/{project_key}", "updateProject"],
  ["DELETE", "/workspaces/{workspace}/projects/{project_key}", "deleteProject"],
  [
    "GET",
    "/workspaces/{workspace}/projects/{project_key}/branching-model",
    "getProjectBranchingModel",
  ],
  [
    "GET",
    "/workspaces/{workspace}/projects/{project_key}/branching-model/settings",
    "getProjectBranchingModelSettings",
  ],
  [
    "PUT",
    "/workspaces/{workspace}/projects/{project_key}/branching-model/settings",
    "updateProjectBranchingModelSettings",
  ],
  [
    "GET",
    "/workspaces/{workspace}/projects/{project_key}/default-reviewers",
    "listProjectDefaultReviewers",
  ],
  [
    "GET",
    "/workspaces/{workspace}/projects/{project_key}/default-reviewers/{selected_user}",
    "getProjectDefaultReviewer",
  ],
  [
    "PUT",
    "/workspaces/{workspace}/projects/{project_key}/default-reviewers/{selected_user}",
    "addProjectDefaultReviewer",
  ],
  [
    "DELETE",
    "/workspaces/{workspace}/projects/{project_key}/default-reviewers/{selected_user}",
    "removeProjectDefaultReviewer",
  ],
  ["GET", "/workspaces/{workspace}/projects/{project_key}/deploy-keys", "listProjectDeployKeys"],
  ["POST", "/workspaces/{workspace}/projects/{project_key}/deploy-keys", "createProjectDeployKey"],
  [
    "GET",
    "/workspaces/{workspace}/projects/{project_key}/deploy-keys/{key_id}",
    "getProjectDeployKey",
  ],
  [
    "DELETE",
    "/workspaces/{workspace}/projects/{project_key}/deploy-keys/{key_id}",
    "deleteProjectDeployKey",
  ],
  ["GET", "/workspaces/{workspace}/search/code", "searchWorkspace"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const ENDPOINTS_BY_OPERATION_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Look up an endpoint by its `operationId`, or `undefined` when unknown. */
export function getEndpoint(operationId: string): EndpointSpec | undefined {
  return ENDPOINTS_BY_OPERATION_ID.get(operationId);
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Values accepted for a single query parameter (repeated parameters allowed). */
export type QueryParams = Readonly<
  Record<string, QueryValue | readonly (string | number | boolean)[]>
>;

/** Path parameters keyed by the `{placeholder}` name used in the OpenAPI path. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Static headers merged into every request (e.g. `Authorization`). */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  /** Override the response decoder (default: JSON when possible, else text). */
  parse?: (response: Response, text: string) => unknown;
}

/** Parsed HTTP response returned by {@link OrchidClient.send}. */
export interface ApiResponse<T = unknown> {
  readonly status: number;
  readonly headers: Headers;
  readonly data: T;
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

const DEFAULT_BASE_URL = "https://api.bitbucket.org/2.0";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM_PATTERN = /\{([^}]+)\}/g;
const FORBIDDEN_SEGMENT = /^(?:\.{1,2}|)$/;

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

function parseBody(text: string, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (contentType.includes("json") || /^[[{]/.test(text.trim())) {
    try {
      return JSON.parse(text);
    } catch {
      throw new ApiError("Malformed JSON response", 200, text);
    }
  }
  return text;
}

/**
 * Substitute `{placeholders}` in an OpenAPI path template.
 *
 * Values are URL-encoded and path traversal segments are rejected so a
 * caller-supplied value can never escape the endpoint's path prefix.
 */
export function expandPath(template: string, params: PathParams = {}): string {
  return template.replace(PATH_PARAM_PATTERN, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const raw = String(value);
    if (FORBIDDEN_SEGMENT.test(raw) || raw.includes("/") || raw.includes("\\")) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    return encodeURIComponent(raw);
  });
}

/** Append query parameters, repeating array values as the OpenAPI spec allows. */
export function buildQueryString(query: QueryParams = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const entry of value) {
        search.append(key, String(entry));
      }
    } else {
      search.append(key, String(value));
    }
  }
  return search.toString();
}

/**
 * Client for the Bitbucket Cloud REST API 2.0.
 *
 * Every operation of the OpenAPI document is reachable either through the
 * generic {@link OrchidClient.request} method (path template plus params) or
 * through {@link OrchidClient.call} using an `operationId` from
 * {@link SDK_ENDPOINTS}.
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of new URLSearchParams(buildQueryString(query))) {
      url.searchParams.append(key, value);
    }
    return url;
  }

  /** Execute an operation by `operationId` (see {@link SDK_ENDPOINTS}). */
  async call<T = unknown>(
    operationId: string,
    options: RequestOptions & { path?: PathParams } = {}
  ): Promise<T> {
    const endpoint = getEndpoint(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, { ...options, path: options.path });
  }

  /** Execute a request against a path template such as `/repositories/{workspace}`. */
  async request<T = unknown>(
    method: string,
    pathTemplate: string,
    options: RequestOptions & { path?: PathParams } = {}
  ): Promise<T> {
    const response = await this.send<T>(method, pathTemplate, options);
    return response.data;
  }

  /** Execute a request and keep the status code and headers of the response. */
  async send<T = unknown>(
    method: string,
    pathTemplate: string,
    options: RequestOptions & { path?: PathParams } = {}
  ): Promise<ApiResponse<T>> {
    const path = expandPath(pathTemplate, options.path);
    const url = this.buildUrl(path, options.query);
    const upperMethod = method.toUpperCase();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => {
        controller.abort();
      };
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...(options.headers ?? {}) })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method: upperMethod, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const data = options.parse
          ? options.parse(response, text)
          : parseBody(text, response.headers.get("content-type") ?? "");

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: data as T };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${upperMethod} ${path}`,
          response.status,
          data
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${upperMethod} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
