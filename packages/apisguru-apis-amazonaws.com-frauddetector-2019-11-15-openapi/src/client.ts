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
 */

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
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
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

/** Error thrown for non-2xx responses. */
export class FraudDetectorApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: unknown;

  constructor(message: string, status: number, code: string, body: unknown) {
    super(message);
    this.name = "FraudDetectorApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

/** Reject CR/LF sequences so header values cannot be injected. */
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

/** Narrow a decoded response body to the shape declared for an operation. */
function asResponse<T>(raw: unknown): T {
  const value: unknown = raw === undefined || raw === null ? {} : raw;
  return value as T;
}

/** Arguments for the internal request helper. */
interface CallArgs {
  readonly operationId: OperationId;
  readonly body?: unknown;
  readonly query?: QueryParams;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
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

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? `https://frauddetector.${this.region}.amazonaws.com`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.signal = options.signal;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * OpenAPI paths here carry a `#X-Amz-Target=...` marker; the fragment is
   * dropped from the request target because the operation travels in the
   * `X-Amz-Target` header.
   */
  buildUrl(path: string, query?: QueryParams): URL {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const rawPath = path.split("#")[0] ?? path;
    const relative = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    if (relative.startsWith("//") || relative.includes("\\")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${origin.origin}${relative}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Low-level typed dispatch for any operation in {@link SDK_ENDPOINTS}. */
  async request<TOut = ApiResult>(
    operationId: OperationId,
    body: unknown = {},
    options: RequestOptions = {},
    query?: QueryParams
  ): Promise<TOut> {
    return asResponse<TOut>(await this.call({ operationId, body, query, ...options }));
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.BatchCreateVariable`. */
  async batchCreateVariable(
    input: { readonly variableEntries: VariableEntryList; readonly tags?: Tags },
    options: RequestOptions = {}
  ): Promise<{ readonly errors?: BatchErrors }> {
    return this.request("BatchCreateVariable", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.BatchGetVariable`. */
  async batchGetVariable(
    input: { readonly names: StringList },
    options: RequestOptions = {}
  ): Promise<{ readonly variables?: VariableList; readonly errors?: BatchErrors }> {
    return this.request("BatchGetVariable", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CancelBatchImportJob`. */
  async cancelBatchImportJob(
    input: { readonly jobId: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("CancelBatchImportJob", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CancelBatchPredictionJob`. */
  async cancelBatchPredictionJob(
    input: { readonly jobId: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("CancelBatchPredictionJob", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CreateBatchImportJob`. */
  async createBatchImportJob(
    input: {
      readonly jobId: string;
      readonly inputPath: string;
      readonly outputPath: string;
      readonly eventTypeName: string;
      readonly iamRoleArn: string;
      readonly tags?: Tags;
    },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("CreateBatchImportJob", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CreateBatchPredictionJob`. */
  async createBatchPredictionJob(
    input: {
      readonly jobId: string;
      readonly inputPath: string;
      readonly outputPath: string;
      readonly eventTypeName: string;
      readonly detectorName: string;
      readonly detectorVersion?: string;
      readonly iamRoleArn: string;
      readonly tags?: Tags;
    },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("CreateBatchPredictionJob", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CreateDetectorVersion`. */
  async createDetectorVersion(
    input: {
      readonly detectorId: string;
      readonly description?: string;
      readonly externalModelEndpoints?: StringList;
      readonly rules: RuleList;
      readonly modelVersions?: ListOfModelVersions;
      readonly ruleExecutionMode?: string;
      readonly tags?: Tags;
    },
    options: RequestOptions = {}
  ): Promise<{
    readonly detectorId?: string;
    readonly detectorVersionId?: string;
    readonly status?: string;
  }> {
    return this.request("CreateDetectorVersion", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CreateList`. */
  async createList(
    input: {
      readonly name: string;
      readonly elements?: ElementsList;
      readonly variableType?: string;
      readonly description?: string;
      readonly tags?: Tags;
    },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("CreateList", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CreateModel`. */
  async createModel(
    input: {
      readonly modelId: string;
      readonly modelType: string;
      readonly description?: string;
      readonly eventTypeName: string;
      readonly tags?: Tags;
    },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("CreateModel", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CreateModelVersion`. */
  async createModelVersion(
    input: {
      readonly modelId: string;
      readonly modelType: string;
      readonly trainingDataSource: string;
      readonly trainingDataSchema: TrainingDataSchema;
      readonly externalEventsDetail?: ExternalEventsDetail;
      readonly ingestedEventsDetail?: IngestedEventsDetail;
      readonly tags?: Tags;
    },
    options: RequestOptions = {}
  ): Promise<{
    readonly modelId?: string;
    readonly modelType?: string;
    readonly modelVersionNumber?: string;
    readonly status?: string;
  }> {
    return this.request("CreateModelVersion", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CreateRule`. */
  async createRule(
    input: {
      readonly ruleId: string;
      readonly detectorId: string;
      readonly description?: string;
      readonly expression: string;
      readonly language: string;
      readonly outcomes: StringList;
      readonly tags?: Tags;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly rule?: RuleDetail }> {
    return this.request("CreateRule", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.CreateVariable`. */
  async createVariable(
    input: {
      readonly name: string;
      readonly dataType: string;
      readonly dataSource: string;
      readonly defaultValue: string;
      readonly description?: string;
      readonly variableType?: string;
      readonly tags?: Tags;
    },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("CreateVariable", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteBatchImportJob`. */
  async deleteBatchImportJob(
    input: { readonly jobId: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("DeleteBatchImportJob", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteBatchPredictionJob`. */
  async deleteBatchPredictionJob(
    input: { readonly jobId: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("DeleteBatchPredictionJob", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteDetector`. */
  async deleteDetector(
    input: { readonly detectorId: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("DeleteDetector", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteDetectorVersion`. */
  async deleteDetectorVersion(
    input: { readonly detectorId: string; readonly detectorVersionId: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("DeleteDetectorVersion", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteEntityType`. */
  async deleteEntityType(
    input: { readonly name: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("DeleteEntityType", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteEvent`. */
  async deleteEvent(
    input: { readonly eventId: string; readonly eventTypeName: string; readonly deleteAuditHistory?: boolean },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("DeleteEvent", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteEventType`. */
  async deleteEventType(
    input: { readonly name: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("DeleteEventType", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteEventsByEventType`. */
  async deleteEventsByEventType(
    input: { readonly eventTypeName: string },
    options: RequestOptions = {}
  ): Promise<{ readonly eventTypeName?: string; readonly eventsDeletionStatus?: string }> {
    return this.request("DeleteEventsByEventType", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteExternalModel`. */
  async deleteExternalModel(
    input: { readonly modelEndpoint: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("DeleteExternalModel", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteLabel`. */
  async deleteLabel(
    input: { readonly name: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("DeleteLabel", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteList`. */
  async deleteList(
    input: { readonly name: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("DeleteList", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteModel`. */
  async deleteModel(
    input: { readonly modelId: string; readonly modelType: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("DeleteModel", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteModelVersion`. */
  async deleteModelVersion(
    input: { readonly modelId: string; readonly modelType: string; readonly modelVersionNumber: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("DeleteModelVersion", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteOutcome`. */
  async deleteOutcome(
    input: { readonly name: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("DeleteOutcome", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteRule`. */
  async deleteRule(input: { readonly rule: Rule }, options: RequestOptions = {}): Promise<ApiResult> {
    return this.request("DeleteRule", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DeleteVariable`. */
  async deleteVariable(
    input: { readonly name: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("DeleteVariable", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DescribeDetector`. */
  async describeDetector(
    input: { readonly detectorId: string; readonly nextToken?: string; readonly maxResults?: number },
    options: RequestOptions = {}
  ): Promise<{
    readonly detectorId?: string;
    readonly detectorVersionSummaries?: DetectorVersionSummaryList;
    readonly nextToken?: string;
    readonly arn?: string;
  }> {
    return this.request("DescribeDetector", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.DescribeModelVersions`. */
  async describeModelVersions(
    input: {
      readonly modelId?: string;
      readonly modelVersionNumber?: string;
      readonly modelType?: string;
      readonly nextToken?: string;
      readonly maxResults?: number;
    } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly modelVersionDetails?: ModelVersionDetailList; readonly nextToken?: string }> {
    const query: QueryParams = { maxResults: input.maxResults, nextToken: input.nextToken };
    return this.request("DescribeModelVersions", input, options, query);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetBatchImportJobs`. */
  async getBatchImportJobs(
    input: { readonly jobId?: string; readonly maxResults?: number; readonly nextToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly batchImports?: BatchImportList; readonly nextToken?: string }> {
    const query: QueryParams = { maxResults: input.maxResults, nextToken: input.nextToken };
    return this.request("GetBatchImportJobs", input, options, query);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetBatchPredictionJobs`. */
  async getBatchPredictionJobs(
    input: { readonly jobId?: string; readonly maxResults?: number; readonly nextToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly batchPredictions?: BatchPredictionList; readonly nextToken?: string }> {
    const query: QueryParams = { maxResults: input.maxResults, nextToken: input.nextToken };
    return this.request("GetBatchPredictionJobs", input, options, query);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetDeleteEventsByEventTypeStatus`. */
  async getDeleteEventsByEventTypeStatus(
    input: { readonly eventTypeName: string },
    options: RequestOptions = {}
  ): Promise<{ readonly eventTypeName?: string; readonly eventsDeletionStatus?: string }> {
    return this.request("GetDeleteEventsByEventTypeStatus", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetDetectorVersion`. */
  async getDetectorVersion(
    input: { readonly detectorId: string; readonly detectorVersionId: string },
    options: RequestOptions = {}
  ): Promise<{
    readonly detectorId?: string;
    readonly detectorVersionId?: string;
    readonly description?: string;
    readonly externalModelEndpoints?: StringList;
    readonly modelVersions?: ListOfModelVersions;
    readonly rules?: RuleList;
    readonly status?: string;
    readonly lastUpdatedTime?: string;
    readonly createdTime?: string;
    readonly ruleExecutionMode?: string;
    readonly arn?: string;
  }> {
    return this.request("GetDetectorVersion", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetDetectors`. */
  async getDetectors(
    input: { readonly detectorId?: string; readonly nextToken?: string; readonly maxResults?: number } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly detectors?: DetectorList; readonly nextToken?: string }> {
    const query: QueryParams = { maxResults: input.maxResults, nextToken: input.nextToken };
    return this.request("GetDetectors", input, options, query);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetEntityTypes`. */
  async getEntityTypes(
    input: { readonly name?: string; readonly nextToken?: string; readonly maxResults?: number } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly entityTypes?: EntityTypeList; readonly nextToken?: string }> {
    const query: QueryParams = { maxResults: input.maxResults, nextToken: input.nextToken };
    return this.request("GetEntityTypes", input, options, query);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetEvent`. */
  async getEvent(
    input: { readonly eventId: string; readonly eventTypeName: string },
    options: RequestOptions = {}
  ): Promise<{ readonly event?: Event }> {
    return this.request("GetEvent", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetEventPrediction`. */
  async getEventPrediction(
    input: {
      readonly detectorId: string;
      readonly detectorVersionId?: string;
      readonly eventId: string;
      readonly eventTypeName: string;
      readonly entities: Entities;
      readonly eventTimestamp: string;
      readonly eventVariables: EventVariableMap;
      readonly externalModelEndpointDataBlobs?: ExternalModelEndpointDataBlobMap;
    },
    options: RequestOptions = {}
  ): Promise<{
    readonly modelScores?: ListOfModelScores;
    readonly ruleResults?: ListOfRuleResults;
    readonly externalModelOutputs?: ListOfExternalModelOutputs;
  }> {
    return this.request("GetEventPrediction", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetEventPredictionMetadata`. */
  async getEventPredictionMetadata(
    input: {
      readonly eventId: string;
      readonly eventTypeName: string;
      readonly detectorId: string;
      readonly detectorVersionId: string;
      readonly predictionTimestamp: string;
    },
    options: RequestOptions = {}
  ): Promise<{
    readonly eventId?: string;
    readonly eventTypeName?: string;
    readonly entityId?: string;
    readonly entityType?: string;
    readonly eventTimestamp?: string;
    readonly detectorId?: string;
    readonly detectorVersionId?: string;
    readonly detectorVersionStatus?: string;
    readonly eventVariables?: ListOfEventVariableSummaries;
    readonly rules?: EvaluatedRuleList;
    readonly ruleExecutionMode?: string;
    readonly outcomes?: StringList;
    readonly evaluatedModelVersions?: ListOfEvaluatedModelVersions;
    readonly evaluatedExternalModels?: ListOfEvaluatedExternalModels;
    readonly predictionTimestamp?: string;
  }> {
    return this.request("GetEventPredictionMetadata", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetEventTypes`. */
  async getEventTypes(
    input: { readonly name?: string; readonly nextToken?: string; readonly maxResults?: number } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly eventTypes?: EventTypeList; readonly nextToken?: string }> {
    const query: QueryParams = { maxResults: input.maxResults, nextToken: input.nextToken };
    return this.request("GetEventTypes", input, options, query);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetExternalModels`. */
  async getExternalModels(
    input: { readonly modelEndpoint?: string; readonly nextToken?: string; readonly maxResults?: number } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly externalModels?: ExternalModelList; readonly nextToken?: string }> {
    const query: QueryParams = { maxResults: input.maxResults, nextToken: input.nextToken };
    return this.request("GetExternalModels", input, options, query);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetKMSEncryptionKey`. */
  async getKMSEncryptionKey(options: RequestOptions = {}): Promise<{ readonly kmsKey?: KMSKey }> {
    return this.request("GetKMSEncryptionKey", {}, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetLabels`. */
  async getLabels(
    input: { readonly name?: string; readonly nextToken?: string; readonly maxResults?: number } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly labels?: LabelList; readonly nextToken?: string }> {
    const query: QueryParams = { maxResults: input.maxResults, nextToken: input.nextToken };
    return this.request("GetLabels", input, options, query);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetListElements`. */
  async getListElements(
    input: { readonly name: string; readonly nextToken?: string; readonly maxResults?: number },
    options: RequestOptions = {}
  ): Promise<{ readonly elements?: ElementsList; readonly nextToken?: string }> {
    const query: QueryParams = { maxResults: input.maxResults, nextToken: input.nextToken };
    return this.request("GetListElements", input, options, query);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetListsMetadata`. */
  async getListsMetadata(
    input: { readonly name?: string; readonly nextToken?: string; readonly maxResults?: number } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly lists?: AllowDenyLists; readonly nextToken?: string }> {
    const query: QueryParams = { maxResults: input.maxResults, nextToken: input.nextToken };
    return this.request("GetListsMetadata", input, options, query);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetModelVersion`. */
  async getModelVersion(
    input: { readonly modelId: string; readonly modelType: string; readonly modelVersionNumber: string },
    options: RequestOptions = {}
  ): Promise<{
    readonly modelId?: string;
    readonly modelType?: string;
    readonly modelVersionNumber?: string;
    readonly trainingDataSource?: string;
    readonly trainingDataSchema?: TrainingDataSchema;
    readonly externalEventsDetail?: ExternalEventsDetail;
    readonly ingestedEventsDetail?: IngestedEventsDetail;
    readonly status?: string;
    readonly arn?: string;
  }> {
    return this.request("GetModelVersion", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetModels`. */
  async getModels(
    input: {
      readonly modelId?: string;
      readonly modelType?: string;
      readonly nextToken?: string;
      readonly maxResults?: number;
    } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly nextToken?: string; readonly models?: ModelList }> {
    const query: QueryParams = { maxResults: input.maxResults, nextToken: input.nextToken };
    return this.request("GetModels", input, options, query);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetOutcomes`. */
  async getOutcomes(
    input: { readonly name?: string; readonly nextToken?: string; readonly maxResults?: number } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly outcomes?: OutcomeList; readonly nextToken?: string }> {
    const query: QueryParams = { maxResults: input.maxResults, nextToken: input.nextToken };
    return this.request("GetOutcomes", input, options, query);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetRules`. */
  async getRules(
    input: {
      readonly ruleId?: string;
      readonly detectorId: string;
      readonly ruleVersion?: string;
      readonly nextToken?: string;
      readonly maxResults?: number;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly ruleDetails?: RuleDetailList; readonly nextToken?: string }> {
    const query: QueryParams = { maxResults: input.maxResults, nextToken: input.nextToken };
    return this.request("GetRules", input, options, query);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.GetVariables`. */
  async getVariables(
    input: { readonly name?: string; readonly nextToken?: string; readonly maxResults?: number } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly variables?: VariableList; readonly nextToken?: string }> {
    const query: QueryParams = { maxResults: input.maxResults, nextToken: input.nextToken };
    return this.request("GetVariables", input, options, query);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.ListEventPredictions`. */
  async listEventPredictions(
    input: {
      readonly eventId?: FilterCondition;
      readonly eventType?: FilterCondition;
      readonly detectorId?: FilterCondition;
      readonly detectorVersionId?: FilterCondition;
      readonly predictionTimeRange?: PredictionTimeRange;
      readonly nextToken?: string;
      readonly maxResults?: number;
    } = {},
    options: RequestOptions = {}
  ): Promise<{ readonly eventPredictionSummaries?: ListOfEventPredictionSummaries; readonly nextToken?: string }> {
    const query: QueryParams = { maxResults: input.maxResults, nextToken: input.nextToken };
    return this.request("ListEventPredictions", input, options, query);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.ListTagsForResource`. */
  async listTagsForResource(
    input: { readonly resourceARN: string; readonly nextToken?: string; readonly maxResults?: number },
    options: RequestOptions = {}
  ): Promise<{ readonly tags?: Tags; readonly nextToken?: string }> {
    const query: QueryParams = { maxResults: input.maxResults, nextToken: input.nextToken };
    return this.request("ListTagsForResource", input, options, query);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.PutDetector`. */
  async putDetector(
    input: {
      readonly detectorId: string;
      readonly description?: string;
      readonly eventTypeName: string;
      readonly tags?: Tags;
    },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("PutDetector", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.PutEntityType`. */
  async putEntityType(
    input: { readonly name: string; readonly description?: string; readonly tags?: Tags },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("PutEntityType", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.PutEventType`. */
  async putEventType(
    input: {
      readonly name: string;
      readonly description?: string;
      readonly eventVariables: StringList;
      readonly labels?: StringList;
      readonly entityTypes: StringList;
      readonly eventIngestion?: string;
      readonly tags?: Tags;
      readonly eventOrchestration?: EventOrchestration;
    },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("PutEventType", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.PutExternalModel`. */
  async putExternalModel(
    input: {
      readonly modelEndpoint: string;
      readonly modelSource: string;
      readonly invokeModelEndpointRoleArn: string;
      readonly inputConfiguration: ModelInputConfiguration;
      readonly outputConfiguration: ModelOutputConfiguration;
      readonly modelEndpointStatus: string;
      readonly tags?: Tags;
    },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("PutExternalModel", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.PutKMSEncryptionKey`. */
  async putKMSEncryptionKey(
    input: { readonly kmsEncryptionKeyArn: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("PutKMSEncryptionKey", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.PutLabel`. */
  async putLabel(
    input: { readonly name: string; readonly description?: string; readonly tags?: Tags },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("PutLabel", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.PutOutcome`. */
  async putOutcome(
    input: { readonly name: string; readonly description?: string; readonly tags?: Tags },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("PutOutcome", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.SendEvent`. */
  async sendEvent(
    input: {
      readonly eventId: string;
      readonly eventTypeName: string;
      readonly eventTimestamp: string;
      readonly eventVariables: EventVariableMap;
      readonly assignedLabel?: string;
      readonly labelTimestamp?: string;
      readonly entities: Entities;
    },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("SendEvent", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.TagResource`. */
  async tagResource(
    input: { readonly resourceARN: string; readonly tags: Tags },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("TagResource", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.UntagResource`. */
  async untagResource(
    input: { readonly resourceARN: string; readonly tagKeys: StringList },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("UntagResource", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.UpdateDetectorVersion`. */
  async updateDetectorVersion(
    input: {
      readonly detectorId: string;
      readonly detectorVersionId: string;
      readonly externalModelEndpoints: StringList;
      readonly rules: RuleList;
      readonly description?: string;
      readonly modelVersions?: ListOfModelVersions;
      readonly ruleExecutionMode?: string;
    },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("UpdateDetectorVersion", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.UpdateDetectorVersionMetadata`. */
  async updateDetectorVersionMetadata(
    input: { readonly detectorId: string; readonly detectorVersionId: string; readonly description: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("UpdateDetectorVersionMetadata", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.UpdateDetectorVersionStatus`. */
  async updateDetectorVersionStatus(
    input: { readonly detectorId: string; readonly detectorVersionId: string; readonly status: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("UpdateDetectorVersionStatus", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.UpdateEventLabel`. */
  async updateEventLabel(
    input: {
      readonly eventId: string;
      readonly eventTypeName: string;
      readonly assignedLabel: string;
      readonly labelTimestamp: string;
    },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("UpdateEventLabel", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.UpdateList`. */
  async updateList(
    input: {
      readonly name: string;
      readonly elements?: ElementsList;
      readonly description?: string;
      readonly updateMode?: string;
      readonly variableType?: string;
    },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("UpdateList", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.UpdateModel`. */
  async updateModel(
    input: { readonly modelId: string; readonly modelType: string; readonly description?: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("UpdateModel", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.UpdateModelVersion`. */
  async updateModelVersion(
    input: {
      readonly modelId: string;
      readonly modelType: string;
      readonly majorVersionNumber: string;
      readonly externalEventsDetail?: ExternalEventsDetail;
      readonly ingestedEventsDetail?: IngestedEventsDetail;
      readonly tags?: Tags;
    },
    options: RequestOptions = {}
  ): Promise<{
    readonly modelId?: string;
    readonly modelType?: string;
    readonly modelVersionNumber?: string;
    readonly status?: string;
  }> {
    return this.request("UpdateModelVersion", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.UpdateModelVersionStatus`. */
  async updateModelVersionStatus(
    input: {
      readonly modelId: string;
      readonly modelType: string;
      readonly modelVersionNumber: string;
      readonly status: string;
    },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("UpdateModelVersionStatus", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.UpdateRuleMetadata`. */
  async updateRuleMetadata(
    input: { readonly rule: Rule; readonly description: string },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("UpdateRuleMetadata", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.UpdateRuleVersion`. */
  async updateRuleVersion(
    input: {
      readonly rule: Rule;
      readonly description?: string;
      readonly expression: string;
      readonly language: string;
      readonly outcomes: StringList;
      readonly tags?: Tags;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly rule?: RuleDetail }> {
    return this.request("UpdateRuleVersion", input, options);
  }

  /** `POST /#X-Amz-Target=AWSHawksNestServiceFacade.UpdateVariable`. */
  async updateVariable(
    input: {
      readonly name: string;
      readonly defaultValue?: string;
      readonly description?: string;
      readonly variableType?: string;
    },
    options: RequestOptions = {}
  ): Promise<ApiResult> {
    return this.request("UpdateVariable", input, options);
  }

  private async call(args: CallArgs): Promise<unknown> {
    const url = this.buildUrl(targetPath(args.operationId), args.query);
    const payload = JSON.stringify(args.body ?? {});
    const extraHeaders = args.headers ?? {};
    const external = args.signal ?? this.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      external?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...extraHeaders })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Content-Type", "application/x-amz-json-1.1");
        headers.set("Accept", "application/json");
        headers.set(TARGET_HEADER, `${TARGET_PREFIX}.${args.operationId}`);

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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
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
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: POST ${TARGET_PREFIX}.${args.operationId}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new FraudDetectorClient(options)`. */
export function createClient(options: ClientOptions = {}): FraudDetectorClient {
  return new FraudDetectorClient(options);
}
