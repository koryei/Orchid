/**
 * Zero-dependency TypeScript SDK for the Service Fabric Client APIs
 * (`apisguru-apis-azure.com-servicefabric-6.1.2-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every (METHOD, path) operation of the OpenAPI document, in document order. */
const OPERATIONS = [
  ["POST", "/$/CancelRepairTask", "CancelRepairTask"],
  ["POST", "/$/CreateRepairTask", "CreateRepairTask"],
  ["POST", "/$/DeleteRepairTask", "DeleteRepairTask"],
  ["POST", "/$/ForceApproveRepairTask", "ForceApproveRepairTask"],
  ["GET", "/$/GetAadMetadata", "GetAadMetadata"],
  ["GET", "/$/GetClusterConfiguration", "GetClusterConfiguration"],
  ["GET", "/$/GetClusterConfigurationUpgradeStatus", "GetClusterConfigurationUpgradeStatus"],
  ["GET", "/$/GetClusterHealth", "GetClusterHealth"],
  ["POST", "/$/GetClusterHealth", "GetClusterHealthUsingPolicy"],
  ["GET", "/$/GetClusterHealthChunk", "GetClusterHealthChunk"],
  ["POST", "/$/GetClusterHealthChunk", "GetClusterHealthChunkUsingPolicyAndAdvancedFilters"],
  ["GET", "/$/GetClusterManifest", "GetClusterManifest"],
  ["GET", "/$/GetProvisionedCodeVersions", "GetProvisionedFabricCodeVersionInfoList"],
  ["GET", "/$/GetProvisionedConfigVersions", "GetProvisionedFabricConfigVersionInfoList"],
  ["GET", "/$/GetRepairTaskList", "GetRepairTaskList"],
  ["GET", "/$/GetUpgradeOrchestrationServiceState", "GetUpgradeOrchestrationServiceState"],
  ["GET", "/$/GetUpgradeProgress", "GetClusterUpgradeProgress"],
  ["POST", "/$/InvokeInfrastructureCommand", "InvokeInfrastructureCommand"],
  ["GET", "/$/InvokeInfrastructureQuery", "InvokeInfrastructureQuery"],
  ["POST", "/$/MoveToNextUpgradeDomain", "ResumeClusterUpgrade"],
  ["POST", "/$/Provision", "ProvisionCluster"],
  ["POST", "/$/RecoverAllPartitions", "RecoverAllPartitions"],
  ["POST", "/$/RecoverSystemPartitions", "RecoverSystemPartitions"],
  ["POST", "/$/ReportClusterHealth", "ReportClusterHealth"],
  ["POST", "/$/RollbackUpgrade", "RollbackClusterUpgrade"],
  ["POST", "/$/SetUpgradeOrchestrationServiceState", "SetUpgradeOrchestrationServiceState"],
  ["POST", "/$/StartClusterConfigurationUpgrade", "StartClusterConfigurationUpgrade"],
  ["POST", "/$/Unprovision", "UnprovisionCluster"],
  ["POST", "/$/UpdateRepairExecutionState", "UpdateRepairExecutionState"],
  ["POST", "/$/UpdateRepairTaskHealthPolicy", "UpdateRepairTaskHealthPolicy"],
  ["POST", "/$/UpdateUpgrade", "UpdateClusterUpgrade"],
  ["POST", "/$/Upgrade", "StartClusterUpgrade"],
  ["GET", "/ApplicationTypes", "GetApplicationTypeInfoList"],
  ["POST", "/ApplicationTypes/$/Provision", "ProvisionApplicationType"],
  ["GET", "/ApplicationTypes/{applicationTypeName}", "GetApplicationTypeInfoListByName"],
  ["GET", "/ApplicationTypes/{applicationTypeName}/$/GetApplicationManifest", "GetApplicationManifest"],
  ["GET", "/ApplicationTypes/{applicationTypeName}/$/GetServiceManifest", "GetServiceManifest"],
  ["GET", "/ApplicationTypes/{applicationTypeName}/$/GetServiceTypes", "GetServiceTypeInfoList"],
  ["POST", "/ApplicationTypes/{applicationTypeName}/$/Unprovision", "UnprovisionApplicationType"],
  ["GET", "/Applications", "GetApplicationInfoList"],
  ["POST", "/Applications/$/Create", "CreateApplication"],
  ["GET", "/Applications/{applicationId}", "GetApplicationInfo"],
  ["POST", "/Applications/{applicationId}/$/Delete", "DeleteApplication"],
  ["GET", "/Applications/{applicationId}/$/GetHealth", "GetApplicationHealth"],
  ["POST", "/Applications/{applicationId}/$/GetHealth", "GetApplicationHealthUsingPolicy"],
  ["GET", "/Applications/{applicationId}/$/GetLoadInformation", "GetApplicationLoadInfo"],
  ["GET", "/Applications/{applicationId}/$/GetServices", "GetServiceInfoList"],
  ["POST", "/Applications/{applicationId}/$/GetServices/$/Create", "CreateService"],
  ["POST", "/Applications/{applicationId}/$/GetServices/$/CreateFromTemplate", "CreateServiceFromTemplate"],
  ["GET", "/Applications/{applicationId}/$/GetServices/{serviceId}", "GetServiceInfo"],
  ["GET", "/Applications/{applicationId}/$/GetUpgradeProgress", "GetApplicationUpgrade"],
  ["POST", "/Applications/{applicationId}/$/MoveToNextUpgradeDomain", "ResumeApplicationUpgrade"],
  ["POST", "/Applications/{applicationId}/$/ReportHealth", "ReportApplicationHealth"],
  ["POST", "/Applications/{applicationId}/$/RollbackUpgrade", "RollbackApplicationUpgrade"],
  ["POST", "/Applications/{applicationId}/$/UpdateUpgrade", "UpdateApplicationUpgrade"],
  ["POST", "/Applications/{applicationId}/$/Upgrade", "StartApplicationUpgrade"],
  ["GET", "/ComposeDeployments", "GetComposeDeploymentStatusList"],
  ["PUT", "/ComposeDeployments/$/Create", "CreateComposeDeployment"],
  ["GET", "/ComposeDeployments/{deploymentName}", "GetComposeDeploymentStatus"],
  ["POST", "/ComposeDeployments/{deploymentName}/$/Delete", "RemoveComposeDeployment"],
  ["GET", "/ComposeDeployments/{deploymentName}/$/GetUpgradeProgress", "GetComposeDeploymentUpgradeProgress"],
  ["POST", "/ComposeDeployments/{deploymentName}/$/Upgrade", "StartComposeDeploymentUpgrade"],
  ["GET", "/Faults/", "GetFaultOperationList"],
  ["POST", "/Faults/$/Cancel", "CancelOperation"],
  ["GET", "/Faults/Nodes/{nodeName}/$/GetTransitionProgress", "GetNodeTransitionProgress"],
  ["POST", "/Faults/Nodes/{nodeName}/$/StartTransition/", "StartNodeTransition"],
  [
    "GET",
    "/Faults/Services/{serviceId}/$/GetPartitions/{partitionId}/$/GetDataLossProgress",
    "GetDataLossProgress",
  ],
  [
    "GET",
    "/Faults/Services/{serviceId}/$/GetPartitions/{partitionId}/$/GetQuorumLossProgress",
    "GetQuorumLossProgress",
  ],
  [
    "GET",
    "/Faults/Services/{serviceId}/$/GetPartitions/{partitionId}/$/GetRestartProgress",
    "GetPartitionRestartProgress",
  ],
  ["POST", "/Faults/Services/{serviceId}/$/GetPartitions/{partitionId}/$/StartDataLoss", "StartDataLoss"],
  ["POST", "/Faults/Services/{serviceId}/$/GetPartitions/{partitionId}/$/StartQuorumLoss", "StartQuorumLoss"],
  ["POST", "/Faults/Services/{serviceId}/$/GetPartitions/{partitionId}/$/StartRestart", "StartPartitionRestart"],
  ["GET", "/ImageStore", "GetImageStoreRootContent"],
  ["POST", "/ImageStore/$/CommitUploadSession", "CommitImageStoreUploadSession"],
  ["POST", "/ImageStore/$/Copy", "CopyImageStoreContent"],
  ["DELETE", "/ImageStore/$/DeleteUploadSession", "DeleteImageStoreUploadSession"],
  ["GET", "/ImageStore/$/GetUploadSession", "GetImageStoreUploadSessionById"],
  ["DELETE", "/ImageStore/{contentPath}", "DeleteImageStoreContent"],
  ["GET", "/ImageStore/{contentPath}", "GetImageStoreContent"],
  ["PUT", "/ImageStore/{contentPath}", "UploadFile"],
  ["GET", "/ImageStore/{contentPath}/$/GetUploadSession", "GetImageStoreUploadSessionByPath"],
  ["PUT", "/ImageStore/{contentPath}/$/UploadChunk", "UploadFileChunk"],
  ["POST", "/Names/$/Create", "CreateName"],
  ["DELETE", "/Names/{nameId}", "DeleteName"],
  ["GET", "/Names/{nameId}", "GetNameExistsInfo"],
  ["GET", "/Names/{nameId}/$/GetProperties", "GetPropertyInfoList"],
  ["POST", "/Names/{nameId}/$/GetProperties/$/SubmitBatch", "SubmitPropertyBatch"],
  ["DELETE", "/Names/{nameId}/$/GetProperty", "DeleteProperty"],
  ["GET", "/Names/{nameId}/$/GetProperty", "GetPropertyInfo"],
  ["PUT", "/Names/{nameId}/$/GetProperty", "PutProperty"],
  ["GET", "/Names/{nameId}/$/GetSubNames", "GetSubNameInfoList"],
  ["GET", "/Nodes", "GetNodeInfoList"],
  ["GET", "/Nodes/{nodeName}", "GetNodeInfo"],
  ["POST", "/Nodes/{nodeName}/$/Activate", "EnableNode"],
  ["POST", "/Nodes/{nodeName}/$/Deactivate", "DisableNode"],
  ["POST", "/Nodes/{nodeName}/$/DeployServicePackage", "DeployedServicePackageToNode"],
  ["GET", "/Nodes/{nodeName}/$/GetApplications", "GetDeployedApplicationInfoList"],
  ["GET", "/Nodes/{nodeName}/$/GetApplications/{applicationId}", "GetDeployedApplicationInfo"],
  [
    "GET",
    "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetCodePackages",
    "GetDeployedCodePackageInfoList",
  ],
  [
    "GET",
    "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetCodePackages/$/ContainerLogs",
    "GetContainerLogsDeployedOnNode",
  ],
  [
    "POST",
    "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetCodePackages/$/Restart",
    "RestartDeployedCodePackage",
  ],
  ["GET", "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetHealth", "GetDeployedApplicationHealth"],
  [
    "POST",
    "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetHealth",
    "GetDeployedApplicationHealthUsingPolicy",
  ],
  ["GET", "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetReplicas", "GetDeployedServiceReplicaInfoList"],
  [
    "GET",
    "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages",
    "GetDeployedServicePackageInfoList",
  ],
  [
    "GET",
    "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages/{servicePackageName}",
    "GetDeployedServicePackageInfoListByName",
  ],
  [
    "GET",
    "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages/{servicePackageName}/$/GetHealth",
    "GetDeployedServicePackageHealth",
  ],
  [
    "POST",
    "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages/{servicePackageName}/$/GetHealth",
    "GetDeployedServicePackageHealthUsingPolicy",
  ],
  [
    "POST",
    "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages/{servicePackageName}/$/ReportHealth",
    "ReportDeployedServicePackageHealth",
  ],
  [
    "GET",
    "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServiceTypes",
    "GetDeployedServiceTypeInfoList",
  ],
  [
    "GET",
    "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServiceTypes/{serviceTypeName}",
    "GetDeployedServiceTypeInfoByName",
  ],
  ["POST", "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/ReportHealth", "ReportDeployedApplicationHealth"],
  ["GET", "/Nodes/{nodeName}/$/GetHealth", "GetNodeHealth"],
  ["POST", "/Nodes/{nodeName}/$/GetHealth", "GetNodeHealthUsingPolicy"],
  ["GET", "/Nodes/{nodeName}/$/GetLoadInformation", "GetNodeLoadInfo"],
  [
    "GET",
    "/Nodes/{nodeName}/$/GetPartitions/{partitionId}/$/GetReplicas",
    "GetDeployedServiceReplicaDetailInfoByPartitionId",
  ],
  [
    "POST",
    "/Nodes/{nodeName}/$/GetPartitions/{partitionId}/$/GetReplicas/{replicaId}/$/Delete",
    "RemoveReplica",
  ],
  [
    "GET",
    "/Nodes/{nodeName}/$/GetPartitions/{partitionId}/$/GetReplicas/{replicaId}/$/GetDetail",
    "GetDeployedServiceReplicaDetailInfo",
  ],
  [
    "POST",
    "/Nodes/{nodeName}/$/GetPartitions/{partitionId}/$/GetReplicas/{replicaId}/$/Restart",
    "RestartReplica",
  ],
  ["POST", "/Nodes/{nodeName}/$/RemoveNodeState", "RemoveNodeState"],
  ["POST", "/Nodes/{nodeName}/$/ReportHealth", "ReportNodeHealth"],
  ["POST", "/Nodes/{nodeName}/$/Restart", "RestartNode"],
  ["GET", "/Partitions/{partitionId}", "GetPartitionInfo"],
  ["GET", "/Partitions/{partitionId}/$/GetHealth", "GetPartitionHealth"],
  ["POST", "/Partitions/{partitionId}/$/GetHealth", "GetPartitionHealthUsingPolicy"],
  ["GET", "/Partitions/{partitionId}/$/GetLoadInformation", "GetPartitionLoadInformation"],
  ["GET", "/Partitions/{partitionId}/$/GetReplicas", "GetReplicaInfoList"],
  ["GET", "/Partitions/{partitionId}/$/GetReplicas/{replicaId}", "GetReplicaInfo"],
  ["GET", "/Partitions/{partitionId}/$/GetReplicas/{replicaId}/$/GetHealth", "GetReplicaHealth"],
  ["POST", "/Partitions/{partitionId}/$/GetReplicas/{replicaId}/$/GetHealth", "GetReplicaHealthUsingPolicy"],
  ["POST", "/Partitions/{partitionId}/$/GetReplicas/{replicaId}/$/ReportHealth", "ReportReplicaHealth"],
  ["GET", "/Partitions/{partitionId}/$/GetServiceName", "GetServiceNameInfo"],
  ["POST", "/Partitions/{partitionId}/$/Recover", "RecoverPartition"],
  ["POST", "/Partitions/{partitionId}/$/ReportHealth", "ReportPartitionHealth"],
  ["POST", "/Partitions/{partitionId}/$/ResetLoad", "ResetPartitionLoad"],
  ["POST", "/Services/$/{serviceId}/$/GetPartitions/$/Recover", "RecoverServicePartitions"],
  ["POST", "/Services/{serviceId}/$/Delete", "DeleteService"],
  ["GET", "/Services/{serviceId}/$/GetApplicationName", "GetApplicationNameInfo"],
  ["GET", "/Services/{serviceId}/$/GetDescription", "GetServiceDescription"],
  ["GET", "/Services/{serviceId}/$/GetHealth", "GetServiceHealth"],
  ["POST", "/Services/{serviceId}/$/GetHealth", "GetServiceHealthUsingPolicy"],
  ["GET", "/Services/{serviceId}/$/GetPartitions", "GetPartitionInfoList"],
  ["POST", "/Services/{serviceId}/$/ReportHealth", "ReportServiceHealth"],
  ["GET", "/Services/{serviceId}/$/ResolvePartition", "ResolveService"],
  ["POST", "/Services/{serviceId}/$/Update", "UpdateService"],
  ["GET", "/Tools/Chaos/$/Report", "GetChaosReport"],
  ["POST", "/Tools/Chaos/$/Start", "StartChaos"],
  ["POST", "/Tools/Chaos/$/Stop", "StopChaos"],
] as const;

