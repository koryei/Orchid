/**
 * Zero-dependency TypeScript SDK for the Amazon Comprehend API (2017-11-27).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a typed method over one shared transport
 * that resolves the OpenAPI path template, query parameters and JSON body
 * documented in
 * `specs/valid/apisguru-apis-amazonaws.com-comprehend-2017-11-27-openapi.json`.
 *
 * Endpoint methods are generated from one compact operation table, so the
 * endpoint manifest and the client surface can never drift apart.
 *
 * The transport is hardened against hostile input: origin overrides, path
 * traversal, prototype pollution, CRLF header injection, oversized or deeply
 * nested payloads, unbounded `Retry-After` backoff and credential leakage in
 * error messages.
 */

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

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Static AWS credentials used for SigV4 request signing. */
export interface AwsCredentials {
  accessKeyId: string;
  secretAccessKey: string;
  sessionToken?: string;
}

/** Configuration for {@link ComprehendClient}. */
export interface ComprehendClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  credentials?: AwsCredentials;
}

/** Error thrown for every non-2xx response. */
export class ComprehendApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ComprehendApiError";
    this.status = status;
    this.body = sanitizeErrorBody(body);
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://comprehend.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_NAME = "comprehend";
export const SERVICE_TARGET_PREFIX = "Comprehend_20171127";

/** Maximum nesting depth accepted in request payloads and responses. */
export const MAX_SAFE_DEPTH = 64;

/** Maximum response body size, in bytes, that the transport will read. */
export const MAX_RESPONSE_BYTES = 32 * 1024 * 1024;

/** Upper bound applied to any single retry delay, in milliseconds. */
export const MAX_BACKOFF_MS = 2_000;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

const SECRET_KEY_PATTERN =
  /(?:authorization|credential|token|secret|password|passwd|api[-_]?key|access[-_]?key|signature|session)/i;

const REDACTED = "[REDACTED]";
const POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const UNSAFE_PATH_CHARS = /[\u0000-\u001f\u007f-\u009f\\]/;
const FOREIGN_ORIGIN = "Refusing to send a request to a foreign origin";
const TOO_DEEP = "Payload nesting is too deep";

/** Free-form string returned by the service. */
export type TextString = string;
/** Identifier of an asynchronous job, 1-32 characters. */
export type JobId = string;
/** Opaque pagination token returned by a truncated response. */
export type PaginationToken = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Maximum number of results returned in one page (1-500). */
export type MaxResultsInteger = number;

/** Supported language code. */
export type LanguageCode =
  | "en"
  | "es"
  | "fr"
  | "de"
  | "it"
  | "pt"
  | "ar"
  | "hi"
  | "ja"
  | "ko"
  | "zh"
  | "zh-TW";

/** Language code accepted by the syntax operations. */
export type SyntaxLanguageCode = "en" | "es" | "fr" | "de" | "it" | "pt";

/** Status of an asynchronous detection or inference job. */
export type JobStatus =
  | "SUBMITTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "FAILED"
  | "STOP_REQUESTED"
  | "STOPPED";

/** Sentiment inferred for a document. */
export type SentimentType = "POSITIVE" | "NEGATIVE" | "NEUTRAL" | "MIXED";

/** Status of a custom model. */
export type ModelStatus =
  | "SUBMITTED"
  | "TRAINING"
  | "DELETING"
  | "STOP_REQUESTED"
  | "STOPPED"
  | "IN_ERROR"
  | "TRAINED"
  | "TRAINED_WITH_WARNING";

/** Status of an endpoint. */
export type EndpointStatus = "CREATING" | "DELETING" | "FAILED" | "IN_SERVICE" | "UPDATING";

/** Status of a flywheel. */
export type FlywheelStatus = "CREATING" | "ACTIVE" | "UPDATING" | "DELETING" | "FAILED";

/** Query value types accepted by {@link appendQuery}. */
export type QueryValue = string | number | boolean | undefined | null | ReadonlyArray<string | number>;

/** Query parameter bag accepted by {@link appendQuery}. */
export type QueryParams = Record<string, QueryValue>;

/** Result of splitting an OpenAPI path template on its `#` fragment marker. */
export interface TemplateParts {
  /** The concrete HTTP path portion of the template. */
  readonly path: string;
  /** Query parameter names encoded in the fragment. */
  readonly fragmentKeys: string[];
}

/** Confidence levels for each sentiment. */
export interface SentimentScore {
  Positive?: number;
  Negative?: number;
  Neutral?: number;
  Mixed?: number;
}

/** Dominant language detected in a document. */
export interface DominantLanguage {
  LanguageCode?: string;
  Score?: number;
}

/** Entity detected in a document. */
export interface Entity {
  Score?: number;
  Type?: string;
  Text?: string;
  BeginOffset?: number;
  EndOffset?: number;
  BlockReferences?: BlockReference[];
}

/** Key noun phrase detected in a document. */
export interface KeyPhrase {
  Score?: number;
  Text?: string;
  BeginOffset?: number;
  EndOffset?: number;
}

/** PII entity detected in a document. */
export interface PiiEntity {
  Score?: number;
  Type?: string;
  BeginOffset?: number;
  EndOffset?: number;
}

/** Part of speech label with its confidence score. */
export interface PartOfSpeechTag {
  Tag?: string;
  Score?: number;
}

/** Syntax token describing one word of the input text. */
export interface SyntaxToken {
  TokenId?: number;
  Text?: string;
  BeginOffset?: number;
  EndOffset?: number;
  PartOfSpeech?: PartOfSpeechTag;
}

