/**
 * Zero-dependency TypeScript SDK for Amazon Translate (2017-07-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Amazon Translate speaks the AWS JSON protocol: every operation is a `POST`
 * to the service root whose `X-Amz-Target` header selects the operation. The
 * OpenAPI document models that target as a URL fragment on the path, so each
 * entry of {@link SDK_ENDPOINTS} carries the exact `(method, path)` pair from
 * `specs/valid/apisguru-apis-amazonaws.com-translate-2017-07-01-openapi.json`.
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

/** Configuration for {@link TranslateClient}. */
export interface TranslateClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response from Amazon Translate. */
export class TranslateApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TranslateApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const SERVICE_NAME = "translate";
export const JSON_CONTENT_TYPE = "application/x-amz-json-1.1";
export const TARGET_HEADER = "X-Amz-Target";
export const TARGET_PREFIX = "AWSShineFrontendService_20170701.";

/** Builds the regional Amazon Translate endpoint URL. */
export function regionEndpoint(region: string = DEFAULT_REGION): string {
  return `https://translate.${region}.amazonaws.com`;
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

function encodeSegment(name: string, value: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\%]/.test(value)) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Expands `{name}` placeholders, rejecting values that smuggle a path separator. */
export function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeSegment(name, value);
  });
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

/** Extracts the `X-Amz-Target` value encoded in an operation path. */
export function targetFromPath(path: string): string {
  const marker = `#${TARGET_HEADER}=`;
  const at = path.indexOf(marker);
  if (at < 0) {
    return "";
  }
  return path.slice(at + marker.length);
}

/* ------------------------------------------------------------------ types */

export type ParallelDataStatus = "CREATING" | "UPDATING" | "ACTIVE" | "DELETING" | "FAILED";
export type ParallelDataFormat = "TSV" | "CSV" | "TMX";
export type TerminologyDataFormat = "CSV" | "TMX" | "TSV";
export type MergeStrategy = "OVERWRITE";
export type Directionality = "UNI" | "MULTI";
export type EncryptionKeyType = "KMS";
export type Formality = "FORMAL" | "INFORMAL";
export type Profanity = "MASK";
export type DisplayLanguageCode = "de" | "en" | "es" | "fr" | "it" | "ja" | "ko" | "pt" | "zh" | "zh-TW";
export type JobStatus =
  | "SUBMITTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "COMPLETED_WITH_ERROR"
  | "FAILED"
  | "STOP_REQUESTED"
  | "STOPPED";

/** Encryption key applied to a stored resource. */
export interface EncryptionKey extends JsonObject {
  Type: EncryptionKeyType;
  Id: string;
}

/** Key-value metadata attached to a resource. */
export interface Tag extends JsonObject {
  Key: string;
  Value: string;
}

/** Format and S3 location of a parallel data input file. */
export interface ParallelDataConfig extends JsonObject {
  S3Uri: string;
  Format: ParallelDataFormat;
}

/** Settings that modify the translation output. */
export interface TranslationSettings extends JsonObject {
  Formality?: Formality;
  Profanity?: Profanity;
}

/** A terminology entry applied during translation. */
export interface Term extends JsonObject {
  SourceText?: string;
  TargetText?: string;
}

/** A custom terminology applied to a request. */
export interface AppliedTerminology extends JsonObject {
  Name?: string;
  Terms?: Term[];
}

/** Content and MIME type of a document to translate. */
export interface Document extends JsonObject {
  Content: string;
  ContentType: string;
}

/** Translated document payload. */
export interface TranslatedDocument extends JsonObject {
  Content: string;
}

/** Custom terminology payload to import. */
export interface TerminologyData extends JsonObject {
  File: string;
  Format: TerminologyDataFormat;
  Directionality?: Directionality;
}

/** S3 location of stored terminology data. */
export interface TerminologyDataLocation extends JsonObject {
  RepositoryType: string;
  Location: string;
}

/** S3 location of stored parallel data. */
export interface ParallelDataDataLocation extends JsonObject {
  RepositoryType: string;
  Location: string;
}

