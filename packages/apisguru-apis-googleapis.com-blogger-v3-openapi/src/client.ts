/**
 * Zero-dependency TypeScript SDK for the Blogger API v3
 * (`apisguru-apis-googleapis.com-blogger-v3-openapi`).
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
  { method: "GET", path: "/v3/blogs/byurl", operationId: "blogger.blogs.getByUrl" },
  { method: "GET", path: "/v3/blogs/{blogId}", operationId: "blogger.blogs.get" },
  { method: "GET", path: "/v3/blogs/{blogId}/comments", operationId: "blogger.comments.listByBlog" },
  { method: "GET", path: "/v3/blogs/{blogId}/pages", operationId: "blogger.pages.list" },
  { method: "POST", path: "/v3/blogs/{blogId}/pages", operationId: "blogger.pages.insert" },
  { method: "DELETE", path: "/v3/blogs/{blogId}/pages/{pageId}", operationId: "blogger.pages.delete" },
  { method: "GET", path: "/v3/blogs/{blogId}/pages/{pageId}", operationId: "blogger.pages.get" },
  { method: "PATCH", path: "/v3/blogs/{blogId}/pages/{pageId}", operationId: "blogger.pages.patch" },
  { method: "PUT", path: "/v3/blogs/{blogId}/pages/{pageId}", operationId: "blogger.pages.update" },
  {
    method: "POST",
    path: "/v3/blogs/{blogId}/pages/{pageId}/publish",
    operationId: "blogger.pages.publish",
  },
  {
    method: "POST",
    path: "/v3/blogs/{blogId}/pages/{pageId}/revert",
    operationId: "blogger.pages.revert",
  },
  { method: "GET", path: "/v3/blogs/{blogId}/pageviews", operationId: "blogger.pageViews.get" },
  { method: "GET", path: "/v3/blogs/{blogId}/posts", operationId: "blogger.posts.list" },
  { method: "POST", path: "/v3/blogs/{blogId}/posts", operationId: "blogger.posts.insert" },
  { method: "GET", path: "/v3/blogs/{blogId}/posts/bypath", operationId: "blogger.posts.getByPath" },
  { method: "GET", path: "/v3/blogs/{blogId}/posts/search", operationId: "blogger.posts.search" },
  {
    method: "DELETE",
    path: "/v3/blogs/{blogId}/posts/{postId}",
    operationId: "blogger.posts.delete",
  },
  { method: "GET", path: "/v3/blogs/{blogId}/posts/{postId}", operationId: "blogger.posts.get" },
  { method: "PATCH", path: "/v3/blogs/{blogId}/posts/{postId}", operationId: "blogger.posts.patch" },
  { method: "PUT", path: "/v3/blogs/{blogId}/posts/{postId}", operationId: "blogger.posts.update" },
  {
    method: "GET",
    path: "/v3/blogs/{blogId}/posts/{postId}/comments",
    operationId: "blogger.comments.list",
  },
  {
    method: "DELETE",
    path: "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}",
    operationId: "blogger.comments.delete",
  },
  {
    method: "GET",
    path: "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}",
    operationId: "blogger.comments.get",
  },
  {
    method: "POST",
    path: "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/approve",
    operationId: "blogger.comments.approve",
  },
  {
    method: "POST",
    path: "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/removecontent",
    operationId: "blogger.comments.removeContent",
  },
  {
    method: "POST",
    path: "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/spam",
    operationId: "blogger.comments.markAsSpam",
  },
  {
    method: "POST",
    path: "/v3/blogs/{blogId}/posts/{postId}/publish",
    operationId: "blogger.posts.publish",
  },
  {
    method: "POST",
    path: "/v3/blogs/{blogId}/posts/{postId}/revert",
    operationId: "blogger.posts.revert",
  },
  { method: "GET", path: "/v3/users/{userId}", operationId: "blogger.users.get" },
  { method: "GET", path: "/v3/users/{userId}/blogs", operationId: "blogger.blogs.listByUser" },
  {
    method: "GET",
    path: "/v3/users/{userId}/blogs/{blogId}",
    operationId: "blogger.blogUserInfos.get",
  },
  {
    method: "GET",
    path: "/v3/users/{userId}/blogs/{blogId}/posts",
    operationId: "blogger.postUserInfos.list",
  },
  {
    method: "GET",
    path: "/v3/users/{userId}/blogs/{blogId}/posts/{postId}",
    operationId: "blogger.postUserInfos.get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Visibility scope of a blog resource. */
export type ViewType = "VIEW_TYPE_UNSPECIFIED" | "READER" | "AUTHOR" | "ADMIN";

/** Status of a blog. */
export type BlogStatus = "LIVE" | "DELETED";

/** Status of a post. */
export type PostStatus = "LIVE" | "DRAFT" | "SCHEDULED" | "SOFT_TRASHED";

/** Status of a page. */
export type PageStatus = "LIVE" | "DRAFT" | "SOFT_TRASHED";

