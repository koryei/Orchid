/**
 * Zero-dependency TypeScript SDK for the Amazon CloudFront API (2020-05-31).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is described by one entry of
 * {@link SDK_OPERATIONS}, which carries its REST path template, its declared
 * parameters and whether it takes a request body.
 *
 * Hardening: paths are pinned to the configured origin, path parameters are
 * traversal-checked, headers are CRLF-checked and host-override-checked, JSON
 * payloads are scanned for prototype-pollution keys and unbounded nesting,
 * response bodies are size capped, and error messages are redacted.
 * Concurrent token refreshes are single-flighted so a burst of requests never
 * races on the refresh endpoint.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** One entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Where a declared OpenAPI parameter is carried. */
export type ParamLocation = "path" | "query" | "header";

/** One declared OpenAPI parameter of an operation. */
export interface ParamSpec {
  readonly name: string;
  readonly in: ParamLocation;
  readonly required: boolean;
}

/** Full description of one OpenAPI operation. */
export interface OperationSpec extends EndpointSpec {
  readonly params: readonly ParamSpec[];
  readonly hasBody: boolean;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Supplies and refreshes the bearer token used for authorization. */
export interface TokenProvider {
  /** Returns the currently cached token, or undefined when none is cached. */
  getToken(): string | undefined;
  /** Fetches a fresh token. Never called concurrently by one client. */
  refresh(): Promise<string>;
}

/** Configuration for {@link CloudFrontClient}. */
export interface CloudFrontClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  maxBodyBytes?: number;
  tokenProvider?: TokenProvider;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CloudFrontApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly operationId: string;

  constructor(message: string, status: number, body: unknown, operationId = "") {
    super(redactSecrets(message));
    this.name = "CloudFrontApiError";
    this.status = status;
    this.body = body;
    this.operationId = operationId;
  }
}

export const DEFAULT_BASE_URL = "https://cloudfront.amazonaws.com";
export const API_VERSION = "2020-05-31";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Values supplied for an operation's declared parameters. */
export type ParamValues = Record<string, string | number | boolean | undefined>;

