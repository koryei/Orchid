/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Run History API
 * (`apisguru-apis-azure.com-machinelearningservices-runhistory-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const WORKSPACE_ROOT =
  "/history/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";
const EXPERIMENT_ROOT = `${WORKSPACE_ROOT}/experiments/{experimentName}`;
const RUN_ROOT = `${EXPERIMENT_ROOT}/runs/{runId}`;
const ARTIFACT_ROOT = `${RUN_ROOT}/artifacts`;

/** 100% of the operations defined in the Run History OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `${WORKSPACE_ROOT}/experimentids/{experimentId}`, operationId: "Experiments_GetById" },
  { method: "PATCH", path: `${WORKSPACE_ROOT}/experimentids/{experimentId}`, operationId: "Experiments_Update" },
  {
    method: "DELETE",
    path: `${WORKSPACE_ROOT}/experimentids/{experimentId}/tags`,
    operationId: "Experiments_DeleteTags",
  },
  { method: "GET", path: EXPERIMENT_ROOT, operationId: "Experiments_Get" },
  { method: "POST", path: EXPERIMENT_ROOT, operationId: "Experiments_Create" },
  { method: "POST", path: `${EXPERIMENT_ROOT}/batch/events`, operationId: "Events_BatchPost" },
  { method: "PATCH", path: `${EXPERIMENT_ROOT}/batch/runs`, operationId: "Runs_BatchAddOrModify" },
  { method: "GET", path: `${EXPERIMENT_ROOT}/metrics/{metricId}`, operationId: "RunMetrics_Get" },
  { method: "POST", path: `${EXPERIMENT_ROOT}/metrics:query`, operationId: "RunMetrics_GetByQuery" },
  { method: "GET", path: RUN_ROOT, operationId: "Runs_Get" },
  { method: "PATCH", path: RUN_ROOT, operationId: "Runs_Patch" },
  { method: "GET", path: ARTIFACT_ROOT, operationId: "RunArtifacts_ListInContainer" },
  { method: "GET", path: `${ARTIFACT_ROOT}/artifacturi`, operationId: "RunArtifacts_GetSasUri" },
  { method: "POST", path: `${ARTIFACT_ROOT}/batch/metadata`, operationId: "RunArtifacts_BatchCreateEmptyArtifacts" },
  { method: "GET", path: `${ARTIFACT_ROOT}/contentinfo`, operationId: "RunArtifacts_GetContentInformation" },
  { method: "GET", path: `${ARTIFACT_ROOT}/metadata`, operationId: "RunArtifacts_GetById" },
  { method: "GET", path: `${ARTIFACT_ROOT}/path`, operationId: "RunArtifacts_ListInPath" },
  { method: "GET", path: `${ARTIFACT_ROOT}/prefix/contentinfo`, operationId: "RunArtifacts_ListSasByPrefix" },
  { method: "POST", path: `${RUN_ROOT}/batch/metrics`, operationId: "RunMetrics_BatchPost" },
  { method: "GET", path: `${RUN_ROOT}/children`, operationId: "Runs_GetChild" },
  { method: "GET", path: `${RUN_ROOT}/details`, operationId: "Runs_GetDetails" },
  { method: "POST", path: `${RUN_ROOT}/events`, operationId: "Events_Post" },
  { method: "POST", path: `${RUN_ROOT}/metrics`, operationId: "RunMetrics_Post" },
  { method: "DELETE", path: `${RUN_ROOT}/tags`, operationId: "Runs_DeleteTags" },
  { method: "POST", path: `${EXPERIMENT_ROOT}/runs:query`, operationId: "Runs_GetByQuery" },
  { method: "POST", path: `${WORKSPACE_ROOT}/experiments:query`, operationId: "Experiments_GetByQuery" },
];

/** Identifies the Azure workspace every operation is scoped to. */
export interface WorkspaceScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly workspaceName: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Details of an Experiment. */
export interface Experiment {
  readonly archivedTime?: string;
  readonly createdUtc?: string;
  readonly description?: string;
  readonly experimentId?: string;
  readonly latestCreatedRunCreatedUtc?: string;
  readonly latestCreatedRunId?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Payload accepted when updating an Experiment. */
export interface ModifyExperiment {
  readonly archive?: boolean;
  readonly description?: string;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Payload accepted when deleting Experiment tags. */
export interface DeleteTagsCommand {
  readonly tags?: readonly string[];
}

/** The envelope used to post event data. */
export interface BaseEvent {
  readonly data?: Readonly<Record<string, unknown>>;
  readonly name?: string;
  readonly timestamp?: string;
}

/** A batch of events. */
export interface BatchEventCommand {
  readonly events?: readonly BaseEvent[];
}

/** One errored event of a batch post. */
export interface KeyValuePairBaseEventErrorResponse {
  readonly key?: BaseEvent;
  readonly value?: ErrorResponse;
}

/** Result of a batch event post. */
export interface BatchEventCommandResult {
  readonly errors?: readonly KeyValuePairBaseEventErrorResponse[];
}

/** A create/modify Run payload. */
export interface CreateRun {
  readonly cancelUri?: string;
  readonly createdFrom?: CreatedFrom;
  readonly dataContainerId?: string;
  readonly description?: string;
  readonly diagnosticsUri?: string;
  readonly endTimeUtc?: string;
  readonly heartbeatEnabled?: boolean;
  readonly hidden?: boolean;
  readonly name?: string;
  readonly options?: RunOptions;
  readonly parentRunId?: string;
  readonly properties?: Readonly<Record<string, string>>;
  readonly runDefinition?: Readonly<Record<string, unknown>>;
  readonly runId?: string;
  readonly runType?: string;
  readonly scriptName?: string;
  readonly startTimeUtc?: string;
  readonly status?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly target?: string;
}

/** Origin metadata of a Run. */
export interface CreatedFrom {
  readonly location?: string;
  readonly locationType?: "ArtifactId";
  readonly type?: "Notebook";
}

/** Run creation options. */
export interface RunOptions {
  readonly generateDataContainerIdIfNotSpecified?: boolean;
}

/** Identity that created a Run. */
export interface CreatedBy {
  readonly userName?: string;
  readonly userObjectId?: string;
  readonly userTenantId?: string;
}

/** One warning attached to a Run. */
export interface RunDetailsWarning {
  readonly message?: string;
  readonly source?: string;
}

/** The definition of a Run. */
export interface Run {
  readonly cancelUri?: string;
  readonly createdBy?: CreatedBy;
  readonly createdFrom?: CreatedFrom;
  readonly createdUtc?: string;
  readonly dataContainerId?: string;
  readonly description?: string;
  readonly diagnosticsUri?: string;
  readonly endTimeUtc?: string;
  readonly error?: ErrorResponse;
  readonly experimentId?: string;
  readonly heartbeatEnabled?: boolean;
  readonly hidden?: boolean;
  readonly name?: string;
  readonly options?: RunOptions;
  readonly parentRunId?: string;
  readonly properties?: Readonly<Record<string, string>>;
  readonly revision?: number;
  readonly rootRunId?: string;
  readonly runDefinition?: Readonly<Record<string, unknown>>;
  readonly runId?: string;
  readonly runNumber?: number;
  readonly runType?: string;
  readonly scriptName?: string;
  readonly startTimeUtc?: string;
  readonly status?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly target?: string;
  readonly token?: string;
  readonly tokenExpiryTimeUtc?: string;
  readonly userId?: string;
  readonly warnings?: readonly RunDetailsWarning[];
}

/** The details of a Run. */
export interface RunDetails {
  readonly endTimeUtc?: string;
  readonly error?: ErrorResponse;
  readonly logFiles?: Readonly<Record<string, string>>;
  readonly parentRunId?: string;
  readonly properties?: Readonly<Record<string, string>>;
  readonly revision?: number;
  readonly runDefinition?: Readonly<Record<string, unknown>>;
  readonly runId?: string;
  readonly startTimeUtc?: string;
  readonly status?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly target?: string;
  readonly warnings?: readonly RunDetailsWarning[];
}

/** A batch of Runs to add or modify. */
export interface BatchAddOrModifyRunRequest {
  readonly runs?: readonly CreateRun[];
}

/** Result of a batch Run add/modify. */
export interface BatchAddOrModifyRunResult {
  readonly errors?: Readonly<Record<string, ErrorResponse>>;
  readonly runs?: Readonly<Record<string, Run>>;
}

/** The schema of a metric property. */
export interface MetricSchemaProperty {
  readonly name?: string;
  readonly propertyId?: string;
  readonly type?: string;
}

/** The schema of a Metric. */
export interface MetricSchema {
  readonly numProperties?: number;
  readonly properties?: readonly MetricSchemaProperty[];
}

/** A logged Metric. */
export interface Metric {
  readonly cells?: readonly Readonly<Record<string, unknown>>[];
  readonly createdUtc?: string;
  readonly dataContainerId?: string;
  readonly dataLocation?: string;
  readonly description?: string;
  readonly label?: string;
  readonly metricId?: string;
  readonly metricType?: string;
  readonly name?: string;
  readonly numCells?: number;
  readonly schema?: MetricSchema;
}

/** A Metric returned for a Run. */
export interface RunMetric extends Metric {
  readonly runId?: string;
}

/** A batch of Metrics. */
export interface BatchMetric {
  readonly values?: readonly Metric[];
}

/** Query parameters used for sorting and filtering collections. */
export interface QueryParams {
  readonly continuationToken?: string;
  readonly filter?: string;
  readonly orderBy?: string;
  readonly top?: number;
}

/** A paginated collection. */
export interface Paginated<T> {
  readonly continuationToken?: string;
  readonly nextLink?: string;
  readonly value?: readonly T[];
}

/** A paginated list of Artifacts. */
export type PaginatedArtifactList = Paginated<Artifact>;

/** A paginated list of Artifact content information. */
export type PaginatedArtifactContentInformationList = Paginated<ArtifactContentInformation>;

/** A paginated list of Experiments. */
export type PaginatedExperimentList = Paginated<Experiment>;

/** A paginated list of Runs. */
export type PaginatedRunList = Paginated<Run>;

/** A paginated list of RunMetrics. */
export type PaginatedRunMetricList = Paginated<RunMetric>;

/** The data path of an Artifact. */
export interface DataPath {
  readonly dataStoreName?: string;
  readonly relativePath?: string;
  readonly sqlDataPath?: SqlDataPath;
}

/** A SQL backed data path. */
export interface SqlDataPath {
  readonly sqlQuery?: string;
  readonly sqlStoredProcedureName?: string;
  readonly sqlStoredProcedureParams?: readonly StoredProcedureParameter[];
  readonly sqlTableName?: string;
}

/** One stored procedure parameter. */
export interface StoredProcedureParameter {
  readonly name?: string;
  readonly type?: "String" | "Int" | "Decimal" | "Guid" | "Boolean" | "Date";
  readonly value?: string;
}

/** Details of an Artifact. */
export interface Artifact {
  readonly artifactId?: string;
  readonly container?: string;
  readonly createdTime?: string;
  readonly dataPath?: DataPath;
  readonly etag?: string;
  readonly origin?: string;
  readonly path?: string;
}

/** Details of an Artifact content information entry. */
export interface ArtifactContentInformation {
  readonly container?: string;
  readonly contentUri?: string;
  readonly origin?: string;
  readonly path?: string;
}

/** One Artifact path. */
export interface ArtifactPath {
  readonly path: string;
}

/** A list of Artifact paths. */
export interface ArtifactPathList {
  readonly paths: readonly ArtifactPath[];
}

/** Result of a batch empty Artifact creation. */
export interface BatchArtifactContentInformationResult {
  readonly artifactContentInformation?: Readonly<Record<string, ArtifactContentInformation>>;
  readonly artifacts?: Readonly<Record<string, Artifact>>;
  readonly errors?: Readonly<Record<string, ErrorResponse>>;
}

/** One error detail. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** A nested error. */
export interface InnerErrorResponse {
  readonly code?: string;
  readonly innerError?: InnerErrorResponse;
}

/** The root error. */
export interface RootError {
  readonly code?: string;
  readonly details?: readonly ErrorDetails[];
  readonly innerError?: InnerErrorResponse;
  readonly message?: string;
  readonly target?: string;
}

/** The error response envelope. */
export interface ErrorResponse {
  readonly correlation?: Readonly<Record<string, string>>;
  readonly environment?: string;
  readonly error?: RootError;
  readonly location?: string;
  readonly time?: string;
}

/** Optional query settings of {@link RunHistoryClient.queryRunMetrics}. */
export interface MetricQueryOptions {
  readonly mergeStrategyType?: "Default" | "None" | "MergeToVector";
  readonly mergeStrategyOptions?: "None" | "ReportUnmergedMetricsValues";
  readonly mergeStrategySettingsVersion?: string;
  readonly mergeStrategySettingsSelectMetrics?:
    | "SelectAll"
    | "SelectByFirstValueSchema"
    | "SelectByFirstValueSchemaMergeNumericValues";
}

/** Optional query settings of {@link RunHistoryClient.getChildRuns}. */
export interface ChildRunsQuery {
  readonly filter?: string;
  readonly continuationToken?: string;
  readonly orderBy?: readonly string[];
  readonly sortOrder?: "Asc" | "Desc";
  readonly top?: number;
  readonly count?: boolean;
}

/** Constructor options for {@link RunHistoryClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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

const DEFAULT_BASE_URL = "https://azure.local";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

interface SendOptions {
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error(`Invalid path parameter: ${key}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid path parameter: ${key}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    return encodeSegment(key, params[key] ?? "");
  });
}

