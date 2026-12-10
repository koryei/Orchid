/**
 * Zero-dependency TypeScript SDK for the Google+ API v1
 * (`apisguru-apis-googleapis.com-plus-v1-openapi`).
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
  { method: "GET", path: "/activities", operationId: "plus.activities.search" },
  { method: "GET", path: "/activities/{activityId}", operationId: "plus.activities.get" },
  { method: "GET", path: "/activities/{activityId}/comments", operationId: "plus.comments.list" },
  { method: "GET", path: "/activities/{activityId}/people/{collection}", operationId: "plus.people.listByActivity" },
  { method: "GET", path: "/comments/{commentId}", operationId: "plus.comments.get" },
  { method: "GET", path: "/people", operationId: "plus.people.search" },
  { method: "GET", path: "/people/{userId}", operationId: "plus.people.get" },
  { method: "GET", path: "/people/{userId}/activities/{collection}", operationId: "plus.activities.list" },
  { method: "GET", path: "/people/{userId}/people/{collection}", operationId: "plus.people.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter values keyed by their OpenAPI template name. */
export type PathParams = Record<string, string | number>;

/** Collection of people attached to an activity. */
export type ActivityPeopleCollection = "plusoners" | "resharers";

/** Collection of people relative to a user. */
export type PeopleCollection = "connected" | "visible";

/** Collection of activities relative to a user. */
export type ActivityCollection = "public";

/** An access control entry. */
export interface PlusAclentryResource {
  readonly displayName?: string;
  readonly id?: string;
  readonly type?: string;
}

/** A collection of access controls for an activity. */
export interface Acl {
  readonly description?: string;
  readonly items?: readonly PlusAclentryResource[];
  readonly kind?: string;
}

/** A location attached to an activity. */
export interface Place {
  readonly address?: { readonly formatted?: string };
  readonly displayName?: string;
  readonly id?: string;
  readonly kind?: string;
  readonly position?: { readonly latitude?: number; readonly longitude?: number };
}

/** A Google+ activity. */
export interface Activity {
  readonly access?: Acl;
  readonly actor?: Record<string, unknown>;
  readonly address?: string;
  readonly annotation?: string;
  readonly crosspostSource?: string;
  readonly etag?: string;
  readonly geocode?: string;
  readonly id?: string;
  readonly kind?: string;
  readonly location?: Place;
  readonly object?: Record<string, unknown>;
  readonly placeId?: string;
  readonly placeName?: string;
  readonly provider?: { readonly title?: string };
  readonly published?: string;
  readonly radius?: string;
  readonly title?: string;
  readonly updated?: string;
  readonly url?: string;
  readonly verb?: string;
}

/** A page of activities. */
export interface ActivityFeed {
  readonly etag?: string;
  readonly id?: string;
  readonly items?: readonly Activity[];
  readonly kind?: string;
  readonly nextLink?: string;
  readonly nextPageToken?: string;
  readonly selfLink?: string;
  readonly title?: string;
  readonly updated?: string;
}

/** A comment on an activity. */
export interface Comment {
  readonly actor?: Record<string, unknown>;
  readonly etag?: string;
  readonly id?: string;
  readonly inReplyTo?: readonly { readonly id?: string; readonly url?: string }[];
  readonly kind?: string;
  readonly object?: Record<string, unknown>;
  readonly plusoners?: { readonly totalItems?: number };
  readonly published?: string;
  readonly selfLink?: string;
  readonly updated?: string;
  readonly verb?: string;
}

/** A page of comments. */
export interface CommentFeed {
  readonly etag?: string;
  readonly id?: string;
  readonly items?: readonly Comment[];
  readonly kind?: string;
  readonly nextLink?: string;
  readonly nextPageToken?: string;
  readonly title?: string;
  readonly updated?: string;
}

/** A Google+ person or page. */
export interface Person {
  readonly aboutMe?: string;
  readonly ageRange?: { readonly max?: number; readonly min?: number };
  readonly birthday?: string;
  readonly braggingRights?: string;
  readonly circledByCount?: number;
  readonly cover?: Record<string, unknown>;
  readonly currentLocation?: string;
  readonly displayName?: string;
  readonly domain?: string;
  readonly emails?: readonly { readonly type?: string; readonly value?: string }[];
  readonly etag?: string;
  readonly gender?: string;
  readonly id?: string;
  readonly image?: { readonly isDefault?: boolean; readonly url?: string };
  readonly isPlusUser?: boolean;
  readonly kind?: string;
  readonly language?: string;
  readonly name?: Record<string, string>;
  readonly nickname?: string;
  readonly objectType?: string;
  readonly occupation?: string;
  readonly organizations?: readonly Record<string, unknown>[];
  readonly placesLived?: readonly { readonly primary?: boolean; readonly value?: string }[];
  readonly plusOneCount?: number;
  readonly relationshipStatus?: string;
  readonly skills?: string;
  readonly tagline?: string;
  readonly url?: string;
  readonly urls?: readonly { readonly label?: string; readonly type?: string; readonly value?: string }[];
  readonly verified?: boolean;
}

