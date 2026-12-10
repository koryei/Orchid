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
  backoffMs,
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

const OPERATION_INDEX: ReadonlyMap<string, OperationSpec> = new Map(
  OPERATIONS.map((op) => [op.operation, op])
);

interface CallOptions {
  query?: Record<string, QueryValue>;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/**
 * Client for the Amazon Rekognition API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper over {@link RekognitionClient.invoke}.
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
    this.baseUrl = (config.baseUrl ?? `https://rekognition.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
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
          `HTTP ${response.status} for ${operationId}`,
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
    return this.request<RekognitionResponse>(spec.method, operationId, `${TARGET_PATH_PREFIX}${operationId}`, {
      query,
      body,
      headers,
      ...options,
    });
  }

  /** Associates faces with an existing UserID. */
  associateFaces(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("AssociateFaces", input, options);
  }

  /** Compares a source face against a target image. */
  compareFaces(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("CompareFaces", input, options);
  }

  /** Copies a model version between projects. */
  copyProjectVersion(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("CopyProjectVersion", input, options);
  }

  /** Creates a face collection in a Region. */
  createCollection(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("CreateCollection", input, options);
  }

  /** Creates a Custom Labels dataset. */
  createDataset(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("CreateDataset", input, options);
  }

  /** Initiates a Face Liveness session. */
  createFaceLivenessSession(
    input: RekognitionRequest,
    options?: RequestOptions
  ): Promise<RekognitionResponse> {
    return this.invoke("CreateFaceLivenessSession", input, options);
  }

  /** Creates a Custom Labels project. */
  createProject(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("CreateProject", input, options);
  }

  /** Trains a new Custom Labels model version. */
  createProjectVersion(
    input: RekognitionRequest,
    options?: RequestOptions
  ): Promise<RekognitionResponse> {
    return this.invoke("CreateProjectVersion", input, options);
  }

  /** Creates a streaming video processor. */
  createStreamProcessor(
    input: RekognitionRequest,
    options?: RequestOptions
  ): Promise<RekognitionResponse> {
    return this.invoke("CreateStreamProcessor", input, options);
  }

  /** Creates a user inside a collection. */
  createUser(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("CreateUser", input, options);
  }

  /** Deletes a face collection. */
  deleteCollection(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("DeleteCollection", input, options);
  }

  /** Deletes a Custom Labels dataset. */
  deleteDataset(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("DeleteDataset", input, options);
  }

  /** Deletes faces from a collection. */
  deleteFaces(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("DeleteFaces", input, options);
  }

  /** Deletes a Custom Labels project. */
  deleteProject(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("DeleteProject", input, options);
  }

  /** Deletes a project policy. */
  deleteProjectPolicy(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("DeleteProjectPolicy", input, options);
  }

  /** Deletes a Custom Labels model. */
  deleteProjectVersion(
    input: RekognitionRequest,
    options?: RequestOptions
  ): Promise<RekognitionResponse> {
    return this.invoke("DeleteProjectVersion", input, options);
  }

  /** Deletes a stream processor. */
  deleteStreamProcessor(
    input: RekognitionRequest,
    options?: RequestOptions
  ): Promise<RekognitionResponse> {
    return this.invoke("DeleteStreamProcessor", input, options);
  }

  /** Deletes a user from a collection. */
  deleteUser(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("DeleteUser", input, options);
  }

  /** Describes a face collection. */
  describeCollection(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("DescribeCollection", input, options);
  }

  /** Describes a Custom Labels dataset. */
  describeDataset(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("DescribeDataset", input, options);
  }

  /** Lists model versions of a project. */
  describeProjectVersions(
    input: RekognitionRequest,
    options?: RequestOptions
  ): Promise<RekognitionResponse> {
    return this.invoke("DescribeProjectVersions", input, options);
  }

  /** Gets information about projects. */
  describeProjects(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("DescribeProjects", input, options);
  }

  /** Describes a stream processor. */
  describeStreamProcessor(
    input: RekognitionRequest,
    options?: RequestOptions
  ): Promise<RekognitionResponse> {
    return this.invoke("DescribeStreamProcessor", input, options);
  }

  /** Detects custom labels with a model. */
  detectCustomLabels(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("DetectCustomLabels", input, options);
  }

  /** Detects faces within an image. */
  detectFaces(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("DetectFaces", input, options);
  }

  /** Detects real-world entities in an image. */
  detectLabels(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("DetectLabels", input, options);
  }

  /** Detects unsafe content in an image. */
  detectModerationLabels(
    input: RekognitionRequest,
    options?: RequestOptions
  ): Promise<RekognitionResponse> {
    return this.invoke("DetectModerationLabels", input, options);
  }

  /** Detects personal protective equipment. */
  detectProtectiveEquipment(
    input: RekognitionRequest,
    options?: RequestOptions
  ): Promise<RekognitionResponse> {
    return this.invoke("DetectProtectiveEquipment", input, options);
  }

  /** Detects text in an image. */
  detectText(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("DetectText", input, options);
  }

  /** Removes face associations from a user. */
  disassociateFaces(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("DisassociateFaces", input, options);
  }

  /** Splits a training dataset into test data. */
  distributeDatasetEntries(
    input: RekognitionRequest,
    options?: RequestOptions
  ): Promise<RekognitionResponse> {
    return this.invoke("DistributeDatasetEntries", input, options);
  }

