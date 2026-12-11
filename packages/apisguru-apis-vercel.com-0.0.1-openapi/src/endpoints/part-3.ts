/**
 * Endpoint table, shard 3 of 3.
 *
 * Row shape: `[METHOD, pathTemplate, operationId, queryParams?, hasRequestBody?]`.
 */
import type { EndpointTuple } from "../client";

export const ENDPOINTS_PART_3: readonly EndpointTuple[] = [
  ["GET", "/v5/domains", "getDomains", "limit,since,until,teamId"],
  ["POST", "/v5/domains", "createOrTransferDomain", "teamId", 1],
  ["GET", "/v5/domains/{domain}", "getDomain", "teamId"],
  ["GET", "/v5/user/tokens", "listAuthTokens"],
  ["GET", "/v5/user/tokens/{tokenId}", "getAuthToken"],
  [
    "GET",
    "/v6/deployments",
    "getDeployments",
    "app,from,limit,projectId,target,to,users,since,until,state,rollbackCandidate,teamId",
  ],
  ["GET", "/v6/deployments/{id}/files", "listDeploymentFiles", "teamId"],
  ["GET", "/v6/deployments/{id}/files/{fileId}", "getDeploymentFileContents", "teamId"],
  ["DELETE", "/v6/domains/{domain}", "deleteDomain", "teamId"],
  ["GET", "/v6/domains/{domain}/config", "getDomainConfig", "teamId"],
  ["POST", "/v7/certs", "issueCert", "teamId", 1],
  ["PUT", "/v7/certs", "uploadCert", "teamId", 1],
  ["DELETE", "/v7/certs/{id}", "removeCert", "teamId"],
  ["GET", "/v7/certs/{id}", "getCertById", "teamId"],
  ["POST", "/v8/artifacts", "artifactQuery", "teamId", 1],
  ["POST", "/v8/artifacts/events", "recordEvents", "teamId", 1],
  ["GET", "/v8/artifacts/status", "status", "teamId"],
  ["GET", "/v8/artifacts/{hash}", "downloadArtifact", "teamId"],
  ["HEAD", "/v8/artifacts/{hash}", "artifactExists", "teamId"],
  ["PUT", "/v8/artifacts/{hash}", "uploadArtifact", "teamId", 1],
  [
    "GET",
    "/v9/projects",
    "getProjects",
    "from,gitForkProtection,limit,search,repo,repoId,repoUrl,excludeRepos,edgeConfigId,edgeConfigTokenId,teamId",
  ],
  ["POST", "/v9/projects", "createProject", "teamId", 1],
  ["DELETE", "/v9/projects/{idOrName}", "deleteProject", "teamId"],
  ["GET", "/v9/projects/{idOrName}", "getProject", "teamId"],
  ["PATCH", "/v9/projects/{idOrName}", "updateProject", "teamId", 1],
  [
    "GET",
    "/v9/projects/{idOrName}/domains",
    "getProjectDomains",
    "production,gitBranch,redirects,redirect,verified,limit,since,until,order,teamId",
  ],
  ["DELETE", "/v9/projects/{idOrName}/domains/{domain}", "removeProjectDomain", "teamId"],
  ["GET", "/v9/projects/{idOrName}/domains/{domain}", "getProjectDomain", "teamId"],
  ["PATCH", "/v9/projects/{idOrName}/domains/{domain}", "updateProjectDomain", "teamId", 1],
  ["POST", "/v9/projects/{idOrName}/domains/{domain}/verify", "verifyProjectDomain", "teamId"],
  ["GET", "/v9/projects/{idOrName}/env", "filterProjectEnvs", "gitBranch,decrypt,source,teamId"],
  ["DELETE", "/v9/projects/{idOrName}/env/{id}", "removeProjectEnv", "teamId"],
  ["PATCH", "/v9/projects/{idOrName}/env/{id}", "editProjectEnv", "teamId", 1],
];
