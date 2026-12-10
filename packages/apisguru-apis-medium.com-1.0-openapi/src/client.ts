/**
 * Zero-dependency TypeScript SDK for the Medium API
 * (`apisguru-apis-medium.com-1.0-openapi`).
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
  { method: "GET", path: "/", operationId: "getWelcome" },
  { method: "GET", path: "/article/{article_id}", operationId: "getArticleInfo" },
  { method: "GET", path: "/article/{article_id}/content", operationId: "getArticleContent" },
  { method: "GET", path: "/article/{article_id}/fans", operationId: "getArticleFans" },
  { method: "GET", path: "/article/{article_id}/markdown", operationId: "getArticleMarkdown" },
  { method: "GET", path: "/article/{article_id}/related", operationId: "getRelatedArticles" },
  { method: "GET", path: "/article/{article_id}/responses", operationId: "getArticleResponses" },
  { method: "GET", path: "/latestposts/{topic_slug}", operationId: "getLatestPosts" },
  { method: "GET", path: "/list/{list_id}", operationId: "getListInfo" },
  { method: "GET", path: "/list/{list_id}/articles", operationId: "getListArticles" },
  { method: "GET", path: "/list/{list_id}/responses", operationId: "getListResponses" },
  {
    method: "GET",
    path: "/publication/id_for/{publication_slug}",
    operationId: "getPublicationId",
  },
  { method: "GET", path: "/publication/{publication_id}", operationId: "getPublicationInfo" },
  {
    method: "GET",
    path: "/publication/{publication_id}/articles",
    operationId: "getPublicationArticles",
  },
  {
    method: "GET",
    path: "/publication/{publication_id}/newsletter",
    operationId: "getPublicationNewsletter",
  },
  { method: "GET", path: "/related_tags/{tag}", operationId: "getRelatedTags" },
  { method: "GET", path: "/search/articles?query={query}", operationId: "searchArticles" },
  { method: "GET", path: "/search/lists?query={query}", operationId: "searchLists" },
  {
    method: "GET",
    path: "/search/publications?query={query}",
    operationId: "searchPublications",
  },
  { method: "GET", path: "/search/tags?query={query}", operationId: "searchTags" },
  { method: "GET", path: "/search/users?query={query}", operationId: "searchUsers" },
  { method: "GET", path: "/top_writer/{topic_slug}", operationId: "getTopWriters" },
  { method: "GET", path: "/topfeeds/{tag}/{mode}", operationId: "getTopfeeds" },
  { method: "GET", path: "/user/id_for/{username}", operationId: "getUserId" },
  { method: "GET", path: "/user/{user_id}", operationId: "getUserInfo" },
  { method: "GET", path: "/user/{user_id}/articles", operationId: "getUserArticles" },
  { method: "GET", path: "/user/{user_id}/followers", operationId: "getUserFollowers" },
  { method: "GET", path: "/user/{user_id}/following", operationId: "getUserFollowing" },
  { method: "GET", path: "/user/{user_id}/interests", operationId: "getUserInterests" },
  { method: "GET", path: "/user/{user_id}/lists", operationId: "getUserLists" },
  { method: "GET", path: "/user/{user_id}/publications", operationId: "getUserPublications" },
  { method: "GET", path: "/user/{user_id}/top_articles", operationId: "getUserTopArticles" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Response of `GET /`. */
export interface Welcome {
  readonly name?: string;
  readonly developer?: string;
  readonly email?: string;
  readonly website?: string;
  readonly documentation?: string;
  readonly twitter?: string;
  readonly linkedin?: string;
}

/** Response of `GET /article/{article_id}`. */
export interface ArticleInfo {
  readonly id?: string;
  readonly title?: string;
  readonly subtitle?: string;
  readonly author?: string;
  readonly publication_id?: string;
  readonly published_at?: string;
  readonly last_modified_at?: string;
  readonly url?: string;
  readonly image_url?: string;
  readonly tags?: readonly string[];
  readonly topics?: readonly string[];
  readonly claps?: number;
  readonly voters?: number;
  readonly responses_count?: number;
  readonly word_count?: number;
  readonly reading_time?: number;
  readonly lang?: string;
  readonly is_locked?: boolean;
  readonly is_series?: boolean;
}

