/**
 * Zero-dependency TypeScript SDK for the Amazon Comprehend API (2017-11-27).
 *
 * Every operation is an AWS JSON 1.1 POST to the service root whose selector
 * travels in the `X-Amz-Target` header. Transport (origin locking, timeouts,
 * abort signals, retry with capped backoff, bounded responses, SigV4 signing)
 * and hostile-input hardening are shared with every generated SDK through
 * `@factory/core`, so this package only declares its operation table, its
 * service defaults and the response shapes it types.
 */
import { AwsJsonSignedClient, AwsSignedApiError, assertRegion } from "@factory/core/aws-json-signed";
import type { JsonRecord, SignedClientConfig, SignedRequestOptions } from "@factory/core/aws-json-signed";
import { signAwsRequest } from "@factory/core/aws-sigv4";
import type { SignRequestOptions } from "@factory/core/aws-sigv4";
import type { HttpQueryParams } from "@factory/core/origin-lock";
import type { JsonObject } from "@factory/core/table-transport";

export {
  MAX_BACKOFF_MS,
  MAX_RESPONSE_BYTES,
  MAX_SAFE_DEPTH,
  assertHttpHeader as assertSafeHeader,
  encodePathParamStrict as encodePathParam,
  fillStrictPath as fillPath,
  jsonDepth,
  redactSecret,
  resolveServiceOrigin as resolveSameOrigin,
  sanitizeErrorBody,
  sanitizeJson,
} from "@factory/core/aws-json-hardening";

export { appendQueryParams as appendQuery, splitTemplate } from "@factory/core/origin-lock";

export { AwsSignedApiError };

export type {
  AwsCredentials,
  HttpQueryParams as QueryParams,
  HttpQueryValue as QueryValue,
  TemplateParts,
} from "@factory/core";

export type { JsonObject };

/** Region used when the caller does not configure one. */
export const DEFAULT_REGION = "us-east-1";
/** SigV4 service name of the Comprehend API. */
export const SERVICE_NAME = "comprehend";
/** Prefix of the `X-Amz-Target` selector for the 2017-11-27 API version. */
export const SERVICE_TARGET_PREFIX = "Comprehend_20171127";
/** Default service endpoint. */
export const DEFAULT_BASE_URL = `https://comprehend.${DEFAULT_REGION}.amazonaws.com`;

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

/** Configuration for {@link ComprehendClient}. */
export interface ComprehendClientConfig
  extends Partial<Omit<SignedClientConfig, "baseUrl" | "region" | "service" | "target">> {
  baseUrl?: string;
  region?: string;
}

/** Error thrown for every non-2xx response. */
export class ComprehendApiError extends AwsSignedApiError {
  constructor(message: string, status: number, body: unknown) {
    super(message, status, body);
    this.name = "ComprehendApiError";
  }
}

/**
 * Compact operation table: the single source of truth for the endpoint
 * manifest, the SigV4 target header and the generated client methods.
 */
export const OPERATIONS = [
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
  path: `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${operationId}`,
  operationId,
}));

/** camelCase SDK method name of an operation id. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

/** One typed SDK method: a JSON request body plus optional per-call options. */
export type SdkMethod<I = JsonRecord, R = JsonRecord> = (
  input?: I,
  options?: RequestOptions
) => Promise<R>;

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

/** Error raised for one document of a batch. */
export interface BatchItemError {
  Index?: number;
  ErrorCode?: string;
  ErrorMessage?: string;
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
}

/** Response body of DetectPiiEntities. */
export interface DetectPiiEntitiesResponse {
  Entities?: PiiEntity[];
}

/** Response body of DetectSentiment. */
export interface DetectSentimentResponse {
  Sentiment?: string;
  SentimentScore?: SentimentScore;
}

/** Response body of DetectSyntax. */
export interface DetectSyntaxResponse {
  SyntaxTokens?: SyntaxToken[];
}

/** Response of the Describe*Job, Start*Job and Stop* operations. */
export interface JobResponse {
  JobId?: string;
  JobStatus?: string;
  [key: string]: unknown;
}

/** Response of a List* operation. */
export interface ListResponse {
  NextToken?: string;
  [key: string]: unknown;
}

