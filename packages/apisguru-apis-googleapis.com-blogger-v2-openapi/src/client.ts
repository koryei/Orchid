/**
 * Zero-dependency TypeScript SDK for the Blogger API v2.
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. No runtime npm dependencies.
 */

/** Loose JSON object shape used for free-form Blogger payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-request overrides. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link BloggerClient}. */
export interface BloggerClientConfig {
  baseUrl?: string;
  apiKey?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class BloggerApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BloggerApiError";
    this.status = status;
    this.body = body;
  }
}

/** Canonical Blogger API v2 base URL.
 *
 * Kept ASCII-only so the bundle stays free of non-ASCII literals.
 */
export const DEFAULT_BASE_URL = "https://blogger.googleapis.com";

/** Query parameters shared by every Blogger operation. */
export interface GoogleApiQuery {
  /** `$.xgafv` - V1 error format. */
  dollarXgafv?: "1" | "2";
  /** `access_token` - OAuth access token. */
  accessToken?: string;
  /** `alt` - Data format for response. */
  alt?: "json" | "media" | "proto";
  /** `callback` - JSONP callback name. */
  callback?: string;
  /** `fields` - Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** `key` - API key for the project. */
  key?: string;
  /** `oauth_token` - OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** `prettyPrint` - Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** `quotaUser` - Quota bucket for the request. */
  quotaUser?: string;
  /** `upload_protocol` - Upload protocol for media. */
  uploadProtocol?: string;
  /** `uploadType` - Legacy upload protocol for media. */
  uploadType?: string;
}

/** Wire names for query parameters whose JSON name differs from the URL name. */
const QUERY_ALIASES: Record<string, string> = {
  dollarXgafv: "$.xgafv",
  accessToken: "access_token",
  oauthToken: "oauth_token",
  uploadProtocol: "upload_protocol",
};

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? 0 : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

// ---------------------------------------------------------------------------
// Resource types
// ---------------------------------------------------------------------------

/** Localised settings of a blog or user profile. */
export interface Locale {
  country?: string;
  language?: string;
  variant?: string;
}

/** Author information attached to posts, pages and comments. */
export interface Author {
  displayName?: string;
  id?: string;
  image?: { url?: string };
  url?: string;
}

/** Minimal container of a blog resource collection. */
export interface BlogContainer {
  selfLink?: string;
  totalItems?: number;
}

/** Container of posts, including the inline item list. */
export interface BlogPostsContainer extends BlogContainer {
  items?: Post[];
}

/** A Blogger blog. */
export interface Blog {
  customMetaData?: string;
  description?: string;
  id?: string;
  kind?: string;
  locale?: Locale;
  name?: string;
  pages?: BlogContainer;
  posts?: BlogPostsContainer;
  published?: string;
  selfLink?: string;
  status?: "LIVE" | "DELETED";
  updated?: string;
  url?: string;
}

/** Per-user information about one blog. */
export interface BlogPerUserInfo {
  blogId?: string;
  hasAdminAccess?: boolean;
  kind?: string;
  photosAlbumKey?: string;
  role?: "VIEW_TYPE_UNSPECIFIED" | "READER" | "AUTHOR" | "ADMIN";
  userId?: string;
}

/** A blog paired with the requesting user's information about it. */
export interface BlogUserInfo {
  blog?: Blog;
  blog_user_info?: BlogPerUserInfo;
  kind?: string;
}

/** List of blogs the user has rights over. */
export interface BlogList {
  blogUserInfos?: BlogUserInfo[];
  items?: Blog[];
  kind?: string;
}

/** A comment on a post. */
export interface Comment {
  author?: Author;
  blog?: { id?: string };
  content?: string;
  id?: string;
  inReplyTo?: { id?: string };
  kind?: string;
  post?: { id?: string };
  published?: string;
  selfLink?: string;
  status?: "LIVE" | "EMPTIED" | "PENDING" | "SPAM";
  updated?: string;
}

/** List of comments for a post. */
export interface CommentList {
  etag?: string;
  items?: Comment[];
  kind?: string;
  nextPageToken?: string;
  prevPageToken?: string;
}

/** A Blogger page (static page) of a blog. */
export interface Page {
  author?: Author;
  blog?: { id?: string };
  content?: string;
  etag?: string;
  id?: string;
  kind?: string;
  published?: string;
  selfLink?: string;
  status?: "LIVE" | "DRAFT" | "SOFT_TRASHED";
  title?: string;
  trashed?: string;
  updated?: string;
  url?: string;
}