/** Metadata of a custom terminology. */
export interface TerminologyProperties extends JsonObject {
  Name?: string;
  Description?: string;
  Arn?: string;
  SourceLanguageCode?: string;
  TargetLanguageCodes?: string[];
  EncryptionKey?: EncryptionKey;
  SizeBytes?: number;
  TermCount?: number;
  CreatedAt?: string;
  LastUpdatedAt?: string;
  Directionality?: Directionality;
  Message?: string;
  SkippedTermCount?: number;
  Format?: TerminologyDataFormat;
}

/** Metadata of a parallel data resource. */
export interface ParallelDataProperties extends JsonObject {
  Name?: string;
  Arn?: string;
  Description?: string;
  Status?: ParallelDataStatus;
  SourceLanguageCode?: string;
  TargetLanguageCodes?: string[];
  ParallelDataConfig?: ParallelDataConfig;
  Message?: string;
  ImportedDataSize?: number;
  ImportedRecordCount?: number;
  FailedRecordCount?: number;
  SkippedRecordCount?: number;
  EncryptionKey?: EncryptionKey;
  CreatedAt?: string;
  LastUpdatedAt?: string;
  LatestUpdateAttemptStatus?: ParallelDataStatus;
  LatestUpdateAttemptAt?: string;
}

/** Counts of documents processed by a batch translation job. */
export interface JobDetails extends JsonObject {
  TranslatedDocumentsCount?: number;
  DocumentsWithErrorsCount?: number;
  InputDocumentsCount?: number;
}

/** Input configuration of a batch translation job. */
export interface InputDataConfig extends JsonObject {
  S3Uri: string;
  ContentType: string;
}

/** Output configuration of a batch translation job. */
export interface OutputDataConfig extends JsonObject {
  S3Uri: string;
  EncryptionKey?: EncryptionKey;
}

/** Filter applied when listing batch translation jobs. */
export interface TextTranslationJobFilter extends JsonObject {
  JobName?: string;
  JobStatus?: JobStatus;
  SubmittedBeforeTime?: string;
  SubmittedAfterTime?: string;
}

/** Properties of one asynchronous batch translation job. */
export interface TextTranslationJobProperties extends JsonObject {
  JobId?: string;
  JobName?: string;
  JobStatus?: JobStatus;
  JobDetails?: JobDetails;
  SourceLanguageCode?: string;
  TargetLanguageCodes?: string[];
  TerminologyNames?: string[];
  ParallelDataNames?: string[];
  Message?: string;
  SubmittedTime?: string;
  EndTime?: string;
  InputDataConfig?: InputDataConfig;
  OutputDataConfig?: OutputDataConfig;
  DataAccessRoleArn?: string;
  Settings?: TranslationSettings;
}

/** A language supported by Amazon Translate. */
export interface Language extends JsonObject {
  LanguageName: string;
  LanguageCode: string;
}

/* -------------------------------------------------------------- operation types */

export interface CreateParallelDataInput extends JsonObject {
  Name: string;
  ParallelDataConfig: ParallelDataConfig;
  ClientToken: string;
  Description?: string;
  EncryptionKey?: EncryptionKey;
  Tags?: Tag[];
}
export interface CreateParallelDataOutput extends JsonObject {
  Name?: string;
  Status?: ParallelDataStatus;
}

export interface DeleteParallelDataInput extends JsonObject {
  Name: string;
}
export interface DeleteParallelDataOutput extends JsonObject {
  Name?: string;
  Status?: ParallelDataStatus;
}

export interface DeleteTerminologyInput extends JsonObject {
  Name: string;
}
export type DeleteTerminologyOutput = JsonObject;

export interface DescribeTextTranslationJobInput extends JsonObject {
  JobId: string;
}
export interface DescribeTextTranslationJobOutput extends JsonObject {
  TextTranslationJobProperties?: TextTranslationJobProperties;
}

export interface GetParallelDataInput extends JsonObject {
  Name: string;
}
export interface GetParallelDataOutput extends JsonObject {
  ParallelDataProperties?: ParallelDataProperties;
  DataLocation?: ParallelDataDataLocation;
  AuxiliaryDataLocation?: ParallelDataDataLocation;
  LatestUpdateAttemptAuxiliaryDataLocation?: ParallelDataDataLocation;
}

