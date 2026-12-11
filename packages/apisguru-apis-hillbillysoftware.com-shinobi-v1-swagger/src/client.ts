/**
 * Zero-dependency TypeScript SDK for the Shinobi media metadata API
 * (api.hillbillysoftware.com). Built on Web Standards only:
 * fetch, URL, Headers and AbortController.
 *
 * Hostile input is neutralised by the guards in ./guard.ts before any
 * request leaves the process.
 */

import {
  assertSafeBaseUrl,
  encodePathSegment,
  redactSecrets,
  sanitizeHeader,
  sanitizeQueryEntry,
  serializeBody,
} from "./guard.js";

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/Actors/Search/{accesstoken}/{Query}", operationId: "Actor_Get" },
  { method: "POST", path: "/AddActor", operationId: "AddActor_Post" },
  { method: "POST", path: "/AddTVShow", operationId: "AddTVShow_Post" },
  { method: "GET", path: "/Aliases/ByID/{AccessToken}/{imdbID}", operationId: "AliasesByID_Get" },
  { method: "GET", path: "/Aliases/ByName/{AccessToken}/{Title}", operationId: "Aliases_Get" },
  { method: "GET", path: "/Awards/ByWinner/{AccessToken}/{Nominee}", operationId: "AwardsbyWinner_Get" },
  { method: "GET", path: "/Awards/ByYear/{Year}", operationId: "awards_Get" },
  { method: "GET", path: "/Calendar/ByDate/{AccessToken}/{Date}/{Country}", operationId: "ScheduleByDate_Get" },
  { method: "GET", path: "/Calendar/Countries/{AccessToken}", operationId: "CalendarCountries_Get" },
  { method: "GET", path: "/Calendar/Networks/{AccessToken}", operationId: "CalendarNetworks_Get" },
  { method: "GET", path: "/Calendar/Seasons/{AccessToken}/{Name}", operationId: "CalendarShowSeasons_Get" },
  {
    method: "GET",
    path: "/Calendar/Show/Season/{AccessToken}/{Name}/{Season}",
    operationId: "CalendarbyShownameSeason_Get",
  },
  { method: "GET", path: "/Calendar/Show/{AccessToken}/{Name}/{Year}", operationId: "CalendarByShowName_Get" },
  { method: "GET", path: "/Calendar/Today/{AccessToken}", operationId: "CalendarToday_Get" },
  { method: "GET", path: "/Cast/ActorBySearch/{AccessToken}/{Actor}", operationId: "ActorInShows_Get" },
  { method: "GET", path: "/Cast/ByActor/{AccessToken}/{Actor}", operationId: "CastByActor_Get" },
  { method: "GET", path: "/Cast/ByTVShow/{accesstoken}/{ShowName}", operationId: "ActorsInTVShow_Get" },
  { method: "GET", path: "/Crew/ByID/{AccessToken}/{ID}", operationId: "CrewByID_Get" },
  { method: "GET", path: "/Crew/ByPerson/{AccessToken}/{PersonName}", operationId: "CrewByPerson_Get" },
  { method: "GET", path: "/Crew/ByShowName/{AccessToken}/{ShowName}", operationId: "CrewbyShowname_Get" },
  { method: "GET", path: "/Crew/Search/{AccessToken}/{Phrase}", operationId: "Crew_Get" },
  { method: "GET", path: "/Episodes/ByID/{AccessToken}/{ID}", operationId: "EpisodesByID_Get" },
  { method: "GET", path: "/Episodes/BySeason/{AccessToken}/{ID}/{Season}", operationId: "EpisodesBySeason_Get" },
  { method: "GET", path: "/Episodes/ByShowName/{AccessToken}/{Showname}", operationId: "Episodes_Get" },
  {
    method: "GET",
    path: "/Episodes/LatestSeason/Show/{AccessToken}/{Name}",
    operationId: "EpisodesLastAvailableSeasonbyName_Get",
  },
  { method: "GET", path: "/Episodes/LatestSeason/{AccessToken}/{ID}", operationId: "EpisodesLastAvailableSeason_Get" },
  { method: "GET", path: "/Episodes/SeasonCount/{AccessToken}/{ID}", operationId: "EpisodesSeasonCount_Get" },
  { method: "GET", path: "/GetIMDBid/ByID/{AccessToken}/{Query}", operationId: "GetIMDBid_GetAsync" },
  { method: "GET", path: "/Images/ByID/{AccessToken}/{imdbID}", operationId: "Images_Get" },
  { method: "GET", path: "/Images/Search/{Accesstoken}/{Query}", operationId: "ImageSearch_Get" },
  { method: "GET", path: "/Magnets/ByDate/{AccessToken}/{Date}", operationId: "MagnetsByDate_GetAsync" },
  { method: "GET", path: "/Magnets/ByIMDB/{AccessToken}/{imdbID}", operationId: "MagnetsByimdbID_GetAsync" },
  { method: "GET", path: "/Magnets/Search/{AccessToken}/{Query}", operationId: "magnetsMovieByID_GetAsync" },
  { method: "GET", path: "/Magnets/TVShow/{AccessToken}/{TVShow}", operationId: "TVShowsearch_Get" },
  { method: "GET", path: "/Movie/ByID/{accesstoken}/{imdbID}", operationId: "MovieID_Get" },
  { method: "GET", path: "/Movie/Search/{AccessToken}/{Query}", operationId: "MovieSearch_GetAsync" },
  { method: "GET", path: "/Music/Albums/Art/{AccessToken}/{AlbumID}", operationId: "musicAlbumArt_Get" },
  { method: "GET", path: "/Music/Albums/CoverArt/{AccessToken}/{MBID}", operationId: "musicCDCovers_Get" },
  { method: "GET", path: "/Music/Albums/MusicBrainzID/{AccessToken}/{MBID}", operationId: "MusicByMusicBrainz_Get" },
  { method: "GET", path: "/Music/Albums/{AccessToken}/{ArtistID}", operationId: "musicAlbums_Get" },
  { method: "GET", path: "/Music/Artist/Art/ID/{AccessToken}/{ArtistID}", operationId: "musicCoverArt_Get" },
  { method: "GET", path: "/Music/Artist/Art/Name/{AccessToken}/{Name}", operationId: "musicCoverArtByName_Get" },
  { method: "GET", path: "/Music/Artist/Extended/{AccessToken}/{Name}", operationId: "musicArtistExtended_Get" },
  { method: "GET", path: "/Music/Artist/{AccessToken}/{Name}", operationId: "Music_Get" },
  { method: "GET", path: "/Music/Lyrics/AlbumID/{AccessToken}/{AlbumID}", operationId: "musicLyricsbyAlbumID_Get" },
  { method: "GET", path: "/Music/Lyrics/ByName/{AccessToken}/{Name}", operationId: "musicLyrics_Get" },
  { method: "GET", path: "/Music/Lyrics/BySong/{AccessToken}/{Song}", operationId: "musicLyricsBySong_Get" },
  { method: "GET", path: "/Music/Tracks/{AccessToken}/{AlbumID}", operationId: "musicTracks_Get" },
  { method: "GET", path: "/Music/Videos/{AccessToken}/{ArtistID}", operationId: "MusiVideos_Get" },
  { method: "GET", path: "/Rating/ByID/{AccessToken}/{imdbID}", operationId: "Rating_Get" },
  { method: "GET", path: "/Rating/ByName/{AccessToken}/{Name}", operationId: "RatingByName_Get" },
  { method: "GET", path: "/Status/{AccessToken}/{Query}", operationId: "ShowStatus_Get" },
  { method: "GET", path: "/TV/ByID/{accesstoken}/{imdbID}", operationId: "TVShowID_Get" },
  { method: "GET", path: "/TV/ByName/{AccessToken}/{Query}", operationId: "TVShowByName_Get" },
  { method: "GET", path: "/Trailers/ByID/{AccessToken}/{imdbID}", operationId: "TrailersbyID_Get" },
  { method: "GET", path: "/Trailers/CountByID/{AccessToken}/{imdbID}", operationId: "TrailerCountByID_Get" },
  { method: "GET", path: "/Trailers/CountByName/{AccessToken}/{Name}", operationId: "TrailerCountByName_Get" },
  { method: "GET", path: "/Trailers/Search/{AccessToken}/{Phrase}", operationId: "TrailerSearch_Get" },
];

