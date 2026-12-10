/**
 * Zero-dependency TypeScript SDK for the Fun Generators Trivia API
 * (`apisguru-apis-fungenerators.com-trivia-1.5-swagger`).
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
  { method: "DELETE", path: "/trivia", operationId: "deleteTrivia" },
  { method: "GET", path: "/trivia", operationId: "getTrivia" },
  { method: "PUT", path: "/trivia", operationId: "createTrivia" },
  { method: "GET", path: "/trivia/categories", operationId: "listTriviaCategories" },
  { method: "GET", path: "/trivia/random", operationId: "getRandomTrivia" },
  { method: "GET", path: "/trivia/search", operationId: "searchTrivia" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Envelope describing how many records the API returned. */
export interface ApiSuccess {
  readonly total: number;
}

/** A trivia question/answer record. */
export interface TriviaEntry {
  readonly id: string;
  readonly question: string;
  readonly category: string;
  readonly category_name: string;
  readonly answer: readonly string[];
  readonly subcategory?: string | null;
}

/** Payload of `GET /trivia`, `GET /trivia/categories` and `GET /trivia/random`. */
export interface TriviaListResponse {
  readonly success: ApiSuccess;
  readonly contents: readonly TriviaEntry[];
}

/** Payload of `DELETE /trivia` and `PUT /trivia`. */
export interface TriviaMutationResponse {
  readonly success: ApiSuccess;
  readonly contents: {
    readonly id?: string;
    readonly mesg?: string;
  };
}

/** Payload of `GET /trivia/search`. */
export interface TriviaSearchResponse {
  readonly success: ApiSuccess;
  readonly contents: {
    readonly trivia: string;
    readonly id: string;
    readonly category: string;
    readonly subcategory: string | null;
  };
}

/** Parameters accepted by {@link OrchidClient.deleteTrivia}. */
export interface DeleteTriviaParams {
  id: string;
}

/** Parameters accepted by {@link OrchidClient.getTrivia}. */
export interface GetTriviaParams {
  id?: string;
}

/** Parameters accepted by {@link OrchidClient.createTrivia}. */
export interface CreateTriviaParams {
  question: string;
  category: string;
  answer: string;
}

/** Parameters accepted by {@link OrchidClient.listTriviaCategories}. */
export interface ListCategoriesParams {
  start?: number;
}

/** Parameters accepted by {@link OrchidClient.getRandomTrivia}. */
export interface RandomTriviaParams {
  category?: string;
}

/** Parameters accepted by {@link OrchidClient.searchTrivia}. */
export interface SearchTriviaParams {
  query?: string;
  category?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API secret sent in the `X-Fungenerators-Api-Secret` header. */
  apiSecret?: string;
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

const DEFAULT_BASE_URL = "https://api.fungenerators.com";
const SECRET_HEADER = "X-Fungenerators-Api-Secret";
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
 * Typed client for the Fun Generators Trivia API.
 *
 * @example
 * const client = new OrchidClient({ apiSecret: process.env.FUNGENERATORS_SECRET });
 * const random = await client.getRandomTrivia({ category: "sports" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiSecret: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiSecret = options.apiSecret;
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

  /** `DELETE /trivia` — delete the trivia entry with the given id. */
  async deleteTrivia(
    params: DeleteTriviaParams,
    options: RequestOptions = {}
  ): Promise<TriviaMutationResponse> {
    return this.request<TriviaMutationResponse>("DELETE", "/trivia", { id: params.id }, options);
  }

  /** `GET /trivia` — fetch a trivia entry, optionally for a given id. */
  async getTrivia(
    params: GetTriviaParams = {},
    options: RequestOptions = {}
  ): Promise<TriviaListResponse> {
    return this.request<TriviaListResponse>("GET", "/trivia", { id: params.id }, options);
  }

  /** `PUT /trivia` — create a trivia entry from a question, category and answer. */
  async createTrivia(
    params: CreateTriviaParams,
    options: RequestOptions = {}
  ): Promise<TriviaMutationResponse> {
    return this.request<TriviaMutationResponse>(
      "PUT",
      "/trivia",
      { question: params.question, category: params.category, answer: params.answer },
      options
    );
  }

  /** `GET /trivia/categories` — list trivia categories, optionally from a start index. */
  async listTriviaCategories(
    params: ListCategoriesParams = {},
    options: RequestOptions = {}
  ): Promise<TriviaListResponse> {
    return this.request<TriviaListResponse>("GET", "/trivia/categories", { start: params.start }, options);
  }

  /** `GET /trivia/random` — fetch a random trivia question for an optional category. */
  async getRandomTrivia(
    params: RandomTriviaParams = {},
    options: RequestOptions = {}
  ): Promise<TriviaListResponse> {
    return this.request<TriviaListResponse>("GET", "/trivia/random", { category: params.category }, options);
  }

  /** `GET /trivia/search` — search trivia text, optionally limited to a category. */
  async searchTrivia(
    params: SearchTriviaParams = {},
    options: RequestOptions = {}
  ): Promise<TriviaSearchResponse> {
    return this.request<TriviaSearchResponse>(
      "GET",
      "/trivia/search",
      { query: params.query, category: params.category },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
        if (this.apiSecret !== undefined) {
          headers.set(SECRET_HEADER, sanitizeHeaderValue(this.apiSecret));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
