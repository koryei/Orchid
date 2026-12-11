/**
 * Zero-dependency TypeScript SDK for AWS Migration Hub Strategy Recommendations
 * (2020-02-19).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation mirrors the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-migrationhubstrategy-2020-02-19-openapi.json`.
 *
 * The whole surface is table driven: one compact row per OpenAPI operation and
 * one generic request function, which keeps the minified bundle tiny.
 */
import { appendQuery, fillPath, resolveSameOrigin } from "./url";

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

/** Configuration for {@link MigrationHubStrategyClient}. */
export interface MigrationHubStrategyClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MigrationHubStrategyApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly body: unknown;

  constructor(message: string, status: number, code: string | undefined, body: unknown) {
    super(message);
    this.name = "MigrationHubStrategyApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://migrationhub-strategy.${DEFAULT_REGION}.amazonaws.com`;

/* ------------------------------------------------------------------ *
 * Shared scalar and enum types
 * ------------------------------------------------------------------ */

export type Strategy =
  | "Rehost"
  | "Retirement"
  | "Refactor"
  | "Replatform"
  | "Retain"
  | "Relocate"
  | "Repurchase";

export type TargetDestination =
  | "None specified"
  | "AWS Elastic BeanStalk"
  | "AWS Fargate"
  | "Amazon Elastic Cloud Compute (EC2)"
  | "Amazon Elastic Container Service (ECS)"
  | "Amazon Elastic Kubernetes Service (EKS)"
  | "Aurora MySQL"
  | "Aurora PostgreSQL"
  | "Amazon Relational Database Service on MySQL"
  | "Amazon Relational Database Service on PostgreSQL"
  | "Amazon DocumentDB"
  | "Amazon DynamoDB"
  | "Amazon Relational Database Service"
  | "Babelfish for Aurora PostgreSQL";

export type TransformationToolName =
  | "App2Container"
  | "Porting Assistant For .NET"
  | "End of Support Migration"
  | "Windows Web Application Migration Assistant"
  | "Application Migration Service"
  | "Strategy Recommendation Support"
  | "In Place Operating System Upgrade"
  | "Schema Conversion Tool"
  | "Database Migration Service"
  | "Native SQL Server Backup/Restore";

export type AppType =
  | "DotNetFramework"
  | "Java"
  | "SQLServer"
  | "IIS"
  | "Oracle"
  | "Other"
  | "Tomcat"
  | "JBoss"
  | "Spring"
  | "Mongo DB"
  | "DB2"
  | "Maria DB"
  | "MySQL"
  | "Sybase"
  | "PostgreSQLServer"
  | "Cassandra"
  | "IBM WebSphere"
  | "Oracle WebLogic"
  | "Visual Basic"
  | "Unknown"
  | "DotnetCore"
  | "Dotnet";

export type ApplicationComponentCriteria =
  | "NOT_DEFINED"
  | "APP_NAME"
  | "SERVER_ID"
  | "APP_TYPE"
  | "STRATEGY"
  | "DESTINATION"
  | "ANALYSIS_STATUS"
  | "ERROR_CATEGORY";

export type ServerCriteria =
  | "NOT_DEFINED"
  | "OS_NAME"
  | "STRATEGY"
  | "DESTINATION"
  | "SERVER_ID"
  | "ANALYSIS_STATUS"
  | "ERROR_CATEGORY";

export type SortOrder = "ASC" | "DESC";
export type InclusionStatus = "excludeFromAssessment" | "includeInAssessment";
export type ApplicationMode = "ALL" | "KNOWN" | "UNKNOWN";
export type OutputFormat = "Excel" | "Json";
export type DataSourceType = "ApplicationDiscoveryService" | "MPA" | "Import";
export type GroupName = "ExternalId" | "ExternalSourceType";
export type Condition = "EQUALS" | "NOT_EQUALS" | "CONTAINS" | "NOT_CONTAINS";
export type StrategyRecommendation = "recommended" | "viableOption" | "notRecommended" | "potential";
export type AntipatternReportStatus = "FAILED" | "IN_PROGRESS" | "SUCCESS";
export type RecommendationReportStatus = "FAILED" | "IN_PROGRESS" | "SUCCESS";
export type SrcCodeOrDbAnalysisStatus =
  | "ANALYSIS_TO_BE_SCHEDULED"
  | "ANALYSIS_STARTED"
  | "ANALYSIS_SUCCESS"
  | "ANALYSIS_FAILED"
  | "ANALYSIS_PARTIAL_SUCCESS"
  | "UNCONFIGURED"
  | "CONFIGURED";
export type RuntimeAnalysisStatus =
  | "ANALYSIS_TO_BE_SCHEDULED"
  | "ANALYSIS_STARTED"
  | "ANALYSIS_SUCCESS"
  | "ANALYSIS_FAILED";
export type ImportFileStatus =
  | "ImportInProgress"
  | "ImportFailed"
  | "ImportPartialSuccess"
  | "ImportSuccess"
  | "DeleteInProgress"
  | "DeleteFailed"
  | "DeletePartialSuccess"
  | "DeleteSuccess";
export type VersionControl = "GITHUB" | "GITHUB_ENTERPRISE" | "AZURE_DEVOPS_GIT";
export type ResourceSubType = "Database" | "Process" | "DatabaseProcess";

/** Pagination query parameters shared by the list operations. */
export interface PaginationQuery {
  maxResults?: number | string;
  nextToken?: string;
}
/* ------------------------------------------------------------------ *
 * Shared object types
 * ------------------------------------------------------------------ */

/** The object containing information about distinct imports or groups. */
export interface Group {
  name?: GroupName;
  value?: string;
}

/** Information about all the available strategy options for a component. */
export interface StrategyOption {
  isPreferred?: boolean;
  strategy?: Strategy;
  targetDestination?: TargetDestination;
  toolName?: TransformationToolName;
}

/** Object containing source code information linked to an application component. */
export interface SourceCode {
  location?: string;
  projectName?: string;
  sourceVersion?: string;
  versionControl?: VersionControl;
}

/** The S3 bucket name and Amazon S3 key name pair. */
export interface S3Object {
  s3Bucket?: string;
  s3key?: string;
}

/** Recommendation set for an application component or server. */
export interface RecommendationSet {
  strategy?: Strategy;
  targetDestination?: TargetDestination;
  transformationTool?: {
    description?: string;
    name?: TransformationToolName;
    tranformationToolInstallationLink?: string;
  };
}

/** Object containing details about applications from Application Discovery Service. */
export interface AssociatedApplication {
  id?: string;
  name?: string;
}

/** Defines the criteria of an assessment. */
export interface AssessmentTarget {
  condition: Condition;
  name: string;
  values: string[];
}

/** Preferences for migrating an application to AWS. */
export interface ManagementPreference {
  awsManagedResources?: { targetDestination: Array<TargetDestination> };
  noPreference?: { targetDestination: Array<TargetDestination> };
  selfManageResources?: { targetDestination: Array<TargetDestination> };
}

/** Application preferences that you specify. */
export interface ApplicationPreferences {
  managementPreference?: ManagementPreference;
}

export type DatabaseManagementPreference = "AWS-managed" | "Self-manage" | "No preference";

/** Preferences for migrating a database to AWS. */
export interface DatabaseMigrationPreference {
  heterogeneous?: { targetDatabaseEngine: string[] };
  homogeneous?: { targetDatabaseEngine?: string[] };
  noPreference?: { targetDatabaseEngine: string[] };
}

/** Preferences on managing your databases on AWS. */
export interface DatabasePreferences {
  databaseManagementPreference?: DatabaseManagementPreference;
  databaseMigrationPreference?: DatabaseMigrationPreference;
}

/** Business goals that you specify. */
export interface BusinessGoals {
  licenseCostReduction?: number;
  modernizeInfrastructureWithCloudNativeTechnologies?: number;
  reduceOperationalOverheadWithManagedServices?: number;
  speedOfMigration?: number;
}

/** Rank of business goals based on priority. */
export interface PrioritizeBusinessGoals {
  businessGoals?: BusinessGoals;
}

/** Detailed information about an application component. */
export interface ApplicationComponentDetail extends JsonObject {
  analysisStatus?: SrcCodeOrDbAnalysisStatus;
  antipatternReportS3Object?: S3Object;
  antipatternReportStatus?: AntipatternReportStatus;
  antipatternReportStatusMessage?: string;
  appType?: AppType;
  associatedServerId?: string;
  id?: string;
  inclusionStatus?: InclusionStatus;
  lastAnalyzedTimestamp?: string;
  moreServerAssociationExists?: boolean;
  name?: string;
  osDriver?: string;
  osVersion?: string;
  recommendationSet?: RecommendationSet;
  resourceSubType?: ResourceSubType;
  runtimeStatus?: RuntimeAnalysisStatus;
  runtimeStatusMessage?: string;
  statusMessage?: string;
}

/** Strategy recommendation for an application component. */
export interface ApplicationComponentStrategy {
  isPreferred?: boolean;
  recommendation?: RecommendationSet;
  status?: StrategyRecommendation;
}

/** Strategy recommendation for a server. */
export interface ServerStrategy {
  isPreferred?: boolean;
  numberOfApplicationComponents?: number;
  recommendation?: RecommendationSet;
  status?: StrategyRecommendation;
}

/** Detailed information about a server. */
export interface ServerDetail extends JsonObject {
  antipatternReportS3Object?: S3Object;
  antipatternReportStatus?: AntipatternReportStatus;
  antipatternReportStatusMessage?: string;
  id?: string;
  lastAnalyzedTimestamp?: string;
  name?: string;
  recommendationSet?: RecommendationSet;
  serverType?: string;
  statusMessage?: string;
}

/** Process data collector that runs in the environment that you specify. */
export interface Collector extends JsonObject {
  collectorHealth?: string;
  collectorId?: string;
  collectorVersion?: string;
  hostName?: string;
  ipAddress?: string;
  lastActivityTimeStamp?: string;
  registeredTimeStamp?: string;
}

/** Information about the import file tasks you request. */
export interface ImportFileTaskInformation {
  completionTime?: string;
  id?: string;
  importName?: string;
  inputS3Bucket?: string;
  inputS3Key?: string;
  numberOfRecordsFailed?: number;
  numberOfRecordsSuccess?: number;
  startTime?: string;
  status?: ImportFileStatus;
  statusReportS3Bucket?: string;
  statusReportS3Key?: string;
}

/** Detailed information about an assessment. */
export interface DataCollectionDetails extends JsonObject {
  completionTime?: string;
  failed?: number;
  inProgress?: number;
  servers?: number;
  startTime?: string;
  status?: string;
  statusMessage?: string;
  success?: number;
}

/** Contains detailed information about a recommendation report. */
export interface RecommendationReportDetails {
  completionTime?: string;
  s3Bucket?: string;
  s3Keys?: string[];
  startTime?: string;
  status?: RecommendationReportStatus;
  statusMessage?: string;
}
/* ------------------------------------------------------------------ *
 * Request bodies
 * ------------------------------------------------------------------ */

export interface ListApplicationComponentsRequest extends JsonObject {
  applicationComponentCriteria?: ApplicationComponentCriteria;
  filterValue?: string;
  groupIdFilter?: Group[];
  maxResults?: number;
  nextToken?: string;
  sort?: SortOrder;
}

export interface ListServersRequest extends JsonObject {
  filterValue?: string;
  groupIdFilter?: Group[];
  maxResults?: number;
  nextToken?: string;
  serverCriteria?: ServerCriteria;
  sort?: SortOrder;
}

export interface PutPortfolioPreferencesRequest extends JsonObject {
  applicationMode?: ApplicationMode;
  applicationPreferences?: ApplicationPreferences;
  databasePreferences?: DatabasePreferences;
  prioritizeBusinessGoals?: PrioritizeBusinessGoals;
}

export interface StartAssessmentRequest extends JsonObject {
  assessmentTargets?: AssessmentTarget[];
  s3bucketForAnalysisData?: string;
  s3bucketForReportData?: string;
}

export interface StartImportFileTaskRequest extends JsonObject {
  S3Bucket: string;
  dataSourceType?: DataSourceType;
  groupId?: Group[];
  name: string;
  s3bucketForReportData?: string;
  s3key: string;
}

export interface StartRecommendationReportGenerationRequest extends JsonObject {
  groupIdFilter?: Group[];
  outputFormat?: OutputFormat;
}

export interface StopAssessmentRequest extends JsonObject {
  assessmentId: string;
}

export interface UpdateApplicationComponentConfigRequest extends JsonObject {
  appType?: AppType;
  applicationComponentId: string;
  configureOnly?: boolean;
  inclusionStatus?: InclusionStatus;
  secretsManagerKey?: string;
  sourceCodeList?: SourceCode[];
  strategyOption?: StrategyOption;
}

export interface UpdateServerConfigRequest extends JsonObject {
  serverId: string;
  strategyOption?: StrategyOption;
}

/* ------------------------------------------------------------------ *
 * Responses
 * ------------------------------------------------------------------ */

export interface GetApplicationComponentDetailsResponse extends JsonObject {
  applicationComponentDetail?: ApplicationComponentDetail;
  associatedApplications?: AssociatedApplication[];
  associatedServerIds?: string[];
  moreApplicationResource?: boolean;
}

export interface GetApplicationComponentStrategiesResponse extends JsonObject {
  applicationComponentStrategies?: ApplicationComponentStrategy[];
}

export interface GetAssessmentResponse extends JsonObject {
  assessmentTargets?: AssessmentTarget[];
  dataCollectionDetails?: DataCollectionDetails;
  id?: string;
}

export interface GetImportFileTaskResponse extends JsonObject {
  completionTime?: string;
  id?: string;
  importName?: string;
  inputS3Bucket?: string;
  inputS3Key?: string;
  numberOfRecordsFailed?: number;
  numberOfRecordsSuccess?: number;
  startTime?: string;
  status?: ImportFileStatus;
  statusReportS3Bucket?: string;
  statusReportS3Key?: string;
}

export interface GetLatestAssessmentIdResponse extends JsonObject {
  id?: string;
}

export interface GetPortfolioPreferencesResponse extends JsonObject {
  applicationMode?: ApplicationMode;
  applicationPreferences?: ApplicationPreferences;
  databasePreferences?: DatabasePreferences;
  prioritizeBusinessGoals?: PrioritizeBusinessGoals;
}

export interface GetPortfolioSummaryResponse extends JsonObject {
  assessmentSummary?: JsonObject;
}

export interface GetRecommendationReportDetailsResponse extends JsonObject {
  id?: string;
  recommendationReportDetails?: RecommendationReportDetails;
}

export interface GetServerDetailsResponse extends JsonObject {
  associatedApplications?: AssociatedApplication[];
  nextToken?: string;
  serverDetail?: ServerDetail;
}

export interface GetServerStrategiesResponse extends JsonObject {
  serverStrategies?: ServerStrategy[];
}

export interface ListApplicationComponentsResponse extends JsonObject {
  applicationComponentInfos?: ApplicationComponentDetail[];
  nextToken?: string;
}

export interface ListCollectorsResponse extends JsonObject {
  Collectors?: Collector[];
  nextToken?: string;
}

export interface ListImportFileTaskResponse extends JsonObject {
  nextToken?: string;
  taskInfos?: ImportFileTaskInformation[];
}

export interface ListServersResponse extends JsonObject {
  nextToken?: string;
  serverInfos?: ServerDetail[];
}

export interface StartAssessmentResponse extends JsonObject {
  assessmentId?: string;
}

export interface StartImportFileTaskResponse extends JsonObject {
  id?: string;
}

export interface StartRecommendationReportGenerationResponse extends JsonObject {
  id?: string;
}
/* ------------------------------------------------------------------ *
 * Endpoint catalogue (one compact row per OpenAPI operation)
 * ------------------------------------------------------------------ */

/** Method, path template and operation id of one OpenAPI operation. */
export interface EndpointDefinition {
  readonly operationId: string;
  readonly method: "GET" | "POST";
  readonly path: string;
}

/** Operation ids supported by this SDK. */
export type OperationId = string;

const ROWS: readonly string[] = [
  "GET /get-applicationcomponent-details/{applicationComponentId} GetApplicationComponentDetails",
  "GET /get-applicationcomponent-strategies/{applicationComponentId} GetApplicationComponentStrategies",
  "GET /get-assessment/{id} GetAssessment",
  "GET /get-import-file-task/{id} GetImportFileTask",
  "GET /get-latest-assessment-id GetLatestAssessmentId",
  "GET /get-portfolio-preferences GetPortfolioPreferences",
  "GET /get-portfolio-summary GetPortfolioSummary",
  "GET /get-recommendation-report-details/{id} GetRecommendationReportDetails",
  "GET /get-server-details/{serverId} GetServerDetails",
  "GET /get-server-strategies/{serverId} GetServerStrategies",
  "POST /list-applicationcomponents ListApplicationComponents",
  "GET /list-collectors ListCollectors",
  "GET /list-import-file-task ListImportFileTask",
  "POST /list-servers ListServers",
  "POST /put-portfolio-preferences PutPortfolioPreferences",
  "POST /start-assessment StartAssessment",
  "POST /start-import-file-task StartImportFileTask",
  "POST /start-recommendation-report-generation StartRecommendationReportGeneration",
  "POST /stop-assessment StopAssessment",
  "POST /update-applicationcomponent-config/ UpdateApplicationComponentConfig",
  "POST /update-server-config/ UpdateServerConfig",
];

const ENDPOINTS: readonly EndpointDefinition[] = ROWS.map((row) => {
  const [method = "GET", path = "", operationId = ""] = row.split(" ");
  return { method: method === "POST" ? "POST" : "GET", path, operationId };
});

const BY_ID: Readonly<Record<string, EndpointDefinition>> = Object.fromEntries(
  ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/**
 * Canonical operation id to OpenAPI path map. Path templates keep their
 * `{param}` placeholders exactly as written in the specification.
 */
export const OPERATION_PATHS: Readonly<Record<string, string>> = Object.freeze(
  Object.fromEntries(ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint.path]))
);

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = ENDPOINTS.map((endpoint) => ({
  method: endpoint.method,
  path: endpoint.path,
  operationId: endpoint.operationId,
}));

