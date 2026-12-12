/**
 * Zero-dependency TypeScript SDK for the AWS Server Migration Service API
 * (2016-10-24), built on Web Standards only: fetch, URL, Headers and
 * AbortController. Every operation maps 1:1 to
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

/** Every operation of the API, in OpenAPI document order. */
const OPS =
  "CreateApp CreateReplicationJob DeleteApp DeleteAppLaunchConfiguration DeleteAppReplicationConfiguration DeleteAppValidationConfiguration DeleteReplicationJob DeleteServerCatalog DisassociateConnector GenerateChangeSet GenerateTemplate GetApp GetAppLaunchConfiguration GetAppReplicationConfiguration GetAppValidationConfiguration GetAppValidationOutput GetConnectors GetReplicationJobs GetReplicationRuns GetServers ImportAppCatalog ImportServerCatalog LaunchApp ListApps NotifyAppValidationOutput PutAppLaunchConfiguration PutAppReplicationConfiguration PutAppValidationConfiguration StartAppReplication StartOnDemandAppReplication StartOnDemandReplicationRun StopAppReplication TerminateApp UpdateApp UpdateReplicationJob".split(
    " "
  );

/** Operations whose `maxResults` / `nextToken` inputs are query parameters. */
const PAGINATED = ["GetConnectors", "GetReplicationJobs", "GetReplicationRuns", "GetServers"];

const RETRYABLE = [429, 500, 502, 503, 504];

