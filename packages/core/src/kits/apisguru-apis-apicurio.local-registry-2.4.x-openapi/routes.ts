import type { EndpointSpec } from "./types";

/** One row of the operation table: method, path template, operation id. */
export type RouteRow = readonly [method: string, path: string, operationId: string];

// Shared path prefixes: every route is composed from these so each literal
// appears exactly once in the bundle.
const ADMIN = "/admin";
const CFG = `${ADMIN}/config/properties/{propertyName}`;
const LOG = `${ADMIN}/loggers/{logger}`;
const ROLE = `${ADMIN}/roleMappings/{principalId}`;
const RULE = `${ADMIN}/rules/{rule}`;
const GROUP = "/groups/{groupId}";
const ART = `${GROUP}/artifacts/{artifactId}`;
const RULES = `${ART}/rules`;
const ART_RULE = `${RULES}/{rule}`;
const VERSIONS = `${ART}/versions`;
const VERSION = `${VERSIONS}/{version}`;
const VERSION_META = `${VERSION}/meta`;
const HASH = "/ids/contentHashes/{contentHash}";
const CID = "/ids/contentIds/{contentId}";
const GID = "/ids/globalIds/{globalId}";
const SEARCH = "/search/artifacts";

/** Every operation of the Registry v2 OpenAPI document, in document order. */
export const ROUTES: readonly RouteRow[] = [
  ["GET", `${ADMIN}/artifactTypes`, "listArtifactTypes"],
  ["GET", `${ADMIN}/config/properties`, "listConfigProperties"],
  ["DELETE", CFG, "resetConfigProperty"],
  ["GET", CFG, "getConfigProperty"],
  ["PUT", CFG, "updateConfigProperty"],
  ["GET", `${ADMIN}/export`, "exportData"],
  ["POST", `${ADMIN}/import`, "importData"],
  ["GET", `${ADMIN}/loggers`, "listLogConfigurations"],
  ["DELETE", LOG, "removeLogConfiguration"],
  ["GET", LOG, "getLogConfiguration"],
  ["PUT", LOG, "setLogConfiguration"],
  ["GET", `${ADMIN}/roleMappings`, "listRoleMappings"],
  ["POST", `${ADMIN}/roleMappings`, "createRoleMapping"],
  ["DELETE", ROLE, "deleteRoleMapping"],
  ["GET", ROLE, "getRoleMapping"],
  ["PUT", ROLE, "updateRoleMapping"],
  ["DELETE", `${ADMIN}/rules`, "deleteAllGlobalRules"],
  ["GET", `${ADMIN}/rules`, "listGlobalRules"],
  ["POST", `${ADMIN}/rules`, "createGlobalRule"],
  ["DELETE", RULE, "deleteGlobalRule"],
  ["GET", RULE, "getGlobalRuleConfig"],
  ["PUT", RULE, "updateGlobalRuleConfig"],
  ["GET", "/groups", "listGroups"],
  ["POST", "/groups", "createGroup"],
  ["DELETE", GROUP, "deleteGroupById"],
  ["GET", GROUP, "getGroupById"],
  ["DELETE", `${GROUP}/artifacts`, "deleteArtifactsInGroup"],
  ["GET", `${GROUP}/artifacts`, "listArtifactsInGroup"],
  ["POST", `${GROUP}/artifacts`, "createArtifact"],
  ["DELETE", ART, "deleteArtifact"],
  ["GET", ART, "getLatestArtifact"],
  ["PUT", ART, "updateArtifact"],
  ["GET", `${ART}/meta`, "getArtifactMetaData"],
  ["POST", `${ART}/meta`, "getArtifactVersionMetaDataByContent"],
  ["PUT", `${ART}/meta`, "updateArtifactMetaData"],
  ["GET", `${ART}/owner`, "getArtifactOwner"],
  ["PUT", `${ART}/owner`, "updateArtifactOwner"],
  ["DELETE", RULES, "deleteArtifactRules"],
  ["GET", RULES, "listArtifactRules"],
  ["POST", RULES, "createArtifactRule"],
  ["DELETE", ART_RULE, "deleteArtifactRule"],
  ["GET", ART_RULE, "getArtifactRuleConfig"],
  ["PUT", ART_RULE, "updateArtifactRuleConfig"],
  ["PUT", `${ART}/state`, "updateArtifactState"],
  ["PUT", `${ART}/test`, "testUpdateArtifact"],
  ["GET", VERSIONS, "listArtifactVersions"],
  ["POST", VERSIONS, "createArtifactVersion"],
  ["DELETE", VERSION, "deleteArtifactVersion"],
  ["GET", VERSION, "getArtifactVersion"],
  ["DELETE", VERSION_META, "deleteArtifactVersionMetaData"],
  ["GET", VERSION_META, "getArtifactVersionMetaData"],
  ["PUT", VERSION_META, "updateArtifactVersionMetaData"],
  ["GET", `${VERSION}/references`, "getArtifactVersionReferences"],
  ["PUT", `${VERSION}/state`, "updateArtifactVersionState"],
  ["GET", `${HASH}/`, "getContentByHash"],
  ["GET", `${HASH}/references`, "referencesByContentHash"],
  ["GET", `${CID}/`, "getContentById"],
  ["GET", `${CID}/references`, "referencesByContentId"],
  ["GET", GID, "getContentByGlobalId"],
  ["GET", `${GID}/references`, "referencesByGlobalId"],
  ["GET", SEARCH, "searchArtifacts"],
  ["POST", SEARCH, "searchArtifactsByContent"],
  ["GET", "/system/info", "getSystemInfo"],
  ["GET", "/system/limits", "getResourceLimits"],
  ["GET", "/users/me", "getCurrentUserInfo"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));
