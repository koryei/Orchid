/**
 * Public types of the Azure Data Factory management SDK
 * (`2017-09-01-preview`). Split out of the client so the manifest, the MCP
 * server and the hardened wrappers share one vocabulary.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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

/** Constructor options for the client. */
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