/**
 * Every (method, path) pair exposed by this SDK.
 *
 * Path templates use `{Name}` placeholders that mirror the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "PUT", path: "/2020-05-31/distribution/{TargetDistributionId}/associate-alias#Alias", operationId: "AssociateAlias2020_05_31" },
  { method: "POST", path: "/2020-05-31/distribution/{PrimaryDistributionId}/copy", operationId: "CopyDistribution2020_05_31" },
  { method: "GET", path: "/2020-05-31/cache-policy", operationId: "ListCachePolicies2020_05_31" },
  { method: "POST", path: "/2020-05-31/cache-policy", operationId: "CreateCachePolicy2020_05_31" },
  { method: "GET", path: "/2020-05-31/origin-access-identity/cloudfront", operationId: "ListCloudFrontOriginAccessIdentities2020_05_31" },
  { method: "POST", path: "/2020-05-31/origin-access-identity/cloudfront", operationId: "CreateCloudFrontOriginAccessIdentity2020_05_31" },
  { method: "GET", path: "/2020-05-31/continuous-deployment-policy", operationId: "ListContinuousDeploymentPolicies2020_05_31" },
  { method: "POST", path: "/2020-05-31/continuous-deployment-policy", operationId: "CreateContinuousDeploymentPolicy2020_05_31" },
  { method: "GET", path: "/2020-05-31/distribution", operationId: "ListDistributions2020_05_31" },
  { method: "POST", path: "/2020-05-31/distribution", operationId: "CreateDistribution2020_05_31" },
  { method: "POST", path: "/2020-05-31/distribution#WithTags", operationId: "CreateDistributionWithTags2020_05_31" },
  { method: "GET", path: "/2020-05-31/field-level-encryption", operationId: "ListFieldLevelEncryptionConfigs2020_05_31" },
  { method: "POST", path: "/2020-05-31/field-level-encryption", operationId: "CreateFieldLevelEncryptionConfig2020_05_31" },
  { method: "GET", path: "/2020-05-31/field-level-encryption-profile", operationId: "ListFieldLevelEncryptionProfiles2020_05_31" },
  { method: "POST", path: "/2020-05-31/field-level-encryption-profile", operationId: "CreateFieldLevelEncryptionProfile2020_05_31" },
  { method: "GET", path: "/2020-05-31/function", operationId: "ListFunctions2020_05_31" },
  { method: "POST", path: "/2020-05-31/function", operationId: "CreateFunction2020_05_31" },
  { method: "GET", path: "/2020-05-31/distribution/{DistributionId}/invalidation", operationId: "ListInvalidations2020_05_31" },
  { method: "POST", path: "/2020-05-31/distribution/{DistributionId}/invalidation", operationId: "CreateInvalidation2020_05_31" },
  { method: "GET", path: "/2020-05-31/key-group", operationId: "ListKeyGroups2020_05_31" },
  { method: "POST", path: "/2020-05-31/key-group", operationId: "CreateKeyGroup2020_05_31" },
  { method: "GET", path: "/2020-05-31/distributions/{DistributionId}/monitoring-subscription/", operationId: "GetMonitoringSubscription2020_05_31" },
  { method: "POST", path: "/2020-05-31/distributions/{DistributionId}/monitoring-subscription/", operationId: "CreateMonitoringSubscription2020_05_31" },
  { method: "DELETE", path: "/2020-05-31/distributions/{DistributionId}/monitoring-subscription/", operationId: "DeleteMonitoringSubscription2020_05_31" },
  { method: "GET", path: "/2020-05-31/origin-access-control", operationId: "ListOriginAccessControls2020_05_31" },
  { method: "POST", path: "/2020-05-31/origin-access-control", operationId: "CreateOriginAccessControl2020_05_31" },
  { method: "GET", path: "/2020-05-31/origin-request-policy", operationId: "ListOriginRequestPolicies2020_05_31" },
  { method: "POST", path: "/2020-05-31/origin-request-policy", operationId: "CreateOriginRequestPolicy2020_05_31" },
  { method: "GET", path: "/2020-05-31/public-key", operationId: "ListPublicKeys2020_05_31" },
  { method: "POST", path: "/2020-05-31/public-key", operationId: "CreatePublicKey2020_05_31" },
  { method: "GET", path: "/2020-05-31/realtime-log-config", operationId: "ListRealtimeLogConfigs2020_05_31" },
  { method: "POST", path: "/2020-05-31/realtime-log-config", operationId: "CreateRealtimeLogConfig2020_05_31" },
  { method: "GET", path: "/2020-05-31/response-headers-policy", operationId: "ListResponseHeadersPolicies2020_05_31" },
  { method: "POST", path: "/2020-05-31/response-headers-policy", operationId: "CreateResponseHeadersPolicy2020_05_31" },
  { method: "GET", path: "/2020-05-31/streaming-distribution", operationId: "ListStreamingDistributions2020_05_31" },
  { method: "POST", path: "/2020-05-31/streaming-distribution", operationId: "CreateStreamingDistribution2020_05_31" },
  { method: "POST", path: "/2020-05-31/streaming-distribution#WithTags", operationId: "CreateStreamingDistributionWithTags2020_05_31" },
  { method: "GET", path: "/2020-05-31/cache-policy/{Id}", operationId: "GetCachePolicy2020_05_31" },
  { method: "PUT", path: "/2020-05-31/cache-policy/{Id}", operationId: "UpdateCachePolicy2020_05_31" },
  { method: "DELETE", path: "/2020-05-31/cache-policy/{Id}", operationId: "DeleteCachePolicy2020_05_31" },
  { method: "GET", path: "/2020-05-31/origin-access-identity/cloudfront/{Id}", operationId: "GetCloudFrontOriginAccessIdentity2020_05_31" },
  { method: "DELETE", path: "/2020-05-31/origin-access-identity/cloudfront/{Id}", operationId: "DeleteCloudFrontOriginAccessIdentity2020_05_31" },
  { method: "GET", path: "/2020-05-31/continuous-deployment-policy/{Id}", operationId: "GetContinuousDeploymentPolicy2020_05_31" },
  { method: "PUT", path: "/2020-05-31/continuous-deployment-policy/{Id}", operationId: "UpdateContinuousDeploymentPolicy2020_05_31" },
  { method: "DELETE", path: "/2020-05-31/continuous-deployment-policy/{Id}", operationId: "DeleteContinuousDeploymentPolicy2020_05_31" },
  { method: "GET", path: "/2020-05-31/distribution/{Id}", operationId: "GetDistribution2020_05_31" },
  { method: "DELETE", path: "/2020-05-31/distribution/{Id}", operationId: "DeleteDistribution2020_05_31" },
  { method: "GET", path: "/2020-05-31/field-level-encryption/{Id}", operationId: "GetFieldLevelEncryption2020_05_31" },
  { method: "DELETE", path: "/2020-05-31/field-level-encryption/{Id}", operationId: "DeleteFieldLevelEncryptionConfig2020_05_31" },
  { method: "GET", path: "/2020-05-31/field-level-encryption-profile/{Id}", operationId: "GetFieldLevelEncryptionProfile2020_05_31" },
  { method: "DELETE", path: "/2020-05-31/field-level-encryption-profile/{Id}", operationId: "DeleteFieldLevelEncryptionProfile2020_05_31" },
  { method: "PUT", path: "/2020-05-31/function/{Name}#If-Match", operationId: "UpdateFunction2020_05_31" },
  { method: "DELETE", path: "/2020-05-31/function/{Name}#If-Match", operationId: "DeleteFunction2020_05_31" },
  { method: "GET", path: "/2020-05-31/key-group/{Id}", operationId: "GetKeyGroup2020_05_31" },
  { method: "PUT", path: "/2020-05-31/key-group/{Id}", operationId: "UpdateKeyGroup2020_05_31" },
  { method: "DELETE", path: "/2020-05-31/key-group/{Id}", operationId: "DeleteKeyGroup2020_05_31" },
  { method: "GET", path: "/2020-05-31/origin-access-control/{Id}", operationId: "GetOriginAccessControl2020_05_31" },
  { method: "DELETE", path: "/2020-05-31/origin-access-control/{Id}", operationId: "DeleteOriginAccessControl2020_05_31" },
  { method: "GET", path: "/2020-05-31/origin-request-policy/{Id}", operationId: "GetOriginRequestPolicy2020_05_31" },
  { method: "PUT", path: "/2020-05-31/origin-request-policy/{Id}", operationId: "UpdateOriginRequestPolicy2020_05_31" },
  { method: "DELETE", path: "/2020-05-31/origin-request-policy/{Id}", operationId: "DeleteOriginRequestPolicy2020_05_31" },
  { method: "GET", path: "/2020-05-31/public-key/{Id}", operationId: "GetPublicKey2020_05_31" },
  { method: "DELETE", path: "/2020-05-31/public-key/{Id}", operationId: "DeletePublicKey2020_05_31" },
  { method: "POST", path: "/2020-05-31/delete-realtime-log-config/", operationId: "DeleteRealtimeLogConfig2020_05_31" },
  { method: "GET", path: "/2020-05-31/response-headers-policy/{Id}", operationId: "GetResponseHeadersPolicy2020_05_31" },
  { method: "PUT", path: "/2020-05-31/response-headers-policy/{Id}", operationId: "UpdateResponseHeadersPolicy2020_05_31" },
  { method: "DELETE", path: "/2020-05-31/response-headers-policy/{Id}", operationId: "DeleteResponseHeadersPolicy2020_05_31" },
  { method: "GET", path: "/2020-05-31/streaming-distribution/{Id}", operationId: "GetStreamingDistribution2020_05_31" },
  { method: "DELETE", path: "/2020-05-31/streaming-distribution/{Id}", operationId: "DeleteStreamingDistribution2020_05_31" },
  { method: "GET", path: "/2020-05-31/function/{Name}/describe", operationId: "DescribeFunction2020_05_31" },
  { method: "GET", path: "/2020-05-31/cache-policy/{Id}/config", operationId: "GetCachePolicyConfig2020_05_31" },
  { method: "GET", path: "/2020-05-31/origin-access-identity/cloudfront/{Id}/config", operationId: "GetCloudFrontOriginAccessIdentityConfig2020_05_31" },
  { method: "PUT", path: "/2020-05-31/origin-access-identity/cloudfront/{Id}/config", operationId: "UpdateCloudFrontOriginAccessIdentity2020_05_31" },
  { method: "GET", path: "/2020-05-31/continuous-deployment-policy/{Id}/config", operationId: "GetContinuousDeploymentPolicyConfig2020_05_31" },
  { method: "GET", path: "/2020-05-31/distribution/{Id}/config", operationId: "GetDistributionConfig2020_05_31" },
  { method: "PUT", path: "/2020-05-31/distribution/{Id}/config", operationId: "UpdateDistribution2020_05_31" },
  { method: "GET", path: "/2020-05-31/field-level-encryption/{Id}/config", operationId: "GetFieldLevelEncryptionConfig2020_05_31" },
  { method: "PUT", path: "/2020-05-31/field-level-encryption/{Id}/config", operationId: "UpdateFieldLevelEncryptionConfig2020_05_31" },
  { method: "GET", path: "/2020-05-31/field-level-encryption-profile/{Id}/config", operationId: "GetFieldLevelEncryptionProfileConfig2020_05_31" },
  { method: "PUT", path: "/2020-05-31/field-level-encryption-profile/{Id}/config", operationId: "UpdateFieldLevelEncryptionProfile2020_05_31" },
  { method: "GET", path: "/2020-05-31/function/{Name}", operationId: "GetFunction2020_05_31" },
  { method: "GET", path: "/2020-05-31/distribution/{DistributionId}/invalidation/{Id}", operationId: "GetInvalidation2020_05_31" },
  { method: "GET", path: "/2020-05-31/key-group/{Id}/config", operationId: "GetKeyGroupConfig2020_05_31" },
  { method: "GET", path: "/2020-05-31/origin-access-control/{Id}/config", operationId: "GetOriginAccessControlConfig2020_05_31" },
  { method: "PUT", path: "/2020-05-31/origin-access-control/{Id}/config", operationId: "UpdateOriginAccessControl2020_05_31" },
  { method: "GET", path: "/2020-05-31/origin-request-policy/{Id}/config", operationId: "GetOriginRequestPolicyConfig2020_05_31" },
  { method: "GET", path: "/2020-05-31/public-key/{Id}/config", operationId: "GetPublicKeyConfig2020_05_31" },
  { method: "PUT", path: "/2020-05-31/public-key/{Id}/config", operationId: "UpdatePublicKey2020_05_31" },
  { method: "POST", path: "/2020-05-31/get-realtime-log-config/", operationId: "GetRealtimeLogConfig2020_05_31" },
  { method: "GET", path: "/2020-05-31/response-headers-policy/{Id}/config", operationId: "GetResponseHeadersPolicyConfig2020_05_31" },
  { method: "GET", path: "/2020-05-31/streaming-distribution/{Id}/config", operationId: "GetStreamingDistributionConfig2020_05_31" },
  { method: "PUT", path: "/2020-05-31/streaming-distribution/{Id}/config", operationId: "UpdateStreamingDistribution2020_05_31" },
  { method: "GET", path: "/2020-05-31/conflicting-alias#DistributionId&Alias", operationId: "ListConflictingAliases2020_05_31" },
  { method: "GET", path: "/2020-05-31/distributionsByCachePolicyId/{CachePolicyId}", operationId: "ListDistributionsByCachePolicyId2020_05_31" },
  { method: "GET", path: "/2020-05-31/distributionsByKeyGroupId/{KeyGroupId}", operationId: "ListDistributionsByKeyGroup2020_05_31" },
  { method: "GET", path: "/2020-05-31/distributionsByOriginRequestPolicyId/{OriginRequestPolicyId}", operationId: "ListDistributionsByOriginRequestPolicyId2020_05_31" },
  { method: "POST", path: "/2020-05-31/distributionsByRealtimeLogConfig/", operationId: "ListDistributionsByRealtimeLogConfig2020_05_31" },
  { method: "GET", path: "/2020-05-31/distributionsByResponseHeadersPolicyId/{ResponseHeadersPolicyId}", operationId: "ListDistributionsByResponseHeadersPolicyId2020_05_31" },
  { method: "GET", path: "/2020-05-31/distributionsByWebACLId/{WebACLId}", operationId: "ListDistributionsByWebACLId2020_05_31" },
  { method: "GET", path: "/2020-05-31/tagging#Resource", operationId: "ListTagsForResource2020_05_31" },
  { method: "POST", path: "/2020-05-31/function/{Name}/publish#If-Match", operationId: "PublishFunction2020_05_31" },
  { method: "POST", path: "/2020-05-31/tagging#Operation=Tag&Resource", operationId: "TagResource2020_05_31" },
  { method: "POST", path: "/2020-05-31/function/{Name}/test#If-Match", operationId: "TestFunction2020_05_31" },
  { method: "POST", path: "/2020-05-31/tagging#Operation=Untag&Resource", operationId: "UntagResource2020_05_31" },
  { method: "PUT", path: "/2020-05-31/distribution/{Id}/promote-staging-config", operationId: "UpdateDistributionWithStagingConfig2020_05_31" },
  { method: "PUT", path: "/2020-05-31/realtime-log-config/", operationId: "UpdateRealtimeLogConfig2020_05_31" },
];

const pathParam = (name: string): ParamSpec => ({ name, in: "path", required: true });
const headerParam = (name: string, required: boolean): ParamSpec => ({ name, in: "header", required });
const queryParam = (name: string, required = false): ParamSpec => ({ name, in: "query", required });
const MARKER: readonly ParamSpec[] = [queryParam("Marker"), queryParam("MaxItems")];
const IF_MATCH = headerParam("If-Match", false);

/**
 * The full operation table: endpoints plus declared parameters and body usage.
 *
 * It is the single source of truth for the SDK dispatcher and the MCP server.
 */
