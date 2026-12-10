/**
 * Zero-dependency TypeScript SDK for the Symanto psycholinguistic text analytics API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Post {
  id?: string;
  language: string;
  text: string;
}

export type PostRequest = Post[];

export interface Prediction {
  prediction: string;
  probability: number;
}

export interface PostPredicted {
  id?: string;
  predictions: Prediction[];
}

export type PredictionResults = PostPredicted[];

export interface LanguageDetection {
  id?: string;
  text: string;
}

export type LanguageDetectionRequest = LanguageDetection[];

export interface LanguagePredicted {
  detected_language: string;
  id?: string;
}

export type LanguageDetectionResponse = LanguagePredicted[];

export interface Sentiment {
  category?: string;
  end?: number;
  negationTerm?: string;
  parentCategory?: string;
  positive?: boolean;
  scale?: number;
  start?: number;
  text?: string;
}

export interface Topic {
  category?: string;
  end?: number;
  polarity?: number;
  start?: number;
  text?: string;
  topic?: string;
}

export interface TopicSentiment {
  sentence?: string;
  sentiment?: Sentiment;
  topic?: Topic;
}

export interface TopicSentimentOutput {
  id?: string;
  language?: string;
  sentiments?: Sentiment[];
  text?: string;
  topicSentiments?: TopicSentiment[];
  topics?: Topic[];
}

export type TopicSentimentResponse = TopicSentimentOutput[];

export interface ValidationError {
  loc: string[];
  msg: string;
  type: string;
}

export interface ValidationErrors {
  detail?: ValidationError[];
}

export const ANALYSIS_DOMAINS = ["Ecom", "Employee", "Hotel", "Restaurant"] as const;

export type AnalysisDomain = (typeof ANALYSIS_DOMAINS)[number];

export interface AllParam {
  all?: boolean;
}

export interface TopicSentimentParams {
  domain?: AnalysisDomain;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/communication", operationId: "communication" },
  { method: "POST", path: "/ekman-emotion", operationId: "ekman-emotion" },
  { method: "POST", path: "/emotion", operationId: "emotion" },
  { method: "POST", path: "/language-detection", operationId: "language-detection" },
  { method: "POST", path: "/personality", operationId: "personality" },
  { method: "POST", path: "/sentiment", operationId: "sentiment" },
  { method: "POST", path: "/topic-sentiment", operationId: "topic-sentiment" },
];

const DEFAULT_BASE_URL = "https://api.symanto.net/v1";
const API_KEY_HEADER = "x-api-key";
const MAX_POSTS = 32;
const MAX_DETECTIONS = 64;

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = parseBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function validatePosts(posts: PostRequest): PostRequest {
  if (!Array.isArray(posts)) {
    throw new Error("posts must be an array");
  }
  if (posts.length < 1) {
    throw new Error("posts must contain at least 1 entry");
  }
  if (posts.length > MAX_POSTS) {
    throw new Error(`posts must contain at most ${MAX_POSTS} entries`);
  }
  for (const post of posts) {
    if (typeof post.language !== "string" || post.language.length === 0) {
      throw new Error("each post requires a language code");
    }
    if (typeof post.text !== "string" || post.text.length === 0) {
      throw new Error("each post requires a non-empty text");
    }
  }
  return posts;
}

function validateDetections(items: LanguageDetectionRequest): LanguageDetectionRequest {
  if (!Array.isArray(items)) {
    throw new Error("items must be an array");
  }
  if (items.length < 1) {
    throw new Error("items must contain at least 1 entry");
  }
  if (items.length > MAX_DETECTIONS) {
    throw new Error(`items must contain at most ${MAX_DETECTIONS} entries`);
  }
  for (const item of items) {
    if (typeof item.text !== "string" || item.text.length === 0) {
      throw new Error("each item requires a non-empty text");
    }
  }
  return items;
}

function validateDomain(domain: string | undefined): string | undefined {
  if (domain === undefined) return undefined;
  if (!(ANALYSIS_DOMAINS as readonly string[]).includes(domain)) {
    throw new Error(`Invalid domain "${domain}" (allowed: ${ANALYSIS_DOMAINS.join(", ")})`);
  }
  return domain;
}

function boolParam(value: boolean | undefined): string | undefined {
  return value === undefined ? undefined : String(value);
}

export class SymantoClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = { ...options.headers };
    if (options.apiKey !== undefined) {
      this.headers[API_KEY_HEADER] = options.apiKey;
    }
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private buildHeaders(): Headers {
    const headers = new Headers({ "Content-Type": "application/json" });
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    return headers;
  }

  private async request<T>(
    path: string,
    query: Record<string, string | undefined>,
    body: unknown
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    const headers = this.buildHeaders();
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(
                `Malformed JSON response (${response.status})`,
                response.status,
                text
              );
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Communication and tonality of a text (POST /communication). */
  async communication(posts: PostRequest, params: AllParam = {}): Promise<PredictionResults> {
    return this.request<PredictionResults>(
      "/communication",
      { all: boolParam(params.all) },
      validatePosts(posts)
    );
  }

  /** Ekman emotion detection of a text (POST /ekman-emotion). */
  async ekmanEmotion(posts: PostRequest, params: AllParam = {}): Promise<PredictionResults> {
    return this.request<PredictionResults>(
      "/ekman-emotion",
      { all: boolParam(params.all) },
      validatePosts(posts)
    );
  }

  /** Emotion detection of a text (POST /emotion). */
  async emotion(posts: PostRequest, params: AllParam = {}): Promise<PredictionResults> {
    return this.request<PredictionResults>(
      "/emotion",
      { all: boolParam(params.all) },
      validatePosts(posts)
    );
  }

  /** Identify the language of each text (POST /language-detection). */
  async languageDetection(items: LanguageDetectionRequest): Promise<LanguageDetectionResponse> {
    return this.request<LanguageDetectionResponse>(
      "/language-detection",
      {},
      validateDetections(items)
    );
  }

  /** Personality traits of the author of a text (POST /personality). */
  async personality(posts: PostRequest, params: AllParam = {}): Promise<PredictionResults> {
    return this.request<PredictionResults>(
      "/personality",
      { all: boolParam(params.all) },
      validatePosts(posts)
    );
  }

  /** Overall tonality of a text (POST /sentiment). */
  async sentiment(posts: PostRequest, params: AllParam = {}): Promise<PredictionResults> {
    return this.request<PredictionResults>(
      "/sentiment",
      { all: boolParam(params.all) },
      validatePosts(posts)
    );
  }

  /** Extract topics and their related sentiments (POST /topic-sentiment). */
  async topicSentiment(
    posts: PostRequest,
    params: TopicSentimentParams = {}
  ): Promise<TopicSentimentResponse> {
    return this.request<TopicSentimentResponse>(
      "/topic-sentiment",
      { domain: validateDomain(params.domain) },
      validatePosts(posts)
    );
  }
}

export function createClient(options: ClientOptions = {}): SymantoClient {
  return new SymantoClient(options);
}
