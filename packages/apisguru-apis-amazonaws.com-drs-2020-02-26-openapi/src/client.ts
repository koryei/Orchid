/**
 * Zero-dependency TypeScript SDK for AWS Elastic Disaster Recovery (DRS).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Every operation of
 * `specs/valid/apisguru-apis-amazonaws.com-drs-2020-02-26-openapi.json` is
 * exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 *
 * Transport hardening (retry budgets, `Retry-After` parsing, abort aware
 * backoff and credential redaction) lives in `./transport` and is reused here
 * so the retry semantics are identical everywhere. Hostile-input hardening
 * (origin locking, path traversal, header injection, prototype pollution and
 * payload size limits) lives in `./guards` and is applied to every request
 * this client builds.
 */
import {
  DEFAULT_RETRY_POLICY,
  abortReason,
  abortableSleep,
  backoffDelay,
  parseRetryAfter,
} from "./transport";
import {
  assertSafeHeader,
  assertSafeJson,
  assertSafePathParam,
  assertSafeQueryValue,
  assertSafeRegion,
  redactSecrets,
} from "./guards";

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

/** Per-call transport options. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Query string values used by the paginated and tag operations. */
export interface QueryOptions {
  maxResults?: string | number;
  nextToken?: string;
  tagKeys?: string[];
}

/** A request handed to an optional signer hook (for example AWS SigV4). */
export interface SignableRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string | undefined;
}

/** Returns extra headers, such as an `Authorization` signature, for a request. */
export type Signer = (
  request: SignableRequest
) => Record<string, string> | Promise<Record<string, string>>;

/** Configuration for {@link DrsClient}. */
export interface DrsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  signer?: Signer;
}

/** Error thrown for every non-2xx response. */
export class DrsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DrsApiError";
    this.status = status;
    this.body = body;
  }
}

/** Error thrown when a request exceeds `timeoutMs`. */
export class DrsTimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "DrsTimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://drs.${DEFAULT_REGION}.amazonaws.com`;
export const DEFAULT_TIMEOUT_MS = 15_000;

/** Map of tag key to tag value. */
export type TagsMap = Record<string, string>;
/** Source Server identifier, `s-` followed by 17 alphanumerics. */
export type SourceServerID = string;
/** Recovery Instance identifier, an EC2 instance id. */
export type RecoveryInstanceID = string;
/** Source Network identifier, `sn-` followed by 17 alphanumerics. */
export type SourceNetworkID = string;
/** Job identifier, `drsjob-` followed by 17 alphanumerics. */
export type JobID = string;
/** Launch Configuration Template identifier. */
export type LaunchConfigurationTemplateID = string;
/** Replication Configuration Template identifier. */
export type ReplicationConfigurationTemplateID = string;
/** Opaque pagination token. */
export type PaginationToken = string;
/** Amazon Resource Name. */
export type Arn = string;
/** ISO-8601 timestamp string. */
export type ISO8601DatetimeString = string;
/** Launch disposition of a Recovery Instance in EC2. */
export type LaunchDisposition = "STOPPED" | "STARTED";
/** Target instance type right-sizing method. */
export type TargetInstanceTypeRightSizingMethod = "NONE" | "BASIC" | "IN_AWS";
/** Machine license configuration. */
export interface Licensing {
  osByol?: boolean;
}

/** A rule of the point-in-time snapshot policy. */
export interface PITPolicyRule {
  enabled?: boolean;
  interval: number;
  retentionDuration: number;
  ruleID?: number;
  units: "MINUTE" | "HOUR" | "DAY";
}

/** Configuration of a replicated disk. */
export interface ReplicationConfigurationReplicatedDisk {
  deviceName?: string;
  iops?: number;
  isBootDisk?: boolean;
  optimizedStagingDiskType?: "AUTO" | "GP2" | "GP3" | "IO1" | "SC1" | "ST1" | "STANDARD";
  stagingDiskType?: "AUTO" | "GP2" | "GP3" | "IO1" | "SC1" | "ST1" | "STANDARD";
  throughput?: number;
}

/** Launch configuration of a Source Server. */
export interface LaunchConfiguration extends JsonObject {
  copyPrivateIp?: boolean;
  copyTags?: boolean;
  ec2LaunchTemplateID?: string;
  launchDisposition?: LaunchDisposition;
  licensing?: Licensing;
  name?: string;
  sourceServerID?: SourceServerID;
  targetInstanceTypeRightSizingMethod?: TargetInstanceTypeRightSizingMethod;
}

/** Replication configuration of a Source Server. */
export interface ReplicationConfiguration extends JsonObject {
  associateDefaultSecurityGroup?: boolean;
  autoReplicateNewDisks?: boolean;
  bandwidthThrottling?: number;
  createPublicIP?: boolean;
  dataPlaneRouting?: "PRIVATE_IP" | "PUBLIC_IP";
  defaultLargeStagingDiskType?: "GP2" | "GP3" | "ST1" | "AUTO";
  ebsEncryption?: "DEFAULT" | "CUSTOM" | "NONE";
  ebsEncryptionKeyArn?: Arn;
  name?: string;
  pitPolicy?: PITPolicyRule[];
  replicatedDisks?: ReplicationConfigurationReplicatedDisk[];
  replicationServerInstanceType?: string;
  replicationServersSecurityGroupsIDs?: string[];
  sourceServerID?: SourceServerID;
  stagingAreaSubnetId?: string;
  stagingAreaTags?: TagsMap;
  useDedicatedReplicationServer?: boolean;
}

