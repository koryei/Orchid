/**
 * Zero-dependency TypeScript SDK for the setlist.fm API
 * (`apisguru-apis-setlist.fm-1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * API keys are sent in the `x-api-key` header, JSON is requested through `Accept`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/1.0/artist/{mbid}", operationId: "resource__1.0_artist__mbid__getArtist_GET" },
  {
    method: "GET",
    path: "/1.0/artist/{mbid}/setlists",
    operationId: "resource__1.0_artist__mbid__setlists_getArtistSetlists_GET",
  },
  { method: "GET", path: "/1.0/city/{geoId}", operationId: "resource__1.0_city__geoId__getCity_GET" },
  { method: "GET", path: "/1.0/search/artists", operationId: "resource__1.0_search_artists_getArtists_GET" },
  { method: "GET", path: "/1.0/search/cities", operationId: "resource__1.0_search_cities_getCities_GET" },
  {
    method: "GET",
    path: "/1.0/search/countries",
    operationId: "resource__1.0_search_countries_getCountries_GET",
  },
  {
    method: "GET",
    path: "/1.0/search/setlists",
    operationId: "resource__1.0_search_setlists_getSetlists_GET",
  },
  { method: "GET", path: "/1.0/search/venues", operationId: "resource__1.0_search_venues_getVenues_GET" },
  {
    method: "GET",
    path: "/1.0/setlist/version/{versionId}",
    operationId: "resource__1.0_setlist_version__versionId__getSetlistVersion_GET",
  },
  {
    method: "GET",
    path: "/1.0/setlist/{setlistId}",
    operationId: "resource__1.0_setlist__setlistId__getSetlist_GET",
  },
  { method: "GET", path: "/1.0/user/{userId}", operationId: "resource__1.0_user__userId__getUser_GET" },
  {
    method: "GET",
    path: "/1.0/user/{userId}/attended",
    operationId: "resource__1.0_user__userId__attended_getUserAttendedSetlists_GET",
  },
  {
    method: "GET",
    path: "/1.0/user/{userId}/edited",
    operationId: "resource__1.0_user__userId__edited_getUserEditedSetlists_GET",
  },
  { method: "GET", path: "/1.0/venue/{venueId}", operationId: "resource__1.0_venue__venueId__getVenue_GET" },
  {
    method: "GET",
    path: "/1.0/venue/{venueId}/setlists",
    operationId: "resource__1.0_venue__venueId__setlists_getVenueSetlists_GET",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** An artist, as returned by setlist.fm. */
export interface Artist {
  readonly disambiguation?: string;
  readonly mbid: string;
  readonly name: string;
  readonly sortName: string;
  readonly tmid?: number;
  readonly url: string;
}

/** Coordinates of a point on the globe. */
export interface Coords {
  readonly lat: number;
  readonly long: number;
}

/** A country on earth. */
export interface Country {
  readonly code: string;
  readonly name: string;
}

/** A city where venues are located. */
export interface City {
  readonly coords?: Coords;
  readonly country: Country;
  readonly id: string;
  readonly name: string;
  readonly state?: string;
  readonly stateCode?: string;
}

/** The tour a setlist was part of. */
export interface Tour {
  readonly name: string;
}

/** A venue where concerts take place. */
export interface Venue {
  readonly city?: City;
  readonly id: string;
  readonly name: string;
  readonly url?: string;
}

/** A single song that is part of a set. */
export interface Song {
  readonly cover?: Artist;
  readonly info?: string;
  readonly name: string;
  readonly tape?: boolean;
  readonly with?: Artist;
}

/** A set of a setlist (regular set or encore). */
export interface Set {
  readonly encore?: number;
  readonly name?: string;
  readonly song?: readonly Song[];
}

/** A setlist, the central resource of the API. */
export interface Setlist {
  readonly artist?: Artist;
  readonly eventDate: string;
  readonly id: string;
  readonly info?: string;
  readonly lastFmEventId?: number;
  readonly lastUpdated: string;
  readonly set?: readonly Set[];
  readonly tour?: Tour;
  readonly url: string;
  readonly venue?: Venue;
  readonly versionId: string;
}

/** Result wrapper for paginated collections. */
export interface Page {
  readonly itemsPerPage: number;
  readonly page: number;
  readonly total: number;
}

