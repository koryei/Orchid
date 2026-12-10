/**
 * Zero-dependency TypeScript SDK for the Google Cloud Natural Language API (v1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://language.googleapis.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A loose JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** One OpenAPI operation exposed by the SDK manifest. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Cloud Natural Language OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/v1/documents:analyzeEntities",
    operationId: "language.documents.analyzeEntities",
  },
  {
    method: "POST",
    path: "/v1/documents:analyzeEntitySentiment",
    operationId: "language.documents.analyzeEntitySentiment",
  },
  {
    method: "POST",
    path: "/v1/documents:analyzeSentiment",
    operationId: "language.documents.analyzeSentiment",
  },
  {
    method: "POST",
    path: "/v1/documents:analyzeSyntax",
    operationId: "language.documents.analyzeSyntax",
  },
  {
    method: "POST",
    path: "/v1/documents:annotateText",
    operationId: "language.documents.annotateText",
  },
  {
    method: "POST",
    path: "/v1/documents:classifyText",
    operationId: "language.documents.classifyText",
  },
  {
    method: "POST",
    path: "/v1/documents:moderateText",
    operationId: "language.documents.moderateText",
  },
];

/** Document type accepted by the API. */
export type DocumentType = "TYPE_UNSPECIFIED" | "PLAIN_TEXT" | "HTML";

/** Encoding used by the API when computing offsets. */
export type EncodingType = "NONE" | "UTF8" | "UTF16" | "UTF32";

/** Input document. */
export interface Document {
  content?: string;
  gcsContentUri?: string;
  language?: string;
  type?: DocumentType;
}

/** Sentiment of a document, sentence, entity or mention. */
export interface Sentiment {
  magnitude?: number;
  score?: number;
}

/** Text span inside the input document. */
export interface TextSpan {
  beginOffset?: number;
  content?: string;
}

/** Entity mention inside the input document. */
export interface EntityMention {
  sentiment?: Sentiment;
  text?: TextSpan;
  type?: string;
}

/** Named entity recognized in the input document. */
export interface Entity {
  mentions?: EntityMention[];
  metadata?: Record<string, string>;
  name?: string;
  salience?: number;
  sentiment?: Sentiment;
  type?: string;
}

/** Sentence of the input document. */
export interface Sentence {
  sentiment?: Sentiment;
  text?: TextSpan;
}

/** Token of the input document. */
export interface Token {
  lemma?: string;
  text?: TextSpan;
}

/** Category returned by the text classifier or moderator. */
export interface ClassificationCategory {
  confidence?: number;
  name?: string;
}

/** Options for the classification model. */
export interface ClassificationModelOptions {
  v1Model?: Record<string, unknown>;
  v2Model?: { contentCategoriesVersion?: string };
}

/** Features enabled for `documents:annotateText`. */
export interface AnnotateTextFeatures {
  classificationModelOptions?: ClassificationModelOptions;
  classifyText?: boolean;
  extractDocumentSentiment?: boolean;
  extractEntities?: boolean;
  extractEntitySentiment?: boolean;
  extractSyntax?: boolean;
  moderateText?: boolean;
}

/** Request body of `documents:analyzeEntities`. */
export interface AnalyzeEntitiesRequest {
  document?: Document;
  encodingType?: EncodingType;
}

/** Request body of `documents:analyzeEntitySentiment`. */
export interface AnalyzeEntitySentimentRequest {
  document?: Document;
  encodingType?: EncodingType;
}

/** Request body of `documents:analyzeSentiment`. */
export interface AnalyzeSentimentRequest {
  document?: Document;
  encodingType?: EncodingType;
}

/** Request body of `documents:analyzeSyntax`. */
export interface AnalyzeSyntaxRequest {
  document?: Document;
  encodingType?: EncodingType;
}

/** Request body of `documents:annotateText`. */
export interface AnnotateTextRequest {
  document?: Document;
  encodingType?: EncodingType;
  features?: AnnotateTextFeatures;
}

/** Request body of `documents:classifyText`. */
export interface ClassifyTextRequest {
  classificationModelOptions?: ClassificationModelOptions;
  document?: Document;
}

/** Request body of `documents:moderateText`. */
export interface ModerateTextRequest {
  document?: Document;
}

/** Response body of `documents:analyzeEntities`. */
export interface AnalyzeEntitiesResponse {
  entities?: Entity[];
  language?: string;
}

/** Response body of `documents:analyzeEntitySentiment`. */
export interface AnalyzeEntitySentimentResponse {
  entities?: Entity[];
  language?: string;
}

/** Response body of `documents:analyzeSentiment`. */
export interface AnalyzeSentimentResponse {
  documentSentiment?: Sentiment;
  language?: string;
  sentences?: Sentence[];
}

/** Response body of `documents:analyzeSyntax`. */
export interface AnalyzeSyntaxResponse {
  language?: string;
  sentences?: Sentence[];
  tokens?: Token[];
}

