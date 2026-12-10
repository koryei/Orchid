/**
 * Zero-dependency TypeScript SDK for the Geneea Natural Language Processing
 * API (`apisguru-apis-geneea.com-1.0-swagger`).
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
  { method: "GET", path: "/account", operationId: "getInfo" },
  { method: "GET", path: "/s1/correction", operationId: "correctionGet" },
  { method: "POST", path: "/s1/correction", operationId: "correctionPost" },
  { method: "GET", path: "/s1/entities", operationId: "entitiesGet" },
  { method: "POST", path: "/s1/entities", operationId: "entitiesPost" },
  { method: "GET", path: "/s1/lemmatize", operationId: "lemmatizeGet" },
  { method: "POST", path: "/s1/lemmatize", operationId: "lemmatizePost" },
  { method: "GET", path: "/s1/sentiment", operationId: "sentimentGet" },
  { method: "POST", path: "/s1/sentiment", operationId: "sentimentPost" },
  { method: "GET", path: "/s1/topic", operationId: "topicGet" },
  { method: "POST", path: "/s1/topic", operationId: "topicPost" },
  { method: "GET", path: "/status", operationId: "status" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Text extractor used when the document is an HTML page. */
export type Extractor = "default" | "article" | "keep-everything";

/** Parameters shared by every analysis operation. */
export interface AnalysisParams {
  /** Unique identifier of the document. */
  id?: string;
  /** Raw document text, mutually exclusive with `url`. */
  text?: string;
  /** Document URL, mutually exclusive with `text`. */
  url?: string;
  /** Text extractor to be used when analyzing an HTML document. */
  extractor?: Extractor;
  /** Language of the document; auto-detected when omitted. */
  language?: string;
  /** Return the source text inside the response object. */
  returnTextInfo?: boolean;
}

/** JSON body accepted by the `POST` analysis operations. */
export interface AnalysisRequest extends AnalysisParams {
  /** Additional options for the internal modules (key-value pairs). */
  options?: Record<string, unknown>;
}

/** Correction (diacritization) specific option. */
export type Diacritize = "yes" | "no" | "auto";

/** Parameters accepted by {@link GeneeaClient.correctionGet}. */
export interface CorrectionParams extends AnalysisParams {
  /** Whether text diacritization will be performed (default `auto`). */
  diacritize?: Diacritize;
}

/** Parameters accepted by {@link GeneeaClient.correctionPost}. */
export interface CorrectionRequest extends AnalysisRequest {
  /** Whether text diacritization will be performed (default `auto`). */
  diacritize?: Diacritize;
}

/** Response for the text correction (diacritization). */
export interface CorrectionResponse {
  readonly corrected?: boolean;
  readonly correctedText: string;
  readonly diacritized?: boolean;
  readonly id?: string;
  readonly language: string;
  readonly text?: string;
}

/** One named entity found in the document. */
export interface Entity {
  /** Disambiguated and standardized form of the entity. */
  readonly entity: string;
  /** Disambiguation links, e.g. its DBpedia page. */
  readonly links: Record<string, unknown>;
  /** Detected sentiment of the entity (from -1.0 to 1.0). */
  readonly sentiment?: number;
  /** Character offset in the text (starting from 0). */
  readonly textOffset: number;
  /** Detected type of the entity. */
  readonly type: string;
}

/** Response for the named-entity recognition. */
export interface EntitiesResponse {
  readonly entities: readonly Entity[];
  readonly id?: string;
  readonly language: string;
  readonly text?: string;
}

/** Response for the lemmatization. */
export interface LemmatizeResponse {
  readonly id?: string;
  readonly language: string;
  readonly lemmatizedText: string;
  readonly text?: string;
}

/** Response for the sentiment analysis. */
export interface SentimentResponse {
  readonly id?: string;
  readonly language: string;
  readonly sentiment: number;
  readonly text?: string;
}

/** One topic label with its probability. */
export interface Label {
  readonly confidence: number;
  readonly label: string;
}

/** Response for the topic detection. */
export interface TopicResponse {
  readonly confidence: number;
  readonly id?: string;
  readonly labels: readonly Label[];
  readonly language: string;
  readonly text?: string;
  readonly topic: string;
}

/** One remaining quota entry of the user account. */
export interface QuotaEntry {
  readonly key?: number;
}

/** Information about the current user account. */
export interface AccountInfo {
  readonly remainingQuotas?: readonly QuotaEntry[];
  readonly type?: string;
}

/** Constructor options for {@link GeneeaClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key (`user_key`), sent as `Authorization: user_key <API_KEY>`. */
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

const DEFAULT_BASE_URL = "https://api.geneea.com";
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

function analysisQuery(params: AnalysisParams): Record<string, QueryValue> {
  return {
    id: params.id,
    text: params.text,
    url: params.url,
    extractor: params.extractor,
    language: params.language,
    returnTextInfo: params.returnTextInfo,
  };
}