/** A page of people. */
export interface PeopleFeed {
  readonly etag?: string;
  readonly items?: readonly Person[];
  readonly kind?: string;
  readonly nextPageToken?: string;
  readonly selfLink?: string;
  readonly title?: string;
  readonly totalItems?: number;
}

/** Query parameters shared by every Google API operation. */
export interface CommonParams {
  /** Data format for the response. */
  alt?: "json";
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the project for quota and reports. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Opaque string representing a user for quota purposes (max 40 chars). */
  quotaUser?: string;
  /** Deprecated. Use quotaUser instead. */
  userIp?: string;
}

/** Parameters accepted by {@link PlusClient.searchActivities}. */
export interface SearchActivitiesParams extends CommonParams {
  /** Full-text search query string. */
  query: string;
  /** Preferred language to search with. */
  language?: string;
  /** Maximum number of activities in the response (1-20). */
  maxResults?: number;
  /** How to order search results. */
  orderBy?: "best" | "recent";
  /** Continuation token from a previous `nextPageToken`. */
  pageToken?: string;
}

/** Parameters accepted by {@link PlusClient.getActivity}. */
export interface GetActivityParams extends CommonParams {
  /** The ID of the activity to get. */
  activityId: string;
}

/** Parameters accepted by {@link PlusClient.listComments}. */
export interface ListCommentsParams extends CommonParams {
  /** The ID of the activity to get comments for. */
  activityId: string;
  /** Maximum number of comments in the response (0-500). */
  maxResults?: number;
  /** Continuation token from a previous `nextPageToken`. */
  pageToken?: string;
  /** The order in which to sort the list of comments. */
  sortOrder?: "ascending" | "descending";
}

/** Parameters accepted by {@link PlusClient.listPeopleByActivity}. */
export interface ListPeopleByActivityParams extends CommonParams {
  /** The ID of the activity to get the list of people for. */
  activityId: string;
  /** The collection of people to list. */
  collection: ActivityPeopleCollection;
  /** Maximum number of people in the response (1-100). */
  maxResults?: number;
  /** Continuation token from a previous `nextPageToken`. */
  pageToken?: string;
}

/** Parameters accepted by {@link PlusClient.getComment}. */
export interface GetCommentParams extends CommonParams {
  /** The ID of the comment to get. */
  commentId: string;
}

/** Parameters accepted by {@link PlusClient.searchPeople}. */
export interface SearchPeopleParams extends CommonParams {
  /** Full-text search query string. */
  query: string;
  /** Preferred language to search with. */
  language?: string;
  /** Maximum number of people in the response (1-50). */
  maxResults?: number;
  /** Continuation token from a previous `nextPageToken`. */
  pageToken?: string;
}

/** Parameters accepted by {@link PlusClient.getPerson}. */
export interface GetPersonParams extends CommonParams {
  /** The ID of the person, or "me" for the authenticated user. */
  userId: string;
}

/** Parameters accepted by {@link PlusClient.listActivities}. */
export interface ListActivitiesParams extends CommonParams {
  /** The ID of the user, or "me" for the authenticated user. */
  userId: string;
  /** The collection of activities to list. */
  collection: ActivityCollection;
  /** Maximum number of activities in the response (1-100). */
  maxResults?: number;
  /** Continuation token from a previous `nextPageToken`. */
  pageToken?: string;
}

/** Parameters accepted by {@link PlusClient.listPeople}. */
export interface ListPeopleParams extends CommonParams {
  /** The ID of the user, or "me" for the authenticated user. */
  userId: string;
  /** The collection of people to list. */
  collection: PeopleCollection;
  /** Maximum number of people in the response (1-100). */
  maxResults?: number;
  /** The order to return people in. */
  orderBy?: "alphabetical" | "best";
  /** Continuation token from a previous `nextPageToken`. */
  pageToken?: string;
}

/** Constructor options for {@link PlusClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://www.googleapis.com/plus/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Reject header values that would allow CRLF header injection. */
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

