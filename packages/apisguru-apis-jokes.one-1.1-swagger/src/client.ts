/**
 * Zero-dependency TypeScript SDK for the Jokes One API
 * (`apisguru-apis-jokes.one-1.1-swagger`).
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
  { method: "GET", path: "/jod", operationId: "get_jod" },
  { method: "GET", path: "/jod/categories", operationId: "get_jod_categories" },
  { method: "DELETE", path: "/joke", operationId: "delete_joke" },
  { method: "GET", path: "/joke", operationId: "get_joke" },
  { method: "PATCH", path: "/joke", operationId: "patch_joke" },
  { method: "PUT", path: "/joke", operationId: "put_joke" },
  { method: "GET", path: "/joke/categories/search", operationId: "get_joke_categories_search" },
  { method: "GET", path: "/joke/list", operationId: "get_joke_list" },
  { method: "GET", path: "/joke/random", operationId: "get_joke_random" },
  { method: "GET", path: "/joke/search", operationId: "get_joke_search" },
  { method: "POST", path: "/joke/tags/add", operationId: "post_joke_tags_add" },
  { method: "POST", path: "/joke/tags/remove", operationId: "post_joke_tags_remove" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters accepted by a request. */
export type Query = Record<string, QueryValue>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `X-JokesOne-Api-Secret` header. */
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

const DEFAULT_BASE_URL = "https://api.jokes.one";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SECRET_HEADER = "X-JokesOne-Api-Secret";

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
      return text;
    }
    return text;
  }
}

/** Normalize a comma-separated tag list or array into a single query value. */
function normalizeTags(tags: string | readonly string[] | undefined): string | undefined {
  if (tags === undefined) {
    return undefined;
  }
  return typeof tags === "string" ? tags : tags.join(",");
}

/** Parameters for `GET /jod`. */
export interface JodParams {
  category?: string;
}

/** Parameters for `GET /joke` and `DELETE /joke`. */
export interface JokeIdParams {
  id?: string;
}

/** Parameters for `PATCH /joke`. */
export interface PatchJokeParams {
  id: string;
  title?: string;
  text?: string;
  author?: string;
  tags?: string | readonly string[];
}

/** Parameters for `PUT /joke`. */
export interface CreateJokeParams {
  title: string;
  text: string;
  author?: string;
  tags?: string | readonly string[];
}

/** Parameters for `GET /joke/categories/search` and `GET /joke/list`. */
export interface PagedParams {
  start?: number;
}

/** Parameters for `GET /joke/categories/search`. */
export interface CategorySearchParams extends PagedParams {
  query: string;
}

/** Parameters for `GET /joke/search`. */
export interface JokeSearchParams {
  category?: string;
  query?: string;
  minlength?: number;
  maxlength?: number;
  author?: string;
  private?: boolean;
}

/** Parameters for `POST /joke/tags/add` and `POST /joke/tags/remove`. */
export interface JokeTagsParams {
  id: string;
  tags: string | readonly string[];
}

/**
 * Typed client for the Jokes One API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.JOKES_ONE_KEY });
 * const random = await client.getRandomJoke();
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
  buildUrl(path: string, query?: Query): URL {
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

  /** `GET /jod` — joke of the day, optionally for a category. */
  getJokeOfTheDay(params: JodParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/jod", { category: params.category }, options);
  }

  /** `GET /jod/categories` — joke of the day categories. */
  getJodCategories(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/jod/categories", {}, options);
  }

  /** `DELETE /joke` — delete a joke owned by the caller. */
  deleteJoke(params: JokeIdParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/joke", { id: params.id }, options);
  }

  /** `GET /joke` — one joke by id. */
  getJoke(params: JokeIdParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/joke", { id: params.id }, options);
  }

  /** `PATCH /joke` — update an existing joke. */
  updateJoke(params: PatchJokeParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "PATCH",
      "/joke",
      {
        id: params.id,
        title: params.title,
        text: params.text,
        author: params.author,
        tags: normalizeTags(params.tags),
      },
      options
    );
  }

  /** `PUT /joke` — add a joke to the private collection. */
  createJoke(params: CreateJokeParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "PUT",
      "/joke",
      { title: params.title, text: params.text, author: params.author, tags: normalizeTags(params.tags) },
      options
    );
  }

  /** `GET /joke/categories/search` — joke categories matching a query term. */
  searchCategories(params: CategorySearchParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/joke/categories/search", { query: params.query, start: params.start }, options);
  }

  /** `GET /joke/list` — list the private joke collection. */
  listJokes(params: PagedParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/joke/list", { start: params.start }, options);
  }

  /** `GET /joke/random` — a random famous joke. */
  getRandomJoke(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/joke/random", {}, options);
  }

  /** `GET /joke/search` — search jokes with optional filters. */
  searchJokes(params: JokeSearchParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "GET",
      "/joke/search",
      {
        category: params.category,
        query: params.query,
        minlength: params.minlength,
        maxlength: params.maxlength,
        author: params.author,
        private: params.private,
      },
      options
    );
  }

  /** `POST /joke/tags/add` — add tags to a joke. */
  addJokeTags(params: JokeTagsParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/joke/tags/add", { id: params.id, tags: normalizeTags(params.tags) }, options);
  }

  /** `POST /joke/tags/remove` — remove tags from a joke. */
  removeJokeTags(params: JokeTagsParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/joke/tags/remove", { id: params.id, tags: normalizeTags(params.tags) }, options);
  }

  private async request<T = unknown>(
    method: string,
    path: string,
    query: Query,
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
          headers.set(SECRET_HEADER, sanitizeHeaderValue(this.apiKey));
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
