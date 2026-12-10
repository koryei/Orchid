/**
 * Zero-dependency TypeScript SDK for the Service Fabric Client APIs 6.2.0.9.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation declared in
 * `specs/valid/apisguru-apis-azure.com-servicefabric-6.2.0.9-swagger.json`
 * is represented in {@link SDK_ENDPOINTS}, and every one of them is callable
 * through {@link ServiceFabricClient.invoke}.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link ServiceFabricClient}. */
export interface ServiceFabricClientOptions {
  /** Cluster management gateway root, defaults to `http://localhost:19080`. */
  baseUrl?: string;
  /** Default `api-version` query value, defaults to `6.2`. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 60000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the transport. */
export interface RequestOptions {
  /** Values substituted into `{placeholders}` of the path template. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query string values; `undefined` entries are dropped. */
  query?: Record<string, string | number | boolean | undefined>;
  /** JSON-serialisable request body. */
  body?: unknown;
  /** Extra headers for this request only. */
  headers?: Record<string, string>;
  /** Overrides the client `api-version` default. */
  apiVersion?: string;
}

/** Error thrown for any non-2xx response or transport failure. */
export class ServiceFabricApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ServiceFabricApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "http://localhost:19080";
const DEFAULT_API_VERSION = "6.2";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting input
 * that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof ServiceFabricApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Service Fabric Client APIs. */
export class ServiceFabricClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ServiceFabricClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 60_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query: Record<string, string | number | boolean | undefined> = {
      "api-version": opts.apiVersion ?? this.apiVersion,
      ...opts.query,
    };
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof ServiceFabricApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  /**
   * Invokes one operation from {@link SDK_ENDPOINTS} by its `operationId`,
   * which is the only way to reach the full 195-operation surface without
   * bloating the bundle with hand-written wrappers.
   */
  async invoke<T>(operationId: string, opts: RequestOptions = {}): Promise<T> {
    const endpoint = SDK_ENDPOINT_BY_OPERATION_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, opts);
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new ServiceFabricApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Compact encoding of every operation: `"<METHOD> <path> <operationId>"`.
 * Kept as strings so the gzipped bundle stays far below the 15 KB ceiling.
 */
const RAW_ENDPOINTS: readonly string[] = [
  "POST /$/CancelRepairTask CancelRepairTask",
  "POST /$/CreateRepairTask CreateRepairTask",
  "POST /$/DeleteRepairTask DeleteRepairTask",
  "POST /$/ForceApproveRepairTask ForceApproveRepairTask",
  "GET /$/GetAadMetadata GetAadMetadata",
  "GET /$/GetClusterConfiguration GetClusterConfiguration",
  "GET /$/GetClusterConfigurationUpgradeStatus GetClusterConfigurationUpgradeStatus",
  "GET /$/GetClusterHealth GetClusterHealth",
  "POST /$/GetClusterHealth GetClusterHealthUsingPolicy",
  "GET /$/GetClusterHealthChunk GetClusterHealthChunk",
  "POST /$/GetClusterHealthChunk GetClusterHealthChunkUsingPolicyAndAdvancedFilters",
  "GET /$/GetClusterManifest GetClusterManifest",
  "GET /$/GetProvisionedCodeVersions GetProvisionedFabricCodeVersionInfoList",
  "GET /$/GetProvisionedConfigVersions GetProvisionedFabricConfigVersionInfoList",
  "GET /$/GetRepairTaskList GetRepairTaskList",
  "GET /$/GetUpgradeOrchestrationServiceState GetUpgradeOrchestrationServiceState",
  "GET /$/GetUpgradeProgress GetClusterUpgradeProgress",
  "POST /$/InvokeInfrastructureCommand InvokeInfrastructureCommand",
  "GET /$/InvokeInfrastructureQuery InvokeInfrastructureQuery",
  "POST /$/MoveToNextUpgradeDomain ResumeClusterUpgrade",
  "POST /$/Provision ProvisionCluster",
  "POST /$/RecoverAllPartitions RecoverAllPartitions",
  "POST /$/RecoverSystemPartitions RecoverSystemPartitions",
  "POST /$/ReportClusterHealth ReportClusterHealth",
  "POST /$/RollbackUpgrade RollbackClusterUpgrade",
  "POST /$/SetUpgradeOrchestrationServiceState SetUpgradeOrchestrationServiceState",
  "POST /$/StartClusterConfigurationUpgrade StartClusterConfigurationUpgrade",
  "POST /$/Unprovision UnprovisionCluster",
  "POST /$/UpdateRepairExecutionState UpdateRepairExecutionState",
  "POST /$/UpdateRepairTaskHealthPolicy UpdateRepairTaskHealthPolicy",
  "POST /$/UpdateUpgrade UpdateClusterUpgrade",
  "POST /$/Upgrade StartClusterUpgrade",
  "GET /ApplicationTypes GetApplicationTypeInfoList",
  "POST /ApplicationTypes/$/Provision ProvisionApplicationType",
  "GET /ApplicationTypes/{applicationTypeName} GetApplicationTypeInfoListByName",
  "GET /ApplicationTypes/{applicationTypeName}/$/GetApplicationManifest GetApplicationManifest",
  "GET /ApplicationTypes/{applicationTypeName}/$/GetServiceManifest GetServiceManifest",
  "GET /ApplicationTypes/{applicationTypeName}/$/GetServiceTypes GetServiceTypeInfoList",
  "GET /ApplicationTypes/{applicationTypeName}/$/GetServiceTypes/{serviceTypeName} GetServiceTypeInfoByName",
  "POST /ApplicationTypes/{applicationTypeName}/$/Unprovision UnprovisionApplicationType",
  "GET /Applications GetApplicationInfoList",
  "POST /Applications/$/Create CreateApplication",
  "GET /Applications/{applicationId} GetApplicationInfo",
  "POST /Applications/{applicationId}/$/Delete DeleteApplication",
  "POST /Applications/{applicationId}/$/DisableBackup DisableApplicationBackup",
  "POST /Applications/{applicationId}/$/EnableBackup EnableApplicationBackup",
  "GET /Applications/{applicationId}/$/GetBackupConfigurationInfo GetApplicationBackupConfigurationInfo",
  "GET /Applications/{applicationId}/$/GetBackups GetApplicationBackupList",
  "GET /Applications/{applicationId}/$/GetHealth GetApplicationHealth",
  "POST /Applications/{applicationId}/$/GetHealth GetApplicationHealthUsingPolicy",
  "GET /Applications/{applicationId}/$/GetLoadInformation GetApplicationLoadInfo",
  "GET /Applications/{applicationId}/$/GetServices GetServiceInfoList",
  "POST /Applications/{applicationId}/$/GetServices/$/Create CreateService",
  "POST /Applications/{applicationId}/$/GetServices/$/CreateFromTemplate CreateServiceFromTemplate",
  "GET /Applications/{applicationId}/$/GetServices/{serviceId} GetServiceInfo",
  "GET /Applications/{applicationId}/$/GetUpgradeProgress GetApplicationUpgrade",
  "POST /Applications/{applicationId}/$/MoveToNextUpgradeDomain ResumeApplicationUpgrade",
  "POST /Applications/{applicationId}/$/ReportHealth ReportApplicationHealth",
  "POST /Applications/{applicationId}/$/ResumeBackup ResumeApplicationBackup",
  "POST /Applications/{applicationId}/$/RollbackUpgrade RollbackApplicationUpgrade",
  "POST /Applications/{applicationId}/$/SuspendBackup SuspendApplicationBackup",
  "POST /Applications/{applicationId}/$/UpdateUpgrade UpdateApplicationUpgrade",
  "POST /Applications/{applicationId}/$/Upgrade StartApplicationUpgrade",
  "POST /BackupRestore/$/GetBackups GetBackupsFromBackupLocation",
  "GET /BackupRestore/BackupPolicies GetBackupPolicyList",
  "POST /BackupRestore/BackupPolicies/$/Create CreateBackupPolicy",
  "GET /BackupRestore/BackupPolicies/{backupPolicyName} GetBackupPolicyByName",
  "POST /BackupRestore/BackupPolicies/{backupPolicyName}/$/Delete DeleteBackupPolicy",
  "GET /BackupRestore/BackupPolicies/{backupPolicyName}/$/GetBackupEnabledEntities GetAllEntitiesBackedUpByPolicy",
  "POST /BackupRestore/BackupPolicies/{backupPolicyName}/$/Update UpdateBackupPolicy",
  "GET /ComposeDeployments GetComposeDeploymentStatusList",
  "PUT /ComposeDeployments/$/Create CreateComposeDeployment",
  "GET /ComposeDeployments/{deploymentName} GetComposeDeploymentStatus",
  "POST /ComposeDeployments/{deploymentName}/$/Delete RemoveComposeDeployment",
  "GET /ComposeDeployments/{deploymentName}/$/GetUpgradeProgress GetComposeDeploymentUpgradeProgress",
  "POST /ComposeDeployments/{deploymentName}/$/Upgrade StartComposeDeploymentUpgrade",
  "GET /EventsStore/Applications/Events GetApplicationsEventList",
  "GET /EventsStore/Applications/{applicationId}/$/Events GetApplicationEventList",
  "GET /EventsStore/Cluster/Events GetClusterEventList",
  "GET /EventsStore/Containers/Events GetContainersEventList",
  "GET /EventsStore/CorrelatedEvents/{eventInstanceId}/$/Events GetCorrelatedEventList",
  "GET /EventsStore/Nodes/Events GetNodesEventList",
  "GET /EventsStore/Nodes/{nodeName}/$/Events GetNodeEventList",
  "GET /EventsStore/Partitions/Events GetPartitionsEventList",
  "GET /EventsStore/Partitions/{partitionId}/$/Events GetPartitionEventList",
  "GET /EventsStore/Partitions/{partitionId}/$/Replicas/Events GetPartitionReplicasEventList",
  "GET /EventsStore/Partitions/{partitionId}/$/Replicas/{replicaId}/$/Events GetPartitionReplicaEventList",
  "GET /EventsStore/Services/Events GetServicesEventList",
  "GET /EventsStore/Services/{serviceId}/$/Events GetServiceEventList",
  "GET /Faults/ GetFaultOperationList",
  "POST /Faults/$/Cancel CancelOperation",
  "GET /Faults/Nodes/{nodeName}/$/GetTransitionProgress GetNodeTransitionProgress",
  "POST /Faults/Nodes/{nodeName}/$/StartTransition/ StartNodeTransition",
  "GET /Faults/Services/{serviceId}/$/GetPartitions/{partitionId}/$/GetDataLossProgress GetDataLossProgress",
  "GET /Faults/Services/{serviceId}/$/GetPartitions/{partitionId}/$/GetQuorumLossProgress GetQuorumLossProgress",
  "GET /Faults/Services/{serviceId}/$/GetPartitions/{partitionId}/$/GetRestartProgress GetPartitionRestartProgress",
  "POST /Faults/Services/{serviceId}/$/GetPartitions/{partitionId}/$/StartDataLoss StartDataLoss",
  "POST /Faults/Services/{serviceId}/$/GetPartitions/{partitionId}/$/StartQuorumLoss StartQuorumLoss",
  "POST /Faults/Services/{serviceId}/$/GetPartitions/{partitionId}/$/StartRestart StartPartitionRestart",
  "GET /ImageStore GetImageStoreRootContent",
  "POST /ImageStore/$/CommitUploadSession CommitImageStoreUploadSession",
  "POST /ImageStore/$/Copy CopyImageStoreContent",
  "DELETE /ImageStore/$/DeleteUploadSession DeleteImageStoreUploadSession",
  "GET /ImageStore/$/GetUploadSession GetImageStoreUploadSessionById",
  "DELETE /ImageStore/{contentPath} DeleteImageStoreContent",
  "GET /ImageStore/{contentPath} GetImageStoreContent",
  "PUT /ImageStore/{contentPath} UploadFile",
  "GET /ImageStore/{contentPath}/$/GetUploadSession GetImageStoreUploadSessionByPath",
  "PUT /ImageStore/{contentPath}/$/UploadChunk UploadFileChunk",
  "POST /Names/$/Create CreateName",
  "DELETE /Names/{nameId} DeleteName",
  "GET /Names/{nameId} GetNameExistsInfo",
  "GET /Names/{nameId}/$/GetProperties GetPropertyInfoList",
  "POST /Names/{nameId}/$/GetProperties/$/SubmitBatch SubmitPropertyBatch",
  "DELETE /Names/{nameId}/$/GetProperty DeleteProperty",
  "GET /Names/{nameId}/$/GetProperty GetPropertyInfo",
  "PUT /Names/{nameId}/$/GetProperty PutProperty",
  "GET /Names/{nameId}/$/GetSubNames GetSubNameInfoList",
  "GET /Nodes GetNodeInfoList",
  "GET /Nodes/{nodeName} GetNodeInfo",
  "POST /Nodes/{nodeName}/$/Activate EnableNode",
  "POST /Nodes/{nodeName}/$/Deactivate DisableNode",
  "POST /Nodes/{nodeName}/$/DeployServicePackage DeployServicePackageToNode",
  "GET /Nodes/{nodeName}/$/GetApplications GetDeployedApplicationInfoList",
  "GET /Nodes/{nodeName}/$/GetApplications/{applicationId} GetDeployedApplicationInfo",
  "GET /Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetCodePackages GetDeployedCodePackageInfoList",
  "POST /Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetCodePackages/$/ContainerApi InvokeContainerApi",
  "GET /Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetCodePackages/$/ContainerLogs GetContainerLogsDeployedOnNode",
  "POST /Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetCodePackages/$/Restart RestartDeployedCodePackage",
  "GET /Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetHealth GetDeployedApplicationHealth",
  "POST /Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetHealth GetDeployedApplicationHealthUsingPolicy",
  "GET /Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetReplicas GetDeployedServiceReplicaInfoList",
  "GET /Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages GetDeployedServicePackageInfoList",
  "GET /Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages/{servicePackageName} GetDeployedServicePackageInfoListByName",
  "GET /Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages/{servicePackageName}/$/GetHealth GetDeployedServicePackageHealth",
  "POST /Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages/{servicePackageName}/$/GetHealth GetDeployedServicePackageHealthUsingPolicy",
  "POST /Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages/{servicePackageName}/$/ReportHealth ReportDeployedServicePackageHealth",
  "GET /Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServiceTypes GetDeployedServiceTypeInfoList",
  "GET /Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServiceTypes/{serviceTypeName} GetDeployedServiceTypeInfoByName",
  "POST /Nodes/{nodeName}/$/GetApplications/{applicationId}/$/ReportHealth ReportDeployedApplicationHealth",
  "GET /Nodes/{nodeName}/$/GetHealth GetNodeHealth",
  "POST /Nodes/{nodeName}/$/GetHealth GetNodeHealthUsingPolicy",
  "GET /Nodes/{nodeName}/$/GetLoadInformation GetNodeLoadInfo",
  "GET /Nodes/{nodeName}/$/GetPartitions/{partitionId}/$/GetReplicas GetDeployedServiceReplicaDetailInfoByPartitionId",
  "POST /Nodes/{nodeName}/$/GetPartitions/{partitionId}/$/GetReplicas/{replicaId}/$/Delete RemoveReplica",
  "GET /Nodes/{nodeName}/$/GetPartitions/{partitionId}/$/GetReplicas/{replicaId}/$/GetDetail GetDeployedServiceReplicaDetailInfo",
  "POST /Nodes/{nodeName}/$/GetPartitions/{partitionId}/$/GetReplicas/{replicaId}/$/Restart RestartReplica",
  "POST /Nodes/{nodeName}/$/RemoveNodeState RemoveNodeState",
  "POST /Nodes/{nodeName}/$/ReportHealth ReportNodeHealth",
  "POST /Nodes/{nodeName}/$/Restart RestartNode",
  "GET /Partitions/{partitionId} GetPartitionInfo",
  "POST /Partitions/{partitionId}/$/Backup BackupPartition",
  "POST /Partitions/{partitionId}/$/DisableBackup DisablePartitionBackup",
  "POST /Partitions/{partitionId}/$/EnableBackup EnablePartitionBackup",
  "GET /Partitions/{partitionId}/$/GetBackupConfigurationInfo GetPartitionBackupConfigurationInfo",
  "GET /Partitions/{partitionId}/$/GetBackupProgress GetPartitionBackupProgress",
  "GET /Partitions/{partitionId}/$/GetBackups GetPartitionBackupList",
  "GET /Partitions/{partitionId}/$/GetHealth GetPartitionHealth",
  "POST /Partitions/{partitionId}/$/GetHealth GetPartitionHealthUsingPolicy",
  "GET /Partitions/{partitionId}/$/GetLoadInformation GetPartitionLoadInformation",
  "GET /Partitions/{partitionId}/$/GetReplicas GetReplicaInfoList",
  "GET /Partitions/{partitionId}/$/GetReplicas/{replicaId} GetReplicaInfo",
  "GET /Partitions/{partitionId}/$/GetReplicas/{replicaId}/$/GetHealth GetReplicaHealth",
  "POST /Partitions/{partitionId}/$/GetReplicas/{replicaId}/$/GetHealth GetReplicaHealthUsingPolicy",
  "POST /Partitions/{partitionId}/$/GetReplicas/{replicaId}/$/ReportHealth ReportReplicaHealth",
  "GET /Partitions/{partitionId}/$/GetRestoreProgress GetPartitionRestoreProgress",
  "GET /Partitions/{partitionId}/$/GetServiceName GetServiceNameInfo",
  "POST /Partitions/{partitionId}/$/Recover RecoverPartition",
  "POST /Partitions/{partitionId}/$/ReportHealth ReportPartitionHealth",
  "POST /Partitions/{partitionId}/$/ResetLoad ResetPartitionLoad",
  "POST /Partitions/{partitionId}/$/Restore RestorePartition",
  "POST /Partitions/{partitionId}/$/ResumeBackup ResumePartitionBackup",
  "POST /Partitions/{partitionId}/$/SuspendBackup SuspendPartitionBackup",
  "POST /Services/$/{serviceId}/$/GetPartitions/$/Recover RecoverServicePartitions",
  "POST /Services/{serviceId}/$/Delete DeleteService",
  "POST /Services/{serviceId}/$/DisableBackup DisableServiceBackup",
  "POST /Services/{serviceId}/$/EnableBackup EnableServiceBackup",
  "GET /Services/{serviceId}/$/GetApplicationName GetApplicationNameInfo",
  "GET /Services/{serviceId}/$/GetBackupConfigurationInfo GetServiceBackupConfigurationInfo",
  "GET /Services/{serviceId}/$/GetBackups GetServiceBackupList",
  "GET /Services/{serviceId}/$/GetDescription GetServiceDescription",
  "GET /Services/{serviceId}/$/GetHealth GetServiceHealth",
  "POST /Services/{serviceId}/$/GetHealth GetServiceHealthUsingPolicy",
  "GET /Services/{serviceId}/$/GetPartitions GetPartitionInfoList",
  "POST /Services/{serviceId}/$/ReportHealth ReportServiceHealth",
  "GET /Services/{serviceId}/$/ResolvePartition ResolveService",
  "POST /Services/{serviceId}/$/ResumeBackup ResumeServiceBackup",
  "POST /Services/{serviceId}/$/SuspendBackup SuspendServiceBackup",
  "POST /Services/{serviceId}/$/Update UpdateService",
  "GET /Tools/Chaos GetChaos",
  "POST /Tools/Chaos/$/Start StartChaos",
  "POST /Tools/Chaos/$/Stop StopChaos",
  "GET /Tools/Chaos/Events GetChaosEvents",
  "GET /Tools/Chaos/Schedule GetChaosSchedule",
  "POST /Tools/Chaos/Schedule PostChaosSchedule",
];

function parseEndpoint(line: string): SdkEndpoint {
  const [method = "", path = "", operationId = ""] = line.split(" ");
  return { method, path, operationId };
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * Exactly one entry per `(METHOD, path)` pair of the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = RAW_ENDPOINTS.map(parseEndpoint);

/** Lookup of {@link SDK_ENDPOINTS} keyed by `operationId`. */
export const SDK_ENDPOINT_BY_OPERATION_ID: ReadonlyMap<string, SdkEndpoint> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);
