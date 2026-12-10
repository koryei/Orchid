/**
 * Zero-dependency TypeScript SDK for the PandaScore REST API
 * (`apisguru-apis-pandascore.co-2.23.1-openapi`).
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
  { method: "GET", path: "/additions", operationId: "get_additions" },
  { method: "GET", path: "/changes", operationId: "get_changes" },
  { method: "GET", path: "/deletions", operationId: "get_deletions" },
  { method: "GET", path: "/incidents", operationId: "get_incidents" },
  { method: "GET", path: "/leagues", operationId: "get_leagues" },
  { method: "GET", path: "/leagues/{league_id_or_slug}", operationId: "get_leagues_leagueIdOrSlug" },
  {
    method: "GET",
    path: "/leagues/{league_id_or_slug}/matches",
    operationId: "get_leagues_leagueIdOrSlug_matches",
  },
  {
    method: "GET",
    path: "/leagues/{league_id_or_slug}/matches/past",
    operationId: "get_leagues_leagueIdOrSlug_matches_past",
  },
  {
    method: "GET",
    path: "/leagues/{league_id_or_slug}/matches/running",
    operationId: "get_leagues_leagueIdOrSlug_matches_running",
  },
  {
    method: "GET",
    path: "/leagues/{league_id_or_slug}/matches/upcoming",
    operationId: "get_leagues_leagueIdOrSlug_matches_upcoming",
  },
  {
    method: "GET",
    path: "/leagues/{league_id_or_slug}/series",
    operationId: "get_leagues_leagueIdOrSlug_series",
  },
  {
    method: "GET",
    path: "/leagues/{league_id_or_slug}/tournaments",
    operationId: "get_leagues_leagueIdOrSlug_tournaments",
  },
  { method: "GET", path: "/lives", operationId: "get_lives" },
  { method: "GET", path: "/matches", operationId: "get_matches" },
  { method: "GET", path: "/matches/past", operationId: "get_matches_past" },
  { method: "GET", path: "/matches/running", operationId: "get_matches_running" },
  { method: "GET", path: "/matches/upcoming", operationId: "get_matches_upcoming" },
  { method: "GET", path: "/matches/{match_id_or_slug}", operationId: "get_matches_matchIdOrSlug" },
  {
    method: "GET",
    path: "/matches/{match_id_or_slug}/opponents",
    operationId: "get_matches_matchIdOrSlug_opponents",
  },
  { method: "GET", path: "/players", operationId: "get_players" },
  { method: "GET", path: "/players/{player_id_or_slug}", operationId: "get_players_playerIdOrSlug" },
  {
    method: "GET",
    path: "/players/{player_id_or_slug}/matches",
    operationId: "get_players_playerIdOrSlug_matches",
  },
  { method: "GET", path: "/series", operationId: "get_series" },
  { method: "GET", path: "/series/past", operationId: "get_series_past" },
  { method: "GET", path: "/series/running", operationId: "get_series_running" },
  { method: "GET", path: "/series/upcoming", operationId: "get_series_upcoming" },
  { method: "GET", path: "/series/{serie_id_or_slug}", operationId: "get_series_serieIdOrSlug" },
  {
    method: "GET",
    path: "/series/{serie_id_or_slug}/matches",
    operationId: "get_series_serieIdOrSlug_matches",
  },
  {
    method: "GET",
    path: "/series/{serie_id_or_slug}/matches/past",
    operationId: "get_series_serieIdOrSlug_matches_past",
  },
  {
    method: "GET",
    path: "/series/{serie_id_or_slug}/matches/running",
    operationId: "get_series_serieIdOrSlug_matches_running",
  },
  {
    method: "GET",
    path: "/series/{serie_id_or_slug}/matches/upcoming",
    operationId: "get_series_serieIdOrSlug_matches_upcoming",
  },
  {
    method: "GET",
    path: "/series/{serie_id_or_slug}/players",
    operationId: "get_series_serieIdOrSlug_players",
  },
  {
    method: "GET",
    path: "/series/{serie_id_or_slug}/tournaments",
    operationId: "get_series_serieIdOrSlug_tournaments",
  },
  { method: "GET", path: "/teams", operationId: "get_teams" },
  { method: "GET", path: "/teams/{team_id_or_slug}", operationId: "get_teams_teamIdOrSlug" },
  {
    method: "GET",
    path: "/teams/{team_id_or_slug}/leagues",
    operationId: "get_teams_teamIdOrSlug_leagues",
  },
  {
    method: "GET",
    path: "/teams/{team_id_or_slug}/matches",
    operationId: "get_teams_teamIdOrSlug_matches",
  },
  {
    method: "GET",
    path: "/teams/{team_id_or_slug}/series",
    operationId: "get_teams_teamIdOrSlug_series",
  },
  {
    method: "GET",
    path: "/teams/{team_id_or_slug}/tournaments",
    operationId: "get_teams_teamIdOrSlug_tournaments",
  },
  { method: "GET", path: "/tournaments", operationId: "get_tournaments" },
  { method: "GET", path: "/tournaments/past", operationId: "get_tournaments_past" },
  { method: "GET", path: "/tournaments/running", operationId: "get_tournaments_running" },
  { method: "GET", path: "/tournaments/upcoming", operationId: "get_tournaments_upcoming" },
  {
    method: "GET",
    path: "/tournaments/{tournament_id_or_slug}",
    operationId: "get_tournaments_tournamentIdOrSlug",
  },
  {
    method: "GET",
    path: "/tournaments/{tournament_id_or_slug}/brackets",
    operationId: "get_tournaments_tournamentIdOrSlug_brackets",
  },
  {
    method: "GET",
    path: "/tournaments/{tournament_id_or_slug}/matches",
    operationId: "get_tournaments_tournamentIdOrSlug_matches",
  },
  {
    method: "GET",
    path: "/tournaments/{tournament_id_or_slug}/players",
    operationId: "get_tournaments_tournamentIdOrSlug_players",
  },
  {
    method: "GET",
    path: "/tournaments/{tournament_id_or_slug}/rosters",
    operationId: "get_tournaments_tournamentIdOrSlug_rosters",
  },
  {
    method: "GET",
    path: "/tournaments/{tournament_id_or_slug}/standings",
    operationId: "get_tournaments_tournamentIdOrSlug_standings",
  },
  {
    method: "GET",
    path: "/tournaments/{tournament_id_or_slug}/teams",
    operationId: "get_tournaments_tournamentIdOrSlug_teams",
  },
  { method: "GET", path: "/videogames", operationId: "get_videogames" },
  {
    method: "GET",
    path: "/videogames/{videogame_id_or_slug}",
    operationId: "get_videogames_videogameIdOrSlug",
  },
  {
    method: "GET",
    path: "/videogames/{videogame_id_or_slug}/leagues",
    operationId: "get_videogames_videogameIdOrSlug_leagues",
  },
  {
    method: "GET",
    path: "/videogames/{videogame_id_or_slug}/series",
    operationId: "get_videogames_videogameIdOrSlug_series",
  },
  {
    method: "GET",
    path: "/videogames/{videogame_id_or_slug}/tournaments",
    operationId: "get_videogames_videogameIdOrSlug_tournaments",
  },
  {
    method: "GET",
    path: "/videogames/{videogame_id_or_slug}/versions",
    operationId: "get_videogames_videogameIdOrSlug_versions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays append repeated keys). */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number)[];