  /** Gets information about a celebrity. */
  getCelebrityInfo(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("GetCelebrityInfo", input, options);
  }

  /** Gets celebrity recognition results. */
  getCelebrityRecognition(
    input: RekognitionRequest,
    options?: RequestOptions
  ): Promise<RekognitionResponse> {
    return this.invoke("GetCelebrityRecognition", input, options);
  }

  /** Gets content moderation results. */
  getContentModeration(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("GetContentModeration", input, options);
  }

  /** Gets face detection results. */
  getFaceDetection(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("GetFaceDetection", input, options);
  }

  /** Gets Face Liveness results. */
  getFaceLivenessSessionResults(
    input: RekognitionRequest,
    options?: RequestOptions
  ): Promise<RekognitionResponse> {
    return this.invoke("GetFaceLivenessSessionResults", input, options);
  }

  /** Gets face search results. */
  getFaceSearch(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("GetFaceSearch", input, options);
  }

  /** Gets label detection results. */
  getLabelDetection(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("GetLabelDetection", input, options);
  }

  /** Gets person path tracking results. */
  getPersonTracking(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("GetPersonTracking", input, options);
  }

  /** Gets segment detection results. */
  getSegmentDetection(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("GetSegmentDetection", input, options);
  }

  /** Gets text detection results. */
  getTextDetection(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("GetTextDetection", input, options);
  }

  /** Indexes faces into a collection. */
  indexFaces(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("IndexFaces", input, options);
  }

  /** Lists collection IDs in the account. */
  listCollections(input: RekognitionRequest = {}, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("ListCollections", input, options);
  }

  /** Lists dataset entries. */
  listDatasetEntries(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("ListDatasetEntries", input, options);
  }

  /** Lists the labels of a dataset. */
  listDatasetLabels(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("ListDatasetLabels", input, options);
  }

  /** Lists face metadata of a collection. */
  listFaces(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("ListFaces", input, options);
  }

  /** Lists project policies of a project. */
  listProjectPolicies(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("ListProjectPolicies", input, options);
  }

  /** Lists stream processors. */
  listStreamProcessors(input: RekognitionRequest = {}, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("ListStreamProcessors", input, options);
  }

  /** Lists tags of a Rekognition resource. */
  listTagsForResource(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("ListTagsForResource", input, options);
  }

  /** Lists users of a collection. */
  listUsers(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("ListUsers", input, options);
  }

  /** Attaches a policy to a project. */
  putProjectPolicy(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("PutProjectPolicy", input, options);
  }

  /** Recognizes celebrities in an image. */
  recognizeCelebrities(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("RecognizeCelebrities", input, options);
  }

  /** Searches faces matching a face ID. */
  searchFaces(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("SearchFaces", input, options);
  }

  /** Searches faces matching an image. */
  searchFacesByImage(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("SearchFacesByImage", input, options);
  }

  /** Searches users by face ID or user ID. */
  searchUsers(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("SearchUsers", input, options);
  }

  /** Searches users by image. */
  searchUsersByImage(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("SearchUsersByImage", input, options);
  }

  /** Starts celebrity recognition. */
  startCelebrityRecognition(
    input: RekognitionRequest,
    options?: RequestOptions
  ): Promise<RekognitionResponse> {
    return this.invoke("StartCelebrityRecognition", input, options);
  }

  /** Starts content moderation. */
  startContentModeration(
    input: RekognitionRequest,
    options?: RequestOptions
  ): Promise<RekognitionResponse> {
    return this.invoke("StartContentModeration", input, options);
  }

  /** Starts face detection. */
  startFaceDetection(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("StartFaceDetection", input, options);
  }

  /** Starts face search in a collection. */
  startFaceSearch(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("StartFaceSearch", input, options);
  }

  /** Starts label detection. */
  startLabelDetection(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("StartLabelDetection", input, options);
  }

  /** Starts person tracking. */
  startPersonTracking(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("StartPersonTracking", input, options);
  }

  /** Starts a Custom Labels model. */
  startProjectVersion(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("StartProjectVersion", input, options);
  }

  /** Starts segment detection. */
  startSegmentDetection(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("StartSegmentDetection", input, options);
  }

  /** Starts a stream processor. */
  startStreamProcessor(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("StartStreamProcessor", input, options);
  }

  /** Starts text detection. */
  startTextDetection(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("StartTextDetection", input, options);
  }

  /** Stops a running Custom Labels model. */
  stopProjectVersion(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("StopProjectVersion", input, options);
  }

  /** Stops a running stream processor. */
  stopStreamProcessor(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("StopStreamProcessor", input, options);
  }

  /** Adds tags to a Rekognition resource. */
  tagResource(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("TagResource", input, options);
  }

  /** Removes tags from a Rekognition resource. */
  untagResource(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("UntagResource", input, options);
  }

  /** Adds or updates dataset entries. */
  updateDatasetEntries(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("UpdateDatasetEntries", input, options);
  }

  /** Updates a stream processor. */
  updateStreamProcessor(input: RekognitionRequest, options?: RequestOptions): Promise<RekognitionResponse> {
    return this.invoke("UpdateStreamProcessor", input, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: RekognitionClientConfig = {}): RekognitionClient {
  return new RekognitionClient(config);
}
