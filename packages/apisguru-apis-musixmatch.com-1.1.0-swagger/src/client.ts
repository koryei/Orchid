/**
 * Zero-dependency TypeScript SDK for the Musixmatch API
 * (`apisguru-apis-musixmatch.com-1.1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every request path is a static OpenAPI path taken from the spec's `paths`
 * object, and query strings are built with `URLSearchParams`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Query-string value accepted by the SDK. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  /** Overrides the client API key for a single call. */
  readonly apiKey?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Musixmatch API key sent as the `apikey` query parameter. */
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

/** Shared query parameters supported by every Musixmatch endpoint. */
export interface CommonParams {
  /** Output format: json, jsonp, xml. */
  format?: string;
  /** JSONP callback name. */
  callback?: string;
}

/** Parameters for `/album.get`. */
export interface AlbumGetParams extends CommonParams {
  album_id: string;
}

/** Parameters for `/album.tracks.get`. */
export interface AlbumTracksGetParams extends CommonParams {
  album_id: string;
  f_has_lyrics?: string;
  page?: number;
  page_size?: number;
}

/** Parameters for `/artist.albums.get`. */
export interface ArtistAlbumsGetParams extends CommonParams {
  artist_id: string;
  s_release_date?: string;
  g_album_name?: string;
  page_size?: number;
  page?: number;
}

/** Parameters for `/artist.get`. */
export interface ArtistGetParams extends CommonParams {
  artist_id: string;
}

/** Parameters for `/artist.related.get`. */
export interface ArtistRelatedGetParams extends CommonParams {
  artist_id: string;
  page_size?: number;
  page?: number;
}

/** Parameters for `/artist.search`. */
export interface ArtistSearchParams extends CommonParams {
  q_artist?: string;
  f_artist_id?: number;
  page?: number;
  page_size?: number;
}

/** Parameters for `/chart.artists.get`. */
export interface ChartArtistsGetParams extends CommonParams {
  page?: number;
  page_size?: number;
  country?: string;
}

/** Parameters for `/chart.tracks.get`. */
export interface ChartTracksGetParams extends CommonParams {
  page?: number;
  page_size?: number;
  country?: string;
  f_has_lyrics?: string;
}

/** Parameters for `/matcher.lyrics.get`. */
export interface MatcherLyricsGetParams extends CommonParams {
  q_track?: string;
  q_artist?: string;
}

/** Parameters for `/matcher.subtitle.get`. */
export interface MatcherSubtitleGetParams extends CommonParams {
  q_track?: string;
  q_artist?: string;
  f_subtitle_length?: number;
  f_subtitle_length_max_deviation?: number;
}

/** Parameters for `/matcher.track.get`. */
export interface MatcherTrackGetParams extends CommonParams {
  q_artist?: string;
  q_track?: string;
  f_has_lyrics?: number;
  f_has_subtitle?: number;
}

/** Parameters for `/track.get`. */
export interface TrackGetParams extends CommonParams {
  track_id: string;
}

/** Parameters for `/track.lyrics.get`. */
export interface TrackLyricsGetParams extends CommonParams {
  track_id: string;
}

/** Parameters for `/track.search`. */
export interface TrackSearchParams extends CommonParams {
  q_track?: string;
  q_artist?: string;
  q_lyrics?: string;
  f_artist_id?: number;
  f_music_genre_id?: number;
  f_lyrics_language?: number;
  f_has_lyrics?: number;
  s_artist_rating?: string;
  s_track_rating?: string;
  quorum_factor?: number;
  page_size?: number;
  page?: number;
}

/** Parameters for `/track.snippet.get`. */
export interface TrackSnippetGetParams extends CommonParams {
  track_id: string;
}

/** Parameters for `/track.subtitle.get`. */
export interface TrackSubtitleGetParams extends CommonParams {
  track_id: string;
}

