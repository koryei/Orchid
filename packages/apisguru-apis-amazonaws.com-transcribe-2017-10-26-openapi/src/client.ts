/**
 * Zero-dependency TypeScript SDK for Amazon Transcribe Service (2017-10-26).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Transcribe speaks the AWS JSON protocol: every OpenAPI operation is a `POST`
 * to the service root whose target is carried in the `X-Amz-Target` header, so
 * each operation maps 1:1 to a documented `/#X-Amz-Target=Transcribe.<Op>` path
 * of `specs/valid/apisguru-apis-amazonaws.com-transcribe-2017-10-26-openapi.json`.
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

/** Configuration for {@link TranscribeClient}. */
export interface TranscribeClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

export const DEFAULT_REGION = "us-east-1";
export const JSON_CONTENT_TYPE = "application/x-amz-json-1.1";
export const SERVICE_NAME = "transcribe";
export const TARGET_PREFIX = "Transcribe";
/** Every operation posts to the service root; the operation is in the header. */
export const ROOT_PATH = "/";

/** Builds the regional Transcribe endpoint URL. */
export function regionEndpoint(region: string = DEFAULT_REGION): string {
  return `https://transcribe.${region}.amazonaws.com`;
}

export const DEFAULT_BASE_URL = regionEndpoint();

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

/** Appends query parameters to `path`, dropping empty values and keeping any fragment. */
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

/** Error thrown for every non-2xx response from Transcribe. */
export class TranscribeApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TranscribeApiError";
    this.status = status;
    this.body = body;
  }
}

/** A tag as a key/value pair attached to a Transcribe resource. */
export interface Tag extends JsonObject {
  Key: string;
  Value: string;
}

/** Amazon S3 location of the media file to transcribe. */
export interface Media extends JsonObject {
  MediaFileUri?: string;
  RedactedMediaFileUri?: string;
}

/** Opaque JSON payloads returned by Transcribe for nested structures. */
export type TranscribePayload = JsonObject;

/** Job states shared by batch transcription resources. */
export type JobStatus = "QUEUED" | "IN_PROGRESS" | "FAILED" | "COMPLETED";
/** Vocabulary processing states. */
export type VocabularyState = "PENDING" | "READY" | "FAILED";
/** Custom language model states. */
export type ModelStatus = "IN_PROGRESS" | "FAILED" | "COMPLETED";

export interface CreateCallAnalyticsCategoryInput extends JsonObject {
  CategoryName: string;
  Rules: TranscribePayload[];
  InputType?: "REAL_TIME" | "POST_CALL";
}
export type CreateCallAnalyticsCategoryOutput = TranscribePayload;

export interface CreateLanguageModelInput extends JsonObject {
  LanguageCode: string;
  BaseModelName: "NarrowBand" | "WideBand";
  ModelName: string;
  InputDataConfig: TranscribePayload;
  Tags?: Tag[];
}
export type CreateLanguageModelOutput = TranscribePayload;

export interface CreateMedicalVocabularyInput extends JsonObject {
  VocabularyName: string;
  LanguageCode: string;
  VocabularyFileUri: string;
  Tags?: Tag[];
}
export type CreateMedicalVocabularyOutput = TranscribePayload;

export interface CreateVocabularyInput extends JsonObject {
  VocabularyName: string;
  LanguageCode: string;
  Phrases?: string[];
  VocabularyFileUri?: string;
  Tags?: Tag[];
  DataAccessRoleArn?: string;
}
export type CreateVocabularyOutput = TranscribePayload;

export interface CreateVocabularyFilterInput extends JsonObject {
  VocabularyFilterName: string;
  LanguageCode: string;
  Words?: string[];
  VocabularyFilterFileUri?: string;
  Tags?: Tag[];
  DataAccessRoleArn?: string;
}
export type CreateVocabularyFilterOutput = TranscribePayload;

