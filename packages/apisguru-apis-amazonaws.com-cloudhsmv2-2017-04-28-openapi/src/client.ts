/**
 * Zero-dependency TypeScript SDK for the AWS CloudHSM V2 API (2017-04-28).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.1 protocol: every operation
 * is a POST to the service root with an `X-Amz-Target` header naming the
 * operation, and a JSON body.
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

/** Configuration for {@link CloudHsmClient}. */
export interface CloudHsmClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CloudHsmApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CloudHsmApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://cloudhsmv2.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "BaldrApiService";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Identifier of a backup, e.g. `backup-abc123def45`. */
export type BackupId = string;
/** Identifier of a cluster, e.g. `cluster-abc123def45`. */
export type ClusterId = string;
/** Identifier of an HSM, e.g. `hsm-abc123def45`. */
export type HsmId = string;
/** Identifier of an elastic network interface. */
export type EniId = string;
/** Identifier of a subnet. */
export type SubnetId = string;
/** AWS region name. */
export type Region = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Opaque pagination token. */
export type NextToken = string;
/** PEM certificate or certificate signing request. */
export type Cert = string;

/** Lifecycle state of a backup. */
export type BackupState = "CREATE_IN_PROGRESS" | "READY" | "DELETED" | "PENDING_DELETION";

/** Lifecycle state of a cluster. */
export type ClusterState =
  | "CREATE_IN_PROGRESS"
  | "UNINITIALIZED"
  | "INITIALIZE_IN_PROGRESS"
  | "INITIALIZED"
  | "ACTIVE"
  | "UPDATE_IN_PROGRESS"
  | "DELETE_IN_PROGRESS"
  | "DELETED"
  | "DEGRADED";

/** Lifecycle state of an HSM. */
export type HsmState =
  | "CREATE_IN_PROGRESS"
  | "ACTIVE"
  | "DEGRADED"
  | "DELETE_IN_PROGRESS"
  | "DELETED";

/** Cluster backup policy. */
export type BackupPolicy = "DEFAULT";

/** Unit of a backup retention policy. */
export type BackupRetentionType = "DAYS";

/** A key-value tag. */
export interface Tag {
  Key: string;
  Value: string;
}

/** A list of tags. */
export type TagList = Tag[];

/** A list of tag keys. */
export type TagKeyList = string[];

/** Map of filter name to accepted values. */
export type Filters = Record<string, string[]>;

/** A policy that defines the number of days to retain backups. */
export interface BackupRetentionPolicy {
  Type?: BackupRetentionType;
  Value?: string;
}

/** Contains information about a backup of an AWS CloudHSM cluster. */
export interface Backup {
  BackupId: BackupId;
  BackupState?: BackupState;
  ClusterId?: ClusterId;
  CreateTimestamp?: Timestamp;
  CopyTimestamp?: Timestamp;
  NeverExpires?: boolean;
  SourceRegion?: Region;
  SourceBackup?: BackupId;
  SourceCluster?: ClusterId;
  DeleteTimestamp?: Timestamp;
  TagList?: TagList;
}

/** Contains one or more certificates or a certificate signing request. */
export interface Certificates {
  ClusterCsr?: Cert;
  HsmCertificate?: Cert;
  AwsHardwareCertificate?: Cert;
  ManufacturerHardwareCertificate?: Cert;
  ClusterCertificate?: Cert;
}

/** Contains information about a hardware security module in a cluster. */
export interface Hsm {
  HsmId: HsmId;
  AvailabilityZone?: string;
  ClusterId?: ClusterId;
  SubnetId?: SubnetId;
  EniId?: EniId;
  EniIp?: string;
  State?: HsmState;
  StateMessage?: string;
}

/** Contains information about an AWS CloudHSM cluster. */
export interface Cluster {
  BackupPolicy?: BackupPolicy;
  BackupRetentionPolicy?: BackupRetentionPolicy;
  ClusterId?: ClusterId;
  CreateTimestamp?: Timestamp;
  Hsms?: Hsm[];
  HsmType?: string;
  PreCoPassword?: string;
  SecurityGroup?: string;
  SourceBackupId?: BackupId;
  State?: ClusterState;
  StateMessage?: string;
  SubnetMapping?: Record<string, SubnetId>;
  VpcId?: string;
  Certificates?: Certificates;
  TagList?: TagList;
}

/** Contains information about a backup copied into a destination region. */
export interface DestinationBackup {
  CreateTimestamp?: Timestamp;
  SourceRegion?: Region;
  SourceBackup?: BackupId;
  SourceCluster?: ClusterId;
}

export interface CopyBackupToRegionRequest extends JsonObject {
  DestinationRegion: Region;
  BackupId: BackupId;
  TagList?: TagList;
}

export interface CopyBackupToRegionResponse extends JsonObject {
  DestinationBackup?: DestinationBackup;
}

export interface CreateClusterRequest extends JsonObject {
  HsmType: string;
  SubnetIds: SubnetId[];
  BackupRetentionPolicy?: BackupRetentionPolicy;
  SourceBackupId?: BackupId;
  TagList?: TagList;
}