/** Nested block contained within a block. */
export interface ChildBlock {
  ChildBlockId?: string;
  BeginOffset?: number;
  EndOffset?: number;
}

/** Reference to a block of a semi-structured document. */
export interface BlockReference {
  BlockId?: string;
  BeginOffset?: number;
  EndOffset?: number;
  ChildBlocks?: ChildBlock[];
}

/** Coordinate of a polygon point. */
export interface Point {
  X?: number;
  Y?: number;
}

/** Axis-aligned bounding box of a document item. */
export interface BoundingBox {
  Height?: number;
  Left?: number;
  Top?: number;
  Width?: number;
}

/** Location of an item on a document page. */
export interface Geometry {
  BoundingBox?: BoundingBox;
  Polygon?: Point[];
}

/** Relationship between a block and its children. */
export interface RelationshipsListItem {
  Ids?: string[];
  Type?: string;
}

/** Text block of a semi-structured document. */
export interface Block {
  Id?: string;
  BlockType?: string;
  Text?: string;
  Page?: number;
  Geometry?: Geometry;
  Relationships?: RelationshipsListItem[];
}

/** Number of characters extracted from one page. */
export interface ExtractedCharactersListItem {
  Page?: number;
  Count?: number;
}

/** Metadata discovered while extracting text from a document. */
export interface DocumentMetadata {
  Pages?: number;
  ExtractedCharacters?: ExtractedCharactersListItem[];
}

/** Document type detected for one page. */
export interface DocumentTypeListItem {
  Page?: number;
  Type?: string;
}

/** Page-level error raised while reading a document. */
export interface ErrorsListItem {
  Page?: number;
  ErrorCode?: string;
  ErrorMessage?: string;
}

/** Page-level warning raised while reading a document. */
export interface WarningsListItem {
  Page?: number;
  WarnCode?: string;
  WarnMessage?: string;
}

/** Error raised for one document of a batch. */
export interface BatchItemError {
  Index?: number;
  ErrorCode?: string;
  ErrorMessage?: string;
}

/** Sentiment of one mention of an entity. */
export interface MentionSentiment {
  Sentiment?: SentimentType;
  SentimentScore?: SentimentScore;
}

/** One mention of an entity for targeted sentiment analysis. */
export interface TargetedSentimentMention {
  Score?: number;
  GroupScore?: number;
  Text?: string;
  Type?: string;
  MentionSentiment?: MentionSentiment;
  BeginOffset?: number;
  EndOffset?: number;
}

/** Entity group returned by targeted sentiment analysis. */
export interface TargetedSentimentEntity {
  DescriptiveMentionIndex?: number[];
  Mentions?: TargetedSentimentMention[];
}

/** Configuration overriding text extraction for PDF and image inputs. */
export interface DocumentReaderConfig {
  DocumentReadAction: "TEXTRACT_DETECT_DOCUMENT_TEXT" | "TEXTRACT_ANALYZE_DOCUMENT";
  DocumentReadMode?: "SERVICE_DEFAULT" | "FORCE_DOCUMENT_READ_ACTION";
  FeatureTypes?: Array<"TABLES" | "FORMS">;
}

/** Input location of an asynchronous job. */
export interface InputDataConfig {
  S3Uri: string;
  InputFormat?: "ONE_DOC_PER_FILE" | "ONE_DOC_PER_LINE";
  DocumentReaderConfig?: DocumentReaderConfig;
}

/** Output location of an asynchronous job. */
export interface OutputDataConfig {
  S3Uri: string;
  KmsKeyId?: string;
}

/** Output location of a PII detection job. */
export interface PiiOutputDataConfig {
  S3Uri: string;
  KmsKeyId?: string;
}

/** Key-value pair attached to a resource. */
export interface Tag {
  Key: string;
  Value?: string;
}

/** Optional private VPC configuration for a job. */
export interface VpcConfig {
  SecurityGroupIds: string[];
  Subnets: string[];
}

/** Configuration for redacting PII entities in job output. */
export interface RedactionConfig {
  PiiEntityTypes?: string[];
  MaskMode?: "MASK" | "REPLACE_WITH_PII_ENTITY_TYPE";
  MaskCharacter?: string;
}

/** Filter shared by job listing operations. */
export interface JobFilter {
  JobName?: string;
  JobStatus?: JobStatus;
  SubmitTimeBefore?: Timestamp;
  SubmitTimeAfter?: Timestamp;
}

/** Paged request shared by the List* operations. */
export interface PagedRequest {
  NextToken?: PaginationToken;
  MaxResults?: MaxResultsInteger;
}

/** Properties of an asynchronous detection job. */
export interface JobProperties {
  JobId?: JobId;
  JobArn?: string;
  JobName?: string;
  JobStatus?: JobStatus;
  Message?: string;
  SubmitTime?: Timestamp;
  EndTime?: Timestamp;
  InputDataConfig?: InputDataConfig;
  OutputDataConfig?: OutputDataConfig;
  LanguageCode?: LanguageCode;
  DataAccessRoleArn?: string;
  VolumeKmsKeyId?: string;
  VpcConfig?: VpcConfig;
  EntityRecognizerArn?: string;
  RedactionConfig?: RedactionConfig;
  Mode?: "ONLY_REDACTION" | "ONLY_OFFSETS";
  NumberOfTopics?: number;
  FlywheelArn?: string;
}

/** Response of the Describe*Job operations. */
export interface DescribeJobResponse {
  JobProperties?: JobProperties;
  [key: string]: unknown;
}

/** Response of a List* operation. */
export interface ListResponse {
  NextToken?: PaginationToken;
  [key: string]: unknown;
}