/* ------------------------------------------------------------------ *
 * Transport helpers
 * ------------------------------------------------------------------ */

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const QUERY_KEYS = ["maxResults", "nextToken"] as const;

type QueryValues = Record<string, string | number | boolean | undefined>;

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const raw = record.__type ?? record.code ?? record.Code;
    if (typeof raw === "string") {
      const hash = raw.indexOf("#");
      return hash < 0 ? raw : raw.slice(hash + 1);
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

/* ------------------------------------------------------------------ *
 * Client
 * ------------------------------------------------------------------ */

/**
 * Client for AWS Migration Hub Strategy Recommendations.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place and every operation is dispatched from the endpoint table, so the
 * public surface stays complete while the bundle stays tiny.
 */
export class MigrationHubStrategyClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MigrationHubStrategyClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://migrationhub-strategy.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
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

  /** Dispatches one table row with path, query and body parameters. */
  invoke(
    endpoint: EndpointDefinition,
    input: JsonObject,
    query: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = fillPath(endpoint.path, input as QueryValues);
    if (endpoint.method === "POST") {
      return this.request(endpoint.operationId, endpoint.method, appendQuery(path, query as QueryValues), input, options);
    }
    const params: JsonObject = {};
    for (const key of QUERY_KEYS) {
      if (input[key] !== undefined) {
        params[key] = input[key];
      }
    }
    return this.request(endpoint.operationId, endpoint.method, appendQuery(path, params as QueryValues), undefined, options);
  }

  private async request<T = JsonObject>(
    operationId: string,
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return (parsed === undefined ? {} : parsed) as T;
        }
        const code = errorCode(parsed);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new MigrationHubStrategyApiError(
          `HTTP ${response.status} for ${operationId}${code === undefined ? "" : ` (${code})`}`,
          response.status,
          code,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MigrationHubStrategyApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }
}
/* ------------------------------------------------------------------ *
 * Typed method surface (declarations only: erased from the bundle)
 * ------------------------------------------------------------------ */

