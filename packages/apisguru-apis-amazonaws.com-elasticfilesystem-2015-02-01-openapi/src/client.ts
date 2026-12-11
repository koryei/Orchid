/**
 * Zero-dependency TypeScript SDK for Amazon Elastic File System (EFS),
 * API version 2015-02-01.
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation is a thin typed wrapper over one shared transport that fills the
 * OpenAPI path template, appends query parameters and serialises an optional
 * JSON body, as described by
 * `specs/valid/apisguru-apis-amazonaws.com-elasticfilesystem-2015-02-01-openapi.json`.
 */
import { TokenSource, type TokenProvider } from "./auth";
import {
  appendQuery,
  assertSafeBaseUrl,
  assertSafeHeaders,
  assertSafePayload,
  assertSafeRegion,
  fillPath,
  redactSecrets,
  resolveSameOrigin,
  toQueryParams,
  type PathParams,
  type QueryParams,
} from "./http";

/** Free-form JSON object returned by operations without a modelled schema. */
export interface UnknownRecord {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link EfsClient}. */
export interface EfsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  token?: TokenProvider;
}

/** Error thrown for every non-2xx response. */
export class EfsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "EfsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://elasticfilesystem.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Identifier of an EFS file system, e.g. `fs-01234567`. */
export type FileSystemId = string;
/** Identifier of an EFS access point, e.g. `fsap-01234567`. */
export type AccessPointId = string;
/** Identifier of an EFS mount target, e.g. `fsmt-01234567`. */
export type MountTargetId = string;
/** Identifier of a taggable EFS resource (file system or access point). */
export type ResourceId = string;
/** VPC security group identifier, e.g. `sg-01234567`. */
export type SecurityGroup = string;
/** Opaque pagination token. */
export type Token = string;
/** Tag key. */
export type TagKey = string;
/** Tag value. */
export type TagValue = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Lifecycle state of a file system or access point. */
export type LifeCycleState = "creating" | "available" | "updating" | "deleting" | "deleted" | "error";

/** One tag applied to an EFS resource. */
export interface Tag {
  Key: TagKey;
  Value: TagValue;
}

/** POSIX identity applied to file system requests made through an access point. */
export interface PosixUser {
  Uid: number;
  Gid: number;
  SecondaryGids?: number[];
}

/** POSIX owner and mode applied to the access point root directory. */
export interface CreationInfo {
  OwnerUid: number;
  OwnerGid: number;
  Permissions: string;
}

/** Root directory exposed by an access point. */
export interface RootDirectory {
  Path?: string;
  CreationInfo?: CreationInfo;
}

/** Description of an EFS access point. */
export interface AccessPointDescription extends UnknownRecord {
  AccessPointId?: AccessPointId;
  AccessPointArn?: string;
  FileSystemId?: FileSystemId;
  ClientToken?: string;
  Name?: string;
  OwnerId?: string;
  LifeCycleState?: LifeCycleState;
  PosixUser?: PosixUser;
  RootDirectory?: RootDirectory;
  Tags?: Tag[];
}

/** Metered file system size. */
export interface FileSystemSize extends UnknownRecord {
  Value: number;
  Timestamp?: Timestamp;
  ValueInIA?: number;
  ValueInStandard?: number;
}

/** Description of an EFS file system. */
export interface FileSystemDescription extends UnknownRecord {
  OwnerId?: string;
  CreationToken?: string;
  FileSystemId?: FileSystemId;
  FileSystemArn?: string;
  CreationTime?: Timestamp;
  LifeCycleState?: LifeCycleState;
  Name?: string;
  NumberOfMountTargets?: number;
  SizeInBytes?: FileSystemSize;
  PerformanceMode?: string;
  Encrypted?: boolean;
  KmsKeyId?: string;
  ThroughputMode?: string;
  ProvisionedThroughputInMibps?: number;
  AvailabilityZoneName?: string;
  AvailabilityZoneId?: string;
  Tags?: Tag[];
}

/** Description of an EFS mount target. */
export interface MountTargetDescription extends UnknownRecord {
  OwnerId?: string;
  MountTargetId?: MountTargetId;
  FileSystemId?: FileSystemId;
  SubnetId?: string;
  LifeCycleState?: LifeCycleState;
  IpAddress?: string;
  NetworkInterfaceId?: string;
  AvailabilityZoneId?: string;
  AvailabilityZoneName?: string;
  VpcId?: string;
}

