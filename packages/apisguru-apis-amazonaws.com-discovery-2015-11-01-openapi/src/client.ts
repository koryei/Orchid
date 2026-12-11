/**
 * Zero-dependency TypeScript SDK for AWS Application Discovery Service (2015-11-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Requests follow the AWS JSON 1.0 protocol: every operation is
 * a POST to the service root with an `X-Amz-Target` header naming the operation
 * and a JSON body.
 *
 * The 25 operations share one generic transport, so each endpoint costs only a
 * row in {@link OPERATION_IDS} plus a type declaration instead of a hand-written
 * method body.
 */
import { appendQuery } from "./query";
import { resolveSameOrigin } from "./url";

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

/** Configuration for {@link DiscoveryClient}. */
export interface DiscoveryClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class DiscoveryApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "DiscoveryApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://discovery.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "AWSPoseidonService_V2015_11_01";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Generic identifier string. */
export type String_ = string;
/** Opaque pagination token. */
export type NextToken = string;
/** UTF-8 timestamp in `date-time` format. */
export type TimeStamp = string;
/** Identifier of an application configuration item. */
export type ApplicationId = string;
/** Identifier of any configuration item. */
export type ConfigurationId = string;
/** Identifier of an import task. */
export type ImportTaskIdentifier = string;

/** Configuration item types accepted by ListConfigurations. */
export type ConfigurationItemType = "SERVER" | "PROCESS" | "CONNECTION" | "APPLICATION";

/** Filter comparison operator. */
export type Condition = string;

/** A single key/value filter value. */
export type FilterValue = string;

/** Values applied to one filter name. */
export type FilterValues = FilterValue[];

/** A filter that can use conditional operators. */
export interface Filter {
  name: string;
  values: FilterValues;
  condition: Condition;
}

/** One or more filters combined with AND. */
export type Filters = Filter[];

/** Metadata that helps categorize IT assets. */
export interface Tag {
  key: string;
  value: string;
}

/** A set of tags applied to configuration items. */
export type TagSet = Tag[];

/** A tag filter; valid names are tagKey, tagValue and configurationId. */
export interface TagFilter {
  name: string;
  values: FilterValues;
}

/** One or more tag filters. */
export type TagFilters = TagFilter[];

/** A field and direction for ordered output. */
export interface OrderByElement {
  fieldName: string;
  sortOrder?: "ASC" | "DESC";
}

/** Ordering clauses for ListConfigurations. */
export type OrderByList = OrderByElement[];

/** Free-form map of configuration attributes. */
export interface Configuration {
  [key: string]: string;
}

/** One attribute map returned by DescribeConfigurations. */
export interface DescribeConfigurationsAttribute {
  [key: string]: string;
}

/** Result list of DescribeConfigurations. */
export type DescribeConfigurationsAttributes = DescribeConfigurationsAttribute[];

/** Tags for a configuration item. */
export interface ConfigurationTag {
  configurationType?: ConfigurationItemType;
  configurationId?: ConfigurationId;
  key?: string;
  value?: string;
  timeOfCreation?: TimeStamp;
}

/** Result list of DescribeTags. */
export type ConfigurationTagSet = ConfigurationTag[];

/** Status of one agent operation. */
export interface AgentConfigurationStatus {
  agentId?: string;
  operationSucceeded?: boolean;
  description?: string;
}

/** Result list of agent operations. */
export type AgentConfigurationStatusList = AgentConfigurationStatus[];

/** Network details about the host where the agent resides. */
export interface AgentNetworkInfo {
  ipAddress?: string;
  macAddress?: string;
}

/** Agent health states. */
export type AgentStatus =
  | "HEALTHY"
  | "UNHEALTHY"
  | "RUNNING"
  | "UNKNOWN"
  | "BLACKLISTED"
  | "SHUTDOWN";

