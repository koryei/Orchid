/**
 * Zero-dependency TypeScript SDK for the Shinobi media metadata API
 * (api.hillbillysoftware.com). Built on Web Standards only:
 * fetch, URL, Headers and AbortController.
 *
 * Every operation lives in one compact route line (see ./route-table.ts).
 * SDK_ENDPOINTS and the client methods are both derived from that table, so a
 * path is written exactly once. Hostile input is neutralised by the guards in
 * ./guard.ts before any request leaves the process.
 */

import {
  assertSafeBaseUrl,
  encodePathSegment,
  redactSecrets,
  sanitizeHeader,
  sanitizeQueryEntry,
  serializeBody,
} from "./guard.js";
import { parseRoutes, routeCall, type Arg, type ApiMethod, type Route } from "./route-table.js";

export type { Arg, ApiMethod, Route } from "./route-table.js";

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };
export type JsonObject = { [key: string]: JsonValue };

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: FetchLike;
  headers?: Record<string, string>;
}

export interface RequestOptions {
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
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

const ROUTE_LINES = [
  "searchActors GET /Actors/Search/{accesstoken}/{Query} Actor_Get",
  "addActor POST /AddActor AddActor_Post body",
  "addTVShow POST /AddTVShow AddTVShow_Post body",
  "aliasesByID GET /Aliases/ByID/{AccessToken}/{imdbID} AliasesByID_Get",
  "aliasesByName GET /Aliases/ByName/{AccessToken}/{Title} Aliases_Get",
  "awardsByWinner GET /Awards/ByWinner/{AccessToken}/{Nominee} AwardsbyWinner_Get",
  "awardsByYear GET /Awards/ByYear/{Year} awards_Get",
  "scheduleByDate GET /Calendar/ByDate/{AccessToken}/{Date}/{Country} ScheduleByDate_Get",
  "calendarCountries GET /Calendar/Countries/{AccessToken} CalendarCountries_Get",
  "calendarNetworks GET /Calendar/Networks/{AccessToken} CalendarNetworks_Get",
  "calendarShowSeasons GET /Calendar/Seasons/{AccessToken}/{Name} CalendarShowSeasons_Get",
  "calendarByShowNameSeason GET /Calendar/Show/Season/{AccessToken}/{Name}/{Season} CalendarbyShownameSeason_Get",
  "calendarByShowName GET /Calendar/Show/{AccessToken}/{Name}/{Year} CalendarByShowName_Get",
  "calendarToday GET /Calendar/Today/{AccessToken} CalendarToday_Get",
  "actorShowsBySearch GET /Cast/ActorBySearch/{AccessToken}/{Actor} ActorInShows_Get",
  "castByActor GET /Cast/ByActor/{AccessToken}/{Actor} CastByActor_Get",
  "actorsInTVShow GET /Cast/ByTVShow/{accesstoken}/{ShowName} ActorsInTVShow_Get",
  "crewByID GET /Crew/ByID/{AccessToken}/{ID} CrewByID_Get",
  "crewByPerson GET /Crew/ByPerson/{AccessToken}/{PersonName} CrewByPerson_Get",
  "crewByShowName GET /Crew/ByShowName/{AccessToken}/{ShowName} CrewbyShowname_Get",
  "searchCrew GET /Crew/Search/{AccessToken}/{Phrase} Crew_Get",
  "episodesByID GET /Episodes/ByID/{AccessToken}/{ID} EpisodesByID_Get",
  "episodesBySeason GET /Episodes/BySeason/{AccessToken}/{ID}/{Season} EpisodesBySeason_Get",
  "episodesByShowName GET /Episodes/ByShowName/{AccessToken}/{Showname} Episodes_Get",
  "latestSeasonByShowName GET /Episodes/LatestSeason/Show/{AccessToken}/{Name} EpisodesLastAvailableSeasonbyName_Get",
  "latestSeasonByID GET /Episodes/LatestSeason/{AccessToken}/{ID} EpisodesLastAvailableSeason_Get",
  "seasonCount GET /Episodes/SeasonCount/{AccessToken}/{ID} EpisodesSeasonCount_Get",
  "imdbIDByQuery GET /GetIMDBid/ByID/{AccessToken}/{Query} GetIMDBid_GetAsync",
  "imagesByID GET /Images/ByID/{AccessToken}/{imdbID} Images_Get",
  "searchImages GET /Images/Search/{Accesstoken}/{Query} ImageSearch_Get Strictmatch",
  "magnetsByDate GET /Magnets/ByDate/{AccessToken}/{Date} MagnetsByDate_GetAsync",
  "magnetsByIMDB GET /Magnets/ByIMDB/{AccessToken}/{imdbID} MagnetsByimdbID_GetAsync",
  "searchMagnets GET /Magnets/Search/{AccessToken}/{Query} magnetsMovieByID_GetAsync",
  "magnetsByTVShow GET /Magnets/TVShow/{AccessToken}/{TVShow} TVShowsearch_Get",
  "movieByID GET /Movie/ByID/{accesstoken}/{imdbID} MovieID_Get",
  "searchMovies GET /Movie/Search/{AccessToken}/{Query} MovieSearch_GetAsync",
  "albumArt GET /Music/Albums/Art/{AccessToken}/{AlbumID} musicAlbumArt_Get",
  "cdCoverArt GET /Music/Albums/CoverArt/{AccessToken}/{MBID} musicCDCovers_Get",
  "musicByMusicBrainzID GET /Music/Albums/MusicBrainzID/{AccessToken}/{MBID} MusicByMusicBrainz_Get",
  "artistAlbums GET /Music/Albums/{AccessToken}/{ArtistID} musicAlbums_Get",
  "artistArtByID GET /Music/Artist/Art/ID/{AccessToken}/{ArtistID} musicCoverArt_Get",
  "artistArtByName GET /Music/Artist/Art/Name/{AccessToken}/{Name} musicCoverArtByName_Get",
  "artistExtended GET /Music/Artist/Extended/{AccessToken}/{Name} musicArtistExtended_Get",
  "artist GET /Music/Artist/{AccessToken}/{Name} Music_Get",
  "lyricsByAlbumID GET /Music/Lyrics/AlbumID/{AccessToken}/{AlbumID} musicLyricsbyAlbumID_Get",
  "lyricsByArtist GET /Music/Lyrics/ByName/{AccessToken}/{Name} musicLyrics_Get",
  "lyricsBySong GET /Music/Lyrics/BySong/{AccessToken}/{Song} musicLyricsBySong_Get",
  "albumTracks GET /Music/Tracks/{AccessToken}/{AlbumID} musicTracks_Get",
  "artistVideos GET /Music/Videos/{AccessToken}/{ArtistID} MusiVideos_Get",
  "ratingByID GET /Rating/ByID/{AccessToken}/{imdbID} Rating_Get",
  "ratingByName GET /Rating/ByName/{AccessToken}/{Name} RatingByName_Get",
  "showStatus GET /Status/{AccessToken}/{Query} ShowStatus_Get",
  "tvShowByID GET /TV/ByID/{accesstoken}/{imdbID} TVShowID_Get id=imdbID",
  "tvShowByName GET /TV/ByName/{AccessToken}/{Query} TVShowByName_Get",
  "trailersByID GET /Trailers/ByID/{AccessToken}/{imdbID} TrailersbyID_Get",
  "trailerCountByID GET /Trailers/CountByID/{AccessToken}/{imdbID} TrailerCountByID_Get",
  "trailerCountByName GET /Trailers/CountByName/{AccessToken}/{Name} TrailerCountByName_Get",
  "searchTrailers GET /Trailers/Search/{AccessToken}/{Phrase} TrailerSearch_Get",
] as const;

type FirstWord<Line extends string> = Line extends `${infer Name} ${string}` ? Name : never;
type ApiName = FirstWord<(typeof ROUTE_LINES)[number]>;

const ROUTES: readonly Route[] = parseRoutes(ROUTE_LINES);

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ROUTES.map(({ method, path, operationId }) => ({
  method,
  path,
  operationId,
}));

export const DEFAULT_BASE_URL = "https://api.hillbillysoftware.com";

function fillPath(template: string, names: readonly string[], values: Record<string, string>): string {
  let result = template;
  for (const name of names) {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    result = result.replace(`{${name}}`, encodePathSegment(value));
  }
  return result;
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | number | boolean | undefined> = {},
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin || url.host !== base.host) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    const [safeKey, safeValue] = sanitizeQueryEntry(key, String(value));
    url.searchParams.set(safeKey, safeValue);
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const RETRYABLE = [429, 502, 503, 504];

export class ShinobiClient {
  private readonly baseUrl: string;
  private readonly fetchFn: FetchLike;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly secrets: readonly string[];

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.secrets = Object.values(this.headers);
  }