/** Operation id literal union derived from the OpenAPI document. */
export type OperationId = (typeof OPERATIONS)[number][2];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const BY_OPERATION: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Values substituted into `{placeholder}` path segments. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Per-call options shared by every operation. */
export interface CallOptions {
  /** Values for the `{placeholder}` segments of the operation path. */
  pathParams?: PathParams;
  /** Query-string parameters (array values are joined with commas). */
  query?: Readonly<Record<string, QueryValue | readonly string[]>>;
  /** JSON request body. */
  body?: unknown;
  /** Extra request headers. */
  headers?: Readonly<Record<string, string>>;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Bound callable for one operation. */
export type OperationCall = (options?: CallOptions) => Promise<unknown>;

/** Typed map of every operation id to its bound callable. */
export type OperationMap = { readonly [K in OperationId]: OperationCall };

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

const DEFAULT_BASE_URL = "http://azure.local:19080";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Substitute `{placeholder}` segments. Service Fabric identities contain `/`
 * (hierarchical names) so slashes stay literal, while dot segments,
 * backslashes and control characters are rejected.
 */
function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    const raw = String(value);
    if (
      raw.length === 0 ||
      raw.split("/").some((segment) => segment === "." || segment === "..") ||
      /[\\\u0000-\u001f\u007f]/.test(raw)
    ) {
      throw new Error(`Unsafe path parameter "${name}": ${raw}`);
    }
    return raw
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
  });
}

