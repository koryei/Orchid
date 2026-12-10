/**
 * Zero-dependency TypeScript SDK for the Azure Data Factory management API
 * (`2017-09-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/* Resource paths, kept as constants so the manifest and the methods cannot drift. */
const OPERATIONS = "/providers/Microsoft.DataFactory/operations";
const FACTORIES_SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.DataFactory/factories";
const CONFIGURE_REPO =
  "/subscriptions/{subscriptionId}/providers/Microsoft.DataFactory/locations/{locationId}/configureFactoryRepo";
const FACTORIES_RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories";
const FACTORY = `${FACTORIES_RG}/{factoryName}`;
const CANCEL_RUN = `${FACTORY}/cancelpipelinerun/{runId}`;
const DATASETS = `${FACTORY}/datasets`;
const DATASET = `${DATASETS}/{datasetName}`;
const INTEGRATION_RUNTIMES = `${FACTORY}/integrationRuntimes`;
const INTEGRATION_RUNTIME = `${INTEGRATION_RUNTIMES}/{integrationRuntimeName}`;
const IR_CONNECTION_INFO = `${INTEGRATION_RUNTIME}/getConnectionInfo`;
const IR_STATUS = `${INTEGRATION_RUNTIME}/getStatus`;
const IR_AUTH_KEYS = `${INTEGRATION_RUNTIME}/listAuthKeys`;
const IR_MONITORING = `${INTEGRATION_RUNTIME}/monitoringData`;
const IR_NODE = `${INTEGRATION_RUNTIME}/nodes/{nodeName}`;
const IR_NODE_IP = `${IR_NODE}/ipAddress`;
const IR_REGENERATE_KEY = `${INTEGRATION_RUNTIME}/regenerateAuthKey`;
const IR_REMOVE_NODE = `${INTEGRATION_RUNTIME}/removeNode`;
const IR_START = `${INTEGRATION_RUNTIME}/start`;
const IR_STOP = `${INTEGRATION_RUNTIME}/stop`;
const IR_SYNC = `${INTEGRATION_RUNTIME}/syncCredentials`;
const IR_UPGRADE = `${INTEGRATION_RUNTIME}/upgrade`;
const LINKED_SERVICES = `${FACTORY}/linkedservices`;
const LINKED_SERVICE = `${LINKED_SERVICES}/{linkedServiceName}`;
const PIPELINE_RUNS = `${FACTORY}/pipelineruns`;
const PIPELINE_RUN = `${PIPELINE_RUNS}/{runId}`;
const ACTIVITY_RUNS = `${PIPELINE_RUN}/activityruns`;
const PIPELINES = `${FACTORY}/pipelines`;
const PIPELINE = `${PIPELINES}/{pipelineName}`;
const PIPELINE_CREATE_RUN = `${PIPELINE}/createRun`;
const TRIGGERS = `${FACTORY}/triggers`;
const TRIGGER = `${TRIGGERS}/{triggerName}`;
const TRIGGER_START = `${TRIGGER}/start`;
const TRIGGER_STOP = `${TRIGGER}/stop`;
const TRIGGER_RUNS = `${TRIGGER}/triggerruns`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS, operationId: "Operations_List" },
  { method: "GET", path: FACTORIES_SUB, operationId: "Factories_List" },
  { method: "POST", path: CONFIGURE_REPO, operationId: "Factories_ConfigureFactoryRepo" },
  { method: "GET", path: FACTORIES_RG, operationId: "Factories_ListByResourceGroup" },
  { method: "DELETE", path: FACTORY, operationId: "Factories_Delete" },
  { method: "GET", path: FACTORY, operationId: "Factories_Get" },
  { method: "PATCH", path: FACTORY, operationId: "Factories_Update" },
  { method: "PUT", path: FACTORY, operationId: "Factories_CreateOrUpdate" },
  { method: "POST", path: CANCEL_RUN, operationId: "Factories_CancelPipelineRun" },
  { method: "GET", path: DATASETS, operationId: "Datasets_ListByFactory" },
  { method: "DELETE", path: DATASET, operationId: "Datasets_Delete" },
  { method: "GET", path: DATASET, operationId: "Datasets_Get" },
  { method: "PUT", path: DATASET, operationId: "Datasets_CreateOrUpdate" },
  { method: "GET", path: INTEGRATION_RUNTIMES, operationId: "IntegrationRuntimes_ListByFactory" },
  { method: "DELETE", path: INTEGRATION_RUNTIME, operationId: "IntegrationRuntimes_Delete" },
  { method: "GET", path: INTEGRATION_RUNTIME, operationId: "IntegrationRuntimes_Get" },
  { method: "PATCH", path: INTEGRATION_RUNTIME, operationId: "IntegrationRuntimes_Update" },
  { method: "PUT", path: INTEGRATION_RUNTIME, operationId: "IntegrationRuntimes_CreateOrUpdate" },
  { method: "POST", path: IR_CONNECTION_INFO, operationId: "IntegrationRuntimes_GetConnectionInfo" },
  { method: "POST", path: IR_STATUS, operationId: "IntegrationRuntimes_GetStatus" },
  { method: "POST", path: IR_AUTH_KEYS, operationId: "IntegrationRuntimes_ListAuthKeys" },
  { method: "POST", path: IR_MONITORING, operationId: "IntegrationRuntimes_GetMonitoringData" },
  { method: "DELETE", path: IR_NODE, operationId: "IntegrationRuntimeNodes_Delete" },
  { method: "PATCH", path: IR_NODE, operationId: "IntegrationRuntimeNodes_Update" },
  { method: "POST", path: IR_NODE_IP, operationId: "IntegrationRuntimeNodes_GetIpAddress" },
  { method: "POST", path: IR_REGENERATE_KEY, operationId: "IntegrationRuntimes_RegenerateAuthKey" },
  { method: "POST", path: IR_REMOVE_NODE, operationId: "IntegrationRuntimes_RemoveNode" },
  { method: "POST", path: IR_START, operationId: "IntegrationRuntimes_Start" },
  { method: "POST", path: IR_STOP, operationId: "IntegrationRuntimes_Stop" },
  { method: "POST", path: IR_SYNC, operationId: "IntegrationRuntimes_SyncCredentials" },
  { method: "POST", path: IR_UPGRADE, operationId: "IntegrationRuntimes_Upgrade" },
  { method: "GET", path: LINKED_SERVICES, operationId: "LinkedServices_ListByFactory" },
  { method: "DELETE", path: LINKED_SERVICE, operationId: "LinkedServices_Delete" },
  { method: "GET", path: LINKED_SERVICE, operationId: "LinkedServices_Get" },
  { method: "PUT", path: LINKED_SERVICE, operationId: "LinkedServices_CreateOrUpdate" },
  { method: "POST", path: PIPELINE_RUNS, operationId: "PipelineRuns_QueryByFactory" },
  { method: "GET", path: PIPELINE_RUN, operationId: "PipelineRuns_Get" },
  { method: "GET", path: ACTIVITY_RUNS, operationId: "ActivityRuns_ListByPipelineRun" },
  { method: "GET", path: PIPELINES, operationId: "Pipelines_ListByFactory" },
  { method: "DELETE", path: PIPELINE, operationId: "Pipelines_Delete" },
  { method: "GET", path: PIPELINE, operationId: "Pipelines_Get" },
  { method: "PUT", path: PIPELINE, operationId: "Pipelines_CreateOrUpdate" },
  { method: "POST", path: PIPELINE_CREATE_RUN, operationId: "Pipelines_CreateRun" },
  { method: "GET", path: TRIGGERS, operationId: "Triggers_ListByFactory" },
  { method: "DELETE", path: TRIGGER, operationId: "Triggers_Delete" },
  { method: "GET", path: TRIGGER, operationId: "Triggers_Get" },
  { method: "PUT", path: TRIGGER, operationId: "Triggers_CreateOrUpdate" },
  { method: "POST", path: TRIGGER_START, operationId: "Triggers_Start" },
  { method: "POST", path: TRIGGER_STOP, operationId: "Triggers_Stop" },
  { method: "GET", path: TRIGGER_RUNS, operationId: "Triggers_ListRuns" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object returned by the service. */
export type JsonObject = Record<string, unknown>;

/** Error payload returned by the Data Factory service. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly ErrorResponse[];
}

/* ------------------------------------------------------------------ */
/* Factory resources                                                   */
/* ------------------------------------------------------------------ */

/** VSTS (Azure Repos) configuration of a factory. */
export interface FactoryVSTSConfiguration {
  readonly accountName?: string;
  readonly collaborationBranch?: string;
  readonly lastCommitId?: string;
  readonly projectName?: string;
  readonly repositoryName?: string;
  readonly rootFolder?: string;
  readonly tenantId?: string;
}

/** Factory resource properties. */
export interface FactoryProperties {
  readonly createTime?: string;
  readonly provisioningState?: string;
  readonly version?: string;
  readonly vstsConfiguration?: FactoryVSTSConfiguration;
}

/** Managed identity of a factory. */
export interface FactoryIdentity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned";
}