export interface DeleteCallAnalyticsCategoryInput extends JsonObject {
  CategoryName: string;
}
export type DeleteCallAnalyticsCategoryOutput = TranscribePayload;

export interface DeleteCallAnalyticsJobInput extends JsonObject {
  CallAnalyticsJobName: string;
}
export type DeleteCallAnalyticsJobOutput = TranscribePayload;

export interface DeleteLanguageModelInput extends JsonObject {
  ModelName: string;
}
export type DeleteLanguageModelOutput = TranscribePayload;

export interface DeleteMedicalTranscriptionJobInput extends JsonObject {
  MedicalTranscriptionJobName: string;
}
export type DeleteMedicalTranscriptionJobOutput = TranscribePayload;

export interface DeleteMedicalVocabularyInput extends JsonObject {
  VocabularyName: string;
}
export type DeleteMedicalVocabularyOutput = TranscribePayload;

export interface DeleteTranscriptionJobInput extends JsonObject {
  TranscriptionJobName: string;
}
export type DeleteTranscriptionJobOutput = TranscribePayload;

export interface DeleteVocabularyInput extends JsonObject {
  VocabularyName: string;
}
export type DeleteVocabularyOutput = TranscribePayload;

export interface DeleteVocabularyFilterInput extends JsonObject {
  VocabularyFilterName: string;
}
export type DeleteVocabularyFilterOutput = TranscribePayload;

export interface DescribeLanguageModelInput extends JsonObject {
  ModelName: string;
}
export type DescribeLanguageModelOutput = TranscribePayload;

export interface GetCallAnalyticsCategoryInput extends JsonObject {
  CategoryName: string;
}
export type GetCallAnalyticsCategoryOutput = TranscribePayload;

export interface GetCallAnalyticsJobInput extends JsonObject {
  CallAnalyticsJobName: string;
}
export type GetCallAnalyticsJobOutput = TranscribePayload;

export interface GetMedicalTranscriptionJobInput extends JsonObject {
  MedicalTranscriptionJobName: string;
}
export type GetMedicalTranscriptionJobOutput = TranscribePayload;

export interface GetMedicalVocabularyInput extends JsonObject {
  VocabularyName: string;
}
export type GetMedicalVocabularyOutput = TranscribePayload;

export interface GetTranscriptionJobInput extends JsonObject {
  TranscriptionJobName: string;
}
export type GetTranscriptionJobOutput = TranscribePayload;

export interface GetVocabularyInput extends JsonObject {
  VocabularyName: string;
}
export type GetVocabularyOutput = TranscribePayload;

export interface GetVocabularyFilterInput extends JsonObject {
  VocabularyFilterName: string;
}
export type GetVocabularyFilterOutput = TranscribePayload;

export interface ListCallAnalyticsCategoriesInput extends JsonObject {
  MaxResults?: number;
  NextToken?: string;
}
export type ListCallAnalyticsCategoriesOutput = TranscribePayload;

export interface ListCallAnalyticsJobsInput extends JsonObject {
  Status?: JobStatus;
  JobNameContains?: string;
  MaxResults?: number;
  NextToken?: string;
}
export type ListCallAnalyticsJobsOutput = TranscribePayload;

export interface ListLanguageModelsInput extends JsonObject {
  StatusEquals?: ModelStatus;
  NameContains?: string;
  MaxResults?: number;
  NextToken?: string;
}
export type ListLanguageModelsOutput = TranscribePayload;

export interface ListMedicalTranscriptionJobsInput extends JsonObject {
  Status?: JobStatus;
  JobNameContains?: string;
  MaxResults?: number;
  NextToken?: string;
}
export type ListMedicalTranscriptionJobsOutput = TranscribePayload;

export interface ListMedicalVocabulariesInput extends JsonObject {
  MaxResults?: number;
  NextToken?: string;
  StateEquals?: VocabularyState;
  NameContains?: string;
}
export type ListMedicalVocabulariesOutput = TranscribePayload;

