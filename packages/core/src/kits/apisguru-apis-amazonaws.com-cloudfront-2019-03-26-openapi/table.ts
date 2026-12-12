/**
 * Endpoint table of the Amazon CloudFront API (2019-03-26).
 *
 * Every OpenAPI operation is one short row: HTTP method, documented path and
 * operation id. The SDK, the MCP server and the parity tests are all derived
 * from these rows, so the surface cannot drift between them.
 */
import type { EndpointRow, EndpointSpec } from "./types";

/** Every operation of the API, in documented order. */
export const ENDPOINTS = [
  ["POST", "/2019-03-26/origin-access-identity/cloudfront", "CreateCloudFrontOriginAccessIdentity2019_03_26"],
  ["GET", "/2019-03-26/origin-access-identity/cloudfront", "ListCloudFrontOriginAccessIdentities2019_03_26"],
  ["POST", "/2019-03-26/distribution", "CreateDistribution2019_03_26"],
  ["GET", "/2019-03-26/distribution", "ListDistributions2019_03_26"],
  ["POST", "/2019-03-26/distribution#WithTags", "CreateDistributionWithTags2019_03_26"],
  ["POST", "/2019-03-26/field-level-encryption", "CreateFieldLevelEncryptionConfig2019_03_26"],
  ["GET", "/2019-03-26/field-level-encryption", "ListFieldLevelEncryptionConfigs2019_03_26"],
  ["POST", "/2019-03-26/field-level-encryption-profile", "CreateFieldLevelEncryptionProfile2019_03_26"],
  ["GET", "/2019-03-26/field-level-encryption-profile", "ListFieldLevelEncryptionProfiles2019_03_26"],
  ["POST", "/2019-03-26/distribution/{DistributionId}/invalidation", "CreateInvalidation2019_03_26"],
  ["GET", "/2019-03-26/distribution/{DistributionId}/invalidation", "ListInvalidations2019_03_26"],
  ["POST", "/2019-03-26/public-key", "CreatePublicKey2019_03_26"],
  ["GET", "/2019-03-26/public-key", "ListPublicKeys2019_03_26"],
  ["POST", "/2019-03-26/streaming-distribution", "CreateStreamingDistribution2019_03_26"],
  ["GET", "/2019-03-26/streaming-distribution", "ListStreamingDistributions2019_03_26"],
  ["POST", "/2019-03-26/streaming-distribution#WithTags", "CreateStreamingDistributionWithTags2019_03_26"],
  ["DELETE", "/2019-03-26/origin-access-identity/cloudfront/{Id}", "DeleteCloudFrontOriginAccessIdentity2019_03_26"],
  ["GET", "/2019-03-26/origin-access-identity/cloudfront/{Id}", "GetCloudFrontOriginAccessIdentity2019_03_26"],
  ["DELETE", "/2019-03-26/distribution/{Id}", "DeleteDistribution2019_03_26"],
  ["GET", "/2019-03-26/distribution/{Id}", "GetDistribution2019_03_26"],
  ["DELETE", "/2019-03-26/field-level-encryption/{Id}", "DeleteFieldLevelEncryptionConfig2019_03_26"],
  ["GET", "/2019-03-26/field-level-encryption/{Id}", "GetFieldLevelEncryption2019_03_26"],
  ["DELETE", "/2019-03-26/field-level-encryption-profile/{Id}", "DeleteFieldLevelEncryptionProfile2019_03_26"],
  ["GET", "/2019-03-26/field-level-encryption-profile/{Id}", "GetFieldLevelEncryptionProfile2019_03_26"],
  ["DELETE", "/2019-03-26/public-key/{Id}", "DeletePublicKey2019_03_26"],
  ["GET", "/2019-03-26/public-key/{Id}", "GetPublicKey2019_03_26"],
  ["DELETE", "/2019-03-26/streaming-distribution/{Id}", "DeleteStreamingDistribution2019_03_26"],
  ["GET", "/2019-03-26/streaming-distribution/{Id}", "GetStreamingDistribution2019_03_26"],
  ["GET", "/2019-03-26/origin-access-identity/cloudfront/{Id}/config", "GetCloudFrontOriginAccessIdentityConfig2019_03_26"],
  ["PUT", "/2019-03-26/origin-access-identity/cloudfront/{Id}/config", "UpdateCloudFrontOriginAccessIdentity2019_03_26"],
  ["GET", "/2019-03-26/distribution/{Id}/config", "GetDistributionConfig2019_03_26"],
  ["PUT", "/2019-03-26/distribution/{Id}/config", "UpdateDistribution2019_03_26"],
  ["GET", "/2019-03-26/field-level-encryption/{Id}/config", "GetFieldLevelEncryptionConfig2019_03_26"],
  ["PUT", "/2019-03-26/field-level-encryption/{Id}/config", "UpdateFieldLevelEncryptionConfig2019_03_26"],
  ["GET", "/2019-03-26/field-level-encryption-profile/{Id}/config", "GetFieldLevelEncryptionProfileConfig2019_03_26"],
  ["PUT", "/2019-03-26/field-level-encryption-profile/{Id}/config", "UpdateFieldLevelEncryptionProfile2019_03_26"],
  ["GET", "/2019-03-26/distribution/{DistributionId}/invalidation/{Id}", "GetInvalidation2019_03_26"],
  ["GET", "/2019-03-26/public-key/{Id}/config", "GetPublicKeyConfig2019_03_26"],
  ["PUT", "/2019-03-26/public-key/{Id}/config", "UpdatePublicKey2019_03_26"],
  ["GET", "/2019-03-26/streaming-distribution/{Id}/config", "GetStreamingDistributionConfig2019_03_26"],
  ["PUT", "/2019-03-26/streaming-distribution/{Id}/config", "UpdateStreamingDistribution2019_03_26"],
  ["GET", "/2019-03-26/distributionsByWebACLId/{WebACLId}", "ListDistributionsByWebACLId2019_03_26"],
  ["GET", "/2019-03-26/tagging#Resource", "ListTagsForResource2019_03_26"],
  ["POST", "/2019-03-26/tagging#Operation=Tag&Resource", "TagResource2019_03_26"],
  ["POST", "/2019-03-26/tagging#Operation=Untag&Resource", "UntagResource2019_03_26"],
] as const satisfies readonly EndpointRow[];

/** Every operation id declared by the table. */
export type OperationId = (typeof ENDPOINTS)[number][2];

/** One resolved operation of the table. */
export interface OperationSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Operations indexed by operation id. */
export const OPERATIONS: ReadonlyMap<string, OperationSpec> = new Map(
  ENDPOINTS.map(([method, path, operationId]) => [operationId, { method, path, operationId }])
);

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));