/** Account level Replication Configuration Template. */
export interface ReplicationConfigurationTemplate extends JsonObject {
  arn?: Arn;
  associateDefaultSecurityGroup?: boolean;
  autoReplicateNewDisks?: boolean;
  bandwidthThrottling?: number;
  createPublicIP?: boolean;
  dataPlaneRouting?: "PRIVATE_IP" | "PUBLIC_IP";
  defaultLargeStagingDiskType?: "GP2" | "GP3" | "ST1" | "AUTO";
  ebsEncryption?: "DEFAULT" | "CUSTOM" | "NONE";
  ebsEncryptionKeyArn?: Arn;
  pitPolicy?: PITPolicyRule[];
  replicationConfigurationTemplateID: ReplicationConfigurationTemplateID;
  replicationServerInstanceType?: string;
  replicationServersSecurityGroupsIDs?: string[];
  stagingAreaSubnetId?: string;
  stagingAreaTags?: TagsMap;
  tags?: TagsMap;
  useDedicatedReplicationServer?: boolean;
}

/** Account level Launch Configuration Template. */
export interface LaunchConfigurationTemplate extends JsonObject {
  arn?: Arn;
  copyPrivateIp?: boolean;
  copyTags?: boolean;
  exportBucketArn?: Arn;
  launchConfigurationTemplateID?: LaunchConfigurationTemplateID;
  launchDisposition?: LaunchDisposition;
  licensing?: Licensing;
  tags?: TagsMap;
  targetInstanceTypeRightSizingMethod?: TargetInstanceTypeRightSizingMethod;
}

/** A Source Server protected by DRS. */
export interface SourceServer extends JsonObject {
  arn?: Arn;
  sourceServerID?: SourceServerID;
  recoveryInstanceId?: RecoveryInstanceID;
  replicationDirection?: "FAILOVER" | "FAILBACK";
  tags?: TagsMap;
}

/** A replica of a Source Server running on EC2. */
export interface RecoveryInstance extends JsonObject {
  arn?: Arn;
  ec2InstanceID?: string;
  recoveryInstanceID?: RecoveryInstanceID;
  sourceServerID?: SourceServerID;
  tags?: TagsMap;
}

/** A Source Network protecting a VPC. */
export interface SourceNetwork extends JsonObject {
  arn?: Arn;
  cfnStackName?: string;
  sourceNetworkID?: SourceNetworkID;
  sourceVpcID?: string;
  tags?: TagsMap;
}

/** An asynchronous DRS workflow. */
export interface Job extends JsonObject {
  arn?: Arn;
  creationDateTime?: ISO8601DatetimeString;
  endDateTime?: ISO8601DatetimeString;
  jobID?: JobID;
  status?: "PENDING" | "STARTED" | "COMPLETED";
  tags?: TagsMap;
  type?: "LAUNCH" | "TERMINATE" | "CREATE_CONVERTED_SNAPSHOT";
}

/** A snapshot of a Source Server used during recovery. */
export interface RecoverySnapshot extends JsonObject {
  ebsSnapshots?: string[];
  expectedTimestamp: ISO8601DatetimeString;
  snapshotID: string;
  sourceServerID: SourceServerID;
  timestamp?: ISO8601DatetimeString;
}

/** A Source Server to launch during StartRecovery. */
export interface StartRecoveryRequestSourceServer {
  recoverySnapshotID?: string;
  sourceServerID: SourceServerID;
}

/** A Source Network to recover during StartSourceNetworkRecovery. */
export interface StartSourceNetworkRecoveryRequestNetworkEntry {
  cfnStackName?: string;
  sourceNetworkID: SourceNetworkID;
}

export interface AssociateSourceNetworkStackRequest extends JsonObject {
  cfnStackName: string;
  sourceNetworkID: SourceNetworkID;
}

export interface CreateExtendedSourceServerRequest extends JsonObject {
  sourceServerArn: Arn;
  tags?: TagsMap;
}

export interface CreateLaunchConfigurationTemplateRequest extends JsonObject {
  copyPrivateIp?: boolean;
  copyTags?: boolean;
  exportBucketArn?: Arn;
  launchDisposition?: LaunchDisposition;
  licensing?: Licensing;
  tags?: TagsMap;
  targetInstanceTypeRightSizingMethod?: TargetInstanceTypeRightSizingMethod;
}

export interface CreateReplicationConfigurationTemplateRequest extends JsonObject {
  associateDefaultSecurityGroup: boolean;
  autoReplicateNewDisks?: boolean;
  bandwidthThrottling: number;
  createPublicIP: boolean;
  dataPlaneRouting: "PRIVATE_IP" | "PUBLIC_IP";
  defaultLargeStagingDiskType: "GP2" | "GP3" | "ST1" | "AUTO";
  ebsEncryption: "DEFAULT" | "CUSTOM" | "NONE";
  ebsEncryptionKeyArn?: Arn;
  pitPolicy: PITPolicyRule[];
  replicationServerInstanceType: string;
  replicationServersSecurityGroupsIDs: string[];
  stagingAreaSubnetId: string;
  stagingAreaTags: TagsMap;
  tags?: TagsMap;
  useDedicatedReplicationServer: boolean;
}