/** A page of artists. */
export interface ArtistsResult extends Page {
  readonly artist?: readonly Artist[];
}

/** A page of cities. */
export interface CitiesResult extends Page {
  readonly cities?: readonly City[];
}

/** A page of countries. */
export interface CountriesResult extends Page {
  readonly country?: readonly Country[];
}

/** A page of setlists. */
export interface SetlistsResult extends Page {
  readonly setlist?: readonly Setlist[];
}

/** A page of venues. */
export interface VenuesResult extends Page {
  readonly venue?: readonly Venue[];
}

/** A registered user. */
export interface User {
  readonly about?: string;
  readonly flickr?: string;
  readonly fullname?: string;
  readonly lastFm?: string;
  readonly mySpace?: string;
  readonly twitter?: string;
  readonly url: string;
  readonly userId: string;
  readonly website?: string;
}

/** Parameters accepted by the artist search endpoint. */
export interface SearchArtistsParams {
  artistMbid?: string;
  artistName?: string;
  artistTmid?: number;
  p?: number;
  sort?: string;
}

/** Parameters accepted by the city search endpoint. */
export interface SearchCitiesParams {
  country?: string;
  name?: string;
  p?: number;
  state?: string;
  stateCode?: string;
}

/** Parameters accepted by the setlist search endpoint. */
export interface SearchSetlistsParams {
  artistMbid?: string;
  artistName?: string;
  artistTmid?: number;
  cityId?: string;
  cityName?: string;
  countryCode?: string;
  date?: string;
  lastFm?: number;
  lastUpdated?: string;
  p?: number;
  state?: string;
  stateCode?: string;
  tourName?: string;
  venueId?: string;
  venueName?: string;
  year?: string;
}

/** Parameters accepted by the venue search endpoint. */
export interface SearchVenuesParams {
  cityId?: string;
  cityName?: string;
  country?: string;
  name?: string;
  p?: number;
  state?: string;
  stateCode?: string;
}