/** Information about one agent or collector. */
export interface AgentInfo {
  agentId?: string;
  hostName?: string;
  agentNetworkInfoList?: AgentNetworkInfo[];
  connectorId?: string;
  version?: string;
  health?: AgentStatus;
  lastHealthPingTime?: string;
  collectionStatus?: string;
  agentType?: string;
  registeredTime?: string;
}

/** Result list of DescribeAgents. */
export type AgentsInfo = AgentInfo[];

/** Error returned for one import task deletion. */
export interface BatchDeleteImportDataError {
  importTaskId?: ImportTaskIdentifier;
  errorCode?: "NOT_FOUND" | "INTERNAL_SERVER_ERROR" | "OVER_LIMIT";
  errorDescription?: string;
}

/** Result list of import task deletion errors. */
export type BatchDeleteImportDataErrorList = BatchDeleteImportDataError[];

/** Continuous export lifecycle status. */
export type ContinuousExportStatus =
  | "START_IN_PROGRESS"
  | "START_FAILED"
  | "ACTIVE"
  | "ERROR"
  | "STOP_IN_PROGRESS"
  | "STOP_FAILED"
  | "INACTIVE";

/** Description of one continuous export. */
export interface ContinuousExportDescription {
  exportId?: string;
  status?: ContinuousExportStatus;
  statusDetail?: string;
  s3Bucket?: string;
  startTime?: TimeStamp;
  stopTime?: TimeStamp;
  dataSource?: "AGENT";
  schemaStorageConfig?: { [key: string]: string };
}

/** Result list of DescribeContinuousExports. */
export type ContinuousExportDescriptions = ContinuousExportDescription[];

/** Inventory data for installed discovery agents. */
export interface CustomerAgentInfo {
  activeAgents: number;
  healthyAgents: number;
  blackListedAgents: number;
  shutdownAgents: number;
  unhealthyAgents: number;
  totalAgents: number;
  unknownAgents: number;
}

/** Inventory data for installed Agentless Collector collectors. */
export interface CustomerAgentlessCollectorInfo {
  activeAgentlessCollectors: number;
  healthyAgentlessCollectors: number;
  denyListedAgentlessCollectors: number;
  shutdownAgentlessCollectors: number;
  unhealthyAgentlessCollectors: number;
  totalAgentlessCollectors: number;
  unknownAgentlessCollectors: number;
}

/** Inventory data for installed discovery connectors. */
export interface CustomerConnectorInfo {
  activeConnectors: number;
  healthyConnectors: number;
  blackListedConnectors: number;
  shutdownConnectors: number;
  unhealthyConnectors: number;
  totalConnectors: number;
  unknownConnectors: number;
}

/** Inventory data for installed Migration Evaluator collectors. */
export interface CustomerMeCollectorInfo {
  activeMeCollectors: number;
  healthyMeCollectors: number;
  denyListedMeCollectors: number;
  shutdownMeCollectors: number;
  unhealthyMeCollectors: number;
  totalMeCollectors: number;
  unknownMeCollectors: number;
}

/** Status of one data export job. */
export type ExportStatus = "FAILED" | "SUCCEEDED" | "IN_PROGRESS";

/** Details of one export request. */
export interface ExportInfo {
  exportId: string;
  exportStatus: ExportStatus;
  statusMessage: string;
  configurationsDownloadUrl?: string;
  exportRequestTime: string;
  isTruncated?: boolean;
  requestedStartTime?: TimeStamp;
  requestedEndTime?: TimeStamp;
}

/** Result list of export details. */
export type ExportsInfo = ExportInfo[];

/** A filter selecting an agent for export. */
export interface ExportFilter {
  name: string;
  values: FilterValues;
  condition: Condition;
}

/** One or more export filters. */
export type ExportFilters = ExportFilter[];

/** Utilization metric basis used for EC2 recommendations. */
export interface UsageMetricBasis {
  name?: string;
  percentageAdjust?: number;
}