/** Status of a comment. */
export type CommentStatus = "LIVE" | "EMPTIED" | "PENDING" | "SPAM";

/** Ordering of a post collection. */
export type OrderBy = "ORDER_BY_UNSPECIFIED" | "PUBLISHED" | "UPDATED";

/** Sort direction applied to a post list. */
export type SortOption = "SORT_OPTION_UNSPECIFIED" | "DESCENDING" | "ASCENDING";

/** Time range of a page-view report. */
export type PageViewRange = "all" | "30DAYS" | "7DAYS";

/** Data format of the response. */
export type AltFormat = "json" | "media" | "proto";

/** Google error format. */
export type Xgafv = "1" | "2";

/** Reader comment setting of a post. */
export type ReaderComments = "ALLOW" | "DONT_ALLOW_SHOW_EXISTING" | "DONT_ALLOW_HIDE_EXISTING";

/** Query parameters shared by every Blogger operation. */
export interface CommonParams {
  /** V1 error format. */
  xgafv?: Xgafv;
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response. */
  alt?: AltFormat;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side applications. */
  quotaUser?: string;
  /** Upload protocol for media (e.g. "raw", "multipart"). */
  upload_protocol?: string;
  /** Legacy upload protocol for media (e.g. "media", "multipart"). */
  uploadType?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Provider of a short-lived OAuth access token. */
export type AccessTokenProvider = () => Promise<string>;

/** Constructor options for {@link BloggerClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth bearer token sent as `Authorization`. */
  accessToken?: string;
  /** Short-lived OAuth token provider, single-flight across concurrent calls. */
  getAccessToken?: AccessTokenProvider;
  /** API key sent as `X-Goog-Api-Key`. */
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

/** Author of a blog resource. */
export interface Author {
  displayName?: string;
  id?: string;
  url?: string;
  image?: { url?: string };
}

/** Blog locale settings. */
export interface Locale {
  country?: string;
  language?: string;
  variant?: string;
}

/** Container of the posts of a blog. */
export interface PostsContainer {
  items?: Post[];
  selfLink?: string;
  totalItems?: number;
}

/** Container of the pages of a blog. */
export interface PagesContainer {
  selfLink?: string;
  totalItems?: number;
}

/** A Blogger blog resource. */
export interface Blog {
  customMetaData?: string;
  description?: string;
  id?: string;
  kind?: string;
  locale?: Locale;
  name?: string;
  pages?: PagesContainer;
  posts?: PostsContainer;
  published?: string;
  selfLink?: string;
  status?: BlogStatus;
  updated?: string;
  url?: string;
}

/** Per-user information about a blog. */
export interface BlogPerUserInfo {
  blogId?: string;
  hasAdminAccess?: boolean;
  kind?: string;
  photosAlbumKey?: string;
  role?: ViewType;
  userId?: string;
}

/** A blog paired with per-user information. */
export interface BlogUserInfo {
  blog?: Blog;
  blog_user_info?: BlogPerUserInfo;
  kind?: string;
}

/** A list of blogs. */
export interface BlogList {
  blogUserInfos?: BlogUserInfo[];
  items?: Blog[];
  kind?: string;
}

/** A Blogger comment resource. */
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
  status?: CommentStatus;
  updated?: string;
}

/** A list of comments. */
export interface CommentList {
  etag?: string;
  items?: Comment[];
  kind?: string;
  nextPageToken?: string;
  prevPageToken?: string;
}

/** A Blogger page resource. */
export interface Page {
  author?: Author;
  blog?: { id?: string };
  content?: string;
  etag?: string;
  id?: string;
  kind?: string;
  published?: string;
  selfLink?: string;
  status?: PageStatus;
  title?: string;
  trashed?: string;
  updated?: string;
  url?: string;
}

/** A list of pages. */
export interface PageList {
  etag?: string;
  items?: Page[];
  kind?: string;
  nextPageToken?: string;
}

/** Page-view counters of a blog. */
export interface Pageviews {
  blogId?: string;
  counts?: { count?: string; timeRange?: "ALL_TIME" | "THIRTY_DAYS" | "SEVEN_DAYS" }[];
  kind?: string;
}

/** A Blogger post resource. */
export interface Post {
  author?: Author;
  blog?: { id?: string };
  content?: string;
  customMetaData?: string;
  etag?: string;
  id?: string;
  images?: { url?: string }[];
  kind?: string;
  labels?: string[];
  location?: { lat?: number; lng?: number; name?: string; span?: string };
  published?: string;
  readerComments?: ReaderComments;
  replies?: { items?: Comment[]; selfLink?: string; totalItems?: string };
  selfLink?: string;
  status?: PostStatus;
  title?: string;
  titleLink?: string;
  trashed?: string;
  updated?: string;
  url?: string;
}

/** A list of posts. */
export interface PostList {
  etag?: string;
  items?: Post[];
  kind?: string;
  nextPageToken?: string;
  prevPageToken?: string;
}

