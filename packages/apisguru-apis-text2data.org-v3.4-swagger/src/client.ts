/**
 * Zero-dependency TypeScript SDK for the Text Analytics & Sentiment Analysis API
 * (`apisguru-apis-text2data.org-v3.4-swagger`, OpenAPI v3.4).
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
  { method: "GET", path: "/v3/Analyze", operationId: "Analyze_Get" },
  { method: "POST", path: "/v3/Analyze", operationId: "Analyze_Post" },
  { method: "GET", path: "/v3/Categorize", operationId: "Categorize_Get" },
  { method: "POST", path: "/v3/Categorize", operationId: "Categorize_Post" },
  { method: "GET", path: "/v3/Extract", operationId: "Extract_Get" },
  { method: "POST", path: "/v3/Extract", operationId: "Extract_Post" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A scored category produced by the categorization engine. */
export interface Category {
  readonly CategoryName?: string;
  readonly Score?: number;
}

/** A part of speech with its extracted subject/object sentiment. */
export interface PartOfSpeech {
  readonly Action?: string;
  readonly Object?: string;
  readonly ObjectSentimentPolarity?: string;
  readonly ObjectSentimentResultString?: string;
  readonly ObjectSentimentValue?: number;
  readonly Subject?: string;
  readonly Text?: string;
}

/** A scored sentence of the analysed document. */
export interface Sentence {
  readonly Magnitude?: number;
  readonly SentenceNumber?: number;
  readonly SentimentPolarity?: string;
  readonly SentimentResultString?: string;
  readonly SentimentValue?: number;
  readonly Text?: string;
}

/** A keyword, entity, theme or citation fragment. */
export interface SentencePart {
  readonly KeywordType?: string;
  readonly Magnitude?: number;
  readonly Mentions?: number;
  readonly SentencePartType?: string;
  readonly SentenceText?: string;
  readonly SentimentPolarity?: string;
  readonly SentimentResult?: string;
  readonly SentimentValue?: number;
  readonly Text?: string;
}

/** A slang or swear word with its normalized translation. */
export interface SlangWord {
  readonly SlangWordText?: string;
  readonly SlangWordTranslation?: string;
}

/** Storage metadata for a persisted document. */
export interface StorageInfo {
  readonly CreateDate?: string;
  readonly DocumentText?: string;
  readonly IP?: string;
  readonly IsExcel?: boolean;
  readonly IsGSExcel?: boolean;
  readonly IsTwitterMode?: boolean;
  readonly PrivateKey?: string;
  readonly RequestIdentifier?: string;
  readonly UserCategoryModelName?: string;
}

/** Account configuration returned alongside billable requests. */
export interface ApiConfig {
  readonly APIPrivateKey?: string;
  readonly APISecret?: string;
  readonly BlacklistedWords?: readonly string[];
  readonly ErrorMessage?: string;
  readonly IsRequestStatusOK?: boolean;
}

/** The request payload accepted by every POST operation. */
export interface Document {
  readonly DocumentText: string;
  readonly PrivateKey: string;
  readonly DocumentLanguage?: string;
  readonly IsTwitterContent?: boolean;
  readonly RequestIdentifier?: string;
  readonly Secret?: string;
  readonly SerializeFormat?: number;
  readonly UserCategoryModelName?: string;
}

/** The full analysis result returned by every operation. */
export interface DocumentResult {
  readonly AutoCategories?: readonly Category[];
  readonly Citations?: readonly SentencePart[];
  readonly CloudTagHTML?: string;
  readonly CoreSentences?: readonly Sentence[];
  readonly DetectedLanguage?: string;
  readonly DocSentimentPolarity?: string;
  readonly DocSentimentResultString?: string;
  readonly DocSentimentValue?: number;
  readonly Entities?: readonly SentencePart[];
  readonly ErrorMessage?: string;
  readonly Keywords?: readonly SentencePart[];
  readonly Magnitude?: number;
  readonly PartsOfSpeech?: readonly PartOfSpeech[];
  readonly ResultTextHtml?: string;
  readonly SlangWords?: readonly SlangWord[];
  readonly Status?: number;
  readonly StorageInfo?: StorageInfo;
  readonly Subjectivity?: string;
  readonly SwearWords?: readonly SlangWord[];
  readonly Themes?: readonly SentencePart[];
  readonly Timestamp?: number;
  readonly TransactionCurrentDay?: number;
  readonly TransactionDailyLimit?: number;
  readonly TransactionTotalCreditsLeft?: number;
  readonly TransactionUseByDate?: string;
  readonly UserCategories?: readonly Category[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `PrivateKey` query parameter. */
  apiKey?: string;
  /** Optional API secret sent as the `Secret` query parameter. */
  secret?: string;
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
  signal?: AbortSignal;
}

/** Options shared by the GET probe operations of every service. */
export interface ProbeParams {
  privateKey?: string;
  secret?: string;
}

/** Parameters accepted by the POST document operations. */
export interface DocumentParams extends Document {
  /** Per-call override of the client API key. */
  PrivateKey: string;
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

const DEFAULT_BASE_URL = "http://api.text2data.org";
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
 * Typed client for the Text Analytics & Sentiment Analysis API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.TEXT2DATA_KEY });
 * const result = await client.analyze({ DocumentText: "Great product!", PrivateKey: "key" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly secret: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.secret = options.secret;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v3/Analyze` — test the sentiment response without an API key. */
  analyzeProbe(params: ProbeParams = {}, options: RequestOptions = {}): Promise<DocumentResult> {
    return this.request<DocumentResult>("GET", "/v3/Analyze", this.probeQuery(params), options);
  }

  /** `POST /v3/Analyze` — sentiment analysis service. */
  analyze(params: DocumentParams, options: RequestOptions = {}): Promise<DocumentResult> {
    return this.request<DocumentResult>("POST", "/v3/Analyze", this.documentQuery(params), options, params);
  }

  /** `GET /v3/Categorize` — test the categorization response without an API key. */
  categorizeProbe(params: ProbeParams = {}, options: RequestOptions = {}): Promise<DocumentResult> {
    return this.request<DocumentResult>("GET", "/v3/Categorize", this.probeQuery(params), options);
  }

  /** `POST /v3/Categorize` — document categorization service. */
  categorize(params: DocumentParams, options: RequestOptions = {}): Promise<DocumentResult> {
    return this.request<DocumentResult>("POST", "/v3/Categorize", this.documentQuery(params), options, params);
  }

  /** `GET /v3/Extract` — test the extraction response without an API key. */
  extractProbe(params: ProbeParams = {}, options: RequestOptions = {}): Promise<DocumentResult> {
    return this.request<DocumentResult>("GET", "/v3/Extract", this.probeQuery(params), options);
  }

  /** `POST /v3/Extract` — document extraction service. */
  extract(params: DocumentParams, options: RequestOptions = {}): Promise<DocumentResult> {
    return this.request<DocumentResult>("POST", "/v3/Extract", this.documentQuery(params), options, params);
  }

  private probeQuery(params: ProbeParams): Record<string, QueryValue> {
    return {
      PrivateKey: params.privateKey ?? this.apiKey,
      Secret: params.secret ?? this.secret,
    };
  }

  private documentQuery(params: DocumentParams): Record<string, QueryValue> {
    return {
      PrivateKey: params.PrivateKey,
      Secret: params.Secret ?? this.secret,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: Document
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: payload,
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
