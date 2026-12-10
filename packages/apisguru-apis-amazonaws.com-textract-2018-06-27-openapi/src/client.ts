/**
 * Zero-dependency TypeScript SDK for Amazon Textract (2018-06-27).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-textract-2018-06-27-openapi.json`
 * maps 1:1 to one `(method, path)` entry of {@link SDK_ENDPOINTS}.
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

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link TextractClient}. */
export interface TextractClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response from Amazon Textract. */
export class TextractApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TextractApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const JSON_CONTENT_TYPE = "application/x-amz-json-1.1";
export const SERVICE_NAME = "textract";

/** Builds the regional Amazon Textract endpoint URL. */
export function regionEndpoint(region: string = DEFAULT_REGION): string {
  return `https://textract.${region}.amazonaws.com`;
}

export const DEFAULT_BASE_URL = regionEndpoint();

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Appends query parameters to `path`, preserving any fragment. */
export function appendQuery(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const sep = head.includes("?") ? "&" : "?";
  return `${head}${sep}${qs}${tail}`;
}

/** The AWS JSON target header value for an operation, e.g. `Textract.AnalyzeDocument`. */
export function targetFor(operationId: string): string {
  return `Textract.${operationId}`;
}

/** The OpenAPI path template for an operation. */
export function pathFor(operationId: string): string {
  return `/#X-Amz-Target=${targetFor(operationId)}`;
}

/* ------------------------------------------------------------------ *
 * Shared document shapes
 * ------------------------------------------------------------------ */

/** An S3 object that holds an input document. */
export interface S3Object extends JsonObject {
  Bucket?: string;
  Name?: string;
  Version?: string;
}

/** The input document, either as base64 bytes or as an S3 object. */
export interface Document extends JsonObject {
  Bytes?: string;
  S3Object?: S3Object;
}

/** The Amazon S3 bucket that contains the document to be processed. */
export interface DocumentLocation extends JsonObject {
  S3Object?: S3Object;
}

/** Metadata about the input document, such as its page count. */
export interface DocumentMetadata extends JsonObject {
  Pages?: number;
}

/** A point of a polygon around a recognized item. */
export interface Point extends JsonObject {
  X?: number;
  Y?: number;
}

/** Axis-aligned box around a recognized item, as page ratios. */
export interface BoundingBox extends JsonObject {
  Width?: number;
  Height?: number;
  Left?: number;
  Top?: number;
}

/** Location of a recognized item on a document page. */
export interface Geometry extends JsonObject {
  BoundingBox?: BoundingBox;
  Polygon?: Point[];
}

/** A relationship between blocks, for example KEY -> VALUE. */
export interface Relationship extends JsonObject {
  Type?: string;
  Ids?: string[];
}

/** One recognized item of a document. */
export interface Block extends JsonObject {
  BlockType?: string;
  Confidence?: number;
  Text?: string;
  TextType?: string;
  RowIndex?: number;
  ColumnIndex?: number;
  RowSpan?: number;
  ColumnSpan?: number;
  Geometry?: Geometry;
  Id?: string;
  Relationships?: Relationship[];
  EntityTypes?: string[];
  SelectionStatus?: string;
  Page?: number;
  Query?: JsonObject;
}

/** A warning raised by an asynchronous operation. */
export interface Warning extends JsonObject {
  ErrorCode?: string;
  Pages?: number[];
}

/** Analysis features requested from `AnalyzeDocument`. */
export type FeatureType = "TABLES" | "FORMS" | "QUERIES" | "SIGNATURES";

/** Status of an asynchronous Textract job. */
export type JobStatus = "IN_PROGRESS" | "SUCCEEDED" | "FAILED" | "PARTIAL_SUCCESS";

/** Human review workflow configuration for `AnalyzeDocument`. */
export interface HumanLoopConfig extends JsonObject {
  HumanLoopName: string;
  FlowDefinitionArn: string;
  DataAttributes?: JsonObject;
}

/** Queries plus their aliases sent with `AnalyzeDocument`. */
export interface QueriesConfig extends JsonObject {
  Queries: Array<JsonObject>;
}

