/**
 * Zero-dependency TypeScript SDK for the Datumbox Machine Learning API
 * (`apisguru-apis-datumbox.com-1.0-openapi`).
 *
 * Every operation is a `POST` accepting `application/x-www-form-urlencoded`
 * bodies. This client uses only Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/1.0/AdultContentDetection.json", operationId: "AdultContentDetection" },
  { method: "POST", path: "/1.0/CommercialDetection.json", operationId: "CommercialDetection" },
  { method: "POST", path: "/1.0/DocumentSimilarity.json", operationId: "DocumentSimilarity" },
  { method: "POST", path: "/1.0/EducationalDetection.json", operationId: "EducationalDetection" },
  { method: "POST", path: "/1.0/GenderDetection.json", operationId: "GenderDetection" },
  { method: "POST", path: "/1.0/KeywordExtraction.json", operationId: "KeywordExtraction" },
  { method: "POST", path: "/1.0/LanguageDetection.json", operationId: "LanguageDetection" },
  { method: "POST", path: "/1.0/ReadabilityAssessment.json", operationId: "ReadabilityAssessment" },
  { method: "POST", path: "/1.0/SentimentAnalysis.json", operationId: "SentimentAnalysis" },
  { method: "POST", path: "/1.0/SpamDetection.json", operationId: "SpamDetection" },
  { method: "POST", path: "/1.0/SubjectivityAnalysis.json", operationId: "SubjectivityAnalysis" },
  { method: "POST", path: "/1.0/TextExtraction.json", operationId: "TextExtraction" },
  { method: "POST", path: "/1.0/TopicClassification.json", operationId: "TopicClassification" },
  { method: "POST", path: "/1.0/TwitterSentimentAnalysis.json", operationId: "TwitterSentimentAnalysis" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a form field. */
export type FormValue = string | number | boolean | null | undefined;