export const DEFAULT_BASE_URL = "https://api.hillbillysoftware.com";

/** Redacts every secret value passed to a client from an error message. */
function scrub(message: string, secrets: readonly string[]): string {
  return redactSecrets(message, secrets);
}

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
    for (const [key, value] of Object.entries(this.headers)) {
      const [safeName, safeValue] = sanitizeHeader(key, value);
      headers.set(safeName, safeValue);
    }
    for (const [key, value] of Object.entries(requestHeaders)) {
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
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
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
        const safeMessage = scrub(message, this.secrets);
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(safeMessage);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onExternalAbort);
      }
    }
    throw new Error("Request failed");
  }

  private async get<T>(
    path: string,
    params: readonly string[],
    values: Record<string, string>,
    query?: Record<string, string | number | boolean | undefined>,
  ): Promise<T> {
    const resolved = fillPath(path, params, values);
    return this.request<T>("GET", resolved, { query });
  }

  /** Actor_Get: search actors/actresses, result set limited to 5 records. */
  searchActors(accesstoken: string, query: string): Promise<unknown> {
    return this.get("/Actors/Search/{accesstoken}/{Query}", ["accesstoken", "Query"], {
      accesstoken,
      Query: query,
    });
  }

  /** AddActor_Post: add a new actor or actress to the database. */
  addActor(actor: JsonObject): Promise<unknown> {
    return this.request("POST", "/AddActor", { body: actor });
  }

  /** AddTVShow_Post: add a new show to the database. */
  addTVShow(show: JsonObject): Promise<unknown> {
    return this.request("POST", "/AddTVShow", { body: show });
  }

  /** AliasesByID_Get: known aliases for movies or shows by imdbID. */
  aliasesByID(accessToken: string, imdbID: string): Promise<unknown> {
    return this.get("/Aliases/ByID/{AccessToken}/{imdbID}", ["AccessToken", "imdbID"], {
      AccessToken: accessToken,
      imdbID,
    });
  }

  /** Aliases_Get: known aliases for movies or shows by title. */
  aliasesByName(accessToken: string, title: string): Promise<unknown> {
    return this.get("/Aliases/ByName/{AccessToken}/{Title}", ["AccessToken", "Title"], {
      AccessToken: accessToken,
      Title: title,
    });
  }

  /** AwardsbyWinner_Get: all awards by nominee. */
  awardsByWinner(accessToken: string, nominee: string): Promise<unknown> {
    return this.get("/Awards/ByWinner/{AccessToken}/{Nominee}", ["AccessToken", "Nominee"], {
      AccessToken: accessToken,
      Nominee: nominee,
    });
  }

  /** awards_Get: all awards for a requested year. */
  awardsByYear(year: string): Promise<unknown> {
    return this.get("/Awards/ByYear/{Year}", ["Year"], { Year: year });
  }

  /** ScheduleByDate_Get: TV schedule for a selected date and country. */
  scheduleByDate(accessToken: string, date: string, country: string): Promise<unknown> {
    return this.get("/Calendar/ByDate/{AccessToken}/{Date}/{Country}", ["AccessToken", "Date", "Country"], {
      AccessToken: accessToken,
      Date: date,
      Country: country,
    });
  }

  /** CalendarCountries_Get: available countries in the calendar database. */
  calendarCountries(accessToken: string): Promise<unknown> {
    return this.get("/Calendar/Countries/{AccessToken}", ["AccessToken"], { AccessToken: accessToken });
  }

  /** CalendarNetworks_Get: available networks. */
  calendarNetworks(accessToken: string): Promise<unknown> {
    return this.get("/Calendar/Networks/{AccessToken}", ["AccessToken"], { AccessToken: accessToken });
  }

  /** CalendarShowSeasons_Get: seasons available in the calendar for a show. */
  calendarShowSeasons(accessToken: string, name: string): Promise<unknown> {
    return this.get("/Calendar/Seasons/{AccessToken}/{Name}", ["AccessToken", "Name"], {
      AccessToken: accessToken,
      Name: name,
    });
  }

  /** CalendarbyShownameSeason_Get: calendar by show name and season. */
  calendarByShowNameSeason(accessToken: string, name: string, season: string): Promise<unknown> {
    return this.get(
      "/Calendar/Show/Season/{AccessToken}/{Name}/{Season}",
      ["AccessToken", "Name", "Season"],
      { AccessToken: accessToken, Name: name, Season: season },
    );
  }

  /** CalendarByShowName_Get: show schedule for a show name and year. */
  calendarByShowName(accessToken: string, name: string, year: string): Promise<unknown> {
    return this.get("/Calendar/Show/{AccessToken}/{Name}/{Year}", ["AccessToken", "Name", "Year"], {
      AccessToken: accessToken,
      Name: name,
      Year: year,
    });
  }

  /** CalendarToday_Get: show schedule for today across all countries. */
  calendarToday(accessToken: string): Promise<unknown> {
    return this.get("/Calendar/Today/{AccessToken}", ["AccessToken"], { AccessToken: accessToken });
  }

  /** ActorInShows_Get: all shows a queried actor/actress is or has been in. */
  actorShowsBySearch(accessToken: string, actor: string): Promise<unknown> {
    return this.get("/Cast/ActorBySearch/{AccessToken}/{Actor}", ["AccessToken", "Actor"], {
      AccessToken: accessToken,
      Actor: actor,
    });
  }

  /** CastByActor_Get: shows an actor is appearing in. */
  castByActor(accessToken: string, actor: string): Promise<unknown> {
    return this.get("/Cast/ByActor/{AccessToken}/{Actor}", ["AccessToken", "Actor"], {
      AccessToken: accessToken,
      Actor: actor,
    });
  }

  /** ActorsInTVShow_Get: all actors in a queried TV show. */
  actorsInTVShow(accesstoken: string, showName: string): Promise<unknown> {
    return this.get("/Cast/ByTVShow/{accesstoken}/{ShowName}", ["accesstoken", "ShowName"], {
      accesstoken,
      ShowName: showName,
    });
  }

  /** CrewByID_Get: crew list by ID. */
  crewByID(accessToken: string, id: string): Promise<unknown> {
    return this.get("/Crew/ByID/{AccessToken}/{ID}", ["AccessToken", "ID"], {
      AccessToken: accessToken,
      ID: id,
    });
  }

  /** CrewByPerson_Get: productions a searched person is or was involved in. */
  crewByPerson(accessToken: string, personName: string): Promise<unknown> {
    return this.get("/Crew/ByPerson/{AccessToken}/{PersonName}", ["AccessToken", "PersonName"], {
      AccessToken: accessToken,
      PersonName: personName,
    });
  }

  /** CrewbyShowname_Get: crew list by show name. */
  crewByShowName(accessToken: string, showName: string): Promise<unknown> {
    return this.get("/Crew/ByShowName/{AccessToken}/{ShowName}", ["AccessToken", "ShowName"], {
      AccessToken: accessToken,
      ShowName: showName,
    });
  }

  /** Crew_Get: crew for a queried show phrase. */
  searchCrew(accessToken: string, phrase: string): Promise<unknown> {
    return this.get("/Crew/Search/{AccessToken}/{Phrase}", ["AccessToken", "Phrase"], {
      AccessToken: accessToken,
      Phrase: phrase,
    });
  }

  /** EpisodesByID_Get: all episodes for a selected ID. */
  episodesByID(accessToken: string, id: string): Promise<unknown> {
    return this.get("/Episodes/ByID/{AccessToken}/{ID}", ["AccessToken", "ID"], {
      AccessToken: accessToken,
      ID: id,
    });
  }

  /** EpisodesBySeason_Get: episodes for an imdbID and season number. */
  episodesBySeason(accessToken: string, id: string, season: string): Promise<unknown> {
    return this.get("/Episodes/BySeason/{AccessToken}/{ID}/{Season}", ["AccessToken", "ID", "Season"], {
      AccessToken: accessToken,
      ID: id,
      Season: season,
    });
  }

  /** Episodes_Get: all episodes for a selected show. */
  episodesByShowName(accessToken: string, showname: string): Promise<unknown> {
    return this.get("/Episodes/ByShowName/{AccessToken}/{Showname}", ["AccessToken", "Showname"], {
      AccessToken: accessToken,
      Showname: showname,
    });
  }

  /** EpisodesLastAvailableSeasonbyName_Get: latest season number by show name. */
  latestSeasonByShowName(accessToken: string, name: string): Promise<unknown> {
    return this.get("/Episodes/LatestSeason/Show/{AccessToken}/{Name}", ["AccessToken", "Name"], {
      AccessToken: accessToken,
      Name: name,
    });
  }

  /** EpisodesLastAvailableSeason_Get: latest season number by imdbID. */
  latestSeasonByID(accessToken: string, id: string): Promise<unknown> {
    return this.get("/Episodes/LatestSeason/{AccessToken}/{ID}", ["AccessToken", "ID"], {
      AccessToken: accessToken,
      ID: id,
    });
  }

  /** EpisodesSeasonCount_Get: number of available seasons and episodes. */
  seasonCount(accessToken: string, id: string): Promise<unknown> {
    return this.get("/Episodes/SeasonCount/{AccessToken}/{ID}", ["AccessToken", "ID"], {
      AccessToken: accessToken,
      ID: id,
    });
  }

  /** GetIMDBid_GetAsync: available IMDB ids for a query. */
  imdbIDByQuery(accessToken: string, query: string): Promise<unknown> {
    return this.get("/GetIMDBid/ByID/{AccessToken}/{Query}", ["AccessToken", "Query"], {
      AccessToken: accessToken,
      Query: query,
    });
  }

  /** Images_Get: images available for an imdbID. */
  imagesByID(accessToken: string, imdbID: string): Promise<unknown> {
    return this.get("/Images/ByID/{AccessToken}/{imdbID}", ["AccessToken", "imdbID"], {
      AccessToken: accessToken,
      imdbID,
    });
  }

  /** ImageSearch_Get: images available for a title query. */
  searchImages(accesstoken: string, query: string, strictMatch?: boolean): Promise<unknown> {
    return this.get(
      "/Images/Search/{Accesstoken}/{Query}",
      ["Accesstoken", "Query"],
      { Accesstoken: accesstoken, Query: query },
      { Strictmatch: strictMatch },
    );
  }

  /** MagnetsByDate_GetAsync: magnet hashes on a date (yyyy-mm-dd). */
  magnetsByDate(accessToken: string, date: string): Promise<unknown> {
    return this.get("/Magnets/ByDate/{AccessToken}/{Date}", ["AccessToken", "Date"], {
      AccessToken: accessToken,
      Date: date,
    });
  }

  /** MagnetsByimdbID_GetAsync: magnet hashes for an imdbID. */
  magnetsByIMDB(accessToken: string, imdbID: string): Promise<unknown> {
    return this.get("/Magnets/ByIMDB/{AccessToken}/{imdbID}", ["AccessToken", "imdbID"], {
      AccessToken: accessToken,
      imdbID,
    });
  }

  /** magnetsMovieByID_GetAsync: magnet links for a queried movie. */
  searchMagnets(accessToken: string, query: string): Promise<unknown> {
    return this.get("/Magnets/Search/{AccessToken}/{Query}", ["AccessToken", "Query"], {
      AccessToken: accessToken,
      Query: query,
    });
  }

  /** TVShowsearch_Get: magnet results for a TV show. */
  magnetsByTVShow(accessToken: string, tvShow: string): Promise<unknown> {
    return this.get("/Magnets/TVShow/{AccessToken}/{TVShow}", ["AccessToken", "TVShow"], {
      AccessToken: accessToken,
      TVShow: tvShow,
    });
  }

  /** MovieID_Get: movie information by imdbID. */
  movieByID(accesstoken: string, imdbID: string): Promise<unknown> {
    return this.get("/Movie/ByID/{accesstoken}/{imdbID}", ["accesstoken", "imdbID"], {
      accesstoken,
      imdbID,
    });
  }

  /** MovieSearch_GetAsync: search movies, result set limited to 5 records. */
  searchMovies(accessToken: string, query: string): Promise<unknown> {
    return this.get("/Movie/Search/{AccessToken}/{Query}", ["AccessToken", "Query"], {
      AccessToken: accessToken,
      Query: query,
    });
  }

  /** musicAlbumArt_Get: album art for an AlbumID. */
  albumArt(accessToken: string, albumID: string): Promise<unknown> {
    return this.get("/Music/Albums/Art/{AccessToken}/{AlbumID}", ["AccessToken", "AlbumID"], {
      AccessToken: accessToken,
      AlbumID: albumID,
    });
  }

  /** musicCDCovers_Get: CD cover art for a MusicBrainzID. */
  cdCoverArt(accessToken: string, mbid: string): Promise<unknown> {
    return this.get("/Music/Albums/CoverArt/{AccessToken}/{MBID}", ["AccessToken", "MBID"], {
      AccessToken: accessToken,
      MBID: mbid,
    });
  }

  /** MusicByMusicBrainz_Get: artist/band information by MusicBrainzID. */
  musicByMusicBrainzID(accessToken: string, mbid: string): Promise<unknown> {
    return this.get("/Music/Albums/MusicBrainzID/{AccessToken}/{MBID}", ["AccessToken", "MBID"], {
      AccessToken: accessToken,
      MBID: mbid,
    });
  }

  /** musicAlbums_Get: albums for an ArtistID. */
  artistAlbums(accessToken: string, artistID: string): Promise<unknown> {
    return this.get("/Music/Albums/{AccessToken}/{ArtistID}", ["AccessToken", "ArtistID"], {
      AccessToken: accessToken,
      ArtistID: artistID,
    });
  }

  /** musicCoverArt_Get: artist/band banner and logo by ArtistID. */
  artistArtByID(accessToken: string, artistID: string): Promise<unknown> {
    return this.get("/Music/Artist/Art/ID/{AccessToken}/{ArtistID}", ["AccessToken", "ArtistID"], {
      AccessToken: accessToken,
      ArtistID: artistID,
    });
  }

  /** musicCoverArtByName_Get: artist/band banner and logo by name. */
  artistArtByName(accessToken: string, name: string): Promise<unknown> {
    return this.get("/Music/Artist/Art/Name/{AccessToken}/{Name}", ["AccessToken", "Name"], {
      AccessToken: accessToken,
      Name: name,
    });
  }

  /** musicArtistExtended_Get: extended artist information with albums and videos. */
  artistExtended(accessToken: string, name: string): Promise<unknown> {
    return this.get("/Music/Artist/Extended/{AccessToken}/{Name}", ["AccessToken", "Name"], {
      AccessToken: accessToken,
      Name: name,
    });
  }

  /** Music_Get: information about a band or artist. */
  artist(accessToken: string, name: string): Promise<unknown> {
    return this.get("/Music/Artist/{AccessToken}/{Name}", ["AccessToken", "Name"], {
      AccessToken: accessToken,
      Name: name,
    });
  }

  /** musicLyricsbyAlbumID_Get: all lyrics for an AlbumID. */
  lyricsByAlbumID(accessToken: string, albumID: string): Promise<unknown> {
    return this.get("/Music/Lyrics/AlbumID/{AccessToken}/{AlbumID}", ["AccessToken", "AlbumID"], {
      AccessToken: accessToken,
      AlbumID: albumID,
    });
  }

  /** musicLyrics_Get: lyrics for an artist/band (record set limited to 25). */
  lyricsByArtist(accessToken: string, name: string): Promise<unknown> {
    return this.get("/Music/Lyrics/ByName/{AccessToken}/{Name}", ["AccessToken", "Name"], {
      AccessToken: accessToken,
      Name: name,
    });
  }

  /** musicLyricsBySong_Get: lyrics by song title. */
  lyricsBySong(accessToken: string, song: string): Promise<unknown> {
    return this.get("/Music/Lyrics/BySong/{AccessToken}/{Song}", ["AccessToken", "Song"], {
      AccessToken: accessToken,
      Song: song,
    });
  }

  /** musicTracks_Get: all tracks on an album. */
  albumTracks(accessToken: string, albumID: string): Promise<unknown> {
    return this.get("/Music/Tracks/{AccessToken}/{AlbumID}", ["AccessToken", "AlbumID"], {
      AccessToken: accessToken,
      AlbumID: albumID,
    });
  }

  /** MusiVideos_Get: all videos available for an artist/band. */
  artistVideos(accessToken: string, artistID: string): Promise<unknown> {
    return this.get("/Music/Videos/{AccessToken}/{ArtistID}", ["AccessToken", "ArtistID"], {
      AccessToken: accessToken,
      ArtistID: artistID,
    });
  }

  /** Rating_Get: ratings from various sources by imdbID. */
  ratingByID(accessToken: string, imdbID: string): Promise<unknown> {
    return this.get("/Rating/ByID/{AccessToken}/{imdbID}", ["AccessToken", "imdbID"], {
      AccessToken: accessToken,
      imdbID,
    });
  }

  /** RatingByName_Get: ratings by name. */
  ratingByName(accessToken: string, name: string): Promise<unknown> {
    return this.get("/Rating/ByName/{AccessToken}/{Name}", ["AccessToken", "Name"], {
      AccessToken: accessToken,
      Name: name,
    });
  }

  /** ShowStatus_Get: status of a show by IMDB, TVDB or show name. */
  showStatus(accessToken: string, query: string): Promise<unknown> {
    return this.get("/Status/{AccessToken}/{Query}", ["AccessToken", "Query"], {
      AccessToken: accessToken,
      Query: query,
    });
  }

  /** TVShowID_Get: TV show information by imdbID. */
  tvShowByID(accesstoken: string, imdbID: string): Promise<unknown> {
    return this.get(
      "/TV/ByID/{accesstoken}/{imdbID}",
      ["accesstoken", "imdbID"],
      { accesstoken, imdbID },
      { id: imdbID },
    );
  }

  /** TVShowByName_Get: TV show information by name query. */
  tvShowByName(accessToken: string, query: string): Promise<unknown> {
    return this.get("/TV/ByName/{AccessToken}/{Query}", ["AccessToken", "Query"], {
      AccessToken: accessToken,
      Query: query,
    });
  }

  /** TrailersbyID_Get: trailers for an imdbID. */
  trailersByID(accessToken: string, imdbID: string): Promise<unknown> {
    return this.get("/Trailers/ByID/{AccessToken}/{imdbID}", ["AccessToken", "imdbID"], {
      AccessToken: accessToken,
      imdbID,
    });
  }

  /** TrailerCountByID_Get: trailer count for an imdbID. */
  trailerCountByID(accessToken: string, imdbID: string): Promise<unknown> {
    return this.get("/Trailers/CountByID/{AccessToken}/{imdbID}", ["AccessToken", "imdbID"], {
      AccessToken: accessToken,
      imdbID,
    });
  }

  /** TrailerCountByName_Get: trailer count for a name. */
  trailerCountByName(accessToken: string, name: string): Promise<unknown> {
    return this.get("/Trailers/CountByName/{AccessToken}/{Name}", ["AccessToken", "Name"], {
      AccessToken: accessToken,
      Name: name,
    });
  }

  /** TrailerSearch_Get: trailers by search phrase (limited to 10 records). */
  searchTrailers(accessToken: string, phrase: string): Promise<unknown> {
    return this.get("/Trailers/Search/{AccessToken}/{Phrase}", ["AccessToken", "Phrase"], {
      AccessToken: accessToken,
      Phrase: phrase,
    });
  }
}

export function createClient(options: ClientOptions = {}): ShinobiClient {
  return new ShinobiClient(options);
}