/** Destination file system to create when configuring replication. */
export interface DestinationToCreate {
  Region?: string;
  AvailabilityZoneName?: string;
  KmsKeyId?: string;
}

/** Request body of the CreateAccessPoint operation. */
export interface CreateAccessPointRequest {
  ClientToken: string;
  FileSystemId: FileSystemId;
  Tags?: Tag[];
  PosixUser?: PosixUser;
  RootDirectory?: RootDirectory;
}

/** Request body of the CreateFileSystem operation. */
export interface CreateFileSystemRequest {
  CreationToken: string;
  PerformanceMode?: "generalPurpose" | "maxIO";
  Encrypted?: boolean;
  KmsKeyId?: string;
  ThroughputMode?: "bursting" | "provisioned" | "elastic";
  ProvisionedThroughputInMibps?: number;
  AvailabilityZoneName?: string;
  Backup?: boolean;
  Tags?: Tag[];
}

/** Request body of the CreateMountTarget operation. */
export interface CreateMountTargetRequest {
  FileSystemId: FileSystemId;
  SubnetId: string;
  IpAddress?: string;
  SecurityGroups?: SecurityGroup[];
}

/** Request body of the CreateReplicationConfiguration operation. */
export interface CreateReplicationConfigurationRequest {
  Destinations: DestinationToCreate[];
}

/** Query parameters of the DescribeAccessPoints operation. */
export interface DescribeAccessPointsParams {
  MaxResults?: number;
  NextToken?: Token;
  AccessPointId?: AccessPointId;
  FileSystemId?: FileSystemId;
}

/** Query parameters of the DescribeFileSystems operation. */
export interface DescribeFileSystemsParams {
  MaxItems?: number;
  Marker?: string;
  CreationToken?: string;
  FileSystemId?: FileSystemId;
}

/** Query parameters of the DescribeMountTargets operation. */
export interface DescribeMountTargetsParams {
  MaxItems?: number;
  Marker?: string;
  FileSystemId?: FileSystemId;
  MountTargetId?: MountTargetId;
  AccessPointId?: AccessPointId;
}

/** Query parameters of the DescribeReplicationConfigurations operation. */
export interface DescribeReplicationConfigurationsParams {
  FileSystemId?: FileSystemId;
  NextToken?: Token;
  MaxResults?: number;
}

/** Pagination parameters accepted by DescribeAccountPreferences. */
export interface DescribeAccountPreferencesRequest {
  NextToken?: Token;
  MaxResults?: number;
}

/** Request body of the PutAccountPreferences operation. */
export interface PutAccountPreferencesRequest {
  ResourceIdType: "LONG_ID" | "SHORT_ID";
}

/** One lifecycle transition rule. */
export interface LifecyclePolicy {
  TransitionToIA?:
    | "AFTER_7_DAYS"
    | "AFTER_14_DAYS"
    | "AFTER_30_DAYS"
    | "AFTER_60_DAYS"
    | "AFTER_90_DAYS"
    | "AFTER_1_DAY";
  TransitionToPrimaryStorageClass?: "AFTER_1_ACCESS";
}

/** Request body of the PutBackupPolicy operation. */
export interface PutBackupPolicyRequest {
  BackupPolicy: { Status: "ENABLED" | "ENABLING" | "DISABLED" | "DISABLING" };
}

/** Request body of the PutFileSystemPolicy operation. */
export interface PutFileSystemPolicyRequest {
  Policy: string;
  BypassPolicyLockoutSafetyCheck?: boolean;
}

