/**
 * Zero-dependency TypeScript SDK for the AWS Server Migration Service API
 * (2016-10-24).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation maps 1:1 to the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-sms-2016-10-24-openapi.json`.
 *
 * The service speaks the AWS JSON-RPC protocol: all operations are `POST`
 * requests to `/` carrying an `X-Amz-Target` header that names the action.
 */
import { buildPath, resolveSameOrigin, type QueryValue } from "./url";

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

/** Configuration for {@link SmsClient}. */
export interface SmsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SmsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SmsApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default AWS region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";
/** Default AWS Server Migration Service endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://sms.${DEFAULT_REGION}.amazonaws.com`;
/** JSON-RPC target prefix shared by every action of this API version. */
export const TARGET_PREFIX = "AWSServerMigrationService_V2016_10_24";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Timestamp serialized as an ISO-8601 date-time string. */
export type Timestamp = string;

/** Key/value pair that can be assigned to an application. */
export interface Tag {
  key?: string;
  value?: string;
}

/** Location of an Amazon S3 object. */
export interface S3Location {
  bucket?: string;
  key?: string;
}

/** Represents a VM server location. */
export interface VmServerAddress {
  vmManagerId?: string;
  vmId?: string;
}

/** Represents a VM server. */
export interface VmServer {
  vmServerAddress?: VmServerAddress;
  vmName?: string;
  vmManagerName?: string;
  vmManagerType?: VmManagerType;
  vmPath?: string;
}

/** The VM management product. */
export type VmManagerType = "VSPHERE" | "SCVMM" | "HYPERV-MANAGER";

/** The type of server. */
export type ServerType = "VIRTUAL_MACHINE";

/** Represents a server. */
export interface Server {
  serverId?: string;
  serverType?: ServerType;
  vmServer?: VmServer;
  replicationJobId?: string;
  replicationJobTerminated?: boolean;
}

/** Logical grouping of servers. */
export interface ServerGroup {
  serverGroupId?: string;
  name?: string;
  serverList?: Server[];
}

/** The status of a connector. */
export type ConnectorStatus = "HEALTHY" | "UNHEALTHY";

/** The capabilities of a connector. */
export type ConnectorCapability =
  | "VSPHERE"
  | "SCVMM"
  | "HYPERV-MANAGER"
  | "SNAPSHOT_BATCHING"
  | "SMS_OPTIMIZED";

/** Represents a connector. */
export interface Connector {
  connectorId?: string;
  version?: string;
  status?: ConnectorStatus;
  capabilityList?: ConnectorCapability[];
  vmManagerName?: string;
  vmManagerType?: VmManagerType;
  vmManagerId?: string;
  ipAddress?: string;
  macAddress?: string;
  associatedOn?: Timestamp;
}

/** Status of an application. */
export type AppStatus = "CREATING" | "ACTIVE" | "UPDATING" | "DELETING" | "DELETED" | "DELETE_FAILED";

/** Replication status of an application. */
export type AppReplicationStatus =
  | "READY_FOR_CONFIGURATION"
  | "CONFIGURATION_IN_PROGRESS"
  | "CONFIGURATION_INVALID"
  | "READY_FOR_REPLICATION"
  | "VALIDATION_IN_PROGRESS"
  | "REPLICATION_PENDING"
  | "REPLICATION_IN_PROGRESS"
  | "REPLICATED"
  | "PARTIALLY_REPLICATED"
  | "DELTA_REPLICATION_IN_PROGRESS"
  | "DELTA_REPLICATED"
  | "DELTA_REPLICATION_FAILED"
  | "REPLICATION_FAILED"
  | "REPLICATION_STOPPING"
  | "REPLICATION_STOP_FAILED"
  | "REPLICATION_STOPPED";

/** Launch status of an application. */
export type AppLaunchStatus =
  | "READY_FOR_CONFIGURATION"
  | "CONFIGURATION_IN_PROGRESS"
  | "CONFIGURATION_INVALID"
  | "READY_FOR_LAUNCH"
  | "VALIDATION_IN_PROGRESS"
  | "LAUNCH_PENDING"
  | "LAUNCH_IN_PROGRESS"
  | "LAUNCHED"
  | "PARTIALLY_LAUNCHED"
  | "DELTA_LAUNCH_IN_PROGRESS"
  | "DELTA_LAUNCH_FAILED"
  | "LAUNCH_FAILED"
  | "TERMINATE_IN_PROGRESS"
  | "TERMINATE_FAILED"
  | "TERMINATED";

/** Configuration status of an application's launch settings. */
export type AppLaunchConfigurationStatus = "NOT_CONFIGURED" | "CONFIGURED";

