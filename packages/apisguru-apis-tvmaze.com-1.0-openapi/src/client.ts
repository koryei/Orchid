/**
 * Zero-dependency TypeScript SDK for the TVmaze user API.
 * Built exclusively on Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type QueryParams = Record<string, unknown>;

/** 0 for watched, 1 for acquired, 2 for skipped. */
export type MarkType = 0 | 1 | 2;

export interface EmbeddedEpisode {
  episode?: JsonObject;
}

export interface MarkedEpisode {
  _embedded?: EmbeddedEpisode;
  episode_id?: number;
  marked_at?: number;
  type?: MarkType;
}

export interface MarkedEpisodeInput {
  marked_at?: number;
  type?: MarkType;
}

export interface BulkResponseItem {
  code?: number;
  errors?: JsonObject;
  input?: JsonObject;
  message?: string;
  result?: JsonObject;
}

export type BulkResponse = BulkResponseItem[];

export interface EpisodeScrobbleInput {
  episode_id: number;
  marked_at?: number;
  type?: MarkType;
}

export interface ShowScrobbleInput {
  airdate?: string;
  episode?: number;
  marked_at?: number;
  season?: number;
  type?: MarkType;
}

export interface EpisodeVote {
  episode_id?: number;
  vote?: number;
  voted_at?: number;
}

export interface EpisodeVoteInput {
  vote?: number;
  voted_at?: number;
}

export interface ShowVote {
  show_id?: number;
  vote?: number;
  voted_at?: number;
}

export interface ShowVoteInput {
  vote?: number;
  voted_at?: number;
}

export interface Follow {
  _embedded?: JsonObject;
}

export interface NetworkFollow extends Follow {
  network_id?: number;
}

export interface PersonFollow extends Follow {
  person_id?: number;
}

export interface ShowFollow extends Follow {
  show_id?: number;
}

export interface WebchannelFollow extends Follow {
  webchannel_id?: number;
}

export interface Tag {
  id?: number;
  name?: string;
}

export interface TagInput {
  name: string;
}

export interface TagInstance {
  _embedded?: JsonObject;
  show_id?: number;
}

export interface AuthStartInput {
  email: string;
  email_confirmation?: boolean;
}

export interface AuthStartResult {
  confirm_url?: string;
  token?: string;
}

export interface AuthPollInput {
  token: string;
}

export interface AuthPollResult {
  apikey?: string;
  username?: string;
}

export interface AuthValidateResult {
  premium?: number;
}

