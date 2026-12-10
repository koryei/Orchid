/**
 * Zero-dependency TypeScript SDK for the Forem / dev.to API
 * (`apisguru-apis-dev.to-1.0.0-openapi`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `URLSearchParams`,
 * `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in `specs/valid/apisguru-apis-dev.to-1.0.0-openapi.json`. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/api/admin/users", operationId: "postAdminUsersCreate" },
  { method: "GET", path: "/api/articles", operationId: "getArticles" },
  { method: "POST", path: "/api/articles", operationId: "createArticle" },
  { method: "GET", path: "/api/articles/latest", operationId: "getLatestArticles" },
  { method: "GET", path: "/api/articles/me", operationId: "getUserArticles" },
  { method: "GET", path: "/api/articles/me/all", operationId: "getUserAllArticles" },
  { method: "GET", path: "/api/articles/me/published", operationId: "getUserPublishedArticles" },
  { method: "GET", path: "/api/articles/me/unpublished", operationId: "getUserUnpublishedArticles" },
  { method: "GET", path: "/api/articles/{id}", operationId: "getArticleById" },
  { method: "PUT", path: "/api/articles/{id}", operationId: "updateArticle" },
  { method: "PUT", path: "/api/articles/{id}/unpublish", operationId: "unpublishArticle" },
  { method: "GET", path: "/api/articles/{username}/{slug}", operationId: "getArticleByPath" },
  { method: "GET", path: "/api/comments", operationId: "getCommentsByArticleId" },
  { method: "GET", path: "/api/comments/{id}", operationId: "getCommentById" },
  { method: "GET", path: "/api/display_ads", operationId: "getDisplayAds" },
  { method: "POST", path: "/api/display_ads", operationId: "createDisplayAd" },
  { method: "GET", path: "/api/display_ads/{id}", operationId: "getDisplayAd" },
  { method: "PUT", path: "/api/display_ads/{id}", operationId: "updateDisplayAd" },
  { method: "PUT", path: "/api/display_ads/{id}/unpublish", operationId: "unpublishDisplayAd" },
  { method: "GET", path: "/api/followers/users", operationId: "getFollowers" },
  { method: "GET", path: "/api/follows/tags", operationId: "getFollowedTags" },
  { method: "GET", path: "/api/organizations/{username}", operationId: "getOrganization" },
  { method: "GET", path: "/api/organizations/{username}/articles", operationId: "getOrgArticles" },
  { method: "GET", path: "/api/organizations/{username}/users", operationId: "getOrgUsers" },
  { method: "GET", path: "/api/pages", operationId: "getPages" },
  { method: "POST", path: "/api/pages", operationId: "createPage" },
  { method: "DELETE", path: "/api/pages/{id}", operationId: "deletePage" },
  { method: "GET", path: "/api/pages/{id}", operationId: "getPage" },
  { method: "PUT", path: "/api/pages/{id}", operationId: "updatePage" },
  { method: "GET", path: "/api/podcast_episodes", operationId: "getPodcastEpisodes" },
  { method: "GET", path: "/api/profile_images/{username}", operationId: "getProfileImage" },
  { method: "POST", path: "/api/reactions", operationId: "createReaction" },
  { method: "POST", path: "/api/reactions/toggle", operationId: "toggleReaction" },
  { method: "GET", path: "/api/readinglist", operationId: "getReadinglist" },
  { method: "GET", path: "/api/tags", operationId: "getTags" },
  { method: "GET", path: "/api/users/me", operationId: "getUserMe" },
  { method: "GET", path: "/api/users/{id}", operationId: "getUser" },
  { method: "PUT", path: "/api/users/{id}/suspend", operationId: "suspendUser" },
  { method: "PUT", path: "/api/users/{id}/unpublish", operationId: "unpublishUser" },
  { method: "GET", path: "/api/videos", operationId: "videos" },
];

/** HTTP verb accepted by {@link DevToClient.call}. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Loose JSON object used for request and response bodies. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link DevToClient}. */
export interface ClientOptions {
  /** API origin, defaults to `https://dev.to` (every spec path already starts with `/api`). */
  baseUrl?: string;
  /** `api-key` header value, sent on every request when set. */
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

/** Low-level options for {@link DevToClient.call}. */
export interface CallOptions extends RequestOptions {
  pathParams?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

/** Pagination parameters shared by most list endpoints. */
export type PageQuery = {
  page?: number;
  per_page?: number;
};

/** Query parameters of `GET /api/articles`. */
export type ArticlesQuery = {
  page?: number;
  per_page?: number;
  tag?: string;
  tags?: string;
  tags_exclude?: string;
  username?: string;
  state?: "fresh" | "rising" | "all";
  top?: number;
  collection_id?: number;
};

/** Query parameters of the reaction endpoints. */
export type ReactionQuery = {
  category: "like" | "unicorn" | "exploding_head" | "raised_hands" | "fire";
  reactable_id: number;
  reactable_type: "Comment" | "Article" | "User";
};

/** A published article returned by the Forem API. */
export interface Article {
  id: number;
  title: string;
  description: string;
  slug: string;
  path: string;
  url: string;
  canonical_url: string;
  cover_image: string | null;
  readable_publish_date: string;
  social_image: string;
  tag_list: string[];
  tags: string;
  type_of: string;
  created_at: string;
  edited_at: string | null;
  crossposted_at: string | null;
  published_at: string;
  last_comment_at: string;
  published_timestamp: string;
  reading_time_minutes: number;
  comments_count: number;
  positive_reactions_count: number;
  public_reactions_count: number;
  user: SharedUser;
  organization?: SharedOrganization;
  body_markdown?: string;
  body_html?: string;
}

/** The resource creator. */
export interface SharedUser {
  name: string;
  username: string;
  profile_image: string;
  profile_image_90: string;
  github_username?: string | null;
  twitter_username?: string | null;
  website_url?: string | null;
}

/** The organization a resource belongs to. */
export interface SharedOrganization {
  name: string;
  username: string;
  slug: string;
  profile_image: string;
  profile_image_90: string;
}

/** A representation of a user. */
export interface User {
  id: number;
  username: string;
  name: string;
  type_of: string;
  joined_at: string;
  profile_image: string;
  location: string | null;
  summary: string | null;
  twitter_username: string;
  github_username: string;
  website_url: string | null;
}

/** A comment, optionally with nested children. */
export interface Comment {
  id_code: string;
  type_of: string;
  created_at: string;
  body_html?: string;
  image_url?: string;
  children?: Comment[];
  user?: SharedUser;
}

/** A display ad (billboard / widget). */
export interface DisplayAd {
  id: number;
  name: string;
  body_markdown: string;
  placement_area: string;
  display_to: string;
  published: boolean;
  approved: boolean;
  type_of: string;
  tag_list: string;
  organization_id: number | null;
  creator_id: number | null;
}

/** A page object. */
export interface Page {
  title: string;
  slug: string;
  description: string;
  template: string;
  is_top_level_path: boolean;
  body_markdown: string | null;
  body_json: string | null;
  social_image: unknown;
  id?: number;
  processed_html?: string;
}

/** A tag usable on articles. */
export interface Tag {
  id: number;
  name: string;
  bg_color_hex: string | null;
  text_color_hex: string | null;
}

/** A followed tag. */
export interface FollowedTag {
  id: number;
  name: string;
  points: number;
}

/** A follower of the authenticated user. */
export interface Follower {
  id: number;
  name: string;
  path: string;
  username: string;
  profile_image: string;
  type_of: string;
  user_id: number;
}

/** An organization. */
export interface Organization {
  name: string;
  username: string;
  type_of: string;
  summary: string;
  twitter_username: string;
  github_username: string;
  url: string;
  location: string;
  tech_stack: string;
  tag_line: string | null;
  story: string | null;
  joined_at: string;
}

/** A podcast episode returned in a list. */
export interface PodcastEpisode {
  type_of: string;
  class_name: string;
  id: number;
  path: string;
  title: string;
  image_url: string;
  podcast: { slug: string; title: string; image_url: string };
}

/** A user or organization profile image. */
export interface ProfileImage {
  type_of: string;
  image_of: string;
  profile_image: string;
  profile_image_90: string;
}

/** A reaction to a reactable resource. */
export interface Reaction {
  id: number;
  category: string;
  reactable_id: number;
  reactable_type: string;
  result?: string;
}

/** An article that carries a video. */
export interface VideoArticle {
  type_of: string;
  id: number;
  path: string;
  title: string;
  user_id: number;
  video_duration_in_minutes: string;
  video_source_url: string;
  cloudinary_video_url: string;
  user: { name: string };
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

const DEFAULT_BASE_URL = "https://dev.to";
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
 * Typed client for the Forem / dev.to API.
 *
 * @example
 * const client = new DevToClient({ apiKey: process.env["DEV_API_KEY"] });
 * const articles = await client.getArticles({ tag: "typescript" });
 */
export class DevToClient {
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

