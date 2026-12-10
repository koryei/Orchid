/**
 * Zero-dependency TypeScript SDK for the Cloud Natural Language API (v2).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A loose JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** Encoding used by the API when computing text offsets. */
export type EncodingType = "NONE" | "UTF8" | "UTF16" | "UTF32";

/** Document type discriminator. */
export type DocumentType = "TYPE_UNSPECIFIED" | "PLAIN_TEXT" | "HTML";

/** Represents the input to API methods. */
export interface Document {
  /** The content of the input in string format. */
  content?: string;
  /** The Google Cloud Storage URI where the file content is located. */
  gcsContentUri?: string;
  /** Optional language of the document (BCP-47 or ISO code). */
  languageCode?: string;
  /** Required document type. */
  type?: DocumentType;
}

/** Represents a text span in the input document. */
export interface TextSpan {
  beginOffset?: number;
  content?: string;
}

/** Represents the feeling associated with text or entities. */
export interface Sentiment {
  magnitude?: number;
  score?: number;
}

/** Represents a sentence in the input document. */
export interface Sentence {
  sentiment?: Sentiment;
  text?: TextSpan;
}

/** Represents a mention for an entity in the text. */
export interface EntityMention {
  probability?: number;
  sentiment?: Sentiment;
  text?: TextSpan;
  type?: "TYPE_UNKNOWN" | "PROPER" | "COMMON";
}

/** Represents a phrase in the text that is a known entity. */
export interface Entity {
  mentions?: EntityMention[];
  metadata?: Record<string, string>;
  name?: string;
  sentiment?: Sentiment;
  type?: string;
}

/** Represents a category returned from the text classifier. */
export interface ClassificationCategory {
  confidence?: number;
  name?: string;
}

/** The entity analysis request message. */
export interface AnalyzeEntitiesRequest {
  document?: Document;
  encodingType?: EncodingType;
}

/** The entity analysis response message. */
export interface AnalyzeEntitiesResponse {
  entities?: Entity[];
  languageCode?: string;
  languageSupported?: boolean;
}

/** The sentiment analysis request message. */
export interface AnalyzeSentimentRequest {
  document?: Document;
  encodingType?: EncodingType;
}

/** The sentiment analysis response message. */
export interface AnalyzeSentimentResponse {
  documentSentiment?: Sentiment;
  languageCode?: string;
  languageSupported?: boolean;
  sentences?: Sentence[];
}

/** All available annotate-text features. */
export interface AnnotateTextRequestFeatures {
  classifyText?: boolean;
  extractDocumentSentiment?: boolean;
  extractEntities?: boolean;
  moderateText?: boolean;
}

/** The text annotation request message. */
export interface AnnotateTextRequest {
  document?: Document;
  encodingType?: EncodingType;
  features?: AnnotateTextRequestFeatures;
}

/** The text annotation response message. */
export interface AnnotateTextResponse {
  categories?: ClassificationCategory[];
  documentSentiment?: Sentiment;
  entities?: Entity[];
  languageCode?: string;
  languageSupported?: boolean;
  moderationCategories?: ClassificationCategory[];
  sentences?: Sentence[];
}

/** The document classification request message. */
export interface ClassifyTextRequest {
  document?: Document;
}

/** The document classification response message. */
export interface ClassifyTextResponse {
  categories?: ClassificationCategory[];
  languageCode?: string;
  languageSupported?: boolean;
}

/** The document moderation request message. */
export interface ModerateTextRequest {
  document?: Document;
}

/** The document moderation response message. */
export interface ModerateTextResponse {
  languageCode?: string;
  languageSupported?: boolean;
  moderationCategories?: ClassificationCategory[];
}

/** Query parameters shared by every operation of this API. */
export interface CommonQuery {
  ["$.xgafv"]?: "1" | "2";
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

/** Constructor options for {@link LanguageClient}. */
export interface ClientOptions {
  /** API root; defaults to `https://language.googleapis.com`. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  /** Query parameters appended to the request URL. */
  query?: Record<string, QueryValue>;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/v2/documents:analyzeEntities",
    operationId: "language.documents.analyzeEntities",
  },
  {
    method: "POST",
    path: "/v2/documents:analyzeSentiment",
    operationId: "language.documents.analyzeSentiment",
  },
  {
    method: "POST",
    path: "/v2/documents:annotateText",
    operationId: "language.documents.annotateText",
  },
  {
    method: "POST",
    path: "/v2/documents:classifyText",
    operationId: "language.documents.classifyText",
  },
  {
    method: "POST",
    path: "/v2/documents:moderateText",
    operationId: "language.documents.moderateText",
  },
];

const DEFAULT_BASE_URL = "https://language.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const UNSAFE_PATH = /(\.\.|[/\\]|%2e|%2f|[\u0000-\u001f\u007f])/i;
const CRLF = /[\r\n\u0000]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (UNSAFE_PATH.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Cloud Natural Language API (v2).
 *
 * @example
 * const client = new LanguageClient({ accessToken });
 * const result = await client.analyzeSentiment({ document: { content: "hi", type: "PLAIN_TEXT" } });
 */
export class LanguageClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Look up the manifest entry for an operation id. */
  endpoint(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Execute any operation of the API by id. */
  async call<T = JsonObject>(
    operationId: string,
    params: { body?: unknown; query?: Record<string, QueryValue>; signal?: AbortSignal } = {}
  ): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(endpoint.method, endpoint.path, {}, {
      query: params.query,
      signal: params.signal,
    }, params.body);
  }

  /** `POST /v2/documents:analyzeEntities` (`language.documents.analyzeEntities`). */
  analyzeEntities(
    body: AnalyzeEntitiesRequest,
    options: RequestOptions & { query?: CommonQuery } = {}
  ): Promise<AnalyzeEntitiesResponse> {
    return this.request("POST", "/v2/documents:analyzeEntities", {}, options, body);
  }

  /** `POST /v2/documents:analyzeSentiment` (`language.documents.analyzeSentiment`). */
  analyzeSentiment(
    body: AnalyzeSentimentRequest,
    options: RequestOptions & { query?: CommonQuery } = {}
  ): Promise<AnalyzeSentimentResponse> {
    return this.request("POST", "/v2/documents:analyzeSentiment", {}, options, body);
  }

  /** `POST /v2/documents:annotateText` (`language.documents.annotateText`). */
  annotateText(
    body: AnnotateTextRequest,
    options: RequestOptions & { query?: CommonQuery } = {}
  ): Promise<AnnotateTextResponse> {
    return this.request("POST", "/v2/documents:annotateText", {}, options, body);
  }

  /** `POST /v2/documents:classifyText` (`language.documents.classifyText`). */
  classifyText(
    body: ClassifyTextRequest,
    options: RequestOptions & { query?: CommonQuery } = {}
  ): Promise<ClassifyTextResponse> {
    return this.request("POST", "/v2/documents:classifyText", {}, options, body);
  }

  /** `POST /v2/documents:moderateText` (`language.documents.moderateText`). */
  moderateText(
    body: ModerateTextRequest,
    options: RequestOptions & { query?: CommonQuery } = {}
  ): Promise<ModerateTextResponse> {
    return this.request("POST", "/v2/documents:moderateText", {}, options, body);
  }

  /** Low-level request helper used by every typed method. */
  async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue> = {},
    options: RequestOptions = {},
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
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