/** A music genre descriptor. */
export interface MusicGenre {
  readonly music_genre_id?: number;
  readonly music_genre_name?: string;
  readonly music_genre_name_extended?: string;
  readonly music_genre_parent_id?: number;
  readonly music_genre_vanity?: string;
}

/** A genre bucket with a list of genres. */
export interface GenreBucket {
  readonly music_genre_list?: readonly { readonly music_genre?: MusicGenre }[];
}

/** An album of songs in the Musixmatch database. */
export interface Album {
  readonly album_copyright?: string;
  readonly album_coverart_100x100?: string;
  readonly album_coverart_350x350?: string;
  readonly album_coverart_500x500?: string;
  readonly album_coverart_800x800?: string;
  readonly album_edit_url?: string;
  readonly album_id?: number;
  readonly album_label?: string;
  readonly album_mbid?: string;
  readonly album_name?: string;
  readonly album_pline?: string;
  readonly album_rating?: number;
  readonly album_release_date?: string;
  readonly album_release_type?: string;
  readonly album_track_count?: number;
  readonly album_vanity_id?: string;
  readonly artist_id?: number;
  readonly artist_name?: string;
  readonly primary_genres?: GenreBucket;
  readonly restricted?: number;
  readonly secondary_genres?: GenreBucket;
  readonly updated_time?: string;
}

/** An artist in the Musixmatch database. */
export interface Artist {
  readonly artist_alias_list?: readonly { readonly artist_alias?: string }[];
  readonly artist_comment?: string;
  readonly artist_country?: string;
  readonly artist_credits?: { readonly artist_list?: readonly string[] };
  readonly artist_edit_url?: string;
  readonly artist_id?: number;
  readonly artist_mbid?: string;
  readonly artist_name?: string;
  readonly artist_name_translation_list?: readonly {
    readonly artist_name_translation?: { readonly language?: string; readonly translation?: string };
  }[];
  readonly artist_rating?: number;
  readonly artist_share_url?: string;
  readonly artist_twitter_url?: string;
  readonly artist_vanity_id?: string;
  readonly managed?: number;
  readonly primary_genres?: GenreBucket;
  readonly restricted?: number;
  readonly secondary_genres?: GenreBucket;
  readonly updated_time?: string;
}

/** Lyrics in the Musixmatch database. */
export interface Lyrics {
  readonly action_requested?: string;
  readonly can_edit?: number;
  readonly explicit?: number;
  readonly html_tracking_url?: string;
  readonly instrumental?: number;
  readonly locked?: number;
  readonly lyrics_body?: string;
  readonly lyrics_copyright?: string;
  readonly lyrics_id?: number;
  readonly lyrics_language?: string;
  readonly lyrics_language_description?: string;
  readonly pixel_tracking_url?: string;
  readonly publisher_list?: readonly string[];
  readonly restricted?: number;
  readonly script_tracking_url?: string;
  readonly updated_time?: string;
  readonly verified?: number;
  readonly writer_list?: readonly string[];
}

/** A snippet of lyrics text. */
export interface Snippet {
  readonly html_tracking_url?: string;
  readonly instrumental?: number;
  readonly pixel_tracking_url?: string;
  readonly restricted?: number;
  readonly script_tracking_url?: string;
  readonly snippet_body?: string;
  readonly snippet_id?: number;
  readonly snippet_language?: string;
  readonly updated_time?: string;
}

/** Synchronized lyrics subtitle. */
export interface Subtitle {
  readonly html_tracking_url?: string;
  readonly lyrics_copyright?: string;
  readonly pixel_tracking_url?: string;
  readonly publisher_list?: readonly string[];
  readonly restricted?: number;
  readonly script_tracking_url?: string;
  readonly subtitle_body?: string;
  readonly subtitle_id?: number;
  readonly subtitle_language?: string;
  readonly subtitle_language_description?: string;
  readonly subtitle_length?: number;
  readonly updated_time?: string;
  readonly writer_list?: readonly string[];
}

