/**
 * Zero-dependency TypeScript SDK for Amazon Elastic Container Registry
 * (2015-09-21).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation and a JSON body.
 */
import { requestPath, SERVICE_TARGET_PREFIX, type OperationId, type OperationResults } from "./operations";
import { resolveSameOrigin } from "./url";
import type { EcrClientConfig, JsonObject, RequestOptions } from "./types";
import type * as Model from "./models";

export type { EcrClientConfig, EndpointSpec, JsonObject, RequestOptions } from "./types";
export type * from "./models";
export { SERVICE_TARGET_PREFIX } from "./operations";

/** Default AWS region of the service endpoint. */
export const DEFAULT_REGION = "us-east-1";
/** Default service endpoint of the us-east-1 registry. */
export const DEFAULT_BASE_URL = `https://api.ecr.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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

  /**
   * Invokes one operation by id, retrying throttling and transient failures
   * with `Retry-After` aware backoff while honouring timeouts and aborts.
   */
  async call<K extends OperationId>(
    operationId: K,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<OperationResults[K]> {
    const url = this.buildUrl(requestPath(operationId, body ?? {}));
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
          return parsed as OperationResults[K];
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
    body: Model.BatchCheckLayerAvailabilityRequest,
    options?: RequestOptions
  ): Promise<Model.BatchCheckLayerAvailabilityResponse> {
    return this.call("BatchCheckLayerAvailability", body, options);
  }

  /** Deletes a list of specified images within a repository. */
  batchDeleteImage(
    body: Model.BatchDeleteImageRequest,
    options?: RequestOptions
  ): Promise<Model.BatchDeleteImageResponse> {
    return this.call("BatchDeleteImage", body, options);
  }

  /** Gets detailed information for images specified by tag or digest. */
  batchGetImage(
    body: Model.BatchGetImageRequest,
    options?: RequestOptions
  ): Promise<Model.BatchGetImageResponse> {
    return this.call("BatchGetImage", body, options);
  }

  /** Gets the scanning configuration for one or more repositories. */
  batchGetRepositoryScanningConfiguration(
    body: Model.BatchGetRepositoryScanningConfigurationRequest,
    options?: RequestOptions
  ): Promise<Model.BatchGetRepositoryScanningConfigurationResponse> {
    return this.call("BatchGetRepositoryScanningConfiguration", body, options);
  }

  /** Informs ECR that an image layer upload has completed. */
  completeLayerUpload(
    body: Model.CompleteLayerUploadRequest,
    options?: RequestOptions
  ): Promise<Model.CompleteLayerUploadResponse> {
    return this.call("CompleteLayerUpload", body, options);
  }

  /** Creates a pull through cache rule. */
  createPullThroughCacheRule(
    body: Model.CreatePullThroughCacheRuleRequest,
    options?: RequestOptions
  ): Promise<Model.CreatePullThroughCacheRuleResponse> {
    return this.call("CreatePullThroughCacheRule", body, options);
  }

  /** Creates a repository. */
  createRepository(
    body: Model.CreateRepositoryRequest,
    options?: RequestOptions
  ): Promise<Model.CreateRepositoryResponse> {
    return this.call("CreateRepository", body, options);
  }

  /** Deletes the lifecycle policy of a repository. */
  deleteLifecyclePolicy(
    body: Model.DeleteLifecyclePolicyRequest,
    options?: RequestOptions
  ): Promise<Model.DeleteLifecyclePolicyResponse> {
    return this.call("DeleteLifecyclePolicy", body, options);
  }

  /** Deletes a pull through cache rule. */
  deletePullThroughCacheRule(
    body: Model.DeletePullThroughCacheRuleRequest,
    options?: RequestOptions
  ): Promise<Model.DeletePullThroughCacheRuleResponse> {
    return this.call("DeletePullThroughCacheRule", body, options);
  }

  /** Deletes the registry permissions policy. */
  deleteRegistryPolicy(
    body: Model.DeleteRegistryPolicyRequest = {},
    options?: RequestOptions
  ): Promise<Model.DeleteRegistryPolicyResponse> {
    return this.call("DeleteRegistryPolicy", body, options);
  }

  /** Deletes a repository. */
  deleteRepository(
    body: Model.DeleteRepositoryRequest,
    options?: RequestOptions
  ): Promise<Model.DeleteRepositoryResponse> {
    return this.call("DeleteRepository", body, options);
  }

  /** Deletes the repository policy of a repository. */
  deleteRepositoryPolicy(
    body: Model.DeleteRepositoryPolicyRequest,
    options?: RequestOptions
  ): Promise<Model.DeleteRepositoryPolicyResponse> {
    return this.call("DeleteRepositoryPolicy", body, options);
  }

  /** Returns the replication status for a specified image. */
  describeImageReplicationStatus(
    body: Model.DescribeImageReplicationStatusRequest,
    options?: RequestOptions
  ): Promise<Model.DescribeImageReplicationStatusResponse> {
    return this.call("DescribeImageReplicationStatus", body, options);
  }

  /** Returns the scan findings for the specified image. */
  describeImageScanFindings(
    body: Model.DescribeImageScanFindingsRequest,
    options?: RequestOptions
  ): Promise<Model.DescribeImageScanFindingsResponse> {
    return this.call("DescribeImageScanFindings", body, options);
  }

  /** Returns metadata about the images in a repository. */
  describeImages(
    body: Model.DescribeImagesRequest,
    options?: RequestOptions
  ): Promise<Model.DescribeImagesResponse> {
    return this.call("DescribeImages", body, options);
  }

  /** Returns the pull through cache rules for a registry. */
  describePullThroughCacheRules(
    body: Model.DescribePullThroughCacheRulesRequest = {},
    options?: RequestOptions
  ): Promise<Model.DescribePullThroughCacheRulesResponse> {
    return this.call("DescribePullThroughCacheRules", body, options);
  }

  /** Describes the settings for a registry. */
  describeRegistry(
    body: Model.DescribeRegistryRequest = {},
    options?: RequestOptions
  ): Promise<Model.DescribeRegistryResponse> {
    return this.call("DescribeRegistry", body, options);
  }

  /** Describes image repositories in a registry. */
  describeRepositories(
    body: Model.DescribeRepositoriesRequest = {},
    options?: RequestOptions
  ): Promise<Model.DescribeRepositoriesResponse> {
    return this.call("DescribeRepositories", body, options);
  }

  /** Retrieves an authorization token for a registry. */
  getAuthorizationToken(
    body: Model.GetAuthorizationTokenRequest = {},
    options?: RequestOptions
  ): Promise<Model.GetAuthorizationTokenResponse> {
    return this.call("GetAuthorizationToken", body, options);
  }

  /** Retrieves the pre-signed S3 download URL of an image layer. */
  getDownloadUrlForLayer(
    body: Model.GetDownloadUrlForLayerRequest,
    options?: RequestOptions
  ): Promise<Model.GetDownloadUrlForLayerResponse> {
    return this.call("GetDownloadUrlForLayer", body, options);
  }

  /** Retrieves the lifecycle policy of a repository. */
  getLifecyclePolicy(
    body: Model.GetLifecyclePolicyRequest,
    options?: RequestOptions
  ): Promise<Model.GetLifecyclePolicyResponse> {
    return this.call("GetLifecyclePolicy", body, options);
  }

  /** Retrieves the results of a lifecycle policy preview request. */
  getLifecyclePolicyPreview(
    body: Model.GetLifecyclePolicyPreviewRequest,
    options?: RequestOptions
  ): Promise<Model.GetLifecyclePolicyPreviewResponse> {
    return this.call("GetLifecyclePolicyPreview", body, options);
  }

  /** Retrieves the permissions policy for a registry. */
  getRegistryPolicy(
    body: Model.GetRegistryPolicyRequest = {},
    options?: RequestOptions
  ): Promise<Model.GetRegistryPolicyResponse> {
    return this.call("GetRegistryPolicy", body, options);
  }

  /** Retrieves the scanning configuration for a registry. */
  getRegistryScanningConfiguration(
    body: Model.GetRegistryScanningConfigurationRequest = {},
    options?: RequestOptions
  ): Promise<Model.GetRegistryScanningConfigurationResponse> {
    return this.call("GetRegistryScanningConfiguration", body, options);
  }

  /** Retrieves the repository policy of a repository. */
  getRepositoryPolicy(
    body: Model.GetRepositoryPolicyRequest,
    options?: RequestOptions
  ): Promise<Model.GetRepositoryPolicyResponse> {
    return this.call("GetRepositoryPolicy", body, options);
  }

  /** Notifies ECR that you intend to upload an image layer. */
  initiateLayerUpload(
    body: Model.InitiateLayerUploadRequest,
    options?: RequestOptions
  ): Promise<Model.InitiateLayerUploadResponse> {
    return this.call("InitiateLayerUpload", body, options);
  }

  /** Lists all the image IDs for a repository. */
  listImages(
    body: Model.ListImagesRequest,
    options?: RequestOptions
  ): Promise<Model.ListImagesResponse> {
    return this.call("ListImages", body, options);
  }

  /** Lists the tags for an ECR resource. */
  listTagsForResource(
    body: Model.ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<Model.ListTagsForResourceResponse> {
    return this.call("ListTagsForResource", body, options);
  }

  /** Creates or updates the image manifest and tags associated with an image. */
  putImage(body: Model.PutImageRequest, options?: RequestOptions): Promise<Model.PutImageResponse> {
    return this.call("PutImage", body, options);
  }

  /** Updates the image scanning configuration for a repository. */
  putImageScanningConfiguration(
    body: Model.PutImageScanningConfigurationRequest,
    options?: RequestOptions
  ): Promise<Model.PutImageScanningConfigurationResponse> {
    return this.call("PutImageScanningConfiguration", body, options);
  }

  /** Updates the image tag mutability settings for a repository. */
  putImageTagMutability(
    body: Model.PutImageTagMutabilityRequest,
    options?: RequestOptions
  ): Promise<Model.PutImageTagMutabilityResponse> {
    return this.call("PutImageTagMutability", body, options);
  }

  /** Creates or updates the lifecycle policy of a repository. */
  putLifecyclePolicy(
    body: Model.PutLifecyclePolicyRequest,
    options?: RequestOptions
  ): Promise<Model.PutLifecyclePolicyResponse> {
    return this.call("PutLifecyclePolicy", body, options);
  }

  /** Creates or updates the permissions policy for a registry. */
  putRegistryPolicy(
    body: Model.PutRegistryPolicyRequest,
    options?: RequestOptions
  ): Promise<Model.PutRegistryPolicyResponse> {
    return this.call("PutRegistryPolicy", body, options);
  }

  /** Creates or updates the scanning configuration for a private registry. */
  putRegistryScanningConfiguration(
    body: Model.PutRegistryScanningConfigurationRequest = {},
    options?: RequestOptions
  ): Promise<Model.PutRegistryScanningConfigurationResponse> {
    return this.call("PutRegistryScanningConfiguration", body, options);
  }

  /** Creates or updates the replication configuration for a registry. */
  putReplicationConfiguration(
    body: Model.PutReplicationConfigurationRequest,
    options?: RequestOptions
  ): Promise<Model.PutReplicationConfigurationResponse> {
    return this.call("PutReplicationConfiguration", body, options);
  }

  /** Applies a repository policy to the specified repository. */
  setRepositoryPolicy(
    body: Model.SetRepositoryPolicyRequest,
    options?: RequestOptions
  ): Promise<Model.SetRepositoryPolicyResponse> {
    return this.call("SetRepositoryPolicy", body, options);
  }

  /** Starts an image vulnerability scan. */
  startImageScan(
    body: Model.StartImageScanRequest,
    options?: RequestOptions
  ): Promise<Model.StartImageScanResponse> {
    return this.call("StartImageScan", body, options);
  }

  /** Starts a preview of a lifecycle policy for a repository. */
  startLifecyclePolicyPreview(
    body: Model.StartLifecyclePolicyPreviewRequest,
    options?: RequestOptions
  ): Promise<Model.StartLifecyclePolicyPreviewResponse> {
    return this.call("StartLifecyclePolicyPreview", body, options);
  }

  /** Adds specified tags to a resource with the specified ARN. */
  tagResource(
    body: Model.TagResourceRequest,
    options?: RequestOptions
  ): Promise<Model.EmptyResultLike> {
    return this.call("TagResource", body, options);
  }

  /** Deletes specified tags from a resource. */
  untagResource(
    body: Model.UntagResourceRequest,
    options?: RequestOptions
  ): Promise<Model.EmptyResultLike> {
    return this.call("UntagResource", body, options);
  }

  /** Uploads an image layer part to ECR. */
  uploadLayerPart(
    body: Model.UploadLayerPartRequest,
    options?: RequestOptions
  ): Promise<Model.UploadLayerPartResponse> {
    return this.call("UploadLayerPart", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: EcrClientConfig = {}): EcrClient {
  return new EcrClient(config);
}
