/**
 * Zero-dependency TypeScript SDK for the trash nothing API v1.3
 * (`apisguru-apis-trashnothing.com-1.3-openapi`).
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
  { method: "GET", path: "/groups", operationId: "search_groups" },
  { method: "GET", path: "/groups/multiple", operationId: "get_groups_by_ids" },
  { method: "GET", path: "/groups/{group_id}", operationId: "get_group" },
  { method: "GET", path: "/posts", operationId: "get_posts" },
  { method: "GET", path: "/posts/all", operationId: "get_all_posts" },
  { method: "GET", path: "/posts/all/changes", operationId: "get_all_posts_changes" },
  { method: "GET", path: "/posts/multiple", operationId: "get_posts_by_ids" },
  { method: "GET", path: "/posts/search", operationId: "search_posts" },
  { method: "GET", path: "/posts/{post_id}", operationId: "get_post" },
  { method: "GET", path: "/posts/{post_id}/display", operationId: "get_post_and_related_data" },
  { method: "GET", path: "/users/{user_id}/posts", operationId: "get_user_posts" },
  { method: "GET", path: "/users/{user_id}/posts/search", operationId: "search_user_posts" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A date-time accepted as either an ISO 8601 string or a `Date`. */
export type DateTime = string | Date;

/** Photo attached to a post. */
export interface Photo {
  readonly photo_id?: string;
  readonly url?: string;
  readonly thumbnail?: string;
  readonly blurhash?: string | null;
  readonly images?: readonly { readonly url: string; readonly width: number; readonly height: number }[];
}

/** A group run by volunteer moderators. */
export interface Group {
  readonly group_id?: string;
  readonly name?: string;
  readonly identifier?: string;
  readonly homepage?: string;
  readonly latitude?: number;
  readonly longitude?: number;
  readonly member_count?: number;
  readonly open_archives?: boolean;
  readonly open_membership?: boolean;
  readonly has_questions?: boolean;
  readonly timezone?: string;
  readonly country?: { readonly abbreviation: string; readonly name: string } | null;
  readonly region?: { readonly abbreviation: string; readonly name: string } | null;
  readonly membership?: {
    readonly date: string;
    readonly status: string;
    readonly questionnaire: { readonly message: string | null; readonly questions: readonly string[] } | null;
  } | null;
}

/** Feedback left about a user. */
export interface Feedback {
  readonly feedback_id?: string;
  readonly user_id?: string;
  readonly reviewer_user_id?: string;
  readonly date?: string;
  readonly positive?: boolean;
  readonly content?: string | null;
}

/** A trash nothing user. */
export interface User {
  readonly user_id?: string;
  readonly username?: string | null;
  readonly firstname?: string | null;
  readonly lastname?: string | null;
  readonly about_me?: string | null;
  readonly country?: string | null;
  readonly member_since?: string;
  readonly profile_image?: string | null;
  readonly reply_time?: number | null;
  readonly feedback?: {
    readonly score?: number | null;
    readonly percent_positive?: number | null;
    readonly restriction?: string | null;
  };
}

/** An offer, wanted, admin, taken or received post. */
export interface Post {
  readonly post_id?: string;
  readonly user_id?: string;
  readonly group_id?: string | null;
  readonly title?: string;
  readonly content?: string;
  readonly type?: string;
  readonly date?: string;
  readonly expiration?: string | null;
  readonly outcome?: string | null;
  readonly source?: string;
  readonly url?: string;
  readonly footer?: string | null;
  readonly latitude?: number | null;
  readonly longitude?: number | null;
  readonly repost_count?: number;
  readonly reselling?: boolean | null;
  readonly photos?: readonly Photo[] | null;
}

/** A post returned from a search endpoint. */
export interface PostSearchResult extends Post {
  readonly search_title?: string | null;
  readonly search_content?: string | null;
}