/** Response of `GET /article/{article_id}/content`. */
export interface ArticleContent {
  readonly content?: string;
}

/** Response of `GET /article/{article_id}/markdown`. */
export interface ArticleMarkdown {
  readonly markdown?: string;
}

/** Response of `GET /article/{article_id}/fans`. */
export interface ArticleFans {
  readonly article_id?: string;
  readonly count?: number;
  readonly voters?: readonly string[];
}

/** Response of `GET /article/{article_id}/related`. */
export interface RelatedArticles {
  readonly id?: string;
  readonly related_articles?: readonly string[];
}

/** Response of `GET /article/{article_id}/responses`. */
export interface ArticleResponses {
  readonly id?: string;
  readonly responses?: readonly string[];
}

/** Response of `GET /latestposts/{topic_slug}`. */
export interface LatestPosts {
  readonly latestposts?: readonly string[];
}

/** Response of `GET /list/{list_id}`. */
export interface ListInfo {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly author?: string;
  readonly thumbnail?: string;
  readonly created_at?: string;
  readonly last_item_inserted_at?: string;
  readonly count?: number;
  readonly claps?: number;
  readonly voters?: number;
  readonly responses_count?: number;
}

/** Response of `GET /list/{list_id}/articles`. */
export interface ListArticles {
  readonly id?: string;
  readonly list_articles?: readonly string[];
}

/** Response of `GET /list/{list_id}/responses`. */
export interface ListResponses {
  readonly id?: string;
  readonly responses?: readonly string[];
}

/** Response of `GET /publication/id_for/{publication_slug}`. */
export interface PublicationId {
  readonly publication_id?: string;
  readonly publication_slug?: string;
}

/** Response of `GET /publication/{publication_id}`. */
export interface PublicationInfo {
  readonly id?: string;
  readonly name?: string;
  readonly slug?: string;
  readonly tagline?: string;
  readonly description?: string;
  readonly creator?: string;
  readonly editors?: readonly string[];
  readonly tags?: readonly string[];
  readonly followers?: number;
  readonly twitter_username?: string;
  readonly instagram_username?: string;
  readonly facebook_pagename?: string;
  readonly url?: string;
}

/** Response of `GET /publication/{publication_id}/articles`. */
export interface PublicationArticles {
  readonly publication_articles?: readonly string[];
}

/** Response of `GET /publication/{publication_id}/newsletter`. */
export interface PublicationNewsletter {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly slug?: string;
  readonly creator_id?: string;
  readonly subscribers?: number;
  readonly image?: string;
}

/** Response of `GET /related_tags/{tag}`. */
export interface RelatedTags {
  readonly given_tag?: string;
  readonly related_tags?: readonly string[];
}

/** Response of `GET /search/articles`. */
export interface SearchArticles {
  readonly search_query?: string;
  readonly articles?: readonly string[];
}

/** Response of `GET /search/lists`. */
export interface SearchLists {
  readonly search_query?: string;
  readonly lists?: readonly string[];
}

/** Response of `GET /search/publications`. */
export interface SearchPublications {
  readonly search_query?: string;
  readonly publications?: readonly string[];
}

/** Response of `GET /search/tags`. */
export interface SearchTags {
  readonly search_query?: string;
  readonly tags?: readonly string[];
}

/** Response of `GET /search/users`. */
export interface SearchUsers {
  readonly search_query?: string;
  readonly users?: readonly string[];
}

/** Response of `GET /top_writer/{topic_slug}`. */
export interface TopWriters {
  readonly top_writers?: readonly string[];
}

/** Modes accepted by `GET /topfeeds/{tag}/{mode}`. */
export type TopfeedMode = "hot" | "new" | "top_year" | "top_month" | "top_week" | "top_all_time";

/** Response of `GET /topfeeds/{tag}/{mode}`. */
export interface Topfeeds {
  readonly topfeeds?: readonly string[];
}

/** Response of `GET /user/id_for/{username}`. */
export interface UserId {
  readonly id?: string;
}