/** Signs a request with SigV4 for the Comprehend service. */
export function signRequest(
  options: Omit<SignRequestOptions, "service"> & { service?: string }
): Promise<Record<string, string>> {
  return signAwsRequest({ ...options, service: options.service ?? SERVICE_NAME });
}

/**
 * Client for the Amazon Comprehend API.
 *
 * Transport concerns live in `@factory/core`; every endpoint method is
 * installed from {@link OPERATIONS}, so the manifest and the client surface
 * can never drift apart.
 */
export class ComprehendClient extends AwsJsonSignedClient {
  constructor(config: ComprehendClientConfig = {}) {
    const region = assertRegion(config.region ?? DEFAULT_REGION);
    const base: SignedClientConfig = {
      ...config,
      region,
      baseUrl: config.baseUrl ?? `https://comprehend.${region}.amazonaws.com`,
      service: SERVICE_NAME,
      target: SERVICE_TARGET_PREFIX,
    };
    super(base);
  }

  /** Creates the Comprehend-specific error for a non-2xx response. */
  protected override makeError(message: string, status: number, body: unknown): Error {
    return new ComprehendApiError(message, status, body);
  }

  /**
   * Fails fast when the caller's signal is already aborted.
   *
   * An abort listener added to an already-aborted signal never fires, so
   * without this guard a cancelled request would still be sent over the wire.
   */
  override async call<T>(
    operationId: string,
    body: JsonRecord = {},
    options: SignedRequestOptions = {},
    query?: HttpQueryParams
  ): Promise<T> {
    if (options.signal?.aborted === true) {
      throw new DOMException("The operation was aborted.", "AbortError");
    }
    return super.call<T>(operationId, body, options, query);
  }
}

type Installed = (input?: JsonRecord, options?: RequestOptions) => Promise<unknown>;

for (const operationId of OPERATIONS) {
  const installed = function (
    this: ComprehendClient,
    input: JsonRecord = {},
    options?: RequestOptions
  ): Promise<unknown> {
    const query = operationId.startsWith("List") ? this.pagingQuery(input) : undefined;
    return this.call<unknown>(operationId, input, options, query);
  };
  (ComprehendClient.prototype as unknown as Record<string, Installed>)[methodName(operationId)] =
    installed;
}

/** Typed endpoint methods, one per OpenAPI operation. */
export interface ComprehendClient {
  batchDetectEntities(input?: JsonRecord, options?: RequestOptions): Promise<BatchResponse>;
  detectDominantLanguage(
    input?: JsonRecord,
    options?: RequestOptions
  ): Promise<DetectDominantLanguageResponse>;
  detectEntities(input?: JsonRecord, options?: RequestOptions): Promise<DetectEntitiesResponse>;
  detectKeyPhrases(input?: JsonRecord, options?: RequestOptions): Promise<JsonRecord>;
  detectPiiEntities(input?: JsonRecord, options?: RequestOptions): Promise<DetectPiiEntitiesResponse>;
  detectSentiment(input?: JsonRecord, options?: RequestOptions): Promise<DetectSentimentResponse>;
  detectSyntax(input?: JsonRecord, options?: RequestOptions): Promise<DetectSyntaxResponse>;
  describeSentimentDetectionJob(input?: JsonRecord, options?: RequestOptions): Promise<JobResponse>;
  listDocumentClassifiers(input?: JsonRecord, options?: RequestOptions): Promise<ListResponse>;
  listTopicsDetectionJobs(input?: JsonRecord, options?: RequestOptions): Promise<ListResponse>;
  startEntitiesDetectionJob(input?: JsonRecord, options?: RequestOptions): Promise<JobResponse>;
  stopEntitiesDetectionJob(input?: JsonRecord, options?: RequestOptions): Promise<JobResponse>;
}

/** Creates a client with the given configuration. */
export function createClient(config: ComprehendClientConfig = {}): ComprehendClient {
  return new ComprehendClient(config);
}

export type { SignedRequestOptions };

/** Generic method signature installed at runtime for every operation. */
export type OperationMethods = {
  [K in OperationId as Uncapitalize<K>]: SdkMethod;
};

/** The complete client surface: the typed highlights plus every operation. */
export type ComprehendApi = ComprehendClient & OperationMethods;