/** A song in the Musixmatch database. */
export interface Track {
  readonly album_coverart_100x100?: string;
  readonly album_coverart_350x350?: string;
  readonly album_coverart_500x500?: string;
  readonly album_coverart_800x800?: string;
  readonly album_id?: number;
  readonly album_name?: string;
  readonly artist_id?: number;
  readonly artist_mbid?: string;
  readonly artist_name?: string;
  readonly commontrack_id?: number;
  readonly commontrack_vanity_id?: string;
  readonly explicit?: number;
  readonly first_release_date?: string;
  readonly has_lyrics?: number;
  readonly has_subtitles?: number;
  readonly instrumental?: number;
  readonly lyrics_id?: number;
  readonly num_favourite?: number;
  readonly primary_genres?: GenreBucket;
  readonly restricted?: number;
  readonly secondary_genres?: GenreBucket;
  readonly subtitle_id?: number;
  readonly track_edit_url?: string;
  readonly track_id?: number;
  readonly track_isrc?: string;
  readonly track_length?: number;
  readonly track_mbid?: string;
  readonly track_name?: string;
  readonly track_name_translation_list?: readonly string[];
  readonly track_rating?: number;
  readonly track_share_url?: string;
  readonly track_soundcloud_id?: number;
  readonly track_spotify_id?: string;
  readonly track_xboxmusic_id?: string;
  readonly updated_time?: string;
}

/** One entry of a `track_list` array. */
export interface TrackEntry {
  readonly track?: Track;
}

/** One entry of an `album_list` array. */
export interface AlbumEntry {
  readonly album?: Album;
}

/** One entry of an `artist_list` array. */
export interface ArtistEntry {
  readonly artist?: Artist;
}

/** Response header shared by every Musixmatch payload. */
export interface ResponseHeader {
  readonly status_code?: number;
  readonly execute_time?: number;
  readonly available?: number;
}

/** `message` payload carried by every Musixmatch response. */
export interface MessagePayload<Body> {
  readonly header?: ResponseHeader;
  readonly body?: Body;
}

/** Top-level envelope wrapping every Musixmatch response. */
export interface Message<Body> {
  readonly message?: MessagePayload<Body>;
}

/** Album payload returned by `/album.get`. */
export type AlbumMessage = Message<{ readonly album?: Album }>;

/** Album list payload returned by `/artist.albums.get`. */
export type AlbumListMessage = Message<{ readonly album_list?: readonly AlbumEntry[] }>;

/** Artist payload returned by `/artist.get`. */
export type ArtistMessage = Message<{ readonly artist?: Artist }>;

/** Artist list payload returned by artist search/related/chart endpoints. */
export type ArtistListMessage = Message<{ readonly artist_list?: readonly ArtistEntry[] }>;

/** Track payload returned by `/track.get` and `/matcher.track.get`. */
export type TrackMessage = Message<{ readonly track?: Track }>;

/** Track list payload returned by track list endpoints. */
export type TrackListMessage = Message<{ readonly track_list?: readonly TrackEntry[] }>;

/** Lyrics payload returned by lyrics endpoints. */
export type LyricsMessage = Message<{ readonly lyrics?: Lyrics }>;

/** Subtitle payload returned by subtitle endpoints. */
export type SubtitleMessage = Message<{ readonly subtitle?: Subtitle }>;

/** Snippet payload returned by `/track.snippet.get`. */
export type SnippetMessage = Message<{ readonly snippet?: Snippet }>;

/**
 * Response shape of every Musixmatch operation, keyed by
 * `<METHOD> <path>` from the OpenAPI document.
 */