export interface GetTerminologyInput extends JsonObject {
  Name: string;
  TerminologyDataFormat?: TerminologyDataFormat;
}
export interface GetTerminologyOutput extends JsonObject {
  TerminologyProperties?: TerminologyProperties;
  TerminologyDataLocation?: TerminologyDataLocation;
  AuxiliaryDataLocation?: TerminologyDataLocation;
}

export interface ImportTerminologyInput extends JsonObject {
  Name: string;
  MergeStrategy: MergeStrategy;
  TerminologyData: TerminologyData;
  Description?: string;
  EncryptionKey?: EncryptionKey;
  Tags?: Tag[];
}
export interface ImportTerminologyOutput extends JsonObject {
  TerminologyProperties?: TerminologyProperties;
  AuxiliaryDataLocation?: TerminologyDataLocation;
}

export interface ListLanguagesInput extends JsonObject {
  DisplayLanguageCode?: DisplayLanguageCode;
  NextToken?: string;
  MaxResults?: number;
}
export interface ListLanguagesOutput extends JsonObject {
  Languages?: Language[];
  DisplayLanguageCode?: DisplayLanguageCode;
  NextToken?: string;
}

export interface ListParallelDataInput extends JsonObject {
  NextToken?: string;
  MaxResults?: number;
}
export interface ListParallelDataOutput extends JsonObject {
  ParallelDataPropertiesList?: ParallelDataProperties[];
  NextToken?: string;
}

export interface ListTagsForResourceInput extends JsonObject {
  ResourceArn: string;
}
export interface ListTagsForResourceOutput extends JsonObject {
  Tags?: Tag[];
}

export interface ListTerminologiesInput extends JsonObject {
  NextToken?: string;
  MaxResults?: number;
}
export interface ListTerminologiesOutput extends JsonObject {
  TerminologyPropertiesList?: TerminologyProperties[];
  NextToken?: string;
}

export interface ListTextTranslationJobsInput extends JsonObject {
  Filter?: TextTranslationJobFilter;
  NextToken?: string;
  MaxResults?: number;
}
export interface ListTextTranslationJobsOutput extends JsonObject {
  TextTranslationJobPropertiesList?: TextTranslationJobProperties[];
  NextToken?: string;
}

export interface StartTextTranslationJobInput extends JsonObject {
  InputDataConfig: InputDataConfig;
  OutputDataConfig: OutputDataConfig;
  DataAccessRoleArn: string;
  SourceLanguageCode: string;
  TargetLanguageCodes: string[];
  ClientToken: string;
  JobName?: string;
  TerminologyNames?: string[];
  ParallelDataNames?: string[];
  Settings?: TranslationSettings;
}
export interface StartTextTranslationJobOutput extends JsonObject {
  JobId?: string;
  JobStatus?: JobStatus;
}

export interface StopTextTranslationJobInput extends JsonObject {
  JobId: string;
}
export interface StopTextTranslationJobOutput extends JsonObject {
  JobId?: string;
  JobStatus?: JobStatus;
}

export interface TagResourceInput extends JsonObject {
  ResourceArn: string;
  Tags: Tag[];
}
export type TagResourceOutput = JsonObject;

export interface TranslateDocumentInput extends JsonObject {
  Document: Document;
  SourceLanguageCode: string;
  TargetLanguageCode: string;
  TerminologyNames?: string[];
  Settings?: TranslationSettings;
}
export interface TranslateDocumentOutput extends JsonObject {
  TranslatedDocument: TranslatedDocument;
  SourceLanguageCode: string;
  TargetLanguageCode: string;
  AppliedTerminologies?: AppliedTerminology[];
  AppliedSettings?: TranslationSettings;
}

export interface TranslateTextInput extends JsonObject {
  Text: string;
  SourceLanguageCode: string;
  TargetLanguageCode: string;
  TerminologyNames?: string[];
  Settings?: TranslationSettings;
}
export interface TranslateTextOutput extends JsonObject {
  TranslatedText: string;
  SourceLanguageCode: string;
  TargetLanguageCode: string;
  AppliedTerminologies?: AppliedTerminology[];
  AppliedSettings?: TranslationSettings;
}

