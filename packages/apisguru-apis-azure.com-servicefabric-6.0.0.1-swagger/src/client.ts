/**
 * Zero-dependency TypeScript SDK for the Service Fabric Client APIs
 * (`apisguru-apis-azure.com-servicefabric-6.0.0.1-swagger`).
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
  { method: "POST", path: "/$/CancelRepairTask", operationId: "CancelRepairTask" },
  { method: "POST", path: "/$/CreateRepairTask", operationId: "CreateRepairTask" },
  { method: "POST", path: "/$/DeleteRepairTask", operationId: "DeleteRepairTask" },
  { method: "POST", path: "/$/ForceApproveRepairTask", operationId: "ForceApproveRepairTask" },
  { method: "GET", path: "/$/GetAadMetadata", operationId: "GetAadMetadata" },
  { method: "GET", path: "/$/GetClusterConfiguration", operationId: "GetClusterConfiguration" },
  {
    method: "GET",
    path: "/$/GetClusterConfigurationUpgradeStatus",
    operationId: "GetClusterConfigurationUpgradeStatus",
  },
  { method: "GET", path: "/$/GetClusterHealth", operationId: "GetClusterHealth" },
  { method: "POST", path: "/$/GetClusterHealth", operationId: "GetClusterHealthUsingPolicy" },
  { method: "GET", path: "/$/GetClusterHealthChunk", operationId: "GetClusterHealthChunk" },
  {
    method: "POST",
    path: "/$/GetClusterHealthChunk",
    operationId: "GetClusterHealthChunkUsingPolicyAndAdvancedFilters",
  },
  { method: "GET", path: "/$/GetClusterManifest", operationId: "GetClusterManifest" },
  {
    method: "GET",
    path: "/$/GetProvisionedCodeVersions",
    operationId: "GetProvisionedFabricCodeVersionInfoList",
  },
  {
    method: "GET",
    path: "/$/GetProvisionedConfigVersions",
    operationId: "GetProvisionedFabricConfigVersionInfoList",
  },
  { method: "GET", path: "/$/GetRepairTaskList", operationId: "GetRepairTaskList" },
  { method: "GET", path: "/$/GetUpgradeProgress", operationId: "GetClusterUpgradeProgress" },
  {
    method: "POST",
    path: "/$/InvokeInfrastructureCommand",
    operationId: "InvokeInfrastructureCommand",
  },
  { method: "GET", path: "/$/InvokeInfrastructureQuery", operationId: "InvokeInfrastructureQuery" },
  { method: "POST", path: "/$/MoveToNextUpgradeDomain", operationId: "ResumeClusterUpgrade" },
  { method: "POST", path: "/$/Provision", operationId: "ProvisionCluster" },
  { method: "POST", path: "/$/RecoverAllPartitions", operationId: "RecoverAllPartitions" },
  { method: "POST", path: "/$/RecoverSystemPartitions", operationId: "RecoverSystemPartitions" },
  { method: "POST", path: "/$/ReportClusterHealth", operationId: "ReportClusterHealth" },
  { method: "POST", path: "/$/RollbackUpgrade", operationId: "RollbackClusterUpgrade" },
  {
    method: "POST",
    path: "/$/StartClusterConfigurationUpgrade",
    operationId: "StartClusterConfigurationUpgrade",
  },
  { method: "POST", path: "/$/Unprovision", operationId: "UnprovisionCluster" },
  {
    method: "POST",
    path: "/$/UpdateRepairExecutionState",
    operationId: "UpdateRepairExecutionState",
  },
  {
    method: "POST",
    path: "/$/UpdateRepairTaskHealthPolicy",
    operationId: "UpdateRepairTaskHealthPolicy",
  },
  { method: "POST", path: "/$/UpdateUpgrade", operationId: "UpdateClusterUpgrade" },
  { method: "POST", path: "/$/Upgrade", operationId: "StartClusterUpgrade" },
  { method: "GET", path: "/ApplicationTypes", operationId: "GetApplicationTypeInfoList" },
  {
    method: "POST",
    path: "/ApplicationTypes/$/Provision",
    operationId: "ProvisionApplicationType",
  },
  {
    method: "GET",
    path: "/ApplicationTypes/{applicationTypeName}",
    operationId: "GetApplicationTypeInfoListByName",
  },
  {
    method: "GET",
    path: "/ApplicationTypes/{applicationTypeName}/$/GetApplicationManifest",
    operationId: "GetApplicationManifest",
  },
  {
    method: "GET",
    path: "/ApplicationTypes/{applicationTypeName}/$/GetServiceManifest",
    operationId: "GetServiceManifest",
  },
  {
    method: "GET",
    path: "/ApplicationTypes/{applicationTypeName}/$/GetServiceTypes",
    operationId: "GetServiceTypeInfoList",
  },
  {
    method: "POST",
    path: "/ApplicationTypes/{applicationTypeName}/$/Unprovision",
    operationId: "UnprovisionApplicationType",
  },
  { method: "GET", path: "/Applications", operationId: "GetApplicationInfoList" },
  { method: "POST", path: "/Applications/$/Create", operationId: "CreateApplication" },
  { method: "GET", path: "/Applications/{applicationId}", operationId: "GetApplicationInfo" },
  {
    method: "POST",
    path: "/Applications/{applicationId}/$/Delete",
    operationId: "DeleteApplication",
  },
  {
    method: "GET",
    path: "/Applications/{applicationId}/$/GetHealth",
    operationId: "GetApplicationHealth",
  },
  {
    method: "POST",
    path: "/Applications/{applicationId}/$/GetHealth",
    operationId: "GetApplicationHealthUsingPolicy",
  },
  {
    method: "GET",
    path: "/Applications/{applicationId}/$/GetLoadInformation",
    operationId: "GetApplicationLoadInfo",
  },
  {
    method: "GET",
    path: "/Applications/{applicationId}/$/GetServices",
    operationId: "GetServiceInfoList",
  },
  {
    method: "POST",
    path: "/Applications/{applicationId}/$/GetServices/$/Create",
    operationId: "CreateService",
  },
  {
    method: "POST",
    path: "/Applications/{applicationId}/$/GetServices/$/CreateFromTemplate",
    operationId: "CreateServiceFromTemplate",
  },
  {
    method: "GET",
    path: "/Applications/{applicationId}/$/GetServices/{serviceId}",
    operationId: "GetServiceInfo",
  },
  {
    method: "GET",
    path: "/Applications/{applicationId}/$/GetUpgradeProgress",
    operationId: "GetApplicationUpgrade",
  },
  {
    method: "POST",
    path: "/Applications/{applicationId}/$/MoveToNextUpgradeDomain",
    operationId: "ResumeApplicationUpgrade",
  },
  {
    method: "POST",
    path: "/Applications/{applicationId}/$/ReportHealth",
    operationId: "ReportApplicationHealth",
  },
  {
    method: "POST",
    path: "/Applications/{applicationId}/$/RollbackUpgrade",
    operationId: "RollbackApplicationUpgrade",
  },
  {
    method: "POST",
    path: "/Applications/{applicationId}/$/UpdateUpgrade",
    operationId: "UpdateApplicationUpgrade",
  },
  {
    method: "POST",
    path: "/Applications/{applicationId}/$/Upgrade",
    operationId: "StartApplicationUpgrade",
  },
  { method: "GET", path: "/ComposeDeployments", operationId: "GetComposeDeploymentStatusList" },
  {
    method: "PUT",
    path: "/ComposeDeployments/$/Create",
    operationId: "CreateComposeDeployment",
  },
  {
    method: "GET",
    path: "/ComposeDeployments/{deploymentName}",
    operationId: "GetComposeDeploymentStatus",
  },
  {
    method: "POST",
    path: "/ComposeDeployments/{deploymentName}/$/Delete",
    operationId: "RemoveComposeDeployment",
  },
  {
    method: "GET",
    path: "/ComposeDeployments/{deploymentName}/$/GetUpgradeProgress",
    operationId: "GetComposeDeploymentUpgradeProgress",
  },
  {
    method: "POST",
    path: "/ComposeDeployments/{deploymentName}/$/Upgrade",
    operationId: "StartComposeDeploymentUpgrade",
  },
  { method: "GET", path: "/Faults/", operationId: "GetFaultOperationList" },
  { method: "POST", path: "/Faults/$/Cancel", operationId: "CancelOperation" },
  {
    method: "GET",
    path: "/Faults/Nodes/{nodeName}/$/GetTransitionProgress",
    operationId: "GetNodeTransitionProgress",
  },
  {
    method: "POST",
    path: "/Faults/Nodes/{nodeName}/$/StartTransition/",
    operationId: "StartNodeTransition",
  },
  {
    method: "GET",
    path: "/Faults/Services/{serviceId}/$/GetPartitions/{partitionId}/$/GetDataLossProgress",
    operationId: "GetDataLossProgress",
  },
  {
    method: "GET",
    path: "/Faults/Services/{serviceId}/$/GetPartitions/{partitionId}/$/GetQuorumLossProgress",
    operationId: "GetQuorumLossProgress",
  },
  {
    method: "GET",
    path: "/Faults/Services/{serviceId}/$/GetPartitions/{partitionId}/$/GetRestartProgress",
    operationId: "GetPartitionRestartProgress",
  },
  {
    method: "POST",
    path: "/Faults/Services/{serviceId}/$/GetPartitions/{partitionId}/$/StartDataLoss",
    operationId: "StartDataLoss",
  },
  {
    method: "POST",
    path: "/Faults/Services/{serviceId}/$/GetPartitions/{partitionId}/$/StartQuorumLoss",
    operationId: "StartQuorumLoss",
  },
  {
    method: "POST",
    path: "/Faults/Services/{serviceId}/$/GetPartitions/{partitionId}/$/StartRestart",
    operationId: "StartPartitionRestart",
  },
  { method: "GET", path: "/ImageStore", operationId: "GetImageStoreRootContent" },
  { method: "POST", path: "/ImageStore/$/Copy", operationId: "CopyImageStoreContent" },
  {
    method: "DELETE",
    path: "/ImageStore/{contentPath}",
    operationId: "DeleteImageStoreContent",
  },
  { method: "GET", path: "/ImageStore/{contentPath}", operationId: "GetImageStoreContent" },
  { method: "PUT", path: "/ImageStore/{contentPath}", operationId: "UploadFile" },
  { method: "POST", path: "/Names/$/Create", operationId: "CreateName" },
  { method: "DELETE", path: "/Names/{nameId}", operationId: "DeleteName" },
  { method: "GET", path: "/Names/{nameId}", operationId: "GetNameExistsInfo" },
  {
    method: "GET",
    path: "/Names/{nameId}/$/GetProperties",
    operationId: "GetPropertyInfoList",
  },
  {
    method: "POST",
    path: "/Names/{nameId}/$/GetProperties/$/SubmitBatch",
    operationId: "SubmitPropertyBatch",
  },
  { method: "DELETE", path: "/Names/{nameId}/$/GetProperty", operationId: "DeleteProperty" },
  { method: "GET", path: "/Names/{nameId}/$/GetProperty", operationId: "GetPropertyInfo" },
  { method: "PUT", path: "/Names/{nameId}/$/GetProperty", operationId: "PutProperty" },
  { method: "GET", path: "/Names/{nameId}/$/GetSubNames", operationId: "GetSubNameInfoList" },
  { method: "GET", path: "/Nodes", operationId: "GetNodeInfoList" },
  { method: "GET", path: "/Nodes/{nodeName}", operationId: "GetNodeInfo" },
  { method: "POST", path: "/Nodes/{nodeName}/$/Activate", operationId: "EnableNode" },
  { method: "POST", path: "/Nodes/{nodeName}/$/Deactivate", operationId: "DisableNode" },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/DeployServicePackage",
    operationId: "DeployedServicePackageToNode",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications",
    operationId: "GetDeployedApplicationInfoList",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}",
    operationId: "GetDeployedApplicationInfo",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetCodePackages",
    operationId: "GetDeployedCodePackageInfoList",
  },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetCodePackages/$/Restart",
    operationId: "RestartDeployedCodePackage",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetHealth",
    operationId: "GetDeployedApplicationHealth",
  },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetHealth",
    operationId: "GetDeployedApplicationHealthUsingPolicy",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetReplicas",
    operationId: "GetDeployedServiceReplicaInfoList",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages",
    operationId: "GetDeployedServicePackageInfoList",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages/{servicePackageName}",
    operationId: "GetDeployedServicePackageInfoListByName",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages/{servicePackageName}/$/GetHealth",
    operationId: "GetDeployedServicePackageHealth",
  },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages/{servicePackageName}/$/GetHealth",
    operationId: "GetDeployedServicePackageHealthUsingPolicy",
  },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServicePackages/{servicePackageName}/$/ReportHealth",
    operationId: "ReportDeployedServicePackageHealth",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServiceTypes",
    operationId: "GetDeployedServiceTypeInfoList",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/GetServiceTypes/{serviceTypeName}",
    operationId: "GetDeployedServiceTypeInfoByName",
  },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/GetApplications/{applicationId}/$/ReportHealth",
    operationId: "ReportDeployedApplicationHealth",
  },
  { method: "GET", path: "/Nodes/{nodeName}/$/GetHealth", operationId: "GetNodeHealth" },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/GetHealth",
    operationId: "GetNodeHealthUsingPolicy",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetLoadInformation",
    operationId: "GetNodeLoadInfo",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetPartitions/{partitionId}/$/GetReplicas",
    operationId: "GetDeployedServiceReplicaDetailInfoByPartitionId",
  },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/GetPartitions/{partitionId}/$/GetReplicas/{replicaId}/$/Delete",
    operationId: "RemoveReplica",
  },
  {
    method: "GET",
    path: "/Nodes/{nodeName}/$/GetPartitions/{partitionId}/$/GetReplicas/{replicaId}/$/GetDetail",
    operationId: "GetDeployedServiceReplicaDetailInfo",
  },
  {
    method: "POST",
    path: "/Nodes/{nodeName}/$/GetPartitions/{partitionId}/$/GetReplicas/{replicaId}/$/Restart",
    operationId: "RestartReplica",
  },
  { method: "POST", path: "/Nodes/{nodeName}/$/RemoveNodeState", operationId: "RemoveNodeState" },
  { method: "POST", path: "/Nodes/{nodeName}/$/ReportHealth", operationId: "ReportNodeHealth" },
  { method: "POST", path: "/Nodes/{nodeName}/$/Restart", operationId: "RestartNode" },
  { method: "GET", path: "/Partitions/{partitionId}", operationId: "GetPartitionInfo" },
  {
    method: "GET",
    path: "/Partitions/{partitionId}/$/GetHealth",
    operationId: "GetPartitionHealth",
  },
  {
    method: "POST",
    path: "/Partitions/{partitionId}/$/GetHealth",
    operationId: "GetPartitionHealthUsingPolicy",
  },
  {
    method: "GET",
    path: "/Partitions/{partitionId}/$/GetLoadInformation",
    operationId: "GetPartitionLoadInformation",
  },
  {
    method: "GET",
    path: "/Partitions/{partitionId}/$/GetReplicas",
    operationId: "GetReplicaInfoList",
  },
  {
    method: "GET",
    path: "/Partitions/{partitionId}/$/GetReplicas/{replicaId}",
    operationId: "GetReplicaInfo",
  },
  {
    method: "GET",
    path: "/Partitions/{partitionId}/$/GetReplicas/{replicaId}/$/GetHealth",
    operationId: "GetReplicaHealth",
  },
  {
    method: "POST",
    path: "/Partitions/{partitionId}/$/GetReplicas/{replicaId}/$/GetHealth",
    operationId: "GetReplicaHealthUsingPolicy",
  },
  {
    method: "POST",
    path: "/Partitions/{partitionId}/$/GetReplicas/{replicaId}/$/ReportHealth",
    operationId: "ReportReplicaHealth",
  },
  {
    method: "GET",
    path: "/Partitions/{partitionId}/$/GetServiceName",
    operationId: "GetServiceNameInfo",
  },
  { method: "POST", path: "/Partitions/{partitionId}/$/Recover", operationId: "RecoverPartition" },
  {
    method: "POST",
    path: "/Partitions/{partitionId}/$/ReportHealth",
    operationId: "ReportPartitionHealth",
  },
  {
    method: "POST",
    path: "/Partitions/{partitionId}/$/ResetLoad",
    operationId: "ResetPartitionLoad",
  },
  {
    method: "POST",
    path: "/Services/$/{serviceId}/$/GetPartitions/$/Recover",
    operationId: "RecoverServicePartitions",
  },
  { method: "POST", path: "/Services/{serviceId}/$/Delete", operationId: "DeleteService" },
  {
    method: "GET",
    path: "/Services/{serviceId}/$/GetApplicationName",
    operationId: "GetApplicationNameInfo",
  },
  {
    method: "GET",
    path: "/Services/{serviceId}/$/GetDescription",
    operationId: "GetServiceDescription",
  },
  { method: "GET", path: "/Services/{serviceId}/$/GetHealth", operationId: "GetServiceHealth" },
  {
    method: "POST",
    path: "/Services/{serviceId}/$/GetHealth",
    operationId: "GetServiceHealthUsingPolicy",
  },
  {
    method: "GET",
    path: "/Services/{serviceId}/$/GetPartitions",
    operationId: "GetPartitionInfoList",
  },
  {
    method: "POST",
    path: "/Services/{serviceId}/$/ReportHealth",
    operationId: "ReportServiceHealth",
  },
  {
    method: "GET",
    path: "/Services/{serviceId}/$/ResolvePartition",
    operationId: "ResolveService",
  },
  { method: "POST", path: "/Services/{serviceId}/$/Update", operationId: "UpdateService" },
  { method: "GET", path: "/Tools/Chaos/$/Report", operationId: "GetChaosReport" },
  { method: "POST", path: "/Tools/Chaos/$/Start", operationId: "StartChaos" },
  { method: "POST", path: "/Tools/Chaos/$/Stop", operationId: "StopChaos" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON value accepted as a request body. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A map of path template placeholders to their concrete values. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Parameters accepted by every generated operation method. */
