/**
 * Zero-dependency TypeScript SDK for Amazon Elastic Container Registry Public
 * (2020-10-30).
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

/** Configuration for {@link EcrPublicClient}. */
export interface EcrPublicClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class EcrPublicApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "EcrPublicApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const SERVICE_TARGET_PREFIX = "SpencerFrontendService";
export const DEFAULT_BASE_URL = `https://api.ecr-public.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name of an ECR Public resource. */
export type Arn = string;
/** AWS account ID (or registry alias) of a registry. */
export type RegistryId = string;
/** Namespaced name of a repository, e.g. `project-a/nginx-web-app`. */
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
/** Media type of an image manifest, layer or artifact. */
export type MediaType = string;
/** Byte offset inside an image layer. */
export type PartSize = number;

/** Availability of an image layer in a registry. */
export type LayerAvailability = "AVAILABLE" | "UNAVAILABLE";
/** Status of a public registry alias. */
export type RegistryAliasStatus = "ACTIVE" | "PENDING" | "REJECTED";
/** Failure code of one image in a batch operation. */
export type ImageFailureCode =
  | "InvalidImageDigest"
  | "InvalidImageTag"
  | "ImageTagDoesNotMatchDigest"
  | "ImageNotFound"
  | "MissingDigestAndTag"
  | "ImageReferencedByManifestList"
  | "KmsError";
/** Failure code of one layer in a batch operation. */
export type LayerFailureCode = "InvalidLayerDigest" | "MissingLayerDigest";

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

/** An object representing an Amazon ECR Public repository. */
export interface Repository {
  repositoryArn?: Arn;
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  repositoryUri?: string;
  createdAt?: Timestamp;
}

/** Catalog data of a repository that is visible in the Public Gallery. */
export interface RepositoryCatalogData {
  description?: string;
  architectures?: string[];
  operatingSystems?: string[];
  logoUrl?: string;
  aboutText?: string;
  usageText?: string;
  marketplaceCertified?: boolean;
}

/** Catalog data supplied when creating or updating a repository. */
export interface RepositoryCatalogDataInput {
  description?: string;
  architectures?: string[];
  operatingSystems?: string[];
  logoImageBlob?: string;
  aboutText?: string;
  usageText?: string;
}

/** Catalog metadata of a public registry. */
export interface RegistryCatalogData {
  displayName?: string;
}

/** An alias of a public registry. */
export interface RegistryAlias {
  name: string;
  status: RegistryAliasStatus;
  primaryRegistryAlias: boolean;
  defaultRegistryAlias: boolean;
}

/** The details of a public registry. */
export interface Registry {
  registryId: RegistryId;
  registryArn: Arn;
  registryUri: string;
  verified: boolean;
  aliases: RegistryAlias[];
}

/** An object representing an Amazon ECR Public image layer. */
export interface Layer {
  layerDigest?: LayerDigest;
  layerAvailability?: LayerAvailability;
  layerSize?: number;
  mediaType?: MediaType;
}

/** Failure of one layer in a batch operation. */
export interface LayerFailure {
  layerDigest?: string;
  failureCode?: LayerFailureCode;
  failureReason?: string;
}

/** Failure of one image in a batch operation. */
export interface ImageFailure {
  imageId?: ImageIdentifier;
  failureCode?: ImageFailureCode;
  failureReason?: string;
}

/** An object representing an Amazon ECR Public image. */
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
  artifactMediaType?: MediaType;
}

/** Details of an image referenced by a tag. */
export interface ReferencedImageDetail {
  imageDigest?: ImageDigest;
  imageSizeInBytes?: number;
  imagePushedAt?: Timestamp;
  imageManifestMediaType?: MediaType;
  artifactMediaType?: MediaType;
}

/** Tag details of one image. */
export interface ImageTagDetail {
  imageTag?: ImageTag;
  createdAt?: Timestamp;
  imageDetail?: ReferencedImageDetail;
}

/** Authorization token data of a public registry. */
export interface AuthorizationData {
  authorizationToken?: Base64;
  expiresAt?: Timestamp;
}

export interface BatchCheckLayerAvailabilityRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  layerDigests: LayerDigest[];
}

export interface BatchCheckLayerAvailabilityResponse extends JsonObject {
  layers?: Layer[];
  failures?: LayerFailure[];
}

export interface BatchDeleteImageRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  imageIds: ImageIdentifier[];
}

export interface BatchDeleteImageResponse extends JsonObject {
  imageIds?: ImageIdentifier[];
  failures?: ImageFailure[];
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

export interface CreateRepositoryRequest extends JsonObject {
  repositoryName: RepositoryName;
  catalogData?: RepositoryCatalogDataInput;
  tags?: TagList;
}

export interface CreateRepositoryResponse extends JsonObject {
  repository?: Repository;
  catalogData?: RepositoryCatalogData;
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

export interface DescribeImageTagsRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface DescribeImageTagsResponse extends JsonObject {
  imageTagDetails?: ImageTagDetail[];
  nextToken?: NextToken;
}

export interface DescribeImagesRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  imageIds?: ImageIdentifier[];
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface DescribeImagesResponse extends JsonObject {
  imageDetails?: ImageDetail[];
  nextToken?: NextToken;
}

export interface DescribeRegistriesRequest extends JsonObject {
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface DescribeRegistriesResponse extends JsonObject {
  registries: Registry[];
  nextToken?: NextToken;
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

export interface GetAuthorizationTokenRequest extends JsonObject {}

export interface GetAuthorizationTokenResponse extends JsonObject {
  authorizationData?: AuthorizationData;
}

export interface GetRegistryCatalogDataRequest extends JsonObject {}

export interface GetRegistryCatalogDataResponse extends JsonObject {
  registryCatalogData: RegistryCatalogData;
}

export interface GetRepositoryCatalogDataRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
}

export interface GetRepositoryCatalogDataResponse extends JsonObject {
  catalogData?: RepositoryCatalogData;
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
  partSize?: PartSize;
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

export interface PutRegistryCatalogDataRequest extends JsonObject {
  displayName?: string;
}

export interface PutRegistryCatalogDataResponse extends JsonObject {
  registryCatalogData: RegistryCatalogData;
}

export interface PutRepositoryCatalogDataRequest extends JsonObject {
  registryId?: RegistryId;
  repositoryName: RepositoryName;
  catalogData: RepositoryCatalogDataInput;
}

export interface PutRepositoryCatalogDataResponse extends JsonObject {
  catalogData?: RepositoryCatalogData;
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
  partFirstByte: PartSize;
  partLastByte: PartSize;
  layerPartBlob: Base64;
}

export interface UploadLayerPartResponse extends JsonObject {
  registryId?: RegistryId;
  repositoryName?: RepositoryName;
  uploadId?: UploadId;
  lastByteReceived?: PartSize;
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "BatchCheckLayerAvailability",
  "BatchDeleteImage",
  "CompleteLayerUpload",
  "CreateRepository",
  "DeleteRepository",
  "DeleteRepositoryPolicy",
  "DescribeImageTags",
  "DescribeImages",
  "DescribeRegistries",
  "DescribeRepositories",
  "GetAuthorizationToken",
  "GetRegistryCatalogData",
  "GetRepositoryCatalogData",
  "GetRepositoryPolicy",
  "InitiateLayerUpload",
  "ListTagsForResource",
  "PutImage",
  "PutRegistryCatalogData",
  "PutRepositoryCatalogData",
  "SetRepositoryPolicy",
  "TagResource",
  "UntagResource",
  "UploadLayerPart",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Path of one operation, including its `X-Amz-Target` selector. */
export function operationPath(operationId: OperationId): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: operationPath(operationId),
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
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for Amazon Elastic Container Registry Public.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class EcrPublicClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: EcrPublicClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://api.ecr-public.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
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

  private async invoke<T>(
    operationId: OperationId,
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const path = appendQuery(operationPath(operationId), query ?? {});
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
        throw new EcrPublicApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof EcrPublicApiError || external?.aborted === true) {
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

  /** Informs Amazon ECR that an image layer upload has completed. */
  completeLayerUpload(
    body: CompleteLayerUploadRequest,
    options?: RequestOptions
  ): Promise<CompleteLayerUploadResponse> {
    return this.invoke<CompleteLayerUploadResponse>("CompleteLayerUpload", body, options);
  }

  /** Creates a repository in a public registry. */
  createRepository(
    body: CreateRepositoryRequest,
    options?: RequestOptions
  ): Promise<CreateRepositoryResponse> {
    return this.invoke<CreateRepositoryResponse>("CreateRepository", body, options);
  }

  /** Deletes a repository, optionally forcing deletion of its images. */
  deleteRepository(
    body: DeleteRepositoryRequest,
    options?: RequestOptions
  ): Promise<DeleteRepositoryResponse> {
    return this.invoke<DeleteRepositoryResponse>("DeleteRepository", body, options);
  }

  /** Deletes the repository policy associated with a repository. */
  deleteRepositoryPolicy(
    body: DeleteRepositoryPolicyRequest,
    options?: RequestOptions
  ): Promise<DeleteRepositoryPolicyResponse> {
    return this.invoke<DeleteRepositoryPolicyResponse>("DeleteRepositoryPolicy", body, options);
  }

  /** Returns the image tag details for a repository in a public registry. */
  describeImageTags(
    body: DescribeImageTagsRequest,
    options?: RequestOptions
  ): Promise<DescribeImageTagsResponse> {
    return this.invoke<DescribeImageTagsResponse>("DescribeImageTags", body, options, {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
  }

  /** Returns metadata about the images in a repository in a public registry. */
  describeImages(
    body: DescribeImagesRequest,
    options?: RequestOptions
  ): Promise<DescribeImagesResponse> {
    return this.invoke<DescribeImagesResponse>("DescribeImages", body, options, {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
  }

  /** Returns details for a public registry. */
  describeRegistries(
    body: DescribeRegistriesRequest = {},
    options?: RequestOptions
  ): Promise<DescribeRegistriesResponse> {
    return this.invoke<DescribeRegistriesResponse>("DescribeRegistries", body, options, {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
  }

  /** Describes repositories that are in a public registry. */
  describeRepositories(
    body: DescribeRepositoriesRequest = {},
    options?: RequestOptions
  ): Promise<DescribeRepositoriesResponse> {
    return this.invoke<DescribeRepositoriesResponse>("DescribeRepositories", body, options, {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
  }

  /** Retrieves an authorization token for a public registry. */
  getAuthorizationToken(
    body: GetAuthorizationTokenRequest = {},
    options?: RequestOptions
  ): Promise<GetAuthorizationTokenResponse> {
    return this.invoke<GetAuthorizationTokenResponse>("GetAuthorizationToken", body, options);
  }

  /** Retrieves catalog metadata for a public registry. */
  getRegistryCatalogData(
    body: GetRegistryCatalogDataRequest = {},
    options?: RequestOptions
  ): Promise<GetRegistryCatalogDataResponse> {
    return this.invoke<GetRegistryCatalogDataResponse>("GetRegistryCatalogData", body, options);
  }

  /** Retrieves catalog metadata for a repository in a public registry. */
  getRepositoryCatalogData(
    body: GetRepositoryCatalogDataRequest,
    options?: RequestOptions
  ): Promise<GetRepositoryCatalogDataResponse> {
    return this.invoke<GetRepositoryCatalogDataResponse>("GetRepositoryCatalogData", body, options);
  }

  /** Retrieves the repository policy for the specified repository. */
  getRepositoryPolicy(
    body: GetRepositoryPolicyRequest,
    options?: RequestOptions
  ): Promise<GetRepositoryPolicyResponse> {
    return this.invoke<GetRepositoryPolicyResponse>("GetRepositoryPolicy", body, options);
  }

  /** Notifies Amazon ECR that you intend to upload an image layer. */
  initiateLayerUpload(
    body: InitiateLayerUploadRequest,
    options?: RequestOptions
  ): Promise<InitiateLayerUploadResponse> {
    return this.invoke<InitiateLayerUploadResponse>("InitiateLayerUpload", body, options);
  }

  /** Lists the tags for an Amazon ECR Public resource. */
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

  /** Creates or updates the catalog data for a public registry. */
  putRegistryCatalogData(
    body: PutRegistryCatalogDataRequest = {},
    options?: RequestOptions
  ): Promise<PutRegistryCatalogDataResponse> {
    return this.invoke<PutRegistryCatalogDataResponse>("PutRegistryCatalogData", body, options);
  }

  /** Creates or updates the catalog data for a repository in a public registry. */
  putRepositoryCatalogData(
    body: PutRepositoryCatalogDataRequest,
    options?: RequestOptions
  ): Promise<PutRepositoryCatalogDataResponse> {
    return this.invoke<PutRepositoryCatalogDataResponse>("PutRepositoryCatalogData", body, options);
  }

  /** Applies a repository policy to the specified public repository. */
  setRepositoryPolicy(
    body: SetRepositoryPolicyRequest,
    options?: RequestOptions
  ): Promise<SetRepositoryPolicyResponse> {
    return this.invoke<SetRepositoryPolicyResponse>("SetRepositoryPolicy", body, options);
  }

  /** Adds specified tags to a resource with the specified ARN. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("TagResource", body, options);
  }

  /** Deletes specified tags from a resource. */
  untagResource(body: UntagResourceRequest, options?: RequestOptions): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("UntagResource", body, options);
  }

  /** Uploads an image layer part to Amazon ECR Public. */
  uploadLayerPart(
    body: UploadLayerPartRequest,
    options?: RequestOptions
  ): Promise<UploadLayerPartResponse> {
    return this.invoke<UploadLayerPartResponse>("UploadLayerPart", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: EcrPublicClientConfig = {}): EcrPublicClient {
  return new EcrPublicClient(config);
}
