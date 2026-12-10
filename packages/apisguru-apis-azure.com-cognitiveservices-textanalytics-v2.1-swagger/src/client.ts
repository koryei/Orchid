/**
 * Zero-dependency TypeScript SDK for the Azure Text Analytics API v2.1
 * (`apisguru-apis-azure.com-cognitiveservices-textanalytics-v2.1-swagger`).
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
  { method: "POST", path: "/entities", operationId: "Entities" },
  { method: "POST", path: "/keyPhrases", operationId: "Key Phrases" },
  { method: "POST", path: "/languages", operationId: "Detect Language" },
  { method: "POST", path: "/sentiment", operationId: "Sentiment" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A document submitted for language-aware analysis. */
export interface MultiLanguageInput {
  readonly id: string;
  readonly text: string;
  readonly language?: string;
}

/** A document submitted for language detection. */
export interface LanguageInput {
  readonly id: string;
  readonly text: string;
  readonly countryHint?: string;
}

/** Batch body accepted by the entities, key-phrase and sentiment operations. */
export interface MultiLanguageBatchInput {
  readonly documents: readonly MultiLanguageInput[];
}

/** Batch body accepted by the language detection operation. */
export interface LanguageBatchInput {
  readonly documents: readonly LanguageInput[];
}

/** Per-document statistics returned when `showStats` is enabled. */
export interface DocumentStatistics {
  readonly charactersCount?: number;
  readonly transactionsCount?: number;
}

/** Request-level statistics returned when `showStats` is enabled. */
export interface RequestStatistics {
  readonly documentsCount?: number;
  readonly erroneousDocumentsCount?: number;
  readonly transactionsCount?: number;
  readonly validDocumentsCount?: number;
}

/** Error or warning attached to one input document. */
export interface ErrorRecord {
  readonly id?: string;
  readonly message?: string;
}

/** An entity match inside a document. */
export interface MatchRecord {
  readonly entityTypeScore?: number;
  readonly length?: number;
  readonly offset?: number;
  readonly text?: string;
  readonly wikipediaScore?: number;
}

/** A recognized named entity. */
export interface EntityRecord {
  readonly bingId?: string;
  readonly matches?: readonly MatchRecord[];
  readonly name?: string;
  readonly subType?: string;
  readonly type?: string;
  readonly wikipediaId?: string;
  readonly wikipediaLanguage?: string;
  readonly wikipediaUrl?: string;
}

/** Entities recognized in one document. */
export interface EntitiesBatchResultItem {
  readonly entities?: readonly EntityRecord[];
  readonly id?: string;
  readonly statistics?: DocumentStatistics;
}

/** Response of `POST /entities`. */
export interface EntitiesBatchResult {
  readonly documents?: readonly EntitiesBatchResultItem[];
  readonly errors?: readonly ErrorRecord[];
  readonly statistics?: RequestStatistics;
}

/** Key phrases extracted from one document. */
export interface KeyPhraseBatchResultItem {
  readonly id?: string;
  readonly keyPhrases?: readonly string[];
  readonly statistics?: DocumentStatistics;
}

/** Response of `POST /keyPhrases`. */
export interface KeyPhraseBatchResult {
  readonly documents?: readonly KeyPhraseBatchResultItem[];
  readonly errors?: readonly ErrorRecord[];
  readonly statistics?: RequestStatistics;
}

/** One candidate language for a document. */
export interface DetectedLanguage {
  readonly iso6391Name?: string;
  readonly name?: string;
  readonly score?: number;
}

/** Detected languages for one document. */
export interface LanguageBatchResultItem {
  readonly detectedLanguages?: readonly DetectedLanguage[];
  readonly id?: string;
  readonly statistics?: DocumentStatistics;
}

/** Response of `POST /languages`. */
export interface LanguageBatchResult {
  readonly documents?: readonly LanguageBatchResultItem[];
  readonly errors?: readonly ErrorRecord[];
  readonly statistics?: RequestStatistics;
}

/** Sentiment for one document. */
export interface SentimentBatchResultItem {
  readonly id?: string;
  readonly score?: number;
  readonly statistics?: DocumentStatistics;
}

/** Response of `POST /sentiment`. */
export interface SentimentBatchResult {
  readonly documents?: readonly SentimentBatchResultItem[];
  readonly errors?: readonly ErrorRecord[];
  readonly statistics?: RequestStatistics;
}

/** Nested error detail of an Azure error payload. */
export interface InternalError {
  readonly code?: string;
  readonly innerError?: InternalError;
  readonly message?: string;
}

/** Error payload returned by the service. */
export interface ErrorResponse {
  readonly code?: string;
  readonly innerError?: InternalError;
  readonly message?: string;
  readonly target?: string;
}

/** Constructor options for {@link TextAnalyticsClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://azure.local/text/analytics/v2.1`. */
  baseUrl?: string;
  /** Cognitive Services subscription key sent as `Ocp-Apim-Subscription-Key`. */
  subscriptionKey?: string;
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
  /** Include input and document level statistics in the response. */
  showStats?: boolean;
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

const DEFAULT_BASE_URL = "https://azure.local/text/analytics/v2.1";
const SUBSCRIPTION_HEADER = "Ocp-Apim-Subscription-Key";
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
 * Typed client for the Azure Text Analytics v2.1 API.
 *
 * @example
 * const client = new TextAnalyticsClient({ subscriptionKey });
 * const result = await client.sentiment({ documents: [{ id: "1", text: "Great" }] });
 */
export class TextAnalyticsClient {
  readonly baseUrl: string;
  private readonly subscriptionKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionKey = options.subscriptionKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /entities` — recognize named entities in each document. */
  async entities(
    input: MultiLanguageBatchInput,
    options: RequestOptions = {}
  ): Promise<EntitiesBatchResult> {
    return this.request<EntitiesBatchResult>("POST", "/entities", input, options);
  }

  /** `POST /keyPhrases` — extract key talking points from each document. */
  async keyPhrases(
    input: MultiLanguageBatchInput,
    options: RequestOptions = {}
  ): Promise<KeyPhraseBatchResult> {
    return this.request<KeyPhraseBatchResult>("POST", "/keyPhrases", input, options);
  }

  /** `POST /languages` — detect the language of each document. */
  async detectLanguage(
    input: LanguageBatchInput,
    options: RequestOptions = {}
  ): Promise<LanguageBatchResult> {
    return this.request<LanguageBatchResult>("POST", "/languages", input, options);
  }

  /** `POST /sentiment` — score the sentiment of each document between 0 and 1. */
  async sentiment(
    input: MultiLanguageBatchInput,
    options: RequestOptions = {}
  ): Promise<SentimentBatchResult> {
    return this.request<SentimentBatchResult>("POST", "/sentiment", input, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { showStats: options.showStats });
    const payload = JSON.stringify(body);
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
        if (this.subscriptionKey !== undefined) {
          headers.set(SUBSCRIPTION_HEADER, sanitizeHeaderValue(this.subscriptionKey));
        }
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/json");

        const response = await this.fetchFn(url, {
          method,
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

/** Convenience factory mirroring `new TextAnalyticsClient(options)`. */
export function createClient(options: ClientOptions = {}): TextAnalyticsClient {
  return new TextAnalyticsClient(options);
}