function scopeParams(scope: WorkspaceScope): Readonly<Record<string, string>> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    workspaceName: scope.workspaceName,
  };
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
 * Typed client for the Azure Machine Learning Run History API.
 *
 * @example
 * const client = new RunHistoryClient({ token: process.env.AZURE_TOKEN });
 * const experiment = await client.getExperiment(
 *   { subscriptionId, resourceGroupName, workspaceName },
 *   "my-experiment"
 * );
 */
export class RunHistoryClient {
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
    this.timeoutMs = options.timeoutMs ?? 15_000;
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
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, item);
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /experimentids/{experimentId}` - get details of an Experiment. */
  async getExperimentById(scope: WorkspaceScope, experimentId: string, options: RequestOptions = {}): Promise<Experiment> {
    const path = fillPath(`${WORKSPACE_ROOT}/experimentids/{experimentId}`, {
      ...scopeParams(scope),
      experimentId,
    });
    return this.send<Experiment>("GET", path, { signal: options.signal });
  }

  /** `PATCH /experimentids/{experimentId}` - update details of an Experiment. */
  async updateExperiment(
    scope: WorkspaceScope,
    experimentId: string,
    body: ModifyExperiment,
    options: RequestOptions = {}
  ): Promise<Experiment> {
    const path = fillPath(`${WORKSPACE_ROOT}/experimentids/{experimentId}`, {
      ...scopeParams(scope),
      experimentId,
    });
    return this.send<Experiment>("PATCH", path, { body, signal: options.signal });
  }

  /** `DELETE /experimentids/{experimentId}/tags` - delete a list of tags. */
  async deleteExperimentTags(
    scope: WorkspaceScope,
    experimentId: string,
    body: DeleteTagsCommand,
    options: RequestOptions = {}
  ): Promise<Experiment> {
    const path = fillPath(`${WORKSPACE_ROOT}/experimentids/{experimentId}/tags`, {
      ...scopeParams(scope),
      experimentId,
    });
    return this.send<Experiment>("DELETE", path, { body, signal: options.signal });
  }

  /** `GET /experiments/{experimentName}` - get details of an Experiment by name. */
  async getExperiment(scope: WorkspaceScope, experimentName: string, options: RequestOptions = {}): Promise<Experiment> {
    const path = fillPath(EXPERIMENT_ROOT, { ...scopeParams(scope), experimentName });
    return this.send<Experiment>("GET", path, { signal: options.signal });
  }

  /** `POST /experiments/{experimentName}` - create a new Experiment. */
  async createExperiment(
    scope: WorkspaceScope,
    experimentName: string,
    options: RequestOptions = {}
  ): Promise<Experiment> {
    const path = fillPath(EXPERIMENT_ROOT, { ...scopeParams(scope), experimentName });
    return this.send<Experiment>("POST", path, { signal: options.signal });
  }

  /** `POST /experiments/{experimentName}/batch/events` - batch post event data. */
  async batchPostEvents(
    scope: WorkspaceScope,
    experimentName: string,
    body: BatchEventCommand,
    options: RequestOptions = {}
  ): Promise<BatchEventCommandResult> {
    const path = fillPath(`${EXPERIMENT_ROOT}/batch/events`, { ...scopeParams(scope), experimentName });
    return this.send<BatchEventCommandResult>("POST", path, { body, signal: options.signal });
  }

  /** `PATCH /experiments/{experimentName}/batch/runs` - add or modify a batch of Runs. */
  async batchAddOrModifyRuns(
    scope: WorkspaceScope,
    experimentName: string,
    body: BatchAddOrModifyRunRequest,
    options: RequestOptions = {}
  ): Promise<BatchAddOrModifyRunResult> {
    const path = fillPath(`${EXPERIMENT_ROOT}/batch/runs`, { ...scopeParams(scope), experimentName });
    return this.send<BatchAddOrModifyRunResult>("PATCH", path, { body, signal: options.signal });
  }

  /** `GET /experiments/{experimentName}/metrics/{metricId}` - get Metric details. */
  async getRunMetric(
    scope: WorkspaceScope,
    experimentName: string,
    metricId: string,
    options: RequestOptions = {}
  ): Promise<RunMetric> {
    const path = fillPath(`${EXPERIMENT_ROOT}/metrics/{metricId}`, {
      ...scopeParams(scope),
      experimentName,
      metricId,
    });
    return this.send<RunMetric>("GET", path, { signal: options.signal });
  }

  /** `POST /experiments/{experimentName}/metrics:query` - query Run Metrics. */
  async queryRunMetrics(
    scope: WorkspaceScope,
    experimentName: string,
    body: QueryParams,
    params: MetricQueryOptions = {},
    options: RequestOptions = {}
  ): Promise<PaginatedRunMetricList> {
    const path = fillPath(`${EXPERIMENT_ROOT}/metrics:query`, { ...scopeParams(scope), experimentName });
    return this.send<PaginatedRunMetricList>("POST", path, {
      query: {
        MergeStrategyType: params.mergeStrategyType,
        MergeStrategyOptions: params.mergeStrategyOptions,
        "MergeStrategySettings.Version": params.mergeStrategySettingsVersion,
        "MergeStrategySettings.SelectMetrics": params.mergeStrategySettingsSelectMetrics,
      },
      body,
      signal: options.signal,
    });
  }

  /** `GET /experiments/{experimentName}/runs/{runId}` - get Run details. */
  async getRun(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    options: RequestOptions = {}
  ): Promise<Run> {
    const path = fillPath(RUN_ROOT, { ...scopeParams(scope), experimentName, runId });
    return this.send<Run>("GET", path, { signal: options.signal });
  }

  /** `PATCH /experiments/{experimentName}/runs/{runId}` - add or modify a Run. */
  async patchRun(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    body: CreateRun,
    options: RequestOptions = {}
  ): Promise<Run> {
    const path = fillPath(RUN_ROOT, { ...scopeParams(scope), experimentName, runId });
    return this.send<Run>("PATCH", path, { body, signal: options.signal });
  }

  /** `GET /runs/{runId}/artifacts` - list Artifacts in the Run container. */
  async listArtifactsInContainer(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    continuationToken?: string,
    options: RequestOptions = {}
  ): Promise<PaginatedArtifactList> {
    const path = fillPath(ARTIFACT_ROOT, { ...scopeParams(scope), experimentName, runId });
    return this.send<PaginatedArtifactList>("GET", path, {
      query: { continuationToken },
      signal: options.signal,
    });
  }

  /** `GET /runs/{runId}/artifacts/artifacturi` - get the SAS URI of an Artifact. */
  async getArtifactSasUri(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    path?: string,
    options: RequestOptions = {}
  ): Promise<string> {
    const target = fillPath(`${ARTIFACT_ROOT}/artifacturi`, { ...scopeParams(scope), experimentName, runId });
    return this.send<string>("GET", target, { query: { path }, signal: options.signal });
  }

  /** `POST /runs/{runId}/artifacts/batch/metadata` - create a batch of empty Artifacts. */
  async batchCreateEmptyArtifacts(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    body: ArtifactPathList,
    options: RequestOptions = {}
  ): Promise<BatchArtifactContentInformationResult> {
    const path = fillPath(`${ARTIFACT_ROOT}/batch/metadata`, { ...scopeParams(scope), experimentName, runId });
    return this.send<BatchArtifactContentInformationResult>("POST", path, { body, signal: options.signal });
  }

  /** `GET /runs/{runId}/artifacts/contentinfo` - get Artifact content information. */
  async getArtifactContentInformation(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    path?: string,
    options: RequestOptions = {}
  ): Promise<ArtifactContentInformation> {
    const target = fillPath(`${ARTIFACT_ROOT}/contentinfo`, { ...scopeParams(scope), experimentName, runId });
    return this.send<ArtifactContentInformation>("GET", target, { query: { path }, signal: options.signal });
  }

  /** `GET /runs/{runId}/artifacts/metadata` - get an Artifact by path. */
  async getArtifactById(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    path?: string,
    options: RequestOptions = {}
  ): Promise<Artifact> {
    const target = fillPath(`${ARTIFACT_ROOT}/metadata`, { ...scopeParams(scope), experimentName, runId });
    return this.send<Artifact>("GET", target, { query: { path }, signal: options.signal });
  }

  /** `GET /runs/{runId}/artifacts/path` - list Artifacts under a path. */
  async listArtifactsInPath(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    path?: string,
    continuationToken?: string,
    options: RequestOptions = {}
  ): Promise<PaginatedArtifactList> {
    const target = fillPath(`${ARTIFACT_ROOT}/path`, { ...scopeParams(scope), experimentName, runId });
    return this.send<PaginatedArtifactList>("GET", target, {
      query: { path, continuationToken },
      signal: options.signal,
    });
  }

  /** `GET /runs/{runId}/artifacts/prefix/contentinfo` - list SAS entries by prefix. */
  async listArtifactSasByPrefix(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    path?: string,
    continuationToken?: string,
    options: RequestOptions = {}
  ): Promise<PaginatedArtifactContentInformationList> {
    const target = fillPath(`${ARTIFACT_ROOT}/prefix/contentinfo`, {
      ...scopeParams(scope),
      experimentName,
      runId,
    });
    return this.send<PaginatedArtifactContentInformationList>("GET", target, {
      query: { path, continuationToken },
      signal: options.signal,
    });
  }

  /** `POST /runs/{runId}/batch/metrics` - post a batch of Metrics. */
  async batchPostMetrics(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    body: BatchMetric,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${RUN_ROOT}/batch/metrics`, { ...scopeParams(scope), experimentName, runId });
    await this.sendRaw("POST", path, { body, signal: options.signal });
  }

  /** `GET /runs/{runId}/children` - list child Runs. */
  async getChildRuns(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    params: ChildRunsQuery = {},
    options: RequestOptions = {}
  ): Promise<PaginatedRunList> {
    const path = fillPath(`${RUN_ROOT}/children`, { ...scopeParams(scope), experimentName, runId });
    return this.send<PaginatedRunList>("GET", path, {
      query: {
        "$filter": params.filter,
        "$continuationtoken": params.continuationToken,
        "$orderby": params.orderBy,
        "$sortorder": params.sortOrder,
        "$top": params.top,
        "$count": params.count,
      },
      signal: options.signal,
    });
  }

  /** `GET /runs/{runId}/details` - get Run details. */
  async getRunDetails(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    options: RequestOptions = {}
  ): Promise<RunDetails> {
    const path = fillPath(`${RUN_ROOT}/details`, { ...scopeParams(scope), experimentName, runId });
    return this.send<RunDetails>("GET", path, { signal: options.signal });
  }

  /** `POST /runs/{runId}/events` - post event data to a Run. */
  async postEvent(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    body: BaseEvent,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${RUN_ROOT}/events`, { ...scopeParams(scope), experimentName, runId });
    await this.sendRaw("POST", path, { body, signal: options.signal });
  }

  /** `POST /runs/{runId}/metrics` - post a Metric to a Run. */
  async postMetric(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    body: Metric,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(`${RUN_ROOT}/metrics`, { ...scopeParams(scope), experimentName, runId });
    await this.sendRaw("POST", path, { body, signal: options.signal });
  }

  /** `DELETE /runs/{runId}/tags` - delete a list of tags from a Run. */
  async deleteRunTags(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    tags: readonly string[],
    options: RequestOptions = {}
  ): Promise<Run> {
    const path = fillPath(`${RUN_ROOT}/tags`, { ...scopeParams(scope), experimentName, runId });
    return this.send<Run>("DELETE", path, { body: tags, signal: options.signal });
  }

  /** `POST /experiments/{experimentName}/runs:query` - query Runs of an Experiment. */
  async queryRuns(
    scope: WorkspaceScope,
    experimentName: string,
    body: QueryParams,
    options: RequestOptions = {}
  ): Promise<PaginatedRunList> {
    const path = fillPath(`${EXPERIMENT_ROOT}/runs:query`, { ...scopeParams(scope), experimentName });
    return this.send<PaginatedRunList>("POST", path, { body, signal: options.signal });
  }

  /** `POST /experiments:query` - query Experiments of a workspace. */
  async queryExperiments(
    scope: WorkspaceScope,
    body: QueryParams,
    options: RequestOptions = {}
  ): Promise<PaginatedExperimentList> {
    const path = fillPath(`${WORKSPACE_ROOT}/experiments:query`, scopeParams(scope));
    return this.send<PaginatedExperimentList>("POST", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, options.query);
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new RunHistoryClient(options)`. */
export function createClient(options: ClientOptions = {}): RunHistoryClient {
  return new RunHistoryClient(options);
}