function analysisBody(request: AnalysisRequest): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (request.id !== undefined) body["id"] = request.id;
  if (request.text !== undefined) body["text"] = request.text;
  if (request.url !== undefined) body["url"] = request.url;
  if (request.extractor !== undefined) body["extractor"] = request.extractor;
  if (request.language !== undefined) body["language"] = request.language;
  if (request.returnTextInfo !== undefined) body["returnTextInfo"] = request.returnTextInfo;
  if (request.options !== undefined) body["options"] = request.options;
  return body;
}

/**
 * Typed client for the Geneea Natural Language Processing API.
 *
 * @example
 * const client = new GeneeaClient({ apiKey: process.env.USER_KEY });
 * const sentiment = await client.sentimentGet({ text: "Great tool!" });
 */
export class GeneeaClient {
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

  /** `GET /account` — information about the current user account. */
  async getInfo(options: RequestOptions = {}): Promise<AccountInfo> {
    return this.request<AccountInfo>("GET", "/account", {}, undefined, options);
  }

  /** `GET /s1/correction` — text correction (diacritization) of a document. */
  async correctionGet(
    params: CorrectionParams = {},
    options: RequestOptions = {}
  ): Promise<CorrectionResponse> {
    return this.request<CorrectionResponse>(
      "GET",
      "/s1/correction",
      { ...analysisQuery(params), diacritize: params.diacritize },
      undefined,
      options
    );
  }

  /** `POST /s1/correction` — text correction (diacritization) of a document. */
  async correctionPost(
    request: CorrectionRequest = {},
    options: RequestOptions = {}
  ): Promise<CorrectionResponse> {
    return this.request<CorrectionResponse>(
      "POST",
      "/s1/correction",
      {},
      { ...analysisBody(request), diacritize: request.diacritize },
      options
    );
  }

  /** `GET /s1/entities` — named-entity recognition on the given document. */
  async entitiesGet(
    params: AnalysisParams = {},
    options: RequestOptions = {}
  ): Promise<EntitiesResponse> {
    return this.request<EntitiesResponse>("GET", "/s1/entities", analysisQuery(params), undefined, options);
  }

  /** `POST /s1/entities` — named-entity recognition on the given document. */
  async entitiesPost(
    request: AnalysisRequest = {},
    options: RequestOptions = {}
  ): Promise<EntitiesResponse> {
    return this.request<EntitiesResponse>("POST", "/s1/entities", {}, analysisBody(request), options);
  }

  /** `GET /s1/lemmatize` — lemmatization of the given document. */
  async lemmatizeGet(
    params: AnalysisParams = {},
    options: RequestOptions = {}
  ): Promise<LemmatizeResponse> {
    return this.request<LemmatizeResponse>("GET", "/s1/lemmatize", analysisQuery(params), undefined, options);
  }

  /** `POST /s1/lemmatize` — lemmatization of the given document. */
  async lemmatizePost(
    request: AnalysisRequest = {},
    options: RequestOptions = {}
  ): Promise<LemmatizeResponse> {
    return this.request<LemmatizeResponse>("POST", "/s1/lemmatize", {}, analysisBody(request), options);
  }

  /** `GET /s1/sentiment` — sentiment analysis on the given document. */
  async sentimentGet(
    params: AnalysisParams = {},
    options: RequestOptions = {}
  ): Promise<SentimentResponse> {
    return this.request<SentimentResponse>("GET", "/s1/sentiment", analysisQuery(params), undefined, options);
  }

  /** `POST /s1/sentiment` — sentiment analysis on the given document. */
  async sentimentPost(
    request: AnalysisRequest = {},
    options: RequestOptions = {}
  ): Promise<SentimentResponse> {
    return this.request<SentimentResponse>("POST", "/s1/sentiment", {}, analysisBody(request), options);
  }

  /** `GET /s1/topic` — topic detection on the given document. */
  async topicGet(params: AnalysisParams = {}, options: RequestOptions = {}): Promise<TopicResponse> {
    return this.request<TopicResponse>("GET", "/s1/topic", analysisQuery(params), undefined, options);
  }

  /** `POST /s1/topic` — topic detection on the given document. */
  async topicPost(
    request: AnalysisRequest = {},
    options: RequestOptions = {}
  ): Promise<TopicResponse> {
    return this.request<TopicResponse>("POST", "/s1/topic", {}, analysisBody(request), options);
  }

  /** `GET /status` — status of the Interpretor service (plain text or JSON string). */
  async getStatus(options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/status", {}, undefined, options, true);
  }

  /** Dispatch an arbitrary operation listed in {@link SDK_ENDPOINTS}. */
  async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> = {},
    body?: Record<string, unknown>,
    options: RequestOptions = {},
    asText = false
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const upperMethod = method.toUpperCase();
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
        if (this.apiKey !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`user_key ${this.apiKey}`));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method: upperMethod, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = asText && response.ok ? text : parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${upperMethod} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new GeneeaClient(options)`. */
export function createClient(options: ClientOptions = {}): GeneeaClient {
  return new GeneeaClient(options);
}