export interface MigrationHubStrategyClient {
  getApplicationComponentDetails(
    params: { applicationComponentId: string },
    options?: RequestOptions
  ): Promise<GetApplicationComponentDetailsResponse>;
  getApplicationComponentStrategies(
    params: { applicationComponentId: string },
    options?: RequestOptions
  ): Promise<GetApplicationComponentStrategiesResponse>;
  getAssessment(params: { id: string }, options?: RequestOptions): Promise<GetAssessmentResponse>;
  getImportFileTask(
    params: { id: string },
    options?: RequestOptions
  ): Promise<GetImportFileTaskResponse>;
  getLatestAssessmentId(options?: RequestOptions): Promise<GetLatestAssessmentIdResponse>;
  getPortfolioPreferences(options?: RequestOptions): Promise<GetPortfolioPreferencesResponse>;
  getPortfolioSummary(options?: RequestOptions): Promise<GetPortfolioSummaryResponse>;
  getRecommendationReportDetails(
    params: { id: string },
    options?: RequestOptions
  ): Promise<GetRecommendationReportDetailsResponse>;
  getServerDetails(
    params: { serverId: string } & PaginationQuery,
    options?: RequestOptions
  ): Promise<GetServerDetailsResponse>;
  getServerStrategies(
    params: { serverId: string },
    options?: RequestOptions
  ): Promise<GetServerStrategiesResponse>;
  listApplicationComponents(
    body: ListApplicationComponentsRequest,
    query?: PaginationQuery,
    options?: RequestOptions
  ): Promise<ListApplicationComponentsResponse>;
  listCollectors(
    query?: PaginationQuery,
    options?: RequestOptions
  ): Promise<ListCollectorsResponse>;
  listImportFileTask(
    query?: PaginationQuery,
    options?: RequestOptions
  ): Promise<ListImportFileTaskResponse>;
  listServers(
    body: ListServersRequest,
    query?: PaginationQuery,
    options?: RequestOptions
  ): Promise<ListServersResponse>;
  putPortfolioPreferences(
    body: PutPortfolioPreferencesRequest,
    options?: RequestOptions
  ): Promise<JsonObject>;
  startAssessment(
    body: StartAssessmentRequest,
    options?: RequestOptions
  ): Promise<StartAssessmentResponse>;
  startImportFileTask(
    body: StartImportFileTaskRequest,
    options?: RequestOptions
  ): Promise<StartImportFileTaskResponse>;
  startRecommendationReportGeneration(
    body: StartRecommendationReportGenerationRequest,
    options?: RequestOptions
  ): Promise<StartRecommendationReportGenerationResponse>;
  stopAssessment(body: StopAssessmentRequest, options?: RequestOptions): Promise<JsonObject>;
  updateApplicationComponentConfig(
    body: UpdateApplicationComponentConfigRequest,
    options?: RequestOptions
  ): Promise<JsonObject>;
  updateServerConfig(body: UpdateServerConfigRequest, options?: RequestOptions): Promise<JsonObject>;
}

