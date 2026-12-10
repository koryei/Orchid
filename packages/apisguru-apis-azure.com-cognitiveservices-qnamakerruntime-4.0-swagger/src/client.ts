/**
 * Zero-dependency TypeScript SDK for the QnAMaker Runtime API
 * (`apisguru-apis-azure.com-cognitiveservices-qnamakerruntime-4.0-swagger`).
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
  {
    method: "POST",
    path: "/knowledgebases/{kbId}/generateAnswer",
    operationId: "Runtime_GenerateAnswer",
  },
  {
    method: "POST",
    path: "/knowledgebases/{kbId}/train",
    operationId: "Runtime_Train",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Name/value pair of metadata attached to a QnA. */
export interface MetadataDTO {
  readonly name: string;
  readonly value: string;
}

/** Context associated with a QnA. */
export interface ContextDTO {
  readonly isContextOnly?: boolean;
  readonly prompts?: readonly PromptDTO[];
}

/** Q-A object. */
export interface QnADTO {
  readonly answer: string;
  readonly questions: readonly string[];
  readonly context?: ContextDTO;
  readonly id?: number;
  readonly metadata?: readonly MetadataDTO[];
  readonly source?: string;
}

/** Prompt for an answer. */
export interface PromptDTO {
  readonly displayOrder?: number;
  readonly displayText?: string;
  readonly qna?: QnADTO;
  readonly qnaId?: number;
}

/** Context object with previous QnA's information. */
export interface QueryContextDTO {
  readonly previousQnaId?: string;
  readonly previousUserQuery?: string;
}

/** POST body schema to query the knowledgebase. */
export interface QueryDTO {
  readonly context?: QueryContextDTO;
  readonly isTest?: boolean;
  readonly qnaId?: string;
  readonly question?: string;
  readonly rankerType?: string;
  readonly scoreThreshold?: number;
  readonly strictFilters?: readonly MetadataDTO[];
  readonly top?: number;
  readonly userId?: string;
}

/** Active learning feedback record. */
export interface FeedbackRecordDTO {
  readonly qnaId?: number;
  readonly userId?: string;
  readonly userQuestion?: string;
}

/** Active learning feedback records. */
export interface FeedbackRecordsDTO {
  readonly feedbackRecords?: readonly FeedbackRecordDTO[];
}

/** Represents a search result. */
export interface QnASearchResult {
  readonly answer?: string;
  readonly context?: ContextDTO;
  readonly id?: number;
  readonly metadata?: readonly MetadataDTO[];
  readonly questions?: readonly string[];
  readonly score?: number;
  readonly source?: string;
}

/** Represents a list of question answers. */
export interface QnASearchResultList {
  readonly answers?: readonly QnASearchResult[];
}

/** Human readable error code. */
export type ErrorCode =
  | "BadArgument"
  | "Forbidden"
  | "NotFound"
  | "KbNotFound"
  | "Unauthorized"
  | "Unspecified"
  | "EndpointKeysError"
  | "QuotaExceeded"
  | "QnaRuntimeError"
  | "SKULimitExceeded"
  | "OperationNotFound"
  | "ServiceError"
  | "ValidationFailure"
  | "ExtractionFailure";

/** An object containing more specific information about an error. */
export interface InnerErrorModel {
  readonly code?: string;
  readonly innerError?: InnerErrorModel;
}

/** The error object. */
export interface ErrorModel {
  readonly code: ErrorCode;
  readonly details?: readonly ErrorModel[];
  readonly innerError?: InnerErrorModel;
  readonly message?: string;
  readonly target?: string;
}

/** Error response envelope. */
export interface ErrorResponse {
  readonly error?: ErrorModel;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Endpoint key sent in the `Authorization` header. */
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathSegment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the QnAMaker Runtime API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.QNAMAKER_KEY });
 * const answers = await client.generateAnswer("kb-id", { question: "How do I deploy?" });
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

  /**
   * `POST /knowledgebases/{kbId}/generateAnswer` — query the knowledgebase.
   */
  async generateAnswer(
    kbId: string,
    body: QueryDTO,
    options: RequestOptions = {}
  ): Promise<QnASearchResultList> {
    const path = `/knowledgebases/${pathSegment(kbId, "kbId")}/generateAnswer`;
    return this.request<QnASearchResultList>("POST", path, body, options);
  }

  /**
   * `POST /knowledgebases/{kbId}/train` — add active-learning suggestions to
   * the knowledgebase.
   */
  async train(
    kbId: string,
    body: FeedbackRecordsDTO,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = `/knowledgebases/${pathSegment(kbId, "kbId")}/train`;
    await this.request<undefined>("POST", path, body, options);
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
        if (this.apiKey !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.apiKey));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: JSON.stringify(body ?? {}),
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