/** Configuration status of an application's replication settings. */
export type AppReplicationConfigurationStatus = "NOT_CONFIGURED" | "CONFIGURED";

/** Details about the latest launch of an application. */
export interface LaunchDetails {
  latestLaunchTime?: Timestamp;
  stackName?: string;
  stackId?: string;
}

/** Information about the application. */
export interface AppSummary {
  appId?: string;
  importedAppId?: string;
  name?: string;
  description?: string;
  status?: AppStatus;
  statusMessage?: string;
  replicationConfigurationStatus?: AppReplicationConfigurationStatus;
  replicationStatus?: AppReplicationStatus;
  replicationStatusMessage?: string;
  latestReplicationTime?: Timestamp;
  launchConfigurationStatus?: AppLaunchConfigurationStatus;
  launchStatus?: AppLaunchStatus;
  launchStatusMessage?: string;
  launchDetails?: LaunchDetails;
  creationTime?: Timestamp;
  lastModified?: Timestamp;
  roleName?: string;
  totalServerGroups?: number;
  totalServers?: number;
}

/** State of a replication job. */
export type ReplicationJobState =
  | "PENDING"
  | "ACTIVE"
  | "FAILED"
  | "DELETING"
  | "DELETED"
  | "COMPLETED"
  | "PAUSED_ON_FAILURE"
  | "FAILING";

/** State of a replication run. */
export type ReplicationRunState =
  | "PENDING"
  | "MISSED"
  | "ACTIVE"
  | "FAILED"
  | "COMPLETED"
  | "DELETING"
  | "DELETED";

/** Type of a replication run. */
export type ReplicationRunType = "ON_DEMAND" | "AUTOMATIC";

/** Details of the current stage of a replication run. */
export interface ReplicationRunStageDetails {
  stage?: string;
  stageProgress?: string;
}

/** Represents a replication run. */
export interface ReplicationRun {
  replicationRunId?: string;
  state?: ReplicationRunState;
  type?: ReplicationRunType;
  stageDetails?: ReplicationRunStageDetails;
  statusMessage?: string;
  amiId?: string;
  scheduledStartTime?: Timestamp;
  completedTime?: Timestamp;
  description?: string;
  encrypted?: boolean;
  kmsKeyId?: string;
}

/** Represents a replication job. */
export interface ReplicationJob {
  replicationJobId?: string;
  serverId?: string;
  serverType?: ServerType;
  vmServer?: VmServer;
  seedReplicationTime?: Timestamp;
  frequency?: number;
  runOnce?: boolean;
  nextReplicationRunStartTime?: Timestamp;
  licenseType?: LicenseType;
  roleName?: string;
  latestAmiId?: string;
  state?: ReplicationJobState;
  statusMessage?: string;
  description?: string;
  numberOfRecentAmisToKeep?: number;
  encrypted?: boolean;
  kmsKeyId?: string;
  replicationRunList?: ReplicationRun[];
}

/** License type used for the AMI created by a replication run. */
export type LicenseType = "AWS" | "BYOL";

/** Status of the server catalog. */
export type ServerCatalogStatus = "NOT_IMPORTED" | "IMPORTING" | "AVAILABLE" | "DELETED" | "EXPIRED";

/** Format of generated output artifacts. */
export type OutputFormat = "JSON" | "YAML";

/** Status of a validation. */
export type ValidationStatus = "READY_FOR_VALIDATION" | "PENDING" | "IN_PROGRESS" | "SUCCEEDED" | "FAILED";

/** Strategy used to validate an application. */
export type AppValidationStrategy = "SSM";

/** Strategy used to validate a server. */
export type ServerValidationStrategy = "USERDATA";

/** Type of a validation script. */
export type ScriptType = "SHELL_SCRIPT" | "POWERSHELL_SCRIPT";

/** Contains the location of a validation script. */
export interface Source {
  s3Location?: S3Location;
}

/** Contains validation parameters for SSM. */
export interface SsmValidationParameters {
  source?: Source;
  instanceId?: string;
  scriptType?: ScriptType;
  command?: string;
  executionTimeoutSeconds?: number;
  outputS3BucketName?: string;
}

/** Contains validation parameters for user-data scripts. */
export interface UserDataValidationParameters {
  source?: Source;
  scriptType?: ScriptType;
}

/** Configuration for validating an application. */
export interface AppValidationConfiguration {
  validationId?: string;
  name?: string;
  appValidationStrategy?: AppValidationStrategy;
  ssmValidationParameters?: SsmValidationParameters;
}

/** Configuration for validating an instance. */
export interface ServerValidationConfiguration {
  server?: Server;
  validationId?: string;
  name?: string;
  serverValidationStrategy?: ServerValidationStrategy;
  userDataValidationParameters?: UserDataValidationParameters;
}