/** List of pages for a blog. */
export interface PageList {
  etag?: string;
  items?: Page[];
  kind?: string;
  nextPageToken?: string;
}

/** A Blogger post. */
export interface Post {
  author?: Author;
  blog?: { id?: string };
  content?: string;
  customMetaData?: string;
  etag?: string;
  id?: string;
  images?: Array<{ url?: string }>;
  kind?: string;
  labels?: string[];
  location?: { lat?: number; lng?: number; name?: string; span?: string };
  published?: string;
  readerComments?: "ALLOW" | "DONT_ALLOW_SHOW_EXISTING" | "DONT_ALLOW_HIDE_EXISTING";
  replies?: { items?: Comment[]; selfLink?: string; totalItems?: string };
  selfLink?: string;
  status?: "LIVE" | "DRAFT" | "SCHEDULED" | "SOFT_TRASHED";
  title?: string;
  titleLink?: string;
  trashed?: string;
  updated?: string;
  url?: string;
}

/** List of posts for a blog. */
export interface PostList {
  etag?: string;
  items?: Post[];
  kind?: string;
  nextPageToken?: string;
  prevPageToken?: string;
}

/** A Blogger user profile. */
export interface User {
  about?: string;
  blogs?: { selfLink?: string };
  created?: string;
  displayName?: string;
  id?: string;
  kind?: string;
  locale?: Locale;
  selfLink?: string;
  url?: string;
}

// ---------------------------------------------------------------------------
// Endpoint parameters
// ---------------------------------------------------------------------------

/** Parameters of `blogger.blogs.get`. */
export interface GetBlogParams extends GoogleApiQuery {
  blogId: string;
}

/** Parameters of `blogger.blogs.list`. */
export interface ListBlogsParams extends GoogleApiQuery {
  userId: string;
}

/** Parameters of `blogger.pages.list`. */
export interface ListPagesParams extends GoogleApiQuery {
  blogId: string;
  fetchBodies?: boolean;
}

/** Parameters of `blogger.pages.get`. */
export interface GetPageParams extends GoogleApiQuery {
  blogId: string;
  pageId: string;
}

/** Parameters of `blogger.posts.list`. */
export interface ListPostsParams extends GoogleApiQuery {
  blogId: string;
  fetchBodies?: boolean;
  maxResults?: number;
  pageToken?: string;
  startDate?: string;
}

/** Parameters of `blogger.posts.get`. */
export interface GetPostParams extends GoogleApiQuery {
  blogId: string;
  postId: string;
}

/** Parameters of `blogger.comments.list`. */
export interface ListCommentsParams extends GoogleApiQuery {
  blogId: string;
  postId: string;
  fetchBodies?: boolean;
  maxResults?: number;
  pageToken?: string;
  startDate?: string;
}

/** Parameters of `blogger.comments.get`. */
export interface GetCommentParams extends GoogleApiQuery {
  blogId: string;
  postId: string;
  commentId: string;
}

/** Parameters of `blogger.users.get`. */
export interface GetUserParams extends GoogleApiQuery {
  userId: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "GET", path: "/v2/blogs/{blogId}", operationId: "blogger.blogs.get" },
  { method: "GET", path: "/v2/blogs/{blogId}/pages", operationId: "blogger.pages.list" },
  { method: "GET", path: "/v2/blogs/{blogId}/pages/{pageId}", operationId: "blogger.pages.get" },
  { method: "GET", path: "/v2/blogs/{blogId}/posts", operationId: "blogger.posts.list" },
  { method: "GET", path: "/v2/blogs/{blogId}/posts/{postId}", operationId: "blogger.posts.get" },
  {
    method: "GET",
    path: "/v2/blogs/{blogId}/posts/{postId}/comments",
    operationId: "blogger.comments.list",
  },
  {
    method: "GET",
    path: "/v2/blogs/{blogId}/posts/{postId}/comments/{commentId}",
    operationId: "blogger.comments.get",
  },
  { method: "GET", path: "/v2/users/{userId}", operationId: "blogger.users.get" },
  { method: "GET", path: "/v2/users/{userId}/blogs", operationId: "blogger.blogs.list" },
];

/**
 * Client for the Blogger API v2.
 *
 * Every transport concern (URL building, path encoding, timeouts, abort
 * signals, retry with backoff) lives in {@link BloggerClient.send} so each
 * endpoint method stays a one-liner.
 */