  private buildHeaders(requestHeaders: Record<string, string>): Headers {
    const headers = new Headers();
    for (const [key, value] of [...Object.entries(this.headers), ...Object.entries(requestHeaders)]) {
      const [safeName, safeValue] = sanitizeHeader(key, value);
      headers.set(safeName, safeValue);
    }
    return headers;
  }

  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options.query);
    const headers = this.buildHeaders(options.headers ?? {});
    let payload: string | undefined;
    if (options.body !== undefined) {
      payload = serializeBody(options.body);
      if (!headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
    }
    if (!headers.has("Accept")) {
      headers.set("Accept", "application/json");
    }
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onExternalAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onExternalAbort);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) init.body = payload;
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        const message = error instanceof Error ? error.message : "Request failed";
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(redactSecrets(message, this.secrets));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onExternalAbort);
      }
    }
    throw new Error("Request failed");
  }
}

export interface ShinobiClient extends Record<ApiName, ApiMethod> {}

const PROTO = ShinobiClient.prototype as unknown as Record<string, ApiMethod>;
for (const route of ROUTES) {
  PROTO[route.name] = async function (this: ShinobiClient, ...args: Arg[]): Promise<unknown> {
    const call = routeCall(route, args);
    const options: RequestOptions = { query: call.query };
    if (call.hasBody) options.body = call.body;
    return this.request(route.method, fillPath(route.path, route.params, call.values), options);
  };
}

export function createClient(options: ClientOptions = {}): ShinobiClient {
  return new ShinobiClient(options);
}