/** Response of `GET /user/{user_id}`. */
export interface UserInfo {
  readonly id?: string;
  readonly username?: string;
  readonly fullname?: string;
  readonly bio?: string;
  readonly image_url?: string;
  readonly followers_count?: number;
  readonly following_count?: number;
  readonly twitter_username?: string;
  readonly medium_member_at?: string;
  readonly top_writer_in?: readonly string[];
  readonly has_list?: boolean;
  readonly is_book_author?: boolean;
  readonly is_suspended?: boolean;
  readonly is_writer_program_enrolled?: boolean;
  readonly allow_notes?: boolean;
}

/** Response of `GET /user/{user_id}/articles`. */
export interface UserArticles {
  readonly associated_articles?: readonly string[];
}

/** Response of `GET /user/{user_id}/followers`. */
export interface UserFollowers {
  readonly id?: string;
  readonly followers?: readonly string[];
}

/** Response of `GET /user/{user_id}/following`. */
export interface UserFollowing {
  readonly id?: string;
  readonly following?: readonly string[];
}

/** Response of `GET /user/{user_id}/interests`. */
export interface UserInterests {
  readonly tags_followed?: readonly string[];
}

/** Response of `GET /user/{user_id}/lists`. */
export interface UserLists {
  readonly user_id?: string;
  readonly lists?: readonly string[];
}

/** Response of `GET /user/{user_id}/publications`. */
export interface UserPublications {
  readonly user_id?: string;
  readonly publications?: readonly string[];
}

/** Constructor options for {@link MediumClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** RapidAPI key sent as `x-rapidapi-key`. */
  apiKey?: string;
  /** RapidAPI host sent as `x-rapidapi-host`. */
  host?: string;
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

const DEFAULT_BASE_URL = "https://mediumapi.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the Medium API.
 *
 * @example
 * const client = new MediumClient({ apiKey: process.env.MEDIUM_API_KEY });
 * const article = await client.getArticleInfo("f06086080568");
 */
