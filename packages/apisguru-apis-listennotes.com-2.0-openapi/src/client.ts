/**
 * Zero-dependency TypeScript SDK for the Listen Notes Podcast API v2
 * (`apisguru-apis-listennotes.com-2.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependency is required.
 */
import type {
  BestPodcastsParams,
  BestPodcastsResponse,
  CuratedListFull,
  DeletePodcastParams,
  DeletePodcastResponse,
  EpisodeByIdParams,
  EpisodeFull,
  GetCuratedPodcastsResponse,
  GetEpisodeRecommendationsResponse,
  GetEpisodesInBatchForm,
  GetEpisodesInBatchResponse,
  GetGenresResponse,
  GetLanguagesResponse,
  GetPodcastRecommendationsResponse,
  GetPodcastsInBatchForm,
  GetPodcastsInBatchResponse,
  GetRegionsResponse,
  PlaylistByIdParams,
  PlaylistResponse,
  PlaylistsParams,
  PlaylistsResponse,
  PodcastAudienceResponse,
  PodcastByIdParams,
  PodcastDomainResponse,
  PodcastFull,
  RelatedSearchesResponse,
  SearchParams,
  SearchResponse,
  SpellCheckResponse,
  SubmitPodcastForm,
  SubmitPodcastResponse,
  TrendingSearchesResponse,
  TypeaheadResponse,
} from "./types";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/best_podcasts", operationId: "getBestPodcasts" },
  { method: "GET", path: "/curated_podcasts", operationId: "getCuratedPodcasts" },
  { method: "GET", path: "/curated_podcasts/{id}", operationId: "getCuratedPodcastById" },
  { method: "POST", path: "/episodes", operationId: "getEpisodesInBatch" },
  { method: "GET", path: "/episodes/{id}", operationId: "getEpisodeById" },
  { method: "GET", path: "/episodes/{id}/recommendations", operationId: "getEpisodeRecommendations" },
  { method: "GET", path: "/genres", operationId: "getGenres" },
  { method: "GET", path: "/just_listen", operationId: "justListen" },
  { method: "GET", path: "/languages", operationId: "getLanguages" },
  { method: "GET", path: "/playlists", operationId: "getPlaylists" },
  { method: "GET", path: "/playlists/{id}", operationId: "getPlaylistById" },
  { method: "POST", path: "/podcasts", operationId: "getPodcastsInBatch" },
  { method: "GET", path: "/podcasts/domains/{domain_name}", operationId: "getPodcastsByDomainName" },
  { method: "POST", path: "/podcasts/submit", operationId: "submitPodcast" },
  { method: "DELETE", path: "/podcasts/{id}", operationId: "deletePodcastById" },
  { method: "GET", path: "/podcasts/{id}", operationId: "getPodcastById" },
  { method: "GET", path: "/podcasts/{id}/audience", operationId: "getPodcastAudience" },
  { method: "GET", path: "/podcasts/{id}/recommendations", operationId: "getPodcastRecommendations" },
  { method: "GET", path: "/regions", operationId: "getRegions" },
  { method: "GET", path: "/related_searches", operationId: "getRelatedSearches" },
  { method: "GET", path: "/search", operationId: "search" },
  { method: "GET", path: "/spellcheck", operationId: "spellcheck" },
  { method: "GET", path: "/trending_searches", operationId: "getTrendingSearches" },
  { method: "GET", path: "/typeahead", operationId: "typeahead" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a form-encoded body field. */
export type FormValue = QueryValue;

/** Constructor options for {@link ListenNotesClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `X-ListenAPI-Key` header. */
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

const DEFAULT_BASE_URL = "https://listen-api.listennotes.com/api/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const API_KEY_HEADER = "X-ListenAPI-Key";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathSegment(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path segment");
  }
  return encodeURIComponent(value);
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
 * Typed client for the Listen Notes Podcast API v2.
 *
 * @example
 * const client = new ListenNotesClient({ apiKey: process.env.LISTEN_API_KEY });
 * const genres = await client.getGenres();
 */
export class ListenNotesClient {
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

