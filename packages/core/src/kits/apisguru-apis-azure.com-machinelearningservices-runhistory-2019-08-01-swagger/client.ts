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

const W =
  "/history/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";
const X = `${W}/experiments/{experimentName}`;
const R = `${X}/runs/{runId}`;
const A = `${R}/artifacts`;
const EID = `${W}/experimentids/{experimentId}`;

/** 100% of the operations defined in the Run History OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = (
  [
    ["GET", EID, "Experiments_GetById"],
    ["PATCH", EID, "Experiments_Update"],
    ["DELETE", `${EID}/tags`, "Experiments_DeleteTags"],
    ["GET", X, "Experiments_Get"],
    ["POST", X, "Experiments_Create"],
    ["POST", `${X}/batch/events`, "Events_BatchPost"],
    ["PATCH", `${X}/batch/runs`, "Runs_BatchAddOrModify"],
    ["GET", `${X}/metrics/{metricId}`, "RunMetrics_Get"],
    ["POST", `${X}/metrics:query`, "RunMetrics_GetByQuery"],
    ["GET", R, "Runs_Get"],
    ["PATCH", R, "Runs_Patch"],
    ["GET", A, "RunArtifacts_ListInContainer"],
    ["GET", `${A}/artifacturi`, "RunArtifacts_GetSasUri"],
    ["POST", `${A}/batch/metadata`, "RunArtifacts_BatchCreateEmptyArtifacts"],
    ["GET", `${A}/contentinfo`, "RunArtifacts_GetContentInformation"],
    ["GET", `${A}/metadata`, "RunArtifacts_GetById"],
    ["GET", `${A}/path`, "RunArtifacts_ListInPath"],
    ["GET", `${A}/prefix/contentinfo`, "RunArtifacts_ListSasByPrefix"],
    ["POST", `${R}/batch/metrics`, "RunMetrics_BatchPost"],
    ["GET", `${R}/children`, "Runs_GetChild"],
    ["GET", `${R}/details`, "Runs_GetDetails"],
    ["POST", `${R}/events`, "Events_Post"],
    ["POST", `${R}/metrics`, "RunMetrics_Post"],
    ["DELETE", `${R}/tags`, "Runs_DeleteTags"],
    ["POST", `${X}/runs:query`, "Runs_GetByQuery"],
    ["POST", `${W}/experiments:query`, "Experiments_GetByQuery"],
  ] as const
).map(([method, path, operationId]) => ({ method, path, operationId }));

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

/**
 * Source of bearer tokens. It is resolved lazily and at most once for a whole
 * burst of concurrent requests, so an OAuth refresh never races itself.
 */
export type TokenProvider = () => string | Promise<string>;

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
  /**
   * Lazy source of bearer tokens. Resolved at most once per concurrent burst
   * (single-flight), so an OAuth refresh race can never mint two tokens.
   * Takes precedence over `token`.
   */
  getToken?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound of a single backoff delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/**
 * Error thrown for non-2xx responses or malformed payloads.
 *
 * The message never contains the bearer token or a raw header value: only the
 * HTTP status, the method and the already-encoded request path are reported.
 * `retryable` marks transient failures (429/502/503/504 and timeouts) so
 * callers can decide to back off instead of giving up.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly retryable: boolean;

  constructor(message: string, status: number, body: unknown, retryable = false) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.retryable = retryable;
  }
}

const BASE = "https://azure.local";
const RETRY = [429, 502, 503, 504];
const REDACTED = "[redacted]";
const MAX_BODY_DEPTH = 64;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_RETRY_AFTER_MS = 2_000;

type Params = Readonly<Record<string, string>>;
type Query = Readonly<Record<string, QueryValue>>;

const ws = (s: WorkspaceScope): Record<string, string> => ({
  subscriptionId: s.subscriptionId,
  resourceGroupName: s.resourceGroupName,
  workspaceName: s.workspaceName,
});
const ei = (s: WorkspaceScope, id: string): Record<string, string> => ({ ...ws(s), experimentId: id });
const ex = (s: WorkspaceScope, e: string): Record<string, string> => ({ ...ws(s), experimentName: e });
const rn = (s: WorkspaceScope, e: string, r: string): Record<string, string> => ({ ...ex(s, e), runId: r });

/**
 * Validate one path parameter: it must be non-empty, must not be a dot segment
 * and must not contain separators, control characters or percent-encoded
 * traversal / separator sequences (`%2e%2e`, `%2f`, `%5c`, `%00`).
 */