/** Paged group list returned by `GET /groups`. */
export interface GroupsPage {
  readonly groups: readonly Group[];
  readonly num_groups: number;
  readonly num_pages: number;
  readonly page: number;
  readonly per_page: number;
  readonly start_index: number;
  readonly end_index: number;
}

/** Paged post list returned by the post listing endpoints. */
export interface PostsPage {
  readonly posts: readonly Post[];
  readonly group_ids: readonly string[] | null;
  readonly last_listings_view?: string | null;
  readonly num_posts: number;
  readonly num_pages: number;
  readonly page: number;
  readonly per_page: number;
  readonly start_index: number;
  readonly end_index: number;
}

/** Display payload returned by `GET /posts/{post_id}/display`. */
export interface PostDisplay {
  readonly post: Post;
  readonly author: User;
  readonly author_offer_count: number;
  readonly author_wanted_count: number;
  readonly author_posts: readonly Post[];
  readonly groups: readonly Group[];
  readonly bookmarked: boolean | null;
  readonly replied: boolean | null;
  readonly viewed: boolean | null;
  readonly user_can_reply: boolean;
  readonly feedback: readonly Feedback[];
}

/** A single post change returned by `GET /posts/all/changes`. */
export interface PostChange {
  readonly post_id: string;
  readonly date: string;
  readonly type: string;
}

/** Parameters shared by the post listing endpoints. */
export interface PostListParams {
  types: string;
  sources: string;
  sort_by?: "date" | "active" | "distance" | string;
  group_ids?: string;
  per_page?: number;
  page?: number;
  device_pixel_ratio?: number;
  latitude?: number;
  longitude?: number;
  radius?: number;
  date_min?: DateTime;
  date_max?: DateTime;
  outcomes?: string;
  user_state?: string;
  include_reposts?: number;
}

