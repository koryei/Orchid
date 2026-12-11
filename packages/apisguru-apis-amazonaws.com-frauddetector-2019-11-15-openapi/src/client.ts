/**
 * Zero-dependency TypeScript SDK for Amazon Fraud Detector (API version
 * 2019-11-15).
 *
 * Every operation of the service is an AWS JSON 1.1 style `POST` against the
 * root path, disambiguated by the `X-Amz-Target` header:
 *
 *   POST /#X-Amz-Target=AWSHawksNestServiceFacade.<OperationId>
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * Dispatch is table-driven: {@link OPERATION_IDS} drives both
 * {@link SDK_ENDPOINTS} and the typed per-operation methods, so adding an
 * operation costs one array entry and no boilerplate.
 *
 * Hostile input classes (origin override, path traversal, header injection,
 * prototype pollution, oversized payloads, credential leakage) are refused by
 * the primitives in `./security`.
 */

import { isCancelled, linkAbort } from "./abort.patch";
import {
  UNSAFE_KEYS,
  assertSafeInput,
  assertSafePath,
  parseBaseUrl,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeOperationId,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Free-form decoded JSON object. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Decoded AWS JSON 1.1 response body. */
export type ApiResult = JsonObject;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameter bag. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** API name of the service, as used in the `X-Amz-Target` header. */
export const TARGET_PREFIX = "AWSHawksNestServiceFacade";

/** API version of Amazon Fraud Detector. */
export const API_VERSION = "2019-11-15";

/** Default region used to derive the endpoint host. */
export const DEFAULT_REGION = "us-east-1";

/** Default service endpoint. */
export const DEFAULT_BASE_URL = `https://frauddetector.${DEFAULT_REGION}.amazonaws.com`;

/** Header carrying the AWS JSON operation name. */
export const TARGET_HEADER = "X-Amz-Target";

function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${sanitizeOperationId(operationId)}`;
}

/** Every operation defined by the OpenAPI document, in document order. */
export const OPERATION_IDS = [
  "BatchCreateVariable",
  "BatchGetVariable",
  "CancelBatchImportJob",
  "CancelBatchPredictionJob",
  "CreateBatchImportJob",
  "CreateBatchPredictionJob",
  "CreateDetectorVersion",
  "CreateList",
  "CreateModel",
  "CreateModelVersion",
  "CreateRule",
  "CreateVariable",
  "DeleteBatchImportJob",
  "DeleteBatchPredictionJob",
  "DeleteDetector",
  "DeleteDetectorVersion",
  "DeleteEntityType",
  "DeleteEvent",
  "DeleteEventType",
  "DeleteEventsByEventType",
  "DeleteExternalModel",
  "DeleteLabel",
  "DeleteList",
  "DeleteModel",
  "DeleteModelVersion",
  "DeleteOutcome",
  "DeleteRule",
  "DeleteVariable",
  "DescribeDetector",
  "DescribeModelVersions",
  "GetBatchImportJobs",
  "GetBatchPredictionJobs",
  "GetDeleteEventsByEventTypeStatus",
  "GetDetectorVersion",
  "GetDetectors",
  "GetEntityTypes",
  "GetEvent",
  "GetEventPrediction",
  "GetEventPredictionMetadata",
  "GetEventTypes",
  "GetExternalModels",
  "GetKMSEncryptionKey",
  "GetLabels",
  "GetListElements",
  "GetListsMetadata",
  "GetModelVersion",
  "GetModels",
  "GetOutcomes",
  "GetRules",
  "GetVariables",
  "ListEventPredictions",
  "ListTagsForResource",
  "PutDetector",
  "PutEntityType",
  "PutEventType",
  "PutExternalModel",
  "PutKMSEncryptionKey",
  "PutLabel",
  "PutOutcome",
  "SendEvent",
  "TagResource",
  "UntagResource",
  "UpdateDetectorVersion",
  "UpdateDetectorVersionMetadata",
  "UpdateDetectorVersionStatus",
  "UpdateEventLabel",
  "UpdateList",
  "UpdateModel",
  "UpdateModelVersion",
  "UpdateModelVersionStatus",
  "UpdateRuleMetadata",
  "UpdateRuleVersion",
  "UpdateVariable",
] as const;

/** Union of all operation identifiers of the API. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A list of strings, as used for ARNs, names and identifiers. */
export type StringList = readonly string[];

/** A key/value metadata pair attached to a resource. */
export interface Tag {
  readonly key?: string;
  readonly value?: string;
}

/** Metadata tags applied to a resource. */
export type Tags = readonly Tag[];

/** An error reported by a batch operation. */
export interface BatchError {
  readonly name?: string;
  readonly code?: number;
  readonly message?: string;
}

/** Errors reported by a batch operation. */
export type BatchErrors = readonly BatchError[];

/** An entity (who performed the event) attached to an event. */
export interface Entity {
  readonly entityType: string;
  readonly entityId: string;
}

/** Entities attached to an event. */
export type Entities = readonly Entity[];

/** Name/value map of event variables. */
export type EventVariableMap = Record<string, string>;

/** A variable definition as accepted by `BatchCreateVariable`. */
export interface VariableEntry {
  readonly name?: string;
  readonly dataType?: string;
  readonly dataSource?: string;
  readonly defaultValue?: string;
  readonly description?: string;
  readonly variableType?: string;
}

/** Variable definitions for `BatchCreateVariable`. */
export type VariableEntryList = readonly VariableEntry[];

/** A stored variable. */
export interface Variable {
  readonly name?: string;
  readonly dataType?: string;
  readonly dataSource?: string;
  readonly defaultValue?: string;
  readonly description?: string;
  readonly variableType?: string;
  readonly lastUpdatedTime?: string;
  readonly createdTime?: string;
  readonly arn?: string;
}

/** Stored variables. */
export type VariableList = readonly Variable[];

/** A rule reference: detector, rule id and rule version. */
export interface Rule {
  readonly detectorId: string;
  readonly ruleId: string;
  readonly ruleVersion: string;
}

/** Rule references. */
export type RuleList = readonly Rule[];

/** A model version reference used by a detector version. */
export interface ModelVersion {
  readonly modelId: string;
  readonly modelType: string;
  readonly modelVersionNumber: string;
  readonly arn?: string;
}

/** Model version references. */
export type ListOfModelVersions = readonly ModelVersion[];

/** A detector. */
export interface Detector {
  readonly detectorId?: string;
  readonly description?: string;
  readonly eventTypeName?: string;
  readonly lastUpdatedTime?: string;
  readonly createdTime?: string;
  readonly arn?: string;
}

/** Detectors. */
export type DetectorList = readonly Detector[];

/** Summary of one detector version. */
export interface DetectorVersionSummary {
  readonly detectorVersionId?: string;
  readonly status?: string;
  readonly description?: string;
  readonly lastUpdatedTime?: string;
}

/** Detector version summaries. */
export type DetectorVersionSummaryList = readonly DetectorVersionSummary[];

/** An entity type. */
export interface EntityType {
  readonly name?: string;
  readonly description?: string;
  readonly lastUpdatedTime?: string;
  readonly createdTime?: string;
  readonly arn?: string;
}

/** Entity types. */
export type EntityTypeList = readonly EntityType[];

/** An event type. */
export interface EventType {
  readonly name?: string;
  readonly description?: string;
  readonly eventVariables?: StringList;
  readonly labels?: StringList;
  readonly entityTypes?: StringList;
  readonly eventIngestion?: string;
  readonly ingestedEventStatistics?: IngestedEventStatistics;
  readonly lastUpdatedTime?: string;
  readonly createdTime?: string;
  readonly arn?: string;
  readonly eventOrchestration?: EventOrchestration;
}

/** Event types. */
export type EventTypeList = readonly EventType[];

/** Statistics about stored events. */
export interface IngestedEventStatistics {
  readonly numberOfEvents?: number;
  readonly eventDataSizeInBytes?: number;
  readonly leastRecentEvent?: string;
  readonly mostRecentEvent?: string;
  readonly lastUpdatedTime?: string;
}

/** Event orchestration status. */
export interface EventOrchestration {
  readonly eventBridgeEnabled: boolean;
}

/** A stored event. */
export interface Event {
  readonly eventId?: string;
  readonly eventTypeName?: string;
  readonly eventTimestamp?: string;
  readonly eventVariables?: Record<string, string>;
  readonly currentLabel?: string;
  readonly labelTimestamp?: string;
  readonly entities?: Entities;
}

/** A label. */
export interface Label {
  readonly name?: string;
  readonly description?: string;
  readonly lastUpdatedTime?: string;
  readonly createdTime?: string;
  readonly arn?: string;
}

/** Labels. */
export type LabelList = readonly Label[];

/** A list (allow/deny list) of elements. */
export interface AllowDenyList {
  readonly name: string;
  readonly description?: string;
  readonly variableType?: string;
  readonly createdTime?: string;
  readonly updatedTime?: string;
  readonly arn?: string;
}

/** Lists metadata. */
export type AllowDenyLists = readonly AllowDenyList[];

/** List elements. */
export type ElementsList = readonly string[];

/** A model. */
export interface Model {
  readonly modelId?: string;
  readonly modelType?: string;
  readonly description?: string;
  readonly eventTypeName?: string;
  readonly createdTime?: string;
  readonly lastUpdatedTime?: string;
  readonly arn?: string;
}

/** Models. */
export type ModelList = readonly Model[];

/** Detailed model version information. */
export interface ModelVersionDetail {
  readonly modelId?: string;
  readonly modelType?: string;
  readonly modelVersionNumber?: string;
  readonly status?: string;
  readonly trainingDataSource?: string;
  readonly trainingDataSchema?: TrainingDataSchema;
  readonly externalEventsDetail?: ExternalEventsDetail;
  readonly ingestedEventsDetail?: IngestedEventsDetail;
  readonly trainingResult?: TrainingResult;
  readonly lastUpdatedTime?: string;
  readonly createdTime?: string;
  readonly arn?: string;
}

/** Detailed model versions. */
export type ModelVersionDetailList = readonly ModelVersionDetail[];

/** Training data schema of a model version. */
export interface TrainingDataSchema {
  readonly modelVariables: StringList;
  readonly labelSchema?: LabelSchema;
}

/** Label mapping of the training data schema. */
export interface LabelSchema {
  readonly labelMapper?: Record<string, StringList>;
  readonly unlabeledEventsTreatment?: string;
}

/** External events training data location. */
export interface ExternalEventsDetail {
  readonly dataLocation: string;
  readonly dataAccessRoleArn: string;
}

/** Time window of ingested training events. */
export interface IngestedEventsTimeWindow {
  readonly startTime: string;
  readonly endTime: string;
}

/** Ingested events training details. */
export interface IngestedEventsDetail {
  readonly ingestedEventsTimeWindow: IngestedEventsTimeWindow;
}

/** Training results of a model version. */
export interface TrainingResult {
  readonly dataValidationMetrics?: DataValidationMetrics;
  readonly trainingMetrics?: Record<string, unknown>;
  readonly variableImportanceMetrics?: Record<string, unknown>;
}

/** Data validation metrics of a training run. */
export interface DataValidationMetrics {
  readonly fileLevelMessages?: readonly Record<string, unknown>[];
  readonly fieldLevelMessages?: readonly Record<string, unknown>[];
}

/** An outcome. */
export interface Outcome {
  readonly name?: string;
  readonly description?: string;
  readonly lastUpdatedTime?: string;
  readonly createdTime?: string;
  readonly arn?: string;
}

/** Outcomes. */
export type OutcomeList = readonly Outcome[];

/** Detailed rule information. */
export interface RuleDetail {
  readonly ruleId?: string;
  readonly description?: string;
  readonly detectorId?: string;
  readonly ruleVersion?: string;
  readonly expression?: string;
  readonly language?: string;
  readonly outcomes?: StringList;
  readonly lastUpdatedTime?: string;
  readonly createdTime?: string;
  readonly arn?: string;
}

/** Detailed rules. */
export type RuleDetailList = readonly RuleDetail[];

/** An Amazon SageMaker external model. */
export interface ExternalModel {
  readonly modelEndpoint?: string;
  readonly modelSource?: string;
  readonly invokeModelEndpointRoleArn?: string;
  readonly inputConfiguration?: ModelInputConfiguration;
  readonly outputConfiguration?: ModelOutputConfiguration;
  readonly modelEndpointStatus?: string;
  readonly lastUpdatedTime?: string;
  readonly createdTime?: string;
  readonly arn?: string;
}

/** External models. */
export type ExternalModelList = readonly ExternalModel[];

/** Input configuration of an external model. */
export interface ModelInputConfiguration {
  readonly eventTypeName?: string;
  readonly format?: string;
  readonly useEventVariables: boolean;
  readonly jsonInputTemplate?: string;
  readonly csvInputTemplate?: string;
}

/** Output configuration of an external model. */
export interface ModelOutputConfiguration {
  readonly format: string;
  readonly jsonKeyToVariableMap?: Record<string, string>;
  readonly csvIndexToVariableMap?: Record<string, string>;
}

/** A KMS encryption key. */
export interface KMSKey {
  readonly kmsEncryptionKeyArn?: string;
}

/** Model score for one model. */
export interface ModelScores {
  readonly modelVersion?: ModelVersion;
  readonly scores?: Record<string, number>;
}

/** Model scores. */
export type ListOfModelScores = readonly ModelScores[];

/** Result of one evaluated rule. */
export interface RuleResult {
  readonly ruleId?: string;
  readonly outcomes?: StringList;
}

/** Rule results. */
export type ListOfRuleResults = readonly RuleResult[];

/** Summary of an external model. */
export interface ExternalModelSummary {
  readonly modelEndpoint?: string;
  readonly modelSource?: string;
}

/** Outputs of one external model. */
export interface ExternalModelOutputs {
  readonly externalModel?: ExternalModelSummary;
  readonly outputs?: Record<string, string>;
}

/** External model outputs. */
export type ListOfExternalModelOutputs = readonly ExternalModelOutputs[];

/** A filter condition of `ListEventPredictions`. */
export interface FilterCondition {
  readonly value?: string;
}

/** Time range of predictions. */
export interface PredictionTimeRange {
  readonly startTime: string;
  readonly endTime: string;
}

/** Summary of one past prediction. */
export interface EventPredictionSummary {
  readonly eventId?: string;
  readonly eventTypeName?: string;
  readonly eventTimestamp?: string;
  readonly predictionTimestamp?: string;
  readonly detectorId?: string;
  readonly detectorVersionId?: string;
}

/** Past prediction summaries. */
export type ListOfEventPredictionSummaries = readonly EventPredictionSummary[];

/** Summary of one evaluated event variable. */
export interface EventVariableSummary {
  readonly name?: string;
  readonly value?: string;
  readonly source?: string;
}

/** Evaluated event variable summaries. */
export type ListOfEventVariableSummaries = readonly EventVariableSummary[];

/** One evaluated rule. */
export interface EvaluatedRule {
  readonly ruleId?: string;
  readonly ruleVersion?: string;
  readonly expression?: string;
  readonly expressionWithValues?: string;
  readonly outcomes?: StringList;
  readonly evaluated?: boolean;
  readonly matched?: boolean;
}

/** Evaluated rules. */
export type EvaluatedRuleList = readonly EvaluatedRule[];

/** One evaluated model version. */
export interface EvaluatedModelVersion {
  readonly modelId?: string;
  readonly modelVersion?: string;
  readonly modelType?: string;
  readonly evaluations?: readonly Record<string, unknown>[];
}

/** Evaluated model versions. */
export type ListOfEvaluatedModelVersions = readonly EvaluatedModelVersion[];

/** One evaluated external model. */
export interface EvaluatedExternalModel {
  readonly modelEndpoint?: string;
  readonly useEventVariables?: boolean;
  readonly inputVariables?: Record<string, string>;
  readonly outputVariables?: Record<string, string>;
}

/** Evaluated external models. */
export type ListOfEvaluatedExternalModels = readonly EvaluatedExternalModel[];

/** A pre-formed model endpoint input blob. */
export interface ModelEndpointDataBlob {
  readonly byteBuffer?: string;
  readonly contentType?: string;
}

/** Model endpoint input blobs keyed by endpoint. */
export type ExternalModelEndpointDataBlobMap = Record<string, ModelEndpointDataBlob>;

/** A batch import job. */
export interface BatchImport {
  readonly jobId?: string;
  readonly status?: string;
  readonly failureReason?: string;
  readonly startTime?: string;
  readonly completionTime?: string;
  readonly inputPath?: string;
  readonly outputPath?: string;
  readonly eventTypeName?: string;
  readonly iamRoleArn?: string;
  readonly arn?: string;
  readonly processedRecordsCount?: number;
  readonly failedRecordsCount?: number;
  readonly totalRecordsCount?: number;
}

/** Batch import jobs. */
export type BatchImportList = readonly BatchImport[];

/** A batch prediction job. */
export interface BatchPrediction {
  readonly jobId?: string;
  readonly status?: string;
  readonly failureReason?: string;
  readonly startTime?: string;
  readonly completionTime?: string;
  readonly lastHeartbeatTime?: string;
  readonly inputPath?: string;
  readonly outputPath?: string;
  readonly eventTypeName?: string;
  readonly detectorName?: string;
  readonly detectorVersion?: string;
  readonly iamRoleArn?: string;
  readonly arn?: string;
  readonly processedRecordsCount?: number;
  readonly totalRecordsCount?: number;
}

/** Batch prediction jobs. */
export type BatchPredictionList = readonly BatchPrediction[];

/** Constructor options for {@link FraudDetectorClient}. */
export interface ClientOptions {
  /** API base URL, defaults to the regional Fraud Detector endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
  /** External abort signal forwarded to every request. */
  readonly signal?: AbortSignal;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Pagination parameters shared by list operations. */
export interface Pagination {
  readonly maxResults?: number;
  readonly nextToken?: string;
}

/** Error thrown for non-2xx responses; message and code are always redacted. */
export class FraudDetectorApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: unknown;

  constructor(message: string, status: number, code: string, body: unknown) {
    super(redactSecrets(message));
    this.name = "FraudDetectorApiError";
    this.status = status;
    this.code = redactSecrets(code);
    this.body = body;
  }
}

/** Error thrown when the caller cancels a request through an `AbortSignal`. */
export class FraudDetectorAbortError extends Error {
  constructor(operationId: string) {
    super(`Request aborted: POST ${TARGET_PREFIX}.${sanitizeOperationId(operationId)}`);
    this.name = "FraudDetectorAbortError";
  }
}

const RETRYABLE_STATUS = [429, 500, 502, 503, 504];

/** Query parameter names are plain identifiers. */
const QUERY_KEY = /^[A-Za-z0-9_.-]+$/;

/** Control characters never travel in a query value. */
const QUERY_VALUE_BREAK = /[\r\n\u0000]/;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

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

function errorCode(body: unknown, status: number): string {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const raw = record.__type ?? record.code ?? record.Code;
    if (typeof raw === "string" && raw.length > 0) {
      return raw.includes("#") ? raw.slice(raw.lastIndexOf("#") + 1) : raw;
    }
  }
  return `HTTP_${status}`;
}

/**
 * Picks the pagination fields the OpenAPI document declares as query
 * parameters (`maxResults`, `nextToken`) out of a request payload.
 */
function toQueryParams(input: Record<string, unknown>): QueryParams | undefined {
  const query: Record<string, string | number> = {};
  for (const name of ["maxResults", "nextToken"]) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "number") {
      query[name] = value;
    }
  }
  return Object.keys(query).length > 0 ? query : undefined;
}

/** Arguments for the internal request helper. */
interface CallArgs {
  readonly operationId: OperationId;
  readonly body?: unknown;
  readonly query?: QueryParams;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/** Credentials resolved by a {@link CredentialsProvider}. */
export interface Credentials {
  /** Headers carrying the credentials (for example `Authorization`). */
  readonly headers: Readonly<Record<string, string>>;
  /** Epoch milliseconds after which the credentials must be refreshed. */
  readonly expiresAt?: number;
}

/** Async source of short-lived credentials, typically a token endpoint. */
export type CredentialsProvider = () => Promise<Credentials>;

/** Response body shapes of the operations that return a typed payload. */
export interface OperationResults {
  GetDetectors: { readonly detectors?: DetectorList; readonly nextToken?: string };
  GetKMSEncryptionKey: { readonly kmsKey?: KMSKey };
  GetEventPrediction: {
    readonly modelScores?: ListOfModelScores;
    readonly ruleResults?: ListOfRuleResults;
    readonly externalModelOutputs?: ListOfExternalModelOutputs;
  };
  GetOutcomes: { readonly outcomes?: OutcomeList; readonly nextToken?: string };
}

/** Decoded result of one operation, `ApiResult` when untyped. */
export type OperationResult<K extends OperationId> = K extends keyof OperationResults
  ? OperationResults[K]
  : ApiResult;

/** Signature of one generated operation method. */
export type OperationMethod<K extends OperationId> = (
  input?: Record<string, unknown>,
  options?: RequestOptions
) => Promise<OperationResult<K>>;

/** Typed operation methods keyed by the lower-cased operation identifier. */
export type FraudDetectorOperations = { [K in OperationId as Uncapitalize<K>]: OperationMethod<K> };

type OperationImpl = (
  this: FraudDetectorClient,
  input?: Record<string, unknown>,
  options?: RequestOptions
) => Promise<unknown>;

/** Regions are lowercase identifiers; anything else could rewrite the host. */
const REGION = /^[a-z0-9-]{1,64}$/;

/** Redacts an unknown thrown value while keeping it an `Error`. */
function redactError(error: unknown): Error {
  const message = error instanceof Error ? error.message : String(error);
  return new Error(redactSecrets(message));
}

/**
 * Typed client for the Amazon Fraud Detector API.
 *
 * @example
 * const client = new FraudDetectorClient({ region: "eu-west-1" });
 * const { detectors } = await client.getDetectors({ maxResults: 10 });
 */
export class FraudDetectorClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly signal: AbortSignal | undefined;
  private readonly credentials: CredentialsProvider | undefined;
  private cachedCredentials: Credentials | null = null;
  private pendingCredentials: Promise<Credentials> | null = null;

  constructor(options: ClientOptions = {}) {
    const region = options.region ?? DEFAULT_REGION;
    if (!REGION.test(region)) {
      throw new Error("Invalid region");
    }
    this.region = region;
    this.baseUrl = options.baseUrl ?? `https://frauddetector.${region}.amazonaws.com`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.signal = options.signal;
    this.credentials = options.credentials;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * OpenAPI paths here carry a `#X-Amz-Target=...` marker; the fragment is
   * dropped from the request target because the operation travels in the
   * `X-Amz-Target` header. Origin overrides, traversal segments, control
   * characters and hostile query names are refused.
   */
  buildUrl(path: string, query?: QueryParams): URL {
    const origin = parseBaseUrl(this.baseUrl);
    const rawPath = assertSafePath(path).split("#")[0] ?? path;
    const relative = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(origin.origin + relative);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (!QUERY_KEY.test(key) || UNSAFE_KEYS.has(key)) {
        throw new Error("Invalid query parameter name");
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (QUERY_VALUE_BREAK.test(text)) {
          throw new Error("Invalid CRLF sequence in query value");
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /**
   * Resolves credentials with single-flight caching so concurrent requests
   * share one refresh instead of racing it (and never leak the token).
   *
   * A cached credential is only reused while it is unexpired; an expired one
   * is dropped before the pending refresh is inspected so a burst that starts
   * after expiry still shares exactly one refresh.
   */
  async resolveCredentials(): Promise<Credentials> {
    const cached = this.cachedCredentials;
    if (cached !== null && (cached.expiresAt === undefined || cached.expiresAt > Date.now())) {
      return cached;
    }
    this.cachedCredentials = null;
    if (this.pendingCredentials !== null) {
      return this.pendingCredentials;
    }
    const provider = this.credentials;
    if (provider === undefined) {
      return { headers: {} };
    }
    const pending = provider().then(
      (credentials) => {
        this.cachedCredentials = credentials;
        this.pendingCredentials = null;
        return credentials;
      },
      (error: unknown) => {
        this.pendingCredentials = null;
        throw redactError(error);
      }
    );
    this.pendingCredentials = pending;
    return pending;
  }

  /** Drops cached credentials so the next request refreshes them. */
  invalidateCredentials(): void {
    this.cachedCredentials = null;
  }

  /** Low-level typed dispatch for any operation in {@link SDK_ENDPOINTS}. */
  async request<TOut = ApiResult>(
    operationId: OperationId,
    body: unknown = {},
    options: RequestOptions = {},
    query?: QueryParams
  ): Promise<TOut> {
    const raw = await this.call({ operationId, body, query, ...options });
    return (raw === undefined || raw === null ? {} : raw) as TOut;
  }

  private async call(args: CallArgs): Promise<unknown> {
    const url = this.buildUrl(targetPath(args.operationId), args.query);
    assertSafeInput(args.body ?? {});
    const payload = JSON.stringify(args.body ?? {});
    const extraHeaders = args.headers ?? {};
    const external = args.signal ?? this.signal;
    const credentials = (await this.resolveCredentials()).headers;
    if (isCancelled(external)) {
      throw new FraudDetectorAbortError(args.operationId);
    }

    const headers = new Headers();
    for (const [key, value] of Object.entries({ ...credentials, ...this.headers, ...extraHeaders })) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    headers.set("Content-Type", "application/x-amz-json-1.1");
    headers.set("Accept", "application/json");
    headers.set(TARGET_HEADER, `${TARGET_PREFIX}.${sanitizeOperationId(args.operationId)}`);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const unlink = linkAbort(controller, external);
      try {
        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());

        if (response.ok) {
          return parsed;
        }
        if (attempt < this.maxRetries && RETRYABLE_STATUS.includes(response.status)) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new FraudDetectorApiError(
          `HTTP ${response.status} for POST ${TARGET_PREFIX}.${args.operationId}`,
          response.status,
          errorCode(parsed, response.status),
          parsed
        );
      } catch (error) {
        if (error instanceof FraudDetectorApiError) {
          throw error;
        }
        if (isCancelled(external)) {
          throw new FraudDetectorAbortError(args.operationId);
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw redactError(error);
      } finally {
        clearTimeout(timer);
        unlink();
      }
    }
    throw new Error(`Request failed: POST ${TARGET_PREFIX}.${sanitizeOperationId(args.operationId)}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Typed per-operation methods, generated from {@link OPERATION_IDS}. */
export interface FraudDetectorClient extends FraudDetectorOperations {}

const operationPrototype = FraudDetectorClient.prototype as unknown as Record<string, OperationImpl>;

for (const operationId of OPERATION_IDS) {
  operationPrototype[`${operationId.charAt(0).toLowerCase()}${operationId.slice(1)}`] = function (
    input = {},
    options = {}
  ) {
    return this.request(operationId, input, options, toQueryParams(input));
  };
}

/** Convenience factory mirroring `new FraudDetectorClient(options)`. */
export function createClient(options: ClientOptions = {}): FraudDetectorClient {
  return new FraudDetectorClient(options);
}

/**
 * Credential-provider option.
 *
 * Written next to {@link CredentialsProvider} as a second declaration of the
 * same interface; TypeScript merges it into the `ClientOptions` type above.
 */
export interface ClientOptions {
  /** Async source of short-lived credentials refreshed with single-flight. */
  readonly credentials?: CredentialsProvider;
}

export {
  UNSAFE_KEYS,
  assertSafeInput,
  assertSafePath,
  parseBaseUrl,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeOperationId,
};
