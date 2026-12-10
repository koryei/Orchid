/**
 * Zero-dependency TypeScript SDK for the Google Cloud Natural Language API (v1beta2).
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`), so the same
 * code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Encoding used by the API when computing text offsets. */
export type EncodingType = "NONE" | "UTF8" | "UTF16" | "UTF32";

export type DocumentType = "TYPE_UNSPECIFIED" | "PLAIN_TEXT" | "HTML";

export type BoilerplateHandling =
  | "BOILERPLATE_HANDLING_UNSPECIFIED"
  | "SKIP_BOILERPLATE"
  | "KEEP_BOILERPLATE";

export type EntityType =
  | "UNKNOWN"
  | "PERSON"
  | "LOCATION"
  | "ORGANIZATION"
  | "EVENT"
  | "WORK_OF_ART"
  | "CONSUMER_GOOD"
  | "OTHER"
  | "PHONE_NUMBER"
  | "ADDRESS"
  | "DATE"
  | "NUMBER"
  | "PRICE";

export type EntityMentionType = "TYPE_UNKNOWN" | "PROPER" | "COMMON";

export type ContentCategoriesVersion =
  | "CONTENT_CATEGORIES_VERSION_UNSPECIFIED"
  | "V1"
  | "V2";

export interface Document {
  readonly type?: DocumentType;
  readonly content?: string;
  readonly gcsContentUri?: string;
  readonly language?: string;
  readonly referenceWebUri?: string;
  readonly boilerplateHandling?: BoilerplateHandling;
}

export interface Sentiment {
  readonly magnitude?: number;
  readonly score?: number;
}

export interface TextSpan {
  readonly content?: string;
  readonly beginOffset?: number;
}

export interface EntityMention {
  readonly text?: TextSpan;
  readonly type?: EntityMentionType;
  readonly sentiment?: Sentiment;
}

export interface Entity {
  readonly name?: string;
  readonly type?: EntityType;
  readonly metadata?: { readonly [key: string]: string };
  readonly salience?: number;
  readonly mentions?: readonly EntityMention[];
  readonly sentiment?: Sentiment;
}

export interface Sentence {
  readonly text?: TextSpan;
  readonly sentiment?: Sentiment;
}

export type DependencyLabel =
  | "UNKNOWN"
  | "ROOT"
  | "NSUBJ"
  | "DOBJ"
  | "IOBJ"
  | "AMOD"
  | "ADVMOD"
  | "AUX"
  | "CONJ"
  | "DET"
  | "PREP"
  | "PUNCT"
  | "XCOMP";

export interface DependencyEdge {
  readonly headTokenIndex?: number;
  readonly label?: string;
}

export interface PartOfSpeech {
  readonly tag?: string;
  readonly aspect?: string;
  readonly case?: string;
  readonly form?: string;
  readonly gender?: string;
  readonly mood?: string;
  readonly number?: string;
  readonly person?: string;
  readonly proper?: string;
  readonly reciprocity?: string;
  readonly tense?: string;
  readonly voice?: string;
}

export interface Token {
  readonly text?: TextSpan;
  readonly partOfSpeech?: PartOfSpeech;
  readonly dependencyEdge?: DependencyEdge;
  readonly lemma?: string;
}

export interface ClassificationCategory {
  readonly name?: string;
  readonly confidence?: number;
}

export interface ClassificationModelOptionsV1Model {
  readonly [key: string]: never;
}

export interface ClassificationModelOptionsV2Model {
  readonly contentCategoriesVersion?: ContentCategoriesVersion;
}

export interface ClassificationModelOptions {
  readonly v1Model?: ClassificationModelOptionsV1Model;
  readonly v2Model?: ClassificationModelOptionsV2Model;
}

export interface AnalyzeEntitiesRequest {
  readonly document: Document;
  readonly encodingType?: EncodingType;
}

export interface AnalyzeEntitySentimentRequest {
  readonly document: Document;
  readonly encodingType?: EncodingType;
}

export interface AnalyzeSentimentRequest {
  readonly document: Document;
  readonly encodingType?: EncodingType;
}

export interface AnalyzeSyntaxRequest {
  readonly document: Document;
  readonly encodingType?: EncodingType;
}

export interface ClassifyTextRequest {
  readonly document: Document;
  readonly classificationModelOptions?: ClassificationModelOptions;
}

export interface ModerateTextRequest {
  readonly document: Document;
}

export interface AnnotateTextRequestFeatures {
  readonly extractSyntax?: boolean;
  readonly extractEntities?: boolean;
  readonly extractDocumentSentiment?: boolean;
  readonly extractEntitySentiment?: boolean;
  readonly classifyText?: boolean;
  readonly moderateText?: boolean;
  readonly classificationModelOptions?: ClassificationModelOptions;
}

export interface AnnotateTextRequest {
  readonly document: Document;
  readonly features: AnnotateTextRequestFeatures;
  readonly encodingType?: EncodingType;
}

export interface AnalyzeEntitiesResponse {
  readonly entities?: readonly Entity[];
  readonly language?: string;
}

export interface AnalyzeEntitySentimentResponse {
  readonly entities?: readonly Entity[];
  readonly language?: string;
}

export interface AnalyzeSentimentResponse {
  readonly documentSentiment?: Sentiment;
  readonly language?: string;
  readonly sentences?: readonly Sentence[];
}

export interface AnalyzeSyntaxResponse {
  readonly sentences?: readonly Sentence[];
  readonly tokens?: readonly Token[];
  readonly language?: string;
}

