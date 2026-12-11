import type { EndpointRow } from "@factory/core/orchid";

const R = "/repositories/{workspace}/{repo_slug}";
const W = "/workspaces/{workspace}";
const P = `${W}/projects/{project_key}`;
const S = "/snippets/{workspace}/{encoded_id}";
const U = "/users/{selected_user}";
const PR = `${R}/pullrequests/{pull_request_id}`;
const T = "/teams/{username}/pipelines_config/variables";
const C = `${R}/commit/{commit}`;

/** Endpoints 1-102 of the Bitbucket Cloud manifest. */
export const PART_1: readonly EndpointRow[] = [
  ["PUT", "/addon", "updateAddonInstallation"], ["DELETE", "/addon", "deleteAddonInstallation"], ["GET", "/addon/linkers", "listLinkers"],
  ["GET", "/addon/linkers/{linker_key}", "getLinker"], ["GET", "/addon/linkers/{linker_key}/values", "listLinkerValues"], ["POST", "/addon/linkers/{linker_key}/values", "createLinkerValue"],
  ["PUT", "/addon/linkers/{linker_key}/values", "updateLinkerValues"], ["DELETE", "/addon/linkers/{linker_key}/values", "deleteLinkerValues"], ["GET", "/addon/linkers/{linker_key}/values/{value_id}", "getLinkerValue"],
  ["DELETE", "/addon/linkers/{linker_key}/values/{value_id}", "deleteLinkerValue"], ["GET", "/hook_events", "getHookEvents"], ["GET", "/hook_events/{subject_type}", "getHookEventsForSubject"],
  ["GET", "/pullrequests/{selected_user}", "listPullRequestsForUser"], ["GET", "/repositories", "listRepositories"], ["GET", "/repositories/{workspace}", "listRepositoriesInWorkspace"],
  ["GET", R, "getRepository"], ["POST", R, "createRepository"], ["PUT", R, "updateRepository"], ["DELETE", R, "deleteRepository"],
  ["GET", `${R}/branch-restrictions`, "listBranchRestrictions"], ["POST", `${R}/branch-restrictions`, "createBranchRestriction"], ["GET", `${R}/branch-restrictions/{id}`, "getBranchRestriction"],
  ["PUT", `${R}/branch-restrictions/{id}`, "updateBranchRestriction"], ["DELETE", `${R}/branch-restrictions/{id}`, "deleteBranchRestriction"], ["GET", `${R}/branching-model`, "getBranchingModel"],
  ["GET", `${R}/branching-model/settings`, "getBranchingModelSettings"], ["PUT", `${R}/branching-model/settings`, "updateBranchingModelSettings"], ["GET", C, "getCommit"],
  ["POST", `${C}/approve`, "approveCommit"], ["DELETE", `${C}/approve`, "unapproveCommit"], ["GET", `${C}/comments`, "listCommitComments"], ["POST", `${C}/comments`, "createCommitComment"],
  ["GET", `${C}/comments/{comment_id}`, "getCommitComment"], ["PUT", `${C}/comments/{comment_id}`, "updateCommitComment"], ["DELETE", `${C}/comments/{comment_id}`, "deleteCommitComment"],
  ["GET", `${C}/properties/{app_key}/{property_name}`, "getCommitHostedPropertyValue"], ["PUT", `${C}/properties/{app_key}/{property_name}`, "updateCommitHostedPropertyValue"],
  ["DELETE", `${C}/properties/{app_key}/{property_name}`, "deleteCommitHostedPropertyValue"], ["GET", `${C}/pullrequests`, "getPullrequestsForCommit"], ["GET", `${C}/reports`, "getReportsForCommit"],
  ["GET", `${C}/reports/{reportId}`, "getReport"], ["PUT", `${C}/reports/{reportId}`, "createOrUpdateReport"], ["DELETE", `${C}/reports/{reportId}`, "deleteReport"],
  ["GET", `${C}/reports/{reportId}/annotations`, "getAnnotationsForReport"], ["POST", `${C}/reports/{reportId}/annotations`, "bulkCreateOrUpdateAnnotations"],
  ["GET", `${C}/reports/{reportId}/annotations/{annotationId}`, "getAnnotation"], ["PUT", `${C}/reports/{reportId}/annotations/{annotationId}`, "createOrUpdateAnnotation"],
  ["DELETE", `${C}/reports/{reportId}/annotations/{annotationId}`, "deleteAnnotation"], ["GET", `${C}/statuses`, "listCommitStatuses"], ["POST", `${C}/statuses/build`, "createCommitStatus"],
  ["GET", `${C}/statuses/build/{key}`, "getCommitStatus"], ["PUT", `${C}/statuses/build/{key}`, "updateCommitStatus"], ["GET", `${R}/commits`, "listCommits"],
  ["POST", `${R}/commits`, "listCommitsWithBody"], ["GET", `${R}/commits/{revision}`, "listCommitsForRevision"], ["POST", `${R}/commits/{revision}`, "listCommitsForRevisionWithBody"],
  ["GET", `${R}/components`, "listIssueComponents"], ["GET", `${R}/components/{component_id}`, "getIssueComponent"], ["GET", `${R}/default-reviewers`, "listDefaultReviewers"],
  ["GET", `${R}/default-reviewers/{target_username}`, "getDefaultReviewer"], ["PUT", `${R}/default-reviewers/{target_username}`, "addDefaultReviewer"],
  ["DELETE", `${R}/default-reviewers/{target_username}`, "removeDefaultReviewer"], ["GET", `${R}/deploy-keys`, "listDeployKeys"], ["POST", `${R}/deploy-keys`, "createDeployKey"],
  ["GET", `${R}/deploy-keys/{key_id}`, "getDeployKey"], ["PUT", `${R}/deploy-keys/{key_id}`, "updateDeployKey"], ["DELETE", `${R}/deploy-keys/{key_id}`, "deleteDeployKey"],
  ["GET", `${R}/deployments`, "getDeploymentsForRepository"], ["GET", `${R}/deployments/{deployment_uuid}`, "getDeploymentForRepository"],
  ["GET", `${R}/deployments_config/environments/{environment_uuid}/variables`, "getDeploymentVariables"],
  ["POST", `${R}/deployments_config/environments/{environment_uuid}/variables`, "createDeploymentVariable"],
  ["PUT", `${R}/deployments_config/environments/{environment_uuid}/variables/{variable_uuid}`, "updateDeploymentVariable"],
  ["DELETE", `${R}/deployments_config/environments/{environment_uuid}/variables/{variable_uuid}`, "deleteDeploymentVariable"],
  ["GET", `${R}/diff/{spec}`, "getDiff"], ["GET", `${R}/diffstat/{spec}`, "getDiffStat"], ["GET", `${R}/downloads`, "listDownloads"], ["POST", `${R}/downloads`, "uploadDownload"],
  ["GET", `${R}/downloads/{filename}`, "getDownload"], ["DELETE", `${R}/downloads/{filename}`, "deleteDownload"], ["GET", `${R}/effective-branching-model`, "getEffectiveBranchingModel"],
  ["GET", `${R}/effective-default-reviewers`, "listEffectiveDefaultReviewers"], ["GET", `${R}/environments`, "getEnvironmentsForRepository"], ["POST", `${R}/environments`, "createEnvironment"],
  ["GET", `${R}/environments/{environment_uuid}`, "getEnvironmentForRepository"], ["DELETE", `${R}/environments/{environment_uuid}`, "deleteEnvironmentForRepository"],
  ["POST", `${R}/environments/{environment_uuid}/changes`, "updateEnvironmentForRepository"], ["GET", `${R}/filehistory/{commit}/{path}`, "listFileHistory"],
  ["GET", `${R}/forks`, "listForks"], ["POST", `${R}/forks`, "createFork"], ["GET", `${R}/hooks`, "listRepositoryHooks"], ["POST", `${R}/hooks`, "createRepositoryHook"],
  ["GET", `${R}/hooks/{uid}`, "getRepositoryHook"], ["PUT", `${R}/hooks/{uid}`, "updateRepositoryHook"], ["DELETE", `${R}/hooks/{uid}`, "deleteRepositoryHook"],
  ["GET", `${R}/issues`, "listIssues"], ["POST", `${R}/issues`, "createIssue"], ["POST", `${R}/issues/export`, "exportIssues"],
];