/** Reserved instance purchasing options. */
export interface ReservedInstanceOptions {
  purchasingOption: "ALL_UPFRONT" | "PARTIAL_UPFRONT" | "NO_UPFRONT";
  offeringClass: "STANDARD" | "CONVERTIBLE";
  termLength: "ONE_YEAR" | "THREE_YEAR";
}

/** EC2 recommendation preferences for an export. */
export interface Ec2RecommendationsExportPreferences {
  enabled?: boolean;
  cpuPerformanceMetricBasis?: UsageMetricBasis;
  ramPerformanceMetricBasis?: UsageMetricBasis;
  tenancy?: "DEDICATED" | "SHARED";
  excludedInstanceTypes?: string[];
  preferredRegion?: string;
  reservedInstanceOptions?: ReservedInstanceOptions;
}

/** Export format of discovery data. */
export type ExportDataFormat = "CSV";

/** One or more export formats. */
export type ExportDataFormats = ExportDataFormat[];

/** Preferences controlling what an export contains. */
export interface ExportPreferences {
  ec2RecommendationsPreferences?: Ec2RecommendationsExportPreferences;
}

/** Status of an import task. */
export type ImportStatus =
  | "IMPORT_IN_PROGRESS"
  | "IMPORT_COMPLETE"
  | "IMPORT_COMPLETE_WITH_ERRORS"
  | "IMPORT_FAILED"
  | "IMPORT_FAILED_SERVER_LIMIT_EXCEEDED"
  | "IMPORT_FAILED_RECORD_LIMIT_EXCEEDED"
  | "DELETE_IN_PROGRESS"
  | "DELETE_COMPLETE"
  | "DELETE_FAILED"
  | "DELETE_FAILED_LIMIT_EXCEEDED"
  | "INTERNAL_ERROR";

/** One import task and its status information. */
export interface ImportTask {
  importTaskId?: ImportTaskIdentifier;
  clientRequestToken?: string;
  name?: string;
  importUrl?: string;
  status?: ImportStatus;
  importRequestTime?: TimeStamp;
  importCompletionTime?: TimeStamp;
  importDeletedTime?: TimeStamp;
  serverImportSuccess?: number;
  serverImportFailure?: number;
  applicationImportSuccess?: number;
  applicationImportFailure?: number;
  errorsAndFailedEntriesZip?: string;
}

/** Result list of DescribeImportTasks. */
export type ImportTaskList = ImportTask[];

/** Filter field names accepted by DescribeImportTasks. */
export type ImportTaskFilterName = "IMPORT_TASK_ID" | "STATUS" | "NAME";

/** A name/values pair filtering import tasks. */
export interface ImportTaskFilter {
  name?: ImportTaskFilterName;
  values?: string[];
}

/** One or more import task filters. */
export type DescribeImportTasksFilterList = ImportTaskFilter[];

/** Details about a neighboring server. */
export interface NeighborConnectionDetail {
  sourceServerId: ConfigurationId;
  destinationServerId: ConfigurationId;
  destinationPort?: number;
  transportProtocol?: string;
  connectionsCount: number;
}

/** Result list of server neighbors. */
export type NeighborDetailsList = NeighborConnectionDetail[];

export interface AssociateConfigurationItemsToApplicationRequest extends JsonObject {
  applicationConfigurationId: ApplicationId;
  configurationIds: ConfigurationId[];
}

export interface BatchDeleteImportDataRequest extends JsonObject {
  importTaskIds: ImportTaskIdentifier[];
}

export interface CreateApplicationRequest extends JsonObject {
  name: string;
  description?: string;
}

export interface CreateApplicationResponse extends JsonObject {
  configurationId?: string;
}

export interface CreateTagsRequest extends JsonObject {
  configurationIds: ConfigurationId[];
  tags: TagSet;
}

export interface DeleteApplicationsRequest extends JsonObject {
  configurationIds: ApplicationId[];
}