/** Result of the human-in-the-loop evaluation. */
export interface HumanLoopActivationOutput extends JsonObject {
  HumanLoopArn?: string;
  HumanLoopActivationReasons?: string[];
  HumanLoopActivationConditionsEvaluationResults?: string;
}

/** Amazon SNS topic notified about an asynchronous job's completion. */
export interface NotificationChannel extends JsonObject {
  SNSTopicArn: string;
  RoleArn: string;
}

/** Customer-owned S3 bucket that receives asynchronous output. */
export interface OutputConfig extends JsonObject {
  S3Bucket: string;
  S3Prefix?: string;
}

/* ------------------------------------------------------------------ *
 * Synchronous analysis
 * ------------------------------------------------------------------ */

export interface AnalyzeDocumentInput extends JsonObject {
  Document: Document;
  FeatureTypes: FeatureType[];
  HumanLoopConfig?: HumanLoopConfig;
  QueriesConfig?: QueriesConfig;
}
export interface AnalyzeDocumentOutput extends JsonObject {
  DocumentMetadata?: DocumentMetadata;
  Blocks?: Block[];
  HumanLoopActivationOutput?: HumanLoopActivationOutput;
  AnalyzeDocumentModelVersion?: string;
}

export interface AnalyzeExpenseInput extends JsonObject {
  Document: Document;
}
export interface AnalyzeExpenseOutput extends JsonObject {
  DocumentMetadata?: DocumentMetadata;
  ExpenseDocuments?: JsonObject[];
}

export interface AnalyzeIDInput extends JsonObject {
  DocumentPages: Document[];
}
export interface AnalyzeIDOutput extends JsonObject {
  IdentityDocuments?: JsonObject[];
  DocumentMetadata?: DocumentMetadata;
  AnalyzeIDModelVersion?: string;
}

export interface DetectDocumentTextInput extends JsonObject {
  Document: Document;
}
export interface DetectDocumentTextOutput extends JsonObject {
  DocumentMetadata?: DocumentMetadata;
  Blocks?: Block[];
  DetectDocumentTextModelVersion?: string;
}

/* ------------------------------------------------------------------ *
 * Asynchronous result retrieval
 * ------------------------------------------------------------------ */

export interface GetDocumentAnalysisInput extends JsonObject {
  JobId: string;
  MaxResults?: number;
  NextToken?: string;
}
export interface GetDocumentAnalysisOutput extends JsonObject {
  DocumentMetadata?: DocumentMetadata;
  JobStatus?: JobStatus;
  NextToken?: string;
  Blocks?: Block[];
  Warnings?: Warning[];
  StatusMessage?: string;
  AnalyzeDocumentModelVersion?: string;
}

export interface GetDocumentTextDetectionInput extends JsonObject {
  JobId: string;
  MaxResults?: number;
  NextToken?: string;
}
export interface GetDocumentTextDetectionOutput extends JsonObject {
  DocumentMetadata?: DocumentMetadata;
  JobStatus?: JobStatus;
  NextToken?: string;
  Blocks?: Block[];
  Warnings?: Warning[];
  StatusMessage?: string;
  DetectDocumentTextModelVersion?: string;
}

export interface GetExpenseAnalysisInput extends JsonObject {
  JobId: string;
  MaxResults?: number;
  NextToken?: string;
}
export interface GetExpenseAnalysisOutput extends JsonObject {
  DocumentMetadata?: DocumentMetadata;
  JobStatus?: JobStatus;
  NextToken?: string;
  ExpenseDocuments?: JsonObject[];
  Warnings?: Warning[];
  StatusMessage?: string;
  AnalyzeExpenseModelVersion?: string;
}

export interface GetLendingAnalysisInput extends JsonObject {
  JobId: string;
  MaxResults?: number;
  NextToken?: string;
}
export interface GetLendingAnalysisOutput extends JsonObject {
  DocumentMetadata?: DocumentMetadata;
  JobStatus?: JobStatus;
  NextToken?: string;
  Results?: JsonObject[];
  Warnings?: Warning[];
  StatusMessage?: string;
  AnalyzeLendingModelVersion?: string;
}