/** Contains the location of validation output. */
export interface SsmOutput {
  s3Location?: S3Location;
}

/** Output from validating an application. */
export interface AppValidationOutput {
  ssmOutput?: SsmOutput;
}

/** Contains output from validating an instance. */
export interface ServerValidationOutput {
  server?: Server;
}

/** Contains validation output. */
export interface ValidationOutput {
  validationId?: string;
  name?: string;
  status?: ValidationStatus;
  statusMessage?: string;
  latestValidationTime?: Timestamp;
  appValidationOutput?: AppValidationOutput;
  serverValidationOutput?: ServerValidationOutput;
}

/** Contains the status of validating an application. */
export interface NotificationContext {
  validationId?: string;
  status?: ValidationStatus;
  statusMessage?: string;
}

/** Launch configuration for a server. */
export interface ServerLaunchConfiguration {
  server?: Server;
  logicalId?: string;
  vpc?: string;
  subnet?: string;
  securityGroup?: string;
  ec2KeyName?: string;
  userData?: { s3Location?: S3Location };
  instanceType?: string;
  associatePublicIpAddress?: boolean;
  iamInstanceProfileName?: string;
  configureScript?: S3Location;
  configureScriptType?: ScriptType;
}

/** Launch configuration for a server group. */
export interface ServerGroupLaunchConfiguration {
  serverGroupId?: string;
  launchOrder?: number;
  serverLaunchConfigurations?: ServerLaunchConfiguration[];
}

/** The replication parameters for replicating a server. */
export interface ServerReplicationParameters {
  seedTime?: Timestamp;
  frequency?: number;
  runOnce?: boolean;
  licenseType?: LicenseType;
  numberOfRecentAmisToKeep?: number;
  encrypted?: boolean;
  kmsKeyId?: string;
}

/** Replication configuration of a server. */
export interface ServerReplicationConfiguration {
  server?: Server;
  serverReplicationParameters?: ServerReplicationParameters;
}

/** Replication configuration for a server group. */
export interface ServerGroupReplicationConfiguration {
  serverGroupId?: string;
  serverReplicationConfigurations?: ServerReplicationConfiguration[];
}

/** Configuration for validating a server group. */
export interface ServerGroupValidationConfiguration {
  serverGroupId?: string;
  serverValidationConfigurations?: ServerValidationConfiguration[];
}

/** Empty response payload returned by several actions. */
export type EmptyResponse = Record<string, unknown>;

export interface CreateAppRequest {
  name?: string;
  description?: string;
  roleName?: string;
  clientToken?: string;
  serverGroups?: ServerGroup[];
  tags?: Tag[];
}
export interface CreateAppResponse {
  appSummary?: AppSummary;
  serverGroups?: ServerGroup[];
  tags?: Tag[];
}

export interface CreateReplicationJobRequest {
  serverId: string;
  seedReplicationTime: Timestamp;
  frequency?: number;
  runOnce?: boolean;
  licenseType?: LicenseType;
  roleName?: string;
  description?: string;
  numberOfRecentAmisToKeep?: number;
  encrypted?: boolean;
  kmsKeyId?: string;
}
export interface CreateReplicationJobResponse {
  replicationJobId?: string;
}

export interface DeleteAppRequest {
  appId?: string;
  forceStopAppReplication?: boolean;
  forceTerminateApp?: boolean;
}
export type DeleteAppResponse = EmptyResponse;

export interface DeleteAppLaunchConfigurationRequest {
  appId?: string;
}
export type DeleteAppLaunchConfigurationResponse = EmptyResponse;

export interface DeleteAppReplicationConfigurationRequest {
  appId?: string;
}
export type DeleteAppReplicationConfigurationResponse = EmptyResponse;

export interface DeleteAppValidationConfigurationRequest {
  appId: string;
}
export type DeleteAppValidationConfigurationResponse = EmptyResponse;

export interface DeleteReplicationJobRequest {
  replicationJobId: string;
}
export type DeleteReplicationJobResponse = EmptyResponse;

export interface DeleteServerCatalogRequest {
  [key: string]: never;
}
export type DeleteServerCatalogResponse = EmptyResponse;

export interface DisassociateConnectorRequest {
  connectorId: string;
}
export type DisassociateConnectorResponse = EmptyResponse;

export interface GenerateChangeSetRequest {
  appId?: string;
  changesetFormat?: OutputFormat;
}
export interface GenerateChangeSetResponse {
  s3Location?: S3Location;
}

export interface GenerateTemplateRequest {
  appId?: string;
  templateFormat?: OutputFormat;
}
export interface GenerateTemplateResponse {
  s3Location?: S3Location;
}

