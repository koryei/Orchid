/**
 * Zero-dependency TypeScript SDK for the Amazon Rekognition API (2016-06-27).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Every operation declared in
 * `specs/valid/apisguru-apis-amazonaws.com-rekognition-2016-06-27-openapi.json`
 * is a thin typed wrapper over one shared transport and is listed in
 * {@link SDK_ENDPOINTS}.
 */
import {
  RETRYABLE_STATUS,
  appendQuery,
  assertSafeHeader,
  backoffMs,
  errorDetail,
  parseBody,
  resolveSameOrigin,
  sleep,
  stableHash,
  type QueryValue,
} from "./http";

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

/** Configuration for {@link RekognitionClient}. */
export interface RekognitionClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class RekognitionApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RekognitionApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://rekognition.${DEFAULT_REGION}.amazonaws.com`;

/** Prefix shared by every Amazon Rekognition JSON-RPC path template. */
export const TARGET_PATH_PREFIX = "/#X-Amz-Target=RekognitionService.";

/** JSON-RPC target header value for one operation. */
export function targetFor(operation: string): string {
  return `RekognitionService.${operation}`;
}

/** Request payload accepted by every SDK method. */
export type RekognitionRequest = JsonObject;
/** Response payload returned by every SDK method. */
export type RekognitionResponse = JsonObject;

/** Bounding box of a detected object, in normalized image coordinates. */
export interface BoundingBox {
  Width?: number;
  Height?: number;
  Left?: number;
  Top?: number;
}

/** Reference to an image stored in Amazon S3. */
export interface S3Object {
  Bucket?: string;
  Name?: string;
  Version?: string;
}

/** Image supplied as S3 reference or raw base64 bytes. */
export interface Image {
  S3Object?: S3Object;
  Bytes?: string;
}

/** Reference to a video stored in Amazon S3. */
export interface Video {
  S3Object?: S3Object;
}

/** Amazon SNS topic notified when an asynchronous job completes. */
export interface NotificationChannel {
  SNSTopicArn: string;
  RoleArn: string;
}

/** One key/value pair attached to a Rekognition resource. */
export interface Tag {
  Key: string;
  Value: string;
}

/** One OpenAPI operation backed by the shared JSON-RPC transport. */
export interface OperationSpec {
  readonly operation: string;
  readonly method: string;
  readonly summary: string;
}

/** Operations that also accept `MaxResults` / `NextToken` query parameters. */
export const PAGINATED_OPERATIONS: ReadonlySet<string> = new Set([
  "DescribeProjectVersions",
  "DescribeProjects",
  "GetCelebrityRecognition",
  "GetContentModeration",
  "GetFaceDetection",
  "GetFaceSearch",
  "GetLabelDetection",
  "GetPersonTracking",
  "GetSegmentDetection",
  "GetTextDetection",
  "ListCollections",
  "ListDatasetEntries",
  "ListDatasetLabels",
  "ListFaces",
  "ListProjectPolicies",
  "ListStreamProcessors",
  "ListUsers",
]);