/** Response shared by every Batch* operation. */
export interface BatchResponse {
  ResultList?: JsonObject[];
  ErrorList?: BatchItemError[];
}

/** Response body of DetectDominantLanguage. */
export interface DetectDominantLanguageResponse {
  Languages?: DominantLanguage[];
}

/** Response body of DetectEntities. */
export interface DetectEntitiesResponse {
  Entities?: Entity[];
  DocumentMetadata?: DocumentMetadata;
  DocumentType?: DocumentTypeListItem[];
  Blocks?: Block[];
  Errors?: ErrorsListItem[];
}

/** Response body of DetectKeyPhrases. */
export interface DetectKeyPhrasesResponse {
  KeyPhrases?: KeyPhrase[];
}

/** Response body of DetectPiiEntities. */
export interface DetectPiiEntitiesResponse {
  Entities?: PiiEntity[];
}

/** Response body of DetectSentiment. */
export interface DetectSentimentResponse {
  Sentiment?: SentimentType;
  SentimentScore?: SentimentScore;
}

/** Response body of DetectSyntax. */
export interface DetectSyntaxResponse {
  SyntaxTokens?: SyntaxToken[];
}

/** Response body of DetectTargetedSentiment. */
export interface DetectTargetedSentimentResponse {
  Entities?: TargetedSentimentEntity[];
}

/** Response shared by the Start*Job operations. */
export interface StartJobResponse {
  JobId?: JobId;
  JobArn?: string;
  JobStatus?: JobStatus;
}

/** Response shared by the Stop* operations that report a job status. */
export interface StopJobResponse {
  JobId?: JobId;
  JobStatus?: JobStatus;
}

/** Request body of DetectDominantLanguage. */
export interface TextRequest {
  Text: string;
}

/** Request body of BatchDetectDominantLanguage. */
export interface BatchTextListRequest {
  TextList: string[];
}

/** Request body of the batch detection operations that take a language. */
export interface BatchLanguageRequest extends BatchTextListRequest {
  LanguageCode: LanguageCode;
}

/** Request body of BatchDetectSyntax. */
export interface BatchSyntaxRequest extends BatchTextListRequest {
  LanguageCode: SyntaxLanguageCode;
}

/** Request body of DetectKeyPhrases, DetectSentiment and DetectTargetedSentiment. */
export interface TextLanguageRequest {
  Text: string;
  LanguageCode: LanguageCode;
}

/** Request body of DetectSyntax. */
export interface SyntaxRequest {
  Text: string;
  LanguageCode: SyntaxLanguageCode;
}

/** Request body of DetectPiiEntities and ContainsPiiEntities. */
export interface PiiTextRequest extends TextLanguageRequest {}

/** Request body of DetectEntities. */
export interface DetectEntitiesRequest {
  Text?: string;
  LanguageCode?: LanguageCode;
  EndpointArn?: string;
  Bytes?: string;
  DocumentReaderConfig?: DocumentReaderConfig;
}

/** Request body of ClassifyDocument. */
export interface ClassifyDocumentRequest {
  EndpointArn: string;
  Text?: string;
  Bytes?: string;
  DocumentReaderConfig?: DocumentReaderConfig;
}

/** Request body of the Describe*Job and Stop*Job operations. */
export interface JobIdRequest {
  JobId: JobId;
}

/** Request body of the List* operations. */
export interface ListRequest {
  Filter?: JobFilter;
  NextToken?: PaginationToken;
  MaxResults?: MaxResultsInteger;
}

/** Fields shared by every Start*Job request. */
export interface StartJobFields {
  InputDataConfig: InputDataConfig;
  OutputDataConfig: OutputDataConfig;
  DataAccessRoleArn: string;
  JobName?: string;
  ClientRequestToken?: string;
  VolumeKmsKeyId?: string;
  VpcConfig?: VpcConfig;
  Tags?: Tag[];
}

/** Request body of the Start*Job operations that take a language code. */
export interface StartLanguageJobRequest extends StartJobFields {
  LanguageCode: LanguageCode;
}

/** Request body of StartPiiEntitiesDetectionJob. */
export interface StartPiiJobRequest extends StartJobFields {
  Mode: "ONLY_REDACTION" | "ONLY_OFFSETS";
  RedactionConfig?: RedactionConfig;
  LanguageCode: LanguageCode;
}

/** Request body of StartEventsDetectionJob. */
export interface StartEventsJobRequest extends StartLanguageJobRequest {
  TargetEventTypes: string[];
}

/** Request body of ListTagsForResource and DescribeResourcePolicy. */
export interface ResourceArnRequest {
  ResourceArn: string;
}

/** Request body of TagResource. */
export interface TagResourceRequest extends ResourceArnRequest {
  Tags: Tag[];
}

/** Request body of UntagResource. */
export interface UntagResourceRequest extends ResourceArnRequest {
  TagKeys: string[];
}

/** Request body of PutResourcePolicy. */
export interface PutResourcePolicyRequest extends ResourceArnRequest {
  ResourcePolicy: string;
  PolicyRevisionId?: string;
}

/** Request body of DeleteResourcePolicy. */
export interface PolicyRevisionRequest extends ResourceArnRequest {
  PolicyRevisionId?: string;
}

/** Request body of CreateEndpoint. */
export interface CreateEndpointRequest {
  EndpointName: string;
  ModelArn?: string;
  DesiredInferenceUnits: number;
  ClientRequestToken?: string;
  Tags?: Tag[];
  DataAccessRoleArn?: string;
  FlywheelArn?: string;
}

/** Request body of UpdateEndpoint. */
export interface UpdateEndpointRequest {
  EndpointArn: string;
  DesiredModelArn?: string;
  DesiredInferenceUnits?: number;
  DesiredDataAccessRoleArn?: string;
  FlywheelArn?: string;
}