export interface OperationParams {
  /** Values substituted into `{placeholder}` segments of the path. */
  pathParams?: PathParams;
  /** Query-string parameters, omitted when `undefined`/`null`/empty. */
  query?: Readonly<Record<string, QueryValue>>;
  /** JSON request body. */
  body?: JsonValue;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token sent in the `Authorization` header. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "http://localhost:19080";
const DEFAULT_API_VERSION = "6.0";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SKIP_ENCODING = new Set<string>([
  "applicationId",
  "deploymentName",
  "nameId",
  "nodeName",
  "partitionId",
  "replicaId",
  "serviceId",
  "servicePackageName",
  "serviceTypeName",
]);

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

function fillPath(template: string, params: PathParams | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, rawKey: string) => {
    const key = rawKey;
    const value = params?.[key];
    if (value === undefined || value === null || String(value).length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    const text = String(value);
    if (/[\r\n]/.test(text)) {
      throw new Error(`Invalid CRLF sequence in path parameter: ${key}`);
    }
    return SKIP_ENCODING.has(key) && !text.includes("..")
      ? text.replace(/[?#]/g, encodeURIComponent)
      : encodeURIComponent(text);
  });
}

/**
 * Typed client for the Service Fabric Client APIs.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "http://localhost:19080" });
 * const nodes = await client.invoke("GET", "/Nodes", { query: { "api-version": "6.0" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Execute any operation of the OpenAPI document by HTTP method and path.
   *
   * `api-version=6.0` is added automatically when the caller does not set it.
   */
  async invoke(
    method: string,
    path: string,
    params: OperationParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    const resolved = fillPath(path, params.pathParams);
    const query: Record<string, QueryValue> = { ...(params.query ?? {}) };
    if (query["api-version"] === undefined) {
      query["api-version"] = DEFAULT_API_VERSION;
    }
    return this.request(method.toUpperCase(), resolved, query, params.body, options);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonValue | undefined,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(path, query);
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
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          ...(payload === undefined ? {} : { body: payload }),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${path}`);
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
