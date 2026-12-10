/**
 * Zero-dependency TypeScript SDK for the VocaDB Web API
 * (`apisguru-apis-vocadb.net-1.0-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Scalar query-string value. */
export type QueryScalar = string | number | boolean;

/** Value accepted as a query-string parameter (arrays repeat the key). */
export type QueryValue = QueryScalar | readonly QueryScalar[] | null | undefined;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Every operation of the OpenAPI document as `[method, path, operationId]`.
 * 100% parity with `specs/valid/apisguru-apis-vocadb.net-1.0-openapi.json`.
 */
export const OPERATIONS = [
  ["GET", "/api/activityEntries", "getActivityEntries"],
  ["GET", "/api/albums", "getAlbums"],
  ["DELETE", "/api/albums/comments/{commentId}", "deleteAlbumComment"],
  ["POST", "/api/albums/comments/{commentId}", "updateAlbumComment"],
  ["GET", "/api/albums/names", "getAlbumNames"],
  ["GET", "/api/albums/new", "getNewAlbums"],
  ["GET", "/api/albums/top", "getTopAlbums"],
  ["DELETE", "/api/albums/{id}", "deleteAlbum"],
  ["GET", "/api/albums/{id}", "getAlbum"],
  ["GET", "/api/albums/{id}/comments", "getAlbumComments"],
  ["POST", "/api/albums/{id}/comments", "createAlbumComment"],
  ["GET", "/api/albums/{id}/reviews", "getAlbumReviews"],
  ["POST", "/api/albums/{id}/reviews", "createAlbumReview"],
  ["DELETE", "/api/albums/{id}/reviews/{reviewId}", "deleteAlbumReview"],
  ["GET", "/api/albums/{id}/tracks", "getAlbumTracks"],
  ["GET", "/api/albums/{id}/tracks/fields", "getAlbumTrackFields"],
  ["GET", "/api/albums/{id}/user-collections", "getAlbumUserCollections"],
  ["GET", "/api/artists", "getArtists"],
  ["DELETE", "/api/artists/comments/{commentId}", "deleteArtistComment"],
  ["POST", "/api/artists/comments/{commentId}", "updateArtistComment"],
  ["GET", "/api/artists/names", "getArtistNames"],
  ["DELETE", "/api/artists/{id}", "deleteArtist"],
  ["GET", "/api/artists/{id}", "getArtist"],
  ["GET", "/api/artists/{id}/comments", "getArtistComments"],
  ["POST", "/api/artists/{id}/comments", "createArtistComment"],
  ["GET", "/api/comments", "getComments"],
  ["GET", "/api/comments/{entryType}-comments", "getEntryComments"],
  ["POST", "/api/comments/{entryType}-comments", "createEntryComment"],
  ["DELETE", "/api/comments/{entryType}-comments/{commentId}", "deleteEntryComment"],
  ["POST", "/api/comments/{entryType}-comments/{commentId}", "updateEntryComment"],
  ["DELETE", "/api/discussions/comments/{commentId}", "deleteDiscussionComment"],
  ["POST", "/api/discussions/comments/{commentId}", "updateDiscussionComment"],
  ["GET", "/api/discussions/folders", "getDiscussionFolders"],
  ["POST", "/api/discussions/folders", "createDiscussionFolder"],
  ["GET", "/api/discussions/folders/{folderId}/topics", "getFolderTopics"],
  ["POST", "/api/discussions/folders/{folderId}/topics", "createFolderTopic"],
  ["GET", "/api/discussions/topics", "getDiscussionTopics"],
  ["DELETE", "/api/discussions/topics/{topicId}", "deleteDiscussionTopic"],
  ["GET", "/api/discussions/topics/{topicId}", "getDiscussionTopic"],
  ["POST", "/api/discussions/topics/{topicId}", "updateDiscussionTopic"],
  ["POST", "/api/discussions/topics/{topicId}/comments", "createTopicComment"],
  ["GET", "/api/entries", "getEntries"],
  ["GET", "/api/entries/names", "getEntryNames"],
  ["GET", "/api/entry-types/{entryType}/{subType}/tag", "getEntryTypeTag"],
  ["GET", "/api/pvs/for-songs", "getPvsForSongs"],
  ["GET", "/api/releaseEventSeries", "getReleaseEventSeriesList"],
  ["DELETE", "/api/releaseEventSeries/{id}", "deleteReleaseEventSeries"],
  ["GET", "/api/releaseEventSeries/{id}", "getReleaseEventSeries"],
  ["GET", "/api/releaseEventSeries/{id}/for-edit", "getReleaseEventSeriesForEdit"],
  ["GET", "/api/releaseEvents", "getReleaseEvents"],
  ["GET", "/api/releaseEvents/names", "getReleaseEventNames"],
  ["GET", "/api/releaseEvents/{eventId}/albums", "getReleaseEventAlbums"],
  ["GET", "/api/releaseEvents/{eventId}/published-songs", "getReleaseEventPublishedSongs"],
  ["POST", "/api/releaseEvents/{eventId}/reports", "reportReleaseEvent"],
  ["DELETE", "/api/releaseEvents/{id}", "deleteReleaseEvent"],
  ["GET", "/api/releaseEvents/{id}", "getReleaseEvent"],
  ["GET", "/api/resources/{cultureCode}", "getResources"],
  ["POST", "/api/songLists", "createSongList"],
  ["DELETE", "/api/songLists/comments/{commentId}", "deleteSongListComment"],
  ["POST", "/api/songLists/comments/{commentId}", "updateSongListComment"],
  ["GET", "/api/songLists/featured", "getFeaturedSongLists"],
  ["GET", "/api/songLists/featured/names", "getFeaturedSongListNames"],
  ["DELETE", "/api/songLists/{id}", "deleteSongList"],
  ["GET", "/api/songLists/{listId}/comments", "getSongListComments"],
  ["POST", "/api/songLists/{listId}/comments", "createSongListComment"],
  ["GET", "/api/songLists/{listId}/songs", "getSongListSongs"],
  ["GET", "/api/songs", "getSongs"],
  ["GET", "/api/songs/byPv", "getSongByPv"],
  ["DELETE", "/api/songs/comments/{commentId}", "deleteSongComment"],
  ["POST", "/api/songs/comments/{commentId}", "updateSongComment"],
  ["GET", "/api/songs/highlighted", "getHighlightedSongs"],
  ["GET", "/api/songs/lyrics/{lyricsId}", "getLyrics"],
  ["GET", "/api/songs/names", "getSongNames"],
  ["GET", "/api/songs/top-rated", "getTopRatedSongs"],
  ["DELETE", "/api/songs/{id}", "deleteSong"],
  ["GET", "/api/songs/{id}", "getSong"],
  ["GET", "/api/songs/{id}/comments", "getSongComments"],
  ["POST", "/api/songs/{id}/comments", "createSongComment"],
  ["GET", "/api/songs/{id}/derived", "getDerivedSongs"],
  ["GET", "/api/songs/{id}/ratings", "getSongRatings"],
  ["POST", "/api/songs/{id}/ratings", "rateSong"],
  ["GET", "/api/songs/{id}/related", "getRelatedSongs"],
  ["GET", "/api/tags", "getTags"],
  ["POST", "/api/tags", "createTag"],
  ["GET", "/api/tags/byName/{name}", "getTagByName"],
  ["GET", "/api/tags/categoryNames", "getTagCategoryNames"],
  ["DELETE", "/api/tags/comments/{commentId}", "deleteTagComment"],
  ["POST", "/api/tags/comments/{commentId}", "updateTagComment"],
  ["GET", "/api/tags/names", "getTagNames"],
  ["GET", "/api/tags/top", "getTopTags"],
  ["DELETE", "/api/tags/{id}", "deleteTag"],
  ["GET", "/api/tags/{id}", "getTag"],
  ["GET", "/api/tags/{tagId}/children", "getTagChildren"],
  ["GET", "/api/tags/{tagId}/comments", "getTagComments"],
  ["POST", "/api/tags/{tagId}/comments", "createTagComment"],
  ["POST", "/api/tags/{tagId}/reports", "reportTag"],
  ["GET", "/api/users", "getUsers"],
  ["GET", "/api/users/current", "getCurrentUser"],
  ["GET", "/api/users/current/album-collection-statuses/{albumId}", "getCurrentUserAlbumCollectionStatus"],
  ["POST", "/api/users/current/albums/{albumId}", "updateCurrentUserAlbumCollection"],
  ["GET", "/api/users/current/followedArtists/{artistId}", "getCurrentUserFollowedArtist"],
  ["DELETE", "/api/users/current/followedTags/{tagId}", "unfollowTag"],
  ["POST", "/api/users/current/followedTags/{tagId}", "followTag"],
  ["GET", "/api/users/current/ratedSongs/{songId}", "getCurrentUserRatedSong"],
  ["POST", "/api/users/current/refreshEntryEdit", "refreshEntryEdit"],
  ["POST", "/api/users/current/songTags/{songId}", "updateCurrentUserSongTags"],
  ["GET", "/api/users/messages/{messageId}", "getUserMessage"],
  ["GET", "/api/users/names", "getUserNames"],
  ["DELETE", "/api/users/profileComments/{commentId}", "deleteProfileComment"],
  ["POST", "/api/users/profileComments/{commentId}", "updateProfileComment"],
  ["GET", "/api/users/{id}", "getUser"],
  ["GET", "/api/users/{id}/album-collection-statuses/{albumId}", "getUserAlbumCollectionStatus"],
  ["GET", "/api/users/{id}/albums", "getUserAlbums"],
  ["GET", "/api/users/{id}/events", "getUserEvents"],
  ["GET", "/api/users/{id}/followedArtists", "getUserFollowedArtists"],
  ["GET", "/api/users/{id}/followedArtists/{artistId}", "getUserFollowedArtist"],
  ["DELETE", "/api/users/{id}/messages", "deleteUserMessages"],
  ["GET", "/api/users/{id}/messages", "getUserMessages"],
  ["POST", "/api/users/{id}/messages", "sendUserMessage"],
  ["GET", "/api/users/{id}/profileComments", "getUserProfileComments"],
  ["POST", "/api/users/{id}/profileComments", "createUserProfileComment"],
  ["GET", "/api/users/{id}/ratedSongs", "getUserRatedSongs"],
  ["GET", "/api/users/{id}/ratedSongs/{songId}", "getUserRatedSong"],
  ["POST", "/api/users/{id}/reports", "reportUser"],
  ["POST", "/api/users/{id}/settings/{settingName}", "updateUserSetting"],
  ["GET", "/api/users/{id}/songLists", "getUserSongLists"],
  ["GET", "/api/venues", "getVenues"],
  ["DELETE", "/api/venues/{id}", "deleteVenue"],
  ["POST", "/api/venues/{id}/reports", "reportVenue"],
] as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Union of every operation id. */
export type OperationId = (typeof OPERATIONS)[number][2];

