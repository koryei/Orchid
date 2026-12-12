/**
 * Domain vocabulary of the Amazon Elastic Container Registry API
 * (2015-09-21).
 *
 * These are the wire shapes of the AWS JSON 1.1 service: scalar aliases, the
 * closed enums the service accepts, the resource objects it returns, and the
 * free-form JSON object every request and response extends.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of an SDK endpoint manifest. */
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

/** Configuration for the ECR client. */
export interface EcrClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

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

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;
