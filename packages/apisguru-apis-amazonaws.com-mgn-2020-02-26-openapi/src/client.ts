/**
 * Zero-dependency TypeScript SDK for AWS Application Migration Service (MGN).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Every operation of
 * `specs/valid/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi.json` is
 * exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 */
import {
  assertBoundedInput,
  assertSafeBaseUrl,
  assertSafePathParam,
  assertSafeQueryValue,
  redactError,
  sanitizeHeaders,
} from "./security";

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

/** Configuration for {@link MgnClient}. */
export interface MgnClientConfig {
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
export class MgnApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MgnApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://mgn.${DEFAULT_REGION}.amazonaws.com`;

/** Map of tag key to tag value. */
export type TagsMap = Record<string, string>;
/** Account identifier, 12 or more digits. */
export type AccountID = string;
/** Application identifier, `app-` followed by 17 alphanumerics. */
export type ApplicationID = string;
/** Wave identifier, `wave-` followed by 17 alphanumerics. */
export type WaveID = string;
/** Source Server identifier, `s-` followed by 17 alphanumerics. */
export type SourceServerID = string;
/** Launch Configuration Template identifier. */
export type LaunchConfigurationTemplateID = string;
/** Replication Configuration Template identifier. */
export type ReplicationConfigurationTemplateID = string;
/** Job identifier, `mgnjob-` followed by 17 alphanumerics. */
export type JobID = string;
/** Export identifier, `export-` followed by 17 alphanumerics. */
export type ExportID = string;
/** Import identifier, `import-` followed by 17 alphanumerics. */
export type ImportID = string;
/** vCenter client identifier. */
export type VcenterClientID = string;
/** Amazon Resource Name. */
export type Arn = string;
/** Opaque pagination token. */
export type PaginationToken = string;
/** ISO-8601 timestamp string. */
export type ISO8601DatetimeString = string;
/** Launch disposition of a target instance in EC2. */
export type LaunchDisposition = "STOPPED" | "STARTED";
/** Target instance type right-sizing method. */
export type TargetInstanceTypeRightSizingMethod = "NONE" | "BASIC";
/** Replication engine used by a Source Server. */
export type ReplicationType = "AGENT_BASED" | "SNAPSHOT_SHIPPING";
/** Lifecycle state of a Source Server. */
export type LifeCycleState =
  | "STOPPED"
  | "NOT_READY"
  | "READY_FOR_TEST"
  | "TESTING"
  | "READY_FOR_CUTOVER"
  | "CUTTING_OVER"
  | "CUTOVER"
  | "DISCONNECTED"
  | "DISCOVERED"
  | "PENDING_INSTALLATION";

/** Machine license configuration. */
export interface Licensing {
  osByol?: boolean;
}

/** Launch template disk configuration. */
export interface LaunchTemplateDiskConf {
  iops?: number;
  throughput?: number;
  volumeType?: "io1" | "io2" | "gp3" | "gp2" | "st1" | "sc1" | "standard";
}

/** AWS Systems Manager Document executed after launch. */
export interface SsmDocument {
  actionName: string;
  ssmDocumentName: string;
  mustSucceedForCutover?: boolean;
  timeoutSeconds?: number;
  parameters?: Record<string, unknown>;
  externalParameters?: Record<string, unknown>;
}

/** Post launch actions executed on the Test or Cutover instance. */
export interface PostLaunchActions {
  deployment?: "TEST_AND_CUTOVER" | "CUTOVER_ONLY" | "TEST_ONLY";
  s3LogBucket?: string;
  s3OutputKeyPrefix?: string;
  cloudWatchLogGroupName?: string;
  ssmDocuments?: SsmDocument[];
}

/** Configuration of a replicated disk. */
export interface ReplicationConfigurationReplicatedDisk {
  deviceName?: string;
  iops?: number;
  isBootDisk?: boolean;
  stagingDiskType?: "AUTO" | "GP2" | "IO1" | "SC1" | "ST1" | "STANDARD" | "GP3" | "IO2";
  throughput?: number;
}

/** An Application grouping Source Servers and Waves. */
export interface Application extends JsonObject {
  applicationID?: ApplicationID;
  arn?: Arn;
  name?: string;
  description?: string;
  isArchived?: boolean;
  waveID?: WaveID;
  tags?: TagsMap;
}

/** A Wave grouping Applications. */
export interface Wave extends JsonObject {
  waveID?: WaveID;
  arn?: Arn;
  name?: string;
  description?: string;
  isArchived?: boolean;
  tags?: TagsMap;
}

/** A Source Server protected by MGN. */
export interface SourceServer extends JsonObject {
  sourceServerID?: SourceServerID;
  arn?: Arn;
  applicationID?: ApplicationID;
  isArchived?: boolean;
  replicationType?: ReplicationType;
  tags?: TagsMap;
}

/** An asynchronous MGN workflow. */
export interface Job extends JsonObject {
  jobID: JobID;
  arn?: Arn;
  type?: "LAUNCH" | "TERMINATE";
  status?: "PENDING" | "STARTED" | "COMPLETED";
  initiatedBy?: "START_TEST" | "START_CUTOVER" | "DIAGNOSTIC" | "TERMINATE";
  creationDateTime?: ISO8601DatetimeString;
  endDateTime?: ISO8601DatetimeString;
  tags?: TagsMap;
}

/** Account level Launch Configuration Template. */
export interface LaunchConfigurationTemplate extends JsonObject {
  launchConfigurationTemplateID: LaunchConfigurationTemplateID;
  arn?: Arn;
  ec2LaunchTemplateID?: string;
  launchDisposition?: LaunchDisposition;
  targetInstanceTypeRightSizingMethod?: TargetInstanceTypeRightSizingMethod;
  copyPrivateIp?: boolean;
  copyTags?: boolean;
  licensing?: Licensing;
  tags?: TagsMap;
}

/** Account level Replication Configuration Template. */
export interface ReplicationConfigurationTemplate extends JsonObject {
  replicationConfigurationTemplateID: ReplicationConfigurationTemplateID;
  arn?: Arn;
  stagingAreaSubnetId?: string;
  associateDefaultSecurityGroup?: boolean;
  replicationServersSecurityGroupsIDs?: string[];
  replicationServerInstanceType?: string;
  useDedicatedReplicationServer?: boolean;
  defaultLargeStagingDiskType?: "GP2" | "ST1" | "GP3";
  ebsEncryption?: "DEFAULT" | "CUSTOM";
  ebsEncryptionKeyArn?: Arn;
  bandwidthThrottling?: number;
  dataPlaneRouting?: "PRIVATE_IP" | "PUBLIC_IP";
  createPublicIP?: boolean;
  stagingAreaTags?: TagsMap;
  useFipsEndpoint?: boolean;
  tags?: TagsMap;
}

/** Launch configuration of a Source Server. */
export interface LaunchConfiguration extends JsonObject {
  sourceServerID?: SourceServerID;
  name?: string;
  ec2LaunchTemplateID?: string;
  launchDisposition?: LaunchDisposition;
  targetInstanceTypeRightSizingMethod?: TargetInstanceTypeRightSizingMethod;
  copyPrivateIp?: boolean;
  copyTags?: boolean;
  licensing?: Licensing;
  postLaunchActions?: PostLaunchActions;
}

/** Replication configuration of a Source Server. */
export interface ReplicationConfiguration extends JsonObject {
  sourceServerID?: SourceServerID;
  name?: string;
  stagingAreaSubnetId?: string;
  associateDefaultSecurityGroup?: boolean;
  replicationServersSecurityGroupsIDs?: string[];
  replicationServerInstanceType?: string;
  useDedicatedReplicationServer?: boolean;
  defaultLargeStagingDiskType?: "GP2" | "ST1" | "GP3";
  ebsEncryption?: "DEFAULT" | "CUSTOM";
  ebsEncryptionKeyArn?: Arn;
  bandwidthThrottling?: number;
  dataPlaneRouting?: "PRIVATE_IP" | "PUBLIC_IP";
  createPublicIP?: boolean;
  stagingAreaTags?: TagsMap;
  useFipsEndpoint?: boolean;
  replicatedDisks?: ReplicationConfigurationReplicatedDisk[];
}

/** Post migration custom action attached to a Source Server. */
export interface SourceServerActionDocument extends JsonObject {
  actionID?: string;
  actionName?: string;
  documentIdentifier?: string;
  order?: number;
  active?: boolean;
  timeoutSeconds?: number;
  sourceServerID?: SourceServerID;
}

/** Post migration custom action attached to a Launch Configuration Template. */
export interface TemplateActionDocument extends JsonObject {
  actionID?: string;
  actionName?: string;
  documentIdentifier?: string;
  order?: number;
  active?: boolean;
  timeoutSeconds?: number;
  launchConfigurationTemplateID?: LaunchConfigurationTemplateID;
}

export interface AssociateSourceServersRequest extends JsonObject {
  applicationID: ApplicationID;
  sourceServerIDs: SourceServerID[];
  accountID?: AccountID;
}

export interface CreateApplicationRequest extends JsonObject {
  name: string;
  description?: string;
  tags?: TagsMap;
  accountID?: AccountID;
}

export interface CreateWaveRequest extends JsonObject {
  name: string;
  description?: string;
  tags?: TagsMap;
  accountID?: AccountID;
}

export interface StartCutoverRequest extends JsonObject {
  sourceServerIDs: SourceServerID[];
  tags?: TagsMap;
  accountID?: AccountID;
}

export interface StartTestRequest extends JsonObject {
  sourceServerIDs: SourceServerID[];
  tags?: TagsMap;
  accountID?: AccountID;
}

export interface TerminateTargetInstancesRequest extends JsonObject {
  sourceServerIDs: SourceServerID[];
  tags?: TagsMap;
  accountID?: AccountID;
}

export interface TagResourceRequest extends JsonObject {
  tags: TagsMap;
}

export interface StartExportRequest extends JsonObject {
  s3Bucket: string;
  s3Key: string;
  s3BucketOwner?: AccountID;
}

export interface StartImportRequest extends JsonObject {
  s3BucketSource: { s3Bucket?: string; s3BucketOwner?: AccountID; s3Key?: string };
  clientToken?: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/ArchiveApplication", operationId: "ArchiveApplication" },
  { method: "POST", path: "/ArchiveWave", operationId: "ArchiveWave" },
  { method: "POST", path: "/AssociateApplications", operationId: "AssociateApplications" },
  { method: "POST", path: "/AssociateSourceServers", operationId: "AssociateSourceServers" },
  { method: "POST", path: "/ChangeServerLifeCycleState", operationId: "ChangeServerLifeCycleState" },
  { method: "POST", path: "/CreateApplication", operationId: "CreateApplication" },
  { method: "POST", path: "/CreateLaunchConfigurationTemplate", operationId: "CreateLaunchConfigurationTemplate" },
  { method: "POST", path: "/CreateReplicationConfigurationTemplate", operationId: "CreateReplicationConfigurationTemplate" },
  { method: "POST", path: "/CreateWave", operationId: "CreateWave" },
  { method: "POST", path: "/DeleteApplication", operationId: "DeleteApplication" },
  { method: "POST", path: "/DeleteJob", operationId: "DeleteJob" },
  { method: "POST", path: "/DeleteLaunchConfigurationTemplate", operationId: "DeleteLaunchConfigurationTemplate" },
  { method: "POST", path: "/DeleteReplicationConfigurationTemplate", operationId: "DeleteReplicationConfigurationTemplate" },
  { method: "POST", path: "/DeleteSourceServer", operationId: "DeleteSourceServer" },
  { method: "POST", path: "/DeleteVcenterClient", operationId: "DeleteVcenterClient" },
  { method: "POST", path: "/DeleteWave", operationId: "DeleteWave" },
  { method: "POST", path: "/DescribeJobLogItems", operationId: "DescribeJobLogItems" },
  { method: "POST", path: "/DescribeJobs", operationId: "DescribeJobs" },
  { method: "POST", path: "/DescribeLaunchConfigurationTemplates", operationId: "DescribeLaunchConfigurationTemplates" },
  { method: "POST", path: "/DescribeReplicationConfigurationTemplates", operationId: "DescribeReplicationConfigurationTemplates" },
  { method: "POST", path: "/DescribeSourceServers", operationId: "DescribeSourceServers" },
  { method: "GET", path: "/DescribeVcenterClients", operationId: "DescribeVcenterClients" },
  { method: "POST", path: "/DisassociateApplications", operationId: "DisassociateApplications" },
  { method: "POST", path: "/DisassociateSourceServers", operationId: "DisassociateSourceServers" },
  { method: "POST", path: "/DisconnectFromService", operationId: "DisconnectFromService" },
  { method: "POST", path: "/FinalizeCutover", operationId: "FinalizeCutover" },
  { method: "POST", path: "/GetLaunchConfiguration", operationId: "GetLaunchConfiguration" },
  { method: "POST", path: "/GetReplicationConfiguration", operationId: "GetReplicationConfiguration" },
  { method: "POST", path: "/InitializeService", operationId: "InitializeService" },
  { method: "POST", path: "/ListApplications", operationId: "ListApplications" },
  { method: "POST", path: "/ListExportErrors", operationId: "ListExportErrors" },
  { method: "POST", path: "/ListExports", operationId: "ListExports" },
  { method: "POST", path: "/ListImportErrors", operationId: "ListImportErrors" },
  { method: "POST", path: "/ListImports", operationId: "ListImports" },
  { method: "POST", path: "/ListManagedAccounts", operationId: "ListManagedAccounts" },
  { method: "POST", path: "/ListSourceServerActions", operationId: "ListSourceServerActions" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/ListTemplateActions", operationId: "ListTemplateActions" },
  { method: "POST", path: "/ListWaves", operationId: "ListWaves" },
  { method: "POST", path: "/MarkAsArchived", operationId: "MarkAsArchived" },
  { method: "POST", path: "/PauseReplication", operationId: "PauseReplication" },
  { method: "POST", path: "/PutSourceServerAction", operationId: "PutSourceServerAction" },
  { method: "POST", path: "/PutTemplateAction", operationId: "PutTemplateAction" },
  { method: "POST", path: "/RemoveSourceServerAction", operationId: "RemoveSourceServerAction" },
  { method: "POST", path: "/RemoveTemplateAction", operationId: "RemoveTemplateAction" },
  { method: "POST", path: "/ResumeReplication", operationId: "ResumeReplication" },
  { method: "POST", path: "/RetryDataReplication", operationId: "RetryDataReplication" },
  { method: "POST", path: "/StartCutover", operationId: "StartCutover" },
  { method: "POST", path: "/StartExport", operationId: "StartExport" },
  { method: "POST", path: "/StartImport", operationId: "StartImport" },
  { method: "POST", path: "/StartReplication", operationId: "StartReplication" },
  { method: "POST", path: "/StartTest", operationId: "StartTest" },
  { method: "POST", path: "/StopReplication", operationId: "StopReplication" },
  { method: "POST", path: "/TerminateTargetInstances", operationId: "TerminateTargetInstances" },
  { method: "POST", path: "/UnarchiveApplication", operationId: "UnarchiveApplication" },
  { method: "POST", path: "/UnarchiveWave", operationId: "UnarchiveWave" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/UpdateApplication", operationId: "UpdateApplication" },
  { method: "POST", path: "/UpdateLaunchConfiguration", operationId: "UpdateLaunchConfiguration" },
  { method: "POST", path: "/UpdateLaunchConfigurationTemplate", operationId: "UpdateLaunchConfigurationTemplate" },
  { method: "POST", path: "/UpdateReplicationConfiguration", operationId: "UpdateReplicationConfiguration" },
  { method: "POST", path: "/UpdateReplicationConfigurationTemplate", operationId: "UpdateReplicationConfigurationTemplate" },
  { method: "POST", path: "/UpdateSourceServerReplicationType", operationId: "UpdateSourceServerReplicationType" },
  { method: "POST", path: "/UpdateWave", operationId: "UpdateWave" },
];

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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

function fillPath(path: string, params: Record<string, string> | undefined): string {
  const filled = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    assertSafePathParam(key, value);
    return encodeURIComponent(value);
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
    const maxResults = String(query.maxResults);
    assertSafeQueryValue("maxResults", maxResults);
    url.searchParams.set("maxResults", maxResults);
  }
  if (query.nextToken !== undefined && query.nextToken !== "") {
    assertSafeQueryValue("nextToken", query.nextToken);
    url.searchParams.set("nextToken", query.nextToken);
  }
  for (const key of query.tagKeys ?? []) {
    assertSafeQueryValue("tagKeys", key);
    url.searchParams.append("tagKeys", key);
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
  const base = new URL(assertSafeBaseUrl(baseUrl));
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

/**
 * Client for AWS Application Migration Service.
 *
 * Transport concerns (origin locking, header validation, payload bounds,
 * timeouts, abort signals and retry with backoff) live in one place so every
 * endpoint method stays a thin typed wrapper.
 */
export class MgnClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly signer: Signer | undefined;

  constructor(config: MgnClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = assertSafeBaseUrl(config.baseUrl ?? `https://mgn.${region}.amazonaws.com`);
    this.defaultHeaders = sanitizeHeaders({
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    });
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.signer = config.signer;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, pathParams?: Record<string, string>, query?: QueryOptions): string {
    return buildRequestUrl(this.baseUrl, path, pathParams, query);
  }

  private async send<T>(
    operationId: string,
    method: string,
    path: string,
    sendOptions?: SendOptions,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, sendOptions?.pathParams, sendOptions?.query);
    if (sendOptions?.body !== undefined) {
      assertBoundedInput(sendOptions.body);
    }
    const payload = sendOptions?.body === undefined ? undefined : JSON.stringify(sendOptions.body);
    const requestHeaders = sanitizeHeaders(options?.headers);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headerRecord: Record<string, string> = { ...this.defaultHeaders, ...requestHeaders };
        if (this.signer !== undefined) {
          const signed = await this.signer({ method, url, headers: headerRecord, body: payload });
          for (const [key, value] of Object.entries(sanitizeHeaders(signed))) {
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
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new MgnApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof MgnApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw redactError(error);
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw redactError(lastError);
  }

  /** Archive application. */
  archiveApplication(body: JsonObject, options?: RequestOptions): Promise<Application> {
    return this.send<Application>("ArchiveApplication", "POST", "/ArchiveApplication", { body }, options);
  }

  /** Archive wave. */
  archiveWave(body: JsonObject, options?: RequestOptions): Promise<Wave> {
    return this.send<Wave>("ArchiveWave", "POST", "/ArchiveWave", { body }, options);
  }

  /** Associate applications to wave. */
  associateApplications(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("AssociateApplications", "POST", "/AssociateApplications", { body }, options);
  }

  /** Associate source servers to application. */
  associateSourceServers(body: AssociateSourceServersRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("AssociateSourceServers", "POST", "/AssociateSourceServers", { body }, options);
  }

  /** Set the lifecycle state of specific Source Servers. */
  changeServerLifeCycleState(body: JsonObject, options?: RequestOptions): Promise<SourceServer> {
    return this.send<SourceServer>("ChangeServerLifeCycleState", "POST", "/ChangeServerLifeCycleState", { body }, options);
  }

  /** Create application. */
  createApplication(body: CreateApplicationRequest, options?: RequestOptions): Promise<Application> {
    return this.send<Application>("CreateApplication", "POST", "/CreateApplication", { body }, options);
  }

  /** Creates a new Launch Configuration Template. */
  createLaunchConfigurationTemplate(body: JsonObject, options?: RequestOptions): Promise<LaunchConfigurationTemplate> {
    return this.send<LaunchConfigurationTemplate>("CreateLaunchConfigurationTemplate", "POST", "/CreateLaunchConfigurationTemplate", { body }, options);
  }

  /** Creates a new ReplicationConfigurationTemplate. */
  createReplicationConfigurationTemplate(body: JsonObject, options?: RequestOptions): Promise<ReplicationConfigurationTemplate> {
    return this.send<ReplicationConfigurationTemplate>("CreateReplicationConfigurationTemplate", "POST", "/CreateReplicationConfigurationTemplate", { body }, options);
  }

  /** Create wave. */
  createWave(body: CreateWaveRequest, options?: RequestOptions): Promise<Wave> {
    return this.send<Wave>("CreateWave", "POST", "/CreateWave", { body }, options);
  }

  /** Delete application. */
  deleteApplication(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("DeleteApplication", "POST", "/DeleteApplication", { body }, options);
  }

  /** Deletes a single Job by ID. */
  deleteJob(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("DeleteJob", "POST", "/DeleteJob", { body }, options);
  }

  /** Deletes a single Launch Configuration Template by ID. */
  deleteLaunchConfigurationTemplate(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("DeleteLaunchConfigurationTemplate", "POST", "/DeleteLaunchConfigurationTemplate", { body }, options);
  }

  /** Deletes a single Replication Configuration Template by ID. */
  deleteReplicationConfigurationTemplate(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("DeleteReplicationConfigurationTemplate", "POST", "/DeleteReplicationConfigurationTemplate", { body }, options);
  }

  /** Deletes a single source server by ID. */
  deleteSourceServer(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("DeleteSourceServer", "POST", "/DeleteSourceServer", { body }, options);
  }

  /** Deletes a given vCenter client by ID. */
  deleteVcenterClient(body: JsonObject, options?: RequestOptions): Promise<void> {
    return this.send<void>("DeleteVcenterClient", "POST", "/DeleteVcenterClient", { body }, options);
  }

  /** Delete wave. */
  deleteWave(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("DeleteWave", "POST", "/DeleteWave", { body }, options);
  }

  /** Retrieves detailed job log items with paging. */
  describeJobLogItems(body: JsonObject, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("DescribeJobLogItems", "POST", "/DescribeJobLogItems", { body, query }, options);
  }

  /** Returns a list of Jobs. */
  describeJobs(body: JsonObject = {}, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("DescribeJobs", "POST", "/DescribeJobs", { body, query }, options);
  }

  /** Lists all Launch Configuration Templates, filtered by template IDs. */
  describeLaunchConfigurationTemplates(body: JsonObject = {}, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("DescribeLaunchConfigurationTemplates", "POST", "/DescribeLaunchConfigurationTemplates", { body, query }, options);
  }

  /** Lists all ReplicationConfigurationTemplates, filtered by template IDs. */
  describeReplicationConfigurationTemplates(body: JsonObject = {}, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("DescribeReplicationConfigurationTemplates", "POST", "/DescribeReplicationConfigurationTemplates", { body, query }, options);
  }

  /** Retrieves all Source Servers or multiple Source Servers by ID. */
  describeSourceServers(body: JsonObject = {}, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("DescribeSourceServers", "POST", "/DescribeSourceServers", { body, query }, options);
  }

  /** Returns a list of the installed vCenter clients. */
  describeVcenterClients(query?: QueryOptions, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("DescribeVcenterClients", "GET", "/DescribeVcenterClients", { query }, options);
  }

  /** Disassociate applications from wave. */
  disassociateApplications(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("DisassociateApplications", "POST", "/DisassociateApplications", { body }, options);
  }

  /** Disassociate source servers from application. */
  disassociateSourceServers(body: AssociateSourceServersRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("DisassociateSourceServers", "POST", "/DisassociateSourceServers", { body }, options);
  }

  /** Disconnects specific Source Servers from the service. */
  disconnectFromService(body: JsonObject, options?: RequestOptions): Promise<SourceServer> {
    return this.send<SourceServer>("DisconnectFromService", "POST", "/DisconnectFromService", { body }, options);
  }

  /** Finalizes the cutover immediately for specific Source Servers. */
  finalizeCutover(body: JsonObject, options?: RequestOptions): Promise<SourceServer> {
    return this.send<SourceServer>("FinalizeCutover", "POST", "/FinalizeCutover", { body }, options);
  }

  /** Lists all LaunchConfigurations, filtered by Source Server IDs. */
  getLaunchConfiguration(body: JsonObject, options?: RequestOptions): Promise<LaunchConfiguration> {
    return this.send<LaunchConfiguration>("GetLaunchConfiguration", "POST", "/GetLaunchConfiguration", { body }, options);
  }

  /** Lists all ReplicationConfigurations, filtered by Source Server ID. */
  getReplicationConfiguration(body: JsonObject, options?: RequestOptions): Promise<ReplicationConfiguration> {
    return this.send<ReplicationConfiguration>("GetReplicationConfiguration", "POST", "/GetReplicationConfiguration", { body }, options);
  }

  /** Initialize Application Migration Service. */
  initializeService(options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("InitializeService", "POST", "/InitializeService", undefined, options);
  }

  /** Retrieves all applications or multiple applications by ID. */
  listApplications(body: JsonObject = {}, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("ListApplications", "POST", "/ListApplications", { body, query }, options);
  }

  /** List export errors. */
  listExportErrors(body: JsonObject, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("ListExportErrors", "POST", "/ListExportErrors", { body, query }, options);
  }

  /** List exports. */
  listExports(body: JsonObject = {}, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("ListExports", "POST", "/ListExports", { body, query }, options);
  }

  /** List import errors. */
  listImportErrors(body: JsonObject, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("ListImportErrors", "POST", "/ListImportErrors", { body, query }, options);
  }

  /** List imports. */
  listImports(body: JsonObject = {}, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("ListImports", "POST", "/ListImports", { body, query }, options);
  }

  /** List Managed Accounts. */
  listManagedAccounts(body: JsonObject = {}, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("ListManagedAccounts", "POST", "/ListManagedAccounts", { body, query }, options);
  }

  /** List source server post migration custom actions. */
  listSourceServerActions(body: JsonObject, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("ListSourceServerActions", "POST", "/ListSourceServerActions", { body, query }, options);
  }

  /** List all tags for a resource. */
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>(
      "ListTagsForResource",
      "GET",
      "/tags/{resourceArn}",
      { pathParams: { resourceArn } },
      options
    );
  }

  /** Adds or overwrites only the specified tags for a resource. */
  tagResource(resourceArn: string, body: TagResourceRequest, options?: RequestOptions): Promise<void> {
    return this.send<void>(
      "TagResource",
      "POST",
      "/tags/{resourceArn}",
      { pathParams: { resourceArn }, body },
      options
    );
  }

  /** List template post migration custom actions. */
  listTemplateActions(body: JsonObject, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("ListTemplateActions", "POST", "/ListTemplateActions", { body, query }, options);
  }

  /** Retrieves all waves or multiple waves by ID. */
  listWaves(body: JsonObject = {}, query?: QueryOptions, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("ListWaves", "POST", "/ListWaves", { body, query }, options);
  }

  /** Archives specific Source Servers by ID. */
  markAsArchived(body: JsonObject, options?: RequestOptions): Promise<SourceServer> {
    return this.send<SourceServer>("MarkAsArchived", "POST", "/MarkAsArchived", { body }, options);
  }

  /** Pause Replication. */
  pauseReplication(body: JsonObject, options?: RequestOptions): Promise<SourceServer> {
    return this.send<SourceServer>("PauseReplication", "POST", "/PauseReplication", { body }, options);
  }

  /** Put source server post migration custom action. */
  putSourceServerAction(body: JsonObject, options?: RequestOptions): Promise<SourceServerActionDocument> {
    return this.send<SourceServerActionDocument>("PutSourceServerAction", "POST", "/PutSourceServerAction", { body }, options);
  }

  /** Put template post migration custom action. */
  putTemplateAction(body: JsonObject, options?: RequestOptions): Promise<TemplateActionDocument> {
    return this.send<TemplateActionDocument>("PutTemplateAction", "POST", "/PutTemplateAction", { body }, options);
  }

  /** Remove source server post migration custom action. */
  removeSourceServerAction(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("RemoveSourceServerAction", "POST", "/RemoveSourceServerAction", { body }, options);
  }

  /** Remove template post migration custom action. */
  removeTemplateAction(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("RemoveTemplateAction", "POST", "/RemoveTemplateAction", { body }, options);
  }

  /** Resume Replication. */
  resumeReplication(body: JsonObject, options?: RequestOptions): Promise<SourceServer> {
    return this.send<SourceServer>("ResumeReplication", "POST", "/ResumeReplication", { body }, options);
  }

  /** Causes the data replication initiation sequence to begin immediately. */
  retryDataReplication(body: JsonObject, options?: RequestOptions): Promise<SourceServer> {
    return this.send<SourceServer>("RetryDataReplication", "POST", "/RetryDataReplication", { body }, options);
  }

  /** Launches a Cutover Instance for specific Source Servers. */
  startCutover(body: StartCutoverRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("StartCutover", "POST", "/StartCutover", { body }, options);
  }

  /** Start export. */
  startExport(body: StartExportRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("StartExport", "POST", "/StartExport", { body }, options);
  }

  /** Start import. */
  startImport(body: StartImportRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("StartImport", "POST", "/StartImport", { body }, options);
  }

  /** Starts replication for SNAPSHOT_SHIPPING agents. */
  startReplication(body: JsonObject, options?: RequestOptions): Promise<SourceServer> {
    return this.send<SourceServer>("StartReplication", "POST", "/StartReplication", { body }, options);
  }

  /** Launches a Test Instance for specific Source Servers. */
  startTest(body: StartTestRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("StartTest", "POST", "/StartTest", { body }, options);
  }

  /** Stop Replication. */
  stopReplication(body: JsonObject, options?: RequestOptions): Promise<SourceServer> {
    return this.send<SourceServer>("StopReplication", "POST", "/StopReplication", { body }, options);
  }

  /** Starts a job that terminates specific launched EC2 Test and Cutover instances. */
  terminateTargetInstances(body: TerminateTargetInstancesRequest, options?: RequestOptions): Promise<JsonObject> {
    return this.send<JsonObject>("TerminateTargetInstances", "POST", "/TerminateTargetInstances", { body }, options);
  }

  /** Unarchive application. */
  unarchiveApplication(body: JsonObject, options?: RequestOptions): Promise<Application> {
    return this.send<Application>("UnarchiveApplication", "POST", "/UnarchiveApplication", { body }, options);
  }

  /** Unarchive wave. */
  unarchiveWave(body: JsonObject, options?: RequestOptions): Promise<Wave> {
    return this.send<Wave>("UnarchiveWave", "POST", "/UnarchiveWave", { body }, options);
  }

  /** Deletes the specified set of tags from a resource. */
  untagResource(resourceArn: string, tagKeys: string[], options?: RequestOptions): Promise<void> {
    return this.send<void>(
      "UntagResource",
      "DELETE",
      "/tags/{resourceArn}#tagKeys",
      { pathParams: { resourceArn }, query: { tagKeys } },
      options
    );
  }

  /** Update application. */
  updateApplication(body: JsonObject, options?: RequestOptions): Promise<Application> {
    return this.send<Application>("UpdateApplication", "POST", "/UpdateApplication", { body }, options);
  }

  /** Updates multiple LaunchConfigurations by Source Server ID. */
  updateLaunchConfiguration(body: JsonObject, options?: RequestOptions): Promise<LaunchConfiguration> {
    return this.send<LaunchConfiguration>("UpdateLaunchConfiguration", "POST", "/UpdateLaunchConfiguration", { body }, options);
  }

  /** Updates an existing Launch Configuration Template by ID. */
  updateLaunchConfigurationTemplate(body: JsonObject, options?: RequestOptions): Promise<LaunchConfigurationTemplate> {
    return this.send<LaunchConfigurationTemplate>("UpdateLaunchConfigurationTemplate", "POST", "/UpdateLaunchConfigurationTemplate", { body }, options);
  }

  /** Updates multiple ReplicationConfigurations by Source Server ID. */
  updateReplicationConfiguration(body: JsonObject, options?: RequestOptions): Promise<ReplicationConfiguration> {
    return this.send<ReplicationConfiguration>("UpdateReplicationConfiguration", "POST", "/UpdateReplicationConfiguration", { body }, options);
  }

  /** Updates multiple ReplicationConfigurationTemplates by ID. */
  updateReplicationConfigurationTemplate(body: JsonObject, options?: RequestOptions): Promise<ReplicationConfigurationTemplate> {
    return this.send<ReplicationConfigurationTemplate>("UpdateReplicationConfigurationTemplate", "POST", "/UpdateReplicationConfigurationTemplate", { body }, options);
  }

  /** Change between AGENT_BASED and SNAPSHOT_SHIPPING replication types. */
  updateSourceServerReplicationType(body: JsonObject, options?: RequestOptions): Promise<SourceServer> {
    return this.send<SourceServer>("UpdateSourceServerReplicationType", "POST", "/UpdateSourceServerReplicationType", { body }, options);
  }

  /** Update wave. */
  updateWave(body: JsonObject, options?: RequestOptions): Promise<Wave> {
    return this.send<Wave>("UpdateWave", "POST", "/UpdateWave", { body }, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: MgnClientConfig = {}): MgnClient {
  return new MgnClient(config);
}