/** Per-user information about a post. */
export interface PostPerUserInfo {
  blogId?: string;
  hasEditAccess?: boolean;
  kind?: string;
  postId?: string;
  userId?: string;
}

/** A post paired with per-user information. */
export interface PostUserInfo {
  kind?: string;
  post?: Post;
  post_user_info?: PostPerUserInfo;
}

/** A list of posts paired with per-user information. */
export interface PostUserInfosList {
  items?: PostUserInfo[];
  kind?: string;
  nextPageToken?: string;
}

/** A Blogger user resource. */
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

/** Parameters of `GET /v3/blogs/byurl`. */
export interface BlogsGetByUrlParams extends CommonParams {
  url: string;
  view?: ViewType;
}

/** Parameters of `GET /v3/blogs/{blogId}`. */
export interface BlogsGetParams extends CommonParams {
  blogId: string;
  maxPosts?: number;
  view?: ViewType;
}

/** Parameters of `GET /v3/blogs/{blogId}/comments`. */
export interface CommentsListByBlogParams extends CommonParams {
  blogId: string;
  endDate?: string;
  fetchBodies?: boolean;
  maxResults?: number;
  pageToken?: string;
  startDate?: string;
  status?: CommentStatus[];
}

/** Parameters of `GET /v3/blogs/{blogId}/pages`. */
export interface PagesListParams extends CommonParams {
  blogId: string;
  fetchBodies?: boolean;
  maxResults?: number;
  pageToken?: string;
  status?: PageStatus[];
  view?: ViewType;
}

/** Parameters of `POST /v3/blogs/{blogId}/pages`. */
export interface PagesInsertParams extends CommonParams {
  blogId: string;
  isDraft?: boolean;
}

/** Parameters of `DELETE /v3/blogs/{blogId}/pages/{pageId}`. */
export interface PagesDeleteParams extends CommonParams {
  blogId: string;
  pageId: string;
  useTrash?: boolean;
}

/** Parameters of `GET /v3/blogs/{blogId}/pages/{pageId}`. */
export interface PagesGetParams extends CommonParams {
  blogId: string;
  pageId: string;
  view?: ViewType;
}

/** Parameters of `PATCH /v3/blogs/{blogId}/pages/{pageId}`. */
export interface PagesPatchParams extends CommonParams {
  blogId: string;
  pageId: string;
  publish?: boolean;
  revert?: boolean;
}

/** Parameters of `PUT /v3/blogs/{blogId}/pages/{pageId}`. */
export interface PagesUpdateParams extends CommonParams {
  blogId: string;
  pageId: string;
  publish?: boolean;
  revert?: boolean;
}

/** Parameters of `POST /v3/blogs/{blogId}/pages/{pageId}/publish`. */
export interface PagesPublishParams extends CommonParams {
  blogId: string;
  pageId: string;
}

/** Parameters of `POST /v3/blogs/{blogId}/pages/{pageId}/revert`. */
export interface PagesRevertParams extends CommonParams {
  blogId: string;
  pageId: string;
}

/** Parameters of `GET /v3/blogs/{blogId}/pageviews`. */
export interface PageViewsGetParams extends CommonParams {
  blogId: string;
  range?: PageViewRange[];
}

/** Parameters of `GET /v3/blogs/{blogId}/posts`. */
export interface PostsListParams extends CommonParams {
  blogId: string;
  endDate?: string;
  fetchBodies?: boolean;
  fetchImages?: boolean;
  labels?: string;
  maxResults?: number;
  orderBy?: OrderBy;
  pageToken?: string;
  sortOption?: SortOption;
  startDate?: string;
  status?: PostStatus[];
  view?: ViewType;
}

/** Parameters of `POST /v3/blogs/{blogId}/posts`. */
export interface PostsInsertParams extends CommonParams {
  blogId: string;
  fetchBody?: boolean;
  fetchImages?: boolean;
  isDraft?: boolean;
}

/** Parameters of `GET /v3/blogs/{blogId}/posts/bypath`. */
export interface PostsGetByPathParams extends CommonParams {
  blogId: string;
  path: string;
  maxComments?: number;
  view?: ViewType;
}

/** Parameters of `GET /v3/blogs/{blogId}/posts/search`. */
export interface PostsSearchParams extends CommonParams {
  blogId: string;
  q: string;
  fetchBodies?: boolean;
  orderBy?: OrderBy;
}

/** Parameters of `DELETE /v3/blogs/{blogId}/posts/{postId}`. */
export interface PostsDeleteParams extends CommonParams {
  blogId: string;
  postId: string;
  useTrash?: boolean;
}

/** Parameters of `GET /v3/blogs/{blogId}/posts/{postId}`. */
export interface PostsGetParams extends CommonParams {
  blogId: string;
  postId: string;
  fetchBody?: boolean;
  fetchImages?: boolean;
  maxComments?: number;
  view?: ViewType;
}