function applyQuery(url: URL, query: Readonly<Record<string, QueryValue | readonly string[]>>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    url.searchParams.set(key, Array.isArray(value) ? value.join(",") : String(value));
  }
}

/**
 * Typed client for the Service Fabric Client APIs.
 *
 * @example
 * const client = new OrchidClient();
 * const health = await client.request("GetClusterHealth", { query: { "api-version": "6.0" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly operations: OperationMap;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;

    const bound: Record<string, OperationCall> = {};
    for (const [method, path, operationId] of OPERATIONS) {
      bound[operationId] = (callOptions: CallOptions = {}) => this.call(method, path, callOptions);
    }
    this.operations = bound as OperationMap;
  }

  /** Look up an operation by id, or `undefined` when it is not in the document. */
  operation(operationId: string): EndpointSpec | undefined {
    return BY_OPERATION.get(operationId);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: PathParams = {},
    query: Readonly<Record<string, QueryValue | readonly string[]>> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = fillPath(path.startsWith("/") ? path : `/${path}`, pathParams);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    applyQuery(url, query);
    return url;
  }

  /** Invoke an operation by its OpenAPI operation id. */
  async request<T = unknown>(operationId: OperationId, options: CallOptions = {}): Promise<T> {
    const endpoint = BY_OPERATION.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.call<T>(endpoint.method, endpoint.path, options);
  }

  /** Invoke an arbitrary (METHOD, path) pair of the document. */
  async call<T = unknown>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.pathParams ?? {}, options.query ?? {});
    const verb = method.toUpperCase();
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method: verb, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${verb} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${verb} ${path}`);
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