export interface CreateClusterResponse extends JsonObject {
  Cluster?: Cluster;
}

export interface CreateHsmRequest extends JsonObject {
  ClusterId: ClusterId;
  AvailabilityZone: string;
  IpAddress?: string;
}

export interface CreateHsmResponse extends JsonObject {
  Hsm?: Hsm;
}

export interface DeleteBackupRequest extends JsonObject {
  BackupId: BackupId;
}

export interface DeleteBackupResponse extends JsonObject {
  Backup?: Backup;
}

export interface DeleteClusterRequest extends JsonObject {
  ClusterId: ClusterId;
}

export interface DeleteClusterResponse extends JsonObject {
  Cluster?: Cluster;
}

export interface DeleteHsmRequest extends JsonObject {
  ClusterId: ClusterId;
  HsmId?: HsmId;
  EniId?: EniId;
  EniIp?: string;
}

export interface DeleteHsmResponse extends JsonObject {
  HsmId?: HsmId;
}

export interface DescribeBackupsRequest extends JsonObject {
  NextToken?: NextToken;
  MaxResults?: number;
  Filters?: Filters;
  SortAscending?: boolean;
}

export interface DescribeBackupsResponse extends JsonObject {
  Backups?: Backup[];
  NextToken?: NextToken;
}

export interface DescribeClustersRequest extends JsonObject {
  Filters?: Filters;
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface DescribeClustersResponse extends JsonObject {
  Clusters?: Cluster[];
  NextToken?: NextToken;
}

export interface InitializeClusterRequest extends JsonObject {
  ClusterId: ClusterId;
  SignedCert: Cert;
  TrustAnchor: Cert;
}

export interface InitializeClusterResponse extends JsonObject {
  State?: ClusterState;
  StateMessage?: string;
}

export interface ListTagsRequest extends JsonObject {
  ResourceId: string;
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface ListTagsResponse extends JsonObject {
  TagList: TagList;
  NextToken?: NextToken;
}

export interface ModifyBackupAttributesRequest extends JsonObject {
  BackupId: BackupId;
  NeverExpires: boolean;
}

export interface ModifyBackupAttributesResponse extends JsonObject {
  Backup?: Backup;
}

export interface ModifyClusterRequest extends JsonObject {
  BackupRetentionPolicy: BackupRetentionPolicy;
  ClusterId: ClusterId;
}

export interface ModifyClusterResponse extends JsonObject {
  Cluster?: Cluster;
}

export interface RestoreBackupRequest extends JsonObject {
  BackupId: BackupId;
}

export interface RestoreBackupResponse extends JsonObject {
  Backup?: Backup;
}

export interface TagResourceRequest extends JsonObject {
  ResourceId: string;
  TagList: TagList;
}

export type TagResourceResponse = JsonObject;

export interface UntagResourceRequest extends JsonObject {
  ResourceId: string;
  TagKeyList: TagKeyList;
}

export type UntagResourceResponse = JsonObject;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.CopyBackupToRegion",
    operationId: "CopyBackupToRegion",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.CreateCluster",
    operationId: "CreateCluster",
  },
  { method: "POST", path: "/#X-Amz-Target=BaldrApiService.CreateHsm", operationId: "CreateHsm" },
  { method: "POST", path: "/#X-Amz-Target=BaldrApiService.DeleteBackup", operationId: "DeleteBackup" },
  {
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.DeleteCluster",
    operationId: "DeleteCluster",
  },
  { method: "POST", path: "/#X-Amz-Target=BaldrApiService.DeleteHsm", operationId: "DeleteHsm" },
  {
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.DescribeBackups",
    operationId: "DescribeBackups",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.DescribeClusters",
    operationId: "DescribeClusters",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.InitializeCluster",
    operationId: "InitializeCluster",
  },
  { method: "POST", path: "/#X-Amz-Target=BaldrApiService.ListTags", operationId: "ListTags" },
  {
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.ModifyBackupAttributes",
    operationId: "ModifyBackupAttributes",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.ModifyCluster",
    operationId: "ModifyCluster",
  },
  { method: "POST", path: "/#X-Amz-Target=BaldrApiService.RestoreBackup", operationId: "RestoreBackup" },
  { method: "POST", path: "/#X-Amz-Target=BaldrApiService.TagResource", operationId: "TagResource" },
  {
    method: "POST",
    path: "/#X-Amz-Target=BaldrApiService.UntagResource",
    operationId: "UntagResource",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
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
 * Client for the AWS CloudHSM V2 API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class CloudHsmClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CloudHsmClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://cloudhsmv2.${region}.amazonaws.com`).replace(/\/+$/, "");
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

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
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
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new CloudHsmApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CloudHsmApiError) {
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

  /** Copies a cluster backup to a different region. */
  copyBackupToRegion(
    body: CopyBackupToRegionRequest,
    options?: RequestOptions
  ): Promise<CopyBackupToRegionResponse> {
    return this.request<CopyBackupToRegionResponse>(
      "CopyBackupToRegion",
      "/#X-Amz-Target=BaldrApiService.CopyBackupToRegion",
      body,
      options
    );
  }

  /** Creates a new AWS CloudHSM cluster. */
  createCluster(
    body: CreateClusterRequest,
    options?: RequestOptions
  ): Promise<CreateClusterResponse> {
    return this.request<CreateClusterResponse>(
      "CreateCluster",
      "/#X-Amz-Target=BaldrApiService.CreateCluster",
      body,
      options
    );
  }

  /** Creates a new hardware security module in the given cluster. */
  createHsm(body: CreateHsmRequest, options?: RequestOptions): Promise<CreateHsmResponse> {
    return this.request<CreateHsmResponse>(
      "CreateHsm",
      "/#X-Amz-Target=BaldrApiService.CreateHsm",
      body,
      options
    );
  }

  /** Deletes the specified backup. */
  deleteBackup(body: DeleteBackupRequest, options?: RequestOptions): Promise<DeleteBackupResponse> {
    return this.request<DeleteBackupResponse>(
      "DeleteBackup",
      "/#X-Amz-Target=BaldrApiService.DeleteBackup",
      body,
      options
    );
  }

  /** Deletes the specified cluster. */
  deleteCluster(
    body: DeleteClusterRequest,
    options?: RequestOptions
  ): Promise<DeleteClusterResponse> {
    return this.request<DeleteClusterResponse>(
      "DeleteCluster",
      "/#X-Amz-Target=BaldrApiService.DeleteCluster",
      body,
      options
    );
  }

  /** Deletes the specified HSM. */
  deleteHsm(body: DeleteHsmRequest, options?: RequestOptions): Promise<DeleteHsmResponse> {
    return this.request<DeleteHsmResponse>(
      "DeleteHsm",
      "/#X-Amz-Target=BaldrApiService.DeleteHsm",
      body,
      options
    );
  }

  /** Lists backups, optionally filtered and paginated. */
  describeBackups(
    body: DescribeBackupsRequest = {},
    options?: RequestOptions
  ): Promise<DescribeBackupsResponse> {
    const path = appendQuery("/#X-Amz-Target=BaldrApiService.DescribeBackups", {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<DescribeBackupsResponse>("DescribeBackups", path, body, options);
  }

  /** Lists clusters, optionally filtered and paginated. */
  describeClusters(
    body: DescribeClustersRequest = {},
    options?: RequestOptions
  ): Promise<DescribeClustersResponse> {
    const path = appendQuery("/#X-Amz-Target=BaldrApiService.DescribeClusters", {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<DescribeClustersResponse>("DescribeClusters", path, body, options);
  }

  /** Claims a cluster with the signed certificate and trust anchor. */
  initializeCluster(
    body: InitializeClusterRequest,
    options?: RequestOptions
  ): Promise<InitializeClusterResponse> {
    return this.request<InitializeClusterResponse>(
      "InitializeCluster",
      "/#X-Amz-Target=BaldrApiService.InitializeCluster",
      body,
      options
    );
  }

  /** Lists the tags of a cluster or backup. */
  listTags(body: ListTagsRequest, options?: RequestOptions): Promise<ListTagsResponse> {
    const path = appendQuery("/#X-Amz-Target=BaldrApiService.ListTags", {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListTagsResponse>("ListTags", path, body, options);
  }

  /** Modifies attributes of a backup. */
  modifyBackupAttributes(
    body: ModifyBackupAttributesRequest,
    options?: RequestOptions
  ): Promise<ModifyBackupAttributesResponse> {
    return this.request<ModifyBackupAttributesResponse>(
      "ModifyBackupAttributes",
      "/#X-Amz-Target=BaldrApiService.ModifyBackupAttributes",
      body,
      options
    );
  }

  /** Modifies an AWS CloudHSM cluster. */
  modifyCluster(
    body: ModifyClusterRequest,
    options?: RequestOptions
  ): Promise<ModifyClusterResponse> {
    return this.request<ModifyClusterResponse>(
      "ModifyCluster",
      "/#X-Amz-Target=BaldrApiService.ModifyCluster",
      body,
      options
    );
  }

  /** Restores a backup that is pending deletion. */
  restoreBackup(
    body: RestoreBackupRequest,
    options?: RequestOptions
  ): Promise<RestoreBackupResponse> {
    return this.request<RestoreBackupResponse>(
      "RestoreBackup",
      "/#X-Amz-Target=BaldrApiService.RestoreBackup",
      body,
      options
    );
  }

  /** Adds or overwrites tags on a cluster or backup. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>(
      "TagResource",
      "/#X-Amz-Target=BaldrApiService.TagResource",
      body,
      options
    );
  }

  /** Removes the given tag keys from a cluster or backup. */
  untagResource(
    body: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.request<UntagResourceResponse>(
      "UntagResource",
      "/#X-Amz-Target=BaldrApiService.UntagResource",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CloudHsmClientConfig = {}): CloudHsmClient {
  return new CloudHsmClient(config);
}
