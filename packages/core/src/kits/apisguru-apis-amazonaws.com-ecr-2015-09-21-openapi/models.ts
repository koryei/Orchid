/**
 * Request and response shapes of every Amazon ECR operation.
 *
 * Each operation has a `<OperationId>Request` and a `<OperationId>Response`
 * interface; both extend {@link JsonObject} because the AWS JSON 1.1 protocol
 * allows members the OpenAPI document does not enumerate.
 */
import type {
  Base64,
  EncryptionConfiguration,
  ImageIdentifier,
  ImageScanningConfiguration,
  ImageTagMutability,
  JsonObject,
  LayerDigest,
  MediaType,
  RegistryId,
  RegistryScanningRule,
  ReplicationConfiguration,
  RepositoryName,
  TagList,
  UploadId,
} from "./types";

export interface BatchCheckLayerAvailabilityRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  layerDigests: LayerDigest[];
}

export interface BatchCheckLayerAvailabilityResponse extends JsonObject {
  layers?: JsonObject[];
  failures?: JsonObject[];
}

export interface BatchDeleteImageRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  imageIds: ImageIdentifier[];
}

export interface BatchDeleteImageResponse extends JsonObject {
  imageIds?: ImageIdentifier[];
  failures?: JsonObject[];
}

export interface BatchGetImageRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  imageIds: ImageIdentifier[];
  acceptedMediaTypes?: MediaType[];
}

export interface BatchGetImageResponse extends JsonObject {
  images?: JsonObject[];
  failures?: JsonObject[];
}

export interface BatchGetRepositoryScanningConfigurationRequest extends JsonObject {
  repositoryNames: RepositoryName[];
}

export interface BatchGetRepositoryScanningConfigurationResponse extends JsonObject {
  scanningConfigurations?: JsonObject[];
  failures?: JsonObject[];
}

export interface CompleteLayerUploadRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  uploadId: UploadId;
  layerDigests: LayerDigest[];
}

export interface CompleteLayerUploadResponse extends JsonObject {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  uploadId?: UploadId;
  layerDigest?: LayerDigest;
}

export interface CreatePullThroughCacheRuleRequest extends JsonObject {
  ecrRepositoryPrefix: string;
  upstreamRegistryUrl: string;
  registryId?: RegistryId;
}

export interface CreatePullThroughCacheRuleResponse extends JsonObject {
  ecrRepositoryPrefix?: string;
  upstreamRegistryUrl?: string;
  createdAt?: string;
  registryId?: RegistryId;
}

export interface CreateRepositoryRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  tags?: TagList;
  imageTagMutability?: ImageTagMutability;
  imageScanningConfiguration?: ImageScanningConfiguration;
  encryptionConfiguration?: EncryptionConfiguration;
}

export interface CreateRepositoryResponse extends JsonObject {
  repository?: JsonObject;
}

export interface DeleteLifecyclePolicyRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
}

export interface DeleteLifecyclePolicyResponse extends JsonObject {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  lifecyclePolicyText?: string;
  lastEvaluatedAt?: string;
}

export interface DeletePullThroughCacheRuleRequest extends JsonObject {
  ecrRepositoryPrefix: string;
  registryId?: RegistryId;
}

export interface DeletePullThroughCacheRuleResponse extends JsonObject {
  ecrRepositoryPrefix?: string;
  upstreamRegistryUrl?: string;
  createdAt?: string;
  registryId?: RegistryId;
}

export interface DeleteRegistryPolicyRequest extends JsonObject {}

export interface DeleteRegistryPolicyResponse extends JsonObject {
  registryId?: RegistryId;
  policyText?: string;
}

export interface DeleteRepositoryRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  force?: boolean;
}

export interface DeleteRepositoryResponse extends JsonObject {
  repository?: JsonObject;
}

export interface DeleteRepositoryPolicyRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
}

export interface DeleteRepositoryPolicyResponse extends JsonObject {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  policyText?: string;
}

export interface DescribeImageReplicationStatusRequest extends JsonObject {
  repositoryName: RepositoryName;
  imageId: ImageIdentifier;
  registryId?: RegistryId;
}

export interface DescribeImageReplicationStatusResponse extends JsonObject {
  repositoryName?: RepositoryName;
  imageId?: ImageIdentifier;
  replicationStatuses?: JsonObject[];
}

export interface DescribeImageScanFindingsRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  imageId: ImageIdentifier;
  nextToken?: string;
  maxResults?: number;
}

export interface DescribeImageScanFindingsResponse extends JsonObject {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  imageId?: ImageIdentifier;
  imageScanStatus?: JsonObject;
  imageScanFindings?: JsonObject;
  nextToken?: string;
}

export interface DescribeImagesRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  imageIds?: ImageIdentifier[];
  nextToken?: string;
  maxResults?: number;
  filter?: { tagStatus?: string };
}

export interface DescribeImagesResponse extends JsonObject {
  imageDetails?: JsonObject[];
  nextToken?: string;
}

export interface DescribePullThroughCacheRulesRequest extends JsonObject {
  registryId?: RegistryId;
  ecrRepositoryPrefixes?: string[];
  nextToken?: string;
  maxResults?: number;
}

export interface DescribePullThroughCacheRulesResponse extends JsonObject {
  pullThroughCacheRules?: JsonObject[];
  nextToken?: string;
}

export interface DescribeRegistryRequest extends JsonObject {}

