/**
 * Zero-dependency TypeScript SDK for Amazon Elastic File System (EFS),
 * API version 2015-02-01.
 *
 * Every operation is one row of the route table below: a method, a path
 * template and an operation id plus a one-letter calling convention. The
 * client and `SDK_ENDPOINTS` are generated from that table, so adding an
 * endpoint never means writing another method body. Transport uses only Web
 * Standards (fetch, URL, Headers, AbortController).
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
const API = "/2015-02-01";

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

/** Input of the DescribeTags operation: one path parameter plus pagination. */
export interface DescribeTagsRequest {
  FileSystemId: FileSystemId;
  MaxItems?: number;
  Marker?: string;
}

/** Request body of the UpdateFileSystem operation. */
export interface UpdateFileSystemRequest {
  ThroughputMode?: "bursting" | "provisioned" | "elastic";
  ProvisionedThroughputInMibps?: number;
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

/**
 * The route table. Each row is `METHOD path operationId convention`, where the
 * path is relative to `/2015-02-01` and the convention is one of:
 * `p` path only, `q` query only, `b` body only, `B` path + body,
 * `Q` path + query, `T` path + tags body, `K` path + tag keys body,
 * `S` path + security groups body, `U` path key split out of an input object,
 * `X` path + tag keys query.
 */
const ROUTES: ReadonlyArray<readonly [string, string, string, string]> = [
  ["POST", "/access-points", "CreateAccessPoint", "b"],
  ["GET", "/access-points", "DescribeAccessPoints", "q"],
  ["POST", "/file-systems", "CreateFileSystem", "b"],
  ["GET", "/file-systems", "DescribeFileSystems", "q"],
  ["POST", "/mount-targets", "CreateMountTarget", "b"],
  ["GET", "/mount-targets", "DescribeMountTargets", "q"],
  [
    "POST",
    "/file-systems/{SourceFileSystemId}/replication-configuration",
    "CreateReplicationConfiguration",
    "B",
  ],
  [
    "DELETE",
    "/file-systems/{SourceFileSystemId}/replication-configuration",
    "DeleteReplicationConfiguration",
    "p",
  ],
  ["POST", "/create-tags/{FileSystemId}", "CreateTags", "T"],
  ["DELETE", "/access-points/{AccessPointId}", "DeleteAccessPoint", "p"],
  ["DELETE", "/file-systems/{FileSystemId}", "DeleteFileSystem", "p"],
  ["PUT", "/file-systems/{FileSystemId}", "UpdateFileSystem", "B"],
  ["DELETE", "/file-systems/{FileSystemId}/policy", "DeleteFileSystemPolicy", "p"],
  ["GET", "/file-systems/{FileSystemId}/policy", "DescribeFileSystemPolicy", "p"],
  ["PUT", "/file-systems/{FileSystemId}/policy", "PutFileSystemPolicy", "B"],
  ["DELETE", "/mount-targets/{MountTargetId}", "DeleteMountTarget", "p"],
  ["POST", "/delete-tags/{FileSystemId}", "DeleteTags", "K"],
  ["GET", "/account-preferences", "DescribeAccountPreferences", "q"],
  ["PUT", "/account-preferences", "PutAccountPreferences", "b"],
  ["GET", "/file-systems/{FileSystemId}/backup-policy", "DescribeBackupPolicy", "p"],
  ["PUT", "/file-systems/{FileSystemId}/backup-policy", "PutBackupPolicy", "B"],
  ["GET", "/file-systems/{FileSystemId}/lifecycle-configuration", "DescribeLifecycleConfiguration", "p"],
  ["PUT", "/file-systems/{FileSystemId}/lifecycle-configuration", "PutLifecycleConfiguration", "B"],
  ["GET", "/mount-targets/{MountTargetId}/security-groups", "DescribeMountTargetSecurityGroups", "p"],
  ["PUT", "/mount-targets/{MountTargetId}/security-groups", "ModifyMountTargetSecurityGroups", "S"],
  ["GET", "/file-systems/replication-configurations", "DescribeReplicationConfigurations", "q"],
  ["GET", "/tags/{FileSystemId}/", "DescribeTags", "U"],
  ["GET", "/resource-tags/{ResourceId}", "ListTagsForResource", "Q"],
  ["POST", "/resource-tags/{ResourceId}", "TagResource", "T"],
  ["DELETE", "/resource-tags/{ResourceId}#tagKeys", "UntagResource", "X"],
];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path: API + path,
  operationId,
}));

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