export const SDK_OPERATIONS: readonly OperationSpec[] = [
  { method: "PUT", path: "/2020-05-31/distribution/{TargetDistributionId}/associate-alias#Alias", operationId: "AssociateAlias2020_05_31", params: [pathParam("TargetDistributionId"), queryParam("Alias", true)], hasBody: false },
  { method: "POST", path: "/2020-05-31/distribution/{PrimaryDistributionId}/copy", operationId: "CopyDistribution2020_05_31", params: [pathParam("PrimaryDistributionId"), headerParam("Staging", false), IF_MATCH], hasBody: true },
  { method: "GET", path: "/2020-05-31/cache-policy", operationId: "ListCachePolicies2020_05_31", params: [queryParam("Type"), ...MARKER], hasBody: false },
  { method: "POST", path: "/2020-05-31/cache-policy", operationId: "CreateCachePolicy2020_05_31", params: [], hasBody: true },
  { method: "GET", path: "/2020-05-31/origin-access-identity/cloudfront", operationId: "ListCloudFrontOriginAccessIdentities2020_05_31", params: [...MARKER], hasBody: false },
  { method: "POST", path: "/2020-05-31/origin-access-identity/cloudfront", operationId: "CreateCloudFrontOriginAccessIdentity2020_05_31", params: [], hasBody: true },
  { method: "GET", path: "/2020-05-31/continuous-deployment-policy", operationId: "ListContinuousDeploymentPolicies2020_05_31", params: [...MARKER], hasBody: false },
  { method: "POST", path: "/2020-05-31/continuous-deployment-policy", operationId: "CreateContinuousDeploymentPolicy2020_05_31", params: [], hasBody: true },
  { method: "GET", path: "/2020-05-31/distribution", operationId: "ListDistributions2020_05_31", params: [...MARKER], hasBody: false },
  { method: "POST", path: "/2020-05-31/distribution", operationId: "CreateDistribution2020_05_31", params: [], hasBody: true },
  { method: "POST", path: "/2020-05-31/distribution#WithTags", operationId: "CreateDistributionWithTags2020_05_31", params: [queryParam("WithTags", true)], hasBody: true },
  { method: "GET", path: "/2020-05-31/field-level-encryption", operationId: "ListFieldLevelEncryptionConfigs2020_05_31", params: [...MARKER], hasBody: false },
  { method: "POST", path: "/2020-05-31/field-level-encryption", operationId: "CreateFieldLevelEncryptionConfig2020_05_31", params: [], hasBody: true },
  { method: "GET", path: "/2020-05-31/field-level-encryption-profile", operationId: "ListFieldLevelEncryptionProfiles2020_05_31", params: [...MARKER], hasBody: false },
  { method: "POST", path: "/2020-05-31/field-level-encryption-profile", operationId: "CreateFieldLevelEncryptionProfile2020_05_31", params: [], hasBody: true },
  { method: "GET", path: "/2020-05-31/function", operationId: "ListFunctions2020_05_31", params: [...MARKER, queryParam("Stage")], hasBody: false },
  { method: "POST", path: "/2020-05-31/function", operationId: "CreateFunction2020_05_31", params: [], hasBody: true },
  { method: "GET", path: "/2020-05-31/distribution/{DistributionId}/invalidation", operationId: "ListInvalidations2020_05_31", params: [pathParam("DistributionId"), ...MARKER], hasBody: false },
  { method: "POST", path: "/2020-05-31/distribution/{DistributionId}/invalidation", operationId: "CreateInvalidation2020_05_31", params: [pathParam("DistributionId")], hasBody: true },
  { method: "GET", path: "/2020-05-31/key-group", operationId: "ListKeyGroups2020_05_31", params: [...MARKER], hasBody: false },
  { method: "POST", path: "/2020-05-31/key-group", operationId: "CreateKeyGroup2020_05_31", params: [], hasBody: true },
  { method: "GET", path: "/2020-05-31/distributions/{DistributionId}/monitoring-subscription/", operationId: "GetMonitoringSubscription2020_05_31", params: [pathParam("DistributionId")], hasBody: false },
  { method: "POST", path: "/2020-05-31/distributions/{DistributionId}/monitoring-subscription/", operationId: "CreateMonitoringSubscription2020_05_31", params: [pathParam("DistributionId")], hasBody: true },
  { method: "DELETE", path: "/2020-05-31/distributions/{DistributionId}/monitoring-subscription/", operationId: "DeleteMonitoringSubscription2020_05_31", params: [pathParam("DistributionId")], hasBody: false },
  { method: "GET", path: "/2020-05-31/origin-access-control", operationId: "ListOriginAccessControls2020_05_31", params: [...MARKER], hasBody: false },
  { method: "POST", path: "/2020-05-31/origin-access-control", operationId: "CreateOriginAccessControl2020_05_31", params: [], hasBody: true },
  { method: "GET", path: "/2020-05-31/origin-request-policy", operationId: "ListOriginRequestPolicies2020_05_31", params: [queryParam("Type"), ...MARKER], hasBody: false },
  { method: "POST", path: "/2020-05-31/origin-request-policy", operationId: "CreateOriginRequestPolicy2020_05_31", params: [], hasBody: true },
  { method: "GET", path: "/2020-05-31/public-key", operationId: "ListPublicKeys2020_05_31", params: [...MARKER], hasBody: false },
  { method: "POST", path: "/2020-05-31/public-key", operationId: "CreatePublicKey2020_05_31", params: [], hasBody: true },
  { method: "GET", path: "/2020-05-31/realtime-log-config", operationId: "ListRealtimeLogConfigs2020_05_31", params: [queryParam("MaxItems"), queryParam("Marker")], hasBody: false },
  { method: "POST", path: "/2020-05-31/realtime-log-config", operationId: "CreateRealtimeLogConfig2020_05_31", params: [], hasBody: true },
  { method: "GET", path: "/2020-05-31/response-headers-policy", operationId: "ListResponseHeadersPolicies2020_05_31", params: [queryParam("Type"), ...MARKER], hasBody: false },
  { method: "POST", path: "/2020-05-31/response-headers-policy", operationId: "CreateResponseHeadersPolicy2020_05_31", params: [], hasBody: true },
  { method: "GET", path: "/2020-05-31/streaming-distribution", operationId: "ListStreamingDistributions2020_05_31", params: [...MARKER], hasBody: false },
  { method: "POST", path: "/2020-05-31/streaming-distribution", operationId: "CreateStreamingDistribution2020_05_31", params: [], hasBody: true },
  { method: "POST", path: "/2020-05-31/streaming-distribution#WithTags", operationId: "CreateStreamingDistributionWithTags2020_05_31", params: [queryParam("WithTags", true)], hasBody: true },
  { method: "GET", path: "/2020-05-31/cache-policy/{Id}", operationId: "GetCachePolicy2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "PUT", path: "/2020-05-31/cache-policy/{Id}", operationId: "UpdateCachePolicy2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: true },
  { method: "DELETE", path: "/2020-05-31/cache-policy/{Id}", operationId: "DeleteCachePolicy2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: false },
  { method: "GET", path: "/2020-05-31/origin-access-identity/cloudfront/{Id}", operationId: "GetCloudFrontOriginAccessIdentity2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "DELETE", path: "/2020-05-31/origin-access-identity/cloudfront/{Id}", operationId: "DeleteCloudFrontOriginAccessIdentity2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: false },
  { method: "GET", path: "/2020-05-31/continuous-deployment-policy/{Id}", operationId: "GetContinuousDeploymentPolicy2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "PUT", path: "/2020-05-31/continuous-deployment-policy/{Id}", operationId: "UpdateContinuousDeploymentPolicy2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: true },
  { method: "DELETE", path: "/2020-05-31/continuous-deployment-policy/{Id}", operationId: "DeleteContinuousDeploymentPolicy2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: false },
  { method: "GET", path: "/2020-05-31/distribution/{Id}", operationId: "GetDistribution2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "DELETE", path: "/2020-05-31/distribution/{Id}", operationId: "DeleteDistribution2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: false },
  { method: "GET", path: "/2020-05-31/field-level-encryption/{Id}", operationId: "GetFieldLevelEncryption2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "DELETE", path: "/2020-05-31/field-level-encryption/{Id}", operationId: "DeleteFieldLevelEncryptionConfig2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: false },
  { method: "GET", path: "/2020-05-31/field-level-encryption-profile/{Id}", operationId: "GetFieldLevelEncryptionProfile2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "DELETE", path: "/2020-05-31/field-level-encryption-profile/{Id}", operationId: "DeleteFieldLevelEncryptionProfile2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: false },
  { method: "PUT", path: "/2020-05-31/function/{Name}#If-Match", operationId: "UpdateFunction2020_05_31", params: [pathParam("Name"), headerParam("If-Match", true)], hasBody: true },
  { method: "DELETE", path: "/2020-05-31/function/{Name}#If-Match", operationId: "DeleteFunction2020_05_31", params: [pathParam("Name"), headerParam("If-Match", true)], hasBody: false },
  { method: "GET", path: "/2020-05-31/key-group/{Id}", operationId: "GetKeyGroup2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "PUT", path: "/2020-05-31/key-group/{Id}", operationId: "UpdateKeyGroup2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: true },
  { method: "DELETE", path: "/2020-05-31/key-group/{Id}", operationId: "DeleteKeyGroup2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: false },
  { method: "GET", path: "/2020-05-31/origin-access-control/{Id}", operationId: "GetOriginAccessControl2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "DELETE", path: "/2020-05-31/origin-access-control/{Id}", operationId: "DeleteOriginAccessControl2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: false },
  { method: "GET", path: "/2020-05-31/origin-request-policy/{Id}", operationId: "GetOriginRequestPolicy2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "PUT", path: "/2020-05-31/origin-request-policy/{Id}", operationId: "UpdateOriginRequestPolicy2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: true },
  { method: "DELETE", path: "/2020-05-31/origin-request-policy/{Id}", operationId: "DeleteOriginRequestPolicy2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: false },
  { method: "GET", path: "/2020-05-31/public-key/{Id}", operationId: "GetPublicKey2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "DELETE", path: "/2020-05-31/public-key/{Id}", operationId: "DeletePublicKey2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: false },
  { method: "POST", path: "/2020-05-31/delete-realtime-log-config/", operationId: "DeleteRealtimeLogConfig2020_05_31", params: [], hasBody: true },
  { method: "GET", path: "/2020-05-31/response-headers-policy/{Id}", operationId: "GetResponseHeadersPolicy2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "PUT", path: "/2020-05-31/response-headers-policy/{Id}", operationId: "UpdateResponseHeadersPolicy2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: true },
  { method: "DELETE", path: "/2020-05-31/response-headers-policy/{Id}", operationId: "DeleteResponseHeadersPolicy2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: false },
  { method: "GET", path: "/2020-05-31/streaming-distribution/{Id}", operationId: "GetStreamingDistribution2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "DELETE", path: "/2020-05-31/streaming-distribution/{Id}", operationId: "DeleteStreamingDistribution2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: false },
  { method: "GET", path: "/2020-05-31/function/{Name}/describe", operationId: "DescribeFunction2020_05_31", params: [pathParam("Name"), queryParam("Stage")], hasBody: false },
  { method: "GET", path: "/2020-05-31/cache-policy/{Id}/config", operationId: "GetCachePolicyConfig2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "GET", path: "/2020-05-31/origin-access-identity/cloudfront/{Id}/config", operationId: "GetCloudFrontOriginAccessIdentityConfig2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "PUT", path: "/2020-05-31/origin-access-identity/cloudfront/{Id}/config", operationId: "UpdateCloudFrontOriginAccessIdentity2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: true },
  { method: "GET", path: "/2020-05-31/continuous-deployment-policy/{Id}/config", operationId: "GetContinuousDeploymentPolicyConfig2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "GET", path: "/2020-05-31/distribution/{Id}/config", operationId: "GetDistributionConfig2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "PUT", path: "/2020-05-31/distribution/{Id}/config", operationId: "UpdateDistribution2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: true },
  { method: "GET", path: "/2020-05-31/field-level-encryption/{Id}/config", operationId: "GetFieldLevelEncryptionConfig2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "PUT", path: "/2020-05-31/field-level-encryption/{Id}/config", operationId: "UpdateFieldLevelEncryptionConfig2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: true },
  { method: "GET", path: "/2020-05-31/field-level-encryption-profile/{Id}/config", operationId: "GetFieldLevelEncryptionProfileConfig2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "PUT", path: "/2020-05-31/field-level-encryption-profile/{Id}/config", operationId: "UpdateFieldLevelEncryptionProfile2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: true },
  { method: "GET", path: "/2020-05-31/function/{Name}", operationId: "GetFunction2020_05_31", params: [pathParam("Name"), queryParam("Stage")], hasBody: false },
  { method: "GET", path: "/2020-05-31/distribution/{DistributionId}/invalidation/{Id}", operationId: "GetInvalidation2020_05_31", params: [pathParam("DistributionId"), pathParam("Id")], hasBody: false },
  { method: "GET", path: "/2020-05-31/key-group/{Id}/config", operationId: "GetKeyGroupConfig2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "GET", path: "/2020-05-31/origin-access-control/{Id}/config", operationId: "GetOriginAccessControlConfig2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "PUT", path: "/2020-05-31/origin-access-control/{Id}/config", operationId: "UpdateOriginAccessControl2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: true },
  { method: "GET", path: "/2020-05-31/origin-request-policy/{Id}/config", operationId: "GetOriginRequestPolicyConfig2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "GET", path: "/2020-05-31/public-key/{Id}/config", operationId: "GetPublicKeyConfig2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "PUT", path: "/2020-05-31/public-key/{Id}/config", operationId: "UpdatePublicKey2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: true },
  { method: "POST", path: "/2020-05-31/get-realtime-log-config/", operationId: "GetRealtimeLogConfig2020_05_31", params: [], hasBody: true },
  { method: "GET", path: "/2020-05-31/response-headers-policy/{Id}/config", operationId: "GetResponseHeadersPolicyConfig2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "GET", path: "/2020-05-31/streaming-distribution/{Id}/config", operationId: "GetStreamingDistributionConfig2020_05_31", params: [pathParam("Id")], hasBody: false },
  { method: "PUT", path: "/2020-05-31/streaming-distribution/{Id}/config", operationId: "UpdateStreamingDistribution2020_05_31", params: [pathParam("Id"), IF_MATCH], hasBody: true },
  { method: "GET", path: "/2020-05-31/conflicting-alias#DistributionId&Alias", operationId: "ListConflictingAliases2020_05_31", params: [queryParam("DistributionId", true), queryParam("Alias", true), ...MARKER], hasBody: false },
  { method: "GET", path: "/2020-05-31/distributionsByCachePolicyId/{CachePolicyId}", operationId: "ListDistributionsByCachePolicyId2020_05_31", params: [...MARKER, pathParam("CachePolicyId")], hasBody: false },
  { method: "GET", path: "/2020-05-31/distributionsByKeyGroupId/{KeyGroupId}", operationId: "ListDistributionsByKeyGroup2020_05_31", params: [...MARKER, pathParam("KeyGroupId")], hasBody: false },
  { method: "GET", path: "/2020-05-31/distributionsByOriginRequestPolicyId/{OriginRequestPolicyId}", operationId: "ListDistributionsByOriginRequestPolicyId2020_05_31", params: [...MARKER, pathParam("OriginRequestPolicyId")], hasBody: false },
  { method: "POST", path: "/2020-05-31/distributionsByRealtimeLogConfig/", operationId: "ListDistributionsByRealtimeLogConfig2020_05_31", params: [], hasBody: true },
  { method: "GET", path: "/2020-05-31/distributionsByResponseHeadersPolicyId/{ResponseHeadersPolicyId}", operationId: "ListDistributionsByResponseHeadersPolicyId2020_05_31", params: [...MARKER, pathParam("ResponseHeadersPolicyId")], hasBody: false },
  { method: "GET", path: "/2020-05-31/distributionsByWebACLId/{WebACLId}", operationId: "ListDistributionsByWebACLId2020_05_31", params: [...MARKER, pathParam("WebACLId")], hasBody: false },
  { method: "GET", path: "/2020-05-31/tagging#Resource", operationId: "ListTagsForResource2020_05_31", params: [queryParam("Resource", true)], hasBody: false },
  { method: "POST", path: "/2020-05-31/function/{Name}/publish#If-Match", operationId: "PublishFunction2020_05_31", params: [pathParam("Name"), headerParam("If-Match", true)], hasBody: false },
  { method: "POST", path: "/2020-05-31/tagging#Operation=Tag&Resource", operationId: "TagResource2020_05_31", params: [queryParam("Resource", true), queryParam("Operation", true)], hasBody: true },
  { method: "POST", path: "/2020-05-31/function/{Name}/test#If-Match", operationId: "TestFunction2020_05_31", params: [pathParam("Name"), headerParam("If-Match", true)], hasBody: true },
  { method: "POST", path: "/2020-05-31/tagging#Operation=Untag&Resource", operationId: "UntagResource2020_05_31", params: [queryParam("Resource", true), queryParam("Operation", true)], hasBody: true },
  { method: "PUT", path: "/2020-05-31/distribution/{Id}/promote-staging-config", operationId: "UpdateDistributionWithStagingConfig2020_05_31", params: [pathParam("Id"), queryParam("StagingDistributionId"), IF_MATCH], hasBody: false },
  { method: "PUT", path: "/2020-05-31/realtime-log-config/", operationId: "UpdateRealtimeLogConfig2020_05_31", params: [], hasBody: true },
];

/** Arguments for {@link CloudFrontClient.call}. */
export interface CallRequest {
  operationId: string;
  params?: ParamValues;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const FORBIDDEN_HEADERS = new Set([
  "connection",
  "content-length",
  "host",
  "keep-alive",
  "proxy-authorization",
  "proxy-connection",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);
const HEADER_NAME_PATTERN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const HEADER_VALUE_UNSAFE = /[\u0000-\u0008\u000a-\u001f\u007f]/;
const QUERY_KEY_PATTERN = /^[A-Za-z0-9_.-]+$/;
const MAX_JSON_DEPTH = 12;
const MAX_JSON_NODES = 50_000;
const MAX_JSON_STRING = 4 * 1024 * 1024;
const MAX_JSON_KEY = 256;

const SECRET_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/(bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]"],
  [/(signature=)[A-Fa-f0-9]+/gi, "$1[REDACTED]"],
  [/(AWS4-HMAC-SHA256[^,\n]*?)Credential=[^,\s]+/g, "$1Credential=[REDACTED]"],
  [
    /("?(?:authorization|x-amz-security-token|access_token|refresh_token|id_token|sessiontoken|password|secret|secret_access_key)"?\s*[:=]\s*"?)[^"\s,&}]+/gi,
    "$1[REDACTED]",
  ],
];

/** Masks credentials that could otherwise leak into logs or error messages. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/** Validates one header name/value pair against CRLF and host-override abuse. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error(`invalid header name: ${JSON.stringify(name.slice(0, 64))}`);
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`header "${name}" may not be overridden`);
  }
  if (HEADER_VALUE_UNSAFE.test(value)) {
    throw new Error(`header "${name}" contains control characters`);
  }
}

/** Returns a problem description when a JSON-like value is unsafe, else null. */
export function checkSafeJson(value: unknown): string | null {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  const seen = new Set<object>();
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) break;
    nodes += 1;
    if (nodes > MAX_JSON_NODES) return "payload exceeds the maximum node count";
    if (entry.depth > MAX_JSON_DEPTH) return "payload exceeds the maximum nesting depth";
    const node = entry.node;
    if (typeof node === "string") {
      if (node.length > MAX_JSON_STRING) return "payload contains an oversized string";
      continue;
    }
    if (node === null || typeof node !== "object") continue;
    if (seen.has(node)) return "payload contains a repeated or cyclic reference";
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) stack.push({ node: item, depth: entry.depth + 1 });
      continue;
    }
    for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) return `payload contains a forbidden key: ${key}`;
      if (key.length > MAX_JSON_KEY) return "payload contains an oversized key";
      stack.push({ node: child, depth: entry.depth + 1 });
    }
  }
  return null;
}

/** Throws when a JSON-like value carries prototype-pollution or DoS shapes. */
export function assertSafeJson(value: unknown, label = "payload"): void {
  const problem = checkSafeJson(value);
  if (problem !== null) throw new Error(`${label} rejected: ${problem}`);
}

/** Rejects path parameter values that could escape their path segment. */
export function assertSafePathValue(name: string, value: string): void {
  let decoded = value;
  for (let round = 0; round < 4; round += 1) {
    if (/[/\\]/.test(decoded) || /[\u0000-\u001f\u007f]/.test(decoded)) {
      throw new Error(`unsafe path parameter: ${name}`);
    }
    if (decoded === "." || decoded === "..") {
      throw new Error(`unsafe path parameter: ${name}`);
    }
    let next = decoded;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      next = decoded;
    }
    if (next === decoded) break;
    decoded = next;
  }
  if (/[/\\]/.test(decoded) || decoded === "." || decoded === "..") {
    throw new Error(`unsafe path parameter: ${name}`);
  }
}

/** Query entries with `undefined` values are dropped. */
export function appendQuery(
  path: string,
  query: Record<string, string | number | boolean | undefined>
): string {
  const hashIndex = path.indexOf("#");
  const base = hashIndex === -1 ? path : path.slice(0, hashIndex);
  const hash = hashIndex === -1 ? "" : path.slice(hashIndex);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    if (!QUERY_KEY_PATTERN.test(key) || FORBIDDEN_KEYS.has(key)) {
      throw new Error(`invalid query parameter name: ${key}`);
    }
    params.append(key, String(value));
  }
  const qs = params.toString();
  if (qs.length === 0) return path;
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}${qs}${hash}`;
}

/** Substitutes `{Name}` placeholders, rejecting empty or unsafe values. */
export function expandPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`missing path parameter: ${name}`);
    }
    assertSafePathValue(name, value);
    return encodeURIComponent(value);
  });
}

/** Resolves a relative path against the base URL without escaping its origin. */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  if (/[\u0000-\u001f\u007f]/.test(path)) {
    throw new Error("refusing to resolve a path containing control characters");
  }
  const base = new URL(baseUrl);
  const normalized = path.replace(/\\/g, "/");
  if (normalized.startsWith("//") || normalized.startsWith("/\\")) {
    throw new Error(`refusing to resolve a foreign origin path: ${path}`);
  }
  const resolved = new URL(normalized, base);
  if (resolved.origin !== base.origin) {
    throw new Error(`refusing to resolve a foreign origin path: ${path}`);
  }
  if (resolved.protocol !== base.protocol) {
    throw new Error(`refusing to resolve a foreign protocol path: ${path}`);
  }
  return resolved.toString();
}

/** Looks up an operation by its `operationId`. */
export function findOperation(operationId: string): OperationSpec | undefined {
  return SDK_OPERATIONS.find((op) => op.operationId === operationId);
}

/**
 * Builds the request path for one operation.
 *
 * Path parameters are substituted and encoded, query parameters are appended
 * (keeping any `#fragment` from the template at the end), optional parameters
 * left undefined are omitted, and required ones must be present.
 */
export function buildOperationPath(op: OperationSpec, params: ParamValues = {}): string {
  const pathValues: Record<string, string> = {};
  for (const spec of op.params) {
    const value = params[spec.name];
    if (value === undefined) {
      if (spec.required) throw new Error(`missing required parameter: ${spec.name}`);
      continue;
    }
    if (spec.in === "path") pathValues[spec.name] = String(value);
  }
  const expanded = expandPath(op.path, pathValues);
  const query: Record<string, string | number | boolean | undefined> = {};
  for (const spec of op.params) {
    if (spec.in !== "query") continue;
    query[spec.name] = params[spec.name];
  }
  return appendQuery(expanded, query);
}

/** Collects declared header parameters for one operation. */
export function buildOperationHeaders(
  op: OperationSpec,
  params: ParamValues = {}
): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const spec of op.params) {
    if (spec.in !== "header") continue;
    const value = params[spec.name];
    if (value === undefined) {
      if (spec.required) throw new Error(`missing required parameter: ${spec.name}`);
      continue;
    }
    headers[spec.name] = String(value);
  }
  return headers;
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the Amazon CloudFront API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, token
 * single-flight) live in one place; {@link CloudFrontClient.call} addresses any
 * of the operations in {@link SDK_OPERATIONS} by its `operationId`.
 */