/** Request body of CreateDataset. */
export interface CreateDatasetRequest {
  FlywheelArn: string;
  DatasetName: string;
  DatasetType?: "TRAIN" | "TEST";
  Description?: string;
  InputDataConfig: JsonObject;
  ClientRequestToken?: string;
  Tags?: Tag[];
}

/** Request body of CreateFlywheel. */
export interface CreateFlywheelRequest {
  FlywheelName: string;
  ActiveModelArn?: string;
  DataAccessRoleArn: string;
  TaskConfig?: JsonObject;
  ModelType?: "DOCUMENT_CLASSIFIER" | "ENTITY_RECOGNIZER";
  DataLakeS3Uri: string;
  DataSecurityConfig?: JsonObject;
  ClientRequestToken?: string;
  Tags?: Tag[];
}

/** Request body of UpdateFlywheel. */
export interface UpdateFlywheelRequest {
  FlywheelArn: string;
  ActiveModelArn?: string;
  DataAccessRoleArn?: string;
  DataSecurityConfig?: JsonObject;
}

/** Request body of CreateDocumentClassifier. */
export interface CreateDocumentClassifierRequest {
  DocumentClassifierName: string;
  VersionName?: string;
  DataAccessRoleArn: string;
  Tags?: Tag[];
  InputDataConfig: JsonObject;
  OutputDataConfig?: JsonObject;
  ClientRequestToken?: string;
  LanguageCode: LanguageCode;
  VolumeKmsKeyId?: string;
  VpcConfig?: VpcConfig;
  Mode?: "MULTI_CLASS" | "MULTI_LABEL";
  ModelKmsKeyId?: string;
  ModelPolicy?: string;
}

/** Request body of CreateEntityRecognizer. */
export interface CreateEntityRecognizerRequest {
  RecognizerName: string;
  VersionName?: string;
  DataAccessRoleArn: string;
  Tags?: Tag[];
  InputDataConfig: JsonObject;
  ClientRequestToken?: string;
  LanguageCode: LanguageCode;
  VolumeKmsKeyId?: string;
  VpcConfig?: VpcConfig;
  ModelKmsKeyId?: string;
  ModelPolicy?: string;
}

/** Request body of ImportModel. */
export interface ImportModelRequest {
  SourceModelArn: string;
  ModelName?: string;
  VersionName?: string;
  ModelKmsKeyId?: string;
  DataAccessRoleArn?: string;
  Tags?: Tag[];
}

/** Request body of DeleteDocumentClassifier and StopTrainingDocumentClassifier. */
export interface DocumentClassifierArnRequest {
  DocumentClassifierArn: string;
}

/** Request body of DeleteEntityRecognizer and StopTrainingEntityRecognizer. */
export interface EntityRecognizerArnRequest {
  EntityRecognizerArn: string;
}

/** Request body of DeleteEndpoint and DescribeEndpoint. */
export interface EndpointArnRequest {
  EndpointArn: string;
}

/** Request body of DeleteFlywheel and DescribeFlywheel. */
export interface FlywheelArnRequest {
  FlywheelArn: string;
}

/** Request body of StartFlywheelIteration. */
export interface StartFlywheelIterationRequest {
  FlywheelArn: string;
  ClientRequestToken?: string;
}

/** Request body of DescribeFlywheelIteration. */
export interface DescribeFlywheelIterationRequest {
  FlywheelArn: string;
  FlywheelIterationId: string;
}

/** Request body of ListFlywheelIterationHistory. */
export interface ListFlywheelIterationHistoryRequest {
  FlywheelArn: string;
  Filter?: JsonObject;
  NextToken?: PaginationToken;
  MaxResults?: MaxResultsInteger;
}

/** Request body of ListDatasets. */
export interface ListDatasetsRequest {
  FlywheelArn?: string;
  Filter?: JsonObject;
  NextToken?: PaginationToken;
  MaxResults?: MaxResultsInteger;
}