export interface GetLendingAnalysisSummaryInput extends JsonObject {
  JobId: string;
}
export interface GetLendingAnalysisSummaryOutput extends JsonObject {
  DocumentMetadata?: DocumentMetadata;
  JobStatus?: JobStatus;
  Summary?: JsonObject;
  Warnings?: Warning[];
  StatusMessage?: string;
  AnalyzeLendingModelVersion?: string;
}

/* ------------------------------------------------------------------ *
 * Asynchronous job start
 * ------------------------------------------------------------------ */

export interface StartDocumentAnalysisInput extends JsonObject {
  DocumentLocation: DocumentLocation;
  FeatureTypes: FeatureType[];
  ClientRequestToken?: string;
  JobTag?: string;
  NotificationChannel?: NotificationChannel;
  OutputConfig?: OutputConfig;
  KMSKeyId?: string;
  QueriesConfig?: QueriesConfig;
}
export interface StartDocumentAnalysisOutput extends JsonObject {
  JobId?: string;
}

export interface StartDocumentTextDetectionInput extends JsonObject {
  DocumentLocation: DocumentLocation;
  ClientRequestToken?: string;
  JobTag?: string;
  NotificationChannel?: NotificationChannel;
  OutputConfig?: OutputConfig;
  KMSKeyId?: string;
}
export interface StartDocumentTextDetectionOutput extends JsonObject {
  JobId?: string;
}

export interface StartExpenseAnalysisInput extends JsonObject {
  DocumentLocation: DocumentLocation;
  ClientRequestToken?: string;
  JobTag?: string;
  NotificationChannel?: NotificationChannel;
  OutputConfig?: OutputConfig;
  KMSKeyId?: string;
}
export interface StartExpenseAnalysisOutput extends JsonObject {
  JobId?: string;
}

export interface StartLendingAnalysisInput extends JsonObject {
  DocumentLocation: DocumentLocation;
  ClientRequestToken?: string;
  JobTag?: string;
  NotificationChannel?: NotificationChannel;
  OutputConfig?: OutputConfig;
  KMSKeyId?: string;
}
export interface StartLendingAnalysisOutput extends JsonObject {
  JobId?: string;
}

/** Operation ids in OpenAPI document order. */
export const OPERATION_IDS = [
  "AnalyzeDocument",
  "AnalyzeExpense",
  "AnalyzeID",
  "DetectDocumentText",
  "GetDocumentAnalysis",
  "GetDocumentTextDetection",
  "GetExpenseAnalysis",
  "GetLendingAnalysis",
  "GetLendingAnalysisSummary",
  "StartDocumentAnalysis",
  "StartDocumentTextDetection",
  "StartExpenseAnalysis",
  "StartLendingAnalysis",
] as const;

/** An operation id supported by this SDK. */
export type TextractOperation = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: pathFor(operationId),
  operationId,
}));

export type SdkEndpoint = EndpointSpec;