export interface DeleteTagsRequest extends JsonObject {
  configurationIds: ConfigurationId[];
  tags?: TagSet;
}

export interface DescribeAgentsRequest extends JsonObject {
  agentIds?: string[];
  filters?: Filters;
  maxResults?: number;
  nextToken?: NextToken;
}

export interface DescribeAgentsResponse extends JsonObject {
  agentsInfo?: AgentsInfo;
  nextToken?: NextToken;
}

export interface DescribeConfigurationsRequest extends JsonObject {
  configurationIds: ConfigurationId[];
}

export interface DescribeConfigurationsResponse extends JsonObject {
  configurations?: DescribeConfigurationsAttributes;
}

export interface DescribeContinuousExportsRequest extends JsonObject {
  exportIds?: string[];
  maxResults?: number;
  nextToken?: NextToken;
}

export interface DescribeContinuousExportsResponse extends JsonObject {
  descriptions?: ContinuousExportDescriptions;
  nextToken?: NextToken;
}

export interface DescribeExportConfigurationsRequest extends JsonObject {
  exportIds?: string[];
  maxResults?: number;
  nextToken?: NextToken;
}

export interface DescribeExportConfigurationsResponse extends JsonObject {
  exportsInfo?: ExportsInfo;
  nextToken?: NextToken;
}

export interface DescribeExportTasksRequest extends JsonObject {
  exportIds?: string[];
  filters?: ExportFilters;
  maxResults?: number;
  nextToken?: NextToken;
}

export interface DescribeExportTasksResponse extends JsonObject {
  exportsInfo?: ExportsInfo;
  nextToken?: NextToken;
}

export interface DescribeImportTasksRequest extends JsonObject {
  filters?: DescribeImportTasksFilterList;
  maxResults?: number;
  nextToken?: NextToken;
}

export interface DescribeImportTasksResponse extends JsonObject {
  nextToken?: NextToken;
  tasks?: ImportTaskList;
}

export interface DescribeTagsRequest extends JsonObject {
  filters?: TagFilters;
  maxResults?: number;
  nextToken?: NextToken;
}

export interface DescribeTagsResponse extends JsonObject {
  tags?: ConfigurationTagSet;
  nextToken?: NextToken;
}

export interface DisassociateConfigurationItemsFromApplicationRequest extends JsonObject {
  applicationConfigurationId: ApplicationId;
  configurationIds: ConfigurationId[];
}

export interface ExportConfigurationsResponse extends JsonObject {
  exportId?: string;
}

export interface GetDiscoverySummaryResponse extends JsonObject {
  servers?: number;
  applications?: number;
  serversMappedToApplications?: number;
  serversMappedtoTags?: number;
  agentSummary?: CustomerAgentInfo;
  connectorSummary?: CustomerConnectorInfo;
  meCollectorSummary?: CustomerMeCollectorInfo;
  agentlessCollectorSummary?: CustomerAgentlessCollectorInfo;
}

export interface ListConfigurationsRequest extends JsonObject {
  configurationType: ConfigurationItemType;
  filters?: Filters;
  maxResults?: number;
  nextToken?: NextToken;
  orderBy?: OrderByList;
}

export interface ListConfigurationsResponse extends JsonObject {
  configurations?: Configuration[];
  nextToken?: NextToken;
}

export interface ListServerNeighborsRequest extends JsonObject {
  configurationId: ConfigurationId;
  portInformationNeeded?: boolean;
  neighborConfigurationIds?: ConfigurationId[];
  maxResults?: number;
  nextToken?: NextToken;
}

export interface ListServerNeighborsResponse extends JsonObject {
  neighbors: NeighborDetailsList;
  nextToken?: NextToken;
  knownDependencyCount?: number;
}

export interface StartContinuousExportResponse extends JsonObject {
  exportId?: string;
  s3Bucket?: string;
  startTime?: TimeStamp;
  dataSource?: "AGENT";
  schemaStorageConfig?: { [key: string]: string };
}