export interface GetAppRequest {
  appId?: string;
}
export interface GetAppResponse {
  appSummary?: AppSummary;
  serverGroups?: ServerGroup[];
  tags?: Tag[];
}

export interface GetAppLaunchConfigurationRequest {
  appId?: string;
}
export interface GetAppLaunchConfigurationResponse {
  appId?: string;
  roleName?: string;
  autoLaunch?: boolean;
  serverGroupLaunchConfigurations?: ServerGroupLaunchConfiguration[];
}

export interface GetAppReplicationConfigurationRequest {
  appId?: string;
}
export interface GetAppReplicationConfigurationResponse {
  serverGroupReplicationConfigurations?: ServerGroupReplicationConfiguration[];
}

export interface GetAppValidationConfigurationRequest {
  appId: string;
}
export interface GetAppValidationConfigurationResponse {
  appValidationConfigurations?: AppValidationConfiguration[];
  serverGroupValidationConfigurations?: ServerGroupValidationConfiguration[];
}

export interface GetAppValidationOutputRequest {
  appId: string;
}
export interface GetAppValidationOutputResponse {
  validationOutputList?: ValidationOutput[];
}

export interface GetConnectorsRequest {
  nextToken?: string;
  maxResults?: number;
}
export interface GetConnectorsResponse {
  connectorList?: Connector[];
  nextToken?: string;
}

export interface GetReplicationJobsRequest {
  replicationJobId?: string;
  nextToken?: string;
  maxResults?: number;
}
export interface GetReplicationJobsResponse {
  replicationJobList?: ReplicationJob[];
  nextToken?: string;
}

export interface GetReplicationRunsRequest {
  replicationJobId: string;
  nextToken?: string;
  maxResults?: number;
}
export interface GetReplicationRunsResponse {
  replicationJob?: ReplicationJob;
  replicationRunList?: ReplicationRun[];
  nextToken?: string;
}

export interface GetServersRequest {
  nextToken?: string;
  maxResults?: number;
  vmServerAddressList?: VmServerAddress[];
}
export interface GetServersResponse {
  lastModifiedOn?: Timestamp;
  serverCatalogStatus?: ServerCatalogStatus;
  serverList?: Server[];
  nextToken?: string;
}

export interface ImportAppCatalogRequest {
  roleName?: string;
}
export type ImportAppCatalogResponse = EmptyResponse;

export interface ImportServerCatalogRequest {
  [key: string]: never;
}
export type ImportServerCatalogResponse = EmptyResponse;

export interface LaunchAppRequest {
  appId?: string;
}
export type LaunchAppResponse = EmptyResponse;

export interface ListAppsRequest {
  appIds?: string[];
  nextToken?: string;
  maxResults?: number;
}
export interface ListAppsResponse {
  apps?: AppSummary[];
  nextToken?: string;
}

export interface NotifyAppValidationOutputRequest {
  appId: string;
  notificationContext?: NotificationContext;
}
export type NotifyAppValidationOutputResponse = EmptyResponse;

export interface PutAppLaunchConfigurationRequest {
  appId?: string;
  roleName?: string;
  autoLaunch?: boolean;
  serverGroupLaunchConfigurations?: ServerGroupLaunchConfiguration[];
}
export type PutAppLaunchConfigurationResponse = EmptyResponse;

export interface PutAppReplicationConfigurationRequest {
  appId?: string;
  serverGroupReplicationConfigurations?: ServerGroupReplicationConfiguration[];
}
export type PutAppReplicationConfigurationResponse = EmptyResponse;

export interface PutAppValidationConfigurationRequest {
  appId: string;
  appValidationConfigurations?: AppValidationConfiguration[];
  serverGroupValidationConfigurations?: ServerGroupValidationConfiguration[];
}
export type PutAppValidationConfigurationResponse = EmptyResponse;

export interface StartAppReplicationRequest {
  appId?: string;
}
export type StartAppReplicationResponse = EmptyResponse;

export interface StartOnDemandAppReplicationRequest {
  appId: string;
  description?: string;
}
export type StartOnDemandAppReplicationResponse = EmptyResponse;

export interface StartOnDemandReplicationRunRequest {
  replicationJobId: string;
  description?: string;
}
export interface StartOnDemandReplicationRunResponse {
  replicationRunId?: string;
}

export interface StopAppReplicationRequest {
  appId?: string;
}
export type StopAppReplicationResponse = EmptyResponse;

export interface TerminateAppRequest {
  appId?: string;
}
export type TerminateAppResponse = EmptyResponse;