/** Returns the endpoint spec registered for `operationId`. */
export function endpointFor(operationId: TextractOperation): EndpointSpec {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (found === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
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

interface InvokeOptions {
  query?: Record<string, string | number | boolean | undefined>;
  body?: JsonObject;
  options?: RequestOptions;
}

/**
 * Client for the Amazon Textract API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class TextractClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: TextractClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? regionEndpoint(region)).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async invoke<T>(operationId: TextractOperation, opts: InvokeOptions = {}): Promise<T> {
    const endpoint = endpointFor(operationId);
    let path = endpoint.path;
    if (opts.query !== undefined) {
      path = appendQuery(path, opts.query);
    }
    const url = this.buildUrl(path);
    const payload = opts.body === undefined ? undefined : JSON.stringify(opts.body);
    const external = opts.options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", targetFor(operationId));
        if (payload !== undefined) {
          headers.set("Content-Type", JSON_CONTENT_TYPE);
        }
        for (const [key, value] of Object.entries(opts.options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new TextractApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof TextractApiError) {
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

  /** Analyzes a document for forms, tables, queries, signatures and text. */
  analyzeDocument(
    input: AnalyzeDocumentInput,
    options?: RequestOptions
  ): Promise<AnalyzeDocumentOutput> {
    return this.invoke("AnalyzeDocument", { body: input, options });
  }

  /** Analyzes an invoice or receipt into summary fields and line items. */
  analyzeExpense(
    input: AnalyzeExpenseInput,
    options?: RequestOptions
  ): Promise<AnalyzeExpenseOutput> {
    return this.invoke("AnalyzeExpense", { body: input, options });
  }

  /** Analyzes identity documents and returns normalized field/value pairs. */
  analyzeID(input: AnalyzeIDInput, options?: RequestOptions): Promise<AnalyzeIDOutput> {
    return this.invoke("AnalyzeID", { body: input, options });
  }

  /** Detects lines and words of text in an input document. */
  detectDocumentText(
    input: DetectDocumentTextInput,
    options?: RequestOptions
  ): Promise<DetectDocumentTextOutput> {
    return this.invoke("DetectDocumentText", { body: input, options });
  }

  /** Retrieves the results of an asynchronous document analysis job. */
  getDocumentAnalysis(
    input: GetDocumentAnalysisInput,
    options?: RequestOptions
  ): Promise<GetDocumentAnalysisOutput> {
    return this.invoke("GetDocumentAnalysis", {
      body: stripJobInput(input),
      options,
    });
  }

  /** Retrieves the results of an asynchronous text detection job. */
  getDocumentTextDetection(
    input: GetDocumentTextDetectionInput,
    options?: RequestOptions
  ): Promise<GetDocumentTextDetectionOutput> {
    return this.invoke("GetDocumentTextDetection", {
      body: stripJobInput(input),
      options,
    });
  }

  /** Retrieves the results of an asynchronous expense analysis job. */
  getExpenseAnalysis(
    input: GetExpenseAnalysisInput,
    options?: RequestOptions
  ): Promise<GetExpenseAnalysisOutput> {
    return this.invoke("GetExpenseAnalysis", {
      body: stripJobInput(input),
      options,
    });
  }

  /** Retrieves the results of an asynchronous lending analysis job. */
  getLendingAnalysis(
    input: GetLendingAnalysisInput,
    options?: RequestOptions
  ): Promise<GetLendingAnalysisOutput> {
    return this.invoke("GetLendingAnalysis", {
      body: stripJobInput(input),
      options,
    });
  }

  /** Retrieves the summarized results of a lending analysis job. */
  getLendingAnalysisSummary(
    input: GetLendingAnalysisSummaryInput,
    options?: RequestOptions
  ): Promise<GetLendingAnalysisSummaryOutput> {
    return this.invoke("GetLendingAnalysisSummary", {
      body: { JobId: input.JobId },
      options,
    });
  }

  /** Starts an asynchronous document analysis job. */
  startDocumentAnalysis(
    input: StartDocumentAnalysisInput,
    options?: RequestOptions
  ): Promise<StartDocumentAnalysisOutput> {
    return this.invoke("StartDocumentAnalysis", { body: input, options });
  }

  /** Starts an asynchronous document text detection job. */
  startDocumentTextDetection(
    input: StartDocumentTextDetectionInput,
    options?: RequestOptions
  ): Promise<StartDocumentTextDetectionOutput> {
    return this.invoke("StartDocumentTextDetection", { body: input, options });
  }

  /** Starts an asynchronous invoice or receipt analysis job. */
  startExpenseAnalysis(
    input: StartExpenseAnalysisInput,
    options?: RequestOptions
  ): Promise<StartExpenseAnalysisOutput> {
    return this.invoke("StartExpenseAnalysis", { body: input, options });
  }

  /** Starts an asynchronous lending document analysis job. */
  startLendingAnalysis(
    input: StartLendingAnalysisInput,
    options?: RequestOptions
  ): Promise<StartLendingAnalysisOutput> {
    return this.invoke("StartLendingAnalysis", { body: input, options });
  }
}

function stripJobInput(input: {
  JobId: string;
  MaxResults?: number;
  NextToken?: string;
}): JsonObject {
  const body: JsonObject = { JobId: input.JobId };
  if (input.MaxResults !== undefined) {
    body.MaxResults = input.MaxResults;
  }
  if (input.NextToken !== undefined) {
    body.NextToken = input.NextToken;
  }
  return body;
}

/** Creates a client with the given configuration. */
export function createClient(config: TextractClientConfig = {}): TextractClient {
  return new TextractClient(config);
}