export interface EndpointResponses {
  readonly "GET /album.get": AlbumMessage;
  readonly "GET /album.tracks.get": TrackListMessage;
  readonly "GET /artist.albums.get": AlbumListMessage;
  readonly "GET /artist.get": ArtistMessage;
  readonly "GET /artist.related.get": ArtistListMessage;
  readonly "GET /artist.search": ArtistListMessage;
  readonly "GET /chart.artists.get": ArtistListMessage;
  readonly "GET /chart.tracks.get": TrackListMessage;
  readonly "GET /matcher.lyrics.get": LyricsMessage;
  readonly "GET /matcher.subtitle.get": SubtitleMessage;
  readonly "GET /matcher.track.get": TrackMessage;
  readonly "GET /track.get": TrackMessage;
  readonly "GET /track.lyrics.get": LyricsMessage;
  readonly "GET /track.search": TrackListMessage;
  readonly "GET /track.snippet.get": SnippetMessage;
  readonly "GET /track.subtitle.get": SubtitleMessage;
}

/** Union of every endpoint key. */
export type EndpointKey = keyof EndpointResponses;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/album.get", operationId: "album_get" },
  { method: "GET", path: "/album.tracks.get", operationId: "album_tracks_get" },
  { method: "GET", path: "/artist.albums.get", operationId: "artist_albums_get" },
  { method: "GET", path: "/artist.get", operationId: "artist_get" },
  { method: "GET", path: "/artist.related.get", operationId: "artist_related_get" },
  { method: "GET", path: "/artist.search", operationId: "artist_search" },
  { method: "GET", path: "/chart.artists.get", operationId: "chart_artists_get" },
  { method: "GET", path: "/chart.tracks.get", operationId: "chart_tracks_get" },
  { method: "GET", path: "/matcher.lyrics.get", operationId: "matcher_lyrics_get" },
  { method: "GET", path: "/matcher.subtitle.get", operationId: "matcher_subtitle_get" },
  { method: "GET", path: "/matcher.track.get", operationId: "matcher_track_get" },
  { method: "GET", path: "/track.get", operationId: "track_get" },
  { method: "GET", path: "/track.lyrics.get", operationId: "track_lyrics_get" },
  { method: "GET", path: "/track.search", operationId: "track_search" },
  { method: "GET", path: "/track.snippet.get", operationId: "track_snippet_get" },
  { method: "GET", path: "/track.subtitle.get", operationId: "track_subtitle_get" },
];

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://api.musixmatch.com/ws/1.1";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ENDPOINT_PATHS: ReadonlySet<string> = new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.path));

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

function toQuery(source: Record<string, QueryValue>): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(source)) {
    query[key] = value;
  }
  return query;
}