/** Parameters accepted by `GET /groups`. */
export interface SearchGroupsParams {
  name?: string;
  latitude?: number;
  longitude?: number;
  distance?: number;
  country?: string;
  region?: string;
  postal_code?: string;
  page?: number;
  per_page?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** API key sent as the `api_key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Backoff base delay in milliseconds (default 50). */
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

const DEFAULT_BASE_URL = "https://trashnothing.com/api/v1.3";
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

function toQueryDate(value: DateTime | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value === "string") {
    return value;
  }
  return value.toISOString().replace(/\.\d{3}Z$/, "");
}

function segment(value: string): string {
  return encodeURIComponent(value);
}

function queryOf(params: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the trash nothing API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const groups = await client.searchGroups({ country: "US" });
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

  /** `GET /groups` — search groups by name, location or region. */
  searchGroups(params: SearchGroupsParams = {}, options: RequestOptions = {}): Promise<GroupsPage> {
    return this.request<GroupsPage>(
      "/groups",
      queryOf({
        name: params.name,
        latitude: params.latitude,
        longitude: params.longitude,
        distance: params.distance,
        country: params.country,
        region: params.region,
        postal_code: params.postal_code,
        page: params.page,
        per_page: params.per_page,
      }),
      options
    );
  }

  /** `GET /groups/multiple` — retrieve up to 20 groups by ID. */
  getGroupsByIds(groupIds: string, options: RequestOptions = {}): Promise<Group[]> {
    return this.request<Group[]>("/groups/multiple", { group_ids: groupIds }, options);
  }

  /** `GET /groups/{group_id}` — retrieve a single group. */
  getGroup(groupId: string, options: RequestOptions = {}): Promise<Group> {
    return this.request<Group>(`/groups/${segment(groupId)}`, {}, options);
  }

  /** `GET /posts` — list posts filtered by type, source and location. */
  getPosts(params: PostListParams, options: RequestOptions = {}): Promise<PostsPage> {
    return this.request<PostsPage>("/posts", this.postQuery(params), options);
  }

  /** `GET /posts/all` — feed of all publicly published posts. */
  getAllPosts(
    params: { types: string; date_min: DateTime; date_max: DateTime; per_page?: number; page?: number; device_pixel_ratio?: number },
    options: RequestOptions = {}
  ): Promise<{ posts: readonly Post[] }> {
    return this.request<{ posts: readonly Post[] }>(
      "/posts/all",
      queryOf({
        types: params.types,
        date_min: toQueryDate(params.date_min),
        date_max: toQueryDate(params.date_max),
        per_page: params.per_page,
        page: params.page,
        device_pixel_ratio: params.device_pixel_ratio,
      }),
      options
    );
  }

  /** `GET /posts/all/changes` — feed of changes to public posts. */
  getAllPostsChanges(
    params: { date_min: DateTime; date_max: DateTime; per_page?: number; page?: number },
    options: RequestOptions = {}
  ): Promise<{ changes: readonly PostChange[] }> {
    return this.request<{ changes: readonly PostChange[] }>(
      "/posts/all/changes",
      queryOf({
        date_min: toQueryDate(params.date_min),
        date_max: toQueryDate(params.date_max),
        per_page: params.per_page,
        page: params.page,
      }),
      options
    );
  }

  /** `GET /posts/multiple` — retrieve up to 10 posts by ID. */
  getPostsByIds(
    postIds: string,
    options: RequestOptions = {}
  ): Promise<{ posts: readonly Post[]; not_found: readonly string[]; forbidden: readonly string[] }> {
    return this.request<{ posts: readonly Post[]; not_found: readonly string[]; forbidden: readonly string[] }>(
      "/posts/multiple",
      { post_ids: postIds },
      options
    );
  }

  /** `GET /posts/search` — search posts by query string. */
  searchPosts(params: PostListParams & { search: string }, options: RequestOptions = {}): Promise<PostsPage> {
    return this.request<PostsPage>("/posts/search", this.postQuery({ ...params, search: params.search }), options);
  }

  /** `GET /posts/{post_id}` — retrieve a single post. */
  getPost(postId: string, options: RequestOptions = {}): Promise<Post> {
    return this.request<Post>(`/posts/${segment(postId)}`, {}, options);
  }

  /** `GET /posts/{post_id}/display` — post plus everything needed to display it. */
  getPostAndRelatedData(postId: string, options: RequestOptions = {}): Promise<PostDisplay> {
    return this.request<PostDisplay>(`/posts/${segment(postId)}/display`, {}, options);
  }

  /** `GET /users/{user_id}/posts` — list the posts of a user (`me` = current user). */
  getUserPosts(userId: string, params: PostListParams, options: RequestOptions = {}): Promise<PostsPage> {
    return this.request<PostsPage>(`/users/${segment(userId)}/posts`, this.postQuery(params), options);
  }

  /** `GET /users/{user_id}/posts/search` — search the posts of a user. */
  searchUserPosts(
    userId: string,
    params: PostListParams & { search: string },
    options: RequestOptions = {}
  ): Promise<PostsPage> {
    return this.request<PostsPage>(
      `/users/${segment(userId)}/posts/search`,
      this.postQuery({ ...params, search: params.search }),
      options
    );
  }

  private postQuery(params: PostListParams & { search?: string }): Record<string, QueryValue> {
    return queryOf({
      search: params.search,
      sort_by: params.sort_by,
      types: params.types,
      sources: params.sources,
      group_ids: params.group_ids,
      per_page: params.per_page,
      page: params.page,
      device_pixel_ratio: params.device_pixel_ratio,
      latitude: params.latitude,
      longitude: params.longitude,
      radius: params.radius,
      date_min: toQueryDate(params.date_min),
      date_max: toQueryDate(params.date_max),
      outcomes: params.outcomes,
      user_state: params.user_state,
      include_reposts: params.include_reposts,
    });
  }

  private async request<T>(path: string, query: Record<string, QueryValue>, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(path, { ...query, api_key: this.apiKey });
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

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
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
