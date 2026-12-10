/**
 * Zero-dependency TypeScript SDK for the Perspective Comment Analyzer API
 * (`apisguru-apis-googleapis.com-commentanalyzer-v1alpha1-openapi`).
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
  { method: "POST", path: "/v1alpha1/comments:analyze", operationId: "commentanalyzer.comments.analyze" },
  {
    method: "POST",
    path: "/v1alpha1/comments:suggestscore",
    operationId: "commentanalyzer.comments.suggestscore",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Score type shared by `Score` and `AttributeParameters`. */
export type ScoreType = "SCORE_TYPE_UNSPECIFIED" | "PROBABILITY" | "STD_DEV_SCORE" | "PERCENTILE" | "RAW";

/** Text entry type enumeration of the `TextEntry` schema. */
export type TextType = "TEXT_TYPE_UNSPECIFIED" | "PLAIN_TEXT" | "HTML";

/** Represents a body of text. */
export interface TextEntry {
  readonly text?: string;
  readonly type?: TextType;
}

/** Configurable parameters for attribute scoring. */
export interface AttributeParameters {
  readonly scoreThreshold?: number;
  readonly scoreType?: ScoreType;
}

/** Analysis scores are described by a value and a ScoreType. */
export interface Score {
  readonly type?: ScoreType;
  readonly value?: number;
}

/** This is a single score for a given span of text. */
export interface SpanScore {
  readonly begin?: number;
  readonly end?: number;
  readonly score?: Score;
}

/** This holds score values for a single attribute. */
export interface AttributeScores {
  readonly spanScores?: readonly SpanScore[];
  readonly summaryScore?: Score;
}

/** A type of context specific to a comment left on a single-threaded board. */
export interface ArticleAndParentComment {
  readonly article?: TextEntry;
  readonly parentComment?: TextEntry;
}

/** Context a comment is referencing or replying to. */
export interface Context {
  readonly articleAndParentComment?: ArticleAndParentComment;
  readonly entries?: readonly TextEntry[];
}

/** The comment analysis request message. */
export interface AnalyzeCommentRequest {
  readonly clientToken?: string;
  readonly comment?: TextEntry;
  readonly communityId?: string;
  readonly context?: Context;
  readonly doNotStore?: boolean;
  readonly dropUnsupportedAttributes?: boolean;
  readonly languages?: readonly string[];
  readonly requestedAttributes?: Record<string, AttributeParameters>;
  readonly sessionId?: string;
  readonly spanAnnotations?: boolean;
}

/** The comment analysis response message. */
export interface AnalyzeCommentResponse {
  readonly attributeScores?: Record<string, AttributeScores>;
  readonly clientToken?: string;
  readonly detectedLanguages?: readonly string[];
  readonly languages?: readonly string[];
}

/** The comment score suggestion request message. */
export interface SuggestCommentScoreRequest {
  readonly attributeScores?: Record<string, AttributeScores>;
  readonly clientToken?: string;
  readonly comment?: TextEntry;
  readonly communityId?: string;
  readonly context?: Context;
  readonly languages?: readonly string[];
  readonly sessionId?: string;
}

/** The comment score suggestion response message. */
export interface SuggestCommentScoreResponse {
  readonly clientToken?: string;
  readonly detectedLanguages?: readonly string[];
  readonly requestedLanguages?: readonly string[];
}

/** Google discovery-style system query parameters accepted by both operations. */
export interface SystemParams {
  readonly alt?: "json" | "media" | "proto";
  readonly fields?: string;
  readonly key?: string;
  readonly oauthToken?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadType?: string;
  readonly uploadProtocol?: string;
  readonly callback?: string;
  readonly accessToken?: string;
  readonly xgafv?: "1" | "2";
}

/** Parameters accepted by {@link OrchidClient.analyzeComment}. */
export interface AnalyzeCommentParams extends SystemParams {
  readonly body: AnalyzeCommentRequest;
}

/** Parameters accepted by {@link OrchidClient.suggestCommentScore}. */
export interface SuggestCommentScoreParams extends SystemParams {
  readonly body: SuggestCommentScoreRequest;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://commentanalyzer.googleapis.com";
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

function systemQuery(params: SystemParams, apiKey: string | undefined): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key ?? apiKey,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Perspective Comment Analyzer API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const result = await client.analyzeComment({
 *   body: { comment: { text: "You are amazing!" }, requestedAttributes: { TOXICITY: {} } },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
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

  /** `POST /v1alpha1/comments:analyze` — score a comment for requested attributes. */
  async analyzeComment(
    params: AnalyzeCommentParams,
    options: RequestOptions = {}
  ): Promise<AnalyzeCommentResponse> {
    return this.request<AnalyzeCommentResponse>(
      "POST",
      "/v1alpha1/comments:analyze",
      systemQuery(params, this.apiKey),
      params.body,
      options
    );
  }

  /** `POST /v1alpha1/comments:suggestscore` — submit comment scores as training data. */
  async suggestCommentScore(
    params: SuggestCommentScoreParams,
    options: RequestOptions = {}
  ): Promise<SuggestCommentScoreResponse> {
    return this.request<SuggestCommentScoreResponse>(
      "POST",
      "/v1alpha1/comments:suggestscore",
      systemQuery(params, this.apiKey),
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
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
        headers.set("Content-Type", "application/json");
        if (this.accessToken !== undefined && query["access_token"] === undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