/** Request body of the PutLifecycleConfiguration operation. */
export interface PutLifecycleConfigurationRequest {
  LifecyclePolicies: LifecyclePolicy[];
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/2015-02-01/access-points", operationId: "CreateAccessPoint" },
  { method: "GET", path: "/2015-02-01/access-points", operationId: "DescribeAccessPoints" },
  { method: "POST", path: "/2015-02-01/file-systems", operationId: "CreateFileSystem" },
  { method: "GET", path: "/2015-02-01/file-systems", operationId: "DescribeFileSystems" },
  { method: "POST", path: "/2015-02-01/mount-targets", operationId: "CreateMountTarget" },
  { method: "GET", path: "/2015-02-01/mount-targets", operationId: "DescribeMountTargets" },
  {
    method: "POST",
    path: "/2015-02-01/file-systems/{SourceFileSystemId}/replication-configuration",
    operationId: "CreateReplicationConfiguration",
  },
  {
    method: "DELETE",
    path: "/2015-02-01/file-systems/{SourceFileSystemId}/replication-configuration",
    operationId: "DeleteReplicationConfiguration",
  },
  { method: "POST", path: "/2015-02-01/create-tags/{FileSystemId}", operationId: "CreateTags" },
  { method: "DELETE", path: "/2015-02-01/access-points/{AccessPointId}", operationId: "DeleteAccessPoint" },
  { method: "DELETE", path: "/2015-02-01/file-systems/{FileSystemId}", operationId: "DeleteFileSystem" },
  { method: "PUT", path: "/2015-02-01/file-systems/{FileSystemId}", operationId: "UpdateFileSystem" },
  {
    method: "DELETE",
    path: "/2015-02-01/file-systems/{FileSystemId}/policy",
    operationId: "DeleteFileSystemPolicy",
  },
  {
    method: "GET",
    path: "/2015-02-01/file-systems/{FileSystemId}/policy",
    operationId: "DescribeFileSystemPolicy",
  },
  { method: "PUT", path: "/2015-02-01/file-systems/{FileSystemId}/policy", operationId: "PutFileSystemPolicy" },
  { method: "DELETE", path: "/2015-02-01/mount-targets/{MountTargetId}", operationId: "DeleteMountTarget" },
  { method: "POST", path: "/2015-02-01/delete-tags/{FileSystemId}", operationId: "DeleteTags" },
  { method: "GET", path: "/2015-02-01/account-preferences", operationId: "DescribeAccountPreferences" },
  { method: "PUT", path: "/2015-02-01/account-preferences", operationId: "PutAccountPreferences" },
  {
    method: "GET",
    path: "/2015-02-01/file-systems/{FileSystemId}/backup-policy",
    operationId: "DescribeBackupPolicy",
  },
  {
    method: "PUT",
    path: "/2015-02-01/file-systems/{FileSystemId}/backup-policy",
    operationId: "PutBackupPolicy",
  },
  {
    method: "GET",
    path: "/2015-02-01/file-systems/{FileSystemId}/lifecycle-configuration",
    operationId: "DescribeLifecycleConfiguration",
  },
  {
    method: "PUT",
    path: "/2015-02-01/file-systems/{FileSystemId}/lifecycle-configuration",
    operationId: "PutLifecycleConfiguration",
  },
  {
    method: "GET",
    path: "/2015-02-01/mount-targets/{MountTargetId}/security-groups",
    operationId: "DescribeMountTargetSecurityGroups",
  },
  {
    method: "PUT",
    path: "/2015-02-01/mount-targets/{MountTargetId}/security-groups",
    operationId: "ModifyMountTargetSecurityGroups",
  },
  {
    method: "GET",
    path: "/2015-02-01/file-systems/replication-configurations",
    operationId: "DescribeReplicationConfigurations",
  },
  { method: "GET", path: "/2015-02-01/tags/{FileSystemId}/", operationId: "DescribeTags" },
  { method: "GET", path: "/2015-02-01/resource-tags/{ResourceId}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/2015-02-01/resource-tags/{ResourceId}", operationId: "TagResource" },
  {
    method: "DELETE",
    path: "/2015-02-01/resource-tags/{ResourceId}#tagKeys",
    operationId: "UntagResource",
  },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

interface CallOptions {
  pathParams?: PathParams;
  query?: object;
  body?: object;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

interface TemplateParts {
  path: string;
  keys: string[];
}

function splitTemplate(template: string): TemplateParts {
  const hashIndex = template.indexOf("#");
  if (hashIndex < 0) {
    return { path: template, keys: [] };
  }
  return {
    path: template.slice(0, hashIndex),
    keys: template
      .slice(hashIndex + 1)
      .split("&")
      .filter((key) => key.length > 0),
  };
}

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

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

function mergeHeaders(
  defaults: Record<string, string>,
  overrides: Record<string, string> | undefined
): Record<string, string> {
  assertSafeHeaders(defaults);
  if (overrides !== undefined) {
    assertSafeHeaders(overrides);
  }
  return { ...defaults, ...overrides };
}

/** True for errors raised because the caller (or the timeout) aborted. */
function isAbortError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const name = (error as { name?: unknown }).name;
  return name === "AbortError" || name === "TimeoutError";
}

/**
 * Client for the Amazon EFS API.
 *
 * Transport concerns (origin locking, header validation, credential
 * redaction, timeouts, abort signals, retry with backoff) live in one place so
 * every endpoint method stays a thin, typed wrapper.
 */
export class EfsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly tokens: TokenSource;