/** Parameters of `PATCH /v3/blogs/{blogId}/posts/{postId}`. */
export interface PostsPatchParams extends CommonParams {
  blogId: string;
  postId: string;
  fetchBody?: boolean;
  fetchImages?: boolean;
  maxComments?: number;
  publish?: boolean;
  revert?: boolean;
}

/** Parameters of `PUT /v3/blogs/{blogId}/posts/{postId}`. */
export interface PostsUpdateParams extends CommonParams {
  blogId: string;
  postId: string;
  fetchBody?: boolean;
  fetchImages?: boolean;
  maxComments?: number;
  publish?: boolean;
  revert?: boolean;
}

/** Parameters of `GET /v3/blogs/{blogId}/posts/{postId}/comments`. */
export interface CommentsListParams extends CommonParams {
  blogId: string;
  postId: string;
  endDate?: string;
  fetchBodies?: boolean;
  maxResults?: number;
  pageToken?: string;
  startDate?: string;
  status?: CommentStatus;
  view?: ViewType;
}

/** Parameters of `DELETE /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}`. */
export interface CommentsDeleteParams extends CommonParams {
  blogId: string;
  postId: string;
  commentId: string;
}

/** Parameters of `GET /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}`. */
export interface CommentsGetParams extends CommonParams {
  blogId: string;
  postId: string;
  commentId: string;
  view?: ViewType;
}

/** Parameters of `POST .../comments/{commentId}/approve`. */
export interface CommentsApproveParams extends CommonParams {
  blogId: string;
  postId: string;
  commentId: string;
}

/** Parameters of `POST .../comments/{commentId}/removecontent`. */
export interface CommentsRemoveContentParams extends CommonParams {
  blogId: string;
  postId: string;
  commentId: string;
}

/** Parameters of `POST .../comments/{commentId}/spam`. */
export interface CommentsMarkAsSpamParams extends CommonParams {
  blogId: string;
  postId: string;
  commentId: string;
}

/** Parameters of `POST /v3/blogs/{blogId}/posts/{postId}/publish`. */
export interface PostsPublishParams extends CommonParams {
  blogId: string;
  postId: string;
  publishDate?: string;
}

/** Parameters of `POST /v3/blogs/{blogId}/posts/{postId}/revert`. */
export interface PostsRevertParams extends CommonParams {
  blogId: string;
  postId: string;
}

/** Parameters of `GET /v3/users/{userId}`. */
export interface UsersGetParams extends CommonParams {
  userId: string;
}

/** Parameters of `GET /v3/users/{userId}/blogs`. */
export interface BlogsListByUserParams extends CommonParams {
  userId: string;
  fetchUserInfo?: boolean;
  role?: ViewType[];
  status?: BlogStatus[];
  view?: ViewType;
}

/** Parameters of `GET /v3/users/{userId}/blogs/{blogId}`. */
export interface BlogUserInfosGetParams extends CommonParams {
  userId: string;
  blogId: string;
  maxPosts?: number;
}

/** Parameters of `GET /v3/users/{userId}/blogs/{blogId}/posts`. */
export interface PostUserInfosListParams extends CommonParams {
  userId: string;
  blogId: string;
  endDate?: string;
  fetchBodies?: boolean;
  labels?: string;
  maxResults?: number;
  orderBy?: OrderBy;
  pageToken?: string;
  startDate?: string;
  status?: PostStatus[];
  view?: ViewType;
}

/** Parameters of `GET /v3/users/{userId}/blogs/{blogId}/posts/{postId}`. */
export interface PostUserInfosGetParams extends CommonParams {
  userId: string;
  blogId: string;
  postId: string;
  maxComments?: number;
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

/** Query value accepted by {@link BloggerClient.buildUrl}. */
type UrlQueryValue = QueryValue | readonly string[];

const DEFAULT_BASE_URL = "https://blogger.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_DEPTH = 12;
const MAX_BODY_BYTES = 1_000_000;
const MAX_PATH_PARAM_LENGTH = 1024;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const CRLF_OR_CONTROL = /[\r\n\u0000\u000b\u000c\u2028\u2029]/;
const ENCODED_CRLF = /%0d|%0a/i;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function commonQuery(params: CommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.access_token,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauth_token,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.upload_protocol,
    uploadType: params.uploadType,
  };
}

/**
 * Reject CRLF, control characters and percent-encoded line breaks so a header
 * value can never smuggle a second header or split the request.
 */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF_OR_CONTROL.test(value) || ENCODED_CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Reject traversal, absolute paths, encoded separators, control characters and
 * over-long values before a path parameter is percent-encoded into the URL.
 */
export function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter too long");
  }
  if (
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    ENCODED_TRAVERSAL.test(raw) ||
    CONTROL_CHARS.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Reject keys that could pollute a prototype (`__proto__`, `constructor`,
 * `prototype`) at any depth, and guard against pathologically deep payloads.
 */
export function assertSafeStructure(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeStructure(item, depth + 1);
    }
    return;
  }
  for (const key of Object.keys(value)) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error(`Unsafe object key: ${key}`);
    }
    assertSafeStructure((value as Record<string, unknown>)[key], depth + 1);
  }
}