export interface StartDataCollectionByAgentIdsRequest extends JsonObject {
  agentIds: string[];
}

export interface StartDataCollectionByAgentIdsResponse extends JsonObject {
  agentsConfigurationStatus?: AgentConfigurationStatusList;
}

export interface StartExportTaskRequest extends JsonObject {
  exportDataFormat?: ExportDataFormats;
  filters?: ExportFilters;
  startTime?: TimeStamp;
  endTime?: TimeStamp;
  preferences?: ExportPreferences;
}

export interface StartExportTaskResponse extends JsonObject {
  exportId?: string;
}

export interface StartImportTaskRequest extends JsonObject {
  clientRequestToken?: string;
  name: string;
  importUrl: string;
}

export interface StartImportTaskResponse extends JsonObject {
  task?: ImportTask;
}

export interface StopContinuousExportRequest extends JsonObject {
  exportId: string;
}

export interface StopContinuousExportResponse extends JsonObject {
  startTime?: TimeStamp;
  stopTime?: TimeStamp;
}

export interface StopDataCollectionByAgentIdsRequest extends JsonObject {
  agentIds: string[];
}

export interface StopDataCollectionByAgentIdsResponse extends JsonObject {
  agentsConfigurationStatus?: AgentConfigurationStatusList;
}

export interface UpdateApplicationRequest extends JsonObject {
  configurationId: ApplicationId;
  name?: string;
  description?: string;
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/**
 * Every operation of the OpenAPI document, in specification order.
 *
 * One comma-separated string is the single source of truth for the SDK
 * surface: endpoint metadata, MCP tools and the client methods are all derived
 * from it, so a new operation costs one word instead of a method body.
 */
export const OPERATION_IDS: readonly string[] =
  "AssociateConfigurationItemsToApplication,BatchDeleteImportData,CreateApplication,CreateTags,DeleteApplications,DeleteTags,DescribeAgents,DescribeConfigurations,DescribeContinuousExports,DescribeExportConfigurations,DescribeExportTasks,DescribeImportTasks,DescribeTags,DisassociateConfigurationItemsFromApplication,ExportConfigurations,GetDiscoverySummary,ListConfigurations,ListServerNeighbors,StartContinuousExport,StartDataCollectionByAgentIds,StartExportTask,StartImportTask,StopContinuousExport,StopDataCollectionByAgentIds,UpdateApplication".split(
    ","
  );

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Operations that take no input document at all. */
const BODYLESS = new Set(["ExportConfigurations"]);

/** Path of one operation, including its `X-Amz-Target` selector. */
export function operationPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: operationPath(operationId),
  operationId,
}));

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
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