export interface ListTagsForResourceInput extends JsonObject {
  ResourceArn: string;
}
export type ListTagsForResourceOutput = TranscribePayload;

export interface ListTranscriptionJobsInput extends JsonObject {
  Status?: JobStatus;
  JobNameContains?: string;
  MaxResults?: number;
  NextToken?: string;
}
export type ListTranscriptionJobsOutput = TranscribePayload;

export interface ListVocabulariesInput extends JsonObject {
  MaxResults?: number;
  NextToken?: string;
  StateEquals?: VocabularyState;
  NameContains?: string;
}
export type ListVocabulariesOutput = TranscribePayload;

export interface ListVocabularyFiltersInput extends JsonObject {
  MaxResults?: number;
  NextToken?: string;
  NameContains?: string;
}
export type ListVocabularyFiltersOutput = TranscribePayload;

export interface StartCallAnalyticsJobInput extends JsonObject {
  CallAnalyticsJobName: string;
  Media: Media;
  OutputLocation?: string;
  OutputEncryptionKMSKeyId?: string;
  DataAccessRoleArn?: string;
  Settings?: TranscribePayload;
  ChannelDefinitions?: TranscribePayload[];
}
export type StartCallAnalyticsJobOutput = TranscribePayload;

export interface StartMedicalTranscriptionJobInput extends JsonObject {
  MedicalTranscriptionJobName: string;
  LanguageCode: string;
  Media: Media;
  OutputBucketName: string;
  Specialty: "PRIMARYCARE";
  Type: "CONVERSATION" | "DICTATION";
  MediaSampleRateHertz?: number;
  MediaFormat?: string;
  OutputKey?: string;
  OutputEncryptionKMSKeyId?: string;
  KMSEncryptionContext?: Record<string, string>;
  Settings?: TranscribePayload;
  ContentIdentificationType?: "PHI";
  Tags?: Tag[];
}
export type StartMedicalTranscriptionJobOutput = TranscribePayload;

export interface StartTranscriptionJobInput extends JsonObject {
  TranscriptionJobName: string;
  Media: Media;
  LanguageCode?: string;
  MediaSampleRateHertz?: number;
  MediaFormat?: string;
  OutputBucketName?: string;
  OutputKey?: string;
  OutputEncryptionKMSKeyId?: string;
  KMSEncryptionContext?: Record<string, string>;
  Settings?: TranscribePayload;
  ModelSettings?: TranscribePayload;
  JobExecutionSettings?: TranscribePayload;
  ContentRedaction?: TranscribePayload;
  IdentifyLanguage?: boolean;
  IdentifyMultipleLanguages?: boolean;
  LanguageOptions?: string[];
  Subtitles?: TranscribePayload;
  Tags?: Tag[];
  LanguageIdSettings?: TranscribePayload;
  ToxicityDetection?: TranscribePayload[];
}
export type StartTranscriptionJobOutput = TranscribePayload;

export interface TagResourceInput extends JsonObject {
  ResourceArn: string;
  Tags: Tag[];
}
export type TagResourceOutput = TranscribePayload;

export interface UntagResourceInput extends JsonObject {
  ResourceArn: string;
  TagKeys: string[];
}
export type UntagResourceOutput = TranscribePayload;

export interface UpdateCallAnalyticsCategoryInput extends JsonObject {
  CategoryName: string;
  Rules: TranscribePayload[];
  InputType?: "REAL_TIME" | "POST_CALL";
}
export type UpdateCallAnalyticsCategoryOutput = TranscribePayload;

export interface UpdateMedicalVocabularyInput extends JsonObject {
  VocabularyName: string;
  LanguageCode: string;
  VocabularyFileUri: string;
}
export type UpdateMedicalVocabularyOutput = TranscribePayload;

export interface UpdateVocabularyInput extends JsonObject {
  VocabularyName: string;
  LanguageCode: string;
  Phrases?: string[];
  VocabularyFileUri?: string;
  DataAccessRoleArn?: string;
}
export type UpdateVocabularyOutput = TranscribePayload;