  /** `GET /best_podcasts` — curated best podcasts by genre. */
  getBestPodcasts(params: BestPodcastsParams = {}, options: RequestOptions = {}): Promise<BestPodcastsResponse> {
    return this.request<BestPodcastsResponse>("GET", "/best_podcasts", { ...params }, options);
  }

  /** `GET /curated_podcasts` — curated lists of podcasts. */
  getCuratedPodcasts(params: { page?: number } = {}, options: RequestOptions = {}): Promise<GetCuratedPodcastsResponse> {
    return this.request<GetCuratedPodcastsResponse>("GET", "/curated_podcasts", { ...params }, options);
  }

  /** `GET /curated_podcasts/{id}` — one curated list with all its podcasts. */
  getCuratedPodcastById(id: string, options: RequestOptions = {}): Promise<CuratedListFull> {
    return this.request<CuratedListFull>("GET", `/curated_podcasts/${sanitizePathSegment(id)}`, {}, options);
  }

  /** `POST /episodes` — batch fetch basic metadata for up to 10 episodes. */
  getEpisodesInBatch(form: GetEpisodesInBatchForm, options: RequestOptions = {}): Promise<GetEpisodesInBatchResponse> {
    return this.request<GetEpisodesInBatchResponse>("POST", "/episodes", {}, options, { ...form });
  }

  /** `GET /episodes/{id}` — detailed metadata for one episode. */
  getEpisodeById(id: string, params: EpisodeByIdParams = {}, options: RequestOptions = {}): Promise<EpisodeFull> {
    return this.request<EpisodeFull>("GET", `/episodes/${sanitizePathSegment(id)}`, { ...params }, options);
  }

  /** `GET /episodes/{id}/recommendations` — up to 8 related episodes. */
  getEpisodeRecommendations(
    id: string,
    params: { safe_mode?: 0 | 1 } = {},
    options: RequestOptions = {}
  ): Promise<GetEpisodeRecommendationsResponse> {
    return this.request<GetEpisodeRecommendationsResponse>(
      "GET",
      `/episodes/${sanitizePathSegment(id)}/recommendations`,
      { ...params },
      options
    );
  }

  /** `GET /genres` — supported podcast genres. */
  getGenres(params: { top_level_only?: 0 | 1 } = {}, options: RequestOptions = {}): Promise<GetGenresResponse> {
    return this.request<GetGenresResponse>("GET", "/genres", { ...params }, options);
  }

  /** `GET /just_listen` — a random recently published episode. */
  justListen(options: RequestOptions = {}): Promise<import("./types").EpisodeSimple> {
    return this.request<import("./types").EpisodeSimple>("GET", "/just_listen", {}, options);
  }

  /** `GET /languages` — supported podcast languages. */
  getLanguages(options: RequestOptions = {}): Promise<GetLanguagesResponse> {
    return this.request<GetLanguagesResponse>("GET", "/languages", {}, options);
  }

  /** `GET /playlists` — your playlists. */
  getPlaylists(params: PlaylistsParams = {}, options: RequestOptions = {}): Promise<PlaylistsResponse> {
    return this.request<PlaylistsResponse>("GET", "/playlists", { ...params }, options);
  }

  /** `GET /playlists/{id}` — one playlist with its items. */
  getPlaylistById(id: string, params: PlaylistByIdParams = {}, options: RequestOptions = {}): Promise<PlaylistResponse> {
    return this.request<PlaylistResponse>("GET", `/playlists/${sanitizePathSegment(id)}`, { ...params }, options);
  }

  /** `POST /podcasts` — batch fetch basic metadata for podcasts. */
  getPodcastsInBatch(
    form: GetPodcastsInBatchForm = {},
    options: RequestOptions = {}
  ): Promise<GetPodcastsInBatchResponse> {
    return this.request<GetPodcastsInBatchResponse>("POST", "/podcasts", {}, options, { ...form });
  }

  /** `GET /podcasts/domains/{domain_name}` — podcasts of a publisher domain. */
  getPodcastsByDomainName(
    domainName: string,
    params: { page?: number } = {},
    options: RequestOptions = {}
  ): Promise<PodcastDomainResponse> {
    return this.request<PodcastDomainResponse>(
      "GET",
      `/podcasts/domains/${sanitizePathSegment(domainName)}`,
      { ...params },
      options
    );
  }