/** Response body of `documents:annotateText`. */
export interface AnnotateTextResponse {
  categories?: ClassificationCategory[];
  documentSentiment?: Sentiment;
  entities?: Entity[];
  language?: string;
  moderationCategories?: ClassificationCategory[];
  sentences?: Sentence[];
  tokens?: Token[];
}

/** Response body of `documents:classifyText`. */
export interface ClassifyTextResponse {
  categories?: ClassificationCategory[];
}

/** Response body of `documents:moderateText`. */
export interface ModerateTextResponse {
  moderationCategories?: ClassificationCategory[];
}

/** Query parameters shared by every operation of the API. */
export interface CommonQuery {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  query?: CommonQuery;
  signal?: AbortSignal;
}

/** Constructor options for {@link LanguageClient}. */
export interface ClientOptions {
  baseUrl?: string;
  accessToken?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const CRLF = /[\r\n\u0000]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Cloud Natural Language API.
 *
 * @example
 * const client = new LanguageClient({ accessToken });
 * const result = await client.analyzeEntities({ document: { content: "Hello", type: "PLAIN_TEXT" } });
 */
export class LanguageClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Look up the manifest entry for an operation id. */
  endpoint(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Query parameters applied when the caller passes none: `key` from the API key. */
  defaultQuery(): CommonQuery {
    return this.apiKey === undefined ? {} : { key: this.apiKey };
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: CommonQuery): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries({ ...this.defaultQuery(), ...(query ?? {}) })) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Execute any operation of the API by id. */
  async call<T = JsonObject>(
    operationId: string,
    params: { body?: unknown; query?: CommonQuery; signal?: AbortSignal } = {}
  ): Promise<T> {
    const endpoint = this.endpoint(operationId);
    const url = this.buildUrl(endpoint.path, params.query);
    return this.send<T>(endpoint.method, url, params.body, params.signal);
  }

  /** `POST /v1/documents:analyzeEntities` (`language.documents.analyzeEntities`). */
  analyzeEntities(
    body: AnalyzeEntitiesRequest,
    options: RequestOptions = {}
  ): Promise<AnalyzeEntitiesResponse> {
    return this.call<AnalyzeEntitiesResponse>("language.documents.analyzeEntities", {
      body,
      query: options.query,
      signal: options.signal,
    });
  }

  /** `POST /v1/documents:analyzeEntitySentiment` (`language.documents.analyzeEntitySentiment`). */
  analyzeEntitySentiment(
    body: AnalyzeEntitySentimentRequest,
    options: RequestOptions = {}
  ): Promise<AnalyzeEntitySentimentResponse> {
    return this.call<AnalyzeEntitySentimentResponse>("language.documents.analyzeEntitySentiment", {
      body,
      query: options.query,
      signal: options.signal,
    });
  }

  /** `POST /v1/documents:analyzeSentiment` (`language.documents.analyzeSentiment`). */
  analyzeSentiment(
    body: AnalyzeSentimentRequest,
    options: RequestOptions = {}
  ): Promise<AnalyzeSentimentResponse> {
    return this.call<AnalyzeSentimentResponse>("language.documents.analyzeSentiment", {
      body,
      query: options.query,
      signal: options.signal,
    });
  }

  /** `POST /v1/documents:analyzeSyntax` (`language.documents.analyzeSyntax`). */
  analyzeSyntax(
    body: AnalyzeSyntaxRequest,
    options: RequestOptions = {}
  ): Promise<AnalyzeSyntaxResponse> {
    return this.call<AnalyzeSyntaxResponse>("language.documents.analyzeSyntax", {
      body,
      query: options.query,
      signal: options.signal,
    });
  }

  /** `POST /v1/documents:annotateText` (`language.documents.annotateText`). */
  annotateText(
    body: AnnotateTextRequest,
    options: RequestOptions = {}
  ): Promise<AnnotateTextResponse> {
    return this.call<AnnotateTextResponse>("language.documents.annotateText", {
      body,
      query: options.query,
      signal: options.signal,
    });
  }

  /** `POST /v1/documents:classifyText` (`language.documents.classifyText`). */
  classifyText(
    body: ClassifyTextRequest,
    options: RequestOptions = {}
  ): Promise<ClassifyTextResponse> {
    return this.call<ClassifyTextResponse>("language.documents.classifyText", {
      body,
      query: options.query,
      signal: options.signal,
    });
  }

  /** `POST /v1/documents:moderateText` (`language.documents.moderateText`). */
  moderateText(
    body: ModerateTextRequest,
    options: RequestOptions = {}
  ): Promise<ModerateTextResponse> {
    return this.call<ModerateTextResponse>("language.documents.moderateText", {
      body,
      query: options.query,
      signal: options.signal,
    });
  }

  private async send<T>(method: string, url: URL, body: unknown, signal?: AbortSignal): Promise<T> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new LanguageClient(options)`. */
export function createClient(options: ClientOptions = {}): LanguageClient {
  return new LanguageClient(options);
}