export class BloggerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;

  constructor(config: BloggerClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.apiKey = config.apiKey;
    this.accessToken = config.accessToken;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  /** Substitutes and percent-encodes `{placeholders}` in a path template. */
  static expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      if (value.length === 0) {
        throw new Error(`Empty path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
  }

  private static toQueryString(query: Record<string, unknown>): string {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) {
        continue;
      }
      const wireName = QUERY_ALIASES[key] ?? key;
      if (Array.isArray(value)) {
        for (const item of value) {
          search.append(wireName, String(item));
        }
        continue;
      }
      search.set(wireName, String(value));
    }
    const rendered = search.toString();
    return rendered.length > 0 ? `?${rendered}` : "";
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, unknown>,
    options?: RequestOptions
  ): Promise<T> {
    const merged: Record<string, unknown> = { ...query };
    if (this.apiKey !== undefined && merged.key === undefined) {
      merged.key = this.apiKey;
    }
    if (this.accessToken !== undefined && merged.accessToken === undefined) {
      merged.accessToken = this.accessToken;
    }
    const path = BloggerClient.expandPath(template, pathParams);
    const url = `${this.buildUrl(path)}${BloggerClient.toQueryString(merged)}`;
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new BloggerApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof BloggerApiError) {
          throw error;
        }
        if (attempt < this.maxRetries && external?.aborted !== true) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** `blogger.blogs.get` - Gets a blog by id. */
  getBlog(params: GetBlogParams, options?: RequestOptions): Promise<Blog> {
    const { blogId, ...query } = params;
    return this.send<Blog>("GET", "/v2/blogs/{blogId}", { blogId }, query, options);
  }

  /** `blogger.blogs.list` - Lists blogs by user id. */
  listBlogs(params: ListBlogsParams, options?: RequestOptions): Promise<BlogList> {
    const { userId, ...query } = params;
    return this.send<BlogList>("GET", "/v2/users/{userId}/blogs", { userId }, query, options);
  }

  /** `blogger.pages.list` - Lists pages. */
  listPages(params: ListPagesParams, options?: RequestOptions): Promise<PageList> {
    const { blogId, ...query } = params;
    return this.send<PageList>("GET", "/v2/blogs/{blogId}/pages", { blogId }, query, options);
  }

  /** `blogger.pages.get` - Gets a page by blog id and page id. */
  getPage(params: GetPageParams, options?: RequestOptions): Promise<Page> {
    const { blogId, pageId, ...query } = params;
    return this.send<Page>(
      "GET",
      "/v2/blogs/{blogId}/pages/{pageId}",
      { blogId, pageId },
      query,
      options
    );
  }

  /** `blogger.posts.list` - Lists posts. */
  listPosts(params: ListPostsParams, options?: RequestOptions): Promise<PostList> {
    const { blogId, ...query } = params;
    return this.send<PostList>("GET", "/v2/blogs/{blogId}/posts", { blogId }, query, options);
  }

  /** `blogger.posts.get` - Gets a post by blog id and post id. */
  getPost(params: GetPostParams, options?: RequestOptions): Promise<Post> {
    const { blogId, postId, ...query } = params;
    return this.send<Post>(
      "GET",
      "/v2/blogs/{blogId}/posts/{postId}",
      { blogId, postId },
      query,
      options
    );
  }

  /** `blogger.comments.list` - Lists comments. */
  listComments(params: ListCommentsParams, options?: RequestOptions): Promise<CommentList> {
    const { blogId, postId, ...query } = params;
    return this.send<CommentList>(
      "GET",
      "/v2/blogs/{blogId}/posts/{postId}/comments",
      { blogId, postId },
      query,
      options
    );
  }

  /** `blogger.comments.get` - Gets a comment by blog id, post id and comment id. */
  getComment(params: GetCommentParams, options?: RequestOptions): Promise<Comment> {
    const { blogId, postId, commentId, ...query } = params;
    return this.send<Comment>(
      "GET",
      "/v2/blogs/{blogId}/posts/{postId}/comments/{commentId}",
      { blogId, postId, commentId },
      query,
      options
    );
  }

  /** `blogger.users.get` - Gets a user by user id. */
  getUser(params: GetUserParams, options?: RequestOptions): Promise<User> {
    const { userId, ...query } = params;
    return this.send<User>("GET", "/v2/users/{userId}", { userId }, query, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: BloggerClientConfig = {}): BloggerClient {
  return new BloggerClient(config);
}