export interface CreateSourceNetworkRequest extends JsonObject {
  originAccountID: string;
  originRegion: string;
  tags?: TagsMap;
  vpcID: string;
}

export interface DeleteJobRequest extends JsonObject {
  jobID: JobID;
}

export interface DeleteLaunchConfigurationTemplateRequest extends JsonObject {
  launchConfigurationTemplateID: LaunchConfigurationTemplateID;
}

export interface DeleteReplicationConfigurationTemplateRequest extends JsonObject {
  replicationConfigurationTemplateID: ReplicationConfigurationTemplateID;
}

export interface DeleteSourceNetworkRequest extends JsonObject {
  sourceNetworkID: SourceNetworkID;
}

export interface DescribeJobLogItemsRequest extends JsonObject {
  jobID: JobID;
  maxResults?: number;
  nextToken?: PaginationToken;
}

export interface DescribeJobsRequest extends JsonObject {
  filters?: {
    fromDate?: ISO8601DatetimeString;
    jobIDs?: JobID[];
    toDate?: ISO8601DatetimeString;
  };
  maxResults?: number;
  nextToken?: PaginationToken;
}

export interface DescribeLaunchConfigurationTemplatesRequest extends JsonObject {
  launchConfigurationTemplateIDs?: LaunchConfigurationTemplateID[];
  maxResults?: number;
  nextToken?: PaginationToken;
}

export interface DescribeRecoveryInstancesRequest extends JsonObject {
  filters?: {
    recoveryInstanceIDs?: RecoveryInstanceID[];
    sourceServerIDs?: SourceServerID[];
  };
  maxResults?: number;
  nextToken?: PaginationToken;
}

export interface DescribeRecoverySnapshotsRequest extends JsonObject {
  filters?: {
    fromDateTime?: ISO8601DatetimeString;
    toDateTime?: ISO8601DatetimeString;
  };
  maxResults?: number;
  nextToken?: PaginationToken;
  order?: "ASC" | "DESC";
  sourceServerID: SourceServerID;
}

export interface DescribeReplicationConfigurationTemplatesRequest extends JsonObject {
  maxResults?: number;
  nextToken?: PaginationToken;
  replicationConfigurationTemplateIDs?: ReplicationConfigurationTemplateID[];
}

export interface DescribeSourceNetworksRequest extends JsonObject {
  filters?: {
    originAccountID?: string;
    originRegion?: string;
    sourceNetworkIDs?: SourceNetworkID[];
  };
  maxResults?: number;
  nextToken?: PaginationToken;
}

export interface DescribeSourceServersRequest extends JsonObject {
  filters?: {
    hardwareId?: string;
    sourceServerIDs?: SourceServerID[];
    stagingAccountIDs?: string[];
  };
  maxResults?: number;
  nextToken?: PaginationToken;
}

export interface ExportSourceNetworkCfnTemplateRequest extends JsonObject {
  sourceNetworkID: SourceNetworkID;
}

export interface ListExtensibleSourceServersRequest extends JsonObject {
  maxResults?: number;
  nextToken?: PaginationToken;
  stagingAccountID: string;
}

export interface TagResourceRequest extends JsonObject {
  tags: TagsMap;
}

export interface StartFailbackLaunchRequest extends JsonObject {
  recoveryInstanceIDs: RecoveryInstanceID[];
  tags?: TagsMap;
}

export interface StartRecoveryRequest extends JsonObject {
  isDrill?: boolean;
  sourceServers: StartRecoveryRequestSourceServer[];
  tags?: TagsMap;
}

export interface StartSourceNetworkRecoveryRequest extends JsonObject {
  deployAsNew?: boolean;
  sourceNetworks: StartSourceNetworkRecoveryRequestNetworkEntry[];
  tags?: TagsMap;
}

export interface StartSourceNetworkReplicationRequest extends JsonObject {
  sourceNetworkID: SourceNetworkID;
}

export interface StopSourceNetworkReplicationRequest extends JsonObject {
  sourceNetworkID: SourceNetworkID;
}

export interface TerminateRecoveryInstancesRequest extends JsonObject {
  recoveryInstanceIDs: RecoveryInstanceID[];
}

export interface UpdateFailbackReplicationConfigurationRequest extends JsonObject {
  bandwidthThrottling?: number;
  name?: string;
  recoveryInstanceID: RecoveryInstanceID;
  usePrivateIP?: boolean;
}

export interface UpdateLaunchConfigurationRequest extends JsonObject {
  copyPrivateIp?: boolean;
  copyTags?: boolean;
  launchDisposition?: LaunchDisposition;
  licensing?: Licensing;
  name?: string;
  sourceServerID: SourceServerID;
  targetInstanceTypeRightSizingMethod?: TargetInstanceTypeRightSizingMethod;
}