export class CloudFrontClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly maxBodyBytes: number;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly signal: AbortSignal | undefined;
  private tokenRequest: Promise<string> | null = null;

  constructor(config: CloudFrontClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    for (const [name, value] of Object.entries(this.defaultHeaders)) {
      assertSafeHeader(name, value);
    }
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.maxBodyBytes = config.maxBodyBytes ?? 8 * 1024 * 1024;
    this.tokenProvider = config.tokenProvider;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Single-flight bearer token acquisition.
   *
   * Concurrent callers share one refresh promise, so a burst of requests can
   * never race the refresh endpoint or double-spend a rotating token. The
   * shared promise is cleared only once it settles.
   */
  private async authHeader(): Promise<string | undefined> {
    const provider = this.tokenProvider;
    if (provider === undefined) return undefined;
    const cached = provider.getToken();
    if (cached !== undefined && cached.length > 0) return `Bearer ${cached}`;
    let pending = this.tokenRequest;
    if (pending === null) {
      pending = Promise.resolve()
        .then(() => provider.refresh())
        .finally(() => {
          this.tokenRequest = null;
        });
      this.tokenRequest = pending;
    }
    const token = await pending;
    if (token.length === 0) {
      throw new Error("token refresh returned an empty token");
    }
    return `Bearer ${token}`;
  }

  private async readBody(response: Response): Promise<string> {
    const declared = response.headers.get("content-length");
    if (declared !== null && Number(declared) > this.maxBodyBytes) {
      throw new Error(`response body exceeds ${this.maxBodyBytes} bytes`);
    }
    const text = await response.text();
    if (text.length > this.maxBodyBytes) {
      throw new Error(`response body exceeds ${this.maxBodyBytes} bytes`);
    }
    return text;
  }

  /**
   * Invokes one OpenAPI operation by `operationId`.
   *
   * `params` holds path, query and header parameters by their OpenAPI names;
   * `body` is serialized as JSON when the operation takes a request body.
   */
  async call<T = JsonObject>(request: CallRequest): Promise<T> {
    const op = findOperation(request.operationId);
    if (op === undefined) {
      throw new Error(`unknown operation: ${request.operationId}`);
    }
    if (request.body !== undefined && !op.hasBody) {
      throw new Error(`operation ${op.operationId} does not accept a request body`);
    }
    const path = buildOperationPath(op, request.params);
    const headerParams = buildOperationHeaders(op, request.params);
    const url = this.buildUrl(path);
    const external = request.signal ?? this.signal;
    if (request.body !== undefined && typeof request.body !== "string") {
      assertSafeJson(request.body, "request body");
    }
    const payload =
      request.body === undefined
        ? undefined
        : typeof request.body === "string"
          ? request.body
          : JSON.stringify(request.body);
    const extraHeaders: Record<string, string> = { ...headerParams, ...request.headers };
    for (const [name, value] of Object.entries(extraHeaders)) {
      assertSafeHeader(name, value);
    }
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        const authorization = await this.authHeader();
        if (authorization !== undefined) headers.set("Authorization", authorization);
        if (payload !== undefined) headers.set("Content-Type", "application/json");
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: op.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await this.readBody(response);
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new CloudFrontApiError(
          `HTTP ${response.status} for ${op.operationId}`,
          response.status,
          parsed,
          op.operationId
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CloudFrontApiError) throw error;
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        const detail = error instanceof Error ? error.message : String(error);
        throw new Error(redactSecrets(`request ${op.operationId} failed: ${detail}`));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CloudFrontClientConfig = {}): CloudFrontClient {
  return new CloudFrontClient(config);
}
