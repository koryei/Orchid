/**
 * Zero-dependency TypeScript SDK for the Vestorly API
 * (`apisguru-apis-vestorly.com-1.0.0-swagger`).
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
  { method: "GET", path: "/advisors/{id}", operationId: "findAdvisorByID" },
  { method: "GET", path: "/article_phrases", operationId: "findArticlePhrases" },
  { method: "GET", path: "/articles", operationId: "findArticles" },
  { method: "GET", path: "/articles/{id}", operationId: "findArticleByID" },
  { method: "GET", path: "/custom_feed_filters", operationId: "findCustomFeedFilters" },
  { method: "POST", path: "/custom_feed_filters", operationId: "createCustomFeedFilter" },
  { method: "DELETE", path: "/custom_feed_filters/{id}", operationId: "deleteCustomFeedFilter" },
  { method: "GET", path: "/custom_feed_filters/{id}", operationId: "findCustomFeedFilterByID" },
  { method: "PUT", path: "/custom_feed_filters/{id}", operationId: "updateCustomFeedFilterById" },
  { method: "GET", path: "/custom_feeds", operationId: "findCustomFeeds" },
  { method: "POST", path: "/custom_feeds", operationId: "createCustomFeed" },
  { method: "DELETE", path: "/custom_feeds/{id}", operationId: "deleteCustomFeed" },
  { method: "GET", path: "/custom_feeds/{id}", operationId: "findCustomFeedByID" },
  { method: "PUT", path: "/custom_feeds/{id}", operationId: "updateCategoryById" },
  { method: "GET", path: "/custom_feeds/{id}/articles", operationId: "findCustomFeedArticles" },
  { method: "POST", path: "/custom_feeds/{id}/duplicates", operationId: "duplicateCustomFeed" },
  { method: "GET", path: "/events", operationId: "findEvents" },
  { method: "POST", path: "/events", operationId: "createEvent" },
  { method: "GET", path: "/events/{id}", operationId: "findEventByID" },
  { method: "GET", path: "/groups", operationId: "findGroups" },
  { method: "POST", path: "/groups", operationId: "createGroup" },
  { method: "DELETE", path: "/groups/{id}", operationId: "deleteGroup" },
  { method: "GET", path: "/groups/{id}", operationId: "findGroupByID" },
  { method: "PUT", path: "/groups/{id}", operationId: "updateGroupById" },
  { method: "GET", path: "/member_events", operationId: "findMemberEvents" },
  { method: "GET", path: "/member_reports", operationId: "findMemberReports" },
  { method: "GET", path: "/members", operationId: "findMembers" },
  { method: "POST", path: "/members", operationId: "createMember" },
  { method: "GET", path: "/members/{id}", operationId: "findMemberByID" },
  { method: "PUT", path: "/members/{id}", operationId: "updateMemberByID" },
  { method: "GET", path: "/newsletter_settings", operationId: "findNewsletterSettings" },
  { method: "GET", path: "/newsletter_settings/{id}", operationId: "findNewsletterSettingsByID" },
  { method: "PUT", path: "/newsletter_settings/{id}", operationId: "updateNewsletterSettingsByID" },
  { method: "GET", path: "/newsletters", operationId: "findNewsletters" },
  { method: "GET", path: "/newsletters/{id}", operationId: "getNewsletterByID" },
  { method: "PUT", path: "/newsletters/{id}", operationId: "updateNewsletterByID" },
  { method: "GET", path: "/posts", operationId: "findPosts" },
  { method: "POST", path: "/posts", operationId: "createPost" },
  { method: "GET", path: "/posts/{id}", operationId: "getPostByID" },
  { method: "PUT", path: "/posts/{id}", operationId: "updatePostByID" },
  { method: "GET", path: "/seed_custom_feeds", operationId: "findSeedCustomFeeds" },
  { method: "POST", path: "/seed_custom_feeds", operationId: "createSeedCustomFeed" },
  { method: "DELETE", path: "/seed_custom_feeds/{id}", operationId: "deleteSeedCustomFeed" },
  { method: "GET", path: "/seed_custom_feeds/{id}", operationId: "findSeedCustomFeedByID" },
  { method: "PUT", path: "/seed_custom_feeds/{id}", operationId: "updateSeedCustomFeedById" },
  { method: "POST", path: "/sessions", operationId: "login" },
  { method: "DELETE", path: "/sessions/{id}", operationId: "logout" },
  { method: "GET", path: "/sources", operationId: "findSources" },
  { method: "POST", path: "/sources", operationId: "createSource" },
  { method: "GET", path: "/sources/{id}", operationId: "getSourceByID" },
  { method: "PUT", path: "/sources/{id}", operationId: "updateSourceByID" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON payload. */
export type Json = Record<string, unknown>;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