/** Every operation of the Amazon Rekognition API, in specification order. */
export const OPERATIONS = [
  { operation: "AssociateFaces", method: "POST", summary: "Associates faces with an existing UserID." },
  { operation: "CompareFaces", method: "POST", summary: "Compares a source face against a target image." },
  { operation: "CopyProjectVersion", method: "POST", summary: "Copies a model version between projects." },
  { operation: "CreateCollection", method: "POST", summary: "Creates a face collection in a Region." },
  { operation: "CreateDataset", method: "POST", summary: "Creates a Custom Labels dataset." },
  { operation: "CreateFaceLivenessSession", method: "POST", summary: "Initiates a Face Liveness session." },
  { operation: "CreateProject", method: "POST", summary: "Creates a Custom Labels project." },
  { operation: "CreateProjectVersion", method: "POST", summary: "Trains a new Custom Labels model version." },
  { operation: "CreateStreamProcessor", method: "POST", summary: "Creates a streaming video processor." },
  { operation: "CreateUser", method: "POST", summary: "Creates a user inside a collection." },
  { operation: "DeleteCollection", method: "POST", summary: "Deletes a face collection." },
  { operation: "DeleteDataset", method: "POST", summary: "Deletes a Custom Labels dataset." },
  { operation: "DeleteFaces", method: "POST", summary: "Deletes faces from a collection." },
  { operation: "DeleteProject", method: "POST", summary: "Deletes a Custom Labels project." },
  { operation: "DeleteProjectPolicy", method: "POST", summary: "Deletes a project policy." },
  { operation: "DeleteProjectVersion", method: "POST", summary: "Deletes a Custom Labels model." },
  { operation: "DeleteStreamProcessor", method: "POST", summary: "Deletes a stream processor." },
  { operation: "DeleteUser", method: "POST", summary: "Deletes a user from a collection." },
  { operation: "DescribeCollection", method: "POST", summary: "Describes a face collection." },
  { operation: "DescribeDataset", method: "POST", summary: "Describes a Custom Labels dataset." },
  { operation: "DescribeProjectVersions", method: "POST", summary: "Lists model versions of a project." },
  { operation: "DescribeProjects", method: "POST", summary: "Gets information about projects." },
  { operation: "DescribeStreamProcessor", method: "POST", summary: "Describes a stream processor." },
  { operation: "DetectCustomLabels", method: "POST", summary: "Detects custom labels with a model." },
  { operation: "DetectFaces", method: "POST", summary: "Detects faces within an image." },
  { operation: "DetectLabels", method: "POST", summary: "Detects real-world entities in an image." },
  { operation: "DetectModerationLabels", method: "POST", summary: "Detects unsafe content in an image." },
  { operation: "DetectProtectiveEquipment", method: "POST", summary: "Detects personal protective equipment." },
  { operation: "DetectText", method: "POST", summary: "Detects text in an image." },
  { operation: "DisassociateFaces", method: "POST", summary: "Removes face associations from a user." },
  { operation: "DistributeDatasetEntries", method: "POST", summary: "Splits a training dataset into test data." },
  { operation: "GetCelebrityInfo", method: "POST", summary: "Gets information about a celebrity." },
  { operation: "GetCelebrityRecognition", method: "POST", summary: "Gets celebrity recognition results." },
  { operation: "GetContentModeration", method: "POST", summary: "Gets content moderation results." },
  { operation: "GetFaceDetection", method: "POST", summary: "Gets face detection results." },
  { operation: "GetFaceLivenessSessionResults", method: "POST", summary: "Gets Face Liveness results." },
  { operation: "GetFaceSearch", method: "POST", summary: "Gets face search results." },
  { operation: "GetLabelDetection", method: "POST", summary: "Gets label detection results." },
  { operation: "GetPersonTracking", method: "POST", summary: "Gets person path tracking results." },
  { operation: "GetSegmentDetection", method: "POST", summary: "Gets segment detection results." },
  { operation: "GetTextDetection", method: "POST", summary: "Gets text detection results." },
  { operation: "IndexFaces", method: "POST", summary: "Indexes faces into a collection." },
  { operation: "ListCollections", method: "POST", summary: "Lists collection IDs in the account." },
  { operation: "ListDatasetEntries", method: "POST", summary: "Lists dataset entries." },
  { operation: "ListDatasetLabels", method: "POST", summary: "Lists the labels of a dataset." },
  { operation: "ListFaces", method: "POST", summary: "Lists face metadata of a collection." },
  { operation: "ListProjectPolicies", method: "POST", summary: "Lists project policies of a project." },
  { operation: "ListStreamProcessors", method: "POST", summary: "Lists stream processors." },
  { operation: "ListTagsForResource", method: "POST", summary: "Lists tags of a Rekognition resource." },
  { operation: "ListUsers", method: "POST", summary: "Lists users of a collection." },
  { operation: "PutProjectPolicy", method: "POST", summary: "Attaches a policy to a project." },
  { operation: "RecognizeCelebrities", method: "POST", summary: "Recognizes celebrities in an image." },
  { operation: "SearchFaces", method: "POST", summary: "Searches faces matching a face ID." },
  { operation: "SearchFacesByImage", method: "POST", summary: "Searches faces matching an image." },
  { operation: "SearchUsers", method: "POST", summary: "Searches users by face ID or user ID." },
  { operation: "SearchUsersByImage", method: "POST", summary: "Searches users by image." },
  { operation: "StartCelebrityRecognition", method: "POST", summary: "Starts celebrity recognition." },
  { operation: "StartContentModeration", method: "POST", summary: "Starts content moderation." },
  { operation: "StartFaceDetection", method: "POST", summary: "Starts face detection." },
  { operation: "StartFaceSearch", method: "POST", summary: "Starts face search in a collection." },
  { operation: "StartLabelDetection", method: "POST", summary: "Starts label detection." },
  { operation: "StartPersonTracking", method: "POST", summary: "Starts person tracking." },
  { operation: "StartProjectVersion", method: "POST", summary: "Starts a Custom Labels model." },
  { operation: "StartSegmentDetection", method: "POST", summary: "Starts segment detection." },
  { operation: "StartStreamProcessor", method: "POST", summary: "Starts a stream processor." },
  { operation: "StartTextDetection", method: "POST", summary: "Starts text detection." },
  { operation: "StopProjectVersion", method: "POST", summary: "Stops a running Custom Labels model." },
  { operation: "StopStreamProcessor", method: "POST", summary: "Stops a running stream processor." },
  { operation: "TagResource", method: "POST", summary: "Adds tags to a Rekognition resource." },
  { operation: "UntagResource", method: "POST", summary: "Removes tags from a Rekognition resource." },
  { operation: "UpdateDatasetEntries", method: "POST", summary: "Adds or updates dataset entries." },
  { operation: "UpdateStreamProcessor", method: "POST", summary: "Updates a stream processor." },
] as const satisfies readonly OperationSpec[];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((op) => ({
  method: op.method,
  path: `${TARGET_PATH_PREFIX}${op.operation}`,
  operationId: op.operation,
}));