/** Paging parameter shared by every collection endpoint. */
export interface PageParams {
  p?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `x-api-key` header. */
  apiKey?: string;
  /** Language used for localized city and country names (`Accept-Language`). */
  language?: string;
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

const DEFAULT_BASE_URL = "https://api.setlist.fm/rest";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: string, name: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (raw.includes("/") || raw.includes("\\") || raw.includes("..") || raw.includes("\0")) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the setlist.fm API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SETLIST_API_KEY });
 * const beatles = await client.getArtist("b10bbbfc-cf9e-42e0-be17-e2c3e1d2600d");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly language: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.language = options.language;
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

  /** `GET /1.0/artist/{mbid}` - an artist for a Musicbrainz MBID. */
  getArtist(mbid: string, options: RequestOptions = {}): Promise<Artist> {
    return this.request<Artist>("GET", `/1.0/artist/${encodePathParam(mbid, "mbid")}`, {}, options);
  }

  /** `GET /1.0/artist/{mbid}/setlists` - setlists of an artist. */
  getArtistSetlists(mbid: string, params: PageParams = {}, options: RequestOptions = {}): Promise<SetlistsResult> {
    return this.request<SetlistsResult>(
      "GET",
      `/1.0/artist/${encodePathParam(mbid, "mbid")}/setlists`,
      { p: params.p },
      options
    );
  }

  /** `GET /1.0/city/{geoId}` - a city by its unique geoId. */
  getCity(geoId: string, options: RequestOptions = {}): Promise<City> {
    return this.request<City>("GET", `/1.0/city/${encodePathParam(geoId, "geoId")}`, {}, options);
  }

  /** `GET /1.0/search/artists` - search for artists. */
  searchArtists(params: SearchArtistsParams = {}, options: RequestOptions = {}): Promise<ArtistsResult> {
    return this.request<ArtistsResult>(
      "GET",
      "/1.0/search/artists",
      {
        artistMbid: params.artistMbid,
        artistName: params.artistName,
        artistTmid: params.artistTmid,
        p: params.p,
        sort: params.sort,
      },
      options
    );
  }

  /** `GET /1.0/search/cities` - search for cities. */
  searchCities(params: SearchCitiesParams = {}, options: RequestOptions = {}): Promise<CitiesResult> {
    return this.request<CitiesResult>(
      "GET",
      "/1.0/search/cities",
      {
        country: params.country,
        name: params.name,
        p: params.p,
        state: params.state,
        stateCode: params.stateCode,
      },
      options
    );
  }

  /** `GET /1.0/search/countries` - all supported countries. */
  searchCountries(options: RequestOptions = {}): Promise<CountriesResult> {
    return this.request<CountriesResult>("GET", "/1.0/search/countries", {}, options);
  }

  /** `GET /1.0/search/setlists` - search for setlists. */
  searchSetlists(params: SearchSetlistsParams = {}, options: RequestOptions = {}): Promise<SetlistsResult> {
    return this.request<SetlistsResult>(
      "GET",
      "/1.0/search/setlists",
      {
        artistMbid: params.artistMbid,
        artistName: params.artistName,
        artistTmid: params.artistTmid,
        cityId: params.cityId,
        cityName: params.cityName,
        countryCode: params.countryCode,
        date: params.date,
        lastFm: params.lastFm,
        lastUpdated: params.lastUpdated,
        p: params.p,
        state: params.state,
        stateCode: params.stateCode,
        tourName: params.tourName,
        venueId: params.venueId,
        venueName: params.venueName,
        year: params.year,
      },
      options
    );
  }

  /** `GET /1.0/search/venues` - search for venues. */
  searchVenues(params: SearchVenuesParams = {}, options: RequestOptions = {}): Promise<VenuesResult> {
    return this.request<VenuesResult>(
      "GET",
      "/1.0/search/venues",
      {
        cityId: params.cityId,
        cityName: params.cityName,
        country: params.country,
        name: params.name,
        p: params.p,
        state: params.state,
        stateCode: params.stateCode,
      },
      options
    );
  }

  /** `GET /1.0/setlist/version/{versionId}` - a specific setlist version. */
  getSetlistVersion(versionId: string, options: RequestOptions = {}): Promise<Setlist> {
    return this.request<Setlist>(
      "GET",
      `/1.0/setlist/version/${encodePathParam(versionId, "versionId")}`,
      {},
      options
    );
  }

  /** `GET /1.0/setlist/{setlistId}` - the current version of a setlist. */
  getSetlist(setlistId: string, options: RequestOptions = {}): Promise<Setlist> {
    return this.request<Setlist>("GET", `/1.0/setlist/${encodePathParam(setlistId, "setlistId")}`, {}, options);
  }

  /** `GET /1.0/user/{userId}` - a user by userId (deprecated upstream). */
  getUser(userId: string, options: RequestOptions = {}): Promise<User> {
    return this.request<User>("GET", `/1.0/user/${encodePathParam(userId, "userId")}`, {}, options);
  }

  /** `GET /1.0/user/{userId}/attended` - setlists of concerts attended by a user. */
  getUserAttended(userId: string, params: PageParams = {}, options: RequestOptions = {}): Promise<SetlistsResult> {
    return this.request<SetlistsResult>(
      "GET",
      `/1.0/user/${encodePathParam(userId, "userId")}/attended`,
      { p: params.p },
      options
    );
  }

  /** `GET /1.0/user/{userId}/edited` - setlists edited by a user. */
  getUserEdited(userId: string, params: PageParams = {}, options: RequestOptions = {}): Promise<SetlistsResult> {
    return this.request<SetlistsResult>(
      "GET",
      `/1.0/user/${encodePathParam(userId, "userId")}/edited`,
      { p: params.p },
      options
    );
  }

  /** `GET /1.0/venue/{venueId}` - a venue by its unique id. */
  getVenue(venueId: string, options: RequestOptions = {}): Promise<Venue> {
    return this.request<Venue>("GET", `/1.0/venue/${encodePathParam(venueId, "venueId")}`, {}, options);
  }

  /** `GET /1.0/venue/{venueId}/setlists` - setlists for a specific venue. */
  getVenueSetlists(venueId: string, params: PageParams = {}, options: RequestOptions = {}): Promise<SetlistsResult> {
    return this.request<SetlistsResult>(
      "GET",
      `/1.0/venue/${encodePathParam(venueId, "venueId")}/setlists`,
      { p: params.p },
      options
    );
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
        if (this.apiKey !== undefined) {
          headers.set("x-api-key", sanitizeHeaderValue(this.apiKey));
        }
        if (this.language !== undefined) {
          headers.set("Accept-Language", sanitizeHeaderValue(this.language));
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