/** Azure Data Factory top-level resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Factory resource. */
export interface Factory extends Resource {
  readonly properties?: FactoryProperties;
  readonly identity?: FactoryIdentity;
}

/** A list of factory resources. */
export interface FactoryListResponse {
  readonly value: readonly Factory[];
  readonly nextLink?: string;
}

/** Parameters for updating a factory resource. */
export interface FactoryUpdateParameters {
  readonly identity?: FactoryIdentity;
  readonly tags?: Record<string, string>;
}

/** Factory's VSTS repo information. */
export interface FactoryRepoUpdate {
  readonly factoryResourceId?: string;
  readonly resourceGroupName?: string;
  readonly vstsConfiguration?: FactoryVSTSConfiguration;
}

/* ------------------------------------------------------------------ */
/* Operations                                                          */
/* ------------------------------------------------------------------ */

/** Azure Data Factory API operation definition. */
export interface Operation {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: JsonObject;
  readonly properties?: JsonObject;
}

/** A list of operations that can be performed by the Data Factory service. */
export interface OperationListResponse {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/* ------------------------------------------------------------------ */
/* Nested resources                                                    */
/* ------------------------------------------------------------------ */

/** Azure Data Factory nested resource, which belongs to a factory. */
export interface SubResource {
  readonly etag?: string;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Dataset resource type. */
export interface DatasetResource extends SubResource {
  readonly properties: JsonObject;
}

/** A list of dataset resources. */
export interface DatasetListResponse {
  readonly value: readonly DatasetResource[];
  readonly nextLink?: string;
}

/** Integration runtime resource type. */
export interface IntegrationRuntimeResource extends SubResource {
  readonly properties: JsonObject;
}

/** A list of integration runtime resources. */
export interface IntegrationRuntimeListResponse {
  readonly value: readonly IntegrationRuntimeResource[];
  readonly nextLink?: string;
}

/** Integration runtime status response. */
export interface IntegrationRuntimeStatusResponse {
  readonly name?: string;
  readonly properties: JsonObject;
}

/** Connection information for encrypting on-premises credentials. */
export interface IntegrationRuntimeConnectionInfo {
  readonly hostServiceUri?: string;
  readonly identityCertThumbprint?: string;
  readonly isIdentityCertExprired?: boolean;
  readonly publicKey?: string;
  readonly serviceToken?: string;
  readonly version?: string;
}

/** The integration runtime authentication keys. */
export interface IntegrationRuntimeAuthKeys {
  readonly authKey1?: string;
  readonly authKey2?: string;
}

/** Monitoring data of one integration runtime node. */
export interface IntegrationRuntimeNodeMonitoringData {
  readonly availableMemoryInMB?: number;
  readonly concurrentJobsLimit?: number;
  readonly concurrentJobsRunning?: number;
  readonly cpuUtilization?: number;
  readonly maxConcurrentJobs?: number;
  readonly nodeName?: string;
  readonly receivedBytes?: number;
  readonly sentBytes?: number;
}

/** Get monitoring data response. */
export interface IntegrationRuntimeMonitoringData {
  readonly name?: string;
  readonly nodes?: readonly IntegrationRuntimeNodeMonitoringData[];
}

/** Properties of a self-hosted integration runtime node. */
export interface SelfHostedIntegrationRuntimeNode {
  readonly capabilities?: Record<string, string>;
  readonly concurrentJobsLimit?: number;
  readonly expiryTime?: string;
  readonly hostServiceUri?: string;
  readonly isActiveDispatcher?: boolean;
  readonly lastConnectTime?: string;
  readonly lastEndUpdateTime?: string;
  readonly lastStartTime?: string;
  readonly lastStartUpdateTime?: string;
  readonly lastStopTime?: string;
  readonly lastUpdateResult?: "Succeed" | "Fail";
  readonly machineName?: string;
  readonly maxConcurrentJobs?: number;
  readonly nodeName?: string;
  readonly registerTime?: string;
  readonly status?:
    | "NeedRegistration"
    | "Online"
    | "Limited"
    | "Offline"
    | "Upgrading"
    | "Initializing"
    | "InitializeFailed";
  readonly version?: string;
  readonly versionStatus?: string;
}

/** The IP address of a self-hosted integration runtime node. */
export interface IntegrationRuntimeNodeIpAddress {
  readonly ipAddress?: string;
}

/** Update integration runtime node request. */
export interface UpdateIntegrationRuntimeNodeRequest {
  readonly concurrentJobsLimit?: number;
}

/** Update integration runtime request. */
export interface UpdateIntegrationRuntimeRequest {
  readonly autoUpdate?: "On" | "Off";
  readonly updateDelayOffset?: string;
}

/** Parameters to regenerate the authentication key. */
export interface IntegrationRuntimeRegenerateKeyParameters {
  readonly keyName?: "authKey1" | "authKey2";
}

/** Request to remove a node from an integration runtime. */
export interface IntegrationRuntimeRemoveNodeRequest {
  readonly nodeName?: string;
}

/** Linked service resource type. */
export interface LinkedServiceResource extends SubResource {
  readonly properties: JsonObject;
}

/** A list of linked service resources. */
export interface LinkedServiceListResponse {
  readonly value: readonly LinkedServiceResource[];
  readonly nextLink?: string;
}

/** Pipeline resource type. */
export interface PipelineResource extends SubResource {
  readonly properties: JsonObject;
}

/** A list of pipeline resources. */
export interface PipelineListResponse {
  readonly value: readonly PipelineResource[];
  readonly nextLink?: string;
}

/** Trigger resource type. */
export interface TriggerResource extends SubResource {
  readonly properties: JsonObject;
}

/** A list of trigger resources. */
export interface TriggerListResponse {
  readonly value: readonly TriggerResource[];
  readonly nextLink?: string;
}

/** An object mapping parameter names to argument values. */
export type ParameterValueSpecification = JsonObject;

/** Response body with a run identifier. */
export interface CreateRunResponse {
  readonly runId: string;
}

/* ------------------------------------------------------------------ */
/* Pipeline and activity runs                                          */
/* ------------------------------------------------------------------ */

/** Provides entity name and id that started the pipeline run. */
export interface PipelineRunInvokedBy {
  readonly id?: string;
  readonly name?: string;
}

/** Information about a pipeline run. */
export interface PipelineRun {
  readonly durationInMs?: number;
  readonly invokedBy?: PipelineRunInvokedBy;
  readonly lastUpdated?: string;
  readonly message?: string;
  readonly parameters?: Record<string, string>;
  readonly pipelineName?: string;
  readonly runEnd?: string;
  readonly runId?: string;
  readonly runStart?: string;
  readonly status?: string;
}

/** Query filter option for listing pipeline runs. */
export interface PipelineRunQueryFilter {
  readonly operand: "PipelineName" | "Status" | "RunStart" | "RunEnd";
  readonly operator: "Equals" | "NotEquals" | "In" | "NotIn";
  readonly values: readonly string[];
}

/** Order-by option for listing pipeline runs. */
export interface PipelineRunQueryOrderBy {
  readonly order: "ASC" | "DESC";
  readonly orderBy: "RunStart" | "RunEnd";
}

/** Query parameters for listing pipeline runs. */
export interface PipelineRunFilterParameters {
  readonly continuationToken?: string;
  readonly filters?: readonly PipelineRunQueryFilter[];
  readonly lastUpdatedAfter: string;
  readonly lastUpdatedBefore: string;
  readonly orderBy?: readonly PipelineRunQueryOrderBy[];
}

/** A list of pipeline runs. */
export interface PipelineRunQueryResponse {
  readonly continuationToken?: string;
  readonly value: readonly PipelineRun[];
}

/** Information about an activity run in a pipeline. */
export interface ActivityRun {
  readonly activityName?: string;
  readonly activityRunEnd?: string;
  readonly activityRunId?: string;
  readonly activityRunStart?: string;
  readonly activityType?: string;
  readonly durationInMs?: number;
  readonly error?: JsonObject;
  readonly input?: JsonObject;
  readonly linkedServiceName?: string;
  readonly output?: JsonObject;
  readonly pipelineName?: string;
  readonly pipelineRunId?: string;
  readonly status?: string;
}

/** A list of activity runs. */
export interface ActivityRunsListResponse {
  readonly value: readonly ActivityRun[];
  readonly nextLink?: string;
}

/** Trigger runs. */
export interface TriggerRun {
  readonly message?: string;
  readonly properties?: Record<string, string>;
  readonly status?: "Succeeded" | "Failed" | "Inprogress";
  readonly triggerName?: string;
  readonly triggerRunId?: string;
  readonly triggerRunTimestamp?: string;
  readonly triggerType?: string;
  readonly triggeredPipelines?: Record<string, string>;
}

/** A list of trigger runs. */
export interface TriggerRunListResponse {
  readonly value: readonly TriggerRun[];
  readonly nextLink?: string;
}

/* ------------------------------------------------------------------ */
/* Request parameter shapes                                            */
/* ------------------------------------------------------------------ */

/** Optional API version override accepted by every operation. */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Subscription-scoped operation. */
export interface SubscriptionParams extends ApiVersionParams {
  subscriptionId: string;
}

/** Factory-scoped operation. */
export interface FactoryScopeParams extends SubscriptionParams {
  resourceGroupName: string;
  factoryName: string;
}

/** Factory-scoped operation addressed by a nested resource name. */
export interface NamedResourceParams extends FactoryScopeParams {
  /** The nested resource name (`datasetName`, `pipelineName`, ...). */
  name: string;
}

/** Dataset-scoped operation. */
export interface DatasetParams extends FactoryScopeParams {
  datasetName: string;
  /** Optional `If-Match` header for conditional updates. */
  ifMatch?: string;
}

/** Integration runtime scoped operation. */
export interface IntegrationRuntimeParams extends FactoryScopeParams {
  integrationRuntimeName: string;
  /** Optional `If-Match` header for conditional updates. */
  ifMatch?: string;
}

/** Integration runtime node scoped operation. */
export interface IntegrationRuntimeNodeParams extends IntegrationRuntimeParams {
  nodeName: string;
}

/** Pipeline scoped operation. */
export interface PipelineParams extends FactoryScopeParams {
  pipelineName: string;
  /** Optional `If-Match` header for conditional updates. */
  ifMatch?: string;
}

/** Trigger scoped operation. */
export interface TriggerParams extends FactoryScopeParams {
  triggerName: string;
  /** Optional `If-Match` header for conditional updates. */
  ifMatch?: string;
}

/** Pipeline run scoped operation. */
export interface PipelineRunParams extends FactoryScopeParams {
  runId: string;
}

/** Optional filters accepted by `activityRunsListByPipelineRun`. */
export interface ActivityRunsQuery {
  startTime: string;
  endTime: string;
  status?: string;
  activityName?: string;
  linkedServiceName?: string;
}

/** Activity run query including the pipeline run identifier. */
export interface ActivityRunsListParams extends PipelineRunParams, ActivityRunsQuery {}

/** Trigger run listing parameters. */
export interface TriggerRunsListParams extends TriggerParams {
  startTime: string;
  endTime: string;
}

/** Linked service scoped operation. */
export interface LinkedServiceParams extends FactoryScopeParams {
  linkedServiceName: string;
  /** Optional `If-Match` header for conditional updates. */
  ifMatch?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Longest accepted path parameter value. */
const MAX_PATH_PARAM_LENGTH = 512;
/** Keys that can pollute an object prototype when merged naively. */
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function assertSafePathValue(key: string, value: string): void {
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${key}`);
  }
  let decoded = value;
  for (let pass = 0; pass < 3; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (decoded.includes("\\")) {
    throw new Error(`Path traversal blocked in parameter: ${key}`);
  }
  for (const segment of decoded.split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error(`Path traversal blocked in parameter: ${key}`);
    }
  }
}

function fillPath(template: string, values: Record<string, string | undefined>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    assertSafePathValue(key, value);
    return encodeURIComponent(value);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.includes("\u0000")) {
    throw new Error("Invalid NUL byte in header value");
  }
  return value;
}

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal !== undefined && signal.aborted) {
    throw signal.reason instanceof Error ? signal.reason : new Error("Request aborted");
  }
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Data Factory management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const factories = await client.factoriesList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (path.startsWith("//")) {
      throw new Error("Protocol-relative request path blocked");
    }
    for (const segment of path.split("/")) {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal blocked in request path");
      }
    }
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
        if (UNSAFE_KEYS.has(key)) {
          throw new Error(`Unsafe query parameter name: ${key}`);
        }
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /* ---------------------------------------------------------------- */
  /* Operations                                                        */
  /* ---------------------------------------------------------------- */

  /** `GET /providers/Microsoft.DataFactory/operations` — lists the available API operations. */
  async operationsList(params: ApiVersionParams = {}, options: RequestOptions = {}): Promise<OperationListResponse> {
    return this.call<OperationListResponse>("GET", OPERATIONS, {}, this.versionQuery(params), undefined, options);
  }

  /* ---------------------------------------------------------------- */
  /* Factories                                                         */
  /* ---------------------------------------------------------------- */

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataFactory/factories` — lists factories. */
  async factoriesList(params: SubscriptionParams, options: RequestOptions = {}): Promise<FactoryListResponse> {
    return this.call<FactoryListResponse>(
      "GET",
      FACTORIES_SUB,
      { subscriptionId: params.subscriptionId },
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `POST .../locations/{locationId}/configureFactoryRepo` — updates a factory's repo information. */
  async factoriesConfigureFactoryRepo(
    params: SubscriptionParams & { locationId: string },
    body: FactoryRepoUpdate,
    options: RequestOptions = {}
  ): Promise<Factory> {
    return this.call<Factory>(
      "POST",
      CONFIGURE_REPO,
      { subscriptionId: params.subscriptionId, locationId: params.locationId },
      this.versionQuery(params),
      body,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories` — lists factories in a group. */
  async factoriesListByResourceGroup(
    params: SubscriptionParams & { resourceGroupName: string },
    options: RequestOptions = {}
  ): Promise<FactoryListResponse> {
    return this.call<FactoryListResponse>(
      "GET",
      FACTORIES_RG,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE .../factories/{factoryName}` — deletes a factory. */
  async factoriesDelete(
    params: FactoryScopeParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.call<undefined>("DELETE", FACTORY, this.factoryPath(params), this.versionQuery(params), undefined, options);
  }

  /** `GET .../factories/{factoryName}` — gets a factory. */
  async factoriesGet(params: FactoryScopeParams, options: RequestOptions = {}): Promise<Factory> {
    return this.call<Factory>("GET", FACTORY, this.factoryPath(params), this.versionQuery(params), undefined, options);
  }

  /** `PATCH .../factories/{factoryName}` — updates a factory. */
  async factoriesUpdate(
    params: FactoryScopeParams,
    body: FactoryUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Factory> {
    return this.call<Factory>("PATCH", FACTORY, this.factoryPath(params), this.versionQuery(params), body, options);
  }

  /** `PUT .../factories/{factoryName}` — creates or updates a factory. */
  async factoriesCreateOrUpdate(
    params: FactoryScopeParams,
    body: Factory,
    options: RequestOptions = {}
  ): Promise<Factory> {
    return this.call<Factory>("PUT", FACTORY, this.factoryPath(params), this.versionQuery(params), body, options);
  }

  /** `POST .../factories/{factoryName}/cancelpipelinerun/{runId}` — cancels a pipeline run. */
  async factoriesCancelPipelineRun(
    params: PipelineRunParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.call<undefined>(
      "POST",
      CANCEL_RUN,
      { ...this.factoryPath(params), runId: params.runId },
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /* ---------------------------------------------------------------- */
  /* Datasets                                                          */
  /* ---------------------------------------------------------------- */

  /** `GET .../factories/{factoryName}/datasets` — lists datasets. */
  async datasetsListByFactory(
    params: FactoryScopeParams,
    options: RequestOptions = {}
  ): Promise<DatasetListResponse> {
    return this.call<DatasetListResponse>(
      "GET",
      DATASETS,
      this.factoryPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE .../datasets/{datasetName}` — deletes a dataset. */
  async datasetsDelete(params: DatasetParams, options: RequestOptions = {}): Promise<undefined> {
    return this.call<undefined>(
      "DELETE",
      DATASET,
      { ...this.factoryPath(params), datasetName: params.datasetName },
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../datasets/{datasetName}` — gets a dataset. */
  async datasetsGet(params: DatasetParams, options: RequestOptions = {}): Promise<DatasetResource> {
    return this.call<DatasetResource>(
      "GET",
      DATASET,
      { ...this.factoryPath(params), datasetName: params.datasetName },
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PUT .../datasets/{datasetName}` — creates or updates a dataset. */
  async datasetsCreateOrUpdate(
    params: DatasetParams,
    body: DatasetResource,
    options: RequestOptions = {}
  ): Promise<DatasetResource> {
    return this.call<DatasetResource>(
      "PUT",
      DATASET,
      { ...this.factoryPath(params), datasetName: params.datasetName },
      this.versionQuery(params),
      body,
      options,
      this.ifMatch(params.ifMatch)
    );
  }

  /* ---------------------------------------------------------------- */
  /* Integration runtimes                                              */
  /* ---------------------------------------------------------------- */

  /** `GET .../integrationRuntimes` — lists integration runtimes. */
  async integrationRuntimesListByFactory(
    params: FactoryScopeParams,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeListResponse> {
    return this.call<IntegrationRuntimeListResponse>(
      "GET",
      INTEGRATION_RUNTIMES,
      this.factoryPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE .../integrationRuntimes/{integrationRuntimeName}` — deletes an integration runtime. */
  async integrationRuntimesDelete(
    params: IntegrationRuntimeParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.call<undefined>(
      "DELETE",
      INTEGRATION_RUNTIME,
      this.irPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../integrationRuntimes/{integrationRuntimeName}` — gets an integration runtime. */
  async integrationRuntimesGet(
    params: IntegrationRuntimeParams,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeResource> {
    return this.call<IntegrationRuntimeResource>(
      "GET",
      INTEGRATION_RUNTIME,
      this.irPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PATCH .../integrationRuntimes/{integrationRuntimeName}` — updates an integration runtime. */
  async integrationRuntimesUpdate(
    params: IntegrationRuntimeParams,
    body: UpdateIntegrationRuntimeRequest,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeStatusResponse> {
    return this.call<IntegrationRuntimeStatusResponse>(
      "PATCH",
      INTEGRATION_RUNTIME,
      this.irPath(params),
      this.versionQuery(params),
      body,
      options
    );
  }

  /** `PUT .../integrationRuntimes/{integrationRuntimeName}` — creates or updates an integration runtime. */
  async integrationRuntimesCreateOrUpdate(
    params: IntegrationRuntimeParams,
    body: IntegrationRuntimeResource,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeResource> {
    return this.call<IntegrationRuntimeResource>(
      "PUT",
      INTEGRATION_RUNTIME,
      this.irPath(params),
      this.versionQuery(params),
      body,
      options,
      this.ifMatch(params.ifMatch)
    );
  }

  /** `POST .../integrationRuntimes/{integrationRuntimeName}/getConnectionInfo` — gets connection info. */
  async integrationRuntimesGetConnectionInfo(
    params: IntegrationRuntimeParams,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeConnectionInfo> {
    return this.call<IntegrationRuntimeConnectionInfo>(
      "POST",
      IR_CONNECTION_INFO,
      this.irPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `POST .../integrationRuntimes/{integrationRuntimeName}/getStatus` — gets detailed status. */
  async integrationRuntimesGetStatus(
    params: IntegrationRuntimeParams,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeStatusResponse> {
    return this.call<IntegrationRuntimeStatusResponse>(
      "POST",
      IR_STATUS,
      this.irPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `POST .../integrationRuntimes/{integrationRuntimeName}/listAuthKeys` — retrieves authentication keys. */
  async integrationRuntimesListAuthKeys(
    params: IntegrationRuntimeParams,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeAuthKeys> {
    return this.call<IntegrationRuntimeAuthKeys>(
      "POST",
      IR_AUTH_KEYS,
      this.irPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `POST .../integrationRuntimes/{integrationRuntimeName}/monitoringData` — gets monitoring data. */
  async integrationRuntimesGetMonitoringData(
    params: IntegrationRuntimeParams,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeMonitoringData> {
    return this.call<IntegrationRuntimeMonitoringData>(
      "POST",
      IR_MONITORING,
      this.irPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE .../integrationRuntimes/{integrationRuntimeName}/nodes/{nodeName}` — deletes a self-hosted node. */
  async integrationRuntimeNodesDelete(
    params: IntegrationRuntimeNodeParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.call<undefined>(
      "DELETE",
      IR_NODE,
      this.nodePath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PATCH .../integrationRuntimes/{integrationRuntimeName}/nodes/{nodeName}` — updates a self-hosted node. */
  async integrationRuntimeNodesUpdate(
    params: IntegrationRuntimeNodeParams,
    body: UpdateIntegrationRuntimeNodeRequest,
    options: RequestOptions = {}
  ): Promise<SelfHostedIntegrationRuntimeNode> {
    return this.call<SelfHostedIntegrationRuntimeNode>(
      "PATCH",
      IR_NODE,
      this.nodePath(params),
      this.versionQuery(params),
      body,
      options
    );
  }

  /** `POST .../integrationRuntimes/{integrationRuntimeName}/nodes/{nodeName}/ipAddress` — gets the node IP address. */
  async integrationRuntimeNodesGetIpAddress(
    params: IntegrationRuntimeNodeParams,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeNodeIpAddress> {
    return this.call<IntegrationRuntimeNodeIpAddress>(
      "POST",
      IR_NODE_IP,
      this.nodePath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `POST .../integrationRuntimes/{integrationRuntimeName}/regenerateAuthKey` — regenerates an auth key. */
  async integrationRuntimesRegenerateAuthKey(
    params: IntegrationRuntimeParams,
    body: IntegrationRuntimeRegenerateKeyParameters,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeAuthKeys> {
    return this.call<IntegrationRuntimeAuthKeys>(
      "POST",
      IR_REGENERATE_KEY,
      this.irPath(params),
      this.versionQuery(params),
      body,
      options
    );
  }

  /** `POST .../integrationRuntimes/{integrationRuntimeName}/removeNode` — removes a node. */
  async integrationRuntimesRemoveNode(
    params: IntegrationRuntimeParams,
    body: IntegrationRuntimeRemoveNodeRequest,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.call<undefined>(
      "POST",
      IR_REMOVE_NODE,
      this.irPath(params),
      this.versionQuery(params),
      body,
      options
    );
  }

  /** `POST .../integrationRuntimes/{integrationRuntimeName}/start` — starts a managed integration runtime. */
  async integrationRuntimesStart(
    params: IntegrationRuntimeParams,
    options: RequestOptions = {}
  ): Promise<IntegrationRuntimeStatusResponse | undefined> {
    return this.call<IntegrationRuntimeStatusResponse | undefined>(
      "POST",
      IR_START,
      this.irPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `POST .../integrationRuntimes/{integrationRuntimeName}/stop` — stops a managed integration runtime. */
  async integrationRuntimesStop(
    params: IntegrationRuntimeParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.call<undefined>("POST", IR_STOP, this.irPath(params), this.versionQuery(params), undefined, options);
  }

  /** `POST .../integrationRuntimes/{integrationRuntimeName}/syncCredentials` — force-syncs node credentials. */
  async integrationRuntimesSyncCredentials(
    params: IntegrationRuntimeParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.call<undefined>("POST", IR_SYNC, this.irPath(params), this.versionQuery(params), undefined, options);
  }

  /** `POST .../integrationRuntimes/{integrationRuntimeName}/upgrade` — upgrades a self-hosted integration runtime. */
  async integrationRuntimesUpgrade(
    params: IntegrationRuntimeParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.call<undefined>(
      "POST",
      IR_UPGRADE,
      this.irPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /* ---------------------------------------------------------------- */
  /* Linked services                                                   */
  /* ---------------------------------------------------------------- */

  /** `GET .../factories/{factoryName}/linkedservices` — lists linked services. */
  async linkedServicesListByFactory(
    params: FactoryScopeParams,
    options: RequestOptions = {}
  ): Promise<LinkedServiceListResponse> {
    return this.call<LinkedServiceListResponse>(
      "GET",
      LINKED_SERVICES,
      this.factoryPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE .../linkedservices/{linkedServiceName}` — deletes a linked service. */
  async linkedServicesDelete(params: LinkedServiceParams, options: RequestOptions = {}): Promise<undefined> {
    return this.call<undefined>(
      "DELETE",
      LINKED_SERVICE,
      { ...this.factoryPath(params), linkedServiceName: params.linkedServiceName },
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../linkedservices/{linkedServiceName}` — gets a linked service. */
  async linkedServicesGet(
    params: LinkedServiceParams,
    options: RequestOptions = {}
  ): Promise<LinkedServiceResource> {
    return this.call<LinkedServiceResource>(
      "GET",
      LINKED_SERVICE,
      { ...this.factoryPath(params), linkedServiceName: params.linkedServiceName },
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PUT .../linkedservices/{linkedServiceName}` — creates or updates a linked service. */
  async linkedServicesCreateOrUpdate(
    params: LinkedServiceParams,
    body: LinkedServiceResource,
    options: RequestOptions = {}
  ): Promise<LinkedServiceResource> {
    return this.call<LinkedServiceResource>(
      "PUT",
      LINKED_SERVICE,
      { ...this.factoryPath(params), linkedServiceName: params.linkedServiceName },
      this.versionQuery(params),
      body,
      options,
      this.ifMatch(params.ifMatch)
    );
  }

  /* ---------------------------------------------------------------- */
  /* Pipeline runs                                                     */
  /* ---------------------------------------------------------------- */

  /** `POST .../factories/{factoryName}/pipelineruns` — queries pipeline runs by filter. */
  async pipelineRunsQueryByFactory(
    params: FactoryScopeParams,
    body: PipelineRunFilterParameters,
    options: RequestOptions = {}
  ): Promise<PipelineRunQueryResponse> {
    return this.call<PipelineRunQueryResponse>(
      "POST",
      PIPELINE_RUNS,
      this.factoryPath(params),
      this.versionQuery(params),
      body,
      options
    );
  }

  /** `GET .../pipelineruns/{runId}` — gets a pipeline run by its run ID. */
  async pipelineRunsGet(params: PipelineRunParams, options: RequestOptions = {}): Promise<PipelineRun> {
    return this.call<PipelineRun>(
      "GET",
      PIPELINE_RUN,
      { ...this.factoryPath(params), runId: params.runId },
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../pipelineruns/{runId}/activityruns` — lists activity runs. */
  async activityRunsListByPipelineRun(
    params: ActivityRunsListParams,
    options: RequestOptions = {}
  ): Promise<ActivityRunsListResponse> {
    return this.call<ActivityRunsListResponse>(
      "GET",
      ACTIVITY_RUNS,
      { ...this.factoryPath(params), runId: params.runId },
      {
        ...this.versionQuery(params),
        startTime: params.startTime,
        endTime: params.endTime,
        status: params.status,
        activityName: params.activityName,
        linkedServiceName: params.linkedServiceName,
      },
      undefined,
      options
    );
  }

  /* ---------------------------------------------------------------- */
  /* Pipelines                                                         */
  /* ---------------------------------------------------------------- */

  /** `GET .../factories/{factoryName}/pipelines` — lists pipelines. */
  async pipelinesListByFactory(
    params: FactoryScopeParams,
    options: RequestOptions = {}
  ): Promise<PipelineListResponse> {
    return this.call<PipelineListResponse>(
      "GET",
      PIPELINES,
      this.factoryPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE .../pipelines/{pipelineName}` — deletes a pipeline. */
  async pipelinesDelete(params: PipelineParams, options: RequestOptions = {}): Promise<undefined> {
    return this.call<undefined>(
      "DELETE",
      PIPELINE,
      { ...this.factoryPath(params), pipelineName: params.pipelineName },
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../pipelines/{pipelineName}` — gets a pipeline. */
  async pipelinesGet(params: PipelineParams, options: RequestOptions = {}): Promise<PipelineResource> {
    return this.call<PipelineResource>(
      "GET",
      PIPELINE,
      { ...this.factoryPath(params), pipelineName: params.pipelineName },
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PUT .../pipelines/{pipelineName}` — creates or updates a pipeline. */
  async pipelinesCreateOrUpdate(
    params: PipelineParams,
    body: PipelineResource,
    options: RequestOptions = {}
  ): Promise<PipelineResource> {
    return this.call<PipelineResource>(
      "PUT",
      PIPELINE,
      { ...this.factoryPath(params), pipelineName: params.pipelineName },
      this.versionQuery(params),
      body,
      options,
      this.ifMatch(params.ifMatch)
    );
  }

  /** `POST .../pipelines/{pipelineName}/createRun` — creates a run of a pipeline. */
  async pipelinesCreateRun(
    params: PipelineParams,
    body: ParameterValueSpecification = {},
    options: RequestOptions = {}
  ): Promise<CreateRunResponse> {
    return this.call<CreateRunResponse>(
      "POST",
      PIPELINE_CREATE_RUN,
      { ...this.factoryPath(params), pipelineName: params.pipelineName },
      this.versionQuery(params),
      body,
      options
    );
  }

  /* ---------------------------------------------------------------- */
  /* Triggers                                                          */
  /* ---------------------------------------------------------------- */

  /** `GET .../factories/{factoryName}/triggers` — lists triggers. */
  async triggersListByFactory(
    params: FactoryScopeParams,
    options: RequestOptions = {}
  ): Promise<TriggerListResponse> {
    return this.call<TriggerListResponse>(
      "GET",
      TRIGGERS,
      this.factoryPath(params),
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `DELETE .../triggers/{triggerName}` — deletes a trigger. */
  async triggersDelete(params: TriggerParams, options: RequestOptions = {}): Promise<undefined> {
    return this.call<undefined>(
      "DELETE",
      TRIGGER,
      { ...this.factoryPath(params), triggerName: params.triggerName },
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../triggers/{triggerName}` — gets a trigger. */
  async triggersGet(params: TriggerParams, options: RequestOptions = {}): Promise<TriggerResource> {
    return this.call<TriggerResource>(
      "GET",
      TRIGGER,
      { ...this.factoryPath(params), triggerName: params.triggerName },
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PUT .../triggers/{triggerName}` — creates or updates a trigger. */
  async triggersCreateOrUpdate(
    params: TriggerParams,
    body: TriggerResource,
    options: RequestOptions = {}
  ): Promise<TriggerResource> {
    return this.call<TriggerResource>(
      "PUT",
      TRIGGER,
      { ...this.factoryPath(params), triggerName: params.triggerName },
      this.versionQuery(params),
      body,
      options,
      this.ifMatch(params.ifMatch)
    );
  }

  /** `POST .../triggers/{triggerName}/start` — starts a trigger. */
  async triggersStart(params: TriggerParams, options: RequestOptions = {}): Promise<undefined> {
    return this.call<undefined>(
      "POST",
      TRIGGER_START,
      { ...this.factoryPath(params), triggerName: params.triggerName },
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `POST .../triggers/{triggerName}/stop` — stops a trigger. */
  async triggersStop(params: TriggerParams, options: RequestOptions = {}): Promise<undefined> {
    return this.call<undefined>(
      "POST",
      TRIGGER_STOP,
      { ...this.factoryPath(params), triggerName: params.triggerName },
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../triggers/{triggerName}/triggerruns` — lists trigger runs. */
  async triggersListRuns(
    params: TriggerRunsListParams,
    options: RequestOptions = {}
  ): Promise<TriggerRunListResponse> {
    return this.call<TriggerRunListResponse>(
      "GET",
      TRIGGER_RUNS,
      { ...this.factoryPath(params), triggerName: params.triggerName },
      { ...this.versionQuery(params), startTime: params.startTime, endTime: params.endTime },
      undefined,
      options
    );
  }

  /* ---------------------------------------------------------------- */
  /* Internals                                                         */
  /* ---------------------------------------------------------------- */

  private versionQuery(params: ApiVersionParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private factoryPath(params: FactoryScopeParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      factoryName: params.factoryName,
    };
  }

  private irPath(params: IntegrationRuntimeParams): Record<string, string> {
    return { ...this.factoryPath(params), integrationRuntimeName: params.integrationRuntimeName };
  }

  private nodePath(params: IntegrationRuntimeNodeParams): Record<string, string> {
    return { ...this.irPath(params), nodeName: params.nodeName };
  }

  private ifMatch(value: string | undefined): Record<string, string> | undefined {
    return value === undefined ? undefined : { "If-Match": value };
  }

  private async call<T>(
    method: string,
    template: string,
    pathValues: Record<string, string | undefined>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders?: Record<string, string>
  ): Promise<T> {
    const path = fillPath(template, pathValues);
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      throwIfAborted(options.signal);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        for (const [key, value] of Object.entries(extraHeaders ?? {})) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        throwIfAborted(options.signal);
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