export interface UpdateLaunchConfigurationTemplateRequest extends JsonObject {
  copyPrivateIp?: boolean;
  copyTags?: boolean;
  exportBucketArn?: Arn;
  launchConfigurationTemplateID: LaunchConfigurationTemplateID;
  launchDisposition?: LaunchDisposition;
  licensing?: Licensing;
  targetInstanceTypeRightSizingMethod?: TargetInstanceTypeRightSizingMethod;
}

export interface UpdateReplicationConfigurationRequest extends JsonObject {
  associateDefaultSecurityGroup?: boolean;
  autoReplicateNewDisks?: boolean;
  bandwidthThrottling?: number;
  createPublicIP?: boolean;
  dataPlaneRouting?: "PRIVATE_IP" | "PUBLIC_IP";
  defaultLargeStagingDiskType?: "GP2" | "GP3" | "ST1" | "AUTO";
  ebsEncryption?: "DEFAULT" | "CUSTOM" | "NONE";
  ebsEncryptionKeyArn?: Arn;
  name?: string;
  pitPolicy?: PITPolicyRule[];
  replicatedDisks?: ReplicationConfigurationReplicatedDisk[];
  replicationServerInstanceType?: string;
  replicationServersSecurityGroupsIDs?: string[];
  sourceServerID: SourceServerID;
  stagingAreaSubnetId?: string;
  stagingAreaTags?: TagsMap;
  useDedicatedReplicationServer?: boolean;
}