const hasTraversal = (value: string): boolean => {
  let decoded = value;
  for (let round = 0; round < 3; round += 1) {
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) {
        break;
      }
      decoded = next;
    } catch {
      break;
    }
  }
  return (
    /(^|[/\\])\.\.?([/\\]|$)/.test(decoded) ||
    /[.][.](?:[/\\]|[?#]|$)/.test(decoded) ||
    /%2e/i.test(decoded) ||
    /%2f|%5c/i.test(value)
  );
};

/**
 * Splits an OpenAPI path template such as `/finding/{id}#analyzerArn` into the
 * HTTP path and the query keys named by the fragment.
 */
export function splitTemplate(template: string): TemplateParts {
  const hashAt = template.indexOf("#");
  if (hashAt < 0) {
    return { path: template, fragmentKeys: [] };
  }
  return {
    path: template.slice(0, hashAt),
    fragmentKeys: template
      .slice(hashAt + 1)
      .split("&")
      .map((key) => key.trim())
      .filter((key) => key.length > 0),
  };
}

/**
 * Percent-encodes one path parameter, rejecting traversal and
 * control-character payloads.
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (UNSAFE_PATH_CHARS.test(raw) || hasTraversal(raw)) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

/**
 * Substitutes `{name}` placeholders in a path template with encoded values.
 *
 * @throws Error when a placeholder has no value or a value is unsafe.
 */
export function fillPath(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * userinfo, backslash-smuggled or traversal paths that would escape the base
 * origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.username.length > 0 || base.password.length > 0) {
    throw new Error(FOREIGN_ORIGIN);
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (
    relative.startsWith("//") ||
    relative.includes("\\") ||
    UNSAFE_PATH_CHARS.test(relative) ||
    hasTraversal(relative.split(/[?#]/)[0] ?? "")
  ) {
    throw new Error(FOREIGN_ORIGIN);
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error(FOREIGN_ORIGIN);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error(FOREIGN_ORIGIN);
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any existing query and
 * fragment. `undefined`, `null` and empty string values are dropped; array
 * values are appended once per element. Keys are always written literally so
 * that `__proto__` and `constructor` stay inert data.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  return `${head}${head.includes("?") ? "&" : "?"}${qs}${tail}`;
}

/**
 * Measures the nesting depth of a parsed JSON value, stopping as soon as
 * `limit` is exceeded so hostile deep payloads stay linear.
 */
export function jsonDepth(value: unknown, limit = MAX_SAFE_DEPTH): number {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 1 }];
  let max = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    if (entry.depth > max) {
      max = entry.depth;
    }
    if (max > limit) {
      return max;
    }
    const node = entry.node;
    if (node === null || typeof node !== "object") {
      continue;
    }
    for (const child of Object.values(node)) {
      stack.push({ node: child, depth: entry.depth + 1 });
    }
  }
  return max;
}

function scrub(node: unknown, depth: number, limit: number, redact: boolean): unknown {
  if (depth > limit) {
    return "[TRUNCATED]";
  }
  if (Array.isArray(node)) {
    return node.map((entry) => scrub(entry, depth + 1, limit, redact));
  }
  if (node === null || typeof node !== "object") {
    return node;
  }
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, entry] of Object.entries(node)) {
    if (!POLLUTION_KEYS.has(key)) {
      out[key] =
        redact && SECRET_KEY_PATTERN.test(key) ? REDACTED : scrub(entry, depth + 1, limit, redact);
    }
  }
  return out;
}

/**
 * Returns a prototype-free copy of `value`, dropping `__proto__`,
 * `constructor` and `prototype` keys at every level.
 *
 * @throws Error when `value` is nested deeper than `limit`.
 */
export function sanitizeJson<T>(value: T, limit = MAX_SAFE_DEPTH): T {
  if (jsonDepth(value, limit) > limit) {
    throw new Error(TOO_DEEP);
  }
  return scrub(value, 1, limit, false) as T;
}

/** Redacts credential-looking keys from an error body before it is exposed. */
export function sanitizeErrorBody(body: unknown, limit = MAX_SAFE_DEPTH): unknown {
  return scrub(body, 1, limit, true);
}

/** Masks a secret so only a short prefix survives in diagnostics. */
export function redactSecret(secret: string): string {
  if (secret.length === 0) {
    return REDACTED;
  }
  return `${secret.slice(0, 2)}${REDACTED}`;
}

/**
 * Validates a caller-supplied header name and value.
 *
 * @throws Error for CRLF, control characters, or non-token header names.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Header "${name}" contains a forbidden control character`);
  }
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return toHex(digest);
}

async function hmac(key: ArrayBuffer | Uint8Array, value: string): Promise<ArrayBuffer> {
  const raw =
    key instanceof Uint8Array
      ? (key.buffer.slice(key.byteOffset, key.byteOffset + key.byteLength) as ArrayBuffer)
      : key;
  const cryptoKey = await globalThis.crypto.subtle.importKey(
    "raw",
    raw,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return globalThis.crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(value));
}

/** Compact ISO-8601 basic-format timestamps used by SigV4. */
function amzDate(now: Date): { amzDate: string; dateStamp: string } {
  const stamp = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return { amzDate: stamp, dateStamp: stamp.slice(0, 8) };
}

/**
 * Signs a request with AWS Signature Version 4.
 *
 * Only the headers that are always present (`host`, `x-amz-date`,
 * `x-amz-target`, `x-amz-content-sha256` and the optional session token) are
 * signed, so callers may add further headers without invalidating the
 * signature.
 */