export interface ClassifyTextResponse {
  readonly categories?: readonly ClassificationCategory[];
}

export interface ModerateTextResponse {
  readonly moderationCategories?: readonly ClassificationCategory[];
}

export interface AnnotateTextResponse {
  readonly sentences?: readonly Sentence[];
  readonly tokens?: readonly Token[];
  readonly entities?: readonly Entity[];
  readonly documentSentiment?: Sentiment;
  readonly language?: string;
  readonly categories?: readonly ClassificationCategory[];
  readonly moderationCategories?: readonly ClassificationCategory[];
}

export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly { readonly [key: string]: unknown }[];
}

/** Common Google API system query parameters accepted by every method. */
export interface SystemParams {
  readonly "$.xgafv"?: "1" | "2";
  readonly access_token?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauth_token?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly upload_protocol?: string;
  readonly uploadType?: string;
}

export type QueryValue = string | number | boolean | undefined | null;

export interface RequestOptions {
  readonly query?: SystemParams;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly token?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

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

export const DEFAULT_BASE_URL = "https://language.googleapis.com";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function appendQuery(url: URL, query?: SystemParams): void {
  if (!query) return;
  const entries: [string, QueryValue][] = [
    ["$.xgafv", query["$.xgafv"]],
    ["access_token", query.access_token],
    ["alt", query.alt],
    ["callback", query.callback],
    ["fields", query.fields],
    ["key", query.key],
    ["oauth_token", query.oauth_token],
    ["prettyPrint", query.prettyPrint],
    ["quotaUser", query.quotaUser],
    ["upload_protocol", query.upload_protocol],
    ["uploadType", query.uploadType],
  ];
  for (const [key, value] of entries) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }
}

/**
 * Resolves a relative API path against a base URL, refusing any input that would
 * escape the configured origin (SSRF / path traversal protection).
 */
export function buildUrl(baseUrl: string, path: string, query?: SystemParams): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (path.includes("..") || path.includes("\\") || UNSAFE_CHARS.test(path)) {
    throw new Error(`Unsafe path: ${path}`);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  appendQuery(url, query);
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1beta2/documents:analyzeEntities", operationId: "language.documents.analyzeEntities" },
  {
    method: "POST",
    path: "/v1beta2/documents:analyzeEntitySentiment",
    operationId: "language.documents.analyzeEntitySentiment",
  },
  { method: "POST", path: "/v1beta2/documents:analyzeSentiment", operationId: "language.documents.analyzeSentiment" },
  { method: "POST", path: "/v1beta2/documents:analyzeSyntax", operationId: "language.documents.analyzeSyntax" },
  { method: "POST", path: "/v1beta2/documents:annotateText", operationId: "language.documents.annotateText" },
  { method: "POST", path: "/v1beta2/documents:classifyText", operationId: "language.documents.classifyText" },
  { method: "POST", path: "/v1beta2/documents:moderateText", operationId: "language.documents.moderateText" },
];

export class LanguageClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.apiKey) headers["X-Goog-Api-Key"] = assertSafeHeader("X-Goog-Api-Key", config.apiKey);
    if (config.token) headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.token)}`;
    this.defaultHeaders = headers;
  }

  private async request<T>(path: string, body: unknown, options?: RequestOptions): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      headers.set("Content-Type", "application/json");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), {
          method: "POST",
          headers,
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) return parseBody(text) as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `Natural Language request failed with status ${response.status}`,
          response.status,
          parseBody(text)
        );
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  analyzeEntities(request: AnalyzeEntitiesRequest, options?: RequestOptions): Promise<AnalyzeEntitiesResponse> {
    return this.request<AnalyzeEntitiesResponse>("/v1beta2/documents:analyzeEntities", request, options);
  }

  analyzeEntitySentiment(
    request: AnalyzeEntitySentimentRequest,
    options?: RequestOptions
  ): Promise<AnalyzeEntitySentimentResponse> {
    return this.request<AnalyzeEntitySentimentResponse>(
      "/v1beta2/documents:analyzeEntitySentiment",
      request,
      options
    );
  }

  analyzeSentiment(request: AnalyzeSentimentRequest, options?: RequestOptions): Promise<AnalyzeSentimentResponse> {
    return this.request<AnalyzeSentimentResponse>("/v1beta2/documents:analyzeSentiment", request, options);
  }

  analyzeSyntax(request: AnalyzeSyntaxRequest, options?: RequestOptions): Promise<AnalyzeSyntaxResponse> {
    return this.request<AnalyzeSyntaxResponse>("/v1beta2/documents:analyzeSyntax", request, options);
  }

  annotateText(request: AnnotateTextRequest, options?: RequestOptions): Promise<AnnotateTextResponse> {
    return this.request<AnnotateTextResponse>("/v1beta2/documents:annotateText", request, options);
  }

  classifyText(request: ClassifyTextRequest, options?: RequestOptions): Promise<ClassifyTextResponse> {
    return this.request<ClassifyTextResponse>("/v1beta2/documents:classifyText", request, options);
  }

  moderateText(request: ModerateTextRequest, options?: RequestOptions): Promise<ModerateTextResponse> {
    return this.request<ModerateTextResponse>("/v1beta2/documents:moderateText", request, options);
  }
}

export function createClient(config: ClientConfig = {}): LanguageClient {
  return new LanguageClient(config);
}