export interface UntagResourceInput extends JsonObject {
  ResourceArn: string;
  TagKeys: string[];
}
export type UntagResourceOutput = JsonObject;

export interface UpdateParallelDataInput extends JsonObject {
  Name: string;
  ParallelDataConfig: ParallelDataConfig;
  ClientToken: string;
  Description?: string;
}
export interface UpdateParallelDataOutput extends JsonObject {
  Name?: string;
  Status?: ParallelDataStatus;
  LatestUpdateAttemptStatus?: ParallelDataStatus;
  LatestUpdateAttemptAt?: string;
}

/* -------------------------------------------------------------- endpoint manifest */

const TARGET_BASE = `/#${TARGET_HEADER}=${TARGET_PREFIX}`;

/** Operation ids in OpenAPI document order. */
export const OPERATION_IDS = [
  "CreateParallelData",
  "DeleteParallelData",
  "DeleteTerminology",
  "DescribeTextTranslationJob",
  "GetParallelData",
  "GetTerminology",
  "ImportTerminology",
  "ListLanguages",
  "ListParallelData",
  "ListTagsForResource",
  "ListTerminologies",
  "ListTextTranslationJobs",
  "StartTextTranslationJob",
  "StopTextTranslationJob",
  "TagResource",
  "TranslateDocument",
  "TranslateText",
  "UntagResource",
  "UpdateParallelData",
] as const;

/** An operation id supported by this SDK. */
export type TranslateOperation = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `${TARGET_BASE}${operationId}`,
  operationId,
}));

export type SdkEndpoint = EndpointSpec;

/** Returns the endpoint spec registered for `operationId`. */
export function endpointFor(operationId: TranslateOperation): EndpointSpec {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (found === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found;
}

/* ----------------------------------------------------------------- transport */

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
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: JsonObject;
  options?: RequestOptions;
}

/**
 * Client for the Amazon Translate API.
 *
 * Transport concerns (target header, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin wrapper.
 */