export interface UpdateVocabularyFilterInput extends JsonObject {
  VocabularyFilterName: string;
  Words?: string[];
  VocabularyFilterFileUri?: string;
  DataAccessRoleArn?: string;
}
export type UpdateVocabularyFilterOutput = TranscribePayload;

/** Operation ids in OpenAPI document order. */
export const OPERATION_IDS = [
  "CreateCallAnalyticsCategory",
  "CreateLanguageModel",
  "CreateMedicalVocabulary",
  "CreateVocabulary",
  "CreateVocabularyFilter",
  "DeleteCallAnalyticsCategory",
  "DeleteCallAnalyticsJob",
  "DeleteLanguageModel",
  "DeleteMedicalTranscriptionJob",
  "DeleteMedicalVocabulary",
  "DeleteTranscriptionJob",
  "DeleteVocabulary",
  "DeleteVocabularyFilter",
  "DescribeLanguageModel",
  "GetCallAnalyticsCategory",
  "GetCallAnalyticsJob",
  "GetMedicalTranscriptionJob",
  "GetMedicalVocabulary",
  "GetTranscriptionJob",
  "GetVocabulary",
  "GetVocabularyFilter",
  "ListCallAnalyticsCategories",
  "ListCallAnalyticsJobs",
  "ListLanguageModels",
  "ListMedicalTranscriptionJobs",
  "ListMedicalVocabularies",
  "ListTagsForResource",
  "ListTranscriptionJobs",
  "ListVocabularies",
  "ListVocabularyFilters",
  "StartCallAnalyticsJob",
  "StartMedicalTranscriptionJob",
  "StartTranscriptionJob",
  "TagResource",
  "UntagResource",
  "UpdateCallAnalyticsCategory",
  "UpdateMedicalVocabulary",
  "UpdateVocabulary",
  "UpdateVocabularyFilter",
] as const;

/** An operation id supported by this SDK. */
export type TranscribeOperation = (typeof OPERATION_IDS)[number];

