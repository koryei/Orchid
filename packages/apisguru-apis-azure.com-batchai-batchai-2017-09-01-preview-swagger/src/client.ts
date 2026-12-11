/**
 * Zero-dependency TypeScript SDK for the Azure Batch AI Management API.
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * The HTTP plumbing (retries, timeouts, token refresh) lives in `./http`;
 * this module declares the API types and the endpoint table.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A resource identifier reference. */
export interface ResourceId {
  readonly id: string;
}

/** Base Azure resource shape shared by clusters, file servers and jobs. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Generic continuation-token page returned by list operations. */
export interface PageResult<T> {
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** Image reference used by the virtual machine configuration. */
export interface ImageReference {
  readonly offer?: string;
  readonly publisher?: string;
  readonly sku?: string;
  readonly version?: string;
}

/** Settings for the OS image. */
export interface VirtualMachineConfiguration {
  readonly imageReference?: ImageReference;
}

/** Settings for the user account created on each node. */
export interface UserAccountSettings {
  readonly adminUserName: string;
  readonly adminUserPassword?: string;
  readonly adminUserSshPublicKey?: string;
}

/** Manual scale settings for a cluster. */
export interface ManualScaleSettings {
  readonly nodeDeallocationOption?: "requeue" | "terminate" | "waitforjobcompletion" | "unknown";
  readonly targetNodeCount: number;
}

/** Automatic scale settings for a cluster. */
export interface AutoScaleSettings {
  readonly initialNodeCount?: number;
  readonly maximumNodeCount: number;
  readonly minimumNodeCount: number;
}

/** Cluster scale settings. */
export interface ScaleSettings {
  readonly autoScale?: AutoScaleSettings;
  readonly manual?: ManualScaleSettings;
}

/** Reference to a Key Vault secret. */
export interface KeyVaultSecretReference {
  readonly secretUrl: string;
  readonly sourceVault: ResourceId;
}

/** Credentials to access Azure File Share. */
export interface AzureStorageCredentialsInfo {
  readonly accountKey?: string;
  readonly accountKeySecretReference?: KeyVaultSecretReference;
}

/** Azure File Share mount reference. */
export interface AzureFileShareReference {
  readonly accountName: string;
  readonly azureFileUrl: string;
  readonly credentials: AzureStorageCredentialsInfo;
  readonly directoryMode?: string;
  readonly fileMode?: string;
  readonly relativeMountPath: string;
}

/** Azure Blob file system mount reference. */
export interface AzureBlobFileSystemReference {
  readonly accountName: string;
  readonly containerName: string;
  readonly credentials: AzureStorageCredentialsInfo;
  readonly mountOptions?: string;
  readonly relativeMountPath: string;
}

/** File server mount reference. */
export interface FileServerReference {
  readonly fileServer: ResourceId;
  readonly mountOptions?: string;
  readonly relativeMountPath: string;
  readonly sourceDirectory?: string;
}

/** Unmanaged file system mount reference. */
export interface UnmanagedFileSystemReference {
  readonly mountCommand: string;
  readonly relativeMountPath: string;
}

/** Volumes to mount on the cluster nodes. */
export interface MountVolumes {
  readonly azureBlobFileSystems?: readonly AzureBlobFileSystemReference[];
  readonly azureFileShares?: readonly AzureFileShareReference[];
  readonly fileServers?: readonly FileServerReference[];
  readonly unmanagedFileSystems?: readonly UnmanagedFileSystemReference[];
}

/** Environment variable entry. */
export interface EnvironmentSetting {
  readonly name: string;
  readonly value?: string;
}

/** Setup task executed while preparing the nodes. */
export interface SetupTask {
  readonly commandLine: string;
  readonly environmentVariables?: readonly EnvironmentSetting[];
  readonly runElevated?: boolean;
  readonly stdOutErrPathPrefix: string;
}

/** Node preparation settings. */
export interface NodeSetup {
  readonly mountVolumes?: MountVolumes;
  readonly setupTask?: SetupTask;
}

/** Counts of compute node states. */
export interface NodeStateCounts {
  readonly idleNodeCount: number;
  readonly leavingNodeCount: number;
  readonly preparingNodeCount: number;
  readonly runningNodeCount: number;
  readonly unusableNodeCount: number;
}

/** An error reported by the Batch AI service. */
export interface BatchAIError {
  readonly code?: string;
  readonly details?: readonly NameValuePair[];
  readonly message?: string;
}

/** A simple name/value pair. */
export interface NameValuePair {
  readonly name?: string;
  readonly value?: string;
}

/** Properties shared by cluster create requests. */
export interface ClusterBaseProperties {
  readonly nodeSetup?: NodeSetup;
  readonly scaleSettings?: ScaleSettings;
  readonly subnet?: ResourceId;
  readonly userAccountSettings: UserAccountSettings;
  readonly virtualMachineConfiguration?: VirtualMachineConfiguration;
  readonly vmPriority?: "dedicated" | "lowpriority";
  readonly vmSize: string;
}

/** Cluster properties returned by the service. */
export interface ClusterProperties {
  readonly allocationState?: "steady" | "resizing";
  readonly allocationStateTransitionTime?: string;
  readonly creationTime?: string;
  readonly currentNodeCount?: number;
  readonly errors?: readonly BatchAIError[];
  readonly nodeSetup?: NodeSetup;
  readonly nodeStateCounts?: NodeStateCounts;
  readonly provisioningState?: "creating" | "succeeded" | "failed" | "deleting";
  readonly provisioningStateTransitionTime?: string;
  readonly scaleSettings?: ScaleSettings;
  readonly subnet?: ResourceId;
  readonly userAccountSettings?: UserAccountSettings;
  readonly virtualMachineConfiguration?: VirtualMachineConfiguration;
  readonly vmPriority?: "dedicated" | "lowpriority";
  readonly vmSize?: string;
}

/** A Batch AI cluster. */
export interface Cluster extends Resource {
  readonly properties?: ClusterProperties;
}

/** Body of a cluster create request. */
export interface ClusterCreateParameters {
  readonly location: string;
  readonly properties?: ClusterBaseProperties;
  readonly tags?: Record<string, string>;
}

/** Body of a cluster update request. */
export interface ClusterUpdateParameters {
  readonly properties?: { readonly scaleSettings?: ScaleSettings };
  readonly tags?: Record<string, string>;
}

/** Data disk configuration of a file server. */
export interface DataDisks {
  readonly cachingType?: "none" | "readonly" | "readwrite";
  readonly diskCount: number;
  readonly diskSizeInGB: number;
  readonly storageAccountType: "Standard_LRS" | "Premium_LRS";
}

/** SSH configuration of the file server. */
export interface SshConfiguration {
  readonly publicIPsToAllow?: readonly string[];
  readonly userAccountSettings: UserAccountSettings;
}

/** Properties shared by file server create requests. */
export interface FileServerBaseProperties {
  readonly dataDisks: DataDisks;
  readonly sshConfiguration: SshConfiguration;
  readonly subnet?: ResourceId;
  readonly vmSize: string;
}

/** Mount settings of a file server. */
export interface MountSettings {
  readonly fileServerInternalIP?: string;
  readonly fileServerPublicIP?: string;
  readonly fileServerType?: "nfs" | "glusterfs";
  readonly mountPoint?: string;
}

/** File server properties returned by the service. */
export interface FileServerProperties {
  readonly creationTime?: string;
  readonly dataDisks?: DataDisks;
  readonly mountSettings?: MountSettings;
  readonly provisioningState?: "creating" | "updating" | "deleting" | "succeeded" | "failed";
  readonly provisioningStateTransitionTime?: string;
  readonly sshConfiguration?: SshConfiguration;
  readonly subnet?: ResourceId;
  readonly vmSize?: string;
}

/** A Batch AI file server. */
export interface FileServer extends Resource {
  readonly properties?: FileServerProperties;
}

/** Body of a file server create request. */
export interface FileServerCreateParameters {
  readonly location: string;
  readonly properties?: FileServerBaseProperties;
  readonly tags?: Record<string, string>;
}

/** Output directory of a job. */
export interface OutputDirectory {
  readonly createNew?: boolean;
  readonly id: string;
  readonly pathPrefix: string;
  readonly pathSuffix?: string;
  readonly type?: "model" | "logs" | "summary" | "custom";
}

/** Input directory of a job. */
export interface InputDirectory {
  readonly id: string;
  readonly path: string;
}

/** Job preparation settings. */
export interface JobPreparation {
  readonly commandLine: string;
}

/** Custom toolkit settings. */
export interface CustomToolkitSettings {
  readonly commandLine?: string;
}

/** Image source registry details. */
export interface PrivateRegistryCredentials {
  readonly password?: string;
  readonly passwordSecretReference?: KeyVaultSecretReference;
  readonly username: string;
}

/** Container image source. */
export interface ImageSourceRegistry {
  readonly credentials?: PrivateRegistryCredentials;
  readonly image: string;
  readonly serverUrl?: string;
}

/** Container settings. */
export interface ContainerSettings {
  readonly imageSourceRegistry: ImageSourceRegistry;
}

/** CNTK job settings. */
export interface CntkSettings {
  readonly commandLineArgs?: string;
  readonly configFilePath?: string;
  readonly languageType?: string;
  readonly processCount?: number;
  readonly pythonInterpreterPath?: string;
  readonly pythonScriptFilePath?: string;
}

/** Caffe2 job settings. */
export interface Caffe2Settings {
  readonly commandLineArgs?: string;
  readonly pythonInterpreterPath?: string;
  readonly pythonScriptFilePath: string;
}

/** Caffe job settings. */
export interface CaffeSettings {
  readonly commandLineArgs?: string;
  readonly configFilePath?: string;
  readonly processCount?: number;
  readonly pythonInterpreterPath?: string;
  readonly pythonScriptFilePath?: string;
}

/** Chainer job settings. */
export interface ChainerSettings {
  readonly commandLineArgs?: string;
  readonly processCount?: number;
  readonly pythonInterpreterPath?: string;
  readonly pythonScriptFilePath: string;
}

/** TensorFlow job settings. */
export interface TensorFlowSettings {
  readonly masterCommandLineArgs: string;
  readonly parameterServerCommandLineArgs?: string;
  readonly parameterServerCount?: number;
  readonly pythonInterpreterPath?: string;
  readonly pythonScriptFilePath: string;
  readonly workerCommandLineArgs?: string;
  readonly workerCount?: number;
}

/** Toolkit type of a job. */
export type ToolType = "cntk" | "tensorflow" | "caffe" | "caffe2" | "chainer" | "custom";

/** Properties shared by job create requests. */
export interface JobBaseProperties {
  readonly caffe2Settings?: Caffe2Settings;
  readonly caffeSettings?: CaffeSettings;
  readonly chainerSettings?: ChainerSettings;
  readonly cluster: ResourceId;
  readonly cntkSettings?: CntkSettings;
  readonly constraints?: { readonly maxWallClockTime?: string };
  readonly containerSettings?: ContainerSettings;
  readonly customToolkitSettings?: CustomToolkitSettings;
  readonly environmentVariables?: readonly EnvironmentSetting[];
  readonly experimentName?: string;
  readonly inputDirectories?: readonly InputDirectory[];
  readonly jobPreparation?: JobPreparation;
  readonly nodeCount: number;
  readonly outputDirectories?: readonly OutputDirectory[];
  readonly priority?: number;
  readonly stdOutErrPathPrefix: string;
  readonly tensorFlowSettings?: TensorFlowSettings;
}

/** Execution information of a job. */
export interface ExecutionInfo {
  readonly endTime?: string;
  readonly errors?: readonly BatchAIError[];
  readonly exitCode?: number;
  readonly startTime: string;
}

/** Job properties returned by the service. */
export interface JobProperties {
  readonly caffeSettings?: CaffeSettings;
  readonly chainerSettings?: ChainerSettings;
  readonly cluster?: ResourceId;
  readonly cntkSettings?: CntkSettings;
  readonly constraints?: { readonly maxWallClockTime?: string };
  readonly containerSettings?: ContainerSettings;
  readonly creationTime?: string;
  readonly customToolkitSettings?: CustomToolkitSettings;
  readonly environmentVariables?: readonly EnvironmentSetting[];
  readonly executionInfo?: ExecutionInfo;
  readonly executionState?: "queued" | "running" | "terminating" | "succeeded" | "failed";
  readonly executionStateTransitionTime?: string;
  readonly experimentName?: string;
  readonly inputDirectories?: readonly InputDirectory[];
  readonly jobPreparation?: JobPreparation;
  readonly nodeCount?: number;
  readonly outputDirectories?: readonly OutputDirectory[];
  readonly priority?: number;
  readonly provisioningState?: "creating" | "deleting" | "succeeded" | "failed";
  readonly provisioningStateTransitionTime?: string;
  readonly stdOutErrPathPrefix?: string;
  readonly tensorFlowSettings?: TensorFlowSettings;
  readonly toolType?: ToolType;
}

/** A Batch AI job. */
export interface Job extends Resource {
  readonly properties?: JobProperties;
}

/** Body of a job create request. */
export interface JobCreateParameters {
  readonly location: string;
  readonly properties?: JobBaseProperties;
  readonly tags?: Record<string, string>;
}

/** Properties of a file produced by a job. */
export interface FileProperties {
  readonly contentLength?: number;
  readonly lastModified?: string;
}

/** One file produced by a job. */
export interface FileInfo {
  readonly downloadUrl: string;
  readonly name: string;
  readonly properties?: FileProperties;
}

/** Remote login details for a compute node. */
export interface RemoteLoginInformation {
  readonly ipAddress: string;
  readonly nodeId: string;
  readonly port: number;
}

/** An error response body. */
export interface CloudErrorBody {
  readonly code?: string;
  readonly details?: readonly CloudErrorBody[];
  readonly message?: string;
  readonly target?: string;
}

/** Standard error envelope of the Batch AI service. */
export interface CloudError {
  readonly error?: CloudErrorBody;
}

/** Details of a REST API operation. */
export interface Operation {
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: Record<string, unknown>;
}

/** Result of listing REST API operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Cluster list result. */
export type ClusterListResult = PageResult<Cluster>;
/** File server list result. */
export type FileServerListResult = PageResult<FileServer>;
/** Job list result. */
export type JobListResult = PageResult<Job>;
/** Job file list result. */
export type FileListResult = PageResult<FileInfo>;
/** Remote login information list result. */
export type RemoteLoginInformationListResult = PageResult<RemoteLoginInformation>;

/** OData paging/filtering options shared by the list operations. */
export interface ListOptions {
  readonly $filter?: string;
  readonly $select?: string;
  readonly maxresults?: number;
}

/** Options for `Jobs_ListOutputFiles`. */
export interface ListOutputFilesOptions extends ListOptions {
  readonly outputdirectoryid: string;
  readonly linkexpiryinminutes?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token, or an async provider refreshed on demand. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504, timeouts and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a single backoff sleep in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Subscription + resource group scoped parameters. */
export interface ResourceGroupParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
}

/** Subscription + resource group + cluster parameters. */
export interface ClusterParams extends ResourceGroupParams {
  readonly clusterName: string;
}

/** Subscription + resource group + file server parameters. */
export interface FileServerParams extends ResourceGroupParams {
  readonly fileServerName: string;
}

/** Subscription + resource group + job parameters. */
export interface JobParams extends ResourceGroupParams {
  readonly jobName: string;
}

const P = "/providers/Microsoft.BatchAI";
const S = "/subscriptions/{subscriptionId}";
const R = `${S}/resourceGroups/{resourceGroupName}${P}`;
const C = `${R}/clusters/{clusterName}`;
const F = `${R}/fileServers/{fileServerName}`;
const J = `${R}/jobs/{jobName}`;
const O = `${P}/operations`;

/** `[method, path, operationId]` of every OpenAPI operation. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", O, "Operations_List"],
  ["GET", `${S}${P}/clusters`, "Clusters_List"],
  ["GET", `${S}${P}/fileServers`, "FileServers_List"],
  ["GET", `${S}${P}/jobs`, "Jobs_List"],
  ["GET", `${R}/clusters`, "Clusters_ListByResourceGroup"],
  ["DELETE", C, "Clusters_Delete"],
  ["GET", C, "Clusters_Get"],
  ["PATCH", C, "Clusters_Update"],
  ["PUT", C, "Clusters_Create"],
  ["POST", `${C}/listRemoteLoginInformation`, "Clusters_ListRemoteLoginInformation"],
  ["GET", `${R}/fileServers`, "FileServers_ListByResourceGroup"],
  ["DELETE", F, "FileServers_Delete"],
  ["GET", F, "FileServers_Get"],
  ["PUT", F, "FileServers_Create"],
  ["GET", `${R}/jobs`, "Jobs_ListByResourceGroup"],
  ["DELETE", J, "Jobs_Delete"],
  ["GET", J, "Jobs_Get"],
  ["PUT", J, "Jobs_Create"],
  ["POST", `${J}/listOutputFiles`, "Jobs_ListOutputFiles"],
  ["POST", `${J}/listRemoteLoginInformation`, "Jobs_ListRemoteLoginInformation"],
  ["POST", `${J}/terminate`, "Jobs_Terminate"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/**
 * Typed client for the Azure Batch AI Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const clusters = await client.clustersList(subscriptionId);
 */
export class OrchidClient {
  readonly baseUrl: string;
  /** Bearer token source (single-flight refresh). */
  readonly auth: TokenSource;
  private readonly apiVersion: string;
  private readonly extraHeaders: Readonly<Record<string, string>>;
  private readonly fetchImpl: FetchLike;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.apiVersion = options.apiVersion ?? "2017-09-01-preview";
    this.auth = new TokenSource(options.accessToken);
    this.extraHeaders = options.headers ?? {};
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(pathTemplate: string, pathParams: object = {}, query: Record<string, QueryValue> = {}): URL {
    return resolveUrl(this.baseUrl, pathTemplate, pathParams, query);
  }