export async function signRequest(options: {
  method: string;
  url: string;
  region: string;
  service?: string;
  target?: string;
  body?: string;
  credentials: AwsCredentials;
  now?: Date;
}): Promise<Record<string, string>> {
  const service = options.service ?? SERVICE_NAME;
  const { amzDate: date, dateStamp } = amzDate(options.now ?? new Date());
  const url = new URL(options.url);
  const payload = options.body ?? "";
  const payloadHash = await sha256Hex(payload);
  const headers: Record<string, string> = {
    host: url.host,
    "x-amz-date": date,
    "x-amz-content-sha256": payloadHash,
  };
  if (options.target !== undefined) {
    headers["x-amz-target"] = options.target;
  }
  if (options.credentials.sessionToken !== undefined) {
    headers["x-amz-security-token"] = options.credentials.sessionToken;
  }
  const signedHeaderNames = Object.keys(headers).sort();
  const canonicalHeaders = signedHeaderNames
    .map((name) => `${name}:${(headers[name] ?? "").trim()}\n`)
    .join("");
  const signedHeaders = signedHeaderNames.join(";");
  const canonicalRequest = [
    options.method.toUpperCase(),
    url.pathname,
    url.search.replace(/^\?/, ""),
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");
  const credentialScope = `${dateStamp}/${options.region}/${service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    date,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join("\n");
  const kDate = await hmac(
    new TextEncoder().encode(`AWS4${options.credentials.secretAccessKey}`),
    dateStamp
  );
  const kRegion = await hmac(kDate, options.region);
  const kService = await hmac(kRegion, service);
  const kSigning = await hmac(kService, "aws4_request");
  const signature = toHex(await hmac(kSigning, stringToSign));
  const credential = `${options.credentials.accessKeyId}/${credentialScope}`;
  return {
    ...headers,
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": credential,
    "X-Amz-Date": date,
    "X-Amz-SignedHeaders": signedHeaders,
    "X-Amz-Signature": signature,
    Authorization: `AWS4-HMAC-SHA256 Credential=${credential}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}

const targetPath = (operationId: string): string =>
  `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`;

/**
 * Compact operation table: the single source of truth for the endpoint
 * manifest, the SigV4 target header and the generated client methods.
 */
const OPERATIONS = [
  "BatchDetectDominantLanguage",
  "BatchDetectEntities",
  "BatchDetectKeyPhrases",
  "BatchDetectSentiment",
  "BatchDetectSyntax",
  "BatchDetectTargetedSentiment",
  "ClassifyDocument",
  "ContainsPiiEntities",
  "CreateDataset",
  "CreateDocumentClassifier",
  "CreateEndpoint",
  "CreateEntityRecognizer",
  "CreateFlywheel",
  "DeleteDocumentClassifier",
  "DeleteEndpoint",
  "DeleteEntityRecognizer",
  "DeleteFlywheel",
  "DeleteResourcePolicy",
  "DescribeDataset",
  "DescribeDocumentClassificationJob",
  "DescribeDocumentClassifier",
  "DescribeDominantLanguageDetectionJob",
  "DescribeEndpoint",
  "DescribeEntitiesDetectionJob",
  "DescribeEntityRecognizer",
  "DescribeEventsDetectionJob",
  "DescribeFlywheel",
  "DescribeFlywheelIteration",
  "DescribeKeyPhrasesDetectionJob",
  "DescribePiiEntitiesDetectionJob",
  "DescribeResourcePolicy",
  "DescribeSentimentDetectionJob",
  "DescribeTargetedSentimentDetectionJob",
  "DescribeTopicsDetectionJob",
  "DetectDominantLanguage",
  "DetectEntities",
  "DetectKeyPhrases",
  "DetectPiiEntities",
  "DetectSentiment",
  "DetectSyntax",
  "DetectTargetedSentiment",
  "ImportModel",
  "ListDatasets",
  "ListDocumentClassificationJobs",
  "ListDocumentClassifierSummaries",
  "ListDocumentClassifiers",
  "ListDominantLanguageDetectionJobs",
  "ListEndpoints",
  "ListEntitiesDetectionJobs",
  "ListEntityRecognizerSummaries",
  "ListEntityRecognizers",
  "ListEventsDetectionJobs",
  "ListFlywheelIterationHistory",
  "ListFlywheels",
  "ListKeyPhrasesDetectionJobs",
  "ListPiiEntitiesDetectionJobs",
  "ListSentimentDetectionJobs",
  "ListTagsForResource",
  "ListTargetedSentimentDetectionJobs",
  "ListTopicsDetectionJobs",
  "PutResourcePolicy",
  "StartDocumentClassificationJob",
  "StartDominantLanguageDetectionJob",
  "StartEntitiesDetectionJob",
  "StartEventsDetectionJob",
  "StartFlywheelIteration",
  "StartKeyPhrasesDetectionJob",
  "StartPiiEntitiesDetectionJob",
  "StartSentimentDetectionJob",
  "StartTargetedSentimentDetectionJob",
  "StartTopicsDetectionJob",
  "StopDominantLanguageDetectionJob",
  "StopEntitiesDetectionJob",
  "StopEventsDetectionJob",
  "StopKeyPhrasesDetectionJob",
  "StopPiiEntitiesDetectionJob",
  "StopSentimentDetectionJob",
  "StopTargetedSentimentDetectionJob",
  "StopTrainingDocumentClassifier",
  "StopTrainingEntityRecognizer",
  "TagResource",
  "UntagResource",
  "UpdateEndpoint",
  "UpdateFlywheel",
] as const;

/** Operation id of one Comprehend operation. */
export type OperationId = (typeof OPERATIONS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Request payloads are plain JSON objects; the exact shape is per operation. */
type JsonBody = object;

interface CallOptions {
  query?: QueryParams;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/**
 * One typed SDK method: a JSON request body plus optional per-call options,
 * resolving with the parsed JSON response.
 */
export type SdkMethod<I = JsonObject, R = JsonObject> = (
  input: I,
  options?: RequestOptions
) => Promise<R>;

/**
 * One typed paginated SDK method. The request body is optional because every
 * field of a List* request is optional.
 */
export type PagedMethod<I extends object = PagedRequest, R = ListResponse> = (
  input?: I,
  options?: RequestOptions
) => Promise<R>;

interface Callable {
  call: <T>(
    operationId: OperationId,
    body: JsonBody,
    options?: RequestOptions,
    query?: QueryParams
  ) => Promise<T>;
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (jsonDepth(parsed) > MAX_SAFE_DEPTH) {
      return "[TRUNCATED]";
    }
    return parsed;
  } catch {
    return text.slice(0, 2000);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, MAX_BACKOFF_MS);
  }
  return Math.min(baseDelayMs * (attempt + 1), MAX_BACKOFF_MS);
}

const pageQuery = (input: PagedRequest): QueryParams => ({
  MaxResults: input.MaxResults,
  NextToken: input.NextToken,
});

/**
 * Client for the Amazon Comprehend API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * capped backoff, bounded response reads, header validation, SigV4 signing)
 * live in one place so each endpoint method stays a thin, typed wrapper.
 */
export class ComprehendClient {
  private readonly baseUrl: string;
  private readonly region: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly credentials: AwsCredentials | undefined;

  constructor(config: ComprehendClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    if (!/^[a-z0-9-]{1,32}$/.test(region)) {
      throw new Error("Invalid AWS region");
    }
    this.region = region;
    this.baseUrl = (config.baseUrl ?? `https://comprehend.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    const headers: Record<string, string> = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      assertSafeHeader(key, value);
      headers[key] = value;
    }
    this.defaultHeaders = headers;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = Math.max(0, Math.min(config.maxRetries ?? 2, 10));
    this.signal = config.signal;
    this.credentials = config.credentials;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async readBounded(response: Response): Promise<string> {
    if (response.body === null) {
      return "";
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const next = await reader.read();
      if (next.done) {
        break;
      }
      total += next.value.byteLength;
      if (total > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        throw new Error("Response body exceeds the maximum allowed size");
      }
      chunks.push(next.value);
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new TextDecoder().decode(merged);
  }

  private async request<T>(
    operationId: string,
    body: JsonBody,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(targetPath(operationId), options.query);
    const payload = JSON.stringify(sanitizeJson(body));
    if (jsonDepth(JSON.parse(payload)) > MAX_SAFE_DEPTH) {
      throw new Error(TOO_DEEP);
    }
    const target = `${SERVICE_TARGET_PREFIX}.${operationId}`;
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("Content-Type", "application/json");
        headers.set("X-Amz-Target", target);
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        if (this.credentials !== undefined) {
          const signed = await signRequest({
            method: "POST",
            url,
            region: this.region,
            target,
            body: payload,
            credentials: this.credentials,
          });
          for (const [key, value] of Object.entries(signed)) {
            headers.set(key, value);
          }
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await this.readBounded(response));
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ComprehendApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ComprehendApiError) {
          throw error;
        }
        if (error instanceof Error && error.message.startsWith("Header ")) {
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

  private call<T>(
    operationId: OperationId,
    body: JsonBody,
    options?: RequestOptions,
    query?: QueryParams
  ): Promise<T> {
    return this.request<T>(operationId, body, { query, ...options });
  }
}

/**
 * Generated endpoint methods. `List*` operations forward pagination both in
 * the query string and in the JSON body, matching the documented contract.
 */
const METHODS: Record<string, SdkMethod<JsonObject, JsonObject>> = Object.fromEntries(
  OPERATIONS.map((operationId) => [
    operationId.charAt(0).toLowerCase() + operationId.slice(1),
    function endpoint(
      this: ComprehendClient,
      input: JsonBody = {},
      options?: RequestOptions
    ): Promise<JsonObject> {
      const query = operationId.startsWith("List")
        ? pageQuery(input as PagedRequest)
        : undefined;
      return (this as unknown as Callable).call<JsonObject>(operationId, input, options, query);
    },
  ])
);

Object.assign(ComprehendClient.prototype, METHODS);

/**
 * Typed SDK methods, one per OpenAPI operation.
 *
 * `List*` methods accept an optional paged request and forward
 * `NextToken`/`MaxResults` as query parameters; every method accepts
 * {@link RequestOptions}.
 */
export interface ComprehendClient {
  batchDetectDominantLanguage: SdkMethod<BatchTextListRequest, BatchResponse>;
  batchDetectEntities: SdkMethod<BatchLanguageRequest, BatchResponse>;
  batchDetectKeyPhrases: SdkMethod<BatchLanguageRequest, BatchResponse>;
  batchDetectSentiment: SdkMethod<BatchLanguageRequest, BatchResponse>;
  batchDetectSyntax: SdkMethod<BatchSyntaxRequest, BatchResponse>;
  batchDetectTargetedSentiment: SdkMethod<BatchLanguageRequest, BatchResponse>;
  classifyDocument: SdkMethod<ClassifyDocumentRequest, JsonObject>;
  containsPiiEntities: SdkMethod<PiiTextRequest, JsonObject>;
  createDataset: SdkMethod<CreateDatasetRequest, JsonObject>;
  createDocumentClassifier: SdkMethod<CreateDocumentClassifierRequest, JsonObject>;
  createEndpoint: SdkMethod<CreateEndpointRequest, JsonObject>;
  createEntityRecognizer: SdkMethod<CreateEntityRecognizerRequest, JsonObject>;
  createFlywheel: SdkMethod<CreateFlywheelRequest, JsonObject>;
  deleteDocumentClassifier: SdkMethod<DocumentClassifierArnRequest, JsonObject>;
  deleteEndpoint: SdkMethod<EndpointArnRequest, JsonObject>;
  deleteEntityRecognizer: SdkMethod<EntityRecognizerArnRequest, JsonObject>;
  deleteFlywheel: SdkMethod<FlywheelArnRequest, JsonObject>;
  deleteResourcePolicy: SdkMethod<PolicyRevisionRequest, JsonObject>;
  describeDataset: SdkMethod<{ DatasetArn: string }, JsonObject>;
  describeDocumentClassificationJob: SdkMethod<JobIdRequest, DescribeJobResponse>;
  describeDocumentClassifier: SdkMethod<DocumentClassifierArnRequest, JsonObject>;
  describeDominantLanguageDetectionJob: SdkMethod<JobIdRequest, DescribeJobResponse>;
  describeEndpoint: SdkMethod<EndpointArnRequest, JsonObject>;
  describeEntitiesDetectionJob: SdkMethod<JobIdRequest, DescribeJobResponse>;
  describeEntityRecognizer: SdkMethod<EntityRecognizerArnRequest, JsonObject>;
  describeEventsDetectionJob: SdkMethod<JobIdRequest, DescribeJobResponse>;
  describeFlywheel: SdkMethod<FlywheelArnRequest, JsonObject>;
  describeFlywheelIteration: SdkMethod<DescribeFlywheelIterationRequest, JsonObject>;
  describeKeyPhrasesDetectionJob: SdkMethod<JobIdRequest, DescribeJobResponse>;
  describePiiEntitiesDetectionJob: SdkMethod<JobIdRequest, DescribeJobResponse>;
  describeResourcePolicy: SdkMethod<ResourceArnRequest, JsonObject>;
  describeSentimentDetectionJob: SdkMethod<JobIdRequest, DescribeJobResponse>;
  describeTargetedSentimentDetectionJob: SdkMethod<JobIdRequest, DescribeJobResponse>;
  describeTopicsDetectionJob: SdkMethod<JobIdRequest, DescribeJobResponse>;
  detectDominantLanguage: SdkMethod<TextRequest, DetectDominantLanguageResponse>;
  detectEntities: SdkMethod<DetectEntitiesRequest, DetectEntitiesResponse>;
  detectKeyPhrases: SdkMethod<TextLanguageRequest, DetectKeyPhrasesResponse>;
  detectPiiEntities: SdkMethod<PiiTextRequest, DetectPiiEntitiesResponse>;
  detectSentiment: SdkMethod<TextLanguageRequest, DetectSentimentResponse>;
  detectSyntax: SdkMethod<SyntaxRequest, DetectSyntaxResponse>;
  detectTargetedSentiment: SdkMethod<TextLanguageRequest, DetectTargetedSentimentResponse>;
  importModel: SdkMethod<ImportModelRequest, JsonObject>;
  listDatasets: PagedMethod<ListDatasetsRequest>;
  listDocumentClassificationJobs: PagedMethod<ListRequest>;
  listDocumentClassifierSummaries: PagedMethod;
  listDocumentClassifiers: PagedMethod<ListRequest>;
  listDominantLanguageDetectionJobs: PagedMethod<ListRequest>;
  listEndpoints: PagedMethod<ListRequest>;
  listEntitiesDetectionJobs: PagedMethod<ListRequest>;
  listEntityRecognizerSummaries: PagedMethod;
  listEntityRecognizers: PagedMethod<ListRequest>;
  listEventsDetectionJobs: PagedMethod<ListRequest>;
  listFlywheelIterationHistory: PagedMethod<ListFlywheelIterationHistoryRequest>;
  listFlywheels: PagedMethod<ListRequest>;
  listKeyPhrasesDetectionJobs: PagedMethod<ListRequest>;
  listPiiEntitiesDetectionJobs: PagedMethod<ListRequest>;
  listSentimentDetectionJobs: PagedMethod<ListRequest>;
  listTagsForResource: SdkMethod<ResourceArnRequest, JsonObject>;
  listTargetedSentimentDetectionJobs: PagedMethod<ListRequest>;
  listTopicsDetectionJobs: PagedMethod<ListRequest>;
  putResourcePolicy: SdkMethod<PutResourcePolicyRequest, JsonObject>;
  startDocumentClassificationJob: SdkMethod<
    StartJobFields & { DocumentClassifierArn?: string; FlywheelArn?: string },
    StartJobResponse
  >;
  startDominantLanguageDetectionJob: SdkMethod<StartJobFields, StartJobResponse>;
  startEntitiesDetectionJob: SdkMethod<
    StartLanguageJobRequest & { EntityRecognizerArn?: string; FlywheelArn?: string },
    StartJobResponse
  >;
  startEventsDetectionJob: SdkMethod<StartEventsJobRequest, StartJobResponse>;
  startFlywheelIteration: SdkMethod<StartFlywheelIterationRequest, JsonObject>;
  startKeyPhrasesDetectionJob: SdkMethod<StartLanguageJobRequest, StartJobResponse>;
  startPiiEntitiesDetectionJob: SdkMethod<StartPiiJobRequest, StartJobResponse>;
  startSentimentDetectionJob: SdkMethod<StartLanguageJobRequest, StartJobResponse>;
  startTargetedSentimentDetectionJob: SdkMethod<StartLanguageJobRequest, StartJobResponse>;
  startTopicsDetectionJob: SdkMethod<StartJobFields & { NumberOfTopics?: number }, StartJobResponse>;
  stopDominantLanguageDetectionJob: SdkMethod<JobIdRequest, StopJobResponse>;
  stopEntitiesDetectionJob: SdkMethod<JobIdRequest, StopJobResponse>;
  stopEventsDetectionJob: SdkMethod<JobIdRequest, StopJobResponse>;
  stopKeyPhrasesDetectionJob: SdkMethod<JobIdRequest, StopJobResponse>;
  stopPiiEntitiesDetectionJob: SdkMethod<JobIdRequest, StopJobResponse>;
  stopSentimentDetectionJob: SdkMethod<JobIdRequest, StopJobResponse>;
  stopTargetedSentimentDetectionJob: SdkMethod<JobIdRequest, StopJobResponse>;
  stopTrainingDocumentClassifier: SdkMethod<DocumentClassifierArnRequest, JsonObject>;
  stopTrainingEntityRecognizer: SdkMethod<EntityRecognizerArnRequest, JsonObject>;
  tagResource: SdkMethod<TagResourceRequest, JsonObject>;
  untagResource: SdkMethod<UntagResourceRequest, JsonObject>;
  updateEndpoint: SdkMethod<UpdateEndpointRequest, JsonObject>;
  updateFlywheel: SdkMethod<UpdateFlywheelRequest, JsonObject>;
}

/** Creates a client with the given configuration. */
export function createClient(config: ComprehendClientConfig = {}): ComprehendClient {
  return new ComprehendClient(config);
}