/** Query map used internally by every request. */
type QueryMap = Record<string, QueryValue>;

/** Deep object accepted by `filter`, `range` and `search` style parameters. */
export type DeepObjectValue = Record<string, string | number | boolean | readonly (string | number)[]>;

/** Pagination options shared by every index operation. */
export interface PageParams {
  page?: number;
  per_page?: number;
}

/** Generic listing options accepted by every index operation. */
export interface ListParams extends PageParams {
  sort?: string;
  filter?: DeepObjectValue;
  range?: DeepObjectValue;
  search?: DeepObjectValue;
}

/** Options accepted by `/additions`, `/changes`, `/deletions` and `/incidents`. */
export interface IncidentsParams extends PageParams {
  type?: string;
  since?: string;
  videogame?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API token sent as an `Authorization: Bearer` header. */
  token?: string;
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

const DEFAULT_BASE_URL = "https://api.pandascore.co";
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

function encodePath(path: string, values: Record<string, string | number | undefined>): string {
  return path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined || value === null || String(value).length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function appendDeepObject(params: URLSearchParams, prefix: string, value: DeepObjectValue): void {
  for (const key of Object.keys(value).sort()) {
    const entry = value[key];
    if (entry === undefined || entry === null) {
      continue;
    }
    if (Array.isArray(entry)) {
      for (const item of entry) {
        params.append(`${prefix}[${key}]`, String(item));
      }
    } else {
      params.append(`${prefix}[${key}]`, String(entry));
    }
  }
}

/**
 * Typed client for the PandaScore REST API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.PANDASCORE_TOKEN });
 * const leagues = await client.getLeagues({ page: 1 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryMap): URL {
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

  /** `GET /additions` — latest additions (unchanged objects only). */
  async getAdditions(params: IncidentsParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/additions", incidentsQuery(params), options);
  }

  /** `GET /changes` — latest updates. */
  async getChanges(params: IncidentsParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/changes", incidentsQuery(params), options);
  }

  /** `GET /deletions` — latest deleted documents. */
  async getDeletions(params: IncidentsParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/deletions", incidentsQuery(params), options);
  }

  /** `GET /incidents` — latest updates and additions. */
  async getIncidents(params: IncidentsParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/incidents", incidentsQuery(params), options);
  }

  /** `GET /leagues` — list leagues. */
  async getLeagues(params: ListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/leagues", listQuery(params), options);
  }

  /** `GET /leagues/{league_id_or_slug}` — get a league by ID or slug. */
  async getLeague(leagueIdOrSlug: string | number, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/leagues/{league_id_or_slug}", { league_id_or_slug: leagueIdOrSlug }),
      {},
      options
    );
  }