  /** `POST /podcasts/submit` — submit a new podcast to the directory. */
  submitPodcast(form: SubmitPodcastForm, options: RequestOptions = {}): Promise<SubmitPodcastResponse> {
    return this.request<SubmitPodcastResponse>("POST", "/podcasts/submit", {}, options, { ...form });
  }

  /** `DELETE /podcasts/{id}` — request the deletion of a podcast. */
  deletePodcastById(
    id: string,
    params: DeletePodcastParams = {},
    options: RequestOptions = {}
  ): Promise<DeletePodcastResponse> {
    return this.request<DeletePodcastResponse>("DELETE", `/podcasts/${sanitizePathSegment(id)}`, { ...params }, options);
  }

  /** `GET /podcasts/{id}` — detailed podcast metadata with episodes. */
  getPodcastById(id: string, params: PodcastByIdParams = {}, options: RequestOptions = {}): Promise<PodcastFull> {
    return this.request<PodcastFull>("GET", `/podcasts/${sanitizePathSegment(id)}`, { ...params }, options);
  }

  /** `GET /podcasts/{id}/audience` — audience demographics of a podcast. */
  getPodcastAudience(id: string, options: RequestOptions = {}): Promise<PodcastAudienceResponse> {
    return this.request<PodcastAudienceResponse>(
      "GET",
      `/podcasts/${sanitizePathSegment(id)}/audience`,
      {},
      options
    );
  }

  /** `GET /podcasts/{id}/recommendations` — up to 8 related podcasts. */
  getPodcastRecommendations(
    id: string,
    params: { safe_mode?: 0 | 1 } = {},
    options: RequestOptions = {}
  ): Promise<GetPodcastRecommendationsResponse> {
    return this.request<GetPodcastRecommendationsResponse>(
      "GET",
      `/podcasts/${sanitizePathSegment(id)}/recommendations`,
      { ...params },
      options
    );
  }

  /** `GET /regions` — supported country codes for best podcasts. */
  getRegions(options: RequestOptions = {}): Promise<GetRegionsResponse> {
    return this.request<GetRegionsResponse>("GET", "/regions", {}, options);
  }

  /** `GET /related_searches` — related search terms. */
  getRelatedSearches(params: { q: string }, options: RequestOptions = {}): Promise<RelatedSearchesResponse> {
    return this.request<RelatedSearchesResponse>("GET", "/related_searches", { ...params }, options);
  }

  /** `GET /search` — full-text search over episodes, podcasts and curated lists. */
  search(params: SearchParams, options: RequestOptions = {}): Promise<SearchResponse> {
    return this.request<SearchResponse>("GET", "/search", { ...params }, options);
  }

  /** `GET /spellcheck` — spelling suggestions for a search term. */
  spellcheck(params: { q: string }, options: RequestOptions = {}): Promise<SpellCheckResponse> {
    return this.request<SpellCheckResponse>("GET", "/spellcheck", { ...params }, options);
  }

  /** `GET /trending_searches` — trending search terms. */
  getTrendingSearches(options: RequestOptions = {}): Promise<TrendingSearchesResponse> {
    return this.request<TrendingSearchesResponse>("GET", "/trending_searches", {}, options);
  }

  /** `GET /typeahead` — search term, genre and podcast suggestions. */
  typeahead(
    params: { q: string; show_podcasts?: 0 | 1; show_genres?: 0 | 1; safe_mode?: 0 | 1 },
    options: RequestOptions = {}
  ): Promise<TypeaheadResponse> {
    return this.request<TypeaheadResponse>("GET", "/typeahead", { ...params }, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    form?: Record<string, FormValue>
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
        if (this.apiKey !== undefined && this.apiKey.length > 0) {
          headers.set(API_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        let body: string | undefined;
        if (form !== undefined) {
          const encoded = new URLSearchParams();
          for (const [key, value] of Object.entries(form)) {
            if (value !== undefined && value !== null && value !== "") {
              encoded.set(key, String(value));
            }
          }
          body = encoded.toString();
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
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

/** Convenience factory mirroring `new ListenNotesClient(options)`. */
export function createClient(options: ClientOptions = {}): ListenNotesClient {
  return new ListenNotesClient(options);
}
