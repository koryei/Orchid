/**
 * Zero-dependency TypeScript SDK for the Azure Text Analytics API v2.0.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Input {
  id: string;
  text: string;
}

export interface MultiLanguageInput {
  id: string;
  language?: string;
  text: string;
}

export interface BatchInput {
  documents?: Input[];
}

export interface MultiLanguageBatchInput {
  documents?: MultiLanguageInput[];
}

export interface MatchRecord {
  length?: number;
  offset?: number;
  text?: string;
}

export interface EntityRecord {
  bingId?: string;
  matches?: MatchRecord[];
  name?: string;
  wikipediaId?: string;
  wikipediaLanguage?: string;
  wikipediaUrl?: string;
}

export interface EntitiesBatchResultItem {
  entities?: EntityRecord[];
  id?: string;
}

export interface DetectedLanguage {
  iso6391Name?: string;
  name?: string;
  score?: number;
}

export interface LanguageBatchResultItem {
  detectedLanguages?: DetectedLanguage[];
  id?: string;
}

export interface KeyPhraseBatchResultItem {
  id?: string;
  keyPhrases?: string[];
}

export interface SentimentBatchResultItem {
  id?: string;
  score?: number;
}

export interface ErrorRecord {
  id?: string;
  message?: string;
}

export interface InternalError {
  code?: string;
  innerError?: InternalError;
  message?: string;
}

export interface ErrorResponse {
  code?: string;
  innerError?: InternalError;
  message?: string;
  target?: string;
}

export interface EntitiesBatchResult {
  documents?: EntitiesBatchResultItem[];
  errors?: ErrorRecord[];
}

export interface KeyPhraseBatchResult {
  documents?: KeyPhraseBatchResultItem[];
  errors?: ErrorRecord[];
}

export interface LanguageBatchResult {
  documents?: LanguageBatchResultItem[];
  errors?: ErrorRecord[];
}

export interface SentimentBatchResult {
  documents?: SentimentBatchResultItem[];
  errors?: ErrorRecord[];
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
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
  { method: "POST", path: "/entities", operationId: "Entities" },
  { method: "POST", path: "/keyPhrases", operationId: "Key Phrases" },
  { method: "POST", path: "/languages", operationId: "Detect Language" },
  { method: "POST", path: "/sentiment", operationId: "Sentiment" },
];

const DEFAULT_BASE_URL = "https://azure.local";

function resolveBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string): string {
  const base = resolveBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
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

export class TextAnalyticsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string, body: unknown): Promise<T> {
    const url = buildUrl(this.baseUrl, path);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Content-Type", "application/json");
      headers.set("Accept", "application/json");
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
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
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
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
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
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

  /** POST /entities */
  async entities(input: MultiLanguageBatchInput): Promise<EntitiesBatchResult> {
    return this.request<EntitiesBatchResult>("POST", "/entities", input);
  }

  /** POST /keyPhrases */
  async keyPhrases(input: MultiLanguageBatchInput): Promise<KeyPhraseBatchResult> {
    return this.request<KeyPhraseBatchResult>("POST", "/keyPhrases", input);
  }

  /** POST /languages */
  async detectLanguage(input: BatchInput): Promise<LanguageBatchResult> {
    return this.request<LanguageBatchResult>("POST", "/languages", input);
  }

  /** POST /sentiment */
  async sentiment(input: MultiLanguageBatchInput): Promise<SentimentBatchResult> {
    return this.request<SentimentBatchResult>("POST", "/sentiment", input);
  }
}

export function createClient(options: ClientOptions = {}): TextAnalyticsClient {
  return new TextAnalyticsClient(options);
}