export class MediumClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly host: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.host = options.host;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /` — information about the Medium API itself. */
  async getWelcome(options: RequestOptions = {}): Promise<Welcome> {
    return this.request<Welcome>("/", {}, undefined, options);
  }

  /** `GET /article/{article_id}` — article metadata (title, tags, claps, ...). */
  async getArticleInfo(articleId: string, options: RequestOptions = {}): Promise<ArticleInfo> {
    return this.request<ArticleInfo>("/article/{article_id}", { article_id: articleId }, undefined, options);
  }

  /** `GET /article/{article_id}/content` — textual content of an article. */
  async getArticleContent(articleId: string, options: RequestOptions = {}): Promise<ArticleContent> {
    return this.request<ArticleContent>(
      "/article/{article_id}/content",
      { article_id: articleId },
      undefined,
      options
    );
  }

  /** `GET /article/{article_id}/fans` — voters of an article. */
  async getArticleFans(articleId: string, options: RequestOptions = {}): Promise<ArticleFans> {
    return this.request<ArticleFans>(
      "/article/{article_id}/fans",
      { article_id: articleId },
      undefined,
      options
    );
  }

  /** `GET /article/{article_id}/markdown` — markdown of an article. */
  async getArticleMarkdown(
    articleId: string,
    options: RequestOptions = {}
  ): Promise<ArticleMarkdown> {
    return this.request<ArticleMarkdown>(
      "/article/{article_id}/markdown",
      { article_id: articleId },
      undefined,
      options
    );
  }

  /** `GET /article/{article_id}/related` — related article ids. */
  async getRelatedArticles(
    articleId: string,
    options: RequestOptions = {}
  ): Promise<RelatedArticles> {
    return this.request<RelatedArticles>(
      "/article/{article_id}/related",
      { article_id: articleId },
      undefined,
      options
    );
  }

  /** `GET /article/{article_id}/responses` — response ids of an article. */
  async getArticleResponses(
    articleId: string,
    options: RequestOptions = {}
  ): Promise<ArticleResponses> {
    return this.request<ArticleResponses>(
      "/article/{article_id}/responses",
      { article_id: articleId },
      undefined,
      options
    );
  }

  /** `GET /latestposts/{topic_slug}` — latest 25 article ids for a topic. */
  async getLatestPosts(topicSlug: string, options: RequestOptions = {}): Promise<LatestPosts> {
    return this.request<LatestPosts>(
      "/latestposts/{topic_slug}",
      { topic_slug: topicSlug },
      undefined,
      options
    );
  }

  /** `GET /list/{list_id}` — list metadata. */
  async getListInfo(listId: string, options: RequestOptions = {}): Promise<ListInfo> {
    return this.request<ListInfo>("/list/{list_id}", { list_id: listId }, undefined, options);
  }

  /** `GET /list/{list_id}/articles` — article ids in a list. */
  async getListArticles(listId: string, options: RequestOptions = {}): Promise<ListArticles> {
    return this.request<ListArticles>(
      "/list/{list_id}/articles",
      { list_id: listId },
      undefined,
      options
    );
  }

  /** `GET /list/{list_id}/responses` — response ids in a list. */
  async getListResponses(listId: string, options: RequestOptions = {}): Promise<ListResponses> {
    return this.request<ListResponses>(
      "/list/{list_id}/responses",
      { list_id: listId },
      undefined,
      options
    );
  }

  /** `GET /publication/id_for/{publication_slug}` — resolve a publication id. */
  async getPublicationId(
    publicationSlug: string,
    options: RequestOptions = {}
  ): Promise<PublicationId> {
    return this.request<PublicationId>(
      "/publication/id_for/{publication_slug}",
      { publication_slug: publicationSlug },
      undefined,
      options
    );
  }

  /** `GET /publication/{publication_id}` — publication metadata. */
  async getPublicationInfo(
    publicationId: string,
    options: RequestOptions = {}
  ): Promise<PublicationInfo> {
    return this.request<PublicationInfo>(
      "/publication/{publication_id}",
      { publication_id: publicationId },
      undefined,
      options
    );
  }

  /** `GET /publication/{publication_id}/articles` — latest 25 article ids. */
  async getPublicationArticles(
    publicationId: string,
    params: { from?: string } = {},
    options: RequestOptions = {}
  ): Promise<PublicationArticles> {
    return this.request<PublicationArticles>(
      "/publication/{publication_id}/articles",
      { publication_id: publicationId },
      { from: params.from },
      options
    );
  }

  /** `GET /publication/{publication_id}/newsletter` — newsletter metadata. */
  async getPublicationNewsletter(
    publicationId: string,
    options: RequestOptions = {}
  ): Promise<PublicationNewsletter> {
    return this.request<PublicationNewsletter>(
      "/publication/{publication_id}/newsletter",
      { publication_id: publicationId },
      undefined,
      options
    );
  }

  /** `GET /related_tags/{tag}` — tags related to a tag. */
  async getRelatedTags(tag: string, options: RequestOptions = {}): Promise<RelatedTags> {
    return this.request<RelatedTags>("/related_tags/{tag}", { tag }, undefined, options);
  }

  /** `GET /search/articles?query={query}` — search article ids. */
  async searchArticles(query: string, options: RequestOptions = {}): Promise<SearchArticles> {
    return this.request<SearchArticles>("/search/articles", {}, { query: requireQuery(query) }, options);
  }

  /** `GET /search/lists?query={query}` — search list ids. */
  async searchLists(query: string, options: RequestOptions = {}): Promise<SearchLists> {
    return this.request<SearchLists>("/search/lists", {}, { query: requireQuery(query) }, options);
  }

  /** `GET /search/publications?query={query}` — search publication ids. */
  async searchPublications(
    query: string,
    options: RequestOptions = {}
  ): Promise<SearchPublications> {
    return this.request<SearchPublications>(
      "/search/publications",
      {},
      { query: requireQuery(query) },
      options
    );
  }

  /** `GET /search/tags?query={query}` — search tags. */
  async searchTags(query: string, options: RequestOptions = {}): Promise<SearchTags> {
    return this.request<SearchTags>("/search/tags", {}, { query: requireQuery(query) }, options);
  }

  /** `GET /search/users?query={query}` — search user ids. */
  async searchUsers(query: string, options: RequestOptions = {}): Promise<SearchUsers> {
    return this.request<SearchUsers>("/search/users", {}, { query: requireQuery(query) }, options);
  }

  /** `GET /top_writer/{topic_slug}` — top writers of a topic. */
  async getTopWriters(
    topicSlug: string,
    params: { count?: number } = {},
    options: RequestOptions = {}
  ): Promise<TopWriters> {
    return this.request<TopWriters>(
      "/top_writer/{topic_slug}",
      { topic_slug: topicSlug },
      { count: params.count },
      options
    );
  }

  /** `GET /topfeeds/{tag}/{mode}` — article ids of a tag feed. */
  async getTopfeeds(
    tag: string,
    mode: TopfeedMode,
    params: { after?: number; count?: number } = {},
    options: RequestOptions = {}
  ): Promise<Topfeeds> {
    return this.request<Topfeeds>(
      "/topfeeds/{tag}/{mode}",
      { tag, mode },
      { after: params.after, count: params.count },
      options
    );
  }

  /** `GET /user/id_for/{username}` — resolve a user id from a username. */
  async getUserId(username: string, options: RequestOptions = {}): Promise<UserId> {
    return this.request<UserId>("/user/id_for/{username}", { username }, undefined, options);
  }

  /** `GET /user/{user_id}` — user metadata. */
  async getUserInfo(userId: string, options: RequestOptions = {}): Promise<UserInfo> {
    return this.request<UserInfo>("/user/{user_id}", { user_id: userId }, undefined, options);
  }

  /** `GET /user/{user_id}/articles` — article ids written by a user. */
  async getUserArticles(userId: string, options: RequestOptions = {}): Promise<UserArticles> {
    return this.request<UserArticles>(
      "/user/{user_id}/articles",
      { user_id: userId },
      undefined,
      options
    );
  }

  /** `GET /user/{user_id}/followers` — follower ids of a user. */
  async getUserFollowers(
    userId: string,
    params: { count?: number } = {},
    options: RequestOptions = {}
  ): Promise<UserFollowers> {
    return this.request<UserFollowers>(
      "/user/{user_id}/followers",
      { user_id: userId },
      { count: params.count },
      options
    );
  }

  /** `GET /user/{user_id}/following` — ids a user follows. */
  async getUserFollowing(
    userId: string,
    params: { count?: number } = {},
    options: RequestOptions = {}
  ): Promise<UserFollowing> {
    return this.request<UserFollowing>(
      "/user/{user_id}/following",
      { user_id: userId },
      { count: params.count },
      options
    );
  }

  /** `GET /user/{user_id}/interests` — tags followed by a user. */
  async getUserInterests(userId: string, options: RequestOptions = {}): Promise<UserInterests> {
    return this.request<UserInterests>(
      "/user/{user_id}/interests",
      { user_id: userId },
      undefined,
      options
    );
  }

  /** `GET /user/{user_id}/lists` — list ids created by a user. */
  async getUserLists(userId: string, options: RequestOptions = {}): Promise<UserLists> {
    return this.request<UserLists>("/user/{user_id}/lists", { user_id: userId }, undefined, options);
  }

  /** `GET /user/{user_id}/publications` — publication ids of a user. */
  async getUserPublications(
    userId: string,
    options: RequestOptions = {}
  ): Promise<UserPublications> {
    return this.request<UserPublications>(
      "/user/{user_id}/publications",
      { user_id: userId },
      undefined,
      options
    );
  }

  /** `GET /user/{user_id}/top_articles` — top 10 article ids of a user. */
  async getUserTopArticles(userId: string, options: RequestOptions = {}): Promise<UserArticles> {
    return this.request<UserArticles>(
      "/user/{user_id}/top_articles",
      { user_id: userId },
      undefined,
      options
    );
  }

  private async request<T>(
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
          headers.set("x-rapidapi-key", sanitizeHeaderValue(this.apiKey));
        }
        if (this.host !== undefined) {
          headers.set("x-rapidapi-host", sanitizeHeaderValue(this.host));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, {
          method: "GET",
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: GET ${path}`);
  }
}

function requireQuery(query: string): string {
  const trimmed = query.trim();
  if (trimmed.length === 0) {
    throw new Error("Query must not be empty");
  }
  return trimmed;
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

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Convenience factory mirroring `new MediumClient(options)`. */
export function createClient(options: ClientOptions = {}): MediumClient {
  return new MediumClient(options);
}
