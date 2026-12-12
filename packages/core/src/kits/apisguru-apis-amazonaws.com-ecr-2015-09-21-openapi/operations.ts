/**
 * Operation table of the Amazon ECR API.
 *
 * One row per OpenAPI operation: the operation id, the HTTP method and the
 * request path. Everything the client and the MCP server need about the
 * operation surface is derived from this table, so a new operation is one row
 * rather than one hand-written method.
 */
import { appendQuery } from "./url";
import type { EndpointSpec, JsonObject, NextToken } from "./types";
import type * as Model from "./models";

/** Value prefix of the `X-Amz-Target` header for this service. */
export const SERVICE_TARGET_PREFIX = "AmazonEC2ContainerRegistry_V20150921";

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "BatchCheckLayerAvailability",
  "BatchDeleteImage",
  "BatchGetImage",
  "BatchGetRepositoryScanningConfiguration",
  "CompleteLayerUpload",
  "CreatePullThroughCacheRule",
  "CreateRepository",
  "DeleteLifecyclePolicy",
  "DeletePullThroughCacheRule",
  "DeleteRegistryPolicy",
  "DeleteRepository",
  "DeleteRepositoryPolicy",
  "DescribeImageReplicationStatus",
  "DescribeImageScanFindings",
  "DescribeImages",
  "DescribePullThroughCacheRules",
  "DescribeRegistry",
  "DescribeRepositories",
  "GetAuthorizationToken",
  "GetDownloadUrlForLayer",
  "GetLifecyclePolicy",
  "GetLifecyclePolicyPreview",
  "GetRegistryPolicy",
  "GetRegistryScanningConfiguration",
  "GetRepositoryPolicy",
  "InitiateLayerUpload",
  "ListImages",
  "ListTagsForResource",
  "PutImage",
  "PutImageScanningConfiguration",
  "PutImageTagMutability",
  "PutLifecyclePolicy",
  "PutRegistryPolicy",
  "PutRegistryScanningConfiguration",
  "PutReplicationConfiguration",
  "SetRepositoryPolicy",
  "StartImageScan",
  "StartLifecyclePolicyPreview",
  "TagResource",
  "UntagResource",
  "UploadLayerPart",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Request path of one operation, including its `X-Amz-Target` selector. */
export function operationPath(operationId: OperationId): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: operationPath(operationId),
  operationId,
}));

/**
 * Operations whose request body carries pagination fields that the service
 * also accepts as query parameters.
 */
const PAGING_OPERATIONS: ReadonlySet<string> = new Set<string>([
  "DescribeImageScanFindings",
  "DescribeImages",
  "DescribePullThroughCacheRules",
  "DescribeRepositories",
  "GetLifecyclePolicyPreview",
  "ListImages",
]);

/**
 * Request path of one operation, carrying pagination parameters in the query
 * string before the `#X-Amz-Target` fragment.
 */
export function requestPath(operationId: OperationId, body: JsonObject): string {
  const path = operationPath(operationId);
  if (!PAGING_OPERATIONS.has(operationId)) {
    return path;
  }
  const maxResults = body["maxResults"];
  const nextToken = body["nextToken"];
  return appendQuery(path, {
    maxResults: typeof maxResults === "number" ? maxResults : undefined,
    nextToken: typeof nextToken === "string" ? (nextToken as NextToken) : undefined,
  });
}

/** Response type of every operation. */
export interface OperationResults {
  BatchCheckLayerAvailability: Model.BatchCheckLayerAvailabilityResponse;
  BatchDeleteImage: Model.BatchDeleteImageResponse;
  BatchGetImage: Model.BatchGetImageResponse;
  BatchGetRepositoryScanningConfiguration: Model.BatchGetRepositoryScanningConfigurationResponse;
  CompleteLayerUpload: Model.CompleteLayerUploadResponse;
  CreatePullThroughCacheRule: Model.CreatePullThroughCacheRuleResponse;
  CreateRepository: Model.CreateRepositoryResponse;
  DeleteLifecyclePolicy: Model.DeleteLifecyclePolicyResponse;
  DeletePullThroughCacheRule: Model.DeletePullThroughCacheRuleResponse;
  DeleteRegistryPolicy: Model.DeleteRegistryPolicyResponse;
  DeleteRepository: Model.DeleteRepositoryResponse;
  DeleteRepositoryPolicy: Model.DeleteRepositoryPolicyResponse;
  DescribeImageReplicationStatus: Model.DescribeImageReplicationStatusResponse;
  DescribeImageScanFindings: Model.DescribeImageScanFindingsResponse;
  DescribeImages: Model.DescribeImagesResponse;
  DescribePullThroughCacheRules: Model.DescribePullThroughCacheRulesResponse;
  DescribeRegistry: Model.DescribeRegistryResponse;
  DescribeRepositories: Model.DescribeRepositoriesResponse;
  GetAuthorizationToken: Model.GetAuthorizationTokenResponse;
  GetDownloadUrlForLayer: Model.GetDownloadUrlForLayerResponse;
  GetLifecyclePolicy: Model.GetLifecyclePolicyResponse;
  GetLifecyclePolicyPreview: Model.GetLifecyclePolicyPreviewResponse;
  GetRegistryPolicy: Model.GetRegistryPolicyResponse;
  GetRegistryScanningConfiguration: Model.GetRegistryScanningConfigurationResponse;
  GetRepositoryPolicy: Model.GetRepositoryPolicyResponse;
  InitiateLayerUpload: Model.InitiateLayerUploadResponse;
  ListImages: Model.ListImagesResponse;
  ListTagsForResource: Model.ListTagsForResourceResponse;
  PutImage: Model.PutImageResponse;
  PutImageScanningConfiguration: Model.PutImageScanningConfigurationResponse;
  PutImageTagMutability: Model.PutImageTagMutabilityResponse;
  PutLifecyclePolicy: Model.PutLifecyclePolicyResponse;
  PutRegistryPolicy: Model.PutRegistryPolicyResponse;
  PutRegistryScanningConfiguration: Model.PutRegistryScanningConfigurationResponse;
  PutReplicationConfiguration: Model.PutReplicationConfigurationResponse;
  SetRepositoryPolicy: Model.SetRepositoryPolicyResponse;
  StartImageScan: Model.StartImageScanResponse;
  StartLifecyclePolicyPreview: Model.StartLifecyclePolicyPreviewResponse;
  TagResource: JsonObject;
  UntagResource: JsonObject;
  UploadLayerPart: Model.UploadLayerPartResponse;
}
