/**
 * Zero-dependency TypeScript SDK for Amazon Transcribe Service (2017-10-26).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Transcribe speaks the AWS JSON protocol: every OpenAPI operation is a `POST`
 * to the service root whose target is carried in the `X-Amz-Target` header, so
 * each operation maps 1:1 to a documented `/#X-Amz-Target=Transcribe.<Op>` path
 * of `specs/valid/apisguru-apis-amazonaws.com-transcribe-2017-10-26-openapi.json`.
 *
 * Every user-controlled value (base URL, query parameter, header, JSON body) is
 * checked by `./guard` before it reaches the wire, and header values are
 * redacted from every error message.
 */
import {
  PAGINATED,
  ROOT_PATH,
  SDK_ENDPOINTS,
  endpointFor,
  type EndpointSpec,
  type TranscribeOperation,
} from "./endpoints";
import {
  RETRYABLE_STATUS,
  TranscribeApiError,
  appendQuery,
  backoffMs,
  isAborted,
  parseBody,
  resolveSameOrigin,
  sleep,
  type JsonObject,
  type RequestOptions,
  type TranscribeClientConfig,
} from "./transport";
import {
  assertHttpUrl,
  assertQueryPair,
  assertSafeJson,
  redactSecrets,
  sanitizeHeaders,
} from "./guard";
import type { TranscribeInputs } from "./types";

export * from "./transport";
export * from "./endpoints";
export * from "./guard";
export type {
  TranscribeInputs,
  CreateCallAnalyticsCategoryInput,
  CreateLanguageModelInput,
  CreateMedicalVocabularyInput,
  CreateVocabularyInput,
  CreateVocabularyFilterInput,
  DeleteCallAnalyticsCategoryInput,
  DeleteCallAnalyticsJobInput,
  DeleteLanguageModelInput,
  DeleteMedicalTranscriptionJobInput,
  DeleteMedicalVocabularyInput,
  DeleteTranscriptionJobInput,
  DeleteVocabularyInput,
  DeleteVocabularyFilterInput,
  DescribeLanguageModelInput,
  GetCallAnalyticsCategoryInput,
  GetCallAnalyticsJobInput,
  GetMedicalTranscriptionJobInput,
  GetMedicalVocabularyInput,
  GetTranscriptionJobInput,
  GetVocabularyInput,
  GetVocabularyFilterInput,
  ListCallAnalyticsCategoriesInput,
  ListCallAnalyticsJobsInput,
  ListLanguageModelsInput,
  ListMedicalTranscriptionJobsInput,
  ListMedicalVocabulariesInput,
  ListTagsForResourceInput,
  ListTranscriptionJobsInput,
  ListVocabulariesInput,
  ListVocabularyFiltersInput,
  StartCallAnalyticsJobInput,
  StartMedicalTranscriptionJobInput,
  StartTranscriptionJobInput,
  TagResourceInput,
  UntagResourceInput,
  UpdateCallAnalyticsCategoryInput,
  UpdateMedicalVocabularyInput,
  UpdateVocabularyInput,
  UpdateVocabularyFilterInput,
} from "./types";

/** Every operation returns an opaque JSON payload. */
export type TranscribeOutput = JsonObject;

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

