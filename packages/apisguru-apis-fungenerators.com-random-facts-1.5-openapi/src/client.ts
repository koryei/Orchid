/**
 * Zero-dependency TypeScript SDK for the Fun Generators Facts API
 * (`apisguru-apis-fungenerators.com-random-facts-1.5-openapi`).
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
  { method: "DELETE", path: "/fact", operationId: "deleteFact" },
  { method: "GET", path: "/fact", operationId: "getFact" },
  { method: "PUT", path: "/fact", operationId: "addFact" },
  { method: "GET", path: "/fact/categories", operationId: "listCategories" },
  { method: "GET", path: "/fact/fod", operationId: "getFactOfTheDay" },
  { method: "GET", path: "/fact/fod/categories", operationId: "listFactOfTheDayCategories" },
  { method: "GET", path: "/fact/numbers", operationId: "getNumberFact" },
  { method: "GET", path: "/fact/onthisday/born", operationId: "getBornOnThisDay" },
  { method: "GET", path: "/fact/onthisday/died", operationId: "getDiedOnThisDay" },
  { method: "GET", path: "/fact/onthisday/event", operationId: "getEventOnThisDay" },
  { method: "GET", path: "/fact/random", operationId: "getRandomFact" },
  { method: "GET", path: "/fact/search", operationId: "searchFacts" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Error envelope returned by the API for unauthorized or failed calls. */
export interface ApiErrorBody {
  readonly code?: number;
  readonly message?: string;
}

/** The `success` envelope shared by every response. */
export interface SuccessEnvelope {
  readonly success?: { readonly total?: number };
}

/** A stored fact record. */
export interface FactRecord {
  readonly fact?: string;
  readonly id?: string;
  readonly category?: string | null;
  readonly subcategory?: string | null;
}

/** Response returned by fact lookups, random facts and searches. */
export interface FactResponse extends SuccessEnvelope {
  readonly contents?: FactRecord;
  readonly copyright?: string;
  readonly error?: ApiErrorBody;
}

/** Response returned by mutations (add / delete). */
export interface MutationResponse extends SuccessEnvelope {
  readonly contents?: { readonly id?: string; readonly mesg?: string };
  readonly error?: ApiErrorBody;
}

/** One category entry. */
export interface CategoryRecord {
  readonly id?: string;
  readonly question?: string;
  readonly category?: string;
  readonly category_name?: string;
  readonly answer?: readonly string[];
}

/** Response returned by the category listing endpoint. */
export interface CategoriesResponse extends SuccessEnvelope {
  readonly contents?: readonly CategoryRecord[];
  readonly error?: ApiErrorBody;
}

/** One fact-of-the-day entry. */
export interface FactOfTheDayRecord {
  readonly description?: string;
  readonly language?: string;
  readonly background?: string;
  readonly category?: string;
  readonly date?: string;
  readonly fact?: string;
  readonly subcategory?: string;
}

/** Response returned by the fact-of-the-day endpoint. */
export interface FactOfTheDayResponse extends SuccessEnvelope {
  readonly contents?: {
    readonly facts?: readonly FactOfTheDayRecord[];
    readonly copyright?: string;
  };
  readonly error?: ApiErrorBody;
}

/** One fact-of-the-day category entry. */
export interface FactOfTheDayCategory {
  readonly name?: string;
  readonly description?: string;
  readonly language?: string;
  readonly background?: string;
}

/** Response returned by the fact-of-the-day category listing. */
export interface FactOfTheDayCategoriesResponse extends SuccessEnvelope {
  readonly contents?: {
    readonly categories?: readonly FactOfTheDayCategory[];
    readonly copyright?: string;
  };
  readonly error?: ApiErrorBody;
}

/** Response returned by the number fact endpoint. */
export interface NumberFactResponse extends SuccessEnvelope {
  readonly contents?: { readonly number?: number; readonly fact?: string };
  readonly copyright?: string;
  readonly error?: ApiErrorBody;
}

/** One person returned by the born / died endpoints. */
export interface PersonRecord {
  readonly name?: string;
  readonly occupation?: string;
  readonly notable?: string | null;
  readonly born?: string;
  readonly died?: string;
}

/** Response returned by the born / died endpoints. */
export interface PersonListResponse extends SuccessEnvelope {
  readonly contents?: readonly PersonRecord[];
  readonly error?: ApiErrorBody;
}

/** One historic event returned by the event endpoint. */
export interface EventRecord {
  readonly id?: string;
  readonly day?: string;
  readonly month?: string;
  readonly year?: string;
  readonly date?: string;
  readonly event_type?: string;
  readonly event?: string;
}

/** Response returned by the event endpoint. */
export interface EventResponse extends SuccessEnvelope {
  readonly contents?: EventRecord;
  readonly error?: ApiErrorBody;
}

/** Parameters accepted by {@link OrchidClient.getFact}. */
export interface GetFactParams {
  /** ID of the fact to fetch. */
  id?: string;
}

/** Parameters accepted by {@link OrchidClient.addFact}. */
export interface AddFactParams {
  /** Fact text. */
  fact: string;
  /** Category of the fact. */
  category: string;
  /** Sub category of the fact. */
  subcategory: string;
  /** Tags. */
  tags: string;
}

/** Parameters accepted by {@link OrchidClient.listCategories}. */
export interface ListCategoriesParams {
  /** Pagination start offset. */
  start?: number;
}