/** Operations that accept `maxResults` / `nextToken` query parameters. */
const QUERY_OPS = new Set([
  "GetServerDetails",
  "ListCollectors",
  "ListImportFileTask",
  "ListApplicationComponents",
  "ListServers",
]);

type Dispatch = (this: MigrationHubStrategyClient, ...args: unknown[]) => Promise<JsonObject>;

function dispatch(
  client: MigrationHubStrategyClient,
  endpoint: EndpointDefinition,
  args: unknown[]
): Promise<JsonObject> {
  const hasQuery = QUERY_OPS.has(endpoint.operationId);
  let input: JsonObject = {};
  let query: JsonObject = {};
  let options: RequestOptions | undefined;
  if (endpoint.method === "POST") {
    input = (args[0] ?? {}) as JsonObject;
    if (hasQuery) {
      query = (args[1] ?? {}) as JsonObject;
      options = args[2] as RequestOptions | undefined;
    } else {
      options = args[1] as RequestOptions | undefined;
    }
  } else if (endpoint.path.includes("{") || hasQuery) {
    input = (args[0] ?? {}) as JsonObject;
    options = args[1] as RequestOptions | undefined;
  } else {
    options = args[0] as RequestOptions | undefined;
  }
  return client.invoke(endpoint, input, query, options);
}