/** Raw JSON envelope returned by the Datumbox API. */
export interface DatumboxResponse {
  readonly status: number;
  readonly result: unknown;
  readonly output?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `api_key` form field when a call omits it. */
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

/** Parameters shared by every text-classification operation. */
export interface TextParams {
  /** The text to analyze; it must not contain HTML tags. */
  text?: string;
  /** Per-call API key overriding the client key. */
  apiKey?: string;
}

/** Parameters accepted by {@link OrchidClient.documentSimilarity}. */
export interface DocumentSimilarityParams {
  /** The first text; it must not contain HTML tags. */
  original?: string;
  /** The second text; it must not contain HTML tags. */
  copy?: string;
  /** Per-call API key overriding the client key. */
  apiKey?: string;
}

/** Parameters accepted by {@link OrchidClient.keywordExtraction}. */
export interface KeywordExtractionParams extends TextParams {
  /** Number of keyword combinations (n-grams) to extract, between 1 and 5. */
  n?: number;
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

const DEFAULT_BASE_URL = "http://api.datumbox.com";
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

function encodeForm(fields: Record<string, FormValue>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }
  return params.toString();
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
 * Typed client for the Datumbox Machine Learning API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.DATUMBOX_KEY });
 * const sentiment = await client.sentimentAnalysis({ text: "I love it" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  /** `POST /1.0/AdultContentDetection.json` — adult vs noadult classification. */
  adultContentDetection(params: TextParams = {}, options: RequestOptions = {}): Promise<DatumboxResponse> {
    return this.post("/1.0/AdultContentDetection.json", this.textFields(params), options);
  }

  /** `POST /1.0/CommercialDetection.json` — commercial vs non-commercial classification. */
  commercialDetection(params: TextParams = {}, options: RequestOptions = {}): Promise<DatumboxResponse> {
    return this.post("/1.0/CommercialDetection.json", this.textFields(params), options);
  }

  /** `POST /1.0/DocumentSimilarity.json` — similarity between two documents. */
  documentSimilarity(
    params: DocumentSimilarityParams = {},
    options: RequestOptions = {}
  ): Promise<DatumboxResponse> {
    return this.post(
      "/1.0/DocumentSimilarity.json",
      { api_key: params.apiKey ?? this.apiKey, original: params.original, copy: params.copy },
      options
    );
  }

  /** `POST /1.0/EducationalDetection.json` — educational vs non-educational classification. */
  educationalDetection(params: TextParams = {}, options: RequestOptions = {}): Promise<DatumboxResponse> {
    return this.post("/1.0/EducationalDetection.json", this.textFields(params), options);
  }

  /** `POST /1.0/GenderDetection.json` — gender detection for a document. */
  genderDetection(params: TextParams = {}, options: RequestOptions = {}): Promise<DatumboxResponse> {
    return this.post("/1.0/GenderDetection.json", this.textFields(params), options);
  }

  /** `POST /1.0/KeywordExtraction.json` — keywords and n-grams with occurrences. */
  keywordExtraction(
    params: KeywordExtractionParams = {},
    options: RequestOptions = {}
  ): Promise<DatumboxResponse> {
    return this.post(
      "/1.0/KeywordExtraction.json",
      { ...this.textFields(params), n: params.n },
      options
    );
  }

  /** `POST /1.0/LanguageDetection.json` — language identification (96 languages). */
  languageDetection(params: TextParams = {}, options: RequestOptions = {}): Promise<DatumboxResponse> {
    return this.post("/1.0/LanguageDetection.json", this.textFields(params), options);
  }

  /** `POST /1.0/ReadabilityAssessment.json` — basic, intermediate or advanced readability. */
  readabilityAssessment(params: TextParams = {}, options: RequestOptions = {}): Promise<DatumboxResponse> {
    return this.post("/1.0/ReadabilityAssessment.json", this.textFields(params), options);
  }

  /** `POST /1.0/SentimentAnalysis.json` — positive, negative or neutral sentiment. */
  sentimentAnalysis(params: TextParams = {}, options: RequestOptions = {}): Promise<DatumboxResponse> {
    return this.post("/1.0/SentimentAnalysis.json", this.textFields(params), options);
  }

  /** `POST /1.0/SpamDetection.json` — spam vs nospam classification. */
  spamDetection(params: TextParams = {}, options: RequestOptions = {}): Promise<DatumboxResponse> {
    return this.post("/1.0/SpamDetection.json", this.textFields(params), options);
  }

  /** `POST /1.0/SubjectivityAnalysis.json` — subjective vs objective classification. */
  subjectivityAnalysis(params: TextParams = {}, options: RequestOptions = {}): Promise<DatumboxResponse> {
    return this.post("/1.0/SubjectivityAnalysis.json", this.textFields(params), options);
  }

  /** `POST /1.0/TextExtraction.json` — clear text extraction from an HTML page. */
  textExtraction(params: TextParams = {}, options: RequestOptions = {}): Promise<DatumboxResponse> {
    return this.post("/1.0/TextExtraction.json", this.textFields(params), options);
  }

  /** `POST /1.0/TopicClassification.json` — one of 12 thematic categories. */
  topicClassification(params: TextParams = {}, options: RequestOptions = {}): Promise<DatumboxResponse> {
    return this.post("/1.0/TopicClassification.json", this.textFields(params), options);
  }

  /** `POST /1.0/TwitterSentimentAnalysis.json` — sentiment of a tweet. */
  twitterSentimentAnalysis(params: TextParams = {}, options: RequestOptions = {}): Promise<DatumboxResponse> {
    return this.post("/1.0/TwitterSentimentAnalysis.json", this.textFields(params), options);
  }

  private textFields(params: TextParams): Record<string, FormValue> {
    return { api_key: params.apiKey ?? this.apiKey, text: params.text };
  }

  private async post(
    path: string,
    fields: Record<string, FormValue>,
    options: RequestOptions
  ): Promise<DatumboxResponse> {
    const url = this.buildUrl(path);
    const body = encodeForm(fields);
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
        headers.set("Content-Type", "application/x-www-form-urlencoded");
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as DatumboxResponse;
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
