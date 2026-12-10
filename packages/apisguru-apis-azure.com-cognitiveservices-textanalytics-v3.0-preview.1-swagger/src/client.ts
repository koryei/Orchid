/**
 * Zero-dependency TypeScript SDK for the Azure Text Analytics API
 * (`apisguru-apis-azure.com-cognitiveservices-textanalytics-v3.0-preview.1-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/entities/linking", operationId: "EntitiesLinking" },
  { method: "POST", path: "/entities/recognition/general", operationId: "EntitiesRecognitionGeneral" },
  { method: "POST", path: "/entities/recognition/pii", operationId: "EntitiesRecognitionPii" },
  { method: "POST", path: "/keyPhrases", operationId: "KeyPhrases" },
  { method: "POST", path: "/languages", operationId: "Languages" },
  { method: "POST", path: "/sentiment", operationId: "Sentiment" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A single input document sent to the service. */
export interface DocumentInput {
  /** Unique, non-empty document identifier. */
  readonly id: string;
  /** The input text to process. */
  readonly text: string;
  /** Two letter ISO 639-1 language code (`MultiLanguageInput`). */
  readonly language?: string;
  /** Country hint used by language detection (`LanguageInput`). */
  readonly countryHint?: string;
}

/** Parameters shared by every text analytics operation. */
export interface AnalyzeParams {
  /** Collection of documents to analyze. */
  readonly documents: readonly DocumentInput[];
  /** Optional scoring model version; defaults to the latest non-preview model. */
  readonly modelVersion?: string;
  /** When true the response carries request and document level statistics. */
  readonly showStats?: boolean;
}

/** Request level statistics returned when `showStats` is enabled. */
export interface RequestStatistics {
  readonly documentsCount: number;
  readonly validDocumentsCount: number;
  readonly erroneousDocumentsCount: number;
  readonly transactionsCount: number;
}

/** Document level statistics returned when `showStats` is enabled. */
export interface DocumentStatistics {
  readonly charactersCount: number;
  readonly transactionsCount: number;
}

/** Error payload nested inside a failed document or request. */
export interface TextAnalyticsErrorInfo {
  readonly code: string;
  readonly message: string;
  readonly target?: string;
  readonly details?: readonly TextAnalyticsErrorInfo[];
}

/** Error reported for one document of a batch. */
export interface DocumentError {
  readonly id: string;
  readonly error: TextAnalyticsErrorInfo;
}

/** Envelope shared by every successful response. */
export interface TextAnalyticsResult<Document> {
  readonly documents: readonly Document[];
  readonly errors: readonly DocumentError[];
  readonly modelVersion: string;
  readonly statistics?: RequestStatistics;
}

/** Recognized named entity. */
export interface Entity {
  readonly text: string;
  readonly type: string;
  readonly offset: number;
  readonly length: number;
  readonly score: number;
  readonly subtype?: string;
}

/** A match of a linked entity inside the input text. */
export interface EntityMatch {
  readonly score: number;
  readonly text: string;
  readonly offset: number;
  readonly length: number;
}

/** Entity linked to a well-known knowledge base entry. */
export interface LinkedEntity {
  readonly name: string;
  readonly matches: readonly EntityMatch[];
  readonly language: string;
  readonly url: string;
  readonly dataSource: string;
  readonly id?: string;
}

/** Detected language with its confidence score. */
export interface DetectedLanguage {
  readonly name: string;
  readonly iso6391Name: string;
  readonly score: number;
}

/** Confidence scores across all sentiment classes. */
export interface SentimentScores {
  readonly positive: number;
  readonly neutral: number;
  readonly negative: number;
}

/** Sentence level sentiment analysis. */
export interface SentenceSentiment {
  readonly sentiment: string;
  readonly sentenceScores: SentimentScores;
  readonly offset: number;
  readonly length: number;
  readonly warnings?: readonly string[];
}

/** Per-document language detection result. */
export interface DocumentLanguage {
  readonly id: string;
  readonly detectedLanguages: readonly DetectedLanguage[];
  readonly statistics?: DocumentStatistics;
}

/** Per-document named entity result. */
export interface DocumentEntities {
  readonly id: string;
  readonly entities: readonly Entity[];
  readonly statistics?: DocumentStatistics;
}