export interface JsonObject {
  [key: string]: unknown;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  /** TVmaze username used for HTTP Basic authentication. */
  username?: string;
  /** TVmaze API key used as the HTTP Basic password. */
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/auth/poll", operationId: "POST_auth-poll" },
  { method: "POST", path: "/auth/start", operationId: "POST_auth-start" },
  { method: "GET", path: "/auth/validate", operationId: "GET_auth-validate" },
  { method: "POST", path: "/scrobble/episodes", operationId: "POST_scrobble-episodes" },
  { method: "PUT", path: "/scrobble/episodes/{episode_id}", operationId: "PUT_scrobble-episodes-episode_id" },
  { method: "POST", path: "/scrobble/shows", operationId: "POST_scrobble-shows" },
  { method: "GET", path: "/scrobble/shows/{show_id}", operationId: "GET_scrobble-shows-show_id" },
  { method: "GET", path: "/user/episodes", operationId: "GET_user-episodes" },
  { method: "DELETE", path: "/user/episodes/{episode_id}", operationId: "DELETE_user-episodes-episode_id" },
  { method: "GET", path: "/user/episodes/{episode_id}", operationId: "GET_user-episodes-episode_id" },
  { method: "PUT", path: "/user/episodes/{episode_id}", operationId: "PUT_user-episodes-episode_id" },
  { method: "GET", path: "/user/follows/networks", operationId: "GET_user-follows-networks" },
  {
    method: "DELETE",
    path: "/user/follows/networks/{network_id}",
    operationId: "DELETE_user-follows-networks-network_id",
  },
  {
    method: "GET",
    path: "/user/follows/networks/{network_id}",
    operationId: "GET_user-follows-networks-network_id",
  },
  {
    method: "PUT",
    path: "/user/follows/networks/{network_id}",
    operationId: "PUT_user-follows-networks-network_id",
  },
  { method: "GET", path: "/user/follows/people", operationId: "GET_user-follows-people" },
  {
    method: "DELETE",
    path: "/user/follows/people/{person_id}",
    operationId: "DELETE_user-follows-people-person_id",
  },
  {
    method: "GET",
    path: "/user/follows/people/{person_id}",
    operationId: "GET_user-follows-people-person_id",
  },
  {
    method: "PUT",
    path: "/user/follows/people/{person_id}",
    operationId: "PUT_user-follows-people-person_id",
  },
  { method: "GET", path: "/user/follows/shows", operationId: "GET_user-follows-shows" },
  {
    method: "DELETE",
    path: "/user/follows/shows/{show_id}",
    operationId: "DELETE_user-follows-shows-show_id",
  },
  { method: "GET", path: "/user/follows/shows/{show_id}", operationId: "GET_user-follows-shows-show_id" },
  { method: "PUT", path: "/user/follows/shows/{show_id}", operationId: "PUT_user-follows-shows-show_id" },
  { method: "GET", path: "/user/follows/webchannels", operationId: "GET_user-follows-webchannels" },
  {
    method: "DELETE",
    path: "/user/follows/webchannels/{webchannel_id}",
    operationId: "DELETE_user-follows-webchannels-webchannel_id",
  },
  {
    method: "GET",
    path: "/user/follows/webchannels/{webchannel_id}",
    operationId: "GET_user-follows-webchannels-webchannel_id",
  },
  {
    method: "PUT",
    path: "/user/follows/webchannels/{webchannel_id}",
    operationId: "PUT_user-follows-webchannels-webchannel_id",
  },
  { method: "GET", path: "/user/tags", operationId: "GET_user-tags" },
  { method: "POST", path: "/user/tags", operationId: "POST_user-tags" },
  { method: "DELETE", path: "/user/tags/{tag_id}", operationId: "DELETE_user-tags-tag_id" },
  { method: "PATCH", path: "/user/tags/{tag_id}", operationId: "PATCH_user-tags-tag_id" },
  { method: "GET", path: "/user/tags/{tag_id}/shows", operationId: "GET_user-tags-tag_id-shows" },
  {
    method: "DELETE",
    path: "/user/tags/{tag_id}/shows/{show_id}",
    operationId: "DELETE_user-tags-tag_id-shows-show_id",
  },
  {
    method: "PUT",
    path: "/user/tags/{tag_id}/shows/{show_id}",
    operationId: "PUT_user-tags-tag_id-shows-show_id",
  },
  { method: "GET", path: "/user/votes/episodes", operationId: "GET_user-votes-episodes" },
  {
    method: "DELETE",
    path: "/user/votes/episodes/{episode_id}",
    operationId: "DELETE_user-votes-episodes-episode_id",
  },
  {
    method: "GET",
    path: "/user/votes/episodes/{episode_id}",
    operationId: "GET_user-votes-episodes-episode_id",
  },
  {
    method: "PUT",
    path: "/user/votes/episodes/{episode_id}",
    operationId: "PUT_user-votes-episodes-episode_id",
  },
  { method: "GET", path: "/user/votes/shows", operationId: "GET_user-votes-shows" },
  { method: "DELETE", path: "/user/votes/shows/{show_id}", operationId: "DELETE_user-votes-shows-show_id" },
  { method: "GET", path: "/user/votes/shows/{show_id}", operationId: "GET_user-votes-shows-show_id" },
  { method: "PUT", path: "/user/votes/shows/{show_id}", operationId: "PUT_user-votes-shows-show_id" },
];

export const DEFAULT_BASE_URL = "https://api.tvmaze.com/v1";

