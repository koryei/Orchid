/**
 * Zero-dependency TypeScript SDK for the Azure Text Analytics API v2.1-preview
 * (`apisguru-apis-azure.com-cognitiveservices-textanalytics-v2.1-preview-swagger`).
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

/** A document sent to `POST /languages`. */
export interface Input {
  readonly id?: string;
  readonly text?: string;
}

/** A document sent to `POST /entities`, `POST /keyPhrases` and `POST /sentiment`. */
export interface MultiLanguageInput {
  readonly id?: string;
  readonly language?: string;
  readonly text?: string;
}

/** Request body of `POST /languages`. */
export interface BatchInput {
  readonly documents?: readonly Input[];
}

/** Request body of `POST /entities`, `POST /keyPhrases` and `POST /sentiment`. */
export interface MultiLanguageBatchInput {
  readonly documents?: readonly MultiLanguageInput[];
}

/** One detected language with its confidence score. */
export interface DetectedLanguage {
  readonly iso6391Name?: string;
  readonly name?: string;
  readonly score?: number;
}

/** Per-document language detection result. */
export interface LanguageBatchResultItem {
  readonly detectedLanguages?: readonly DetectedLanguage[];
  readonly id?: string;
}

/** One entity match inside a document. */
export interface MatchRecordV2dot1 {
  readonly length?: number;
  readonly offset?: number;
  readonly text?: string;
}

/** One recognized entity. */
export interface EntityRecordV2dot1 {
  readonly bingId?: string;
  readonly matches?: readonly MatchRecordV2dot1[];
  readonly name?: string;
  readonly subType?: string;
  readonly type?: string;
  readonly wikipediaId?: string;
  readonly wikipediaLanguage?: string;
  readonly wikipediaUrl?: string;
}

/** Per-document entity recognition result. */
export interface EntitiesBatchResultItemV2dot1 {
  readonly entities?: readonly EntityRecordV2dot1[];
  readonly id?: string;
}

/** Per-document error entry. */
export interface ErrorRecord {
  readonly id?: string;
  readonly message?: string;
}

/** Nested internal error detail. */
export interface InternalError {
  readonly code?: string;
  readonly innerError?: InternalError;
  readonly message?: string;
}

/** Error envelope returned by every operation. */
export interface ErrorResponse {
  readonly code?: string;
  readonly innerError?: InternalError;
  readonly message?: string;
  readonly target?: string;
}

/** Per-document key phrase result. */
export interface KeyPhraseBatchResultItem {
  readonly id?: string;
  readonly keyPhrases?: readonly string[];
}

/** Per-document sentiment result. */
export interface SentimentBatchResultItem {
  readonly id?: string;
  readonly score?: number;
}

/** Response of `POST /entities`. */
export interface EntitiesBatchResultV2dot1 {
  readonly documents?: readonly EntitiesBatchResultItemV2dot1[];
  readonly errors?: readonly ErrorRecord[];
}

/** Response of `POST /keyPhrases`. */
export interface KeyPhraseBatchResult {
  readonly documents?: readonly KeyPhraseBatchResultItem[];
  readonly errors?: readonly ErrorRecord[];
}

/** Response of `POST /languages`. */
export interface LanguageBatchResult {
  readonly documents?: readonly LanguageBatchResultItem[];
  readonly errors?: readonly ErrorRecord[];
}

/** Response of `POST /sentiment`. */
export interface SentimentBatchResult {
  readonly documents?: readonly SentimentBatchResultItem[];
  readonly errors?: readonly ErrorRecord[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Text Analytics preview endpoint. */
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

const DEFAULT_BASE_URL = "https://azure.local/text/analytics/v2.1-preview";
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
 * Typed client for the Azure Text Analytics API v2.1-preview.
 *
 * @example
 * const client = new OrchidClient({ subscriptionKey: process.env.AZURE_KEY });
 * const languages = await client.detectLanguage({ documents: [{ id: "1", text: "Hello" }] });
 */
export class OrchidClient {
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
  buildUrl(path: string): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  /** `POST /entities` — recognized entities for every document. */
  entities(
    body: MultiLanguageBatchInput,
    options: RequestOptions = {}
  ): Promise<EntitiesBatchResultV2dot1> {
    return this.request<EntitiesBatchResultV2dot1>("POST", "/entities", body, options);
  }

  /** `POST /keyPhrases` — key talking points for every document. */
  keyPhrases(
    body: MultiLanguageBatchInput,
    options: RequestOptions = {}
  ): Promise<KeyPhraseBatchResult> {
    return this.request<KeyPhraseBatchResult>("POST", "/keyPhrases", body, options);
  }

  /** `POST /languages` — detected language and score for every document. */
  detectLanguage(body: BatchInput, options: RequestOptions = {}): Promise<LanguageBatchResult> {
    return this.request<LanguageBatchResult>("POST", "/languages", body, options);
  }

  /** `POST /sentiment` — sentiment score between 0 and 1 for every document. */
  sentiment(
    body: MultiLanguageBatchInput,
    options: RequestOptions = {}
  ): Promise<SentimentBatchResult> {
    return this.request<SentimentBatchResult>("POST", "/sentiment", body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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
        if (this.subscriptionKey) {
          headers.set(SUBSCRIPTION_KEY_HEADER, sanitizeHeaderValue(this.subscriptionKey));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: JSON.stringify(body),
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
