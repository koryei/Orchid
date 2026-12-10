/**
 * Zero-dependency TypeScript SDK for the Azure Batch AI Management API (2018-03-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
}

export interface ResourceId {
  id: string;
}

export interface NameValuePair {
  name?: string;
  value?: string;
}

export interface BatchAIError {
  code?: string;
  message?: string;
  details?: NameValuePair[];
}

export interface CloudErrorBody {
  code?: string;
  message?: string;
  target?: string;
  details?: CloudErrorBody[];
}

export interface CloudError {
  error?: CloudErrorBody;
}

export interface OperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface Operation {
  name?: string;
  display?: OperationDisplay;
  origin?: string;
  properties?: Record<string, unknown>;
}

export interface OperationListResult {
  value?: Operation[];
  nextLink?: string;
}

export interface UsageName {
  value?: string;
  localizedValue?: string;
}

export interface Usage {
  unit: "Count";
  currentValue: number;
  limit: number;
  name: UsageName;
}

export interface ListUsagesResult {
  value: Usage[];
  nextLink?: string;
}

export interface ClusterListResult {
  value?: Cluster[];
  nextLink?: string;
}

export interface FileServerListResult {
  value?: FileServer[];
  nextLink?: string;
}

export interface JobListResult {
  value?: Job[];
  nextLink?: string;
}

export interface FileListResult {
  value?: BatchAIFile[];
  nextLink?: string;
}

export interface RemoteLoginInformation {
  nodeId: string;
  ipAddress: string;
  port: number;
}

export interface RemoteLoginInformationListResult {
  value?: RemoteLoginInformation[];
  nextLink?: string;
}

export interface BatchAIFileProperties {
  lastModified?: string;
  contentLength?: number;
}

export interface BatchAIFile {
  name: string;
  isDirectory: boolean;
  downloadUrl?: string;
  properties?: BatchAIFileProperties;
}

export interface NodeStateCounts {
  idleNodeCount: number;
  runningNodeCount: number;
  preparingNodeCount: number;
  unusableNodeCount: number;
  leavingNodeCount: number;
}

export interface ImageReference {
  publisher: string;
  offer: string;
  sku: string;
  version?: string;
  virtualMachineImageId?: string;
}

export interface VirtualMachineConfiguration {
  imageReference?: ImageReference;
}

export interface UserAccountSettings {
  adminUserName: string;
  adminUserPassword?: string;
  adminUserSshPublicKey?: string;
}

export interface AutoScaleSettings {
  minimumNodeCount: number;
  maximumNodeCount: number;
  initialNodeCount?: number;
}

export type DeallocationOption = "requeue" | "terminate" | "waitforjobcompletion" | "unknown";

export interface ManualScaleSettings {
  targetNodeCount: number;
  nodeDeallocationOption?: DeallocationOption;
}

export interface ScaleSettings {
  manual?: ManualScaleSettings;
  autoScale?: AutoScaleSettings;
}

export interface ClusterProperties {
  vmSize?: string;
  vmPriority?: "dedicated" | "lowpriority";
  scaleSettings?: ScaleSettings;
  virtualMachineConfiguration?: VirtualMachineConfiguration;
  userAccountSettings?: UserAccountSettings;
  subnet?: ResourceId;
  creationTime?: string;
  provisioningState?: "creating" | "succeeded" | "failed" | "deleting";
  provisioningStateTransitionTime?: string;
  allocationState?: "steady" | "resizing";
  allocationStateTransitionTime?: string;
  errors?: BatchAIError[];
  currentNodeCount?: number;
  nodeStateCounts?: NodeStateCounts;
  nodeSetup?: Record<string, unknown>;
}

export interface Cluster extends Resource {
  properties?: ClusterProperties;
}

export interface ClusterBaseProperties {
  vmSize: string;
  userAccountSettings: UserAccountSettings;
  vmPriority?: "dedicated" | "lowpriority";
  scaleSettings?: ScaleSettings;
  virtualMachineConfiguration?: VirtualMachineConfiguration;
  subnet?: ResourceId;
  nodeSetup?: Record<string, unknown>;
}

export interface ClusterCreateParameters {
  location: string;
  tags?: Record<string, string>;
  properties?: ClusterBaseProperties;
}

export interface ClusterUpdateProperties {
  scaleSettings?: ScaleSettings;
}

export interface ClusterUpdateParameters {
  tags?: Record<string, string>;
  properties?: ClusterUpdateProperties;
}

export interface DataDisks {
  diskSizeInGB: number;
  diskCount: number;
  storageAccountType: "Standard_LRS" | "Premium_LRS";
  cachingType?: "none" | "readonly" | "readwrite";
}

export interface SshConfiguration {
  userAccountSettings: UserAccountSettings;
  publicIPsToAllow?: string[];
}

export interface MountSettings {
  mountPoint?: string;
  fileServerPublicIP?: string;
  fileServerInternalIP?: string;
  fileServerType?: "nfs" | "glusterfs";
}

export interface FileServerProperties {
  vmSize?: string;
  sshConfiguration?: SshConfiguration;
  subnet?: ResourceId;
  mountSettings?: MountSettings;
  provisioningStateTransitionTime?: string;
  creationTime?: string;
  provisioningState?: "creating" | "updating" | "deleting" | "succeeded" | "failed";
  dataDisks?: DataDisks;
}

export interface FileServer extends Resource {
  properties?: FileServerProperties;
}

export interface FileServerBaseProperties {
  vmSize: string;
  sshConfiguration: SshConfiguration;
  dataDisks: DataDisks;
  subnet?: ResourceId;
}

export interface FileServerCreateParameters {
  location: string;
  tags?: Record<string, string>;
  properties?: FileServerBaseProperties;
}

export interface EnvironmentVariable {
  name: string;
  value: string;
}

export interface EnvironmentVariableWithSecretValue {
  name: string;
  value?: string;
  valueSecretReference?: Record<string, unknown>;
}

export interface InputDirectory {
  id: string;
  path: string;
}

export interface OutputDirectory {
  id: string;
  pathPrefix: string;
  pathSuffix?: string;
  type?: "model" | "logs" | "summary" | "custom";
  createNew?: boolean;
}

export type ToolType = "cntk" | "tensorflow" | "caffe" | "caffe2" | "chainer" | "custom";

export interface JobBaseProperties {
  cluster: ResourceId;
  nodeCount: number;
  stdOutErrPathPrefix: string;
  priority?: number;
  constraints?: { maxWallClockTime?: string };
  experimentName?: string;
  inputDirectories?: InputDirectory[];
  outputDirectories?: OutputDirectory[];
  environmentVariables?: EnvironmentVariable[];
  secrets?: EnvironmentVariableWithSecretValue[];
  containerSettings?: Record<string, unknown>;
  customToolkitSettings?: { commandLine?: string };
  mountVolumes?: Record<string, unknown>;
  jobPreparation?: { commandLine: string };
  caffeSettings?: Record<string, unknown>;
  caffe2Settings?: Record<string, unknown>;
  chainerSettings?: Record<string, unknown>;
  cntkSettings?: Record<string, unknown>;
  pyTorchSettings?: Record<string, unknown>;
  tensorFlowSettings?: Record<string, unknown>;
}

export interface JobProperties extends JobBaseProperties {
  creationTime?: string;
  provisioningState?: "creating" | "deleting" | "succeeded" | "failed";
  provisioningStateTransitionTime?: string;
  executionState?: "queued" | "running" | "terminating" | "succeeded" | "failed";
  executionStateTransitionTime?: string;
  executionInfo?: { startTime: string; endTime?: string; exitCode?: number; errors?: BatchAIError[] };
  toolType?: ToolType;
  jobOutputDirectoryPathSegment?: string;
}

export interface Job extends Resource {
  properties?: JobProperties;
}

export interface JobCreateParameters {
  location: string;
  tags?: Record<string, string>;
  properties?: JobBaseProperties;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
  subscriptionId?: string;
}

export interface PagedParams {
  filter?: string;
  select?: string;
  maxResults?: number;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface ClusterScope extends ResourceGroupScope {
  clusterName: string;
}

export interface FileServerScope extends ResourceGroupScope {
  fileServerName: string;
}

export interface JobScope extends ResourceGroupScope {
  jobName: string;
}

export interface CreateClusterParams extends ClusterScope {
  body: ClusterCreateParameters;
}

export interface UpdateClusterParams extends ClusterScope {
  body: ClusterUpdateParameters;
}

export interface CreateFileServerParams extends FileServerScope {
  body: FileServerCreateParameters;
}

export interface CreateJobParams extends JobScope {
  body: JobCreateParameters;
}

export interface ListOutputFilesParams extends JobScope {
  outputdirectoryid: string;
  directory?: string;
  linkexpiryinminutes?: number;
  maxResults?: number;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/providers/Microsoft.BatchAI/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/clusters",
    operationId: "Clusters_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/fileServers",
    operationId: "FileServers_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/jobs",
    operationId: "Jobs_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/locations/{location}/usages",
    operationId: "Usage_List",
  },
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-03-01";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type Query = Record<string, string | number | undefined>;

export class BatchAIClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
  }

  private subscription(scope: SubscriptionScope): string {
    return requireValue("subscriptionId", scope.subscriptionId || this.subscriptionId || "");
  }

  private buildUrl(path: string, query: Query): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(method: string, path: string, query: Query, body?: unknown): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private pagedQuery(params: PagedParams): Query {
    return { $filter: params.filter, $select: params.select, maxresults: params.maxResults };
  }

  /** Lists available operations for the Microsoft.BatchAI provider. */
  async listOperations(): Promise<OperationListResult | undefined> {
    return this.request<OperationListResult | undefined>("GET", "/providers/Microsoft.BatchAI/operations", {});
  }

  /** Gets information about the Clusters associated with the subscription. */
  async listClusters(params: SubscriptionScope & PagedParams): Promise<ClusterListResult | undefined> {
    const subscriptionId = this.subscription(params);
    return this.request<ClusterListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/clusters", { subscriptionId }),
      this.pagedQuery(params)
    );
  }

  /** Lists all the file servers available under the given subscription. */
  async listFileServers(params: SubscriptionScope & PagedParams): Promise<FileServerListResult | undefined> {
    const subscriptionId = this.subscription(params);
    return this.request<FileServerListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/fileServers", { subscriptionId }),
      this.pagedQuery(params)
    );
  }

  /** Gets information about the jobs associated with the subscription. */
  async listJobs(params: SubscriptionScope & PagedParams): Promise<JobListResult | undefined> {
    const subscriptionId = this.subscription(params);
    return this.request<JobListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/jobs", { subscriptionId }),
      this.pagedQuery(params)
    );
  }

  /** Gets the current usage information as well as limits for Batch AI resources. */
  async listUsages(params: SubscriptionScope & { location: string }): Promise<ListUsagesResult | undefined> {
    const subscriptionId = this.subscription(params);
    const location = requireValue("location", params.location);
    return this.request<ListUsagesResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/locations/{location}/usages", {
        subscriptionId,
        location,
      }),
      {}
    );
  }

  /** Gets information about the Clusters within the specified resource group. */
  async listClustersByResourceGroup(
    params: ResourceGroupScope & PagedParams
  ): Promise<ClusterListResult | undefined> {
    const subscriptionId = this.subscription(params);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<ClusterListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters",
        { subscriptionId, resourceGroupName }
      ),
      this.pagedQuery(params)
    );
  }

  /** Deletes a Cluster. */
  async deleteCluster(params: ClusterScope): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}",
        this.clusterPath(params)
      ),
      {}
    );
  }

  /** Gets information about the specified Cluster. */
  async getCluster(params: ClusterScope): Promise<Cluster | undefined> {
    return this.request<Cluster | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}",
        this.clusterPath(params)
      ),
      {}
    );
  }

  /** Updates the properties of a given cluster. */
  async updateCluster(params: UpdateClusterParams): Promise<Cluster | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Cluster | undefined>(
      "PATCH",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}",
        this.clusterPath(params)
      ),
      {},
      params.body
    );
  }

  /** Adds a cluster. A cluster is a collection of compute nodes. */
  async createCluster(params: CreateClusterParams): Promise<Cluster | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Cluster | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}",
        this.clusterPath(params)
      ),
      {},
      params.body
    );
  }

  /** Gets the IP address and port of all the compute nodes in the cluster. */
  async listClusterRemoteLoginInformation(
    params: ClusterScope
  ): Promise<RemoteLoginInformationListResult | undefined> {
    return this.request<RemoteLoginInformationListResult | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}/listRemoteLoginInformation",
        this.clusterPath(params)
      ),
      {}
    );
  }

  /** Gets a formatted list of file servers within the specified resource group. */
  async listFileServersByResourceGroup(
    params: ResourceGroupScope & PagedParams
  ): Promise<FileServerListResult | undefined> {
    const subscriptionId = this.subscription(params);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<FileServerListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/fileServers",
        { subscriptionId, resourceGroupName }
      ),
      this.pagedQuery(params)
    );
  }

  /** Deletes a file server. */
  async deleteFileServer(params: FileServerScope): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/fileServers/{fileServerName}",
        this.fileServerPath(params)
      ),
      {}
    );
  }

  /** Gets information about the specified file server. */
  async getFileServer(params: FileServerScope): Promise<FileServer | undefined> {
    return this.request<FileServer | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/fileServers/{fileServerName}",
        this.fileServerPath(params)
      ),
      {}
    );
  }

  /** Creates a file server. */
  async createFileServer(params: CreateFileServerParams): Promise<FileServer | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<FileServer | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/fileServers/{fileServerName}",
        this.fileServerPath(params)
      ),
      {},
      params.body
    );
  }

  /** Gets information about the Batch AI jobs within the specified resource group. */
  async listJobsByResourceGroup(params: ResourceGroupScope & PagedParams): Promise<JobListResult | undefined> {
    const subscriptionId = this.subscription(params);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<JobListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs",
        { subscriptionId, resourceGroupName }
      ),
      this.pagedQuery(params)
    );
  }

  /** Deletes the specified Batch AI job. */
  async deleteJob(params: JobScope): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}",
        this.jobPath(params)
      ),
      {}
    );
  }

  /** Gets information about the specified Batch AI job. */
  async getJob(params: JobScope): Promise<Job | undefined> {
    return this.request<Job | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}",
        this.jobPath(params)
      ),
      {}
    );
  }

  /** Adds a Job that gets executed on a cluster. */
  async createJob(params: CreateJobParams): Promise<Job | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Job | undefined>(
      "PUT",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}",
        this.jobPath(params)
      ),
      {},
      params.body
    );
  }

  /** Lists all directories and files inside the given directory of the output directory. */
  async listOutputFiles(params: ListOutputFilesParams): Promise<FileListResult | undefined> {
    const outputdirectoryid = requireValue("outputdirectoryid", params.outputdirectoryid);
    return this.request<FileListResult | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}/listOutputFiles",
        this.jobPath(params)
      ),
      {
        outputdirectoryid,
        directory: params.directory,
        linkexpiryinminutes: params.linkexpiryinminutes,
        maxresults: params.maxResults,
      }
    );
  }

  /** Gets the IP address and port information of all the compute nodes used for job execution. */
  async listJobRemoteLoginInformation(
    params: JobScope
  ): Promise<RemoteLoginInformationListResult | undefined> {
    return this.request<RemoteLoginInformationListResult | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}/listRemoteLoginInformation",
        this.jobPath(params)
      ),
      {}
    );
  }

  /** Terminates a job. */
  async terminateJob(params: JobScope): Promise<void> {
    await this.request<undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}/terminate",
        this.jobPath(params)
      ),
      {}
    );
  }

  private clusterPath(params: ClusterScope): Record<string, string> {
    return {
      subscriptionId: this.subscription(params),
      resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      clusterName: requireValue("clusterName", params.clusterName),
    };
  }

  private fileServerPath(params: FileServerScope): Record<string, string> {
    return {
      subscriptionId: this.subscription(params),
      resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      fileServerName: requireValue("fileServerName", params.fileServerName),
    };
  }

  private jobPath(params: JobScope): Record<string, string> {
    return {
      subscriptionId: this.subscription(params),
      resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      jobName: requireValue("jobName", params.jobName),
    };
  }
}

export function createClient(options: ClientOptions = {}): BatchAIClient {
  return new BatchAIClient(options);
}