/** Per-document entity linking result. */
export interface DocumentLinkedEntities {
  readonly id: string;
  readonly entities: readonly LinkedEntity[];
  readonly statistics?: DocumentStatistics;
}

/** Per-document key phrase result. */
export interface DocumentKeyPhrases {
  readonly id: string;
  readonly keyPhrases: readonly string[];
  readonly statistics?: DocumentStatistics;
}

/** Per-document sentiment result. */
export interface DocumentSentiment {
  readonly id: string;
  readonly sentiment: string;
  readonly documentScores: SentimentScores;
  readonly sentences: readonly SentenceSentiment[];
  readonly statistics?: DocumentStatistics;
}

/** Constructor options for {@link TextAnalyticsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Cognitive Services endpoint host, expanded into the versioned base path. */
  endpoint?: string;
  /** Subscription key sent as `Ocp-Apim-Subscription-Key`. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://azure.local";
const API_VERSION_PATH = "/text/analytics/v3.0-preview.1";
const SUBSCRIPTION_KEY_HEADER = "Ocp-Apim-Subscription-Key";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Text Analytics API.
 *
 * @example
 * const client = new TextAnalyticsClient({ apiKey: process.env.SUBSCRIPTION_KEY });
 * const result = await client.languages({ documents: [{ id: "1", text: "Hello" }] });
 */
export class TextAnalyticsClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.endpoint
      ? `${options.endpoint.replace(/\/+$/, "")}${API_VERSION_PATH}`
      : (options.baseUrl ?? DEFAULT_BASE_URL);
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /entities/linking` — entities linked to a well-known knowledge base. */
  entityLinking(
    params: AnalyzeParams,
    options: RequestOptions = {}
  ): Promise<TextAnalyticsResult<DocumentLinkedEntities>> {
    return this.request<TextAnalyticsResult<DocumentLinkedEntities>>(
      "/entities/linking",
      params,
      options
    );
  }

  /** `POST /entities/recognition/general` — general named entity recognition. */
  entitiesRecognitionGeneral(
    params: AnalyzeParams,
    options: RequestOptions = {}
  ): Promise<TextAnalyticsResult<DocumentEntities>> {
    return this.request<TextAnalyticsResult<DocumentEntities>>(
      "/entities/recognition/general",
      params,
      options
    );
  }

  /** `POST /entities/recognition/pii` — entities containing personal information. */
  entitiesRecognitionPii(
    params: AnalyzeParams,
    options: RequestOptions = {}
  ): Promise<TextAnalyticsResult<DocumentEntities>> {
    return this.request<TextAnalyticsResult<DocumentEntities>>(
      "/entities/recognition/pii",
      params,
      options
    );
  }

  /** `POST /keyPhrases` — key phrases extracted from each document. */
  keyPhrases(
    params: AnalyzeParams,
    options: RequestOptions = {}
  ): Promise<TextAnalyticsResult<DocumentKeyPhrases>> {
    return this.request<TextAnalyticsResult<DocumentKeyPhrases>>("/keyPhrases", params, options);
  }

  /** `POST /languages` — detected language per document. */
  languages(
    params: AnalyzeParams,
    options: RequestOptions = {}
  ): Promise<TextAnalyticsResult<DocumentLanguage>> {
    return this.request<TextAnalyticsResult<DocumentLanguage>>("/languages", params, options);
  }

  /** `POST /sentiment` — document and sentence level sentiment prediction. */
  sentiment(
    params: AnalyzeParams,
    options: RequestOptions = {}
  ): Promise<TextAnalyticsResult<DocumentSentiment>> {
    return this.request<TextAnalyticsResult<DocumentSentiment>>("/sentiment", params, options);
  }

  private async request<T>(
    path: string,
    params: AnalyzeParams,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, {
      "model-version": params.modelVersion,
      showStats: params.showStats,
    });
    const payload = JSON.stringify({ documents: params.documents });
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
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/json");
        if (this.apiKey) {
          headers.set(SUBSCRIPTION_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
        }

        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for POST ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: POST ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new TextAnalyticsClient(options)`. */
export function createClient(options: ClientOptions = {}): TextAnalyticsClient {
  return new TextAnalyticsClient(options);
}