/** Serialize a request body after rejecting prototype-pollution payloads. */
export function serializeBody(body: unknown): string {
  assertSafeStructure(body);
  const text = JSON.stringify(body);
  if (text !== undefined && text.length > MAX_BODY_BYTES) {
    throw new Error("Request body too large");
  }
  return text ?? "null";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, allowText: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok && !allowText) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Truncate a server-supplied string so error bodies cannot blow up logs. */
function truncate(value: string, max = 500): string {
  return value.length > max ? `${value.slice(0, max)}[truncated]` : value;
}

/** Extract a short, non-sensitive message from an error body. */
function describeErrorBody(body: unknown): string {
  if (typeof body === "string") {
    return truncate(body);
  }
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const error = record["error"];
    if (error && typeof error === "object") {
      const message = (error as Record<string, unknown>)["message"];
      if (typeof message === "string") {
        return truncate(message);
      }
    }
    const message = record["message"];
    if (typeof message === "string") {
      return truncate(message);
    }
  }
  return "request failed";
}

/** Strip bearer tokens, api keys and credentials out of an error message. */
export function redactError(error: unknown): Error {
  const raw = error instanceof Error ? error.message : String(error);
  const message = raw
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]")
    .replace(/(access_token|oauth_token|api[_-]?key|key)=[^&\s]+/gi, "$1=[redacted]")
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[redacted]")
    .slice(0, 300);
  const safe = new Error(message);
  safe.name = error instanceof Error ? error.name : "Error";
  return safe;
}

/**
 * Typed client for the Blogger API v3.
 *
 * @example
 * const client = new BloggerClient({ accessToken: process.env.BLOGGER_TOKEN });
 * const blog = await client.blogsGet({ blogId: "1234" });
 */