export type SdkEndpoint = (typeof OPERATIONS)[number]["operation"];

/** Signature of every generated per-operation SDK method. */
export type OperationMethod = (
  input?: RekognitionRequest,
  options?: RequestOptions
) => Promise<RekognitionResponse>;

/** Per-operation SDK methods, named after the camel-cased operation id. */
export type OperationMethods = {
  [K in SdkEndpoint as Uncapitalize<K>]: OperationMethod;
};

const OPERATION_INDEX: ReadonlyMap<string, OperationSpec> = new Map(
  OPERATIONS.map((op) => [op.operation, op])
);

/** Camel-cases an operation id into its SDK method name. */
export function methodNameFor(operation: string): string {
  return operation.charAt(0).toLowerCase() + operation.slice(1);
}

interface CallOptions {
  query?: Record<string, QueryValue>;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/**
 * Client for the Amazon Rekognition API.
 *
 * Transport concerns (origin locking, header validation, timeouts, abort
 * signals, retry with backoff) live in one place so each endpoint method stays
 * a thin, typed wrapper over {@link RekognitionClient.invoke}.
 */
export class RekognitionClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: RekognitionClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    const base = (config.baseUrl ?? `https://rekognition.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.baseUrl = resolveSameOrigin(base, "/").replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    for (const [key, value] of Object.entries(this.defaultHeaders)) {
      assertSafeHeader(key, value);
    }
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;

    const self = this as unknown as Record<string, OperationMethod>;
    for (const op of OPERATIONS) {
      self[methodNameFor(op.operation)] = (
        input: RekognitionRequest = {},
        options?: RequestOptions
      ): Promise<RekognitionResponse> => this.invoke(op.operation, input, options);
    }
  }

  /** The configured service origin, without a trailing slash. */
  get origin(): string {
    return this.baseUrl;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: Record<string, QueryValue>): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(template, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    const extraHeaders = Object.entries(options.headers ?? {});
    for (const [key, value] of extraHeaders) {
      assertSafeHeader(key, value);
    }
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of extraHeaders) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new RekognitionApiError(
          `HTTP ${response.status} for ${operationId}${errorDetail(parsed)}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof RekognitionApiError) {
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

  /** Dispatches one operation, splitting input into query parameters and body. */
  invoke(
    operationId: string,
    input: RekognitionRequest = {},
    options?: RequestOptions
  ): Promise<RekognitionResponse> {
    const spec = OPERATION_INDEX.get(operationId);
    if (spec === undefined) {
      return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    }
    const paginated = PAGINATED_OPERATIONS.has(operationId);
    const query: Record<string, QueryValue> = {};
    const body: JsonObject = {};
    for (const [key, value] of Object.entries(input)) {
      if (paginated && (key === "MaxResults" || key === "NextToken")) {
        query[key] = value as QueryValue;
      } else {
        body[key] = value;
      }
    }
    const headers: Record<string, string> = {
      "X-Amz-Target": targetFor(operationId),
      "X-Amz-Content-Sha256": stableHash(JSON.stringify(body)),
    };
    return this.request<RekognitionResponse>(
      spec.method,
      operationId,
      `${TARGET_PATH_PREFIX}${operationId}`,
      { query, body, headers, ...options }
    );
  }
}

/** The class exposes one camel-cased method per OpenAPI operation. */
export interface RekognitionClient extends OperationMethods {}

/** Creates a client with the given configuration. */
export function createClient(config: RekognitionClientConfig = {}): RekognitionClient {
  return new RekognitionClient(config);
}