export interface UpdateAppRequest {
  appId?: string;
  name?: string;
  description?: string;
  roleName?: string;
  serverGroups?: ServerGroup[];
  tags?: Tag[];
}
export interface UpdateAppResponse {
  appSummary?: AppSummary;
  serverGroups?: ServerGroup[];
  tags?: Tag[];
}

export interface UpdateReplicationJobRequest {
  replicationJobId: string;
  frequency?: number;
  nextReplicationRunStartTime?: Timestamp;
  licenseType?: LicenseType;
  roleName?: string;
  description?: string;
  numberOfRecentAmisToKeep?: number;
  encrypted?: boolean;
  kmsKeyId?: string;
}
export type UpdateReplicationJobResponse = EmptyResponse;

const targetPath = (operationId: string): string => `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "POST", path: targetPath("CreateApp"), operationId: "CreateApp" },
  { method: "POST", path: targetPath("CreateReplicationJob"), operationId: "CreateReplicationJob" },
  { method: "POST", path: targetPath("DeleteApp"), operationId: "DeleteApp" },
  {
    method: "POST",
    path: targetPath("DeleteAppLaunchConfiguration"),
    operationId: "DeleteAppLaunchConfiguration",
  },
  {
    method: "POST",
    path: targetPath("DeleteAppReplicationConfiguration"),
    operationId: "DeleteAppReplicationConfiguration",
  },
  {
    method: "POST",
    path: targetPath("DeleteAppValidationConfiguration"),
    operationId: "DeleteAppValidationConfiguration",
  },
  { method: "POST", path: targetPath("DeleteReplicationJob"), operationId: "DeleteReplicationJob" },
  { method: "POST", path: targetPath("DeleteServerCatalog"), operationId: "DeleteServerCatalog" },
  { method: "POST", path: targetPath("DisassociateConnector"), operationId: "DisassociateConnector" },
  { method: "POST", path: targetPath("GenerateChangeSet"), operationId: "GenerateChangeSet" },
  { method: "POST", path: targetPath("GenerateTemplate"), operationId: "GenerateTemplate" },
  { method: "POST", path: targetPath("GetApp"), operationId: "GetApp" },
  {
    method: "POST",
    path: targetPath("GetAppLaunchConfiguration"),
    operationId: "GetAppLaunchConfiguration",
  },
  {
    method: "POST",
    path: targetPath("GetAppReplicationConfiguration"),
    operationId: "GetAppReplicationConfiguration",
  },
  {
    method: "POST",
    path: targetPath("GetAppValidationConfiguration"),
    operationId: "GetAppValidationConfiguration",
  },
  { method: "POST", path: targetPath("GetAppValidationOutput"), operationId: "GetAppValidationOutput" },
  { method: "POST", path: targetPath("GetConnectors"), operationId: "GetConnectors" },
  { method: "POST", path: targetPath("GetReplicationJobs"), operationId: "GetReplicationJobs" },
  { method: "POST", path: targetPath("GetReplicationRuns"), operationId: "GetReplicationRuns" },
  { method: "POST", path: targetPath("GetServers"), operationId: "GetServers" },
  { method: "POST", path: targetPath("ImportAppCatalog"), operationId: "ImportAppCatalog" },
  { method: "POST", path: targetPath("ImportServerCatalog"), operationId: "ImportServerCatalog" },
  { method: "POST", path: targetPath("LaunchApp"), operationId: "LaunchApp" },
  { method: "POST", path: targetPath("ListApps"), operationId: "ListApps" },
  {
    method: "POST",
    path: targetPath("NotifyAppValidationOutput"),
    operationId: "NotifyAppValidationOutput",
  },
  {
    method: "POST",
    path: targetPath("PutAppLaunchConfiguration"),
    operationId: "PutAppLaunchConfiguration",
  },
  {
    method: "POST",
    path: targetPath("PutAppReplicationConfiguration"),
    operationId: "PutAppReplicationConfiguration",
  },
  {
    method: "POST",
    path: targetPath("PutAppValidationConfiguration"),
    operationId: "PutAppValidationConfiguration",
  },
  { method: "POST", path: targetPath("StartAppReplication"), operationId: "StartAppReplication" },
  {
    method: "POST",
    path: targetPath("StartOnDemandAppReplication"),
    operationId: "StartOnDemandAppReplication",
  },
  {
    method: "POST",
    path: targetPath("StartOnDemandReplicationRun"),
    operationId: "StartOnDemandReplicationRun",
  },
  { method: "POST", path: targetPath("StopAppReplication"), operationId: "StopAppReplication" },
  { method: "POST", path: targetPath("TerminateApp"), operationId: "TerminateApp" },
  { method: "POST", path: targetPath("UpdateApp"), operationId: "UpdateApp" },
  { method: "POST", path: targetPath("UpdateReplicationJob"), operationId: "UpdateReplicationJob" },
];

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
 * Client for the AWS Server Migration Service API.
 *
 * Transport concerns (timeouts, abort signals, retry with exponential backoff)
 * live in one place so each endpoint method stays a thin typed wrapper.
 */
export class SmsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SmsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://sms.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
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
    body: unknown,
    options?: RequestOptions
  ): Promise<T> {
    const url = resolveSameOrigin(this.baseUrl, path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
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
        throw new SmsApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof SmsApiError) {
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

  private paginate(input: { maxResults?: number; nextToken?: string }): Record<string, QueryValue> {
    return { maxResults: input.maxResults, nextToken: input.nextToken };
  }

  /** Creates an application. An application consists of one or more server groups. */
  createApp(input: CreateAppRequest = {}, options?: RequestOptions): Promise<CreateAppResponse> {
    return this.request<CreateAppResponse>("CreateApp", targetPath("CreateApp"), input, options);
  }

  /** Creates a replication job that periodically replicates a server to AWS. */
  createReplicationJob(
    input: CreateReplicationJobRequest,
    options?: RequestOptions
  ): Promise<CreateReplicationJobResponse> {
    return this.request<CreateReplicationJobResponse>(
      "CreateReplicationJob",
      targetPath("CreateReplicationJob"),
      input,
      options
    );
  }

  /** Deletes the specified application, optionally its stack and replication jobs. */
  deleteApp(input: DeleteAppRequest = {}, options?: RequestOptions): Promise<DeleteAppResponse> {
    return this.request<DeleteAppResponse>("DeleteApp", targetPath("DeleteApp"), input, options);
  }

  /** Deletes the launch configuration for the specified application. */
  deleteAppLaunchConfiguration(
    input: DeleteAppLaunchConfigurationRequest = {},
    options?: RequestOptions
  ): Promise<DeleteAppLaunchConfigurationResponse> {
    return this.request<DeleteAppLaunchConfigurationResponse>(
      "DeleteAppLaunchConfiguration",
      targetPath("DeleteAppLaunchConfiguration"),
      input,
      options
    );
  }

  /** Deletes the replication configuration for the specified application. */
  deleteAppReplicationConfiguration(
    input: DeleteAppReplicationConfigurationRequest = {},
    options?: RequestOptions
  ): Promise<DeleteAppReplicationConfigurationResponse> {
    return this.request<DeleteAppReplicationConfigurationResponse>(
      "DeleteAppReplicationConfiguration",
      targetPath("DeleteAppReplicationConfiguration"),
      input,
      options
    );
  }

  /** Deletes the validation configuration for the specified application. */
  deleteAppValidationConfiguration(
    input: DeleteAppValidationConfigurationRequest,
    options?: RequestOptions
  ): Promise<DeleteAppValidationConfigurationResponse> {
    return this.request<DeleteAppValidationConfigurationResponse>(
      "DeleteAppValidationConfiguration",
      targetPath("DeleteAppValidationConfiguration"),
      input,
      options
    );
  }

  /** Deletes the specified replication job. */
  deleteReplicationJob(
    input: DeleteReplicationJobRequest,
    options?: RequestOptions
  ): Promise<DeleteReplicationJobResponse> {
    return this.request<DeleteReplicationJobResponse>(
      "DeleteReplicationJob",
      targetPath("DeleteReplicationJob"),
      input,
      options
    );
  }

  /** Deletes all servers from the server catalog. */
  deleteServerCatalog(
    input: DeleteServerCatalogRequest = {},
    options?: RequestOptions
  ): Promise<DeleteServerCatalogResponse> {
    return this.request<DeleteServerCatalogResponse>(
      "DeleteServerCatalog",
      targetPath("DeleteServerCatalog"),
      input,
      options
    );
  }

  /** Disassociates the specified connector from Server Migration Service. */
  disassociateConnector(
    input: DisassociateConnectorRequest,
    options?: RequestOptions
  ): Promise<DisassociateConnectorResponse> {
    return this.request<DisassociateConnectorResponse>(
      "DisassociateConnector",
      targetPath("DisassociateConnector"),
      input,
      options
    );
  }

  /** Generates a target change set for the currently launched stack. */
  generateChangeSet(
    input: GenerateChangeSetRequest = {},
    options?: RequestOptions
  ): Promise<GenerateChangeSetResponse> {
    return this.request<GenerateChangeSetResponse>(
      "GenerateChangeSet",
      targetPath("GenerateChangeSet"),
      input,
      options
    );
  }

  /** Generates a CloudFormation template from the current launch configuration. */
  generateTemplate(
    input: GenerateTemplateRequest = {},
    options?: RequestOptions
  ): Promise<GenerateTemplateResponse> {
    return this.request<GenerateTemplateResponse>(
      "GenerateTemplate",
      targetPath("GenerateTemplate"),
      input,
      options
    );
  }

  /** Retrieves information about the specified application. */
  getApp(input: GetAppRequest = {}, options?: RequestOptions): Promise<GetAppResponse> {
    return this.request<GetAppResponse>("GetApp", targetPath("GetApp"), input, options);
  }

  /** Retrieves the application launch configuration for the specified application. */
  getAppLaunchConfiguration(
    input: GetAppLaunchConfigurationRequest = {},
    options?: RequestOptions
  ): Promise<GetAppLaunchConfigurationResponse> {
    return this.request<GetAppLaunchConfigurationResponse>(
      "GetAppLaunchConfiguration",
      targetPath("GetAppLaunchConfiguration"),
      input,
      options
    );
  }

  /** Retrieves the application replication configuration for the specified application. */
  getAppReplicationConfiguration(
    input: GetAppReplicationConfigurationRequest = {},
    options?: RequestOptions
  ): Promise<GetAppReplicationConfigurationResponse> {
    return this.request<GetAppReplicationConfigurationResponse>(
      "GetAppReplicationConfiguration",
      targetPath("GetAppReplicationConfiguration"),
      input,
      options
    );
  }

  /** Retrieves the configuration for validating an application. */
  getAppValidationConfiguration(
    input: GetAppValidationConfigurationRequest,
    options?: RequestOptions
  ): Promise<GetAppValidationConfigurationResponse> {
    return this.request<GetAppValidationConfigurationResponse>(
      "GetAppValidationConfiguration",
      targetPath("GetAppValidationConfiguration"),
      input,
      options
    );
  }

  /** Retrieves output from validating an application. */
  getAppValidationOutput(
    input: GetAppValidationOutputRequest,
    options?: RequestOptions
  ): Promise<GetAppValidationOutputResponse> {
    return this.request<GetAppValidationOutputResponse>(
      "GetAppValidationOutput",
      targetPath("GetAppValidationOutput"),
      input,
      options
    );
  }

  /** Describes the connectors registered with Server Migration Service. */
  getConnectors(
    input: GetConnectorsRequest = {},
    options?: RequestOptions
  ): Promise<GetConnectorsResponse> {
    return this.request<GetConnectorsResponse>(
      "GetConnectors",
      buildPath(targetPath("GetConnectors"), {}, this.paginate(input)),
      input,
      options
    );
  }

  /** Describes the specified replication job or all of your replication jobs. */
  getReplicationJobs(
    input: GetReplicationJobsRequest = {},
    options?: RequestOptions
  ): Promise<GetReplicationJobsResponse> {
    return this.request<GetReplicationJobsResponse>(
      "GetReplicationJobs",
      buildPath(targetPath("GetReplicationJobs"), {}, this.paginate(input)),
      input,
      options
    );
  }

  /** Describes the replication runs for the specified replication job. */
  getReplicationRuns(
    input: GetReplicationRunsRequest,
    options?: RequestOptions
  ): Promise<GetReplicationRunsResponse> {
    return this.request<GetReplicationRunsResponse>(
      "GetReplicationRuns",
      buildPath(targetPath("GetReplicationRuns"), {}, this.paginate(input)),
      input,
      options
    );
  }

  /** Describes the servers in your server catalog. */
  getServers(input: GetServersRequest = {}, options?: RequestOptions): Promise<GetServersResponse> {
    return this.request<GetServersResponse>(
      "GetServers",
      buildPath(targetPath("GetServers"), {}, this.paginate(input)),
      input,
      options
    );
  }

  /** Allows application import from Migration Hub. */
  importAppCatalog(
    input: ImportAppCatalogRequest = {},
    options?: RequestOptions
  ): Promise<ImportAppCatalogResponse> {
    return this.request<ImportAppCatalogResponse>(
      "ImportAppCatalog",
      targetPath("ImportAppCatalog"),
      input,
      options
    );
  }

  /** Gathers a complete list of on-premises servers into the server catalog. */
  importServerCatalog(
    input: ImportServerCatalogRequest = {},
    options?: RequestOptions
  ): Promise<ImportServerCatalogResponse> {
    return this.request<ImportServerCatalogResponse>(
      "ImportServerCatalog",
      targetPath("ImportServerCatalog"),
      input,
      options
    );
  }

  /** Launches the specified application as a stack in CloudFormation. */
  launchApp(input: LaunchAppRequest = {}, options?: RequestOptions): Promise<LaunchAppResponse> {
    return this.request<LaunchAppResponse>("LaunchApp", targetPath("LaunchApp"), input, options);
  }

  /** Retrieves summaries for all applications. */
  listApps(input: ListAppsRequest = {}, options?: RequestOptions): Promise<ListAppsResponse> {
    return this.request<ListAppsResponse>("ListApps", targetPath("ListApps"), input, options);
  }

  /** Provides information about whether application validation was successful. */
  notifyAppValidationOutput(
    input: NotifyAppValidationOutputRequest,
    options?: RequestOptions
  ): Promise<NotifyAppValidationOutputResponse> {
    return this.request<NotifyAppValidationOutputResponse>(
      "NotifyAppValidationOutput",
      targetPath("NotifyAppValidationOutput"),
      input,
      options
    );
  }

  /** Creates or updates the launch configuration for the specified application. */
  putAppLaunchConfiguration(
    input: PutAppLaunchConfigurationRequest = {},
    options?: RequestOptions
  ): Promise<PutAppLaunchConfigurationResponse> {
    return this.request<PutAppLaunchConfigurationResponse>(
      "PutAppLaunchConfiguration",
      targetPath("PutAppLaunchConfiguration"),
      input,
      options
    );
  }

  /** Creates or updates the replication configuration for the specified application. */
  putAppReplicationConfiguration(
    input: PutAppReplicationConfigurationRequest = {},
    options?: RequestOptions
  ): Promise<PutAppReplicationConfigurationResponse> {
    return this.request<PutAppReplicationConfigurationResponse>(
      "PutAppReplicationConfiguration",
      targetPath("PutAppReplicationConfiguration"),
      input,
      options
    );
  }

  /** Creates or updates a validation configuration for the specified application. */
  putAppValidationConfiguration(
    input: PutAppValidationConfigurationRequest,
    options?: RequestOptions
  ): Promise<PutAppValidationConfigurationResponse> {
    return this.request<PutAppValidationConfigurationResponse>(
      "PutAppValidationConfiguration",
      targetPath("PutAppValidationConfiguration"),
      input,
      options
    );
  }

  /** Starts replicating the specified application by creating replication jobs. */
  startAppReplication(
    input: StartAppReplicationRequest = {},
    options?: RequestOptions
  ): Promise<StartAppReplicationResponse> {
    return this.request<StartAppReplicationResponse>(
      "StartAppReplication",
      targetPath("StartAppReplication"),
      input,
      options
    );
  }

  /** Starts an on-demand replication run for the specified application. */
  startOnDemandAppReplication(
    input: StartOnDemandAppReplicationRequest,
    options?: RequestOptions
  ): Promise<StartOnDemandAppReplicationResponse> {
    return this.request<StartOnDemandAppReplicationResponse>(
      "StartOnDemandAppReplication",
      targetPath("StartOnDemandAppReplication"),
      input,
      options
    );
  }

  /** Starts an on-demand replication run for the specified replication job. */
  startOnDemandReplicationRun(
    input: StartOnDemandReplicationRunRequest,
    options?: RequestOptions
  ): Promise<StartOnDemandReplicationRunResponse> {
    return this.request<StartOnDemandReplicationRunResponse>(
      "StartOnDemandReplicationRun",
      targetPath("StartOnDemandReplicationRun"),
      input,
      options
    );
  }

  /** Stops replicating the specified application by deleting its replication jobs. */
  stopAppReplication(
    input: StopAppReplicationRequest = {},
    options?: RequestOptions
  ): Promise<StopAppReplicationResponse> {
    return this.request<StopAppReplicationResponse>(
      "StopAppReplication",
      targetPath("StopAppReplication"),
      input,
      options
    );
  }

  /** Terminates the stack for the specified application. */
  terminateApp(
    input: TerminateAppRequest = {},
    options?: RequestOptions
  ): Promise<TerminateAppResponse> {
    return this.request<TerminateAppResponse>(
      "TerminateApp",
      targetPath("TerminateApp"),
      input,
      options
    );
  }

  /** Updates the specified application. */
  updateApp(input: UpdateAppRequest = {}, options?: RequestOptions): Promise<UpdateAppResponse> {
    return this.request<UpdateAppResponse>("UpdateApp", targetPath("UpdateApp"), input, options);
  }

  /** Updates the specified settings for the specified replication job. */
  updateReplicationJob(
    input: UpdateReplicationJobRequest,
    options?: RequestOptions
  ): Promise<UpdateReplicationJobResponse> {
    return this.request<UpdateReplicationJobResponse>(
      "UpdateReplicationJob",
      targetPath("UpdateReplicationJob"),
      input,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SmsClientConfig = {}): SmsClient {
  return new SmsClient(config);
}