/** Fill `{placeholder}` segments of a path template, rejecting unsafe values. */
function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null || String(value).length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/** Drop undefined, null and empty-string query values. */
function queryOf(params: Record<string, QueryValue>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = String(value);
    }
  }
  return out;
}

/** Map the shared Google API parameters onto their wire names. */
function commonQuery(params: CommonParams): Record<string, QueryValue> {
  return {
    alt: params.alt,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    userIp: params.userIp,
  };
}

/**
 * Typed client for the Google+ API v1.
 *
 * @example
 * const client = new PlusClient();
 * const person = await client.getPerson({ userId: "me" });
 */
export class PlusClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(queryOf(query ?? {}))) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** `GET /activities` — search public activities. */
  async searchActivities(params: SearchActivitiesParams, options: RequestOptions = {}): Promise<ActivityFeed> {
    return this.request<ActivityFeed>("GET", "/activities", {
      ...commonQuery(params),
      query: params.query,
      language: params.language,
      maxResults: params.maxResults,
      orderBy: params.orderBy,
      pageToken: params.pageToken,
    }, options);
  }

  /** `GET /activities/{activityId}` — get a single activity. */
  async getActivity(params: GetActivityParams, options: RequestOptions = {}): Promise<Activity> {
    const path = fillPath("/activities/{activityId}", { activityId: params.activityId });
    return this.request<Activity>("GET", path, commonQuery(params), options);
  }

  /** `GET /activities/{activityId}/comments` — list comments of an activity. */
  async listComments(params: ListCommentsParams, options: RequestOptions = {}): Promise<CommentFeed> {
    const path = fillPath("/activities/{activityId}/comments", { activityId: params.activityId });
    return this.request<CommentFeed>("GET", path, {
      ...commonQuery(params),
      maxResults: params.maxResults,
      pageToken: params.pageToken,
      sortOrder: params.sortOrder,
    }, options);
  }

  /** `GET /activities/{activityId}/people/{collection}` — list people by activity. */
  async listPeopleByActivity(
    params: ListPeopleByActivityParams,
    options: RequestOptions = {}
  ): Promise<PeopleFeed> {
    const path = fillPath("/activities/{activityId}/people/{collection}", {
      activityId: params.activityId,
      collection: params.collection,
    });
    return this.request<PeopleFeed>("GET", path, {
      ...commonQuery(params),
      maxResults: params.maxResults,
      pageToken: params.pageToken,
    }, options);
  }

  /** `GET /comments/{commentId}` — get a single comment. */
  async getComment(params: GetCommentParams, options: RequestOptions = {}): Promise<Comment> {
    const path = fillPath("/comments/{commentId}", { commentId: params.commentId });
    return this.request<Comment>("GET", path, commonQuery(params), options);
  }

  /** `GET /people` — search all public profiles. */
  async searchPeople(params: SearchPeopleParams, options: RequestOptions = {}): Promise<PeopleFeed> {
    return this.request<PeopleFeed>("GET", "/people", {
      ...commonQuery(params),
      query: params.query,
      language: params.language,
      maxResults: params.maxResults,
      pageToken: params.pageToken,
    }, options);
  }

  /** `GET /people/{userId}` — get a person's profile. */
  async getPerson(params: GetPersonParams, options: RequestOptions = {}): Promise<Person> {
    const path = fillPath("/people/{userId}", { userId: params.userId });
    return this.request<Person>("GET", path, commonQuery(params), options);
  }

  /** `GET /people/{userId}/activities/{collection}` — list a user's activities. */
  async listActivities(params: ListActivitiesParams, options: RequestOptions = {}): Promise<ActivityFeed> {
    const path = fillPath("/people/{userId}/activities/{collection}", {
      userId: params.userId,
      collection: params.collection,
    });
    return this.request<ActivityFeed>("GET", path, {
      ...commonQuery(params),
      maxResults: params.maxResults,
      pageToken: params.pageToken,
    }, options);
  }

  /** `GET /people/{userId}/people/{collection}` — list people in a collection. */
  async listPeople(params: ListPeopleParams, options: RequestOptions = {}): Promise<PeopleFeed> {
    const path = fillPath("/people/{userId}/people/{collection}", {
      userId: params.userId,
      collection: params.collection,
    });
    return this.request<PeopleFeed>("GET", path, {
      ...commonQuery(params),
      maxResults: params.maxResults,
      orderBy: params.orderBy,
      pageToken: params.pageToken,
    }, options);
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

/** Convenience factory mirroring `new PlusClient(options)`. */
export function createClient(options: ClientOptions = {}): PlusClient {
  return new PlusClient(options);
}
