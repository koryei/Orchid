/**
 * Zero-dependency TypeScript SDK for the Azure Batch AI Management API
 * (`apisguru-apis-azure.com-batchai-batchai-2017-09-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.BatchAI/operations", operationId: "Operations_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/clusters", operationId: "Clusters_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/fileServers", operationId: "FileServers_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/jobs", operationId: "Jobs_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters",
    operationId: "Clusters_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}",
    operationId: "Clusters_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}",
    operationId: "Clusters_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}",
    operationId: "Clusters_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}",
    operationId: "Clusters_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}/listRemoteLoginInformation",
    operationId: "Clusters_ListRemoteLoginInformation",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/fileServers",
    operationId: "FileServers_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/fileServers/{fileServerName}",
    operationId: "FileServers_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/fileServers/{fileServerName}",
    operationId: "FileServers_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/fileServers/{fileServerName}",
    operationId: "FileServers_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs",
    operationId: "Jobs_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}",
    operationId: "Jobs_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}",
    operationId: "Jobs_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}",
    operationId: "Jobs_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}/listOutputFiles",
    operationId: "Jobs_ListOutputFiles",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}/listRemoteLoginInformation",
    operationId: "Jobs_ListRemoteLoginInformation",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}/terminate",
    operationId: "Jobs_Terminate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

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
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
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

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const OPERATIONS_PATH = "/providers/Microsoft.BatchAI/operations";
const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI";
const RG_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI";
const CLUSTER_BASE = `${RG_BASE}/clusters/{clusterName}`;
const FILE_SERVER_BASE = `${RG_BASE}/fileServers/{fileServerName}`;
const JOB_BASE = `${RG_BASE}/jobs/{jobName}`;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Batch AI Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const clusters = await client.clustersList(subscriptionId);
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.BatchAI/operations` — list provider operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", OPERATIONS_PATH, {}, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/clusters`. */
  async clustersList(
    subscriptionId: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<ClusterListResult> {
    return this.request<ClusterListResult>("GET", `${SUB_BASE}/clusters`, { subscriptionId }, { ...list }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/fileServers`. */
  async fileServersList(
    subscriptionId: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<FileServerListResult> {
    return this.request<FileServerListResult>("GET", `${SUB_BASE}/fileServers`, { subscriptionId }, { ...list }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/jobs`. */
  async jobsList(
    subscriptionId: string,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<JobListResult> {
    return this.request<JobListResult>("GET", `${SUB_BASE}/jobs`, { subscriptionId }, { ...list }, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters`. */
  async clustersListByResourceGroup(
    params: ResourceGroupParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<ClusterListResult> {
    return this.request<ClusterListResult>(
      "GET",
      `${RG_BASE}/clusters`,
      this.rgPath(params),
      { ...list },
      options
    );
  }

  /** `DELETE .../clusters/{clusterName}`. */
  async clustersDelete(params: ClusterParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", CLUSTER_BASE, this.clusterPath(params), {}, options);
  }

  /** `GET .../clusters/{clusterName}`. */
  async clustersGet(params: ClusterParams, options: RequestOptions = {}): Promise<Cluster> {
    return this.request<Cluster>("GET", CLUSTER_BASE, this.clusterPath(params), {}, options);
  }

  /** `PATCH .../clusters/{clusterName}`. */
  async clustersUpdate(
    params: ClusterParams,
    body: ClusterUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.request<Cluster>("PATCH", CLUSTER_BASE, this.clusterPath(params), {}, options, body);
  }

  /** `PUT .../clusters/{clusterName}`. */
  async clustersCreate(
    params: ClusterParams,
    body: ClusterCreateParameters,
    options: RequestOptions = {}
  ): Promise<Cluster> {
    return this.request<Cluster>("PUT", CLUSTER_BASE, this.clusterPath(params), {}, options, body);
  }

  /** `POST .../clusters/{clusterName}/listRemoteLoginInformation`. */
  async clustersListRemoteLoginInformation(
    params: ClusterParams,
    options: RequestOptions = {}
  ): Promise<RemoteLoginInformationListResult> {
    return this.request<RemoteLoginInformationListResult>(
      "POST",
      `${CLUSTER_BASE}/listRemoteLoginInformation`,
      this.clusterPath(params),
      {},
      options
    );
  }

  /** `GET .../fileServers`. */
  async fileServersListByResourceGroup(
    params: ResourceGroupParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<FileServerListResult> {
    return this.request<FileServerListResult>(
      "GET",
      `${RG_BASE}/fileServers`,
      this.rgPath(params),
      { ...list },
      options
    );
  }

  /** `DELETE .../fileServers/{fileServerName}`. */
  async fileServersDelete(params: FileServerParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", FILE_SERVER_BASE, this.fileServerPath(params), {}, options);
  }

  /** `GET .../fileServers/{fileServerName}`. */
  async fileServersGet(params: FileServerParams, options: RequestOptions = {}): Promise<FileServer> {
    return this.request<FileServer>("GET", FILE_SERVER_BASE, this.fileServerPath(params), {}, options);
  }

  /** `PUT .../fileServers/{fileServerName}`. */
  async fileServersCreate(
    params: FileServerParams,
    body: FileServerCreateParameters,
    options: RequestOptions = {}
  ): Promise<FileServer> {
    return this.request<FileServer>("PUT", FILE_SERVER_BASE, this.fileServerPath(params), {}, options, body);
  }

  /** `GET .../jobs`. */
  async jobsListByResourceGroup(
    params: ResourceGroupParams,
    list: ListOptions = {},
    options: RequestOptions = {}
  ): Promise<JobListResult> {
    return this.request<JobListResult>("GET", `${RG_BASE}/jobs`, this.rgPath(params), { ...list }, options);
  }

  /** `DELETE .../jobs/{jobName}`. */
  async jobsDelete(params: JobParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", JOB_BASE, this.jobPath(params), {}, options);
  }

  /** `GET .../jobs/{jobName}`. */
  async jobsGet(params: JobParams, options: RequestOptions = {}): Promise<Job> {
    return this.request<Job>("GET", JOB_BASE, this.jobPath(params), {}, options);
  }

  /** `PUT .../jobs/{jobName}`. */
  async jobsCreate(params: JobParams, body: JobCreateParameters, options: RequestOptions = {}): Promise<Job> {
    return this.request<Job>("PUT", JOB_BASE, this.jobPath(params), {}, options, body);
  }

  /** `POST .../jobs/{jobName}/listOutputFiles`. */
  async jobsListOutputFiles(
    params: JobParams,
    list: ListOutputFilesOptions,
    options: RequestOptions = {}
  ): Promise<FileListResult> {
    return this.request<FileListResult>(
      "POST",
      `${JOB_BASE}/listOutputFiles`,
      this.jobPath(params),
      { ...list },
      options
    );
  }

  /** `POST .../jobs/{jobName}/listRemoteLoginInformation`. */
  async jobsListRemoteLoginInformation(
    params: JobParams,
    options: RequestOptions = {}
  ): Promise<RemoteLoginInformationListResult> {
    return this.request<RemoteLoginInformationListResult>(
      "POST",
      `${JOB_BASE}/listRemoteLoginInformation`,
      this.jobPath(params),
      {},
      options
    );
  }

  /** `POST .../jobs/{jobName}/terminate`. */
  async jobsTerminate(params: JobParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${JOB_BASE}/terminate`, this.jobPath(params), {}, options);
  }

  private rgPath(params: ResourceGroupParams): Record<string, PathValue> {
    return { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName };
  }

  private clusterPath(params: ClusterParams): Record<string, PathValue> {
    return { ...this.rgPath(params), clusterName: params.clusterName };
  }

  private fileServerPath(params: FileServerParams): Record<string, PathValue> {
    return { ...this.rgPath(params), fileServerName: params.fileServerName };
  }

  private jobPath(params: JobParams): Record<string, PathValue> {
    return { ...this.rgPath(params), jobName: params.jobName };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