  /** `GET /providers/Microsoft.BatchAI/operations` — list provider operations. */
  operationsList(o: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", O, {}, {}, o);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/clusters`. */
  clustersList(s: string, l: ListOptions = {}, o: RequestOptions = {}): Promise<ClusterListResult> {
    return this.send<ClusterListResult>("GET", `${S}${P}/clusters`, { subscriptionId: s }, { ...l }, o);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/fileServers`. */
  fileServersList(s: string, l: ListOptions = {}, o: RequestOptions = {}): Promise<FileServerListResult> {
    return this.send<FileServerListResult>("GET", `${S}${P}/fileServers`, { subscriptionId: s }, { ...l }, o);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/jobs`. */
  jobsList(s: string, l: ListOptions = {}, o: RequestOptions = {}): Promise<JobListResult> {
    return this.send<JobListResult>("GET", `${S}${P}/jobs`, { subscriptionId: s }, { ...l }, o);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters`. */
  clustersListByResourceGroup(
    p: ResourceGroupParams,
    l: ListOptions = {},
    o: RequestOptions = {}
  ): Promise<ClusterListResult> {
    return this.send<ClusterListResult>("GET", `${R}/clusters`, p, { ...l }, o);
  }

  /** `DELETE .../clusters/{clusterName}`. */
  clustersDelete(p: ClusterParams, o: RequestOptions = {}): Promise<void> {
    return this.send<void>("DELETE", C, p, {}, o);
  }

  /** `GET .../clusters/{clusterName}`. */
  clustersGet(p: ClusterParams, o: RequestOptions = {}): Promise<Cluster> {
    return this.send<Cluster>("GET", C, p, {}, o);
  }

  /** `PATCH .../clusters/{clusterName}`. */
  clustersUpdate(p: ClusterParams, body: ClusterUpdateParameters, o: RequestOptions = {}): Promise<Cluster> {
    return this.send<Cluster>("PATCH", C, p, {}, o, body);
  }

  /** `PUT .../clusters/{clusterName}`. */
  clustersCreate(p: ClusterParams, body: ClusterCreateParameters, o: RequestOptions = {}): Promise<Cluster> {
    return this.send<Cluster>("PUT", C, p, {}, o, body);
  }

  /** `POST .../clusters/{clusterName}/listRemoteLoginInformation`. */
  clustersListRemoteLoginInformation(
    p: ClusterParams,
    o: RequestOptions = {}
  ): Promise<RemoteLoginInformationListResult> {
    return this.send<RemoteLoginInformationListResult>("POST", `${C}/listRemoteLoginInformation`, p, {}, o);
  }

  /** `GET .../fileServers`. */
  fileServersListByResourceGroup(
    p: ResourceGroupParams,
    l: ListOptions = {},
    o: RequestOptions = {}
  ): Promise<FileServerListResult> {
    return this.send<FileServerListResult>("GET", `${R}/fileServers`, p, { ...l }, o);
  }

  /** `DELETE .../fileServers/{fileServerName}`. */
  fileServersDelete(p: FileServerParams, o: RequestOptions = {}): Promise<void> {
    return this.send<void>("DELETE", F, p, {}, o);
  }

  /** `GET .../fileServers/{fileServerName}`. */
  fileServersGet(p: FileServerParams, o: RequestOptions = {}): Promise<FileServer> {
    return this.send<FileServer>("GET", F, p, {}, o);
  }

  /** `PUT .../fileServers/{fileServerName}`. */
  fileServersCreate(
    p: FileServerParams,
    body: FileServerCreateParameters,
    o: RequestOptions = {}
  ): Promise<FileServer> {
    return this.send<FileServer>("PUT", F, p, {}, o, body);
  }

  /** `GET .../jobs`. */
  jobsListByResourceGroup(p: ResourceGroupParams, l: ListOptions = {}, o: RequestOptions = {}): Promise<JobListResult> {
    return this.send<JobListResult>("GET", `${R}/jobs`, p, { ...l }, o);
  }

  /** `DELETE .../jobs/{jobName}`. */
  jobsDelete(p: JobParams, o: RequestOptions = {}): Promise<void> {
    return this.send<void>("DELETE", J, p, {}, o);
  }

  /** `GET .../jobs/{jobName}`. */
  jobsGet(p: JobParams, o: RequestOptions = {}): Promise<Job> {
    return this.send<Job>("GET", J, p, {}, o);
  }

  /** `PUT .../jobs/{jobName}`. */
  jobsCreate(p: JobParams, body: JobCreateParameters, o: RequestOptions = {}): Promise<Job> {
    return this.send<Job>("PUT", J, p, {}, o, body);
  }

  /** `POST .../jobs/{jobName}/listOutputFiles`. */
  jobsListOutputFiles(p: JobParams, l: ListOutputFilesOptions, o: RequestOptions = {}): Promise<FileListResult> {
    return this.send<FileListResult>("POST", `${J}/listOutputFiles`, p, { ...l }, o);
  }

  /** `POST .../jobs/{jobName}/listRemoteLoginInformation`. */
  jobsListRemoteLoginInformation(p: JobParams, o: RequestOptions = {}): Promise<RemoteLoginInformationListResult> {
    return this.send<RemoteLoginInformationListResult>("POST", `${J}/listRemoteLoginInformation`, p, {}, o);
  }

  /** `POST .../jobs/{jobName}/terminate`. */
  jobsTerminate(p: JobParams, o: RequestOptions = {}): Promise<void> {
    return this.send<void>("POST", `${J}/terminate`, p, {}, o);
  }

  private send<T>(
    method: string,
    pathTemplate: string,
    pathParams: object,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    return requestWithRetry<T>({
      url,
      method,
      label: pathTemplate,
      auth: this.auth,
      headers: this.extraHeaders,
      body,
      signal: options.signal,
      timeoutMs: this.timeoutMs,
      maxRetries: this.maxRetries,
      baseDelayMs: this.baseDelayMs,
      maxDelayMs: this.maxDelayMs,
      fetchImpl: this.fetchImpl,
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export const createClient = (options: ClientOptions = {}): OrchidClient => new OrchidClient(options);

import { requestWithRetry, resolveUrl, TokenSource } from "./http";
import type { FetchLike, QueryValue } from "./http";

export { ApiError, TokenSource } from "./http";
export type { FetchLike, PathValue, QueryValue } from "./http";
