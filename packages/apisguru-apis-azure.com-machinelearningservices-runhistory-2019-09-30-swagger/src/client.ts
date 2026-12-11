/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Run History API.
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const WS_PATH =
  "/history/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";
const EXPERIMENT_ID_PATH = `${WS_PATH}/experimentids/{experimentId}`;
const EXPERIMENT_PATH = `${WS_PATH}/experiments/{experimentName}`;
const RUN_PATH = `${EXPERIMENT_PATH}/runs/{runId}`;
const ARTIFACT_PATH = `${RUN_PATH}/artifacts`;

/** Compact route table: `[method, path template, operationId]`. */
const ROUTES: readonly (readonly [string, string, string])[] = [
  ["GET", EXPERIMENT_ID_PATH, "Experiments_GetById"],
  ["PATCH", EXPERIMENT_ID_PATH, "Experiments_Update"],
  ["DELETE", `${EXPERIMENT_ID_PATH}/tags`, "Experiments_DeleteTags"],
  ["GET", EXPERIMENT_PATH, "Experiments_Get"],
  ["POST", EXPERIMENT_PATH, "Experiments_Create"],
  ["POST", `${EXPERIMENT_PATH}/batch/events`, "Events_BatchPost"],
  ["PATCH", `${EXPERIMENT_PATH}/batch/runs`, "Runs_BatchAddOrModify"],
  ["GET", `${EXPERIMENT_PATH}/metrics/{metricId}`, "RunMetrics_Get"],
  ["POST", `${EXPERIMENT_PATH}/metrics:query`, "RunMetrics_GetByQuery"],
  ["GET", RUN_PATH, "Runs_Get"],
  ["PATCH", RUN_PATH, "Runs_Patch"],
  ["GET", ARTIFACT_PATH, "RunArtifacts_ListInContainer"],
  ["GET", `${ARTIFACT_PATH}/artifacturi`, "RunArtifacts_GetSasUri"],
  ["POST", `${ARTIFACT_PATH}/batch/metadata`, "RunArtifacts_BatchCreateEmptyArtifacts"],
  ["GET", `${ARTIFACT_PATH}/contentinfo`, "RunArtifacts_GetContentInformation"],
  ["GET", `${ARTIFACT_PATH}/metadata`, "RunArtifacts_GetById"],
  ["GET", `${ARTIFACT_PATH}/path`, "RunArtifacts_ListInPath"],
  ["GET", `${ARTIFACT_PATH}/prefix/contentinfo`, "RunArtifacts_ListSasByPrefix"],
  ["POST", `${RUN_PATH}/batch/metrics`, "RunMetrics_BatchPost"],
  ["GET", `${RUN_PATH}/children`, "Runs_GetChild"],
  ["GET", `${RUN_PATH}/details`, "Runs_GetDetails"],
  ["POST", `${RUN_PATH}/events`, "Events_Post"],
  ["POST", `${RUN_PATH}/metrics`, "RunMetrics_Post"],
  ["DELETE", `${RUN_PATH}/tags`, "Runs_DeleteTags"],
  ["POST", `${EXPERIMENT_PATH}/runs:query`, "Runs_GetByQuery"],
  ["POST", `${WS_PATH}/experiments:query`, "Experiments_GetByQuery"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
/** Value accepted as a single query-string parameter. */
export type QueryScalar = string | number | boolean | null | undefined;
/** Value accepted as a query-string parameter (arrays expand to repeated keys). */
export type QueryValue = QueryScalar | readonly (string | number)[];
/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;
/** Dictionary of string values, as used by tags and properties. */
export type StringDictionary = Record<string, string>;

/** Details of an Artifact. */
export interface Artifact {
  artifactId?: string;
  container?: string;
  createdTime?: string;
  dataPath?: DataPath;
  etag?: string;
  origin?: string;
  path?: string;
}

/** Details of an Artifact Content Information. */
export interface ArtifactContentInformation {
  container?: string;
  contentUri?: string;
  origin?: string;
  path?: string;
}

/** Details of an Artifact Path. */
export interface ArtifactPath {
  path: string;
}

/** Contains list of Artifact Paths. */
export interface ArtifactPathList {
  paths: ArtifactPath[];
}

/** Base event envelope used to post event data to the Event controller. */
export interface BaseEvent {
  data?: Record<string, unknown>;
  name?: string;
  timestamp?: string;
}

/** Batch of runs requested for an add-or-modify operation. */
export interface BatchAddOrModifyRunRequest {
  runs?: CreateRun[];
}

/** Result of a batch add-or-modify run operation. */
export interface BatchAddOrModifyRunResult {
  errors?: Record<string, ErrorResponse>;
  runs?: Record<string, Run>;
}

/** Results of a batch artifact content information request. */
export interface BatchArtifactContentInformationResult {
  artifactContentInformation?: Record<string, ArtifactContentInformation>;
  artifacts?: Record<string, Artifact>;
  errors?: Record<string, ErrorResponse>;
}

/** Command payload carrying a batch of events. */
export interface BatchEventCommand {
  events?: BaseEvent[];
}

/** Result of a batch event post. */
export interface BatchEventCommandResult {
  errors?: KeyValuePairBaseEventErrorResponse[];
}

/** Command payload carrying a batch of metrics. */
export interface BatchMetric {
  values?: Metric[];
}

/** Payload for creating or modifying a run. */
export interface CreateRun {
  cancelUri?: string;
  createdFrom?: CreatedFrom;
  dataContainerId?: string;
  description?: string;
  diagnosticsUri?: string;
  endTimeUtc?: string;
  heartbeatEnabled?: boolean;
  hidden?: boolean;
  name?: string;
  options?: RunOptions;
  parentRunId?: string;
  properties?: StringDictionary;
  runDefinition?: Record<string, unknown>;
  runId?: string;
  runType?: string;
  scriptName?: string;
  startTimeUtc?: string;
  status?: string;
  tags?: StringDictionary;
  target?: string;
}

/** Identity that created a resource. */
export interface CreatedBy {
  userName?: string;
  userObjectId?: string;
  userTenantId?: string;
}

/** Origin descriptor of a run. */
export interface CreatedFrom {
  location?: string;
  locationType?: "ArtifactId";
  type?: "Notebook";
}

/** Storage location of run data. */
export interface DataPath {
  dataStoreName?: string;
  relativePath?: string;
  sqlDataPath?: SqlDataPath;
}

/** Command payload for deleting experiment tags. */
export interface DeleteTagsCommand {
  tags?: string[];
}

/** The error details. */
export interface ErrorDetails {
  code?: string;
  message?: string;
  target?: string;
}

/** The error response. */
export interface ErrorResponse {
  correlation?: StringDictionary;
  environment?: string;
  error?: RootError;
  location?: string;
  time?: string;
}

/** An Experiment in a workspace. */
export interface Experiment {
  archivedTime?: string;
  createdUtc?: string;
  description?: string;
  experimentId?: string;
  latestCreatedRunCreatedUtc?: string;
  latestCreatedRunId?: string;
  name?: string;
  tags?: StringDictionary;
}

/** A nested structure of errors. */
export interface InnerErrorResponse {
  code?: string;
  innerError?: InnerErrorResponse;
}

/** A key/value pair of an event and the error it produced. */
export interface KeyValuePairBaseEventErrorResponse {
  key?: BaseEvent;
  value?: ErrorResponse;
}

/** A logged metric. */
export interface Metric {
  cells?: Record<string, unknown>[];
  createdUtc?: string;
  dataContainerId?: string;
  dataLocation?: string;
  description?: string;
  label?: string;
  metricId?: string;
  metricType?: string;
  name?: string;
  numCells?: number;
  schema?: MetricSchema;
}

/** Schema describing the properties of a metric. */
export interface MetricSchema {
  numProperties?: number;
  properties?: MetricSchemaProperty[];
}

/** One property of a metric schema. */
export interface MetricSchemaProperty {
  name?: string;
  propertyId?: string;
  type?: string;
}

/** Payload used to update an experiment. */
export interface ModifyExperiment {
  archive?: boolean;
  description?: string;
  tags?: StringDictionary;
}

/** A paginated collection. */
export interface PaginatedResult<T> {
  continuationToken?: string;
  nextLink?: string;
  value?: T[];
}

/** A paginated list of ArtifactContentInformations. */
export type PaginatedArtifactContentInformationList = PaginatedResult<ArtifactContentInformation>;
/** A paginated list of Artifacts. */
export type PaginatedArtifactList = PaginatedResult<Artifact>;
/** A paginated list of Experiments. */
export type PaginatedExperimentList = PaginatedResult<Experiment>;
/** A paginated list of Runs. */
export type PaginatedRunList = PaginatedResult<Run>;
/** A paginated list of RunMetrics. */
export type PaginatedRunMetricList = PaginatedResult<RunMetric>;

/** The set of supported filters. */
export interface QueryParams {
  continuationToken?: string;
  filter?: string;
  orderBy?: string;
  top?: number;
}

/** The root error. */
export interface RootError {
  code?: string;
  details?: ErrorDetails[];
  innerError?: InnerErrorResponse;
  message?: string;
  target?: string;
}

/** The definition of a Run. */
export interface Run {
  cancelUri?: string;
  createdBy?: CreatedBy;
  createdFrom?: CreatedFrom;
  createdUtc?: string;
  dataContainerId?: string;
  description?: string;
  diagnosticsUri?: string;
  endTimeUtc?: string;
  error?: ErrorResponse;
  experimentId?: string;
  heartbeatEnabled?: boolean;
  hidden?: boolean;
  name?: string;
  options?: RunOptions;
  parentRunId?: string;
  properties?: StringDictionary;
  revision?: number;
  rootRunId?: string;
  runDefinition?: Record<string, unknown>;
  runId?: string;
  runNumber?: number;
  runType?: string;
  scriptName?: string;
  startTimeUtc?: string;
  status?: string;
  tags?: StringDictionary;
  target?: string;
  token?: string;
  tokenExpiryTimeUtc?: string;
  userId?: string;
  warnings?: RunDetailsWarning[];
}

/** The details of a run. */
export interface RunDetails {
  endTimeUtc?: string;
  error?: ErrorResponse;
  logFiles?: StringDictionary;
  parentRunId?: string;
  properties?: StringDictionary;
  revision?: number;
  runDefinition?: Record<string, unknown>;
  runId?: string;
  startTimeUtc?: string;
  status?: string;
  tags?: StringDictionary;
  target?: string;
  warnings?: RunDetailsWarning[];
}

/** A warning emitted while a run executed. */
export interface RunDetailsWarning {
  message?: string;
  source?: string;
}

/** A run metric. */
export interface RunMetric {
  cells?: Record<string, unknown>[];
  createdUtc?: string;
  dataContainerId?: string;
  dataLocation?: string;
  description?: string;
  label?: string;
  metricId?: string;
  metricType?: string;
  name?: string;
  numCells?: number;
  runId?: string;
  schema?: MetricSchema;
}

/** Options applied when a run is created. */
export interface RunOptions {
  generateDataContainerIdIfNotSpecified?: boolean;
}

/** A SQL backed data path. */
export interface SqlDataPath {
  sqlQuery?: string;
  sqlStoredProcedureName?: string;
  sqlStoredProcedureParams?: StoredProcedureParameter[];
  sqlTableName?: string;
}

/** A parameter of a stored procedure call. */
export interface StoredProcedureParameter {
  name?: string;
  type?: "String" | "Int" | "Decimal" | "Guid" | "Boolean" | "Date";
  value?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default Azure subscription identifier used to fill `{subscriptionId}`. */
  subscriptionId?: string;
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
}

/** Path parameters identifying a workspace. */
export interface WorkspaceParams {
  readonly subscriptionId?: string;
  readonly resourceGroupName: string;
  readonly workspaceName: string;
}

/** Path parameters identifying an experiment by id. */
export interface ExperimentIdParams extends WorkspaceParams {
  readonly experimentId: string;
}

/** Path parameters identifying an experiment by name. */
export interface ExperimentParams extends WorkspaceParams {
  readonly experimentName: string;
}

/** Path parameters identifying a run. */
export interface RunParams extends ExperimentParams {
  readonly runId: string;
}

/** Path parameters identifying a metric. */
export interface MetricParams extends ExperimentParams {
  readonly metricId: string;
}

/** Query parameters of the child-run listing. */
export interface RunChildrenQuery {
  readonly filter?: string;
  readonly continuationToken?: string;
  readonly orderBy?: readonly string[];
  readonly sortOrder?: "Asc" | "Desc";
  readonly top?: number;
  readonly count?: boolean;
}

/** Query parameters of the run-metric query operation. */
export interface RunMetricQueryOptions {
  readonly mergeStrategyType?: "Default" | "None" | "MergeToVector";
  readonly mergeStrategyOptions?: "None" | "ReportUnmergedMetricsValues";
  readonly mergeStrategyVersion?: string;
  readonly mergeStrategySelectMetrics?: "SelectAll" | "SelectByFirstValueSchema" | "SelectByFirstValueSchemaMergeNumericValues";
}

/** Query parameters shared by the artifact operations. */
export interface ArtifactQuery {
  readonly path?: string;
  readonly continuationToken?: string;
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

const BASE_URL = "https://azure.local";
const RETRYABLE = [429, 502, 503, 504];

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function safeHeader(value: string): string {
  if (/[\r\n]/.test(value)) throw new Error("Invalid CRLF sequence in header value");
  return value;
}

function safeSegment(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || /[/\\]/.test(raw)) throw new Error(`Unsafe path parameter: ${raw}`);
  return encodeURIComponent(raw);
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", status, text);
    return text;
  }
}

/**
 * Typed client for the Azure Machine Learning Run History API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const experiment = await client.experimentsGet({ resourceGroupName: "rg", workspaceName: "ws", experimentName: "exp" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly auth: ClientOptions["accessToken"];
  private readonly headerMap: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.auth = options.accessToken;
    this.headerMap = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(template: string, pathParams: object = {}, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const params = pathParams as Record<string, PathValue | undefined>;
    const resolved = (template.startsWith("/") ? template : `/${template}`).replace(
      /\{([^}]+)\}/g,
      (_match, key: string) => {
        const value = key === "subscriptionId" ? (params[key] ?? this.subscriptionId) : params[key];
        if (value === undefined || value === "") throw new Error(`Missing required path parameter: ${key}`);
        return safeSegment(value);
      }
    );
    const url = new URL(base.origin + base.pathname.replace(/\/+$/, "") + resolved);
    if (url.origin !== base.origin) throw new Error("URL origin mismatch");
    for (const [key, value] of Object.entries(query)) {
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../experimentids/{experimentId}` — get details of an experiment by id. */
  experimentsGetById(params: ExperimentIdParams, options?: RequestOptions): Promise<Experiment> {
    return this.request<Experiment>("GET", EXPERIMENT_ID_PATH, params, options);
  }

  /** `PATCH .../experimentids/{experimentId}` — update details of an experiment. */
  experimentsUpdate(params: ExperimentIdParams, body: ModifyExperiment, options?: RequestOptions): Promise<Experiment> {
    return this.request<Experiment>("PATCH", EXPERIMENT_ID_PATH, params, options, body);
  }

  /** `DELETE .../experimentids/{experimentId}/tags` — delete tags from an experiment. */
  experimentsDeleteTags(
    params: ExperimentIdParams,
    body: DeleteTagsCommand,
    options?: RequestOptions
  ): Promise<Experiment> {
    return this.request<Experiment>("DELETE", `${EXPERIMENT_ID_PATH}/tags`, params, options, body);
  }

  /** `GET .../experiments/{experimentName}` — get details of an experiment by name. */
  experimentsGet(params: ExperimentParams, options?: RequestOptions): Promise<Experiment> {
    return this.request<Experiment>("GET", EXPERIMENT_PATH, params, options);
  }

  /** `POST .../experiments/{experimentName}` — create an experiment. */
  experimentsCreate(params: ExperimentParams, options?: RequestOptions): Promise<Experiment> {
    return this.request<Experiment>("POST", EXPERIMENT_PATH, params, options);
  }

  /** `POST .../experiments/{experimentName}/batch/events` — batch post event data. */
  eventsBatchPost(
    params: ExperimentParams,
    body: BatchEventCommand,
    options?: RequestOptions
  ): Promise<BatchEventCommandResult> {
    return this.request<BatchEventCommandResult>("POST", `${EXPERIMENT_PATH}/batch/events`, params, options, body);
  }

  /** `PATCH .../experiments/{experimentName}/batch/runs` — add or modify a batch of runs. */
  runsBatchAddOrModify(
    params: ExperimentParams,
    body: BatchAddOrModifyRunRequest,
    options?: RequestOptions
  ): Promise<BatchAddOrModifyRunResult> {
    return this.request<BatchAddOrModifyRunResult>("PATCH", `${EXPERIMENT_PATH}/batch/runs`, params, options, body);
  }

  /** `GET .../experiments/{experimentName}/metrics/{metricId}` — get metric details. */
  runMetricsGet(params: MetricParams, options?: RequestOptions): Promise<RunMetric> {
    return this.request<RunMetric>("GET", `${EXPERIMENT_PATH}/metrics/{metricId}`, params, options);
  }

  /** `POST .../experiments/{experimentName}/metrics:query` — query run metrics. */
  runMetricsGetByQuery(
    params: ExperimentParams,
    body: QueryParams,
    query: RunMetricQueryOptions = {},
    options?: RequestOptions
  ): Promise<PaginatedRunMetricList> {
    return this.request<PaginatedRunMetricList>(
      "POST",
      `${EXPERIMENT_PATH}/metrics:query`,
      params,
      options,
      body,
      {
        MergeStrategyType: query.mergeStrategyType,
        MergeStrategyOptions: query.mergeStrategyOptions,
        "MergeStrategySettings.Version": query.mergeStrategyVersion,
        "MergeStrategySettings.SelectMetrics": query.mergeStrategySelectMetrics,
      }
    );
  }

  /** `GET .../experiments/{experimentName}/runs/{runId}` — get run details. */
  runsGet(params: RunParams, options?: RequestOptions): Promise<Run> {
    return this.request<Run>("GET", RUN_PATH, params, options);
  }

  /** `PATCH .../experiments/{experimentName}/runs/{runId}` — add or modify a run. */
  runsPatch(params: RunParams, body: CreateRun, options?: RequestOptions): Promise<Run> {
    return this.request<Run>("PATCH", RUN_PATH, params, options, body);
  }

  /** `GET .../runs/{runId}/artifacts` — list artifacts in the run container. */
  runArtifactsListInContainer(
    params: RunParams,
    query: ArtifactQuery = {},
    options?: RequestOptions
  ): Promise<PaginatedArtifactList> {
    return this.request<PaginatedArtifactList>("GET", ARTIFACT_PATH, params, options, undefined, {
      continuationToken: query.continuationToken,
    });
  }

  /** `GET .../runs/{runId}/artifacts/artifacturi` — get the URI of an artifact. */
  runArtifactsGetSasUri(params: RunParams, query: ArtifactQuery = {}, options?: RequestOptions): Promise<string> {
    return this.request<string>("GET", `${ARTIFACT_PATH}/artifacturi`, params, options, undefined, { path: query.path });
  }

  /** `POST .../runs/{runId}/artifacts/batch/metadata` — create a batch of empty artifacts. */
  runArtifactsBatchCreateEmptyArtifacts(
    params: RunParams,
    body: ArtifactPathList,
    options?: RequestOptions
  ): Promise<BatchArtifactContentInformationResult> {
    return this.request<BatchArtifactContentInformationResult>(
      "POST",
      `${ARTIFACT_PATH}/batch/metadata`,
      params,
      options,
      body
    );
  }

  /** `GET .../runs/{runId}/artifacts/contentinfo` — get artifact content information. */
  runArtifactsGetContentInformation(
    params: RunParams,
    query: ArtifactQuery = {},
    options?: RequestOptions
  ): Promise<ArtifactContentInformation> {
    return this.request<ArtifactContentInformation>("GET", `${ARTIFACT_PATH}/contentinfo`, params, options, undefined, {
      path: query.path,
    });
  }

  /** `GET .../runs/{runId}/artifacts/metadata` — get an artifact by id. */
  runArtifactsGetById(params: RunParams, query: ArtifactQuery = {}, options?: RequestOptions): Promise<Artifact> {
    return this.request<Artifact>("GET", `${ARTIFACT_PATH}/metadata`, params, options, undefined, { path: query.path });
  }

  /** `GET .../runs/{runId}/artifacts/path` — list artifacts in a path. */
  runArtifactsListInPath(
    params: RunParams,
    query: ArtifactQuery = {},
    options?: RequestOptions
  ): Promise<PaginatedArtifactList> {
    return this.request<PaginatedArtifactList>("GET", `${ARTIFACT_PATH}/path`, params, options, undefined, {
      path: query.path,
      continuationToken: query.continuationToken,
    });
  }

  /** `GET .../runs/{runId}/artifacts/prefix/contentinfo` — list SAS URIs by prefix. */
  runArtifactsListSasByPrefix(
    params: RunParams,
    query: ArtifactQuery = {},
    options?: RequestOptions
  ): Promise<PaginatedArtifactContentInformationList> {
    return this.request<PaginatedArtifactContentInformationList>(
      "GET",
      `${ARTIFACT_PATH}/prefix/contentinfo`,
      params,
      options,
      undefined,
      { path: query.path, continuationToken: query.continuationToken }
    );
  }

  /** `POST .../runs/{runId}/batch/metrics` — post a batch of metrics. */
  runMetricsBatchPost(params: RunParams, body: BatchMetric, options?: RequestOptions): Promise<void> {
    return this.request<void>("POST", `${RUN_PATH}/batch/metrics`, params, options, body);
  }

  /** `GET .../runs/{runId}/children` — list child runs. */
  runsGetChild(params: RunParams, query: RunChildrenQuery = {}, options?: RequestOptions): Promise<PaginatedRunList> {
    return this.request<PaginatedRunList>("GET", `${RUN_PATH}/children`, params, options, undefined, {
      $filter: query.filter,
      $continuationtoken: query.continuationToken,
      $orderby: query.orderBy,
      $sortorder: query.sortOrder,
      $top: query.top,
      $count: query.count,
    });
  }

  /** `GET .../runs/{runId}/details` — get run details. */
  runsGetDetails(params: RunParams, options?: RequestOptions): Promise<RunDetails> {
    return this.request<RunDetails>("GET", `${RUN_PATH}/details`, params, options);
  }

  /** `POST .../runs/{runId}/events` — post an event. */
  eventsPost(params: RunParams, body: BaseEvent, options?: RequestOptions): Promise<void> {
    return this.request<void>("POST", `${RUN_PATH}/events`, params, options, body);
  }

  /** `POST .../runs/{runId}/metrics` — post a metric. */
  runMetricsPost(params: RunParams, body: Metric, options?: RequestOptions): Promise<void> {
    return this.request<void>("POST", `${RUN_PATH}/metrics`, params, options, body);
  }

  /** `DELETE .../runs/{runId}/tags` — delete tags from a run. */
  runsDeleteTags(params: RunParams, body: readonly string[], options?: RequestOptions): Promise<Run> {
    return this.request<Run>("DELETE", `${RUN_PATH}/tags`, params, options, body);
  }

  /** `POST .../experiments/{experimentName}/runs:query` — query runs of an experiment. */
  runsGetByQuery(params: ExperimentParams, body: QueryParams, options?: RequestOptions): Promise<PaginatedRunList> {
    return this.request<PaginatedRunList>("POST", `${EXPERIMENT_PATH}/runs:query`, params, options, body);
  }

  /** `POST .../experiments:query` — query experiments of a workspace. */
  experimentsGetByQuery(
    params: WorkspaceParams,
    body: QueryParams,
    options?: RequestOptions
  ): Promise<PaginatedExperimentList> {
    return this.request<PaginatedExperimentList>("POST", `${WS_PATH}/experiments:query`, params, options, body);
  }

  private async request<T>(
    method: string,
    template: string,
    params: object,
    options: RequestOptions = {},
    body?: unknown,
    query: Record<string, QueryValue> = {}
  ): Promise<T> {
    const url = this.buildUrl(template, params, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const { signal } = options;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headerMap)) headers.set(key, safeHeader(value));
        headers.set("Accept", "application/json");
        if (payload !== undefined) headers.set("Content-Type", "application/json");
        const token = typeof this.auth === "function" ? await this.auth() : this.auth;
        if (token) headers.set("Authorization", safeHeader(`Bearer ${token}`));
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.status);
        if (response.ok) return parsed as T;
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          const after = Number(response.headers.get("Retry-After") ?? 0);
          await sleep(after > 0 ? Math.min(after * 1000, 2_000) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
