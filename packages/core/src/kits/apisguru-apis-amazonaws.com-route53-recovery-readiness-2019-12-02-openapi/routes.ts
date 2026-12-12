/**
 * Route table of the AWS Route 53 Recovery Readiness SDK: one row per
 * OpenAPI operation, used to build the endpoint manifest and the MCP tools.
 */
import type { EndpointSpec } from "./client-core";

const ROUTES: readonly (readonly [string, string, string])[] = [
  ["POST", "/cells", "CreateCell"],
  ["GET", "/cells", "ListCells"],
  ["POST", "/crossaccountauthorizations", "CreateCrossAccountAuthorization"],
  ["GET", "/crossaccountauthorizations", "ListCrossAccountAuthorizations"],
  ["POST", "/readinesschecks", "CreateReadinessCheck"],
  ["GET", "/readinesschecks", "ListReadinessChecks"],
  ["POST", "/recoverygroups", "CreateRecoveryGroup"],
  ["GET", "/recoverygroups", "ListRecoveryGroups"],
  ["POST", "/resourcesets", "CreateResourceSet"],
  ["GET", "/resourcesets", "ListResourceSets"],
  ["DELETE", "/cells/{cellName}", "DeleteCell"],
  ["GET", "/cells/{cellName}", "GetCell"],
  ["PUT", "/cells/{cellName}", "UpdateCell"],
  ["DELETE", "/crossaccountauthorizations/{crossAccountAuthorization}", "DeleteCrossAccountAuthorization"],
  ["DELETE", "/readinesschecks/{readinessCheckName}", "DeleteReadinessCheck"],
  ["GET", "/readinesschecks/{readinessCheckName}", "GetReadinessCheck"],
  ["PUT", "/readinesschecks/{readinessCheckName}", "UpdateReadinessCheck"],
  ["DELETE", "/recoverygroups/{recoveryGroupName}", "DeleteRecoveryGroup"],
  ["GET", "/recoverygroups/{recoveryGroupName}", "GetRecoveryGroup"],
  ["PUT", "/recoverygroups/{recoveryGroupName}", "UpdateRecoveryGroup"],
  ["DELETE", "/resourcesets/{resourceSetName}", "DeleteResourceSet"],
  ["GET", "/resourcesets/{resourceSetName}", "GetResourceSet"],
  ["PUT", "/resourcesets/{resourceSetName}", "UpdateResourceSet"],
  ["GET", "/recoverygroups/{recoveryGroupName}/architectureRecommendations", "GetArchitectureRecommendations"],
  ["GET", "/cellreadiness/{cellName}", "GetCellReadinessSummary"],
  [
    "GET",
    "/readinesschecks/{readinessCheckName}/resource/{resourceIdentifier}/status",
    "GetReadinessCheckResourceStatus",
  ],
  ["GET", "/readinesschecks/{readinessCheckName}/status", "GetReadinessCheckStatus"],
  ["GET", "/recoverygroupreadiness/{recoveryGroupName}", "GetRecoveryGroupReadinessSummary"],
  ["GET", "/rules", "ListRules"],
  ["GET", "/tags/{resource-arn}", "ListTagsForResources"],
  ["POST", "/tags/{resource-arn}", "TagResource"],
  ["DELETE", "/tags/{resource-arn}#tagKeys", "UntagResource"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));