/** Typed surface of every SDK operation, merged into {@link DiscoveryClient}. */
export interface DiscoveryOps {
  associateConfigurationItemsToApplication(
    body: AssociateConfigurationItemsToApplicationRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  batchDeleteImportData(
    body: BatchDeleteImportDataRequest,
    options?: RequestOptions
  ): Promise<{ errors?: BatchDeleteImportDataErrorList }>;
  createApplication(
    body: CreateApplicationRequest,
    options?: RequestOptions
  ): Promise<CreateApplicationResponse>;
  createTags(body: CreateTagsRequest, options?: RequestOptions): Promise<EmptyResult>;
  deleteApplications(
    body: DeleteApplicationsRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  deleteTags(body: DeleteTagsRequest, options?: RequestOptions): Promise<EmptyResult>;
  describeAgents(
    body?: DescribeAgentsRequest,
    options?: RequestOptions
  ): Promise<DescribeAgentsResponse>;
  describeConfigurations(
    body: DescribeConfigurationsRequest,
    options?: RequestOptions
  ): Promise<DescribeConfigurationsResponse>;
  describeContinuousExports(
    body?: DescribeContinuousExportsRequest,
    options?: RequestOptions
  ): Promise<DescribeContinuousExportsResponse>;
  describeExportConfigurations(
    body?: DescribeExportConfigurationsRequest,
    options?: RequestOptions
  ): Promise<DescribeExportConfigurationsResponse>;
  describeExportTasks(
    body?: DescribeExportTasksRequest,
    options?: RequestOptions
  ): Promise<DescribeExportTasksResponse>;
  describeImportTasks(
    body?: DescribeImportTasksRequest,
    options?: RequestOptions
  ): Promise<DescribeImportTasksResponse>;
  describeTags(body?: DescribeTagsRequest, options?: RequestOptions): Promise<DescribeTagsResponse>;
  disassociateConfigurationItemsFromApplication(
    body: DisassociateConfigurationItemsFromApplicationRequest,
    options?: RequestOptions
  ): Promise<EmptyResult>;
  exportConfigurations(
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<ExportConfigurationsResponse>;
  getDiscoverySummary(
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<GetDiscoverySummaryResponse>;
  listConfigurations(
    body: ListConfigurationsRequest,
    options?: RequestOptions
  ): Promise<ListConfigurationsResponse>;
  listServerNeighbors(
    body: ListServerNeighborsRequest,
    options?: RequestOptions
  ): Promise<ListServerNeighborsResponse>;
  startContinuousExport(
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<StartContinuousExportResponse>;
  startDataCollectionByAgentIds(
    body: StartDataCollectionByAgentIdsRequest,
    options?: RequestOptions
  ): Promise<StartDataCollectionByAgentIdsResponse>;
  startExportTask(
    body?: StartExportTaskRequest,
    options?: RequestOptions
  ): Promise<StartExportTaskResponse>;
  startImportTask(
    body: StartImportTaskRequest,
    options?: RequestOptions
  ): Promise<StartImportTaskResponse>;
  stopContinuousExport(
    body: StopContinuousExportRequest,
    options?: RequestOptions
  ): Promise<StopContinuousExportResponse>;
  stopDataCollectionByAgentIds(
    body: StopDataCollectionByAgentIdsRequest,
    options?: RequestOptions
  ): Promise<StopDataCollectionByAgentIdsResponse>;
  updateApplication(body: UpdateApplicationRequest, options?: RequestOptions): Promise<EmptyResult>;
}

export interface DiscoveryClient extends DiscoveryOps {}

/**
 * Client for AWS Application Discovery Service.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class DiscoveryClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: DiscoveryClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://discovery.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: string): string {
    return operationPath(operationId);
  }

  /**
   * Dispatches one operation: one POST to the service root carrying the
   * `X-Amz-Target` selector, the JSON body and any pagination query
   * parameters, with timeout, abort and retry handling.
   */
  async request(
    operationId: string,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const query: Record<string, string | number | undefined> = {};
    const maxResults = body?.maxResults;
    const nextToken = body?.nextToken;
    if (typeof maxResults === "number") {
      query.maxResults = maxResults;
    }
    if (typeof nextToken === "string") {
      query.nextToken = nextToken;
    }
    const url = this.buildUrl(appendQuery(operationPath(operationId), query));
    const payload = BODYLESS.has(operationId) ? undefined : JSON.stringify(body ?? {});
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as JsonObject;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new DiscoveryApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        if (error instanceof DiscoveryApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, 50, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

const PROTOTYPE = DiscoveryClient.prototype as unknown as Record<string, unknown>;

for (const operationId of OPERATION_IDS) {
  PROTOTYPE[operationId.charAt(0).toLowerCase() + operationId.slice(1)] = function (
    this: DiscoveryClient,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(operationId, body, options);
  };
}

/** Creates a client with the given configuration. */
export function createClient(config: DiscoveryClientConfig = {}): DiscoveryClient {
  return new DiscoveryClient(config);
}