export class TranslateClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: TranslateClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? regionEndpoint(region)).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /**
   * Resolves a relative endpoint path against the configured base URL.
   * The `X-Amz-Target` fragment is never sent on the wire, so it is dropped.
   */
  buildUrl(path: string): string {
    const hashAt = path.indexOf("#");
    const withoutFragment = hashAt < 0 ? path : path.slice(0, hashAt);
    return resolveSameOrigin(this.baseUrl, withoutFragment.length === 0 ? "/" : withoutFragment);
  }

  private async invoke<T>(operationId: TranslateOperation, opts: InvokeOptions = {}): Promise<T> {
    const endpoint = endpointFor(operationId);
    let path = expandPath(endpoint.path, opts.pathParams ?? {});
    if (opts.query !== undefined) {
      path = appendQuery(path, opts.query);
    }
    const url = this.buildUrl(path);
    const target = targetFromPath(path);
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
        if (target.length > 0) {
          headers.set(TARGET_HEADER, target);
        }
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
        throw new TranslateApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof TranslateApiError) {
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

  /** Creates a parallel data resource from an S3 input file. */
  createParallelData(
    input: CreateParallelDataInput,
    options?: RequestOptions
  ): Promise<CreateParallelDataOutput> {
    return this.invoke("CreateParallelData", { body: input, options });
  }

  /** Deletes a parallel data resource. */
  deleteParallelData(
    input: DeleteParallelDataInput,
    options?: RequestOptions
  ): Promise<DeleteParallelDataOutput> {
    return this.invoke("DeleteParallelData", { body: input, options });
  }

  /** Deletes a custom terminology. */
  deleteTerminology(
    input: DeleteTerminologyInput,
    options?: RequestOptions
  ): Promise<DeleteTerminologyOutput> {
    return this.invoke("DeleteTerminology", { body: input, options });
  }

  /** Describes one asynchronous batch translation job. */
  describeTextTranslationJob(
    input: DescribeTextTranslationJobInput,
    options?: RequestOptions
  ): Promise<DescribeTextTranslationJobOutput> {
    return this.invoke("DescribeTextTranslationJob", { body: input, options });
  }

  /** Fetches a parallel data resource and its data locations. */
  getParallelData(
    input: GetParallelDataInput,
    options?: RequestOptions
  ): Promise<GetParallelDataOutput> {
    return this.invoke("GetParallelData", { body: input, options });
  }

  /** Retrieves a custom terminology. */
  getTerminology(
    input: GetTerminologyInput,
    options?: RequestOptions
  ): Promise<GetTerminologyOutput> {
    return this.invoke("GetTerminology", { body: input, options });
  }

  /** Creates or overwrites a custom terminology. */
  importTerminology(
    input: ImportTerminologyInput,
    options?: RequestOptions
  ): Promise<ImportTerminologyOutput> {
    return this.invoke("ImportTerminology", { body: input, options });
  }

  /** Lists the languages supported by Amazon Translate. */
  listLanguages(
    input: ListLanguagesInput = {},
    options?: RequestOptions
  ): Promise<ListLanguagesOutput> {
    return this.invoke("ListLanguages", {
      query: { MaxResults: input.MaxResults, NextToken: input.NextToken },
      body: input,
      options,
    });
  }

  /** Lists the parallel data resources in the account. */
  listParallelData(
    input: ListParallelDataInput = {},
    options?: RequestOptions
  ): Promise<ListParallelDataOutput> {
    return this.invoke("ListParallelData", {
      query: { MaxResults: input.MaxResults, NextToken: input.NextToken },
      body: input,
      options,
    });
  }

  /** Lists the tags attached to a resource. */
  listTagsForResource(
    input: ListTagsForResourceInput,
    options?: RequestOptions
  ): Promise<ListTagsForResourceOutput> {
    return this.invoke("ListTagsForResource", { body: input, options });
  }

  /** Lists the custom terminologies in the account. */
  listTerminologies(
    input: ListTerminologiesInput = {},
    options?: RequestOptions
  ): Promise<ListTerminologiesOutput> {
    return this.invoke("ListTerminologies", {
      query: { MaxResults: input.MaxResults, NextToken: input.NextToken },
      body: input,
      options,
    });
  }

  /** Lists the batch translation jobs submitted in the account. */
  listTextTranslationJobs(
    input: ListTextTranslationJobsInput = {},
    options?: RequestOptions
  ): Promise<ListTextTranslationJobsOutput> {
    return this.invoke("ListTextTranslationJobs", {
      query: { MaxResults: input.MaxResults, NextToken: input.NextToken },
      body: input,
      options,
    });
  }

  /** Starts an asynchronous batch translation job. */
  startTextTranslationJob(
    input: StartTextTranslationJobInput,
    options?: RequestOptions
  ): Promise<StartTextTranslationJobOutput> {
    return this.invoke("StartTextTranslationJob", { body: input, options });
  }

  /** Stops an asynchronous batch translation job in progress. */
  stopTextTranslationJob(
    input: StopTextTranslationJobInput,
    options?: RequestOptions
  ): Promise<StopTextTranslationJobOutput> {
    return this.invoke("StopTextTranslationJob", { body: input, options });
  }

  /** Associates tags with a resource. */
  tagResource(input: TagResourceInput, options?: RequestOptions): Promise<TagResourceOutput> {
    return this.invoke("TagResource", { body: input, options });
  }

  /** Translates one document from the source to the target language. */
  translateDocument(
    input: TranslateDocumentInput,
    options?: RequestOptions
  ): Promise<TranslateDocumentOutput> {
    return this.invoke("TranslateDocument", { body: input, options });
  }

  /** Translates text from the source to the target language. */
  translateText(
    input: TranslateTextInput,
    options?: RequestOptions
  ): Promise<TranslateTextOutput> {
    return this.invoke("TranslateText", { body: input, options });
  }

  /** Removes tags from a resource. */
  untagResource(
    input: UntagResourceInput,
    options?: RequestOptions
  ): Promise<UntagResourceOutput> {
    return this.invoke("UntagResource", { body: input, options });
  }

  /** Updates a parallel data resource with a new S3 input file. */
  updateParallelData(
    input: UpdateParallelDataInput,
    options?: RequestOptions
  ): Promise<UpdateParallelDataOutput> {
    return this.invoke("UpdateParallelData", { body: input, options });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: TranslateClientConfig = {}): TranslateClient {
  return new TranslateClient(config);
}
