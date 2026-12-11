/**
 * Endpoint table, shard 2 of 3.
 *
 * Row shape: `[METHOD, pathTemplate, operationId, queryParams?, hasRequestBody?]`.
 */
import type { EndpointTuple } from "../client";

export const ENDPOINTS_PART_2: readonly EndpointTuple[] = [
  ["DELETE", "/v1/user", "requestDelete", "", 1],
  ["GET", "/v1/webhooks", "getWebhooks", "projectId,teamId"],
  ["POST", "/v1/webhooks", "createWebhook", "teamId", 1],
  ["DELETE", "/v1/webhooks/{id}", "deleteWebhook", "teamId"],
  ["GET", "/v1/webhooks/{id}", "getWebhook", "teamId"],
  ["POST", "/v10/projects/{idOrName}/domains", "addProjectDomain", "teamId", 1],
  ["POST", "/v10/projects/{idOrName}/env", "createProjectEnv", "upsert,teamId", 1],
  ["GET", "/v11/deployments/{deploymentId}/builds", "listDeploymentBuilds", "teamId"],
  ["PATCH", "/v12/deployments/{id}/cancel", "cancelDeployment", "teamId"],
  ["POST", "/v13/deployments", "createDeployment", "forceNew,skipAutoDetectionConfirmation,teamId", 1],
  ["GET", "/v13/deployments/{idOrUrl}", "getDeployment", "withGitRepoInfo,teamId"],
  ["DELETE", "/v13/deployments/{id}", "deleteDeployment", "url,teamId"],
  ["DELETE", "/v2/aliases/{aliasId}", "deleteAlias", "teamId"],
  [
    "GET",
    "/v2/deployments/{idOrUrl}/events",
    "getDeploymentEvents",
    "direction,follow,limit,name,since,until,statusCode,delimiter,builds,teamId",
  ],
  ["GET", "/v2/deployments/{id}/aliases", "listDeploymentAliases", "teamId"],
  ["POST", "/v2/deployments/{id}/aliases", "assignAlias", "teamId", 1],
  ["POST", "/v2/domains/{domain}/records", "createRecord", "teamId", 1],
  ["DELETE", "/v2/domains/{domain}/records/{recordId}", "removeRecord", "teamId"],
  ["POST", "/v2/files", "uploadFile", "teamId", 1],
  ["GET", "/v2/integrations/log-drains", "getIntegrationLogDrains", "teamId"],
  ["POST", "/v2/integrations/log-drains", "createLogDrain", "teamId", 1],
  ["DELETE", "/v2/secrets/{idOrName}", "deleteSecret", "teamId"],
  ["PATCH", "/v2/secrets/{name}", "renameSecret", "teamId", 1],
  ["POST", "/v2/secrets/{name}", "createSecret", "teamId", 1],
  ["GET", "/v2/teams", "getTeams", "limit,since,until"],
  ["GET", "/v2/teams/{teamId}", "getTeam", "slug"],
  ["PATCH", "/v2/teams/{teamId}", "patchTeam", "", 1],
  ["GET", "/v2/teams/{teamId}/members", "getTeamMembers", "limit,since,until,search,role,excludeProject"],
  ["GET", "/v2/user", "getAuthUser"],
  ["GET", "/v3/events", "listUserEvents", "limit,since,until,types,userId,teamId"],
  ["GET", "/v3/secrets", "getSecrets", "id,projectId,teamId"],
  ["GET", "/v3/secrets/{idOrName}", "getSecret", "decrypt,teamId"],
  ["POST", "/v3/user/tokens", "createAuthToken", "teamId", 1],
  ["DELETE", "/v3/user/tokens/{tokenId}", "deleteAuthToken"],
  ["GET", "/v4/aliases", "listAliases", "domain,from,limit,projectId,since,until,rollbackDeploymentId,teamId"],
  ["GET", "/v4/aliases/{idOrAlias}", "getAlias", "from,projectId,since,until,teamId"],
  ["POST", "/v4/domains/buy", "buyDomain", "teamId", 1],
  ["GET", "/v4/domains/price", "checkDomainPrice", "name,type,teamId"],
  ["GET", "/v4/domains/status", "checkDomainStatus", "name,teamId"],
  ["GET", "/v4/domains/{domain}/records", "getRecords", "limit,since,until,teamId"],
];
