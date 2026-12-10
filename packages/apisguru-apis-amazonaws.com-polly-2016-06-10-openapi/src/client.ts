/**
 * Zero-dependency TypeScript SDK for Amazon Polly (2016-06-10).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Polly speaks the AWS JSON protocol behind SigV4-signed REST endpoints, so
 * every operation maps 1:1 to a `(method, path)` pair of the OpenAPI document
 * at `specs/valid/apisguru-apis-amazonaws.com-polly-2016-06-10-openapi.json`.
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

/** Configuration for {@link PollyClient}. */
export interface PollyClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response from Polly. */
export class PollyApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "PollyApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const JSON_CONTENT_TYPE = "application/x-amz-json-1.1";
export const SERVICE_NAME = "polly";

/** Builds the regional Polly endpoint URL. */
export function regionEndpoint(region: string = DEFAULT_REGION): string {
  return `https://polly.${region}.amazonaws.com`;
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

/** Engines supported by Polly when synthesizing speech. */
export type Engine = "standard" | "neural";

/** Output encodings accepted by the synthesis operations. */
export type OutputFormat = "json" | "mp3" | "ogg_vorbis" | "pcm";

/** Text types accepted by the synthesis operations. */
export type TextType = "ssml" | "text";

/** Speech mark kinds returned when `OutputFormat` is `json`. */
export type SpeechMarkType = "sentence" | "ssml" | "viseme" | "word";

/** Status of an asynchronous speech synthesis task. */
export type TaskStatus = "scheduled" | "inProgress" | "completed" | "failed";

/** Gender of a voice. */
export type Gender = "Female" | "Male";

/** Description of a Polly voice. */
export interface Voice extends JsonObject {
  Gender?: Gender;
  Id?: string;
  LanguageCode?: string;
  LanguageName?: string;
  Name?: string;
  AdditionalLanguageCodes?: string[];
  SupportedEngines?: Engine[];
}

/** Metadata describing a stored pronunciation lexicon. */
export interface LexiconAttributes extends JsonObject {
  Alphabet?: string;
  LanguageCode?: string;
  LastModified?: number;
  LexiconArn?: string;
  LexemesCount?: number;
  Size?: number;
}

/** A lexicon name plus its metadata. */
export interface LexiconDescription extends JsonObject {
  Name?: string;
  Attributes?: LexiconAttributes;
}

/** Lexicon name and its PLS content. */
export interface Lexicon extends JsonObject {
  Content?: string;
  Name?: string;
}

/** An asynchronous speech synthesis task. */
export interface SynthesisTask extends JsonObject {
  Engine?: Engine;
  TaskId?: string;
  TaskStatus?: TaskStatus;
  TaskStatusReason?: string;
  OutputUri?: string;
  CreationTime?: string;
  RequestCharacters?: number;
  SnsTopicArn?: string;
  LexiconNames?: string[];
  OutputFormat?: OutputFormat;
  SampleRate?: string;
  SpeechMarkTypes?: SpeechMarkType[];
  TextType?: TextType;
  VoiceId?: string;
  LanguageCode?: string;
}

export interface DeleteLexiconInput extends JsonObject {
  LexiconName: string;
}
export type DeleteLexiconOutput = JsonObject;

export interface GetLexiconInput extends JsonObject {
  LexiconName: string;
}
export interface GetLexiconOutput extends JsonObject {
  Lexicon?: Lexicon;
  LexiconAttributes?: LexiconAttributes;
}

export interface PutLexiconInput extends JsonObject {
  LexiconName: string;
  Content: string;
}
export type PutLexiconOutput = JsonObject;

export interface DescribeVoicesInput extends JsonObject {
  Engine?: Engine;
  LanguageCode?: string;
  IncludeAdditionalLanguageCodes?: boolean;
  NextToken?: string;
}
export interface DescribeVoicesOutput extends JsonObject {
  Voices?: Voice[];
  NextToken?: string;
}

export interface GetSpeechSynthesisTaskInput extends JsonObject {
  TaskId: string;
}
export interface GetSpeechSynthesisTaskOutput extends JsonObject {
  SynthesisTask?: SynthesisTask;
}

export interface ListLexiconsInput extends JsonObject {
  NextToken?: string;
}
export interface ListLexiconsOutput extends JsonObject {
  Lexicons?: LexiconDescription[];
  NextToken?: string;
}

export interface ListSpeechSynthesisTasksInput extends JsonObject {
  MaxResults?: number;
  NextToken?: string;
  Status?: TaskStatus;
}
export interface ListSpeechSynthesisTasksOutput extends JsonObject {
  NextToken?: string;
  SynthesisTasks?: SynthesisTask[];
}

export interface StartSpeechSynthesisTaskInput extends JsonObject {
  Engine?: Engine;
  LanguageCode?: string;
  LexiconNames?: string[];
  OutputFormat: OutputFormat;
  OutputS3BucketName: string;
  OutputS3KeyPrefix?: string;
  SampleRate?: string;
  SnsTopicArn?: string;
  SpeechMarkTypes?: SpeechMarkType[];
  Text: string;
  TextType?: TextType;
  VoiceId: string;
}
export interface StartSpeechSynthesisTaskOutput extends JsonObject {
  SynthesisTask?: SynthesisTask;
}

export interface SynthesizeSpeechInput extends JsonObject {
  Engine?: Engine;
  LanguageCode?: string;
  LexiconNames?: string[];
  OutputFormat: OutputFormat;
  SampleRate?: string;
  SpeechMarkTypes?: SpeechMarkType[];
  Text: string;
  TextType?: TextType;
  VoiceId: string;
}
export interface SynthesizeSpeechOutput extends JsonObject {
  AudioStream?: string;
  ContentType?: string;
  RequestCharacters?: number;
}

/** Operation ids in OpenAPI document order. */
export const OPERATION_IDS = [
  "DeleteLexicon",
  "GetLexicon",
  "PutLexicon",
  "DescribeVoices",
  "GetSpeechSynthesisTask",
  "ListLexicons",
  "ListSpeechSynthesisTasks",
  "StartSpeechSynthesisTask",
  "SynthesizeSpeech",
] as const;

/** An operation id supported by this SDK. */
export type PollyOperation = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = [
  { method: "DELETE", path: "/v1/lexicons/{LexiconName}", operationId: "DeleteLexicon" },
  { method: "GET", path: "/v1/lexicons/{LexiconName}", operationId: "GetLexicon" },
  { method: "PUT", path: "/v1/lexicons/{LexiconName}", operationId: "PutLexicon" },
  { method: "GET", path: "/v1/voices", operationId: "DescribeVoices" },
  { method: "GET", path: "/v1/synthesisTasks/{TaskId}", operationId: "GetSpeechSynthesisTask" },
  { method: "GET", path: "/v1/lexicons", operationId: "ListLexicons" },
  { method: "GET", path: "/v1/synthesisTasks", operationId: "ListSpeechSynthesisTasks" },
  { method: "POST", path: "/v1/synthesisTasks", operationId: "StartSpeechSynthesisTask" },
  { method: "POST", path: "/v1/speech", operationId: "SynthesizeSpeech" },
];

export type SdkEndpoint = EndpointSpec;

/** Returns the endpoint spec registered for `operationId`. */
export function endpointFor(operationId: PollyOperation): EndpointSpec {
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
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: JsonObject;
  options?: RequestOptions;
}

/**
 * Client for the Amazon Polly API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class PollyClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: PollyClientConfig = {}) {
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

  private async invoke<T>(
    operationId: PollyOperation,
    opts: InvokeOptions = {}
  ): Promise<T> {
    const endpoint = endpointFor(operationId);
    let path = expandPath(endpoint.path, opts.pathParams ?? {});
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
        throw new PollyApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof PollyApiError) {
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

  /** Deletes the specified pronunciation lexicon. */
  deleteLexicon(
    input: DeleteLexiconInput,
    options?: RequestOptions
  ): Promise<DeleteLexiconOutput> {
    return this.invoke("DeleteLexicon", {
      pathParams: { LexiconName: input.LexiconName },
      options,
    });
  }

  /** Returns the content of the specified pronunciation lexicon. */
  getLexicon(input: GetLexiconInput, options?: RequestOptions): Promise<GetLexiconOutput> {
    return this.invoke("GetLexicon", {
      pathParams: { LexiconName: input.LexiconName },
      options,
    });
  }

  /** Stores a pronunciation lexicon, overwriting an existing one. */
  putLexicon(input: PutLexiconInput, options?: RequestOptions): Promise<PutLexiconOutput> {
    return this.invoke("PutLexicon", {
      pathParams: { LexiconName: input.LexiconName },
      body: { Content: input.Content },
      options,
    });
  }

  /** Returns the voices available for speech synthesis. */
  describeVoices(
    input: DescribeVoicesInput = {},
    options?: RequestOptions
  ): Promise<DescribeVoicesOutput> {
    return this.invoke("DescribeVoices", {
      query: {
        Engine: input.Engine,
        LanguageCode: input.LanguageCode,
        IncludeAdditionalLanguageCodes: input.IncludeAdditionalLanguageCodes,
        NextToken: input.NextToken,
      },
      options,
    });
  }

  /** Retrieves a specific speech synthesis task by its identifier. */
  getSpeechSynthesisTask(
    input: GetSpeechSynthesisTaskInput,
    options?: RequestOptions
  ): Promise<GetSpeechSynthesisTaskOutput> {
    return this.invoke("GetSpeechSynthesisTask", {
      pathParams: { TaskId: input.TaskId },
      options,
    });
  }

  /** Returns the pronunciation lexicons stored in the region. */
  listLexicons(
    input: ListLexiconsInput = {},
    options?: RequestOptions
  ): Promise<ListLexiconsOutput> {
    return this.invoke("ListLexicons", {
      query: { NextToken: input.NextToken },
      options,
    });
  }

  /** Returns the speech synthesis tasks ordered by creation date. */
  listSpeechSynthesisTasks(
    input: ListSpeechSynthesisTasksInput = {},
    options?: RequestOptions
  ): Promise<ListSpeechSynthesisTasksOutput> {
    return this.invoke("ListSpeechSynthesisTasks", {
      query: {
        MaxResults: input.MaxResults,
        NextToken: input.NextToken,
        Status: input.Status,
      },
      options,
    });
  }

  /** Starts an asynchronous speech synthesis task writing to S3. */
  startSpeechSynthesisTask(
    input: StartSpeechSynthesisTaskInput,
    options?: RequestOptions
  ): Promise<StartSpeechSynthesisTaskOutput> {
    return this.invoke("StartSpeechSynthesisTask", { body: input, options });
  }

  /** Synthesizes UTF-8 plain text or SSML into a stream of bytes. */
  synthesizeSpeech(
    input: SynthesizeSpeechInput,
    options?: RequestOptions
  ): Promise<SynthesizeSpeechOutput> {
    return this.invoke("SynthesizeSpeech", { body: input, options });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: PollyClientConfig = {}): PollyClient {
  return new PollyClient(config);
}