const prototype = MigrationHubStrategyClient.prototype as unknown as Record<string, Dispatch>;

for (const endpoint of ENDPOINTS) {
  const name = endpoint.operationId.charAt(0).toLowerCase() + endpoint.operationId.slice(1);
  prototype[name] = function (this: MigrationHubStrategyClient, ...args: unknown[]): Promise<JsonObject> {
    return dispatch(this, endpoint, args);
  };
}

/** Creates a client with the given configuration. */
export function createClient(
  config: MigrationHubStrategyClientConfig = {}
): MigrationHubStrategyClient {
  return new MigrationHubStrategyClient(config);
}

export { BY_ID as OPERATIONS };

/* ------------------------------------------------------------------ *
 * Single-flight OAuth token refresh
 * ------------------------------------------------------------------ */

/** Supplies a bearer token, refreshing it when it is missing or expired. */
export type TokenProvider = () => Promise<string | undefined>;

/** Options for {@link withSingleFlightToken}. */
export interface TokenFetchOptions {
  /** Header that receives the token. Defaults to `authorization`. */
  header?: string;
  /** Prefix prepended to the token. Defaults to `Bearer `. */
  scheme?: string;
}

/**
 * Wraps a fetch implementation so every request carries a bearer token that is
 * refreshed at most once at a time.
 *
 * Concurrent requests that need a token share one in-flight refresh instead of
 * stampeding the identity provider (the classic OAuth refresh race). A request
 * whose signal is already aborted is rejected before any network call.
 */
export function withSingleFlightToken(
  baseFetch: typeof globalThis.fetch,
  provider: TokenProvider,
  options: TokenFetchOptions = {}
): typeof globalThis.fetch {
  const header = options.header ?? "authorization";
  const scheme = options.scheme ?? "Bearer ";
  let inFlight: Promise<string | undefined> | null = null;

  const refresh = (): Promise<string | undefined> => {
    if (inFlight !== null) {
      return inFlight;
    }
    const pending = Promise.resolve().then(provider);
    inFlight = pending;
    const clear = (): void => {
      inFlight = null;
    };
    pending.then(clear, clear);
    return pending;
  };

  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (init?.signal?.aborted === true) {
      throw new DOMException("The operation was aborted.", "AbortError");
    }
    const token = await refresh();
    const headers = new Headers(init?.headers);
    if (token !== undefined && token.length > 0) {
      headers.set(header, `${scheme}${token}`);
    }
    return baseFetch(input, { ...init, headers });
  };

  return impl as typeof globalThis.fetch;
}
