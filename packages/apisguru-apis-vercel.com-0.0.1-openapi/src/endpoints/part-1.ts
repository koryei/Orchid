/**
 * Endpoint table, shard 1 of 3.
 *
 * Row shape: `[METHOD, pathTemplate, operationId, queryParams?, hasRequestBody?]`.
 * Path template parameters are derived from the `{name}` segments of the path.
 */
import type { EndpointTuple } from "../client";

export const ENDPOINTS_PART_1: readonly EndpointTuple[] = [
  ["POST", "/registration", "emailLogin", "", 1],
  ["GET", "/registration/verify", "verifyToken", "email,token,tokenName,ssoUserId"],
  ["GET", "/v1/deployments/{deploymentId}/checks", "getAllChecks", "teamId"],
  ["POST", "/v1/deployments/{deploymentId}/checks", "createCheck", "teamId", 1],
  ["GET", "/v1/deployments/{deploymentId}/checks/{checkId}", "getCheck", "teamId"],
  ["PATCH", "/v1/deployments/{deploymentId}/checks/{checkId}", "updateCheck", "teamId", 1],
  ["POST", "/v1/deployments/{deploymentId}/checks/{checkId}/rerequest", "rerequestCheck", "teamId"],
  ["PATCH", "/v1/domains/records/{recordId}", "updateRecord", "teamId", 1],
  ["GET", "/v1/edge-config", "getEdgeConfigs", "teamId"],
  ["POST", "/v1/edge-config", "createEdgeConfig", "teamId", 1],
  ["DELETE", "/v1/edge-config/{edgeConfigId}", "deleteEdgeConfig", "teamId"],
  ["GET", "/v1/edge-config/{edgeConfigId}", "getEdgeConfig", "teamId"],
  ["PUT", "/v1/edge-config/{edgeConfigId}", "updateEdgeConfig", "teamId", 1],
  ["GET", "/v1/edge-config/{edgeConfigId}/item/{edgeConfigItemKey}", "getEdgeConfigItem", "teamId"],
  ["GET", "/v1/edge-config/{edgeConfigId}/items", "getEdgeConfigItems", "teamId"],
  ["PATCH", "/v1/edge-config/{edgeConfigId}/items", "patchtEdgeConfigItems", "teamId", 1],
  ["POST", "/v1/edge-config/{edgeConfigId}/token", "createEdgeConfigToken", "teamId", 1],
  ["GET", "/v1/edge-config/{edgeConfigId}/token/{token}", "getEdgeConfigToken", "teamId"],
  ["DELETE", "/v1/edge-config/{edgeConfigId}/tokens", "deleteEdgeConfigTokens", "teamId", 1],
  ["GET", "/v1/edge-config/{edgeConfigId}/tokens", "getEdgeConfigTokens", "teamId"],
  ["DELETE", "/v1/integrations/configuration/{id}", "deleteConfiguration", "teamId"],
  ["GET", "/v1/integrations/configuration/{id}", "getConfiguration", "teamId"],
  ["GET", "/v1/integrations/configurations", "getConfigurations", "view,teamId"],
  ["GET", "/v1/integrations/git-namespaces", "gitNamespaces", "provider,teamId"],
  ["DELETE", "/v1/integrations/log-drains/{id}", "deleteIntegrationLogDrain", "teamId"],
  ["GET", "/v1/integrations/search-repo", "searchRepo", "query,namespaceId,provider,installationId,teamId"],
  ["GET", "/v1/log-drains", "getConfigurableLogDrains", "projectId,teamId"],
  ["POST", "/v1/log-drains", "createConfigurableLogDrain", "teamId", 1],
  ["DELETE", "/v1/log-drains/{id}", "deleteConfigurableLogDrain", "teamId"],
  ["GET", "/v1/log-drains/{id}", "getConfigurableLogDrain", "teamId"],
  ["GET", "/v1/projects/{idOrName}/env/{id}", "getProjectEnv", "teamId"],
  ["POST", "/v1/teams", "createTeam", "", 1],
  ["DELETE", "/v1/teams/{teamId}", "deleteTeam", "", 1],
  ["DELETE", "/v1/teams/{teamId}/invites/{inviteId}", "deleteTeamInviteCode"],
  ["POST", "/v1/teams/{teamId}/members", "inviteUserToTeam", "", 1],
  ["POST", "/v1/teams/{teamId}/members/teams/join", "joinTeam", "", 1],
  ["DELETE", "/v1/teams/{teamId}/members/{uid}", "removeTeamMember"],
  ["PATCH", "/v1/teams/{teamId}/members/{uid}", "updateTeamMember", "", 1],
  ["POST", "/v1/teams/{teamId}/request", "requestAccessToTeam", "", 1],
  ["GET", "/v1/teams/{teamId}/request/{userId}", "getTeamAccessRequest"],
];