function seg(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value === "." || value === ".." || /[/\\\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid path parameter: ${key}`);
  }
  if (/%[0-9a-f]{2}/i.test(value)) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(value);
    } catch {
      throw new Error(`Invalid path parameter: ${key}`);
    }
    if (
      decoded !== value &&
      (/%2e|%2f|%5c|%25/i.test(value) || /[.\\/\u0000-\u001f\u007f]/.test(decoded) || decoded === "." || decoded === "..")
    ) {
      throw new Error(`Invalid path parameter: ${key}`);
    }
  }
  return encodeURIComponent(value);
}

function fill(template: string, params: Params): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const raw = Object.prototype.hasOwnProperty.call(params, key) ? params[key] : undefined;
    return seg(key, raw ?? "");
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Reject CRLF (and other control characters) in any outgoing header value. */
function header(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Redact a secret from a diagnostic string. */
export function redact(value: string, secret?: string): string {
  if (secret === undefined || secret.length === 0) {
    return value;
  }
  return value.split(secret).join(REDACTED);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Deep-clone a JSON payload onto null-prototype objects, dropping
 * `__proto__`, `constructor` and `prototype` keys so prototype pollution can
 * never reach `Object.prototype`, and refusing over-deep nesting.
 */
export function sanitizePayload(value: unknown, depth = 0): unknown {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Request body exceeds the maximum nesting depth");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizePayload(entry, depth + 1));
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = Object.create(null);
    for (const key of Object.keys(value)) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizePayload(value[key], depth + 1);
    }
    return out;
  }
  return value;
}

function serialize(body: unknown): string {
  return JSON.stringify(sanitizePayload(body));
}

/** Parse a `Retry-After` header (delta seconds or HTTP-date) into milliseconds. */
export function parseRetryAfter(value: string | null): number {
  if (value === null || value === "") {
    return 0;
  }
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
  }
  const date = Date.parse(value);
  if (Number.isNaN(date)) {
    return 0;
  }
  const delta = date - Date.now();
  return delta > 0 ? Math.min(delta, MAX_RETRY_AFTER_MS) : 0;
}

/** True when `error` looks like an aborted request (timeout or caller signal). */
function isAbort(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const name = (error as { name?: unknown }).name;
  return name === "AbortError" || name === "TimeoutError";
}

type Outcome<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: ApiError; readonly delay: number };

/**
 * Typed client for the Azure Machine Learning Run History API.
 *
 * Retries 429/502/503/504 (honouring `Retry-After`), retries timeouts and
 * network failures with capped exponential backoff, and shares one in-flight
 * OAuth token refresh between concurrent requests.
 *
 * @example
 * const client = new RunHistoryClient({ getToken: () => fetchToken() });
 * const experiment = await client.getExperiment(scope, "my-experiment");
 */
export class RunHistoryClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly getToken: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | undefined;
  private pendingToken: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? MAX_RETRY_AFTER_MS;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Query): URL {
    if (!path.startsWith("/") || path.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(path)) {
      throw new Error("Invalid request path");
    }
    const base = this.baseUrl.replace(/\/$/, "");
    const baseUrl = new URL(base);
    const url = new URL(`${base}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin || url.host !== baseUrl.host) {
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
  getExperimentById(scope: WorkspaceScope, experimentId: string, o: RequestOptions = {}): Promise<Experiment> {
    return this.q("GET", EID, ei(scope, experimentId), undefined, undefined, o);
  }

  /** `PATCH /experimentids/{experimentId}` - update details of an Experiment. */
  updateExperiment(
    scope: WorkspaceScope,
    experimentId: string,
    body: ModifyExperiment,
    o: RequestOptions = {}
  ): Promise<Experiment> {
    return this.q("PATCH", EID, ei(scope, experimentId), undefined, body, o);
  }

  /** `DELETE /experimentids/{experimentId}/tags` - delete a list of tags. */
  deleteExperimentTags(
    scope: WorkspaceScope,
    experimentId: string,
    body: DeleteTagsCommand,
    o: RequestOptions = {}
  ): Promise<Experiment> {
    return this.q("DELETE", `${EID}/tags`, ei(scope, experimentId), undefined, body, o);
  }

  /** `GET /experiments/{experimentName}` - get details of an Experiment by name. */
  getExperiment(scope: WorkspaceScope, experimentName: string, o: RequestOptions = {}): Promise<Experiment> {
    return this.q("GET", X, ex(scope, experimentName), undefined, undefined, o);
  }

  /** `POST /experiments/{experimentName}` - create a new Experiment. */
  createExperiment(scope: WorkspaceScope, experimentName: string, o: RequestOptions = {}): Promise<Experiment> {
    return this.q("POST", X, ex(scope, experimentName), undefined, undefined, o);
  }

  /** `POST /experiments/{experimentName}/batch/events` - batch post event data. */
  batchPostEvents(
    scope: WorkspaceScope,
    experimentName: string,
    body: BatchEventCommand,
    o: RequestOptions = {}
  ): Promise<BatchEventCommandResult> {
    return this.q("POST", `${X}/batch/events`, ex(scope, experimentName), undefined, body, o);
  }

  /** `PATCH /experiments/{experimentName}/batch/runs` - add or modify a batch of Runs. */
  batchAddOrModifyRuns(
    scope: WorkspaceScope,
    experimentName: string,
    body: BatchAddOrModifyRunRequest,
    o: RequestOptions = {}
  ): Promise<BatchAddOrModifyRunResult> {
    return this.q("PATCH", `${X}/batch/runs`, ex(scope, experimentName), undefined, body, o);
  }

  /** `GET /experiments/{experimentName}/metrics/{metricId}` - get Metric details. */
  getRunMetric(
    scope: WorkspaceScope,
    experimentName: string,
    metricId: string,
    o: RequestOptions = {}
  ): Promise<RunMetric> {
    return this.q("GET", `${X}/metrics/{metricId}`, { ...ex(scope, experimentName), metricId }, undefined, undefined, o);
  }

  /** `POST /experiments/{experimentName}/metrics:query` - query Run Metrics. */
  queryRunMetrics(
    scope: WorkspaceScope,
    experimentName: string,
    body: QueryParams,
    params: MetricQueryOptions = {},
    o: RequestOptions = {}
  ): Promise<PaginatedRunMetricList> {
    return this.q(
      "POST",
      `${X}/metrics:query`,
      ex(scope, experimentName),
      {
        MergeStrategyType: params.mergeStrategyType,
        MergeStrategyOptions: params.mergeStrategyOptions,
        "MergeStrategySettings.Version": params.mergeStrategySettingsVersion,
        "MergeStrategySettings.SelectMetrics": params.mergeStrategySettingsSelectMetrics,
      },
      body,
      o
    );
  }

  /** `GET /experiments/{experimentName}/runs/{runId}` - get Run details. */
  getRun(scope: WorkspaceScope, experimentName: string, runId: string, o: RequestOptions = {}): Promise<Run> {
    return this.q("GET", R, rn(scope, experimentName, runId), undefined, undefined, o);
  }

  /** `PATCH /experiments/{experimentName}/runs/{runId}` - add or modify a Run. */
  patchRun(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    body: CreateRun,
    o: RequestOptions = {}
  ): Promise<Run> {
    return this.q("PATCH", R, rn(scope, experimentName, runId), undefined, body, o);
  }

  /** `GET /runs/{runId}/artifacts` - list Artifacts in the Run container. */
  listArtifactsInContainer(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    continuationToken?: string,
    o: RequestOptions = {}
  ): Promise<PaginatedArtifactList> {
    return this.q("GET", A, rn(scope, experimentName, runId), { continuationToken }, undefined, o);
  }

  /** `GET /runs/{runId}/artifacts/artifacturi` - get the SAS URI of an Artifact. */
  getArtifactSasUri(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    path?: string,
    o: RequestOptions = {}
  ): Promise<string> {
    return this.q("GET", `${A}/artifacturi`, rn(scope, experimentName, runId), { path }, undefined, o);
  }

  /** `POST /runs/{runId}/artifacts/batch/metadata` - create a batch of empty Artifacts. */
  batchCreateEmptyArtifacts(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    body: ArtifactPathList,
    o: RequestOptions = {}
  ): Promise<BatchArtifactContentInformationResult> {
    return this.q("POST", `${A}/batch/metadata`, rn(scope, experimentName, runId), undefined, body, o);
  }

  /** `GET /runs/{runId}/artifacts/contentinfo` - get Artifact content information. */
  getArtifactContentInformation(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    path?: string,
    o: RequestOptions = {}
  ): Promise<ArtifactContentInformation> {
    return this.q("GET", `${A}/contentinfo`, rn(scope, experimentName, runId), { path }, undefined, o);
  }

  /** `GET /runs/{runId}/artifacts/metadata` - get an Artifact by path. */
  getArtifactById(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    path?: string,
    o: RequestOptions = {}
  ): Promise<Artifact> {
    return this.q("GET", `${A}/metadata`, rn(scope, experimentName, runId), { path }, undefined, o);
  }

  /** `GET /runs/{runId}/artifacts/path` - list Artifacts under a path. */
  listArtifactsInPath(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    path?: string,
    continuationToken?: string,
    o: RequestOptions = {}
  ): Promise<PaginatedArtifactList> {
    return this.q("GET", `${A}/path`, rn(scope, experimentName, runId), { path, continuationToken }, undefined, o);
  }

  /** `GET /runs/{runId}/artifacts/prefix/contentinfo` - list SAS entries by prefix. */
  listArtifactSasByPrefix(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    path?: string,
    continuationToken?: string,
    o: RequestOptions = {}
  ): Promise<PaginatedArtifactContentInformationList> {
    return this.q(
      "GET",
      `${A}/prefix/contentinfo`,
      rn(scope, experimentName, runId),
      { path, continuationToken },
      undefined,
      o
    );
  }

  /** `POST /runs/{runId}/batch/metrics` - post a batch of Metrics. */
  async batchPostMetrics(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    body: BatchMetric,
    o: RequestOptions = {}
  ): Promise<void> {
    await this.q("POST", `${R}/batch/metrics`, rn(scope, experimentName, runId), undefined, body, o);
  }

  /** `GET /runs/{runId}/children` - list child Runs. */
  getChildRuns(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    params: ChildRunsQuery = {},
    o: RequestOptions = {}
  ): Promise<PaginatedRunList> {
    return this.q(
      "GET",
      `${R}/children`,
      rn(scope, experimentName, runId),
      {
        "$filter": params.filter,
        "$continuationtoken": params.continuationToken,
        "$orderby": params.orderBy,
        "$sortorder": params.sortOrder,
        "$top": params.top,
        "$count": params.count,
      },
      undefined,
      o
    );
  }

  /** `GET /runs/{runId}/details` - get Run details. */
  getRunDetails(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    o: RequestOptions = {}
  ): Promise<RunDetails> {
    return this.q("GET", `${R}/details`, rn(scope, experimentName, runId), undefined, undefined, o);
  }

  /** `POST /runs/{runId}/events` - post event data to a Run. */
  async postEvent(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    body: BaseEvent,
    o: RequestOptions = {}
  ): Promise<void> {
    await this.q("POST", `${R}/events`, rn(scope, experimentName, runId), undefined, body, o);
  }

  /** `POST /runs/{runId}/metrics` - post a Metric to a Run. */
  async postMetric(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    body: Metric,
    o: RequestOptions = {}
  ): Promise<void> {
    await this.q("POST", `${R}/metrics`, rn(scope, experimentName, runId), undefined, body, o);
  }

  /** `DELETE /runs/{runId}/tags` - delete a list of tags from a Run. */
  deleteRunTags(
    scope: WorkspaceScope,
    experimentName: string,
    runId: string,
    tags: readonly string[],
    o: RequestOptions = {}
  ): Promise<Run> {
    return this.q("DELETE", `${R}/tags`, rn(scope, experimentName, runId), undefined, tags, o);
  }

  /** `POST /experiments/{experimentName}/runs:query` - query Runs of an Experiment. */
  queryRuns(
    scope: WorkspaceScope,
    experimentName: string,
    body: QueryParams,
    o: RequestOptions = {}
  ): Promise<PaginatedRunList> {
    return this.q("POST", `${X}/runs:query`, ex(scope, experimentName), undefined, body, o);
  }

  /** `POST /experiments:query` - query Experiments of a workspace. */
  queryExperiments(scope: WorkspaceScope, body: QueryParams, o: RequestOptions = {}): Promise<PaginatedExperimentList> {
    return this.q("POST", `${W}/experiments:query`, ws(scope), undefined, body, o);
  }

  /**
   * Resolve the bearer token. Concurrent callers share one in-flight refresh
   * (single-flight), and a failed refresh is never cached.
   */
  private async bearer(): Promise<string | undefined> {
    if (this.getToken === undefined) {
      return this.token;
    }
    if (this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    if (this.pendingToken === undefined) {
      const pending = Promise.resolve()
        .then(() => (this.getToken as TokenProvider)())
        .then((value) => {
          if (typeof value !== "string" || value.length === 0) {
            throw new Error("Token provider returned an empty token");
          }
          this.cachedToken = value;
          return value;
        });
      const settled = pending.finally(() => {
        if (this.pendingToken === settled) {
          this.pendingToken = undefined;
        }
      });
      this.pendingToken = settled;
    }
    return this.pendingToken;
  }

  /** Forget the cached token so the next request refreshes it. */
  invalidateToken(): void {
    this.cachedToken = undefined;
  }

  private backoff(attempt: number, retryAfterMs: number): number {
    const exponential = Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs);
    return Math.min(Math.max(retryAfterMs, exponential), this.maxDelayMs);
  }

  /** Execute one request attempt, classifying the result for the retry loop. */
  private async attempt<T>(
    method: string,
    path: string,
    url: URL,
    payload: string | undefined,
    token: string | undefined,
    o: RequestOptions
  ): Promise<Outcome<T>> {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, this.timeoutMs);
    const forward = (): void => controller.abort();
    o.signal?.addEventListener("abort", forward, { once: true });
    const fail = (error: ApiError, delay: number): Outcome<T> => ({ ok: false, error, delay });
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(header(key), header(value));
      }
      headers.set("Accept", "application/json");
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      if (token !== undefined) {
        headers.set("Authorization", `Bearer ${header(token)}`);
      }
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      let data: unknown = text.length === 0 ? undefined : text;
      if (text.length > 0) {
        try {
          data = JSON.parse(text);
        } catch {
          if (response.ok) {
            return fail(new ApiError("Malformed JSON response", 200, text), 0);
          }
        }
      }
      if (response.ok) {
        return { ok: true, value: data as T };
      }
      const retryable = RETRY.includes(response.status);
      const error = new ApiError(
        redact(`HTTP ${response.status} for ${method} ${path}`, token),
        response.status,
        data,
        retryable
      );
      return fail(error, this.backoff(0, parseRetryAfter(response.headers.get("Retry-After"))));
    } catch (error) {
      if (error instanceof ApiError) {
        return fail(error, 0);
      }
      if (isAbort(error)) {
        const reason = timedOut ? "Request timed out" : "Request aborted";
        const status = timedOut ? 408 : 499;
        return fail(new ApiError(redact(`${reason} for ${method} ${path}`, token), status, undefined, timedOut), 0);
      }
      const message = error instanceof Error ? error.message : "Network request failed";
      return fail(new ApiError(redact(`Network error for ${method} ${path}: ${message}`, token), 0, undefined, true), 0);
    } finally {
      clearTimeout(timer);
      o.signal?.removeEventListener("abort", forward);
    }
  }

  private async q<T>(
    method: string,
    template: string,
    params: Params,
    query?: Query,
    body?: unknown,
    o: RequestOptions = {}
  ): Promise<T> {
    const path = fill(template, params);
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : serialize(body);
    const token = await this.bearer();

    for (let attempt = 0; ; attempt += 1) {
      const outcome = await this.attempt<T>(method, path, url, payload, token, o);
      if (outcome.ok) {
        return outcome.value;
      }
      const retryable = outcome.error.retryable && o.signal?.aborted !== true;
      if (!retryable || attempt >= this.maxRetries) {
        throw outcome.error;
      }
      const delay = outcome.delay > 0 ? this.backoff(attempt, outcome.delay) : this.backoff(attempt, 0);
      await sleep(delay);
    }
  }
}

/** Convenience factory mirroring `new RunHistoryClient(options)`. */
export function createClient(options: ClientOptions = {}): RunHistoryClient {
  return new RunHistoryClient(options);
}