export interface UpdateReplicationConfigurationTemplateRequest extends JsonObject {
  arn?: Arn;
  associateDefaultSecurityGroup?: boolean;
  autoReplicateNewDisks?: boolean;
  bandwidthThrottling?: number;
  createPublicIP?: boolean;
  dataPlaneRouting?: "PRIVATE_IP" | "PUBLIC_IP";
  defaultLargeStagingDiskType?: "GP2" | "GP3" | "ST1" | "AUTO";
  ebsEncryption?: "DEFAULT" | "CUSTOM" | "NONE";
  ebsEncryptionKeyArn?: Arn;
  pitPolicy?: PITPolicyRule[];
  replicationConfigurationTemplateID: ReplicationConfigurationTemplateID;
  replicationServerInstanceType?: string;
  replicationServersSecurityGroupsIDs?: string[];
  stagingAreaSubnetId?: string;
  stagingAreaTags?: TagsMap;
  useDedicatedReplicationServer?: boolean;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/AssociateSourceNetworkStack", operationId: "AssociateSourceNetworkStack" },
  { method: "POST", path: "/CreateExtendedSourceServer", operationId: "CreateExtendedSourceServer" },
  { method: "POST", path: "/CreateLaunchConfigurationTemplate", operationId: "CreateLaunchConfigurationTemplate" },
  { method: "POST", path: "/CreateReplicationConfigurationTemplate", operationId: "CreateReplicationConfigurationTemplate" },
  { method: "POST", path: "/CreateSourceNetwork", operationId: "CreateSourceNetwork" },
  { method: "POST", path: "/DeleteJob", operationId: "DeleteJob" },
  { method: "POST", path: "/DeleteLaunchConfigurationTemplate", operationId: "DeleteLaunchConfigurationTemplate" },
  { method: "POST", path: "/DeleteRecoveryInstance", operationId: "DeleteRecoveryInstance" },
  { method: "POST", path: "/DeleteReplicationConfigurationTemplate", operationId: "DeleteReplicationConfigurationTemplate" },
  { method: "POST", path: "/DeleteSourceNetwork", operationId: "DeleteSourceNetwork" },
  { method: "POST", path: "/DeleteSourceServer", operationId: "DeleteSourceServer" },
  { method: "POST", path: "/DescribeJobLogItems", operationId: "DescribeJobLogItems" },
  { method: "POST", path: "/DescribeJobs", operationId: "DescribeJobs" },
  { method: "POST", path: "/DescribeLaunchConfigurationTemplates", operationId: "DescribeLaunchConfigurationTemplates" },
  { method: "POST", path: "/DescribeRecoveryInstances", operationId: "DescribeRecoveryInstances" },
  { method: "POST", path: "/DescribeRecoverySnapshots", operationId: "DescribeRecoverySnapshots" },
  { method: "POST", path: "/DescribeReplicationConfigurationTemplates", operationId: "DescribeReplicationConfigurationTemplates" },
  { method: "POST", path: "/DescribeSourceNetworks", operationId: "DescribeSourceNetworks" },
  { method: "POST", path: "/DescribeSourceServers", operationId: "DescribeSourceServers" },
  { method: "POST", path: "/DisconnectRecoveryInstance", operationId: "DisconnectRecoveryInstance" },
  { method: "POST", path: "/DisconnectSourceServer", operationId: "DisconnectSourceServer" },
  { method: "POST", path: "/ExportSourceNetworkCfnTemplate", operationId: "ExportSourceNetworkCfnTemplate" },
  { method: "POST", path: "/GetFailbackReplicationConfiguration", operationId: "GetFailbackReplicationConfiguration" },
  { method: "POST", path: "/GetLaunchConfiguration", operationId: "GetLaunchConfiguration" },
  { method: "POST", path: "/GetReplicationConfiguration", operationId: "GetReplicationConfiguration" },
  { method: "POST", path: "/InitializeService", operationId: "InitializeService" },
  { method: "POST", path: "/ListExtensibleSourceServers", operationId: "ListExtensibleSourceServers" },
  { method: "GET", path: "/ListStagingAccounts", operationId: "ListStagingAccounts" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/RetryDataReplication", operationId: "RetryDataReplication" },
  { method: "POST", path: "/ReverseReplication", operationId: "ReverseReplication" },
  { method: "POST", path: "/StartFailbackLaunch", operationId: "StartFailbackLaunch" },
  { method: "POST", path: "/StartRecovery", operationId: "StartRecovery" },
  { method: "POST", path: "/StartReplication", operationId: "StartReplication" },
  { method: "POST", path: "/StartSourceNetworkRecovery", operationId: "StartSourceNetworkRecovery" },
  { method: "POST", path: "/StartSourceNetworkReplication", operationId: "StartSourceNetworkReplication" },
  { method: "POST", path: "/StopFailback", operationId: "StopFailback" },
  { method: "POST", path: "/StopReplication", operationId: "StopReplication" },
  { method: "POST", path: "/StopSourceNetworkReplication", operationId: "StopSourceNetworkReplication" },
  { method: "POST", path: "/TerminateRecoveryInstances", operationId: "TerminateRecoveryInstances" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/UpdateFailbackReplicationConfiguration", operationId: "UpdateFailbackReplicationConfiguration" },
  { method: "POST", path: "/UpdateLaunchConfiguration", operationId: "UpdateLaunchConfiguration" },
  { method: "POST", path: "/UpdateLaunchConfigurationTemplate", operationId: "UpdateLaunchConfigurationTemplate" },
  { method: "POST", path: "/UpdateReplicationConfiguration", operationId: "UpdateReplicationConfiguration" },
  { method: "POST", path: "/UpdateReplicationConfigurationTemplate", operationId: "UpdateReplicationConfigurationTemplate" },
];

/** Parses a response body: JSON when possible, `undefined` when empty. */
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

/** Fills `{param}` placeholders, validating each value before it is encoded. */
function fillPath(path: string, params: Record<string, string> | undefined): string {
  const filled = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(assertSafePathParam(key, value));
  });
  const relative = filled.startsWith("/") ? filled : `/${filled}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return relative;
}

function appendQuery(url: URL, query: QueryOptions | undefined): void {
  if (query === undefined) {
    return;
  }
  if (query.maxResults !== undefined) {
    url.searchParams.set("maxResults", assertSafeQueryValue("maxResults", String(query.maxResults)));
  }
  if (query.nextToken !== undefined && query.nextToken !== "") {
    url.searchParams.set("nextToken", assertSafeQueryValue("nextToken", query.nextToken));
  }
  for (const key of query.tagKeys ?? []) {
    url.searchParams.append("tagKeys", assertSafeQueryValue("tagKeys", key));
  }
}

/**
 * Builds an absolute request URL, refusing anything that escapes the
 * configured origin so a hostile path parameter cannot cause SSRF.
 */
export function buildRequestUrl(
  baseUrl: string,
  path: string,
  pathParams?: Record<string, string>,
  query?: QueryOptions
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new Error("Refusing to send credentials embedded in the base URL");
  }
  const relative = fillPath(path, pathParams);
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  appendQuery(url, query);
  return url.toString();
}

interface SendOptions {
  pathParams?: Record<string, string>;
  query?: QueryOptions;
  body?: JsonObject;
}

/** Outcome of a single HTTP attempt. */
type AttemptOutcome =
  | { readonly ok: true; readonly value: unknown }
  | { readonly ok: false; readonly error: unknown; readonly retryAfterMs: number | null };

/** Whether a failed attempt may be retried. */
function isRetryable(error: unknown): boolean {
  if (error instanceof DrsApiError) {
    return DEFAULT_RETRY_POLICY.retryableStatuses.includes(error.status);
  }
  if (error instanceof DrsTimeoutError) {
    return true;
  }
  return !(error instanceof Error && (error.name === "AbortError" || error.name === "DrsAbortError"));
}

/** Validates every header of a record before it reaches `Headers`. */
function safeHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
    out[name] = value;
  }
  return out;
}

/**
 * Client for AWS Elastic Disaster Recovery.
 *
 * Transport concerns (origin locking, timeouts, abort signals and retry with
 * backoff) live in one place so every endpoint method stays a thin typed
 * wrapper.
 */
export class DrsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly signer: Signer | undefined;

  constructor(config: DrsClientConfig = {}) {
    const region = assertSafeRegion(config.region ?? DEFAULT_REGION);
    this.baseUrl = (config.baseUrl ?? `https://drs.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = safeHeaders({
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    });
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = Math.max(0, config.maxRetries ?? DEFAULT_RETRY_POLICY.maxRetries);
    this.signal = config.signal;
    this.signer = config.signer;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, pathParams?: Record<string, string>, query?: QueryOptions): string {
    return buildRequestUrl(this.baseUrl, path, pathParams, query);
  }

  /** Runs one HTTP attempt with its own timeout and abort wiring. */
  private async attempt(
    operationId: string,
    method: string,
    url: string,
    payload: string | undefined,
    options: RequestOptions | undefined,
    external: AbortSignal | undefined
  ): Promise<AttemptOutcome> {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort(new DrsTimeoutError(this.timeoutMs));
    }, this.timeoutMs);
    const onAbort = (): void => {
      controller.abort(external === undefined ? undefined : abortReason(external));
    };
    external?.addEventListener("abort", onAbort, { once: true });
    try {
      const headerRecord: Record<string, string> = { ...this.defaultHeaders };
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        assertSafeHeader(key, value);
        headerRecord[key] = value;
      }
      if (this.signer !== undefined) {
        const signed = await this.signer({ method, url, headers: headerRecord, body: payload });
        for (const [key, value] of Object.entries(signed)) {
          assertSafeHeader(key, value);
          headerRecord[key] = value;
        }
      }
      const response = await this.fetchImpl(url, {
        method,
        headers: new Headers(headerRecord),
        body: payload,
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text);
      if (!response.ok) {
        return {
          ok: false,
          error: new DrsApiError(
            redactSecrets(`HTTP ${response.status} for ${operationId}`),
            response.status,
            parsed
          ),
          retryAfterMs: parseRetryAfter(response.headers.get("Retry-After")),
        };
      }
      if (text.length > 0 && typeof parsed === "string") {
        return {
          ok: false,
          error: new DrsApiError(`Malformed JSON response for ${operationId}`, response.status, text),
          retryAfterMs: null,
        };
      }
      return { ok: true, value: parsed };
    } catch (error) {
      const reason: unknown = controller.signal.reason;
      if (controller.signal.aborted && reason instanceof DrsTimeoutError) {
        return { ok: false, error: reason, retryAfterMs: null };
      }
      return { ok: false, error, retryAfterMs: null };
    } finally {
      clearTimeout(timer);
      external?.removeEventListener("abort", onAbort);
    }
  }

  private async send<T>(
    operationId: string,
    method: string,
    path: string,
    sendOptions?: SendOptions,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, sendOptions?.pathParams, sendOptions?.query);
    const body = sendOptions?.body;
    if (body !== undefined) {
      assertSafeJson(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external: AbortSignal | undefined = options?.signal ?? this.signal;
    let lastError: unknown = undefined;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (external !== undefined && external.aborted) {
        throw abortReason(external);
      }
      const outcome = await this.attempt(operationId, method, url, payload, options, external);
      if (outcome.ok) {
        return outcome.value as T;
      }
      lastError = outcome.error;
      if (external !== undefined && external.aborted) {
        throw abortReason(external);
      }
      if (attempt >= this.maxRetries || !isRetryable(outcome.error)) {
        break;
      }
      await abortableSleep(
        backoffDelay(attempt, DEFAULT_RETRY_POLICY, outcome.retryAfterMs),
        external
      );
    }
    throw lastError;
  }

  /** Associates a Source Network with an existing CloudFormation stack. */
  associateSourceNetworkStack(
    body: AssociateSourceNetworkStackRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("AssociateSourceNetworkStack", "POST", "/AssociateSourceNetworkStack", { body }, options);
  }

  /** Creates an extended Source Server in the target account. */
  createExtendedSourceServer(
    body: CreateExtendedSourceServerRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("CreateExtendedSourceServer", "POST", "/CreateExtendedSourceServer", { body }, options);
  }

  /** Creates a Launch Configuration Template. */
  createLaunchConfigurationTemplate(
    body: CreateLaunchConfigurationTemplateRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("CreateLaunchConfigurationTemplate", "POST", "/CreateLaunchConfigurationTemplate", { body }, options);
  }

  /** Creates a Replication Configuration Template. */
  createReplicationConfigurationTemplate(
    body: CreateReplicationConfigurationTemplateRequest,
    options?: RequestOptions
  ): Promise<ReplicationConfigurationTemplate> {
    return this.send<ReplicationConfigurationTemplate>("CreateReplicationConfigurationTemplate", "POST", "/CreateReplicationConfigurationTemplate", { body }, options);
  }

  /** Creates a Source Network for a VPC. */
  createSourceNetwork(body: CreateSourceNetworkRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("CreateSourceNetwork", "POST", "/CreateSourceNetwork", { body }, options);
  }

  /** Deletes a single Job by ID. */
  deleteJob(body: DeleteJobRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("DeleteJob", "POST", "/DeleteJob", { body }, options);
  }

  /** Deletes a single Launch Configuration Template by ID. */
  deleteLaunchConfigurationTemplate(
    body: DeleteLaunchConfigurationTemplateRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("DeleteLaunchConfigurationTemplate", "POST", "/DeleteLaunchConfigurationTemplate", { body }, options);
  }

  /** Deletes a single Recovery Instance by ID. */
  deleteRecoveryInstance(body: JsonObject, options?: RequestOptions): Promise<void> {
    return this.send<void>("DeleteRecoveryInstance", "POST", "/DeleteRecoveryInstance", { body }, options);
  }

  /** Deletes a single Replication Configuration Template by ID. */
  deleteReplicationConfigurationTemplate(
    body: DeleteReplicationConfigurationTemplateRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("DeleteReplicationConfigurationTemplate", "POST", "/DeleteReplicationConfigurationTemplate", { body }, options);
  }

  /** Deletes a Source Network. */
  deleteSourceNetwork(body: DeleteSourceNetworkRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("DeleteSourceNetwork", "POST", "/DeleteSourceNetwork", { body }, options);
  }

  /** Deletes a single Source Server by ID. */
  deleteSourceServer(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("DeleteSourceServer", "POST", "/DeleteSourceServer", { body }, options);
  }

  /** Retrieves a detailed Job log with pagination. */
  describeJobLogItems(
    body: DescribeJobLogItemsRequest,
    query?: QueryOptions,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("DescribeJobLogItems", "POST", "/DescribeJobLogItems", { body, query }, options);
  }

  /** Returns a list of Jobs, optionally filtered by ID and date range. */
  describeJobs(body: DescribeJobsRequest = {}, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("DescribeJobs", "POST", "/DescribeJobs", { body, query }, options);
  }

  /** Lists Launch Configuration Templates filtered by ID. */
  describeLaunchConfigurationTemplates(
    body: DescribeLaunchConfigurationTemplatesRequest = {},
    query?: QueryOptions,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("DescribeLaunchConfigurationTemplates", "POST", "/DescribeLaunchConfigurationTemplates", { body, query }, options);
  }

  /** Lists all Recovery Instances or multiple Recovery Instances by ID. */
  describeRecoveryInstances(
    body: DescribeRecoveryInstancesRequest = {},
    query?: QueryOptions,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("DescribeRecoveryInstances", "POST", "/DescribeRecoveryInstances", { body, query }, options);
  }

  /** Lists all Recovery Snapshots for a single Source Server. */
  describeRecoverySnapshots(
    body: DescribeRecoverySnapshotsRequest,
    query?: QueryOptions,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("DescribeRecoverySnapshots", "POST", "/DescribeRecoverySnapshots", { body, query }, options);
  }

  /** Lists all Replication Configuration Templates. */
  describeReplicationConfigurationTemplates(
    body: DescribeReplicationConfigurationTemplatesRequest = {},
    query?: QueryOptions,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("DescribeReplicationConfigurationTemplates", "POST", "/DescribeReplicationConfigurationTemplates", { body, query }, options);
  }

  /** Lists all Source Networks or multiple Source Networks filtered by ID. */
  describeSourceNetworks(
    body: DescribeSourceNetworksRequest = {},
    query?: QueryOptions,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("DescribeSourceNetworks", "POST", "/DescribeSourceNetworks", { body, query }, options);
  }

  /** Lists all Source Servers or multiple Source Servers filtered by ID. */
  describeSourceServers(
    body: DescribeSourceServersRequest = {},
    query?: QueryOptions,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("DescribeSourceServers", "POST", "/DescribeSourceServers", { body, query }, options);
  }

  /** Disconnects a Recovery Instance from Elastic Disaster Recovery. */
  disconnectRecoveryInstance(body: JsonObject, options?: RequestOptions): Promise<void> {
    return this.send<void>("DisconnectRecoveryInstance", "POST", "/DisconnectRecoveryInstance", { body }, options);
  }

  /** Disconnects a Source Server from Elastic Disaster Recovery. */
  disconnectSourceServer(body: JsonObject, options?: RequestOptions): Promise<SourceServer> {
    return this.send<SourceServer>("DisconnectSourceServer", "POST", "/DisconnectSourceServer", { body }, options);
  }

  /** Exports a Source Network CloudFormation template to an S3 bucket. */
  exportSourceNetworkCfnTemplate(
    body: ExportSourceNetworkCfnTemplateRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("ExportSourceNetworkCfnTemplate", "POST", "/ExportSourceNetworkCfnTemplate", { body }, options);
  }

  /** Returns the failback replication configuration of a Recovery Instance. */
  getFailbackReplicationConfiguration(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("GetFailbackReplicationConfiguration", "POST", "/GetFailbackReplicationConfiguration", { body }, options);
  }

  /** Gets a Launch Configuration filtered by Source Server ID. */
  getLaunchConfiguration(body: JsonObject, options?: RequestOptions): Promise<LaunchConfiguration> {
    return this.send<LaunchConfiguration>("GetLaunchConfiguration", "POST", "/GetLaunchConfiguration", { body }, options);
  }

  /** Gets a Replication Configuration filtered by Source Server ID. */
  getReplicationConfiguration(body: JsonObject, options?: RequestOptions): Promise<ReplicationConfiguration> {
    return this.send<ReplicationConfiguration>("GetReplicationConfiguration", "POST", "/GetReplicationConfiguration", { body }, options);
  }

  /** Initializes Elastic Disaster Recovery for the account. */
  initializeService(options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("InitializeService", "POST", "/InitializeService", undefined, options);
  }

  /** Lists Source Servers on a staging account that can be extended. */
  listExtensibleSourceServers(
    body: ListExtensibleSourceServersRequest,
    query?: QueryOptions,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("ListExtensibleSourceServers", "POST", "/ListExtensibleSourceServers", { body, query }, options);
  }

  /** Returns the staging accounts of existing extended Source Servers. */
  listStagingAccounts(query?: QueryOptions, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("ListStagingAccounts", "GET", "/ListStagingAccounts", { query }, options);
  }

  /** Lists all tags of a DRS resource. */
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>(
      "ListTagsForResource",
      "GET",
      "/tags/{resourceArn}",
      { pathParams: { resourceArn } },
      options
    );
  }

  /** Adds or overwrites the specified tags of a DRS resource. */
  tagResource(resourceArn: string, body: TagResourceRequest, options?: RequestOptions): Promise<void> {
    return this.send<void>(
      "TagResource",
      "POST",
      "/tags/{resourceArn}",
      { pathParams: { resourceArn }, body },
      options
    );
  }

  /** Deprecated: retries data replication for a Source Server. */
  retryDataReplication(body: JsonObject, options?: RequestOptions): Promise<SourceServer> {
    return this.send<SourceServer>("RetryDataReplication", "POST", "/RetryDataReplication", { body }, options);
  }

  /** Reverses replication between origin and target region. */
  reverseReplication(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("ReverseReplication", "POST", "/ReverseReplication", { body }, options);
  }

  /** Starts a failback launch Job for Recovery Instances. */
  startFailbackLaunch(body: StartFailbackLaunchRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("StartFailbackLaunch", "POST", "/StartFailbackLaunch", { body }, options);
  }

  /** Launches Recovery Instances for the given Source Servers. */
  startRecovery(body: StartRecoveryRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("StartRecovery", "POST", "/StartRecovery", { body }, options);
  }

  /** Starts replication for a stopped Source Server. */
  startReplication(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("StartReplication", "POST", "/StartReplication", { body }, options);
  }

  /** Deploys a VPC for the Source Network and starts a recovery Job. */
  startSourceNetworkRecovery(
    body: StartSourceNetworkRecoveryRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("StartSourceNetworkRecovery", "POST", "/StartSourceNetworkRecovery", { body }, options);
  }

  /** Starts replication for a Source Network. */
  startSourceNetworkReplication(
    body: StartSourceNetworkReplicationRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("StartSourceNetworkReplication", "POST", "/StartSourceNetworkReplication", { body }, options);
  }

  /** Stops the failback process for a Recovery Instance. */
  stopFailback(body: JsonObject, options?: RequestOptions): Promise<void> {
    return this.send<void>("StopFailback", "POST", "/StopFailback", { body }, options);
  }

  /** Stops replication for a Source Server. */
  stopReplication(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("StopReplication", "POST", "/StopReplication", { body }, options);
  }

  /** Stops replication for a Source Network. */
  stopSourceNetworkReplication(
    body: StopSourceNetworkReplicationRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("StopSourceNetworkReplication", "POST", "/StopSourceNetworkReplication", { body }, options);
  }

  /** Terminates the EC2 resources of the given Recovery Instances. */
  terminateRecoveryInstances(
    body: TerminateRecoveryInstancesRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("TerminateRecoveryInstances", "POST", "/TerminateRecoveryInstances", { body }, options);
  }

  /** Deletes the given tag keys from a DRS resource. */
  untagResource(resourceArn: string, tagKeys: string[], options?: RequestOptions): Promise<void> {
    return this.send<void>(
      "UntagResource",
      "DELETE",
      "/tags/{resourceArn}#tagKeys",
      { pathParams: { resourceArn }, query: { tagKeys } },
      options
    );
  }

  /** Updates the failback replication configuration of a Recovery Instance. */
  updateFailbackReplicationConfiguration(
    body: UpdateFailbackReplicationConfigurationRequest,
    options?: RequestOptions
  ): Promise<void> {
    return this.send<void>("UpdateFailbackReplicationConfiguration", "POST", "/UpdateFailbackReplicationConfiguration", { body }, options);
  }

  /** Updates a Launch Configuration by Source Server ID. */
  updateLaunchConfiguration(
    body: UpdateLaunchConfigurationRequest,
    options?: RequestOptions
  ): Promise<LaunchConfiguration> {
    return this.send<LaunchConfiguration>("UpdateLaunchConfiguration", "POST", "/UpdateLaunchConfiguration", { body }, options);
  }

  /** Updates an existing Launch Configuration Template by ID. */
  updateLaunchConfigurationTemplate(
    body: UpdateLaunchConfigurationTemplateRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.send<JsonObject>("UpdateLaunchConfigurationTemplate", "POST", "/UpdateLaunchConfigurationTemplate", { body }, options);
  }

  /** Updates a Replication Configuration by Source Server ID. */
  updateReplicationConfiguration(
    body: UpdateReplicationConfigurationRequest,
    options?: RequestOptions
  ): Promise<ReplicationConfiguration> {
    return this.send<ReplicationConfiguration>("UpdateReplicationConfiguration", "POST", "/UpdateReplicationConfiguration", { body }, options);
  }

  /** Updates a Replication Configuration Template by ID. */
  updateReplicationConfigurationTemplate(
    body: UpdateReplicationConfigurationTemplateRequest,
    options?: RequestOptions
  ): Promise<ReplicationConfigurationTemplate> {
    return this.send<ReplicationConfigurationTemplate>("UpdateReplicationConfigurationTemplate", "POST", "/UpdateReplicationConfigurationTemplate", { body }, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: DrsClientConfig = {}): DrsClient {
  return new DrsClient(config);
}