function entry(operationId: TranscribeOperation): EndpointSpec {
  return {
    method: "POST",
    path: `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`,
    operationId,
  };
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = OPERATION_IDS.map(entry);

export type SdkEndpoint = EndpointSpec;

/** Returns the endpoint spec registered for `operationId`. */
export function endpointFor(operationId: TranscribeOperation): EndpointSpec {
  const found = SDK_ENDPOINTS.find((spec) => spec.operationId === operationId);
  if (found === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

/** Operations whose `MaxResults`/`NextToken` are declared as query parameters. */
const PAGINATED = new Set<string>([
  "ListCallAnalyticsCategories",
  "ListCallAnalyticsJobs",
  "ListLanguageModels",
  "ListMedicalTranscriptionJobs",
  "ListMedicalVocabularies",
  "ListTranscriptionJobs",
  "ListVocabularies",
  "ListVocabularyFilters",
]);

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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

/** Splits an input payload into query parameters and the remaining JSON body. */
export function splitQuery(
  operationId: string,
  input: JsonObject
): { query: Record<string, string | number | undefined>; body: JsonObject } {
  if (!PAGINATED.has(operationId)) {
    return { query: {}, body: input };
  }
  const { MaxResults, NextToken, ...rest } = input;
  const query: Record<string, string | number | undefined> = {};
  if (typeof MaxResults === "number") {
    query.MaxResults = MaxResults;
  }
  if (typeof NextToken === "string") {
    query.NextToken = NextToken;
  }
  return { query, body: rest };
}

/**
 * Client for the Amazon Transcribe Service API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class TranscribeClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: TranscribeClientConfig = {}) {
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

  /** Resolves `operationId` to its request URL, including any query parameters. */
  buildOperationUrl(
    operationId: TranscribeOperation,
    query: Record<string, string | number | boolean | undefined> = {}
  ): string {
    return this.buildUrl(appendQuery(endpointFor(operationId).path, query));
  }

  private async invoke<T>(
    operationId: TranscribeOperation,
    input: JsonObject = {},
    options?: RequestOptions
  ): Promise<T> {
    const { query, body } = splitQuery(operationId, input);
    const url = new URL(this.buildUrl(ROOT_PATH));
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("Content-Type", JSON_CONTENT_TYPE);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url.toString(), {
          method: "POST",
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
        throw new TranscribeApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof TranscribeApiError) {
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

  /** Creates a new Call Analytics category. */
  createCallAnalyticsCategory(
    input: CreateCallAnalyticsCategoryInput,
    options?: RequestOptions
  ): Promise<CreateCallAnalyticsCategoryOutput> {
    return this.invoke("CreateCallAnalyticsCategory", input, options);
  }

  /** Creates a new custom language model. */
  createLanguageModel(
    input: CreateLanguageModelInput,
    options?: RequestOptions
  ): Promise<CreateLanguageModelOutput> {
    return this.invoke("CreateLanguageModel", input, options);
  }

  /** Creates a new custom medical vocabulary. */
  createMedicalVocabulary(
    input: CreateMedicalVocabularyInput,
    options?: RequestOptions
  ): Promise<CreateMedicalVocabularyOutput> {
    return this.invoke("CreateMedicalVocabulary", input, options);
  }

  /** Creates a new custom vocabulary. */
  createVocabulary(
    input: CreateVocabularyInput,
    options?: RequestOptions
  ): Promise<CreateVocabularyOutput> {
    return this.invoke("CreateVocabulary", input, options);
  }

  /** Creates a new custom vocabulary filter. */
  createVocabularyFilter(
    input: CreateVocabularyFilterInput,
    options?: RequestOptions
  ): Promise<CreateVocabularyFilterOutput> {
    return this.invoke("CreateVocabularyFilter", input, options);
  }

  /** Deletes a Call Analytics category. */
  deleteCallAnalyticsCategory(
    input: DeleteCallAnalyticsCategoryInput,
    options?: RequestOptions
  ): Promise<DeleteCallAnalyticsCategoryOutput> {
    return this.invoke("DeleteCallAnalyticsCategory", input, options);
  }

  /** Deletes a Call Analytics job. */
  deleteCallAnalyticsJob(
    input: DeleteCallAnalyticsJobInput,
    options?: RequestOptions
  ): Promise<DeleteCallAnalyticsJobOutput> {
    return this.invoke("DeleteCallAnalyticsJob", input, options);
  }

  /** Deletes a custom language model. */
  deleteLanguageModel(
    input: DeleteLanguageModelInput,
    options?: RequestOptions
  ): Promise<DeleteLanguageModelOutput> {
    return this.invoke("DeleteLanguageModel", input, options);
  }

  /** Deletes a medical transcription job. */
  deleteMedicalTranscriptionJob(
    input: DeleteMedicalTranscriptionJobInput,
    options?: RequestOptions
  ): Promise<DeleteMedicalTranscriptionJobOutput> {
    return this.invoke("DeleteMedicalTranscriptionJob", input, options);
  }

  /** Deletes a custom medical vocabulary. */
  deleteMedicalVocabulary(
    input: DeleteMedicalVocabularyInput,
    options?: RequestOptions
  ): Promise<DeleteMedicalVocabularyOutput> {
    return this.invoke("DeleteMedicalVocabulary", input, options);
  }

  /** Deletes a transcription job. */
  deleteTranscriptionJob(
    input: DeleteTranscriptionJobInput,
    options?: RequestOptions
  ): Promise<DeleteTranscriptionJobOutput> {
    return this.invoke("DeleteTranscriptionJob", input, options);
  }

  /** Deletes a custom vocabulary. */
  deleteVocabulary(
    input: DeleteVocabularyInput,
    options?: RequestOptions
  ): Promise<DeleteVocabularyOutput> {
    return this.invoke("DeleteVocabulary", input, options);
  }

  /** Deletes a custom vocabulary filter. */
  deleteVocabularyFilter(
    input: DeleteVocabularyFilterInput,
    options?: RequestOptions
  ): Promise<DeleteVocabularyFilterOutput> {
    return this.invoke("DeleteVocabularyFilter", input, options);
  }

  /** Describes the specified custom language model. */
  describeLanguageModel(
    input: DescribeLanguageModelInput,
    options?: RequestOptions
  ): Promise<DescribeLanguageModelOutput> {
    return this.invoke("DescribeLanguageModel", input, options);
  }

  /** Gets information about a Call Analytics category. */
  getCallAnalyticsCategory(
    input: GetCallAnalyticsCategoryInput,
    options?: RequestOptions
  ): Promise<GetCallAnalyticsCategoryOutput> {
    return this.invoke("GetCallAnalyticsCategory", input, options);
  }

  /** Gets information about a Call Analytics job. */
  getCallAnalyticsJob(
    input: GetCallAnalyticsJobInput,
    options?: RequestOptions
  ): Promise<GetCallAnalyticsJobOutput> {
    return this.invoke("GetCallAnalyticsJob", input, options);
  }

  /** Gets information about a medical transcription job. */
  getMedicalTranscriptionJob(
    input: GetMedicalTranscriptionJobInput,
    options?: RequestOptions
  ): Promise<GetMedicalTranscriptionJobOutput> {
    return this.invoke("GetMedicalTranscriptionJob", input, options);
  }

  /** Gets information about a custom medical vocabulary. */
  getMedicalVocabulary(
    input: GetMedicalVocabularyInput,
    options?: RequestOptions
  ): Promise<GetMedicalVocabularyOutput> {
    return this.invoke("GetMedicalVocabulary", input, options);
  }

  /** Gets information about a transcription job. */
  getTranscriptionJob(
    input: GetTranscriptionJobInput,
    options?: RequestOptions
  ): Promise<GetTranscriptionJobOutput> {
    return this.invoke("GetTranscriptionJob", input, options);
  }

  /** Gets information about a custom vocabulary. */
  getVocabulary(
    input: GetVocabularyInput,
    options?: RequestOptions
  ): Promise<GetVocabularyOutput> {
    return this.invoke("GetVocabulary", input, options);
  }

  /** Gets information about a custom vocabulary filter. */
  getVocabularyFilter(
    input: GetVocabularyFilterInput,
    options?: RequestOptions
  ): Promise<GetVocabularyFilterOutput> {
    return this.invoke("GetVocabularyFilter", input, options);
  }

  /** Lists Call Analytics categories with their rules. */
  listCallAnalyticsCategories(
    input: ListCallAnalyticsCategoriesInput = {},
    options?: RequestOptions
  ): Promise<ListCallAnalyticsCategoriesOutput> {
    return this.invoke("ListCallAnalyticsCategories", input, options);
  }

  /** Lists Call Analytics jobs matching the criteria. */
  listCallAnalyticsJobs(
    input: ListCallAnalyticsJobsInput = {},
    options?: RequestOptions
  ): Promise<ListCallAnalyticsJobsOutput> {
    return this.invoke("ListCallAnalyticsJobs", input, options);
  }

  /** Lists custom language models matching the criteria. */
  listLanguageModels(
    input: ListLanguageModelsInput = {},
    options?: RequestOptions
  ): Promise<ListLanguageModelsOutput> {
    return this.invoke("ListLanguageModels", input, options);
  }

  /** Lists medical transcription jobs matching the criteria. */
  listMedicalTranscriptionJobs(
    input: ListMedicalTranscriptionJobsInput = {},
    options?: RequestOptions
  ): Promise<ListMedicalTranscriptionJobsOutput> {
    return this.invoke("ListMedicalTranscriptionJobs", input, options);
  }

  /** Lists custom medical vocabularies matching the criteria. */
  listMedicalVocabularies(
    input: ListMedicalVocabulariesInput = {},
    options?: RequestOptions
  ): Promise<ListMedicalVocabulariesOutput> {
    return this.invoke("ListMedicalVocabularies", input, options);
  }

  /** Lists the tags attached to a Transcribe resource. */
  listTagsForResource(
    input: ListTagsForResourceInput,
    options?: RequestOptions
  ): Promise<ListTagsForResourceOutput> {
    return this.invoke("ListTagsForResource", input, options);
  }

  /** Lists transcription jobs matching the criteria. */
  listTranscriptionJobs(
    input: ListTranscriptionJobsInput = {},
    options?: RequestOptions
  ): Promise<ListTranscriptionJobsOutput> {
    return this.invoke("ListTranscriptionJobs", input, options);
  }

  /** Lists custom vocabularies matching the criteria. */
  listVocabularies(
    input: ListVocabulariesInput = {},
    options?: RequestOptions
  ): Promise<ListVocabulariesOutput> {
    return this.invoke("ListVocabularies", input, options);
  }

  /** Lists custom vocabulary filters matching the criteria. */
  listVocabularyFilters(
    input: ListVocabularyFiltersInput = {},
    options?: RequestOptions
  ): Promise<ListVocabularyFiltersOutput> {
    return this.invoke("ListVocabularyFilters", input, options);
  }

  /** Starts a Call Analytics job for a customer service call. */
  startCallAnalyticsJob(
    input: StartCallAnalyticsJobInput,
    options?: RequestOptions
  ): Promise<StartCallAnalyticsJobOutput> {
    return this.invoke("StartCallAnalyticsJob", input, options);
  }

  /** Starts a medical transcription job. */
  startMedicalTranscriptionJob(
    input: StartMedicalTranscriptionJobInput,
    options?: RequestOptions
  ): Promise<StartMedicalTranscriptionJobOutput> {
    return this.invoke("StartMedicalTranscriptionJob", input, options);
  }

  /** Starts a transcription job. */
  startTranscriptionJob(
    input: StartTranscriptionJobInput,
    options?: RequestOptions
  ): Promise<StartTranscriptionJobOutput> {
    return this.invoke("StartTranscriptionJob", input, options);
  }

  /** Adds tags to a Transcribe resource. */
  tagResource(input: TagResourceInput, options?: RequestOptions): Promise<TagResourceOutput> {
    return this.invoke("TagResource", input, options);
  }

  /** Removes tags from a Transcribe resource. */
  untagResource(input: UntagResourceInput, options?: RequestOptions): Promise<UntagResourceOutput> {
    return this.invoke("UntagResource", input, options);
  }

  /** Updates a Call Analytics category, replacing all of its rules. */
  updateCallAnalyticsCategory(
    input: UpdateCallAnalyticsCategoryInput,
    options?: RequestOptions
  ): Promise<UpdateCallAnalyticsCategoryOutput> {
    return this.invoke("UpdateCallAnalyticsCategory", input, options);
  }

  /** Updates an existing custom medical vocabulary. */
  updateMedicalVocabulary(
    input: UpdateMedicalVocabularyInput,
    options?: RequestOptions
  ): Promise<UpdateMedicalVocabularyOutput> {
    return this.invoke("UpdateMedicalVocabulary", input, options);
  }

  /** Updates an existing custom vocabulary. */
  updateVocabulary(
    input: UpdateVocabularyInput,
    options?: RequestOptions
  ): Promise<UpdateVocabularyOutput> {
    return this.invoke("UpdateVocabulary", input, options);
  }

  /** Updates an existing custom vocabulary filter. */
  updateVocabularyFilter(
    input: UpdateVocabularyFilterInput,
    options?: RequestOptions
  ): Promise<UpdateVocabularyFilterOutput> {
    return this.invoke("UpdateVocabularyFilter", input, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: TranscribeClientConfig = {}): TranscribeClient {
  return new TranscribeClient(config);
}