/** Low-level call description accepted by {@link OrchidClient.call}. */
export interface CallOptions extends RequestOptions {
  path?: Record<string, string | number>;
  query?: object;
  body?: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** Vestorly auth token sent as `vestorly_auth`. */
  authToken?: string;
  /** OAuth token sent as `access_token`. */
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

export interface Advisor extends Json {
  id?: string;
  name?: string;
}

export interface Article extends Json {
  _id?: string;
  title?: string;
}

export interface CustomFeed extends Json {
  _id?: string;
  label?: string;
}

export interface Group extends Json {
  _id?: string;
  name?: string;
}

export interface Member extends Json {
  _id?: string;
  email?: string;
}

export interface Newsletter extends Json {
  _id?: string;
}

export interface Post extends Json {
  _id?: string;
  title?: string;
}

export interface Source extends Json {
  _id?: string;
  name?: string;
}

export interface Event extends Json {
  _id?: string;
  type?: string;
}

export interface Session extends Json {
  _id?: string;
  "vestorly-auth"?: string;
}

/** Shared auth query parameters accepted by every secured operation. */
export interface AuthQuery {
  vestorly_auth?: string;
  access_token?: string;
}

export interface ArticlePhrasesQuery extends AuthQuery {
  text_search?: string;
  size?: number;
  from?: number;
}

export interface ArticlesQuery extends AuthQuery {
  limit?: number;
  text_query?: string;
  sort_direction?: string;
  sort_by?: string;
}

export interface CustomFeedArticlesQuery extends AuthQuery {
  limit?: number;
  sort_by?: string;
  start?: number;
  created_at_gte_days_ago?: string;
  text_query?: string;
}

export interface MembersQuery extends AuthQuery {
  start?: number;
  limit?: number;
}

export interface PostsQuery extends AuthQuery {
  text_query?: string;
  external_url?: string;
  is_published?: string;
}

export interface LoginQuery {
  username: string;
  password: string;
}

export interface LogoutQuery {
  vestorly_auth?: string;
}

const DEFAULT_BASE_URL = "https://staging.vestorly.com/api/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function toQuery(input: object | undefined): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(input ?? {})) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean" || value === null) {
      out[key] = value;
    }
  }
  return out;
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
 * Typed client for the Vestorly API.
 *
 * @example
 * const client = new OrchidClient({ authToken: process.env.VESTORLY_AUTH });
 * const { advisors } = await client.findAdvisorByID("abc");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly authToken: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authToken = options.authToken;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams?: Record<string, string | number>, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const resolved = relative.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const url = new URL(`${base}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any operation by method and path template. */
  async call<T>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const query: Record<string, QueryValue> = {};
    if (this.authToken !== undefined) {
      query.vestorly_auth = this.authToken;
    }
    if (this.accessToken !== undefined) {
      query.access_token = this.accessToken;
    }
    for (const [key, value] of Object.entries(toQuery(options.query))) {
      if (value !== undefined) {
        query[key] = value;
      }
    }
    const url = this.buildUrl(path, options.path, query);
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        let bodyText: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          bodyText = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, { method, headers, body: bodyText, signal: controller.signal });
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
        if (options.signal?.aborted === true) {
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

  // --- advisors -----------------------------------------------------------
  findAdvisorByID(id: string, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Advisor> {
    return this.call<Advisor>("GET", "/advisors/{id}", { ...options, path: { id }, query });
  }

  // --- articles -----------------------------------------------------------
  findArticlePhrases(query: ArticlePhrasesQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/article_phrases", { ...options, query });
  }

  findArticles(query: ArticlesQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/articles", { ...options, query });
  }

  findArticleByID(id: string, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/articles/{id}", { ...options, path: { id }, query });
  }

  // --- custom feed filters ------------------------------------------------
  findCustomFeedFilters(query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/custom_feed_filters", { ...options, query });
  }

  createCustomFeedFilter(body: Json, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("POST", "/custom_feed_filters", { ...options, query, body });
  }

  deleteCustomFeedFilter(id: string, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("DELETE", "/custom_feed_filters/{id}", { ...options, path: { id }, query });
  }

  findCustomFeedFilterByID(id: string, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/custom_feed_filters/{id}", { ...options, path: { id }, query });
  }

  updateCustomFeedFilterById(id: string, body: Json, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("PUT", "/custom_feed_filters/{id}", { ...options, path: { id }, query, body });
  }

  // --- custom feeds -------------------------------------------------------
  findCustomFeeds(query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/custom_feeds", { ...options, query });
  }

  createCustomFeed(body: Json, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("POST", "/custom_feeds", { ...options, query, body });
  }

  deleteCustomFeed(id: string, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("DELETE", "/custom_feeds/{id}", { ...options, path: { id }, query });
  }

  findCustomFeedByID(id: string, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/custom_feeds/{id}", { ...options, path: { id }, query });
  }

  updateCategoryById(id: string, body: Json, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("PUT", "/custom_feeds/{id}", { ...options, path: { id }, query, body });
  }

  findCustomFeedArticles(id: string, query: CustomFeedArticlesQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/custom_feeds/{id}/articles", { ...options, path: { id }, query });
  }

  duplicateCustomFeed(id: string, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("POST", "/custom_feeds/{id}/duplicates", { ...options, path: { id }, query });
  }

  // --- events -------------------------------------------------------------
  findEvents(query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/events", { ...options, query });
  }

  createEvent(body: Json, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("POST", "/events", { ...options, query, body });
  }

  findEventByID(id: string, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/events/{id}", { ...options, path: { id }, query });
  }

  // --- groups -------------------------------------------------------------
  findGroups(query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/groups", { ...options, query });
  }

  createGroup(body: Json, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("POST", "/groups", { ...options, query, body });
  }

  deleteGroup(id: string, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("DELETE", "/groups/{id}", { ...options, path: { id }, query });
  }

  findGroupByID(id: string, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/groups/{id}", { ...options, path: { id }, query });
  }

  updateGroupById(id: string, body: Json, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("PUT", "/groups/{id}", { ...options, path: { id }, query, body });
  }

  // --- member analytics ---------------------------------------------------
  findMemberEvents(query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/member_events", { ...options, query });
  }

  findMemberReports(query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/member_reports", { ...options, query });
  }

  // --- members ------------------------------------------------------------
  findMembers(query: MembersQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/members", { ...options, query });
  }

  createMember(body: Json, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("POST", "/members", { ...options, query, body });
  }

  findMemberByID(id: string, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/members/{id}", { ...options, path: { id }, query });
  }

  updateMemberByID(id: string, body: Json, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("PUT", "/members/{id}", { ...options, path: { id }, query, body });
  }

  // --- newsletter settings ------------------------------------------------
  findNewsletterSettings(query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/newsletter_settings", { ...options, query });
  }

  findNewsletterSettingsByID(id: string, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/newsletter_settings/{id}", { ...options, path: { id }, query });
  }

  updateNewsletterSettingsByID(id: string, body: Json, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("PUT", "/newsletter_settings/{id}", { ...options, path: { id }, query, body });
  }

  // --- newsletters --------------------------------------------------------
  findNewsletters(query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/newsletters", { ...options, query });
  }

  getNewsletterByID(id: string, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/newsletters/{id}", { ...options, path: { id }, query });
  }

  updateNewsletterByID(id: string, body: Json, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("PUT", "/newsletters/{id}", { ...options, path: { id }, query, body });
  }

  // --- posts --------------------------------------------------------------
  findPosts(query: PostsQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/posts", { ...options, query });
  }

  createPost(body: Json, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("POST", "/posts", { ...options, query, body });
  }

  getPostByID(id: string, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/posts/{id}", { ...options, path: { id }, query });
  }

  updatePostByID(id: string, body: Json, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("PUT", "/posts/{id}", { ...options, path: { id }, query, body });
  }

  // --- seed custom feeds --------------------------------------------------
  findSeedCustomFeeds(query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/seed_custom_feeds", { ...options, query });
  }

  createSeedCustomFeed(body: Json, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("POST", "/seed_custom_feeds", { ...options, query, body });
  }

  deleteSeedCustomFeed(id: string, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("DELETE", "/seed_custom_feeds/{id}", { ...options, path: { id }, query });
  }

  findSeedCustomFeedByID(id: string, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/seed_custom_feeds/{id}", { ...options, path: { id }, query });
  }

  updateSeedCustomFeedById(id: string, body: Json, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("PUT", "/seed_custom_feeds/{id}", { ...options, path: { id }, query, body });
  }

  // --- sessions -----------------------------------------------------------
  login(query: LoginQuery, options: RequestOptions = {}): Promise<Session> {
    return this.call<Session>("POST", "/sessions", { ...options, query });
  }

  logout(id: string, query: LogoutQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("DELETE", "/sessions/{id}", { ...options, path: { id }, query });
  }

  // --- sources ------------------------------------------------------------
  findSources(query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/sources", { ...options, query });
  }

  createSource(body: Json, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("POST", "/sources", { ...options, query, body });
  }

  getSourceByID(id: string, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("GET", "/sources/{id}", { ...options, path: { id }, query });
  }

  updateSourceByID(id: string, body: Json, query: AuthQuery = {}, options: RequestOptions = {}): Promise<Json> {
    return this.call<Json>("PUT", "/sources/{id}", { ...options, path: { id }, query, body });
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