type Input = TranscribeInputs[keyof TranscribeInputs];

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
  private readonly retryBaseDelayMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: TranscribeClientConfig = {}) {
    const region = config.region ?? "us-east-1";
    const rawBase = (config.baseUrl ?? `https://transcribe.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    assertHttpUrl(rawBase);
    this.baseUrl = rawBase;
    this.defaultHeaders = sanitizeHeaders({
      Accept: "application/json",
      ...config.headers,
    });
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.retryBaseDelayMs = config.retryBaseDelayMs ?? 50;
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

  /** Sends one operation, retrying transient failures and honouring timeouts. */
  async invoke<T = TranscribeOutput>(
    operationId: TranscribeOperation,
    input: JsonObject = {},
    options?: RequestOptions
  ): Promise<T> {
    const { query, body } = splitQuery(operationId, input);
    assertSafeJson(body, "request payload");
    const extraHeaders = sanitizeHeaders(options?.headers);
    const secrets: string[] = [
      ...Object.values(this.defaultHeaders),
      ...Object.values(extraHeaders),
    ];
    const scrub = (message: string): string => redactSecrets(message, secrets);
    const url = new URL(this.buildUrl(ROOT_PATH));
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        assertQueryPair(key, String(value));
        url.searchParams.set(key, String(value));
      }
    }
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown = new Error(`No attempt made for ${operationId}`);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(external)) {
        throw new Error(`Request for ${operationId} was aborted`);
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("Content-Type", "application/x-amz-json-1.1");
        headers.set("X-Amz-Target", `Transcribe.${operationId}`);
        for (const [key, value] of Object.entries(extraHeaders)) {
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
        lastError = new TranscribeApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(
            backoffMs(attempt, this.retryBaseDelayMs, response.headers.get("Retry-After"))
          );
          continue;
        }
        throw lastError;
      } catch (error) {
        if (error instanceof TranscribeApiError) {
          throw error;
        }
        lastError = timedOut
          ? new Error(`Request for ${operationId} timed out after ${this.timeoutMs}ms`)
          : error instanceof Error
            ? new Error(scrub(error.message))
            : new Error(scrub(String(error)));
        if (timedOut || isAborted(external)) {
          throw lastError;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.retryBaseDelayMs, null));
          continue;
        }
        throw lastError;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }
}

/**
 * Typed endpoint surface. Each signature is one line; the implementations are
 * installed from {@link METHOD_TABLE} so no endpoint body is written by hand.
 */
export interface TranscribeClient {
  createCallAnalyticsCategory(input: TranscribeInputs["CreateCallAnalyticsCategory"], options?: RequestOptions): Promise<TranscribeOutput>;
  createLanguageModel(input: TranscribeInputs["CreateLanguageModel"], options?: RequestOptions): Promise<TranscribeOutput>;
  createMedicalVocabulary(input: TranscribeInputs["CreateMedicalVocabulary"], options?: RequestOptions): Promise<TranscribeOutput>;
  createVocabulary(input: TranscribeInputs["CreateVocabulary"], options?: RequestOptions): Promise<TranscribeOutput>;
  createVocabularyFilter(input: TranscribeInputs["CreateVocabularyFilter"], options?: RequestOptions): Promise<TranscribeOutput>;
  deleteCallAnalyticsCategory(input: TranscribeInputs["DeleteCallAnalyticsCategory"], options?: RequestOptions): Promise<TranscribeOutput>;
  deleteCallAnalyticsJob(input: TranscribeInputs["DeleteCallAnalyticsJob"], options?: RequestOptions): Promise<TranscribeOutput>;
  deleteLanguageModel(input: TranscribeInputs["DeleteLanguageModel"], options?: RequestOptions): Promise<TranscribeOutput>;
  deleteMedicalTranscriptionJob(input: TranscribeInputs["DeleteMedicalTranscriptionJob"], options?: RequestOptions): Promise<TranscribeOutput>;
  deleteMedicalVocabulary(input: TranscribeInputs["DeleteMedicalVocabulary"], options?: RequestOptions): Promise<TranscribeOutput>;
  deleteTranscriptionJob(input: TranscribeInputs["DeleteTranscriptionJob"], options?: RequestOptions): Promise<TranscribeOutput>;
  deleteVocabulary(input: TranscribeInputs["DeleteVocabulary"], options?: RequestOptions): Promise<TranscribeOutput>;
  deleteVocabularyFilter(input: TranscribeInputs["DeleteVocabularyFilter"], options?: RequestOptions): Promise<TranscribeOutput>;
  describeLanguageModel(input: TranscribeInputs["DescribeLanguageModel"], options?: RequestOptions): Promise<TranscribeOutput>;
  getCallAnalyticsCategory(input: TranscribeInputs["GetCallAnalyticsCategory"], options?: RequestOptions): Promise<TranscribeOutput>;
  getCallAnalyticsJob(input: TranscribeInputs["GetCallAnalyticsJob"], options?: RequestOptions): Promise<TranscribeOutput>;
  getMedicalTranscriptionJob(input: TranscribeInputs["GetMedicalTranscriptionJob"], options?: RequestOptions): Promise<TranscribeOutput>;
  getMedicalVocabulary(input: TranscribeInputs["GetMedicalVocabulary"], options?: RequestOptions): Promise<TranscribeOutput>;
  getTranscriptionJob(input: TranscribeInputs["GetTranscriptionJob"], options?: RequestOptions): Promise<TranscribeOutput>;
  getVocabulary(input: TranscribeInputs["GetVocabulary"], options?: RequestOptions): Promise<TranscribeOutput>;
  getVocabularyFilter(input: TranscribeInputs["GetVocabularyFilter"], options?: RequestOptions): Promise<TranscribeOutput>;
  listCallAnalyticsCategories(input?: TranscribeInputs["ListCallAnalyticsCategories"], options?: RequestOptions): Promise<TranscribeOutput>;
  listCallAnalyticsJobs(input?: TranscribeInputs["ListCallAnalyticsJobs"], options?: RequestOptions): Promise<TranscribeOutput>;
  listLanguageModels(input?: TranscribeInputs["ListLanguageModels"], options?: RequestOptions): Promise<TranscribeOutput>;
  listMedicalTranscriptionJobs(input?: TranscribeInputs["ListMedicalTranscriptionJobs"], options?: RequestOptions): Promise<TranscribeOutput>;
  listMedicalVocabularies(input?: TranscribeInputs["ListMedicalVocabularies"], options?: RequestOptions): Promise<TranscribeOutput>;
  listTagsForResource(input: TranscribeInputs["ListTagsForResource"], options?: RequestOptions): Promise<TranscribeOutput>;
  listTranscriptionJobs(input?: TranscribeInputs["ListTranscriptionJobs"], options?: RequestOptions): Promise<TranscribeOutput>;
  listVocabularies(input?: TranscribeInputs["ListVocabularies"], options?: RequestOptions): Promise<TranscribeOutput>;
  listVocabularyFilters(input?: TranscribeInputs["ListVocabularyFilters"], options?: RequestOptions): Promise<TranscribeOutput>;
  startCallAnalyticsJob(input: TranscribeInputs["StartCallAnalyticsJob"], options?: RequestOptions): Promise<TranscribeOutput>;
  startMedicalTranscriptionJob(input: TranscribeInputs["StartMedicalTranscriptionJob"], options?: RequestOptions): Promise<TranscribeOutput>;
  startTranscriptionJob(input: TranscribeInputs["StartTranscriptionJob"], options?: RequestOptions): Promise<TranscribeOutput>;
  tagResource(input: TranscribeInputs["TagResource"], options?: RequestOptions): Promise<TranscribeOutput>;
  untagResource(input: TranscribeInputs["UntagResource"], options?: RequestOptions): Promise<TranscribeOutput>;
  updateCallAnalyticsCategory(input: TranscribeInputs["UpdateCallAnalyticsCategory"], options?: RequestOptions): Promise<TranscribeOutput>;
  updateMedicalVocabulary(input: TranscribeInputs["UpdateMedicalVocabulary"], options?: RequestOptions): Promise<TranscribeOutput>;
  updateVocabulary(input: TranscribeInputs["UpdateVocabulary"], options?: RequestOptions): Promise<TranscribeOutput>;
  updateVocabularyFilter(input: TranscribeInputs["UpdateVocabularyFilter"], options?: RequestOptions): Promise<TranscribeOutput>;
}

/** Method name to operation id; the prototype is built from this table. */
const METHOD_TABLE: ReadonlyArray<readonly [string, string]> = [
  ["createCallAnalyticsCategory", "CreateCallAnalyticsCategory"],
  ["createLanguageModel", "CreateLanguageModel"],
  ["createMedicalVocabulary", "CreateMedicalVocabulary"],
  ["createVocabulary", "CreateVocabulary"],
  ["createVocabularyFilter", "CreateVocabularyFilter"],
  ["deleteCallAnalyticsCategory", "DeleteCallAnalyticsCategory"],
  ["deleteCallAnalyticsJob", "DeleteCallAnalyticsJob"],
  ["deleteLanguageModel", "DeleteLanguageModel"],
  ["deleteMedicalTranscriptionJob", "DeleteMedicalTranscriptionJob"],
  ["deleteMedicalVocabulary", "DeleteMedicalVocabulary"],
  ["deleteTranscriptionJob", "DeleteTranscriptionJob"],
  ["deleteVocabulary", "DeleteVocabulary"],
  ["deleteVocabularyFilter", "DeleteVocabularyFilter"],
  ["describeLanguageModel", "DescribeLanguageModel"],
  ["getCallAnalyticsCategory", "GetCallAnalyticsCategory"],
  ["getCallAnalyticsJob", "GetCallAnalyticsJob"],
  ["getMedicalTranscriptionJob", "GetMedicalTranscriptionJob"],
  ["getMedicalVocabulary", "GetMedicalVocabulary"],
  ["getTranscriptionJob", "GetTranscriptionJob"],
  ["getVocabulary", "GetVocabulary"],
  ["getVocabularyFilter", "GetVocabularyFilter"],
  ["listCallAnalyticsCategories", "ListCallAnalyticsCategories"],
  ["listCallAnalyticsJobs", "ListCallAnalyticsJobs"],
  ["listLanguageModels", "ListLanguageModels"],
  ["listMedicalTranscriptionJobs", "ListMedicalTranscriptionJobs"],
  ["listMedicalVocabularies", "ListMedicalVocabularies"],
  ["listTagsForResource", "ListTagsForResource"],
  ["listTranscriptionJobs", "ListTranscriptionJobs"],
  ["listVocabularies", "ListVocabularies"],
  ["listVocabularyFilters", "ListVocabularyFilters"],
  ["startCallAnalyticsJob", "StartCallAnalyticsJob"],
  ["startMedicalTranscriptionJob", "StartMedicalTranscriptionJob"],
  ["startTranscriptionJob", "StartTranscriptionJob"],
  ["tagResource", "TagResource"],
  ["untagResource", "UntagResource"],
  ["updateCallAnalyticsCategory", "UpdateCallAnalyticsCategory"],
  ["updateMedicalVocabulary", "UpdateMedicalVocabulary"],
  ["updateVocabulary", "UpdateVocabulary"],
  ["updateVocabularyFilter", "UpdateVocabularyFilter"],
];

for (const [name, operationId] of METHOD_TABLE) {
  Object.defineProperty(TranscribeClient.prototype, name, {
    value: function (
      this: TranscribeClient,
      input: Input = {},
      options?: RequestOptions
    ): Promise<TranscribeOutput> {
      return this.invoke(operationId, input as JsonObject, options);
    },
    writable: true,
    configurable: true,
    enumerable: false,
  });
}

export { SDK_ENDPOINTS };

export type { EndpointSpec };

/** Creates a client with the given configuration. */
export function createClient(config: TranscribeClientConfig = {}): TranscribeClient {
  return new TranscribeClient(config);
}