  /** `GET /leagues/{league_id_or_slug}/matches` — matches of a league. */
  async getLeagueMatches(
    leagueIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/leagues/{league_id_or_slug}/matches", { league_id_or_slug: leagueIdOrSlug }),
      listQuery(params),
      options
    );
  }

  /** `GET /leagues/{league_id_or_slug}/matches/past` — past matches of a league. */
  async getLeagueMatchesPast(
    leagueIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/leagues/{league_id_or_slug}/matches/past", { league_id_or_slug: leagueIdOrSlug }),
      listQuery(params),
      options
    );
  }

  /** `GET /leagues/{league_id_or_slug}/matches/running` — running matches of a league. */
  async getLeagueMatchesRunning(
    leagueIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/leagues/{league_id_or_slug}/matches/running", {
        league_id_or_slug: leagueIdOrSlug,
      }),
      listQuery(params),
      options
    );
  }

  /** `GET /leagues/{league_id_or_slug}/matches/upcoming` — upcoming matches of a league. */
  async getLeagueMatchesUpcoming(
    leagueIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/leagues/{league_id_or_slug}/matches/upcoming", {
        league_id_or_slug: leagueIdOrSlug,
      }),
      listQuery(params),
      options
    );
  }

  /** `GET /leagues/{league_id_or_slug}/series` — series of a league. */
  async getLeagueSeries(
    leagueIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/leagues/{league_id_or_slug}/series", { league_id_or_slug: leagueIdOrSlug }),
      listQuery(params),
      options
    );
  }

  /** `GET /leagues/{league_id_or_slug}/tournaments` — tournaments of a league. */
  async getLeagueTournaments(
    leagueIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/leagues/{league_id_or_slug}/tournaments", { league_id_or_slug: leagueIdOrSlug }),
      listQuery(params),
      options
    );
  }

  /** `GET /lives` — currently running live matches. */
  async getLives(params: PageParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/lives", pageQuery(params), options);
  }

  /** `GET /matches` — list matches. */
  async getMatches(params: ListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/matches", listQuery(params), options);
  }

  /** `GET /matches/past` — past matches. */
  async getMatchesPast(params: ListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/matches/past", listQuery(params), options);
  }

  /** `GET /matches/running` — running matches. */
  async getMatchesRunning(params: ListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/matches/running", listQuery(params), options);
  }

  /** `GET /matches/upcoming` — upcoming matches. */
  async getMatchesUpcoming(params: ListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/matches/upcoming", listQuery(params), options);
  }

  /** `GET /matches/{match_id_or_slug}` — get a match by ID or slug. */
  async getMatch(matchIdOrSlug: string | number, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/matches/{match_id_or_slug}", { match_id_or_slug: matchIdOrSlug }),
      {},
      options
    );
  }

  /** `GET /matches/{match_id_or_slug}/opponents` — opponents of a match. */
  async getMatchOpponents(
    matchIdOrSlug: string | number,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/matches/{match_id_or_slug}/opponents", { match_id_or_slug: matchIdOrSlug }),
      {},
      options
    );
  }

  /** `GET /players` — list players. */
  async getPlayers(params: ListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/players", listQuery(params), options);
  }

  /** `GET /players/{player_id_or_slug}` — get a player by ID or slug. */
  async getPlayer(playerIdOrSlug: string | number, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/players/{player_id_or_slug}", { player_id_or_slug: playerIdOrSlug }),
      {},
      options
    );
  }

  /** `GET /players/{player_id_or_slug}/matches` — matches of a player. */
  async getPlayerMatches(
    playerIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/players/{player_id_or_slug}/matches", { player_id_or_slug: playerIdOrSlug }),
      listQuery(params),
      options
    );
  }

  /** `GET /series` — list series. */
  async getSeries(params: ListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/series", listQuery(params), options);
  }

  /** `GET /series/past` — past series. */
  async getSeriesPast(params: ListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/series/past", listQuery(params), options);
  }

  /** `GET /series/running` — running series. */
  async getSeriesRunning(params: ListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/series/running", listQuery(params), options);
  }

  /** `GET /series/upcoming` — upcoming series. */
  async getSeriesUpcoming(params: ListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/series/upcoming", listQuery(params), options);
  }

  /** `GET /series/{serie_id_or_slug}` — get a serie by ID or slug. */
  async getSerie(serieIdOrSlug: string | number, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/series/{serie_id_or_slug}", { serie_id_or_slug: serieIdOrSlug }),
      {},
      options
    );
  }

  /** `GET /series/{serie_id_or_slug}/matches` — matches of a serie. */
  async getSerieMatches(
    serieIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/series/{serie_id_or_slug}/matches", { serie_id_or_slug: serieIdOrSlug }),
      listQuery(params),
      options
    );
  }

  /** `GET /series/{serie_id_or_slug}/matches/past` — past matches of a serie. */
  async getSerieMatchesPast(
    serieIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/series/{serie_id_or_slug}/matches/past", { serie_id_or_slug: serieIdOrSlug }),
      listQuery(params),
      options
    );
  }

  /** `GET /series/{serie_id_or_slug}/matches/running` — running matches of a serie. */
  async getSerieMatchesRunning(
    serieIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/series/{serie_id_or_slug}/matches/running", { serie_id_or_slug: serieIdOrSlug }),
      listQuery(params),
      options
    );
  }

  /** `GET /series/{serie_id_or_slug}/matches/upcoming` — upcoming matches of a serie. */
  async getSerieMatchesUpcoming(
    serieIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/series/{serie_id_or_slug}/matches/upcoming", { serie_id_or_slug: serieIdOrSlug }),
      listQuery(params),
      options
    );
  }

  /** `GET /series/{serie_id_or_slug}/players` — players of a serie. */
  async getSeriePlayers(
    serieIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/series/{serie_id_or_slug}/players", { serie_id_or_slug: serieIdOrSlug }),
      listQuery(params),
      options
    );
  }

  /** `GET /series/{serie_id_or_slug}/tournaments` — tournaments of a serie. */
  async getSerieTournaments(
    serieIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/series/{serie_id_or_slug}/tournaments", { serie_id_or_slug: serieIdOrSlug }),
      listQuery(params),
      options
    );
  }

  /** `GET /teams` — list teams. */
  async getTeams(params: ListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/teams", listQuery(params), options);
  }

  /** `GET /teams/{team_id_or_slug}` — get a team by ID or slug. */
  async getTeam(teamIdOrSlug: string | number, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/teams/{team_id_or_slug}", { team_id_or_slug: teamIdOrSlug }),
      {},
      options
    );
  }

  /** `GET /teams/{team_id_or_slug}/leagues` — leagues of a team. */
  async getTeamLeagues(
    teamIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/teams/{team_id_or_slug}/leagues", { team_id_or_slug: teamIdOrSlug }),
      listQuery(params),
      options
    );
  }

  /** `GET /teams/{team_id_or_slug}/matches` — matches of a team. */
  async getTeamMatches(
    teamIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/teams/{team_id_or_slug}/matches", { team_id_or_slug: teamIdOrSlug }),
      listQuery(params),
      options
    );
  }

  /** `GET /teams/{team_id_or_slug}/series` — series of a team. */
  async getTeamSeries(
    teamIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/teams/{team_id_or_slug}/series", { team_id_or_slug: teamIdOrSlug }),
      listQuery(params),
      options
    );
  }

  /** `GET /teams/{team_id_or_slug}/tournaments` — tournaments of a team. */
  async getTeamTournaments(
    teamIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/teams/{team_id_or_slug}/tournaments", { team_id_or_slug: teamIdOrSlug }),
      listQuery(params),
      options
    );
  }

  /** `GET /tournaments` — list tournaments. */
  async getTournaments(params: ListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/tournaments", listQuery(params), options);
  }

  /** `GET /tournaments/past` — past tournaments. */
  async getTournamentsPast(params: ListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/tournaments/past", listQuery(params), options);
  }

  /** `GET /tournaments/running` — running tournaments. */
  async getTournamentsRunning(params: ListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/tournaments/running", listQuery(params), options);
  }

  /** `GET /tournaments/upcoming` — upcoming tournaments. */
  async getTournamentsUpcoming(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("GET", "/tournaments/upcoming", listQuery(params), options);
  }

  /** `GET /tournaments/{tournament_id_or_slug}` — get a tournament by ID or slug. */
  async getTournament(
    tournamentIdOrSlug: string | number,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/tournaments/{tournament_id_or_slug}", {
        tournament_id_or_slug: tournamentIdOrSlug,
      }),
      {},
      options
    );
  }

  /** `GET /tournaments/{tournament_id_or_slug}/brackets` — brackets of a tournament. */
  async getTournamentBrackets(
    tournamentIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/tournaments/{tournament_id_or_slug}/brackets", {
        tournament_id_or_slug: tournamentIdOrSlug,
      }),
      listQuery(params),
      options
    );
  }

  /** `GET /tournaments/{tournament_id_or_slug}/matches` — matches of a tournament. */
  async getTournamentMatches(
    tournamentIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/tournaments/{tournament_id_or_slug}/matches", {
        tournament_id_or_slug: tournamentIdOrSlug,
      }),
      listQuery(params),
      options
    );
  }

  /** `GET /tournaments/{tournament_id_or_slug}/players` — players of a tournament. */
  async getTournamentPlayers(
    tournamentIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/tournaments/{tournament_id_or_slug}/players", {
        tournament_id_or_slug: tournamentIdOrSlug,
      }),
      listQuery(params),
      options
    );
  }

  /** `GET /tournaments/{tournament_id_or_slug}/rosters` — rosters of a tournament. */
  async getTournamentRosters(
    tournamentIdOrSlug: string | number,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/tournaments/{tournament_id_or_slug}/rosters", {
        tournament_id_or_slug: tournamentIdOrSlug,
      }),
      {},
      options
    );
  }

  /** `GET /tournaments/{tournament_id_or_slug}/standings` — standings of a tournament. */
  async getTournamentStandings(
    tournamentIdOrSlug: string | number,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/tournaments/{tournament_id_or_slug}/standings", {
        tournament_id_or_slug: tournamentIdOrSlug,
      }),
      pageQuery(params),
      options
    );
  }

  /** `GET /tournaments/{tournament_id_or_slug}/teams` — teams of a tournament. */
  async getTournamentTeams(
    tournamentIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/tournaments/{tournament_id_or_slug}/teams", {
        tournament_id_or_slug: tournamentIdOrSlug,
      }),
      listQuery(params),
      options
    );
  }

  /** `GET /videogames` — list videogames. */
  async getVideogames(params: PageParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/videogames", pageQuery(params), options);
  }

  /** `GET /videogames/{videogame_id_or_slug}` — get a videogame by ID or slug. */
  async getVideogame(
    videogameIdOrSlug: string | number,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/videogames/{videogame_id_or_slug}", {
        videogame_id_or_slug: videogameIdOrSlug,
      }),
      {},
      options
    );
  }

  /** `GET /videogames/{videogame_id_or_slug}/leagues` — leagues of a videogame. */
  async getVideogameLeagues(
    videogameIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/videogames/{videogame_id_or_slug}/leagues", {
        videogame_id_or_slug: videogameIdOrSlug,
      }),
      listQuery(params),
      options
    );
  }

  /** `GET /videogames/{videogame_id_or_slug}/series` — series of a videogame. */
  async getVideogameSeries(
    videogameIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/videogames/{videogame_id_or_slug}/series", {
        videogame_id_or_slug: videogameIdOrSlug,
      }),
      listQuery(params),
      options
    );
  }

  /** `GET /videogames/{videogame_id_or_slug}/tournaments` — tournaments of a videogame. */
  async getVideogameTournaments(
    videogameIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/videogames/{videogame_id_or_slug}/tournaments", {
        videogame_id_or_slug: videogameIdOrSlug,
      }),
      listQuery(params),
      options
    );
  }

  /** `GET /videogames/{videogame_id_or_slug}/versions` — versions of a videogame. */
  async getVideogameVersions(
    videogameIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      encodePath("/videogames/{videogame_id_or_slug}/versions", {
        videogame_id_or_slug: videogameIdOrSlug,
      }),
      listQuery(params),
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: QueryMap,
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
        if (this.token !== undefined && this.token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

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

function pageQuery(params: PageParams): QueryMap {
  return { page: params.page, per_page: params.per_page };
}

function incidentsQuery(params: IncidentsParams): QueryMap {
  return {
    ...pageQuery(params),
    type: params.type,
    since: params.since,
    videogame: params.videogame,
  };
}

function listQuery(params: ListParams): QueryMap {
  const query: QueryMap = pageQuery(params);
  if (params.sort !== undefined && params.sort.length > 0) {
    query.sort = params.sort;
  }
  const deep = new URLSearchParams();
  if (params.filter !== undefined) {
    appendDeepObject(deep, "filter", params.filter);
  }
  if (params.range !== undefined) {
    appendDeepObject(deep, "range", params.range);
  }
  if (params.search !== undefined) {
    appendDeepObject(deep, "search", params.search);
  }
  for (const key of new Set(deep.keys())) {
    const values = deep.getAll(key);
    query[key] = values.length === 1 ? (values[0] ?? "") : values;
  }
  return query;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