  constructor(config: EfsClientConfig = {}) {
    const region = assertSafeRegion(config.region ?? DEFAULT_REGION);
    this.baseUrl = assertSafeBaseUrl(
      config.baseUrl ?? `https://elasticfilesystem.${region}.amazonaws.com`
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    assertSafeHeaders(this.defaultHeaders);
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.tokens = new TokenSource(config.token);
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query: QueryParams = toQueryParams(options.query);
    for (const key of parts.keys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    if (options.body !== undefined) {
      assertSafePayload(options.body);
    }
    const url = this.buildUrl(fillPath(parts.path, options.pathParams ?? {}), query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const headers = mergeHeaders(this.defaultHeaders, options.headers);
    const token = await this.tokens.get();
    if (token !== null) {
      headers.Authorization = `Bearer ${token}`;
    }
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (external?.aborted === true) {
        controller.abort();
      }
      try {
        const requestHeaders = new Headers();
        for (const [key, value] of Object.entries(headers)) {
          requestHeaders.set(key, value);
        }
        if (payload !== undefined) {
          requestHeaders.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method, headers: requestHeaders, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        if (response.status === 401) {
          this.tokens.invalidate();
        }
        throw new EfsApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof EfsApiError) {
          throw error;
        }
        if (isAbortError(error) || external?.aborted === true || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Creates an EFS access point for a file system. */
  createAccessPoint(
    body: CreateAccessPointRequest,
    options?: RequestOptions
  ): Promise<AccessPointDescription> {
    return this.request<AccessPointDescription>(
      "POST",
      "CreateAccessPoint",
      "/2015-02-01/access-points",
      { body, headers: options?.headers, signal: options?.signal }
    );
  }

  /** Returns access point descriptions, filtered by access point or file system. */
  describeAccessPoints(
    params: DescribeAccessPointsParams = {},
    options?: RequestOptions
  ): Promise<UnknownRecord> {
    return this.request<UnknownRecord>("GET", "DescribeAccessPoints", "/2015-02-01/access-points", {
      query: params,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Creates a new, empty EFS file system. */
  createFileSystem(
    body: CreateFileSystemRequest,
    options?: RequestOptions
  ): Promise<FileSystemDescription> {
    return this.request<FileSystemDescription>("POST", "CreateFileSystem", "/2015-02-01/file-systems", {
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Returns file system descriptions, optionally for one file system. */
  describeFileSystems(
    params: DescribeFileSystemsParams = {},
    options?: RequestOptions
  ): Promise<UnknownRecord> {
    return this.request<UnknownRecord>("GET", "DescribeFileSystems", "/2015-02-01/file-systems", {
      query: params,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Creates a mount target for a file system in a subnet. */
  createMountTarget(
    body: CreateMountTargetRequest,
    options?: RequestOptions
  ): Promise<MountTargetDescription> {
    return this.request<MountTargetDescription>(
      "POST",
      "CreateMountTarget",
      "/2015-02-01/mount-targets",
      { body, headers: options?.headers, signal: options?.signal }
    );
  }

  /** Returns mount target descriptions for a file system, mount target or access point. */
  describeMountTargets(
    params: DescribeMountTargetsParams = {},
    options?: RequestOptions
  ): Promise<UnknownRecord> {
    return this.request<UnknownRecord>("GET", "DescribeMountTargets", "/2015-02-01/mount-targets", {
      query: params,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Creates a replication configuration for a source file system. */
  createReplicationConfiguration(
    sourceFileSystemId: FileSystemId,
    body: CreateReplicationConfigurationRequest,
    options?: RequestOptions
  ): Promise<UnknownRecord> {
    return this.request<UnknownRecord>(
      "POST",
      "CreateReplicationConfiguration",
      "/2015-02-01/file-systems/{SourceFileSystemId}/replication-configuration",
      {
        pathParams: { SourceFileSystemId: sourceFileSystemId },
        body,
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Deletes the replication configuration of a source file system. */
  deleteReplicationConfiguration(
    sourceFileSystemId: FileSystemId,
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "DeleteReplicationConfiguration",
      "/2015-02-01/file-systems/{SourceFileSystemId}/replication-configuration",
      {
        pathParams: { SourceFileSystemId: sourceFileSystemId },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Creates or overwrites tags on a file system. */
  createTags(fileSystemId: FileSystemId, tags: Tag[], options?: RequestOptions): Promise<void> {
    return this.request<void>("POST", "CreateTags", "/2015-02-01/create-tags/{FileSystemId}", {
      pathParams: { FileSystemId: fileSystemId },
      body: { Tags: tags },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Deletes an access point. */
  deleteAccessPoint(accessPointId: AccessPointId, options?: RequestOptions): Promise<void> {
    return this.request<void>(
      "DELETE",
      "DeleteAccessPoint",
      "/2015-02-01/access-points/{AccessPointId}",
      {
        pathParams: { AccessPointId: accessPointId },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Deletes a file system. */
  deleteFileSystem(fileSystemId: FileSystemId, options?: RequestOptions): Promise<void> {
    return this.request<void>("DELETE", "DeleteFileSystem", "/2015-02-01/file-systems/{FileSystemId}", {
      pathParams: { FileSystemId: fileSystemId },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Updates the throughput mode or provisioned throughput of a file system. */
  updateFileSystem(
    fileSystemId: FileSystemId,
    body: {
      ThroughputMode?: "bursting" | "provisioned" | "elastic";
      ProvisionedThroughputInMibps?: number;
    },
    options?: RequestOptions
  ): Promise<FileSystemDescription> {
    return this.request<FileSystemDescription>(
      "PUT",
      "UpdateFileSystem",
      "/2015-02-01/file-systems/{FileSystemId}",
      {
        pathParams: { FileSystemId: fileSystemId },
        body,
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Deletes the file system policy of a file system. */
  deleteFileSystemPolicy(fileSystemId: FileSystemId, options?: RequestOptions): Promise<void> {
    return this.request<void>(
      "DELETE",
      "DeleteFileSystemPolicy",
      "/2015-02-01/file-systems/{FileSystemId}/policy",
      {
        pathParams: { FileSystemId: fileSystemId },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Returns the file system policy of a file system. */
  describeFileSystemPolicy(
    fileSystemId: FileSystemId,
    options?: RequestOptions
  ): Promise<UnknownRecord> {
    return this.request<UnknownRecord>(
      "GET",
      "DescribeFileSystemPolicy",
      "/2015-02-01/file-systems/{FileSystemId}/policy",
      {
        pathParams: { FileSystemId: fileSystemId },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Applies a file system policy to a file system. */
  putFileSystemPolicy(
    fileSystemId: FileSystemId,
    body: PutFileSystemPolicyRequest,
    options?: RequestOptions
  ): Promise<UnknownRecord> {
    return this.request<UnknownRecord>(
      "PUT",
      "PutFileSystemPolicy",
      "/2015-02-01/file-systems/{FileSystemId}/policy",
      {
        pathParams: { FileSystemId: fileSystemId },
        body,
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Deletes a mount target. */
  deleteMountTarget(mountTargetId: MountTargetId, options?: RequestOptions): Promise<void> {
    return this.request<void>(
      "DELETE",
      "DeleteMountTarget",
      "/2015-02-01/mount-targets/{MountTargetId}",
      {
        pathParams: { MountTargetId: mountTargetId },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Deletes the given tag keys from a file system. */
  deleteTags(fileSystemId: FileSystemId, tagKeys: TagKey[], options?: RequestOptions): Promise<void> {
    return this.request<void>("POST", "DeleteTags", "/2015-02-01/delete-tags/{FileSystemId}", {
      pathParams: { FileSystemId: fileSystemId },
      body: { TagKeys: tagKeys },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Returns the account preferences of the caller in the current region. */
  describeAccountPreferences(
    params: DescribeAccountPreferencesRequest = {},
    options?: RequestOptions
  ): Promise<UnknownRecord> {
    return this.request<UnknownRecord>(
      "GET",
      "DescribeAccountPreferences",
      "/2015-02-01/account-preferences",
      { query: params, headers: options?.headers, signal: options?.signal }
    );
  }

  /** Sets the resource ID preference of the caller's account in the current region. */
  putAccountPreferences(
    body: PutAccountPreferencesRequest,
    options?: RequestOptions
  ): Promise<UnknownRecord> {
    return this.request<UnknownRecord>("PUT", "PutAccountPreferences", "/2015-02-01/account-preferences", {
      body,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Returns the backup policy of a file system. */
  describeBackupPolicy(fileSystemId: FileSystemId, options?: RequestOptions): Promise<UnknownRecord> {
    return this.request<UnknownRecord>(
      "GET",
      "DescribeBackupPolicy",
      "/2015-02-01/file-systems/{FileSystemId}/backup-policy",
      {
        pathParams: { FileSystemId: fileSystemId },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Updates the backup policy of a file system. */
  putBackupPolicy(
    fileSystemId: FileSystemId,
    body: PutBackupPolicyRequest,
    options?: RequestOptions
  ): Promise<UnknownRecord> {
    return this.request<UnknownRecord>(
      "PUT",
      "PutBackupPolicy",
      "/2015-02-01/file-systems/{FileSystemId}/backup-policy",
      {
        pathParams: { FileSystemId: fileSystemId },
        body,
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Returns the lifecycle configuration of a file system. */
  describeLifecycleConfiguration(
    fileSystemId: FileSystemId,
    options?: RequestOptions
  ): Promise<UnknownRecord> {
    return this.request<UnknownRecord>(
      "GET",
      "DescribeLifecycleConfiguration",
      "/2015-02-01/file-systems/{FileSystemId}/lifecycle-configuration",
      {
        pathParams: { FileSystemId: fileSystemId },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Replaces the lifecycle configuration of a file system. */
  putLifecycleConfiguration(
    fileSystemId: FileSystemId,
    body: PutLifecycleConfigurationRequest,
    options?: RequestOptions
  ): Promise<UnknownRecord> {
    return this.request<UnknownRecord>(
      "PUT",
      "PutLifecycleConfiguration",
      "/2015-02-01/file-systems/{FileSystemId}/lifecycle-configuration",
      {
        pathParams: { FileSystemId: fileSystemId },
        body,
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Returns the security groups in effect for a mount target. */
  describeMountTargetSecurityGroups(
    mountTargetId: MountTargetId,
    options?: RequestOptions
  ): Promise<UnknownRecord> {
    return this.request<UnknownRecord>(
      "GET",
      "DescribeMountTargetSecurityGroups",
      "/2015-02-01/mount-targets/{MountTargetId}/security-groups",
      {
        pathParams: { MountTargetId: mountTargetId },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Replaces the security groups in effect for a mount target. */
  modifyMountTargetSecurityGroups(
    mountTargetId: MountTargetId,
    securityGroups: SecurityGroup[],
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>(
      "PUT",
      "ModifyMountTargetSecurityGroups",
      "/2015-02-01/mount-targets/{MountTargetId}/security-groups",
      {
        pathParams: { MountTargetId: mountTargetId },
        body: { SecurityGroups: securityGroups },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Returns replication configurations for the account or one file system. */
  describeReplicationConfigurations(
    params: DescribeReplicationConfigurationsParams = {},
    options?: RequestOptions
  ): Promise<UnknownRecord> {
    return this.request<UnknownRecord>(
      "GET",
      "DescribeReplicationConfigurations",
      "/2015-02-01/file-systems/replication-configurations",
      {
        query: params,
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Returns the tags of a file system. */
  describeTags(
    input: { FileSystemId: FileSystemId; MaxItems?: number; Marker?: string },
    options?: RequestOptions
  ): Promise<UnknownRecord> {
    const { FileSystemId, ...query } = input;
    return this.request<UnknownRecord>("GET", "DescribeTags", "/2015-02-01/tags/{FileSystemId}/", {
      pathParams: { FileSystemId },
      query,
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Lists all tags for a top-level EFS resource. */
  listTagsForResource(
    resourceId: ResourceId,
    params: { MaxResults?: number; NextToken?: Token } = {},
    options?: RequestOptions
  ): Promise<UnknownRecord> {
    return this.request<UnknownRecord>(
      "GET",
      "ListTagsForResource",
      "/2015-02-01/resource-tags/{ResourceId}",
      {
        pathParams: { ResourceId: resourceId },
        query: params,
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }

  /** Creates a tag for an EFS resource. */
  tagResource(resourceId: ResourceId, tags: Tag[], options?: RequestOptions): Promise<void> {
    return this.request<void>("POST", "TagResource", "/2015-02-01/resource-tags/{ResourceId}", {
      pathParams: { ResourceId: resourceId },
      body: { Tags: tags },
      headers: options?.headers,
      signal: options?.signal,
    });
  }

  /** Removes tag keys from an EFS resource. */
  untagResource(resourceId: ResourceId, tagKeys: TagKey[], options?: RequestOptions): Promise<void> {
    return this.request<void>(
      "DELETE",
      "UntagResource",
      "/2015-02-01/resource-tags/{ResourceId}#tagKeys",
      {
        pathParams: { ResourceId: resourceId },
        query: { tagKeys },
        headers: options?.headers,
        signal: options?.signal,
      }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: EfsClientConfig = {}): EfsClient {
  return new EfsClient(config);
}
