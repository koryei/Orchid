import type { EndpointRow } from "@factory/core/orchid";

const R = "/repositories/{workspace}/{repo_slug}";
const S = "/snippets/{workspace}/{encoded_id}";

/** Endpoints 204-259 of the Bitbucket Cloud manifest. */
export const PART_3: readonly EndpointRow[] = [
  ["GET", `${R}/pullrequests/{pullrequest_id}/properties/{app_key}/{property_name}`, "getPullRequestHostedPropertyValue"],
  ["PUT", `${R}/pullrequests/{pullrequest_id}/properties/{app_key}/{property_name}`, "updatePullRequestHostedPropertyValue"],
  ["DELETE", `${R}/pullrequests/{pullrequest_id}/properties/{app_key}/{property_name}`, "deletePullRequestHostedPropertyValue"],
  ["GET", `${R}/refs`, "listRefs"], ["GET", `${R}/refs/branches`, "listBranches"], ["POST", `${R}/refs/branches`, "createBranch"], ["GET", `${R}/refs/branches/{name}`, "getBranch"],
  ["DELETE", `${R}/refs/branches/{name}`, "deleteBranch"], ["GET", `${R}/refs/tags`, "listTags"], ["POST", `${R}/refs/tags`, "createTag"], ["GET", `${R}/refs/tags/{name}`, "getTag"],
  ["DELETE", `${R}/refs/tags/{name}`, "deleteTag"], ["GET", `${R}/src`, "getSource"], ["POST", `${R}/src`, "createSourceCommit"], ["GET", `${R}/src/{commit}/{path}`, "getSourceFile"],
  ["GET", `${R}/versions`, "listIssueVersions"], ["GET", `${R}/versions/{version_id}`, "getIssueVersion"], ["GET", `${R}/watchers`, "listRepositoryWatchers"],
  ["GET", "/snippets", "listSnippets"], ["POST", "/snippets", "createSnippet"], ["GET", "/snippets/{workspace}", "listWorkspaceSnippets"], ["POST", "/snippets/{workspace}", "createWorkspaceSnippet"],
  ["GET", S, "getSnippet"], ["PUT", S, "updateSnippet"], ["DELETE", S, "deleteSnippet"], ["GET", `${S}/comments`, "listSnippetComments"], ["POST", `${S}/comments`, "createSnippetComment"],
  ["GET", `${S}/comments/{comment_id}`, "getSnippetComment"], ["PUT", `${S}/comments/{comment_id}`, "updateSnippetComment"], ["DELETE", `${S}/comments/{comment_id}`, "deleteSnippetComment"],
  ["GET", `${S}/commits`, "listSnippetCommits"], ["GET", `${S}/commits/{revision}`, "getSnippetCommit"], ["GET", `${S}/files/{path}`, "getSnippetFile"], ["GET", `${S}/watch`, "getSnippetWatch"],
  ["PUT", `${S}/watch`, "watchSnippet"], ["DELETE", `${S}/watch`, "unwatchSnippet"], ["GET", `${S}/watchers`, "listSnippetWatchers"], ["GET", `${S}/{node_id}`, "getSnippetNode"],
  ["PUT", `${S}/{node_id}`, "updateSnippetNode"], ["DELETE", `${S}/{node_id}`, "deleteSnippetNode"], ["GET", `${S}/{node_id}/files/{path}`, "getSnippetNodeFile"],
  ["GET", `${S}/{revision}/diff`, "getSnippetDiff"], ["GET", `${S}/{revision}/patch`, "getSnippetPatch"],
  ["GET", "/teams/{username}/pipelines_config/variables", "getPipelineVariablesForTeam"], ["POST", "/teams/{username}/pipelines_config/variables", "createPipelineVariableForTeam"],
  ["GET", "/teams/{username}/pipelines_config/variables/{variable_uuid}", "getPipelineVariableForTeam"],
  ["PUT", "/teams/{username}/pipelines_config/variables/{variable_uuid}", "updatePipelineVariableForTeam"],
  ["DELETE", "/teams/{username}/pipelines_config/variables/{variable_uuid}", "deletePipelineVariableForTeam"], ["GET", "/teams/{username}/search/code", "searchTeam"],
  ["GET", "/user", "getCurrentUser"], ["GET", "/user/emails", "listEmailAddresses"], ["GET", "/user/emails/{email}", "getEmailAddress"],
  ["GET", "/user/permissions/repositories", "listUserRepositoryPermissions"], ["GET", "/user/permissions/workspaces", "listUserWorkspacePermissions"],
];