/** Parameters accepted by {@link OrchidClient.getFactOfTheDay}. */
export interface FactOfTheDayParams {
  /** Category from `/fact/fod/categories`. */
  category?: string;
}

/** Parameters accepted by {@link OrchidClient.getNumberFact}. */
export interface NumberFactParams {
  /** Number value. */
  number: number;
}

/** Parameters accepted by the on-this-day operations. */
export interface OnThisDayParams {
  /** Month (1-12), defaults to the current month. */
  month?: string;
  /** Day of the month, defaults to today. */
  day?: string;
}

/** Parameters accepted by {@link OrchidClient.getRandomFact}. */
export interface RandomFactParams {
  /** Category to get the fact from. */
  category?: string;
  /** Sub category to get the fact from. */
  subcategory?: string;
}

/** Parameters accepted by {@link OrchidClient.searchFacts}. */
export interface SearchFactsParams extends RandomFactParams {
  /** Text to search for in the facts. */
  query?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Value sent in the `X-Fungenerators-Api-Secret` header. */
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

const DEFAULT_BASE_URL = "https://api.fungenerators.com";
const API_KEY_HEADER = "X-Fungenerators-Api-Secret";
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
 * Typed client for the Fun Generators Facts API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.FACTS_API_SECRET });
 * const fact = await client.getRandomFact({ category: "science" });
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

  /** `DELETE /fact` - delete a fact entry identified by id. */
  deleteFact(id: string, options: RequestOptions = {}): Promise<MutationResponse> {
    return this.request<MutationResponse>("DELETE", "/fact", { id }, options);
  }

  /** `GET /fact` - fetch a fact belonging to the id. */
  getFact(params: GetFactParams = {}, options: RequestOptions = {}): Promise<FactResponse> {
    return this.request<FactResponse>("GET", "/fact", { id: params.id }, options);
  }

  /** `PUT /fact` - add a fact to the private collection. */
  addFact(params: AddFactParams, options: RequestOptions = {}): Promise<MutationResponse> {
    return this.request<MutationResponse>(
      "PUT",
      "/fact",
      {
        fact: params.fact,
        category: params.category,
        subcategory: params.subcategory,
        tags: params.tags,
      },
      options
    );
  }

  /** `GET /fact/categories` - list fact categories. */
  listCategories(
    params: ListCategoriesParams = {},
    options: RequestOptions = {}
  ): Promise<CategoriesResponse> {
    return this.request<CategoriesResponse>("GET", "/fact/categories", { start: params.start }, options);
  }

  /** `GET /fact/fod` - fact of the day for a category. */
  getFactOfTheDay(
    params: FactOfTheDayParams = {},
    options: RequestOptions = {}
  ): Promise<FactOfTheDayResponse> {
    return this.request<FactOfTheDayResponse>("GET", "/fact/fod", { category: params.category }, options);
  }

  /** `GET /fact/fod/categories` - supported fact of the day categories. */
  listFactOfTheDayCategories(options: RequestOptions = {}): Promise<FactOfTheDayCategoriesResponse> {
    return this.request<FactOfTheDayCategoriesResponse>("GET", "/fact/fod/categories", {}, options);
  }

  /** `GET /fact/numbers` - random fact about a number. */
  getNumberFact(params: NumberFactParams, options: RequestOptions = {}): Promise<NumberFactResponse> {
    return this.request<NumberFactResponse>("GET", "/fact/numbers", { number: params.number }, options);
  }

  /** `GET /fact/onthisday/born` - person born on a given day and month. */
  getBornOnThisDay(
    params: OnThisDayParams = {},
    options: RequestOptions = {}
  ): Promise<PersonListResponse> {
    return this.request<PersonListResponse>(
      "GET",
      "/fact/onthisday/born",
      { month: params.month, day: params.day },
      options
    );
  }

  /** `GET /fact/onthisday/died` - person who died on a given day and month. */
  getDiedOnThisDay(
    params: OnThisDayParams = {},
    options: RequestOptions = {}
  ): Promise<PersonListResponse> {
    return this.request<PersonListResponse>(
      "GET",
      "/fact/onthisday/died",
      { month: params.month, day: params.day },
      options
    );
  }

  /** `GET /fact/onthisday/event` - historic event on a given day and month. */
  getEventOnThisDay(
    params: OnThisDayParams = {},
    options: RequestOptions = {}
  ): Promise<EventResponse> {
    return this.request<EventResponse>(
      "GET",
      "/fact/onthisday/event",
      { month: params.month, day: params.day },
      options
    );
  }

  /** `GET /fact/random` - random fact for category and subcategory. */
  getRandomFact(params: RandomFactParams = {}, options: RequestOptions = {}): Promise<FactResponse> {
    return this.request<FactResponse>(
      "GET",
      "/fact/random",
      { category: params.category, subcategory: params.subcategory },
      options
    );
  }

  /** `GET /fact/search` - search facts by text, category and subcategory. */
  searchFacts(params: SearchFactsParams = {}, options: RequestOptions = {}): Promise<FactResponse> {
    return this.request<FactResponse>(
      "GET",
      "/fact/search",
      { query: params.query, category: params.category, subcategory: params.subcategory },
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
        if (this.apiKey !== undefined) {
          headers.set(API_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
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