  /** Execute one operation by HTTP verb and OpenAPI path template. */
  async call<T = unknown>(method: HttpMethod, path: string, options: CallOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.pathParams, options.query);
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
          headers.set("api-key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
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

  /** `POST /api/admin/users` — invite a user by email (super_admin only). */
  inviteUser(body: JsonObject, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", "/api/admin/users", { body, signal: options.signal });
  }

  /** `GET /api/articles` — list published articles. */
  getArticles(query: ArticlesQuery = {}, options: RequestOptions = {}): Promise<Article[]> {
    return this.call<Article[]>("GET", "/api/articles", { query, signal: options.signal });
  }

  /** `POST /api/articles` — create a new article. */
  createArticle(body: JsonObject, options: RequestOptions = {}): Promise<Article> {
    return this.call<Article>("POST", "/api/articles", { body, signal: options.signal });
  }

  /** `GET /api/articles/latest` — articles ordered by publish date. */
  getLatestArticles(query: PageQuery = {}, options: RequestOptions = {}): Promise<Article[]> {
    return this.call<Article[]>("GET", "/api/articles/latest", { query, signal: options.signal });
  }

  /** `GET /api/articles/me` — the authenticated user's published articles. */
  getUserArticles(query: PageQuery = {}, options: RequestOptions = {}): Promise<Article[]> {
    return this.call<Article[]>("GET", "/api/articles/me", { query, signal: options.signal });
  }

  /** `GET /api/articles/me/all` — all of the authenticated user's articles. */
  getUserAllArticles(query: PageQuery = {}, options: RequestOptions = {}): Promise<Article[]> {
    return this.call<Article[]>("GET", "/api/articles/me/all", { query, signal: options.signal });
  }

  /** `GET /api/articles/me/published` — the authenticated user's published articles. */
  getUserPublishedArticles(query: PageQuery = {}, options: RequestOptions = {}): Promise<Article[]> {
    return this.call<Article[]>("GET", "/api/articles/me/published", {
      query,
      signal: options.signal,
    });
  }

  /** `GET /api/articles/me/unpublished` — the authenticated user's drafts. */
  getUserUnpublishedArticles(
    query: PageQuery = {},
    options: RequestOptions = {}
  ): Promise<Article[]> {
    return this.call<Article[]>("GET", "/api/articles/me/unpublished", {
      query,
      signal: options.signal,
    });
  }

  /** `GET /api/articles/{id}` — a single published article by id. */
  getArticleById(id: PathValue, options: RequestOptions = {}): Promise<Article> {
    return this.call<Article>("GET", "/api/articles/{id}", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `PUT /api/articles/{id}` — update an article by id. */
  updateArticle(id: PathValue, body: JsonObject, options: RequestOptions = {}): Promise<Article> {
    return this.call<Article>("PUT", "/api/articles/{id}", {
      pathParams: { id },
      body,
      signal: options.signal,
    });
  }

  /** `PUT /api/articles/{id}/unpublish` — unpublish an article (admin/moderator). */
  unpublishArticle(id: PathValue, note?: string, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("PUT", "/api/articles/{id}/unpublish", {
      pathParams: { id },
      query: { note },
      signal: options.signal,
    });
  }

  /** `GET /api/articles/{username}/{slug}` — a single article by its path. */
  getArticleByPath(username: string, slug: string, options: RequestOptions = {}): Promise<Article> {
    return this.call<Article>("GET", "/api/articles/{username}/{slug}", {
      pathParams: { username, slug },
      signal: options.signal,
    });
  }

  /** `GET /api/comments` — threaded comments of an article or podcast episode. */
  getComments(
    query: { a_id?: string; p_id?: string } = {},
    options: RequestOptions = {}
  ): Promise<Comment[]> {
    return this.call<Comment[]>("GET", "/api/comments", { query, signal: options.signal });
  }

  /** `GET /api/comments/{id}` — a comment with its descendants. */
  getCommentById(id: PathValue, options: RequestOptions = {}): Promise<Comment> {
    return this.call<Comment>("GET", "/api/comments/{id}", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `GET /api/display_ads` — list all display ads. */
  listDisplayAds(options: RequestOptions = {}): Promise<DisplayAd[]> {
    return this.call<DisplayAd[]>("GET", "/api/display_ads", { signal: options.signal });
  }

  /** `POST /api/display_ads` — create a display ad. */
  createDisplayAd(body: JsonObject, options: RequestOptions = {}): Promise<DisplayAd> {
    return this.call<DisplayAd>("POST", "/api/display_ads", { body, signal: options.signal });
  }

  /** `GET /api/display_ads/{id}` — a single display ad. */
  getDisplayAd(id: PathValue, options: RequestOptions = {}): Promise<DisplayAd> {
    return this.call<DisplayAd>("GET", "/api/display_ads/{id}", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `PUT /api/display_ads/{id}` — update a display ad. */
  updateDisplayAd(id: PathValue, body: JsonObject, options: RequestOptions = {}): Promise<DisplayAd> {
    return this.call<DisplayAd>("PUT", "/api/display_ads/{id}", {
      pathParams: { id },
      body,
      signal: options.signal,
    });
  }

  /** `PUT /api/display_ads/{id}/unpublish` — remove a display ad from rotation. */
  unpublishDisplayAd(id: PathValue, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("PUT", "/api/display_ads/{id}/unpublish", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `GET /api/followers/users` — followers of the authenticated user. */
  getFollowers(
    query: PageQuery & { sort?: string } = {},
    options: RequestOptions = {}
  ): Promise<Follower[]> {
    return this.call<Follower[]>("GET", "/api/followers/users", {
      query,
      signal: options.signal,
    });
  }

  /** `GET /api/follows/tags` — tags the authenticated user follows. */
  getFollowedTags(options: RequestOptions = {}): Promise<FollowedTag[]> {
    return this.call<FollowedTag[]>("GET", "/api/follows/tags", { signal: options.signal });
  }

  /** `GET /api/organizations/{username}` — a single organization. */
  getOrganization(username: string, options: RequestOptions = {}): Promise<Organization> {
    return this.call<Organization>("GET", "/api/organizations/{username}", {
      pathParams: { username },
      signal: options.signal,
    });
  }

  /** `GET /api/organizations/{username}/articles` — an organization's articles. */
  getOrgArticles(
    username: string,
    query: PageQuery = {},
    options: RequestOptions = {}
  ): Promise<Article[]> {
    return this.call<Article[]>("GET", "/api/organizations/{username}/articles", {
      pathParams: { username },
      query,
      signal: options.signal,
    });
  }

  /** `GET /api/organizations/{username}/users` — an organization's users. */
  getOrgUsers(username: string, query: PageQuery = {}, options: RequestOptions = {}): Promise<User[]> {
    return this.call<User[]>("GET", "/api/organizations/{username}/users", {
      pathParams: { username },
      query,
      signal: options.signal,
    });
  }

  /** `GET /api/pages` — details for all pages. */
  listPages(options: RequestOptions = {}): Promise<Page[]> {
    return this.call<Page[]>("GET", "/api/pages", { signal: options.signal });
  }

  /** `POST /api/pages` — create a page. */
  createPage(body: JsonObject, options: RequestOptions = {}): Promise<Page> {
    return this.call<Page>("POST", "/api/pages", { body, signal: options.signal });
  }

  /** `DELETE /api/pages/{id}` — delete a page by id. */
  deletePage(id: PathValue, options: RequestOptions = {}): Promise<Page> {
    return this.call<Page>("DELETE", "/api/pages/{id}", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `GET /api/pages/{id}` — a single page by id. */
  getPage(id: PathValue, options: RequestOptions = {}): Promise<Page> {
    return this.call<Page>("GET", "/api/pages/{id}", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `PUT /api/pages/{id}` — update a page by id. */
  updatePage(id: PathValue, body: JsonObject, options: RequestOptions = {}): Promise<Page> {
    return this.call<Page>("PUT", "/api/pages/{id}", {
      pathParams: { id },
      body,
      signal: options.signal,
    });
  }

  /** `GET /api/podcast_episodes` — active podcast episodes. */
  getPodcastEpisodes(
    query: PageQuery & { username?: string } = {},
    options: RequestOptions = {}
  ): Promise<PodcastEpisode[]> {
    return this.call<PodcastEpisode[]>("GET", "/api/podcast_episodes", {
      query,
      signal: options.signal,
    });
  }

  /** `GET /api/profile_images/{username}` — profile image of a user or organization. */
  getProfileImage(username: string, options: RequestOptions = {}): Promise<ProfileImage> {
    return this.call<ProfileImage>("GET", "/api/profile_images/{username}", {
      pathParams: { username },
      signal: options.signal,
    });
  }

  /** `POST /api/reactions` — create a reaction on a reactable resource. */
  createReaction(query: ReactionQuery, options: RequestOptions = {}): Promise<Reaction> {
    return this.call<Reaction>("POST", "/api/reactions", { query, signal: options.signal });
  }

  /** `POST /api/reactions/toggle` — toggle a reaction on a reactable resource. */
  toggleReaction(query: ReactionQuery, options: RequestOptions = {}): Promise<Reaction> {
    return this.call<Reaction>("POST", "/api/reactions/toggle", { query, signal: options.signal });
  }

  /** `GET /api/readinglist` — the authenticated user's reading list. */
  getReadinglist(query: PageQuery = {}, options: RequestOptions = {}): Promise<Article[]> {
    return this.call<Article[]>("GET", "/api/readinglist", { query, signal: options.signal });
  }

  /** `GET /api/tags` — tags ordered by popularity. */
  getTags(query: PageQuery = {}, options: RequestOptions = {}): Promise<Tag[]> {
    return this.call<Tag[]>("GET", "/api/tags", { query, signal: options.signal });
  }

  /** `GET /api/users/me` — the authenticated user. */
  getUserMe(options: RequestOptions = {}): Promise<User> {
    return this.call<User>("GET", "/api/users/me", { signal: options.signal });
  }

  /** `GET /api/users/{id}` — a user by id or username. */
  getUser(id: PathValue, options: RequestOptions = {}): Promise<User> {
    return this.call<User>("GET", "/api/users/{id}", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `PUT /api/users/{id}/suspend` — suspend a user (admin/moderator). */
  suspendUser(id: PathValue, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("PUT", "/api/users/{id}/suspend", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `PUT /api/users/{id}/unpublish` — unpublish a user's articles and comments. */
  unpublishUser(id: PathValue, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("PUT", "/api/users/{id}/unpublish", {
      pathParams: { id },
      signal: options.signal,
    });
  }

  /** `GET /api/videos` — articles that carry a video. */
  getVideos(query: PageQuery = {}, options: RequestOptions = {}): Promise<VideoArticle[]> {
    return this.call<VideoArticle[]>("GET", "/api/videos", { query, signal: options.signal });
  }
}

/** Convenience factory mirroring `new DevToClient(options)`. */
export function createClient(options: ClientOptions = {}): DevToClient {
  return new DevToClient(options);
}
