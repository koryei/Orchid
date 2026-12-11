import type { EndpointRow } from "@factory/core/orchid";

const W = "/workspaces/{workspace}";
const P = `${W}/projects/{project_key}`;
const U = "/users/{selected_user}";

/** Endpoints 260-305 of the Bitbucket Cloud manifest. */
export const PART_4: readonly EndpointRow[] = [
  ["GET", U, "getUser"], ["GET", `${U}/pipelines_config/variables`, "getPipelineVariablesForUser"], ["POST", `${U}/pipelines_config/variables`, "createPipelineVariableForUser"],
  ["GET", `${U}/pipelines_config/variables/{variable_uuid}`, "getPipelineVariableForUser"], ["PUT", `${U}/pipelines_config/variables/{variable_uuid}`, "updatePipelineVariableForUser"],
  ["DELETE", `${U}/pipelines_config/variables/{variable_uuid}`, "deletePipelineVariableForUser"],
  ["GET", `${U}/properties/{app_key}/{property_name}`, "retrieveUserHostedPropertyValue"], ["PUT", `${U}/properties/{app_key}/{property_name}`, "updateUserHostedPropertyValue"],
  ["DELETE", `${U}/properties/{app_key}/{property_name}`, "deleteUserHostedPropertyValue"], ["GET", `${U}/search/code`, "searchAccount"], ["GET", `${U}/ssh-keys`, "listSshKeys"],
  ["POST", `${U}/ssh-keys`, "createSshKey"], ["GET", `${U}/ssh-keys/{key_id}`, "getSshKey"], ["PUT", `${U}/ssh-keys/{key_id}`, "updateSshKey"], ["DELETE", `${U}/ssh-keys/{key_id}`, "deleteSshKey"],
  ["GET", "/workspaces", "listWorkspaces"], ["GET", W, "getWorkspace"], ["GET", `${W}/hooks`, "listWorkspaceHooks"], ["POST", `${W}/hooks`, "createWorkspaceHook"],
  ["GET", `${W}/hooks/{uid}`, "getWorkspaceHook"], ["PUT", `${W}/hooks/{uid}`, "updateWorkspaceHook"], ["DELETE", `${W}/hooks/{uid}`, "deleteWorkspaceHook"],
  ["GET", `${W}/members`, "listWorkspaceMembers"], ["GET", `${W}/members/{member}`, "getWorkspaceMember"], ["GET", `${W}/permissions`, "listWorkspacePermissions"],
  ["GET", `${W}/permissions/repositories`, "listWorkspaceRepositoryPermissions"], ["GET", `${W}/permissions/repositories/{repo_slug}`, "getWorkspaceRepositoryPermission"],
  ["GET", `${W}/pipelines-config/identity/oidc/.well-known/openid-configuration`, "getOIDCConfiguration"], ["GET", `${W}/pipelines-config/identity/oidc/keys.json`, "getOIDCKeys"],
  ["GET", `${W}/pipelines-config/variables`, "getPipelineVariablesForWorkspace"], ["POST", `${W}/pipelines-config/variables`, "createPipelineVariableForWorkspace"],
  ["GET", `${W}/pipelines-config/variables/{variable_uuid}`, "getPipelineVariableForWorkspace"], ["PUT", `${W}/pipelines-config/variables/{variable_uuid}`, "updatePipelineVariableForWorkspace"],
  ["DELETE", `${W}/pipelines-config/variables/{variable_uuid}`, "deletePipelineVariableForWorkspace"], ["GET", `${W}/projects`, "listProjects"], ["POST", `${W}/projects`, "createProject"],
  ["GET", P, "getProject"], ["PUT", P, "updateProject"], ["DELETE", P, "deleteProject"], ["GET", `${P}/branching-model`, "getProjectBranchingModel"],
  ["GET", `${P}/branching-model/settings`, "getProjectBranchingModelSettings"], ["PUT", `${P}/branching-model/settings`, "updateProjectBranchingModelSettings"],
  ["GET", `${P}/default-reviewers`, "listProjectDefaultReviewers"], ["GET", `${P}/default-reviewers/{selected_user}`, "getProjectDefaultReviewer"],
  ["PUT", `${P}/default-reviewers/{selected_user}`, "addProjectDefaultReviewer"], ["DELETE", `${P}/default-reviewers/{selected_user}`, "removeProjectDefaultReviewer"],
  ["GET", `${P}/deploy-keys`, "listProjectDeployKeys"], ["POST", `${P}/deploy-keys`, "createProjectDeployKey"], ["GET", `${P}/deploy-keys/{key_id}`, "getProjectDeployKey"],
  ["DELETE", `${P}/deploy-keys/{key_id}`, "deleteProjectDeployKey"], ["GET", `${W}/search/code`, "searchWorkspace"],
];