const opPath = (operationId: string): string => `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPS.map((operationId) => ({
  method: "POST",
  path: opPath(operationId),
  operationId,
}));

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const backoff = (attempt: number, retryAfter: string | null): number => {
  const seconds = Number(retryAfter);
  return seconds > 0 ? Math.min(seconds * 1000, 2000) : 50 * (attempt + 1);
};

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

/** The VM management product. */
export type VmManagerType = "VSPHERE" | "SCVMM" | "HYPERV-MANAGER";

/** Represents a VM server. */
export interface VmServer {
  vmServerAddress?: VmServerAddress;
  vmName?: string;
  vmManagerName?: string;
  vmManagerType?: VmManagerType;
  vmPath?: string;
}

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

/** License type used for the AMI created by a replication run. */
export type LicenseType = "AWS" | "BYOL";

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

/**
 * Typed surface of {@link SmsClient}: one method per OpenAPI operation.
 *
 * The methods are installed on the prototype from the compact route table, so
 * the declarations below stay purely type-level and cost no bundle bytes.
 */
export interface SmsClient {
  createApp(input?: CreateAppRequest, options?: RequestOptions): Promise<CreateAppResponse>;
  createReplicationJob(
    input: CreateReplicationJobRequest,
    options?: RequestOptions
  ): Promise<CreateReplicationJobResponse>;
  deleteApp(input?: DeleteAppRequest, options?: RequestOptions): Promise<DeleteAppResponse>;
  deleteAppLaunchConfiguration(
    input?: DeleteAppLaunchConfigurationRequest,
    options?: RequestOptions
  ): Promise<DeleteAppLaunchConfigurationResponse>;
  deleteAppReplicationConfiguration(
    input?: DeleteAppReplicationConfigurationRequest,
    options?: RequestOptions
  ): Promise<DeleteAppReplicationConfigurationResponse>;
  deleteAppValidationConfiguration(
    input: DeleteAppValidationConfigurationRequest,
    options?: RequestOptions
  ): Promise<DeleteAppValidationConfigurationResponse>;
  deleteReplicationJob(
    input: DeleteReplicationJobRequest,
    options?: RequestOptions
  ): Promise<DeleteReplicationJobResponse>;
  deleteServerCatalog(
    input?: DeleteServerCatalogRequest,
    options?: RequestOptions
  ): Promise<DeleteServerCatalogResponse>;
  disassociateConnector(
    input: DisassociateConnectorRequest,
    options?: RequestOptions
  ): Promise<DisassociateConnectorResponse>;
  generateChangeSet(
    input?: GenerateChangeSetRequest,
    options?: RequestOptions
  ): Promise<GenerateChangeSetResponse>;
  generateTemplate(
    input?: GenerateTemplateRequest,
    options?: RequestOptions
  ): Promise<GenerateTemplateResponse>;
  getApp(input?: GetAppRequest, options?: RequestOptions): Promise<GetAppResponse>;
  getAppLaunchConfiguration(
    input?: GetAppLaunchConfigurationRequest,
    options?: RequestOptions
  ): Promise<GetAppLaunchConfigurationResponse>;
  getAppReplicationConfiguration(
    input?: GetAppReplicationConfigurationRequest,
    options?: RequestOptions
  ): Promise<GetAppReplicationConfigurationResponse>;
  getAppValidationConfiguration(
    input: GetAppValidationConfigurationRequest,
    options?: RequestOptions
  ): Promise<GetAppValidationConfigurationResponse>;
  getAppValidationOutput(
    input: GetAppValidationOutputRequest,
    options?: RequestOptions
  ): Promise<GetAppValidationOutputResponse>;
  getConnectors(input?: GetConnectorsRequest, options?: RequestOptions): Promise<GetConnectorsResponse>;
  getReplicationJobs(
    input?: GetReplicationJobsRequest,
    options?: RequestOptions
  ): Promise<GetReplicationJobsResponse>;
  getReplicationRuns(
    input: GetReplicationRunsRequest,
    options?: RequestOptions
  ): Promise<GetReplicationRunsResponse>;
  getServers(input?: GetServersRequest, options?: RequestOptions): Promise<GetServersResponse>;
  importAppCatalog(
    input?: ImportAppCatalogRequest,
    options?: RequestOptions
  ): Promise<ImportAppCatalogResponse>;
  importServerCatalog(
    input?: ImportServerCatalogRequest,
    options?: RequestOptions
  ): Promise<ImportServerCatalogResponse>;
  launchApp(input?: LaunchAppRequest, options?: RequestOptions): Promise<LaunchAppResponse>;
  listApps(input?: ListAppsRequest, options?: RequestOptions): Promise<ListAppsResponse>;
  notifyAppValidationOutput(
    input: NotifyAppValidationOutputRequest,
    options?: RequestOptions
  ): Promise<NotifyAppValidationOutputResponse>;
  putAppLaunchConfiguration(
    input?: PutAppLaunchConfigurationRequest,
    options?: RequestOptions
  ): Promise<PutAppLaunchConfigurationResponse>;
  putAppReplicationConfiguration(
    input?: PutAppReplicationConfigurationRequest,
    options?: RequestOptions
  ): Promise<PutAppReplicationConfigurationResponse>;
  putAppValidationConfiguration(
    input: PutAppValidationConfigurationRequest,
    options?: RequestOptions
  ): Promise<PutAppValidationConfigurationResponse>;
  startAppReplication(
    input?: StartAppReplicationRequest,
    options?: RequestOptions
  ): Promise<StartAppReplicationResponse>;
  startOnDemandAppReplication(
    input: StartOnDemandAppReplicationRequest,
    options?: RequestOptions
  ): Promise<StartOnDemandAppReplicationResponse>;
  startOnDemandReplicationRun(
    input: StartOnDemandReplicationRunRequest,
    options?: RequestOptions
  ): Promise<StartOnDemandReplicationRunResponse>;
  stopAppReplication(
    input?: StopAppReplicationRequest,
    options?: RequestOptions
  ): Promise<StopAppReplicationResponse>;
  terminateApp(input?: TerminateAppRequest, options?: RequestOptions): Promise<TerminateAppResponse>;
  updateApp(input?: UpdateAppRequest, options?: RequestOptions): Promise<UpdateAppResponse>;
  updateReplicationJob(
    input: UpdateReplicationJobRequest,
    options?: RequestOptions
  ): Promise<UpdateReplicationJobResponse>;
}

/**
 * Client for the AWS Server Migration Service API.
 *
 * Transport concerns (timeouts, abort signals, retry with exponential backoff)
 * live in {@link SmsClient.request} so every endpoint method stays a thin
 * generated wrapper.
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
    body?: unknown,
    options?: RequestOptions,
    query?: Record<string, QueryValue>
  ): Promise<T> {
    const path = query ? buildPath(opPath(operationId), {}, query) : opPath(operationId);
    const url = resolveSameOrigin(this.baseUrl, path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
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
        let data: unknown = text;
        try {
          data = text.length === 0 ? undefined : (JSON.parse(text) as unknown);
        } catch {
          data = text;
        }
        if (response.ok) {
          return data as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(backoff(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new SmsApiError(`HTTP ${response.status} for ${operationId}`, response.status, data);
      } catch (error) {
        if (error instanceof SmsApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoff(attempt, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }

  static {
    for (const operationId of OPS) {
      const name = operationId.charAt(0).toLowerCase() + operationId.slice(1);
      (SmsClient.prototype as unknown as Record<string, unknown>)[name] = function (
        this: SmsClient,
        input: unknown = {},
        options?: RequestOptions
      ): Promise<unknown> {
        const page = input as { maxResults?: number; nextToken?: string };
        const query = PAGINATED.includes(operationId)
          ? { maxResults: page.maxResults, nextToken: page.nextToken }
          : undefined;
        return this.request(operationId, input, options, query);
      };
    }
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SmsClientConfig = {}): SmsClient {
  return new SmsClient(config);
}

import { assertSafeHeader, redact, redactError, sanitizeJson } from "./security";

/** Structural view of the private transport method, hardened below. */
interface GuardedTransport {
  request: (
    operationId: string,
    body?: unknown,
    options?: RequestOptions,
    query?: Record<string, QueryValue>
  ) => Promise<unknown>;
}

const guardedTransport = SmsClient.prototype as unknown as GuardedTransport;
const innerRequest = guardedTransport.request;

/**
 * Transport guard installed over {@link SmsClient.request}.
 *
 * It rejects header injection (CRLF, invalid names, Host/Content-Length
 * overrides), strips prototype-polluting keys from the JSON payload and makes
 * sure a credential can never escape through an error message.
 */
guardedTransport.request = async function guardedRequest(
  this: SmsClient,
  operationId: string,
  body?: unknown,
  options?: RequestOptions,
  query?: Record<string, QueryValue>
): Promise<unknown> {
  const defaults = (this as unknown as { defaultHeaders: Record<string, string> }).defaultHeaders;
  for (const [name, value] of Object.entries(defaults)) {
    assertSafeHeader(name, value);
  }
  for (const [name, value] of Object.entries(options?.headers ?? {})) {
    assertSafeHeader(name, value);
  }
  const safeBody = body === undefined ? undefined : sanitizeJson(body);
  try {
    return await innerRequest.call(this, operationId, safeBody, options, query);
  } catch (error) {
    if (error instanceof SmsApiError) {
      throw new SmsApiError(redact(error.message), error.status, error.body);
    }
    throw redactError(error);
  }
};

/**
 * Abort guard installed over the hardened transport.
 *
 * A caller signal that is already aborted must fail fast. Without this guard
 * the request would still be sent once per retry attempt, because a listener
 * added to an already-aborted signal never fires and the transport only reacts
 * to the `abort` event.
 */
const guardedRequestFn = guardedTransport.request;

guardedTransport.request = async function abortAwareRequest(
  this: SmsClient,
  operationId: string,
  body?: unknown,
  options?: RequestOptions,
  query?: Record<string, QueryValue>
): Promise<unknown> {
  const external = options?.signal ?? (this as unknown as { signal?: AbortSignal }).signal;
  if (external?.aborted === true) {
    throw new DOMException("The operation was aborted", "AbortError");
  }
  return guardedRequestFn.call(this, operationId, body, options, query);
};