interface CallOptions {
  pathParams?: PathParams;
  query?: object;
  body?: object;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function splitTemplate(template: string): { path: string; keys: string[] } {
  const hash = template.indexOf("#");
  if (hash < 0) {
    return { path: template, keys: [] };
  }
  return {
    path: template.slice(0, hash),
    keys: template.slice(hash + 1).split("&").filter((key) => key.length > 0),
  };
}

function pathKeys(template: string): string[] {
  const keys: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    keys.push(match[1] ?? "");
  }
  return keys;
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

function isAbortError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const name = (error as { name?: unknown }).name;
  return name === "AbortError" || name === "TimeoutError";
}

/** Assembles the call options for one route row from the method arguments. */
function callOptions(
  row: readonly [string, string, string, string],
  args: readonly unknown[]
): CallOptions {
  const keys = pathKeys(row[1]);
  const first = keys[0] ?? "";
  const options = (index: number): RequestOptions | undefined =>
    args[index] as RequestOptions | undefined;
  const value = (index: number): string => args[index] as string;
  switch (row[3]) {
    case "q":
      return { query: args[0] as object | undefined, ...options(1) };
    case "b":
      return { body: args[0] as object, ...options(1) };
    case "B":
      return {
        pathParams: { [first]: value(0) },
        body: args[1] as object,
        ...options(2),
      };
    case "Q":
      return {
        pathParams: { [first]: value(0) },
        query: args[1] as object | undefined,
        ...options(2),
      };
    case "T":
      return { pathParams: { [first]: value(0) }, body: { Tags: args[1] }, ...options(2) };
    case "K":
      return { pathParams: { [first]: value(0) }, body: { TagKeys: args[1] }, ...options(2) };
    case "S":
      return {
        pathParams: { [first]: value(0) },
        body: { SecurityGroups: args[1] },
        ...options(2),
      };
    case "U": {
      const { [first]: id, ...rest } = args[0] as Record<string, unknown>;
      return { pathParams: { [first]: id as string }, query: rest, ...options(1) };
    }
    case "X":
      return { pathParams: { [first]: value(0) }, query: { tagKeys: args[1] }, ...options(2) };
    default: {
      const pathParams: PathParams = {};
      keys.forEach((key, index) => {
        pathParams[key] = value(index);
      });
      return { pathParams, ...options(keys.length) };
    }
  }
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

  /** Performs one operation, retrying transient failures with backoff. */
  async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query: QueryParams = toQueryParams(options.query);
    for (const key of parts.keys) {
      const required = query[key];
      if (required === undefined || required === null) {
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
}

/** Generated endpoint methods, one per route table row. */
export interface EfsClient {
  /** Creates an EFS access point for a file system. */
  createAccessPoint(
    body: CreateAccessPointRequest,
    options?: RequestOptions
  ): Promise<AccessPointDescription>;
  /** Returns access point descriptions, filtered by access point or file system. */
  describeAccessPoints(
    params?: DescribeAccessPointsParams,
    options?: RequestOptions
  ): Promise<UnknownRecord>;
  /** Creates a new, empty EFS file system. */
  createFileSystem(
    body: CreateFileSystemRequest,
    options?: RequestOptions
  ): Promise<FileSystemDescription>;
  /** Returns file system descriptions, optionally for one file system. */
  describeFileSystems(
    params?: DescribeFileSystemsParams,
    options?: RequestOptions
  ): Promise<UnknownRecord>;
  /** Creates a mount target for a file system in a subnet. */
  createMountTarget(
    body: CreateMountTargetRequest,
    options?: RequestOptions
  ): Promise<MountTargetDescription>;
  /** Returns mount target descriptions for a file system, mount target or access point. */
  describeMountTargets(
    params?: DescribeMountTargetsParams,
    options?: RequestOptions
  ): Promise<UnknownRecord>;
  /** Creates a replication configuration for a source file system. */
  createReplicationConfiguration(
    sourceFileSystemId: FileSystemId,
    body: CreateReplicationConfigurationRequest,
    options?: RequestOptions
  ): Promise<UnknownRecord>;
  /** Deletes the replication configuration of a source file system. */
  deleteReplicationConfiguration(
    sourceFileSystemId: FileSystemId,
    options?: RequestOptions
  ): Promise<void>;
  /** Creates or overwrites tags on a file system. */
  createTags(fileSystemId: FileSystemId, tags: Tag[], options?: RequestOptions): Promise<void>;
  /** Deletes an access point. */
  deleteAccessPoint(accessPointId: AccessPointId, options?: RequestOptions): Promise<void>;
  /** Deletes a file system. */
  deleteFileSystem(fileSystemId: FileSystemId, options?: RequestOptions): Promise<void>;
  /** Updates the throughput mode or provisioned throughput of a file system. */
  updateFileSystem(
    fileSystemId: FileSystemId,
    body: UpdateFileSystemRequest,
    options?: RequestOptions
  ): Promise<FileSystemDescription>;
  /** Deletes the file system policy of a file system. */
  deleteFileSystemPolicy(fileSystemId: FileSystemId, options?: RequestOptions): Promise<void>;
  /** Returns the file system policy of a file system. */
  describeFileSystemPolicy(
    fileSystemId: FileSystemId,
    options?: RequestOptions
  ): Promise<UnknownRecord>;
  /** Applies a file system policy to a file system. */
  putFileSystemPolicy(
    fileSystemId: FileSystemId,
    body: PutFileSystemPolicyRequest,
    options?: RequestOptions
  ): Promise<UnknownRecord>;
  /** Deletes a mount target. */
  deleteMountTarget(mountTargetId: MountTargetId, options?: RequestOptions): Promise<void>;
  /** Deletes the given tag keys from a file system. */
  deleteTags(fileSystemId: FileSystemId, tagKeys: TagKey[], options?: RequestOptions): Promise<void>;
  /** Returns the account preferences of the caller in the current region. */
  describeAccountPreferences(
    params?: DescribeAccountPreferencesRequest,
    options?: RequestOptions
  ): Promise<UnknownRecord>;
  /** Sets the resource ID preference of the caller's account in the current region. */
  putAccountPreferences(
    body: PutAccountPreferencesRequest,
    options?: RequestOptions
  ): Promise<UnknownRecord>;
  /** Returns the backup policy of a file system. */
  describeBackupPolicy(fileSystemId: FileSystemId, options?: RequestOptions): Promise<UnknownRecord>;
  /** Updates the backup policy of a file system. */
  putBackupPolicy(
    fileSystemId: FileSystemId,
    body: PutBackupPolicyRequest,
    options?: RequestOptions
  ): Promise<UnknownRecord>;
  /** Returns the lifecycle configuration of a file system. */
  describeLifecycleConfiguration(
    fileSystemId: FileSystemId,
    options?: RequestOptions
  ): Promise<UnknownRecord>;
  /** Replaces the lifecycle configuration of a file system. */
  putLifecycleConfiguration(
    fileSystemId: FileSystemId,
    body: PutLifecycleConfigurationRequest,
    options?: RequestOptions
  ): Promise<UnknownRecord>;
  /** Returns the security groups in effect for a mount target. */
  describeMountTargetSecurityGroups(
    mountTargetId: MountTargetId,
    options?: RequestOptions
  ): Promise<UnknownRecord>;
  /** Replaces the security groups in effect for a mount target. */
  modifyMountTargetSecurityGroups(
    mountTargetId: MountTargetId,
    securityGroups: SecurityGroup[],
    options?: RequestOptions
  ): Promise<void>;
  /** Returns replication configurations for the account or one file system. */
  describeReplicationConfigurations(
    params?: DescribeReplicationConfigurationsParams,
    options?: RequestOptions
  ): Promise<UnknownRecord>;
  /** Returns the tags of a file system. */
  describeTags(input: DescribeTagsRequest, options?: RequestOptions): Promise<UnknownRecord>;
  /** Lists all tags for a top-level EFS resource. */
  listTagsForResource(
    resourceId: ResourceId,
    params?: { MaxResults?: number; NextToken?: Token },
    options?: RequestOptions
  ): Promise<UnknownRecord>;
  /** Creates a tag for an EFS resource. */
  tagResource(resourceId: ResourceId, tags: Tag[], options?: RequestOptions): Promise<void>;
  /** Removes tag keys from an EFS resource. */
  untagResource(resourceId: ResourceId, tagKeys: TagKey[], options?: RequestOptions): Promise<void>;
}

type GeneratedMethod = (this: EfsClient, ...args: unknown[]) => Promise<unknown>;
const prototype = EfsClient.prototype as unknown as Record<string, GeneratedMethod>;

for (const row of ROUTES) {
  const name = row[2].charAt(0).toLowerCase() + row[2].slice(1);
  prototype[name] = function (this: EfsClient, ...args: unknown[]): Promise<unknown> {
    return this.request(row[0], row[2], API + row[1], callOptions(row, args));
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: EfsClientConfig = {}): EfsClient {
  return new EfsClient(config);
}