/**
 * Typed client for the Musixmatch API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.MUSIXMATCH_API_KEY });
 * const track = await client.trackGet({ track_id: "142504855" });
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

  /** Build a URL for a known OpenAPI path, rejecting unknown paths and cross-origin roots. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!ENDPOINT_PATHS.has(path)) {
      throw new Error(`Unknown endpoint path: ${path}`);
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path}`);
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

  /** `GET /album.get` — album details for a Musixmatch album id. */
  albumGet(params: AlbumGetParams, options: RequestOptions = {}): Promise<AlbumMessage> {
    return this.request("GET /album.get", toQuery({ ...params }), options);
  }

  /** `GET /album.tracks.get` — tracks of an album. */
  albumTracksGet(params: AlbumTracksGetParams, options: RequestOptions = {}): Promise<TrackListMessage> {
    return this.request("GET /album.tracks.get", toQuery({ ...params }), options);
  }

  /** `GET /artist.albums.get` — albums of an artist. */
  artistAlbumsGet(params: ArtistAlbumsGetParams, options: RequestOptions = {}): Promise<AlbumListMessage> {
    return this.request("GET /artist.albums.get", toQuery({ ...params }), options);
  }

  /** `GET /artist.get` — artist details for a Musixmatch artist id. */
  artistGet(params: ArtistGetParams, options: RequestOptions = {}): Promise<ArtistMessage> {
    return this.request("GET /artist.get", toQuery({ ...params }), options);
  }

  /** `GET /artist.related.get` — artists related to the given artist. */
  artistRelatedGet(params: ArtistRelatedGetParams, options: RequestOptions = {}): Promise<ArtistListMessage> {
    return this.request("GET /artist.related.get", toQuery({ ...params }), options);
  }

  /** `GET /artist.search` — search artists by name. */
  artistSearch(params: ArtistSearchParams = {}, options: RequestOptions = {}): Promise<ArtistListMessage> {
    return this.request("GET /artist.search", toQuery({ ...params }), options);
  }

  /** `GET /chart.artists.get` — country artist chart. */
  chartArtistsGet(params: ChartArtistsGetParams = {}, options: RequestOptions = {}): Promise<ArtistListMessage> {
    return this.request("GET /chart.artists.get", toQuery({ ...params }), options);
  }

  /** `GET /chart.tracks.get` — country track chart. */
  chartTracksGet(params: ChartTracksGetParams = {}, options: RequestOptions = {}): Promise<TrackListMessage> {
    return this.request("GET /chart.tracks.get", toQuery({ ...params }), options);
  }

  /** `GET /matcher.lyrics.get` — best-matching lyrics for a title/artist pair. */
  matcherLyricsGet(params: MatcherLyricsGetParams = {}, options: RequestOptions = {}): Promise<LyricsMessage> {
    return this.request("GET /matcher.lyrics.get", toQuery({ ...params }), options);
  }

  /** `GET /matcher.subtitle.get` — best-matching subtitle for a title/artist pair. */
  matcherSubtitleGet(
    params: MatcherSubtitleGetParams = {},
    options: RequestOptions = {}
  ): Promise<SubtitleMessage> {
    return this.request("GET /matcher.subtitle.get", toQuery({ ...params }), options);
  }

  /** `GET /matcher.track.get` — best-matching track for a title/artist pair. */
  matcherTrackGet(params: MatcherTrackGetParams = {}, options: RequestOptions = {}): Promise<TrackMessage> {
    return this.request("GET /matcher.track.get", toQuery({ ...params }), options);
  }

  /** `GET /track.get` — track details for a Musixmatch track id. */
  trackGet(params: TrackGetParams, options: RequestOptions = {}): Promise<TrackMessage> {
    return this.request("GET /track.get", toQuery({ ...params }), options);
  }

  /** `GET /track.lyrics.get` — lyrics of a track. */
  trackLyricsGet(params: TrackLyricsGetParams, options: RequestOptions = {}): Promise<LyricsMessage> {
    return this.request("GET /track.lyrics.get", toQuery({ ...params }), options);
  }

  /** `GET /track.search` — search tracks by title, artist or lyrics. */
  trackSearch(params: TrackSearchParams = {}, options: RequestOptions = {}): Promise<TrackListMessage> {
    return this.request("GET /track.search", toQuery({ ...params }), options);
  }

  /** `GET /track.snippet.get` — lyrics snippet of a track. */
  trackSnippetGet(params: TrackSnippetGetParams, options: RequestOptions = {}): Promise<SnippetMessage> {
    return this.request("GET /track.snippet.get", toQuery({ ...params }), options);
  }

  /** `GET /track.subtitle.get` — synchronized subtitle of a track. */
  trackSubtitleGet(params: TrackSubtitleGetParams, options: RequestOptions = {}): Promise<SubtitleMessage> {
    return this.request("GET /track.subtitle.get", toQuery({ ...params }), options);
  }

  private async request<K extends EndpointKey>(
    key: K,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<EndpointResponses[K]> {
    const separator = key.indexOf(" ");
    const method = key.slice(0, separator);
    const path = key.slice(separator + 1);
    const url = this.buildUrl(path, {
      ...query,
      apikey: options.apiKey ?? this.apiKey,
    });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(name, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as EndpointResponses[K];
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