/** Path-template parameter names extracted from a path string. */
export type PathParamNames<P extends string> = P extends `${string}{${infer Name}}${infer Rest}`
  ? Name | PathParamNames<Rest>
  : never;

/** Path parameters required by a path template. */
export type PathParams<P extends string> = { [K in PathParamNames<P>]: string | number };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Call options accepted by the transport. */
export interface RawCallOptions {
  path?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

/** Typed call options for a specific path template. */
export type CallOptions<P extends string> = RawCallOptions &
  ([PathParamNames<P>] extends [never] ? { path?: never } : { path: PathParams<P> });

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://vocadb.net`. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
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

const DEFAULT_BASE_URL = "https://vocadb.net";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const OPERATION_MAP = new Map<string, (typeof OPERATIONS)[number]>(
  OPERATIONS.map((operation) => [operation[2], operation])
);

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

function parseBody(text: string, ok: boolean): JsonValue {
  if (text.length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Per-operation methods attached by {@link createClient}. */
export type EndpointMethods = {
  [K in OperationId]: (options?: RawCallOptions) => Promise<JsonValue>;
};

/** Typed client for the VocaDB Web API. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL, substituting path parameters and encoding query values. */
  buildUrl(template: string, pathParams?: Record<string, string | number>, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = template.replace(/\{(\w+)\}/g, (_match: string, name: string): string => {
      const value = pathParams?.[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    if (resolved.includes("{") || resolved.includes("}")) {
      throw new Error(`Unresolved path parameters in ${template}`);
    }
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Dispatch one operation by id with path-parameter-aware options. */
  async call<O extends OperationId>(
    operationId: O,
    options?: CallOptions<Extract<(typeof OPERATIONS)[number], readonly [string, string, O]>[1]>
  ): Promise<JsonValue> {
    const operation = OPERATION_MAP.get(operationId);
    if (!operation) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request(operation[0], operation[1], options ?? {});
  }

  /** Transport for any endpoint expressed as a path template. */
  async request<T = JsonValue>(method: string, path: string, options: RawCallOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.path, options.query);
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
      return Math.min(retryAfter * 1000, 5_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Create an SDK client exposing one method per OpenAPI operation. */
export function createClient(options: ClientOptions = {}): OrchidClient & EndpointMethods {
  const client = new OrchidClient(options);
  const methods = {} as EndpointMethods;
  for (const [method, path, operationId] of OPERATIONS) {
    methods[operationId] = (callOptions?: RawCallOptions): Promise<JsonValue> =>
      client.request(method, path, callOptions ?? {});
  }
  return Object.assign(client, methods);
}