interface RequestOptions {
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function safeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function buildUrl(baseUrl: string, path: string, query: QueryParams): string {
  const base = safeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) url.searchParams.append(key, String(item));
      continue;
    }
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function basicAuth(username: string, apiKey: string): string {
  const raw = `${sanitizeHeaderValue(username)}:${sanitizeHeaderValue(apiKey)}`;
  const bytes = new TextEncoder().encode(raw);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `Basic ${btoa(binary)}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class TvmazeClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private auth: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    if (options.username && options.apiKey) {
      this.auth = basicAuth(options.username, options.apiKey);
    }
  }

  /** Stores HTTP Basic credentials used for subsequent requests. */
  setCredentials(username: string, apiKey: string): void {
    this.auth = basicAuth(username, apiKey);
  }

  /** Clears stored credentials. */
  clearCredentials(): void {
    this.auth = undefined;
  }

  private async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options.query ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      if (this.auth) headers.set("Authorization", this.auth);
      for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let payload: string | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort);
      try {
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** POST /auth/start */
  startAuth(payload: AuthStartInput): Promise<AuthStartResult> {
    if (!payload.email) throw new Error("email is required");
    return this.request<AuthStartResult>("POST", "/auth/start", { body: payload });
  }

  /** POST /auth/poll */
  pollAuth(payload: AuthPollInput): Promise<AuthPollResult> {
    if (!payload.token) throw new Error("token is required");
    return this.request<AuthPollResult>("POST", "/auth/poll", { body: payload });
  }

  /** GET /auth/validate */
  validateAuth(): Promise<AuthValidateResult> {
    return this.request<AuthValidateResult>("GET", "/auth/validate");
  }

  /** POST /scrobble/episodes */
  postScrobbleEpisodes(items: EpisodeScrobbleInput[]): Promise<BulkResponse> {
    return this.request<BulkResponse>("POST", "/scrobble/episodes", { body: items });
  }

  /** PUT /scrobble/episodes/{episode_id} */
  putScrobbleEpisode(episodeId: number, payload: MarkedEpisodeInput = {}): Promise<MarkedEpisode> {
    return this.request<MarkedEpisode>("PUT", fillPath("/scrobble/episodes/{episode_id}", { episode_id: episodeId }), {
      body: payload,
    });
  }

  /** POST /scrobble/shows */
  postScrobbleShows(items: ShowScrobbleInput[], query: QueryParams = {}): Promise<BulkResponse> {
    return this.request<BulkResponse>("POST", "/scrobble/shows", { query, body: items });
  }

  /** GET /scrobble/shows/{show_id} */
  getScrobbleShow(showId: number, query: QueryParams = {}): Promise<MarkedEpisode[]> {
    return this.request<MarkedEpisode[]>(
      "GET",
      fillPath("/scrobble/shows/{show_id}", { show_id: showId }),
      { query }
    );
  }

  /** GET /user/episodes */
  listUserEpisodes(query: QueryParams = {}): Promise<MarkedEpisode[]> {
    return this.request<MarkedEpisode[]>("GET", "/user/episodes", { query });
  }

  /** DELETE /user/episodes/{episode_id} */
  deleteUserEpisode(episodeId: number): Promise<void> {
    return this.request<void>("DELETE", fillPath("/user/episodes/{episode_id}", { episode_id: episodeId }));
  }

  /** GET /user/episodes/{episode_id} */
  getUserEpisode(episodeId: number): Promise<MarkedEpisode> {
    return this.request<MarkedEpisode>("GET", fillPath("/user/episodes/{episode_id}", { episode_id: episodeId }));
  }

  /** PUT /user/episodes/{episode_id} */
  putUserEpisode(episodeId: number, payload: MarkedEpisodeInput = {}): Promise<MarkedEpisode> {
    return this.request<MarkedEpisode>(
      "PUT",
      fillPath("/user/episodes/{episode_id}", { episode_id: episodeId }),
      { body: payload }
    );
  }

  /** GET /user/follows/networks */
  listFollowedNetworks(query: QueryParams = {}): Promise<NetworkFollow[]> {
    return this.request<NetworkFollow[]>("GET", "/user/follows/networks", { query });
  }

  /** DELETE /user/follows/networks/{network_id} */
  deleteFollowedNetwork(networkId: number): Promise<void> {
    return this.request<void>(
      "DELETE",
      fillPath("/user/follows/networks/{network_id}", { network_id: networkId })
    );
  }

  /** GET /user/follows/networks/{network_id} */
  getFollowedNetwork(networkId: number): Promise<NetworkFollow> {
    return this.request<NetworkFollow>(
      "GET",
      fillPath("/user/follows/networks/{network_id}", { network_id: networkId })
    );
  }

  /** PUT /user/follows/networks/{network_id} */
  followNetwork(networkId: number): Promise<NetworkFollow> {
    return this.request<NetworkFollow>(
      "PUT",
      fillPath("/user/follows/networks/{network_id}", { network_id: networkId })
    );
  }

  /** GET /user/follows/people */
  listFollowedPeople(query: QueryParams = {}): Promise<PersonFollow[]> {
    return this.request<PersonFollow[]>("GET", "/user/follows/people", { query });
  }

  /** DELETE /user/follows/people/{person_id} */
  deleteFollowedPerson(personId: number): Promise<void> {
    return this.request<void>(
      "DELETE",
      fillPath("/user/follows/people/{person_id}", { person_id: personId })
    );
  }

  /** GET /user/follows/people/{person_id} */
  getFollowedPerson(personId: number): Promise<PersonFollow> {
    return this.request<PersonFollow>(
      "GET",
      fillPath("/user/follows/people/{person_id}", { person_id: personId })
    );
  }

  /** PUT /user/follows/people/{person_id} */
  followPerson(personId: number): Promise<PersonFollow> {
    return this.request<PersonFollow>(
      "PUT",
      fillPath("/user/follows/people/{person_id}", { person_id: personId })
    );
  }

  /** GET /user/follows/shows */
  listFollowedShows(query: QueryParams = {}): Promise<ShowFollow[]> {
    return this.request<ShowFollow[]>("GET", "/user/follows/shows", { query });
  }

  /** DELETE /user/follows/shows/{show_id} */
  deleteFollowedShow(showId: number): Promise<void> {
    return this.request<void>("DELETE", fillPath("/user/follows/shows/{show_id}", { show_id: showId }));
  }

  /** GET /user/follows/shows/{show_id} */
  getFollowedShow(showId: number): Promise<ShowFollow> {
    return this.request<ShowFollow>("GET", fillPath("/user/follows/shows/{show_id}", { show_id: showId }));
  }

  /** PUT /user/follows/shows/{show_id} */
  followShow(showId: number): Promise<ShowFollow> {
    return this.request<ShowFollow>("PUT", fillPath("/user/follows/shows/{show_id}", { show_id: showId }));
  }

  /** GET /user/follows/webchannels */
  listFollowedWebchannels(query: QueryParams = {}): Promise<WebchannelFollow[]> {
    return this.request<WebchannelFollow[]>("GET", "/user/follows/webchannels", { query });
  }

  /** DELETE /user/follows/webchannels/{webchannel_id} */
  deleteFollowedWebchannel(webchannelId: number): Promise<void> {
    return this.request<void>(
      "DELETE",
      fillPath("/user/follows/webchannels/{webchannel_id}", { webchannel_id: webchannelId })
    );
  }

  /** GET /user/follows/webchannels/{webchannel_id} */
  getFollowedWebchannel(webchannelId: number): Promise<WebchannelFollow> {
    return this.request<WebchannelFollow>(
      "GET",
      fillPath("/user/follows/webchannels/{webchannel_id}", { webchannel_id: webchannelId })
    );
  }

  /** PUT /user/follows/webchannels/{webchannel_id} */
  followWebchannel(webchannelId: number): Promise<WebchannelFollow> {
    return this.request<WebchannelFollow>(
      "PUT",
      fillPath("/user/follows/webchannels/{webchannel_id}", { webchannel_id: webchannelId })
    );
  }

  /** GET /user/tags */
  listTags(): Promise<Tag[]> {
    return this.request<Tag[]>("GET", "/user/tags");
  }

  /** POST /user/tags */
  createTag(payload: TagInput): Promise<Tag> {
    if (!payload.name) throw new Error("name is required");
    return this.request<Tag>("POST", "/user/tags", { body: payload });
  }

  /** DELETE /user/tags/{tag_id} */
  deleteTag(tagId: number): Promise<void> {
    return this.request<void>("DELETE", fillPath("/user/tags/{tag_id}", { tag_id: tagId }));
  }

  /** PATCH /user/tags/{tag_id} */
  updateTag(tagId: number, payload: TagInput): Promise<Tag> {
    return this.request<Tag>("PATCH", fillPath("/user/tags/{tag_id}", { tag_id: tagId }), { body: payload });
  }

  /** GET /user/tags/{tag_id}/shows */
  listTagShows(tagId: number, query: QueryParams = {}): Promise<TagInstance[]> {
    return this.request<TagInstance[]>("GET", fillPath("/user/tags/{tag_id}/shows", { tag_id: tagId }), { query });
  }

  /** DELETE /user/tags/{tag_id}/shows/{show_id} */
  untagShow(tagId: number, showId: number): Promise<void> {
    return this.request<void>(
      "DELETE",
      fillPath("/user/tags/{tag_id}/shows/{show_id}", { tag_id: tagId, show_id: showId })
    );
  }

  /** PUT /user/tags/{tag_id}/shows/{show_id} */
  tagShow(tagId: number, showId: number): Promise<TagInstance> {
    return this.request<TagInstance>(
      "PUT",
      fillPath("/user/tags/{tag_id}/shows/{show_id}", { tag_id: tagId, show_id: showId })
    );
  }

  /** GET /user/votes/episodes */
  listEpisodeVotes(): Promise<EpisodeVote[]> {
    return this.request<EpisodeVote[]>("GET", "/user/votes/episodes");
  }

  /** DELETE /user/votes/episodes/{episode_id} */
  deleteEpisodeVote(episodeId: number): Promise<void> {
    return this.request<void>("DELETE", fillPath("/user/votes/episodes/{episode_id}", { episode_id: episodeId }));
  }

  /** GET /user/votes/episodes/{episode_id} */
  getEpisodeVote(episodeId: number): Promise<EpisodeVote> {
    return this.request<EpisodeVote>(
      "GET",
      fillPath("/user/votes/episodes/{episode_id}", { episode_id: episodeId })
    );
  }

  /** PUT /user/votes/episodes/{episode_id} */
  voteEpisode(episodeId: number, payload: EpisodeVoteInput = {}): Promise<EpisodeVote> {
    return this.request<EpisodeVote>(
      "PUT",
      fillPath("/user/votes/episodes/{episode_id}", { episode_id: episodeId }),
      { body: payload }
    );
  }

  /** GET /user/votes/shows */
  listShowVotes(query: QueryParams = {}): Promise<ShowVote[]> {
    return this.request<ShowVote[]>("GET", "/user/votes/shows", { query });
  }

  /** DELETE /user/votes/shows/{show_id} */
  deleteShowVote(showId: number): Promise<void> {
    return this.request<void>("DELETE", fillPath("/user/votes/shows/{show_id}", { show_id: showId }));
  }

  /** GET /user/votes/shows/{show_id} */
  getShowVote(showId: number): Promise<ShowVote> {
    return this.request<ShowVote>("GET", fillPath("/user/votes/shows/{show_id}", { show_id: showId }));
  }

  /** PUT /user/votes/shows/{show_id} */
  voteShow(showId: number, payload: ShowVoteInput = {}): Promise<ShowVote> {
    return this.request<ShowVote>("PUT", fillPath("/user/votes/shows/{show_id}", { show_id: showId }), {
      body: payload,
    });
  }
}

export function createClient(options: ClientOptions = {}): TvmazeClient {
  return new TvmazeClient(options);
}