export interface DescribeRegistryResponse extends JsonObject {
  registryId?: RegistryId;
  replicationConfiguration?: ReplicationConfiguration;
}

export interface DescribeRepositoriesRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryNames?: RepositoryName[];
  nextToken?: string;
  maxResults?: number;
}

export interface DescribeRepositoriesResponse extends JsonObject {
  repositories?: JsonObject[];
  nextToken?: string;
}

export interface GetAuthorizationTokenRequest extends JsonObject {
  registryIds?: RegistryId[];
}

export interface GetAuthorizationTokenResponse extends JsonObject {
  authorizationData?: JsonObject[];
}

export interface GetDownloadUrlForLayerRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  layerDigest: LayerDigest;
}

export interface GetDownloadUrlForLayerResponse extends JsonObject {
  downloadUrl?: string;
  layerDigest?: LayerDigest;
}

export interface GetLifecyclePolicyRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
}

export interface GetLifecyclePolicyResponse extends JsonObject {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  lifecyclePolicyText?: string;
  lastEvaluatedAt?: string;
}

export interface GetLifecyclePolicyPreviewRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  imageIds?: ImageIdentifier[];
  nextToken?: string;
  maxResults?: number;
  filter?: { tagStatus?: string };
}

export interface GetLifecyclePolicyPreviewResponse extends JsonObject {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  lifecyclePolicyText?: string;
  status?: string;
  nextToken?: string;
  previewResults?: JsonObject[];
  summary?: JsonObject;
}

export interface GetRegistryPolicyRequest extends JsonObject {}

export interface GetRegistryPolicyResponse extends JsonObject {
  registryId?: RegistryId;
  policyText?: string;
}

export interface GetRegistryScanningConfigurationRequest extends JsonObject {}

export interface GetRegistryScanningConfigurationResponse extends JsonObject {
  registryId?: RegistryId;
  scanningConfiguration?: JsonObject;
}

export interface GetRepositoryPolicyRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
}

export interface GetRepositoryPolicyResponse extends JsonObject {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  policyText?: string;
}

export interface InitiateLayerUploadRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
}

export interface InitiateLayerUploadResponse extends JsonObject {
  uploadId?: UploadId;
  partSize?: number;
}

export interface ListImagesRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  nextToken?: string;
  maxResults?: number;
  filter?: { tagStatus?: string };
}

export interface ListImagesResponse extends JsonObject {
  imageIds?: ImageIdentifier[];
  nextToken?: string;
}

export interface ListTagsForResourceRequest extends JsonObject {
  resourceArn: string;
}

export interface ListTagsForResourceResponse extends JsonObject {
  tags?: TagList;
}

export interface PutImageRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  imageManifest: string;
  imageManifestMediaType?: MediaType;
  imageTag?: string;
  imageDigest?: string;
}

export interface PutImageResponse extends JsonObject {
  image?: JsonObject;
}

export interface PutImageScanningConfigurationRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  imageScanningConfiguration: ImageScanningConfiguration;
}

export interface PutImageScanningConfigurationResponse extends JsonObject {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  imageScanningConfiguration?: ImageScanningConfiguration;
}

export interface PutImageTagMutabilityRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  imageTagMutability: ImageTagMutability;
}

export interface PutImageTagMutabilityResponse extends JsonObject {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  imageTagMutability?: ImageTagMutability;
}

export interface PutLifecyclePolicyRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  lifecyclePolicyText: string;
}

export interface PutLifecyclePolicyResponse extends JsonObject {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  lifecyclePolicyText?: string;
}

export interface PutRegistryPolicyRequest extends JsonObject {
  policyText: string;
}

export interface PutRegistryPolicyResponse extends JsonObject {
  registryId?: RegistryId;
  policyText?: string;
}

export interface PutRegistryScanningConfigurationRequest extends JsonObject {
  scanType?: string;
  rules?: RegistryScanningRule[];
}

export interface PutRegistryScanningConfigurationResponse extends JsonObject {
  registryScanningConfiguration?: JsonObject;
}

export interface PutReplicationConfigurationRequest extends JsonObject {
  replicationConfiguration: ReplicationConfiguration;
}

export interface PutReplicationConfigurationResponse extends JsonObject {
  replicationConfiguration?: ReplicationConfiguration;
}

export interface SetRepositoryPolicyRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  policyText: string;
  force?: boolean;
}

export interface SetRepositoryPolicyResponse extends JsonObject {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  policyText?: string;
}

export interface StartImageScanRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  imageId: ImageIdentifier;
}

export interface StartImageScanResponse extends JsonObject {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  imageId?: ImageIdentifier;
  imageScanStatus?: JsonObject;
}

export interface StartLifecyclePolicyPreviewRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  lifecyclePolicyText?: string;
}

export interface StartLifecyclePolicyPreviewResponse extends JsonObject {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  lifecyclePolicyText?: string;
  status?: string;
}

export interface TagResourceRequest extends JsonObject {
  resourceArn: string;
  tags: TagList;
}

export interface UntagResourceRequest extends JsonObject {
  resourceArn: string;
  tags?: TagList;
  tagKeys: string[];
}

export interface UploadLayerPartRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  uploadId: UploadId;
  partFirstByte: number;
  partLastByte: number;
  layerPartBlob: Base64;
}

export interface UploadLayerPartResponse extends JsonObject {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  uploadId?: UploadId;
  lastByteReceived?: number;
}

/** Result of an operation whose response carries no body. */
export type EmptyResultLike = JsonObject;