export class BloggerClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: AccessTokenProvider | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.getAccessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Resolve the bearer token, de-duplicating concurrent refreshes so a burst of
   * parallel requests performs exactly one refresh (OAuth refresh mutex).
   */
  private async resolveToken(): Promise<string | undefined> {
    if (!this.tokenProvider) {
      return this.accessToken;
    }
    if (!this.pendingToken) {
      const refresh = this.tokenProvider();
      this.pendingToken = refresh.finally(() => {
        this.pendingToken = null;
      });
    }
    return this.pendingToken;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, UrlQueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw new Error("Embedded credentials are not allowed in the base URL");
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
    if (url.origin !== base.origin || !url.pathname.startsWith(`${basePath}${relative.split("?")[0]}`)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value === undefined || value === null || value === "") continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, sanitizeHeaderValue(String(item)));
        }
      } else {
        url.searchParams.set(key, sanitizeHeaderValue(String(value)));
      }
    }
    return url;
  }

  /** `GET /v3/blogs/byurl` - gets a blog by url. */
  async blogsGetByUrl(params: BlogsGetByUrlParams, options: RequestOptions = {}): Promise<Blog> {
    return this.op<Blog>(
      "GET",
      "/v3/blogs/byurl",
      {},
      { ...commonQuery(params), url: params.url, view: params.view },
      undefined,
      options
    );
  }

  /** `GET /v3/blogs/{blogId}` - gets a blog by id. */
  async blogsGet(params: BlogsGetParams, options: RequestOptions = {}): Promise<Blog> {
    return this.op<Blog>(
      "GET",
      "/v3/blogs/{blogId}",
      { blogId: params.blogId },
      { ...commonQuery(params), maxPosts: params.maxPosts, view: params.view },
      undefined,
      options
    );
  }

  /** `GET /v3/blogs/{blogId}/comments` - lists comments by blog. */
  async commentsListByBlog(
    params: CommentsListByBlogParams,
    options: RequestOptions = {}
  ): Promise<CommentList> {
    return this.op<CommentList>(
      "GET",
      "/v3/blogs/{blogId}/comments",
      { blogId: params.blogId },
      {
        ...commonQuery(params),
        endDate: params.endDate,
        fetchBodies: params.fetchBodies,
        maxResults: params.maxResults,
        pageToken: params.pageToken,
        startDate: params.startDate,
        status: params.status,
      },
      undefined,
      options
    );
  }

  /** `GET /v3/blogs/{blogId}/pages` - lists pages. */
  async pagesList(params: PagesListParams, options: RequestOptions = {}): Promise<PageList> {
    return this.op<PageList>(
      "GET",
      "/v3/blogs/{blogId}/pages",
      { blogId: params.blogId },
      {
        ...commonQuery(params),
        fetchBodies: params.fetchBodies,
        maxResults: params.maxResults,
        pageToken: params.pageToken,
        status: params.status,
        view: params.view,
      },
      undefined,
      options
    );
  }

  /** `POST /v3/blogs/{blogId}/pages` - inserts a page. */
  async pagesInsert(
    params: PagesInsertParams,
    body: Page,
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.op<Page>(
      "POST",
      "/v3/blogs/{blogId}/pages",
      { blogId: params.blogId },
      { ...commonQuery(params), isDraft: params.isDraft },
      body,
      options
    );
  }

  /** `DELETE /v3/blogs/{blogId}/pages/{pageId}` - deletes a page. */
  async pagesDelete(params: PagesDeleteParams, options: RequestOptions = {}): Promise<void> {
    await this.op<undefined>(
      "DELETE",
      "/v3/blogs/{blogId}/pages/{pageId}",
      { blogId: params.blogId, pageId: params.pageId },
      { ...commonQuery(params), useTrash: params.useTrash },
      undefined,
      options
    );
  }

  /** `GET /v3/blogs/{blogId}/pages/{pageId}` - gets a page. */
  async pagesGet(params: PagesGetParams, options: RequestOptions = {}): Promise<Page> {
    return this.op<Page>(
      "GET",
      "/v3/blogs/{blogId}/pages/{pageId}",
      { blogId: params.blogId, pageId: params.pageId },
      { ...commonQuery(params), view: params.view },
      undefined,
      options
    );
  }

  /** `PATCH /v3/blogs/{blogId}/pages/{pageId}` - patches a page. */
  async pagesPatch(
    params: PagesPatchParams,
    body: Page,
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.op<Page>(
      "PATCH",
      "/v3/blogs/{blogId}/pages/{pageId}",
      { blogId: params.blogId, pageId: params.pageId },
      { ...commonQuery(params), publish: params.publish, revert: params.revert },
      body,
      options
    );
  }

  /** `PUT /v3/blogs/{blogId}/pages/{pageId}` - updates a page. */
  async pagesUpdate(
    params: PagesUpdateParams,
    body: Page,
    options: RequestOptions = {}
  ): Promise<Page> {
    return this.op<Page>(
      "PUT",
      "/v3/blogs/{blogId}/pages/{pageId}",
      { blogId: params.blogId, pageId: params.pageId },
      { ...commonQuery(params), publish: params.publish, revert: params.revert },
      body,
      options
    );
  }

  /** `POST /v3/blogs/{blogId}/pages/{pageId}/publish` - publishes a page. */
  async pagesPublish(params: PagesPublishParams, options: RequestOptions = {}): Promise<Page> {
    return this.op<Page>(
      "POST",
      "/v3/blogs/{blogId}/pages/{pageId}/publish",
      { blogId: params.blogId, pageId: params.pageId },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v3/blogs/{blogId}/pages/{pageId}/revert` - reverts a page to draft. */
  async pagesRevert(params: PagesRevertParams, options: RequestOptions = {}): Promise<Page> {
    return this.op<Page>(
      "POST",
      "/v3/blogs/{blogId}/pages/{pageId}/revert",
      { blogId: params.blogId, pageId: params.pageId },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `GET /v3/blogs/{blogId}/pageviews` - gets page views by blog id. */
  async pageViewsGet(params: PageViewsGetParams, options: RequestOptions = {}): Promise<Pageviews> {
    return this.op<Pageviews>(
      "GET",
      "/v3/blogs/{blogId}/pageviews",
      { blogId: params.blogId },
      { ...commonQuery(params), range: params.range },
      undefined,
      options
    );
  }

  /** `GET /v3/blogs/{blogId}/posts` - lists posts. */
  async postsList(params: PostsListParams, options: RequestOptions = {}): Promise<PostList> {
    return this.op<PostList>(
      "GET",
      "/v3/blogs/{blogId}/posts",
      { blogId: params.blogId },
      {
        ...commonQuery(params),
        endDate: params.endDate,
        fetchBodies: params.fetchBodies,
        fetchImages: params.fetchImages,
        labels: params.labels,
        maxResults: params.maxResults,
        orderBy: params.orderBy,
        pageToken: params.pageToken,
        sortOption: params.sortOption,
        startDate: params.startDate,
        status: params.status,
        view: params.view,
      },
      undefined,
      options
    );
  }

  /** `POST /v3/blogs/{blogId}/posts` - inserts a post. */
  async postsInsert(
    params: PostsInsertParams,
    body: Post,
    options: RequestOptions = {}
  ): Promise<Post> {
    return this.op<Post>(
      "POST",
      "/v3/blogs/{blogId}/posts",
      { blogId: params.blogId },
      {
        ...commonQuery(params),
        fetchBody: params.fetchBody,
        fetchImages: params.fetchImages,
        isDraft: params.isDraft,
      },
      body,
      options
    );
  }

  /** `GET /v3/blogs/{blogId}/posts/bypath` - gets a post by path. */
  async postsGetByPath(params: PostsGetByPathParams, options: RequestOptions = {}): Promise<Post> {
    return this.op<Post>(
      "GET",
      "/v3/blogs/{blogId}/posts/bypath",
      { blogId: params.blogId },
      { ...commonQuery(params), path: params.path, maxComments: params.maxComments, view: params.view },
      undefined,
      options
    );
  }

  /** `GET /v3/blogs/{blogId}/posts/search` - searches posts. */
  async postsSearch(params: PostsSearchParams, options: RequestOptions = {}): Promise<PostList> {
    return this.op<PostList>(
      "GET",
      "/v3/blogs/{blogId}/posts/search",
      { blogId: params.blogId },
      { ...commonQuery(params), q: params.q, fetchBodies: params.fetchBodies, orderBy: params.orderBy },
      undefined,
      options
    );
  }

  /** `DELETE /v3/blogs/{blogId}/posts/{postId}` - deletes a post. */
  async postsDelete(params: PostsDeleteParams, options: RequestOptions = {}): Promise<void> {
    await this.op<undefined>(
      "DELETE",
      "/v3/blogs/{blogId}/posts/{postId}",
      { blogId: params.blogId, postId: params.postId },
      { ...commonQuery(params), useTrash: params.useTrash },
      undefined,
      options
    );
  }

  /** `GET /v3/blogs/{blogId}/posts/{postId}` - gets a post. */
  async postsGet(params: PostsGetParams, options: RequestOptions = {}): Promise<Post> {
    return this.op<Post>(
      "GET",
      "/v3/blogs/{blogId}/posts/{postId}",
      { blogId: params.blogId, postId: params.postId },
      {
        ...commonQuery(params),
        fetchBody: params.fetchBody,
        fetchImages: params.fetchImages,
        maxComments: params.maxComments,
        view: params.view,
      },
      undefined,
      options
    );
  }

  /** `PATCH /v3/blogs/{blogId}/posts/{postId}` - patches a post. */
  async postsPatch(
    params: PostsPatchParams,
    body: Post,
    options: RequestOptions = {}
  ): Promise<Post> {
    return this.op<Post>(
      "PATCH",
      "/v3/blogs/{blogId}/posts/{postId}",
      { blogId: params.blogId, postId: params.postId },
      {
        ...commonQuery(params),
        fetchBody: params.fetchBody,
        fetchImages: params.fetchImages,
        maxComments: params.maxComments,
        publish: params.publish,
        revert: params.revert,
      },
      body,
      options
    );
  }

  /** `PUT /v3/blogs/{blogId}/posts/{postId}` - updates a post. */
  async postsUpdate(
    params: PostsUpdateParams,
    body: Post,
    options: RequestOptions = {}
  ): Promise<Post> {
    return this.op<Post>(
      "PUT",
      "/v3/blogs/{blogId}/posts/{postId}",
      { blogId: params.blogId, postId: params.postId },
      {
        ...commonQuery(params),
        fetchBody: params.fetchBody,
        fetchImages: params.fetchImages,
        maxComments: params.maxComments,
        publish: params.publish,
        revert: params.revert,
      },
      body,
      options
    );
  }

  /** `GET /v3/blogs/{blogId}/posts/{postId}/comments` - lists comments. */
  async commentsList(
    params: CommentsListParams,
    options: RequestOptions = {}
  ): Promise<CommentList> {
    return this.op<CommentList>(
      "GET",
      "/v3/blogs/{blogId}/posts/{postId}/comments",
      { blogId: params.blogId, postId: params.postId },
      {
        ...commonQuery(params),
        endDate: params.endDate,
        fetchBodies: params.fetchBodies,
        maxResults: params.maxResults,
        pageToken: params.pageToken,
        startDate: params.startDate,
        status: params.status,
        view: params.view,
      },
      undefined,
      options
    );
  }

  /** `DELETE /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}` - deletes a comment. */
  async commentsDelete(
    params: CommentsDeleteParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.op<undefined>(
      "DELETE",
      "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}",
      { blogId: params.blogId, postId: params.postId, commentId: params.commentId },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `GET /v3/blogs/{blogId}/posts/{postId}/comments/{commentId}` - gets a comment. */
  async commentsGet(params: CommentsGetParams, options: RequestOptions = {}): Promise<Comment> {
    return this.op<Comment>(
      "GET",
      "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}",
      { blogId: params.blogId, postId: params.postId, commentId: params.commentId },
      { ...commonQuery(params), view: params.view },
      undefined,
      options
    );
  }

  /** `POST .../comments/{commentId}/approve` - marks a comment as not spam. */
  async commentsApprove(
    params: CommentsApproveParams,
    options: RequestOptions = {}
  ): Promise<Comment> {
    return this.op<Comment>(
      "POST",
      "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/approve",
      { blogId: params.blogId, postId: params.postId, commentId: params.commentId },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `POST .../comments/{commentId}/removecontent` - removes the content of a comment. */
  async commentsRemoveContent(
    params: CommentsRemoveContentParams,
    options: RequestOptions = {}
  ): Promise<Comment> {
    return this.op<Comment>(
      "POST",
      "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/removecontent",
      { blogId: params.blogId, postId: params.postId, commentId: params.commentId },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `POST .../comments/{commentId}/spam` - marks a comment as spam. */
  async commentsMarkAsSpam(
    params: CommentsMarkAsSpamParams,
    options: RequestOptions = {}
  ): Promise<Comment> {
    return this.op<Comment>(
      "POST",
      "/v3/blogs/{blogId}/posts/{postId}/comments/{commentId}/spam",
      { blogId: params.blogId, postId: params.postId, commentId: params.commentId },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `POST /v3/blogs/{blogId}/posts/{postId}/publish` - publishes a post. */
  async postsPublish(params: PostsPublishParams, options: RequestOptions = {}): Promise<Post> {
    return this.op<Post>(
      "POST",
      "/v3/blogs/{blogId}/posts/{postId}/publish",
      { blogId: params.blogId, postId: params.postId },
      { ...commonQuery(params), publishDate: params.publishDate },
      undefined,
      options
    );
  }

  /** `POST /v3/blogs/{blogId}/posts/{postId}/revert` - reverts a post to draft. */
  async postsRevert(params: PostsRevertParams, options: RequestOptions = {}): Promise<Post> {
    return this.op<Post>(
      "POST",
      "/v3/blogs/{blogId}/posts/{postId}/revert",
      { blogId: params.blogId, postId: params.postId },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `GET /v3/users/{userId}` - gets one user. */
  async usersGet(params: UsersGetParams, options: RequestOptions = {}): Promise<User> {
    return this.op<User>(
      "GET",
      "/v3/users/{userId}",
      { userId: params.userId },
      commonQuery(params),
      undefined,
      options
    );
  }

  /** `GET /v3/users/{userId}/blogs` - lists blogs by user. */
  async blogsListByUser(
    params: BlogsListByUserParams,
    options: RequestOptions = {}
  ): Promise<BlogList> {
    return this.op<BlogList>(
      "GET",
      "/v3/users/{userId}/blogs",
      { userId: params.userId },
      {
        ...commonQuery(params),
        fetchUserInfo: params.fetchUserInfo,
        role: params.role,
        status: params.status,
        view: params.view,
      },
      undefined,
      options
    );
  }

  /** `GET /v3/users/{userId}/blogs/{blogId}` - gets one blog and user info pair. */
  async blogUserInfosGet(
    params: BlogUserInfosGetParams,
    options: RequestOptions = {}
  ): Promise<BlogUserInfo> {
    return this.op<BlogUserInfo>(
      "GET",
      "/v3/users/{userId}/blogs/{blogId}",
      { userId: params.userId, blogId: params.blogId },
      { ...commonQuery(params), maxPosts: params.maxPosts },
      undefined,
      options
    );
  }

  /** `GET /v3/users/{userId}/blogs/{blogId}/posts` - lists post and user info pairs. */
  async postUserInfosList(
    params: PostUserInfosListParams,
    options: RequestOptions = {}
  ): Promise<PostUserInfosList> {
    return this.op<PostUserInfosList>(
      "GET",
      "/v3/users/{userId}/blogs/{blogId}/posts",
      { userId: params.userId, blogId: params.blogId },
      {
        ...commonQuery(params),
        endDate: params.endDate,
        fetchBodies: params.fetchBodies,
        labels: params.labels,
        maxResults: params.maxResults,
        orderBy: params.orderBy,
        pageToken: params.pageToken,
        startDate: params.startDate,
        status: params.status,
        view: params.view,
      },
      undefined,
      options
    );
  }

  /** `GET /v3/users/{userId}/blogs/{blogId}/posts/{postId}` - gets one post and user info pair. */
  async postUserInfosGet(
    params: PostUserInfosGetParams,
    options: RequestOptions = {}
  ): Promise<PostUserInfo> {
    return this.op<PostUserInfo>(
      "GET",
      "/v3/users/{userId}/blogs/{blogId}/posts/{postId}",
      { userId: params.userId, blogId: params.blogId, postId: params.postId },
      { ...commonQuery(params), maxComments: params.maxComments },
      undefined,
      options
    );
  }

  private async op<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, UrlQueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    const payload = body === undefined ? undefined : serializeBody(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          if (!HEADER_NAME.test(key)) {
            throw new Error(`Invalid header name: ${truncate(key, 80)}`);
          }
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiKey !== undefined) {
          headers.set("X-Goog-Api-Key", sanitizeHeaderValue(this.apiKey));
        }
        const token = await this.resolveToken();
        if (token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, false);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const message = redactError(
          new Error(`HTTP ${response.status} for ${method} ${path}: ${describeErrorBody(parsed)}`)
        ).message;
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw redactError(error);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw redactError(lastError);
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

/** Convenience factory mirroring `new BloggerClient(options)`. */
export function createClient(options: ClientOptions = {}): BloggerClient {
  return new BloggerClient(options);
}
