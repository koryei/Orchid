/**
 * Zero-dependency TypeScript SDK for Amazon Elastic Container Registry
 * (2015-09-21).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body.
 */
import { appendQuery } from "./query";
import { resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link EcrClient}. */
export interface EcrClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class EcrApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "EcrApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const SERVICE_TARGET_PREFIX = "AmazonEC2ContainerRegistry_V20150921";
export const DEFAULT_BASE_URL = `https://api.ecr.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name of an ECR resource. */
export type Arn = string;
/** AWS account ID of a registry, 12 digits. */
export type RegistryId = string;
/** Name of a repository, optionally namespaced. */
export type RepositoryName = string;
/** Docker image tag. */
export type ImageTag = string;
/** `sha256` digest of an image manifest. */
export type ImageDigest = string;
/** `sha256` digest of an image layer. */
export type LayerDigest = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum number of results returned by a paginated call. */
export type MaxResults = number;
/** Identifier of an in-flight layer upload. */
export type UploadId = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Base64-encoded payload. */
export type Base64 = string;
/** Media type of an image manifest or layer. */
export type MediaType = string;

/** Tag mutability setting of a repository. */
export type ImageTagMutability = "MUTABLE" | "IMMUTABLE";
/** Tag status filter used by image listings. */
export type TagStatus = "TAGGED" | "UNTAGGED" | "ANY";
/** Scanning type configured for a registry. */
export type ScanType = "BASIC" | "ENHANCED";
/** Frequency at which a registry scans repositories. */
export type ScanFrequency = "SCAN_ON_PUSH" | "CONTINUOUS_SCAN" | "MANUAL";
/** Encryption type of a repository. */
export type EncryptionType = "AES256" | "KMS";
/** Availability of an image layer. */
export type LayerAvailability = "AVAILABLE" | "UNAVAILABLE";
/** State of an image scan. */
export type ScanStatus =
  | "IN_PROGRESS"
  | "COMPLETE"
  | "FAILED"
  | "UNSUPPORTED_IMAGE"
  | "ACTIVE"
  | "PENDING"
  | "SCAN_ELIGIBILITY_EXPIRED"
  | "FINDINGS_UNAVAILABLE";
/** State of a lifecycle policy preview. */
export type LifecyclePolicyPreviewStatus = "IN_PROGRESS" | "COMPLETE" | "EXPIRED" | "FAILED";
/** Severity of an image scan finding. */
export type FindingSeverity = "INFORMATIONAL" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | "UNDEFINED";
/** Status of an image replication to a destination registry. */
export type ReplicationStatus = "IN_PROGRESS" | "COMPLETE" | "FAILED";

/** Identifies one image by tag and/or digest. */
export interface ImageIdentifier {
  imageDigest?: ImageDigest;
  imageTag?: ImageTag;
}

/** One key-value pair of metadata applied to a resource. */
export interface Tag {
  Key?: string;
  Value?: string;
}

/** A list of tags. */
export type TagList = Tag[];

/** Image scanning configuration of a repository. */
export interface ImageScanningConfiguration {
  scanOnPush?: boolean;
}

/** Encryption configuration of a repository. */
export interface EncryptionConfiguration {
  encryptionType: EncryptionType;
  kmsKey?: string;
}

/** An object representing an ECR repository. */
export interface Repository {
  repositoryArn?: Arn;
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  repositoryUri?: string;
  createdAt?: Timestamp;
  imageTagMutability?: ImageTagMutability;
  imageScanningConfiguration?: ImageScanningConfiguration;
  encryptionConfiguration?: EncryptionConfiguration;
}

/** An object representing an ECR image layer. */
export interface Layer {
  layerDigest?: LayerDigest;
  layerAvailability?: LayerAvailability;
  layerSize?: number;
  mediaType?: MediaType;
}

/** An object representing an ECR image. */
export interface Image {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  imageId?: ImageIdentifier;
  imageManifest?: string;
  imageManifestMediaType?: MediaType;
}

/** Details of one image returned by DescribeImages. */
export interface ImageDetail {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  imageDigest?: ImageDigest;
  imageTags?: ImageTag[];
  imageSizeInBytes?: number;
  imagePushedAt?: Timestamp;
  imageManifestMediaType?: MediaType;
}

/** A pull through cache rule. */
export interface PullThroughCacheRule {
  ecrRepositoryPrefix?: string;
  upstreamRegistryUrl?: string;
  createdAt?: Timestamp;
  registryId?: RegistryId;
}

/** One authorization token entry. */
export interface AuthorizationData {
  authorizationToken?: Base64;
  expiresAt?: Timestamp;
  proxyEndpoint?: string;
}

/** A replication destination of a replication rule. */
export interface ReplicationDestination {
  region: string;
  registryId: RegistryId;
}

/** A repository filter used by replication rules. */
export interface RepositoryFilter {
  filter: string;
  filterType: "PREFIX_MATCH";
}

/** A replication rule of a registry configuration. */
export interface ReplicationRule {
  destinations: ReplicationDestination[];
  repositoryFilters?: RepositoryFilter[];
}

/** The replication configuration of a registry. */
export interface ReplicationConfiguration {
  rules: ReplicationRule[];
}

/** A scanning repository filter. */
export interface ScanningRepositoryFilter {
  filter: string;
  filterType: "WILDCARD";
}

/** A scanning rule of a registry configuration. */
export interface RegistryScanningRule {
  scanFrequency: ScanFrequency;
  repositoryFilters: ScanningRepositoryFilter[];
}

/** The scanning configuration of a private registry. */
export interface RegistryScanningConfiguration {
  scanType?: ScanType;
  rules?: RegistryScanningRule[];
}

export interface BatchCheckLayerAvailabilityRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  layerDigests: LayerDigest[];
}

export interface BatchCheckLayerAvailabilityResponse extends JsonObject {
  layers?: Layer[];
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
  images?: Image[];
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
  createdAt?: Timestamp;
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
  repository?: Repository;
}

export interface DeleteLifecyclePolicyRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
}

export interface DeleteLifecyclePolicyResponse extends JsonObject {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  lifecyclePolicyText?: string;
  lastEvaluatedAt?: Timestamp;
}

export interface DeletePullThroughCacheRuleRequest extends JsonObject {
  ecrRepositoryPrefix: string;
  registryId?: RegistryId;
}

export interface DeletePullThroughCacheRuleResponse extends JsonObject {
  ecrRepositoryPrefix?: string;
  upstreamRegistryUrl?: string;
  createdAt?: Timestamp;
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
  repository?: Repository;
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
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface DescribeImageScanFindingsResponse extends JsonObject {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  imageId?: ImageIdentifier;
  imageScanStatus?: JsonObject;
  imageScanFindings?: JsonObject;
  nextToken?: NextToken;
}

export interface DescribeImagesRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  imageIds?: ImageIdentifier[];
  nextToken?: NextToken;
  maxResults?: MaxResults;
  filter?: { tagStatus?: TagStatus };
}

export interface DescribeImagesResponse extends JsonObject {
  imageDetails?: ImageDetail[];
  nextToken?: NextToken;
}

export interface DescribePullThroughCacheRulesRequest extends JsonObject {
  registryId?: RegistryId;
  ecrRepositoryPrefixes?: string[];
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface DescribePullThroughCacheRulesResponse extends JsonObject {
  pullThroughCacheRules?: PullThroughCacheRule[];
  nextToken?: NextToken;
}

export interface DescribeRegistryRequest extends JsonObject {}

export interface DescribeRegistryResponse extends JsonObject {
  registryId?: RegistryId;
  replicationConfiguration?: ReplicationConfiguration;
}

export interface DescribeRepositoriesRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryNames?: RepositoryName[];
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface DescribeRepositoriesResponse extends JsonObject {
  repositories?: Repository[];
  nextToken?: NextToken;
}

export interface GetAuthorizationTokenRequest extends JsonObject {
  registryIds?: RegistryId[];
}

export interface GetAuthorizationTokenResponse extends JsonObject {
  authorizationData?: AuthorizationData[];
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
  lastEvaluatedAt?: Timestamp;
}

export interface GetLifecyclePolicyPreviewRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  imageIds?: ImageIdentifier[];
  nextToken?: NextToken;
  maxResults?: number;
  filter?: { tagStatus?: TagStatus };
}

export interface GetLifecyclePolicyPreviewResponse extends JsonObject {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  lifecyclePolicyText?: string;
  status?: LifecyclePolicyPreviewStatus;
  nextToken?: NextToken;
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
  scanningConfiguration?: RegistryScanningConfiguration;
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
  nextToken?: NextToken;
  maxResults?: MaxResults;
  filter?: { tagStatus?: TagStatus };
}

export interface ListImagesResponse extends JsonObject {
  imageIds?: ImageIdentifier[];
  nextToken?: NextToken;
}

export interface ListTagsForResourceRequest extends JsonObject {
  resourceArn: Arn;
}

export interface ListTagsForResourceResponse extends JsonObject {
  tags?: TagList;
}

export interface PutImageRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  imageManifest: string;
  imageManifestMediaType?: MediaType;
  imageTag?: ImageTag;
  imageDigest?: ImageDigest;
}

export interface PutImageResponse extends JsonObject {
  image?: Image;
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
  scanType?: ScanType;
  rules?: RegistryScanningRule[];
}

export interface PutRegistryScanningConfigurationResponse extends JsonObject {
  registryScanningConfiguration?: RegistryScanningConfiguration;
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
  status?: LifecyclePolicyPreviewStatus;
}

export interface TagResourceRequest extends JsonObject {
  resourceArn: Arn;
  tags: TagList;
}

export interface UntagResourceRequest extends JsonObject {
  resourceArn: Arn;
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

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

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

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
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
 * Client for Amazon Elastic Container Registry.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class EcrClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: EcrClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://api.ecr.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
  }

  private async invoke<T>(
    operationId: OperationId,
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const path = appendQuery(this.operationPath(operationId), query ?? {});
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new EcrApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof EcrApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Checks the availability of one or more image layers in a repository. */
  batchCheckLayerAvailability(
    body: BatchCheckLayerAvailabilityRequest,
    options?: RequestOptions
  ): Promise<BatchCheckLayerAvailabilityResponse> {
    return this.invoke<BatchCheckLayerAvailabilityResponse>(
      "BatchCheckLayerAvailability",
      body,
      options
    );
  }

  /** Deletes a list of specified images within a repository. */
  batchDeleteImage(
    body: BatchDeleteImageRequest,
    options?: RequestOptions
  ): Promise<BatchDeleteImageResponse> {
    return this.invoke<BatchDeleteImageResponse>("BatchDeleteImage", body, options);
  }

  /** Gets detailed information for images specified by tag or digest. */
  batchGetImage(
    body: BatchGetImageRequest,
    options?: RequestOptions
  ): Promise<BatchGetImageResponse> {
    return this.invoke<BatchGetImageResponse>("BatchGetImage", body, options);
  }

  /** Gets the scanning configuration for one or more repositories. */
  batchGetRepositoryScanningConfiguration(
    body: BatchGetRepositoryScanningConfigurationRequest,
    options?: RequestOptions
  ): Promise<BatchGetRepositoryScanningConfigurationResponse> {
    return this.invoke<BatchGetRepositoryScanningConfigurationResponse>(
      "BatchGetRepositoryScanningConfiguration",
      body,
      options
    );
  }

  /** Informs ECR that an image layer upload has completed. */
  completeLayerUpload(
    body: CompleteLayerUploadRequest,
    options?: RequestOptions
  ): Promise<CompleteLayerUploadResponse> {
    return this.invoke<CompleteLayerUploadResponse>("CompleteLayerUpload", body, options);
  }

  /** Creates a pull through cache rule. */
  createPullThroughCacheRule(
    body: CreatePullThroughCacheRuleRequest,
    options?: RequestOptions
  ): Promise<CreatePullThroughCacheRuleResponse> {
    return this.invoke<CreatePullThroughCacheRuleResponse>(
      "CreatePullThroughCacheRule",
      body,
      options
    );
  }

  /** Creates a repository. */
  createRepository(
    body: CreateRepositoryRequest,
    options?: RequestOptions
  ): Promise<CreateRepositoryResponse> {
    return this.invoke<CreateRepositoryResponse>("CreateRepository", body, options);
  }

  /** Deletes the lifecycle policy of a repository. */
  deleteLifecyclePolicy(
    body: DeleteLifecyclePolicyRequest,
    options?: RequestOptions
  ): Promise<DeleteLifecyclePolicyResponse> {
    return this.invoke<DeleteLifecyclePolicyResponse>("DeleteLifecyclePolicy", body, options);
  }

  /** Deletes a pull through cache rule. */
  deletePullThroughCacheRule(
    body: DeletePullThroughCacheRuleRequest,
    options?: RequestOptions
  ): Promise<DeletePullThroughCacheRuleResponse> {
    return this.invoke<DeletePullThroughCacheRuleResponse>(
      "DeletePullThroughCacheRule",
      body,
      options
    );
  }

  /** Deletes the registry permissions policy. */
  deleteRegistryPolicy(
    body: DeleteRegistryPolicyRequest = {},
    options?: RequestOptions
  ): Promise<DeleteRegistryPolicyResponse> {
    return this.invoke<DeleteRegistryPolicyResponse>("DeleteRegistryPolicy", body, options);
  }

  /** Deletes a repository. */
  deleteRepository(
    body: DeleteRepositoryRequest,
    options?: RequestOptions
  ): Promise<DeleteRepositoryResponse> {
    return this.invoke<DeleteRepositoryResponse>("DeleteRepository", body, options);
  }

  /** Deletes the repository policy of a repository. */
  deleteRepositoryPolicy(
    body: DeleteRepositoryPolicyRequest,
    options?: RequestOptions
  ): Promise<DeleteRepositoryPolicyResponse> {
    return this.invoke<DeleteRepositoryPolicyResponse>("DeleteRepositoryPolicy", body, options);
  }

  /** Returns the replication status for a specified image. */
  describeImageReplicationStatus(
    body: DescribeImageReplicationStatusRequest,
    options?: RequestOptions
  ): Promise<DescribeImageReplicationStatusResponse> {
    return this.invoke<DescribeImageReplicationStatusResponse>(
      "DescribeImageReplicationStatus",
      body,
      options
    );
  }

  /** Returns the scan findings for the specified image. */
  describeImageScanFindings(
    body: DescribeImageScanFindingsRequest,
    options?: RequestOptions
  ): Promise<DescribeImageScanFindingsResponse> {
    return this.invoke<DescribeImageScanFindingsResponse>(
      "DescribeImageScanFindings",
      body,
      options,
      { maxResults: body.maxResults, nextToken: body.nextToken }
    );
  }

  /** Returns metadata about the images in a repository. */
  describeImages(
    body: DescribeImagesRequest,
    options?: RequestOptions
  ): Promise<DescribeImagesResponse> {
    return this.invoke<DescribeImagesResponse>("DescribeImages", body, options, {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
  }

  /** Returns the pull through cache rules for a registry. */
  describePullThroughCacheRules(
    body: DescribePullThroughCacheRulesRequest = {},
    options?: RequestOptions
  ): Promise<DescribePullThroughCacheRulesResponse> {
    return this.invoke<DescribePullThroughCacheRulesResponse>(
      "DescribePullThroughCacheRules",
      body,
      options,
      { maxResults: body.maxResults, nextToken: body.nextToken }
    );
  }

  /** Describes the settings for a registry. */
  describeRegistry(
    body: DescribeRegistryRequest = {},
    options?: RequestOptions
  ): Promise<DescribeRegistryResponse> {
    return this.invoke<DescribeRegistryResponse>("DescribeRegistry", body, options);
  }

  /** Describes image repositories in a registry. */
  describeRepositories(
    body: DescribeRepositoriesRequest = {},
    options?: RequestOptions
  ): Promise<DescribeRepositoriesResponse> {
    return this.invoke<DescribeRepositoriesResponse>("DescribeRepositories", body, options, {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
  }

  /** Retrieves an authorization token for a registry. */
  getAuthorizationToken(
    body: GetAuthorizationTokenRequest = {},
    options?: RequestOptions
  ): Promise<GetAuthorizationTokenResponse> {
    return this.invoke<GetAuthorizationTokenResponse>("GetAuthorizationToken", body, options);
  }

  /** Retrieves the pre-signed S3 download URL of an image layer. */
  getDownloadUrlForLayer(
    body: GetDownloadUrlForLayerRequest,
    options?: RequestOptions
  ): Promise<GetDownloadUrlForLayerResponse> {
    return this.invoke<GetDownloadUrlForLayerResponse>("GetDownloadUrlForLayer", body, options);
  }

  /** Retrieves the lifecycle policy of a repository. */
  getLifecyclePolicy(
    body: GetLifecyclePolicyRequest,
    options?: RequestOptions
  ): Promise<GetLifecyclePolicyResponse> {
    return this.invoke<GetLifecyclePolicyResponse>("GetLifecyclePolicy", body, options);
  }

  /** Retrieves the results of a lifecycle policy preview request. */
  getLifecyclePolicyPreview(
    body: GetLifecyclePolicyPreviewRequest,
    options?: RequestOptions
  ): Promise<GetLifecyclePolicyPreviewResponse> {
    return this.invoke<GetLifecyclePolicyPreviewResponse>(
      "GetLifecyclePolicyPreview",
      body,
      options,
      { maxResults: body.maxResults, nextToken: body.nextToken }
    );
  }

  /** Retrieves the permissions policy for a registry. */
  getRegistryPolicy(
    body: GetRegistryPolicyRequest = {},
    options?: RequestOptions
  ): Promise<GetRegistryPolicyResponse> {
    return this.invoke<GetRegistryPolicyResponse>("GetRegistryPolicy", body, options);
  }

  /** Retrieves the scanning configuration for a registry. */
  getRegistryScanningConfiguration(
    body: GetRegistryScanningConfigurationRequest = {},
    options?: RequestOptions
  ): Promise<GetRegistryScanningConfigurationResponse> {
    return this.invoke<GetRegistryScanningConfigurationResponse>(
      "GetRegistryScanningConfiguration",
      body,
      options
    );
  }

  /** Retrieves the repository policy of a repository. */
  getRepositoryPolicy(
    body: GetRepositoryPolicyRequest,
    options?: RequestOptions
  ): Promise<GetRepositoryPolicyResponse> {
    return this.invoke<GetRepositoryPolicyResponse>("GetRepositoryPolicy", body, options);
  }

  /** Notifies ECR that you intend to upload an image layer. */
  initiateLayerUpload(
    body: InitiateLayerUploadRequest,
    options?: RequestOptions
  ): Promise<InitiateLayerUploadResponse> {
    return this.invoke<InitiateLayerUploadResponse>("InitiateLayerUpload", body, options);
  }

  /** Lists all the image IDs for a repository. */
  listImages(body: ListImagesRequest, options?: RequestOptions): Promise<ListImagesResponse> {
    return this.invoke<ListImagesResponse>("ListImages", body, options, {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
  }

  /** Lists the tags for an ECR resource. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.invoke<ListTagsForResourceResponse>("ListTagsForResource", body, options);
  }

  /** Creates or updates the image manifest and tags associated with an image. */
  putImage(body: PutImageRequest, options?: RequestOptions): Promise<PutImageResponse> {
    return this.invoke<PutImageResponse>("PutImage", body, options);
  }

  /** Updates the image scanning configuration for a repository. */
  putImageScanningConfiguration(
    body: PutImageScanningConfigurationRequest,
    options?: RequestOptions
  ): Promise<PutImageScanningConfigurationResponse> {
    return this.invoke<PutImageScanningConfigurationResponse>(
      "PutImageScanningConfiguration",
      body,
      options
    );
  }

  /** Updates the image tag mutability settings for a repository. */
  putImageTagMutability(
    body: PutImageTagMutabilityRequest,
    options?: RequestOptions
  ): Promise<PutImageTagMutabilityResponse> {
    return this.invoke<PutImageTagMutabilityResponse>("PutImageTagMutability", body, options);
  }

  /** Creates or updates the lifecycle policy of a repository. */
  putLifecyclePolicy(
    body: PutLifecyclePolicyRequest,
    options?: RequestOptions
  ): Promise<PutLifecyclePolicyResponse> {
    return this.invoke<PutLifecyclePolicyResponse>("PutLifecyclePolicy", body, options);
  }

  /** Creates or updates the permissions policy for a registry. */
  putRegistryPolicy(
    body: PutRegistryPolicyRequest,
    options?: RequestOptions
  ): Promise<PutRegistryPolicyResponse> {
    return this.invoke<PutRegistryPolicyResponse>("PutRegistryPolicy", body, options);
  }

  /** Creates or updates the scanning configuration for a private registry. */
  putRegistryScanningConfiguration(
    body: PutRegistryScanningConfigurationRequest = {},
    options?: RequestOptions
  ): Promise<PutRegistryScanningConfigurationResponse> {
    return this.invoke<PutRegistryScanningConfigurationResponse>(
      "PutRegistryScanningConfiguration",
      body,
      options
    );
  }

  /** Creates or updates the replication configuration for a registry. */
  putReplicationConfiguration(
    body: PutReplicationConfigurationRequest,
    options?: RequestOptions
  ): Promise<PutReplicationConfigurationResponse> {
    return this.invoke<PutReplicationConfigurationResponse>(
      "PutReplicationConfiguration",
      body,
      options
    );
  }

  /** Applies a repository policy to the specified repository. */
  setRepositoryPolicy(
    body: SetRepositoryPolicyRequest,
    options?: RequestOptions
  ): Promise<SetRepositoryPolicyResponse> {
    return this.invoke<SetRepositoryPolicyResponse>("SetRepositoryPolicy", body, options);
  }

  /** Starts an image vulnerability scan. */
  startImageScan(
    body: StartImageScanRequest,
    options?: RequestOptions
  ): Promise<StartImageScanResponse> {
    return this.invoke<StartImageScanResponse>("StartImageScan", body, options);
  }

  /** Starts a preview of a lifecycle policy for a repository. */
  startLifecyclePolicyPreview(
    body: StartLifecyclePolicyPreviewRequest,
    options?: RequestOptions
  ): Promise<StartLifecyclePolicyPreviewResponse> {
    return this.invoke<StartLifecyclePolicyPreviewResponse>(
      "StartLifecyclePolicyPreview",
      body,
      options
    );
  }

  /** Adds specified tags to a resource with the specified ARN. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("TagResource", body, options);
  }

  /** Deletes specified tags from a resource. */
  untagResource(body: UntagResourceRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("UntagResource", body, options);
  }

  /** Uploads an image layer part to ECR. */
  uploadLayerPart(
    body: UploadLayerPartRequest,
    options?: RequestOptions
  ): Promise<UploadLayerPartResponse> {
    return this.invoke<UploadLayerPartResponse>("UploadLayerPart", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: EcrClientConfig = {}): EcrClient {
  return new EcrClient(config);
}
