/**
 * Zero-dependency TypeScript SDK for the NBA v3 Scores API
 * (`apisguru-apis-sportsdata.io-nba-v3-scores-1.0-openapi`).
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
  { method: "GET", path: "/{format}/AllTeams", operationId: "TeamsAll" },
  { method: "GET", path: "/{format}/AreAnyGamesInProgress", operationId: "AreGamesInProgress" },
  { method: "GET", path: "/{format}/CurrentSeason", operationId: "CurrentSeason" },
  { method: "GET", path: "/{format}/DepthCharts", operationId: "DepthCharts" },
  { method: "GET", path: "/{format}/FreeAgents", operationId: "PlayerDetailsByFreeAgent" },
  { method: "GET", path: "/{format}/Games/{season}", operationId: "Schedules" },
  { method: "GET", path: "/{format}/GamesByDate/{date}", operationId: "GamesByDate" },
  { method: "GET", path: "/{format}/News", operationId: "News" },
  { method: "GET", path: "/{format}/NewsByDate/{date}", operationId: "NewsByDate" },
  { method: "GET", path: "/{format}/NewsByPlayerID/{playerid}", operationId: "NewsByPlayer" },
  { method: "GET", path: "/{format}/Player/{playerid}", operationId: "PlayerDetailsByPlayer" },
  { method: "GET", path: "/{format}/Players", operationId: "PlayerDetailsByActive" },
  { method: "GET", path: "/{format}/Players/{team}", operationId: "PlayersByTeam" },
  { method: "GET", path: "/{format}/PlayersBasic/{team}", operationId: "PlayersByTeamBasic" },
  { method: "GET", path: "/{format}/Referees", operationId: "Referees" },
  { method: "GET", path: "/{format}/SchedulesBasic/{season}", operationId: "SchedulesBasic" },
  { method: "GET", path: "/{format}/ScoresBasic/{date}", operationId: "GamesByDateBasic" },
  { method: "GET", path: "/{format}/Stadiums", operationId: "Stadiums" },
  { method: "GET", path: "/{format}/Standings/{season}", operationId: "Standings" },
  { method: "GET", path: "/{format}/TeamGameStatsByDate/{date}", operationId: "TeamGameStatsByDate" },
  {
    method: "GET",
    path: "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
    operationId: "TeamGameLogsBySeason",
  },
  { method: "GET", path: "/{format}/TeamSeasonStats/{season}", operationId: "TeamSeasonStats" },
  { method: "GET", path: "/{format}/teams", operationId: "TeamsActive" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/**
 * Response format accepted by the API. Almost every operation documents
 * `XML` / `JSON`; `/{format}/Stadiums` documents the lowercase variants.
 */
export type Format = "XML" | "JSON" | "xml" | "json";

/** Path parameters shared by every operation of this API. */
export interface FormatParams {
  /** Desired response format, defaults to the client format (`JSON`). */
  format?: Format;
}

/** Parameters of the operations keyed by a season. */
export interface SeasonParams extends FormatParams {
  /** Season identifier, e.g. `2018`, `2018PRE`, `2018POST`, `2018STAR`. */
  season: string;
}

/** Parameters of the operations keyed by a date. */
export interface DateParams extends FormatParams {
  /** Game or news date, e.g. `2015-JUL-31`. */
  date: string;
}

/** Parameters of the operations keyed by a team abbreviation. */
export interface TeamParams extends FormatParams {
  /** Team abbreviation, e.g. `PHI` or `BKN`. */
  team: string;
}

/** Parameters of the operations keyed by a FantasyData player id. */
export interface PlayerIdParams extends FormatParams {
  /** Unique FantasyData player id, e.g. `20000571`. */
  playerid: string;
}

/** Parameters of `GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}`. */
export interface TeamGameLogsParams extends SeasonParams {
  /** Unique team id, e.g. `8`. */
  teamid: string;
  /** Amount of games to return: `all`, `10`, `25`. */
  numberofgames: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
  apiKey?: string;
  /** Subscription key sent as the `key` query parameter instead. */
  apiKeyQuery?: string;
  /** Default response format (default `JSON`). */
  format?: Format;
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

/** Team record returned by `/AllTeams` and `/teams`. */
export interface Team {
  TeamID: number;
  GlobalTeamID: number;
  Active: boolean;
  Key?: string | null;
  City?: string | null;
  Name?: string | null;
  Conference?: string | null;
  Division?: string | null;
  StadiumID?: number | null;
  LeagueID?: number | null;
  NbaDotComTeamID?: number | null;
  PrimaryColor?: string | null;
  SecondaryColor?: string | null;
  TertiaryColor?: string | null;
  QuaternaryColor?: string | null;
  WikipediaLogoUrl?: string | null;
  WikipediaWordMarkUrl?: string | null;
}

/** Season descriptor returned by `/CurrentSeason`. */
export interface Season {
  Season: number;
  StartYear: number;
  EndYear: number;
  ApiSeason?: string | null;
  Description?: string | null;
  SeasonType?: string | null;
  RegularSeasonStartDate?: string | null;
  PostSeasonStartDate?: string | null;
}

/** Single depth-chart entry. */
export interface DepthChart {
  DepthChartID: number;
  TeamID: number;
  PlayerID?: number | null;
  Name?: string | null;
  Position?: string | null;
  PositionCategory?: string | null;
  DepthOrder?: number | null;
  Updated?: string | null;
}

/** Depth chart of one team returned by `/DepthCharts`. */
export interface TeamDepthChart {
  TeamID: number;
  DepthCharts?: DepthChart[] | null;
}

/** Player record returned by the player endpoints. */
export interface Player {
  PlayerID: number;
  FirstName?: string | null;
  LastName?: string | null;
  Jersey?: number | null;
  Position?: string | null;
  PositionCategory?: string | null;
  Team?: string | null;
  TeamID?: number | null;
  GlobalTeamID?: number | null;
  Height?: number | null;
  Weight?: number | null;
  BirthDate?: string | null;
  BirthCity?: string | null;
  BirthState?: string | null;
  BirthCountry?: string | null;
  College?: string | null;
  Experience?: number | null;
  Status?: string | null;
  InjuryStatus?: string | null;
  InjuryBodyPart?: string | null;
  InjuryNotes?: string | null;
  InjuryStartDate?: string | null;
  PhotoUrl?: string | null;
  Salary?: number | null;
  readonly [key: string]: unknown;
}

/** Trimmed player record returned by `/PlayersBasic/{team}`. */
export interface PlayerBasic {
  PlayerID: number;
  FirstName?: string | null;
  LastName?: string | null;
  Jersey?: number | null;
  Position?: string | null;
  PositionCategory?: string | null;
  Team?: string | null;
  TeamID?: number | null;
  GlobalTeamID?: number | null;
  Height?: number | null;
  Weight?: number | null;
  BirthDate?: string | null;
  BirthCity?: string | null;
  BirthState?: string | null;
  BirthCountry?: string | null;
  Status?: string | null;
  SportsDataID?: string | null;
}

/** One period of a game. */
export interface Quarter {
  QuarterID: number;
  GameID: number;
  Number: number;
  Name?: string | null;
  HomeScore?: number | null;
  AwayScore?: number | null;
}

/** Playoff series metadata attached to a game. */
export interface Series {
  GameNumber: number;
  MaxLength: number;
  HomeTeamWins: number;
  AwayTeamWins: number;
}

/** Full game record returned by `/Games/{season}` and `/GamesByDate/{date}`. */
export interface Game {
  GameID: number;
  GlobalGameID: number;
  Season: number;
  SeasonType: number;
  AwayTeamID: number;
  HomeTeamID: number;
  GlobalAwayTeamID: number;
  GlobalHomeTeamID: number;
  IsClosed: boolean;
  Status?: string | null;
  DateTime?: string | null;
  DateTimeUTC?: string | null;
  Day?: string | null;
  AwayTeam?: string | null;
  HomeTeam?: string | null;
  AwayTeamScore?: number | null;
  HomeTeamScore?: number | null;
  Quarter?: string | null;
  TimeRemainingMinutes?: number | null;
  TimeRemainingSeconds?: number | null;
  NeutralVenue?: boolean | null;
  Attendance?: number | null;
  StadiumID?: number | null;
  Quarters?: Quarter[] | null;
  SeriesInfo?: Series | null;
  LastPlay?: string | null;
  Updated?: string | null;
  readonly [key: string]: unknown;
}

/** News article returned by the news endpoints. */
export interface News {
  NewsID: number;
  Title?: string | null;
  Content?: string | null;
  Url?: string | null;
  Author?: string | null;
  Source?: string | null;
  Team?: string | null;
  TeamID?: number | null;
  PlayerID?: number | null;
  Updated?: string | null;
  TimeAgo?: string | null;
  Categories?: string | null;
  TermsOfUse?: string | null;
  OriginalSource?: string | null;
  OriginalSourceUrl?: string | null;
  readonly [key: string]: unknown;
}

/** Referee record returned by `/Referees`. */
export interface Referee {
  RefereeID: number;
  Number?: number | null;
  Name?: string | null;
  Position?: string | null;
  College?: string | null;
  Experience?: number | null;
}

/** Trimmed schedule record returned by `/SchedulesBasic/{season}`. */
export interface ScheduleBasic {
  GameID: number;
  GlobalGameID: number;
  Season: number;
  SeasonType: number;
  AwayTeamID: number;
  HomeTeamID: number;
  GlobalAwayTeamID: number;
  GlobalHomeTeamID: number;
  IsClosed: boolean;
  AwayTeam?: string | null;
  HomeTeam?: string | null;
  AwayTeamScore?: number | null;
  HomeTeamScore?: number | null;
  DateTime?: string | null;
  DateTimeUTC?: string | null;
  Day?: string | null;
  NeutralVenue?: boolean | null;
  StadiumID?: number | null;
  Status?: string | null;
  Updated?: string | null;
}

/** Trimmed score record returned by `/ScoresBasic/{date}`. */
export interface ScoreBasic {
  GameID: number;
  GlobalGameID: number;
  Season: number;
  SeasonType: number;
  AwayTeamID: number;
  HomeTeamID: number;
  GlobalAwayTeamID: number;
  GlobalHomeTeamID: number;
  IsClosed: boolean;
  AwayTeam?: string | null;
  HomeTeam?: string | null;
  AwayTeamScore?: number | null;
  HomeTeamScore?: number | null;
  AwayTeamScore2?: number | null;
  HomeTeamScore2?: number | null;
  DateTime?: string | null;
  DateTimeUTC?: string | null;
  GameEndDateTime?: string | null;
  Day?: string | null;
  NeutralVenue?: boolean | null;
  StadiumID?: number | null;
  Status?: string | null;
  SeriesInfo?: Series | null;
  Updated?: string | null;
}

/** Stadium record returned by `/Stadiums`. */
export interface Stadium {
  StadiumID: number;
  Active: boolean;
  Name?: string | null;
  City?: string | null;
  State?: string | null;
  Country?: string | null;
  Zip?: string | null;
  Address?: string | null;
  Capacity?: number | null;
  GeoLat?: number | null;
  GeoLong?: number | null;
}

/** Standing record returned by `/Standings/{season}`. */
export interface Standing {
  TeamID: number;
  Season: number;
  SeasonType: number;
  Key?: string | null;
  City?: string | null;
  Name?: string | null;
  Conference?: string | null;
  Division?: string | null;
  Wins?: number | null;
  Losses?: number | null;
  Percentage?: number | null;
  ConferenceWins?: number | null;
  ConferenceLosses?: number | null;
  DivisionWins?: number | null;
  DivisionLosses?: number | null;
  HomeWins?: number | null;
  HomeLosses?: number | null;
  AwayWins?: number | null;
  AwayLosses?: number | null;
  LastTenWins?: number | null;
  LastTenLosses?: number | null;
  GamesBack?: number | null;
  Streak?: number | null;
  StreakDescription?: string | null;
  ConferenceRank?: number | null;
  DivisionRank?: number | null;
  GlobalTeamID?: number | null;
  PointsPerGameFor?: number | null;
  PointsPerGameAgainst?: number | null;
}

/** Per-game team statistics line. */
export interface TeamGame {
  StatID: number;
  IsClosed: boolean;
  IsGameOver: boolean;
  GameID?: number | null;
  GlobalGameID?: number | null;
  TeamID?: number | null;
  GlobalTeamID?: number | null;
  OpponentID?: number | null;
  GlobalOpponentID?: number | null;
  Season?: number | null;
  SeasonType?: number | null;
  DateTime?: string | null;
  Day?: string | null;
  HomeOrAway?: string | null;
  Team?: string | null;
  Opponent?: string | null;
  Name?: string | null;
  Minutes?: number | null;
  Points?: number | null;
  Assists?: number | null;
  Rebounds?: number | null;
  Steals?: number | null;
  BlockedShots?: number | null;
  Turnovers?: number | null;
  PersonalFouls?: number | null;
  PlusMinus?: number | null;
  Possessions?: number | null;
  FantasyPoints?: number | null;
  Updated?: string | null;
  readonly [key: string]: unknown;
}

/** Opponent side of a season statistics line. */
export interface OpponentSeason {
  StatID: number;
  IsClosed: boolean;
  TeamID?: number | null;
  GlobalTeamID?: number | null;
  Season?: number | null;
  SeasonType?: number | null;
  Team?: string | null;
  Name?: string | null;
  Minutes?: number | null;
  Points?: number | null;
  Assists?: number | null;
  Rebounds?: number | null;
  Updated?: string | null;
  readonly [key: string]: unknown;
}

/** Season team statistics line returned by `/TeamSeasonStats/{season}`. */
export interface TeamSeason {
  StatID: number;
  IsClosed: boolean;
  TeamID?: number | null;
  GlobalTeamID?: number | null;
  Season?: number | null;
  SeasonType?: number | null;
  Team?: string | null;
  Name?: string | null;
  Minutes?: number | null;
  Points?: number | null;
  Assists?: number | null;
  Rebounds?: number | null;
  Steals?: number | null;
  BlockedShots?: number | null;
  Turnovers?: number | null;
  PersonalFouls?: number | null;
  PlusMinus?: number | null;
  Possessions?: number | null;
  FantasyPoints?: number | null;
  Updated?: string | null;
  OpponentStat?: OpponentSeason | null;
  readonly [key: string]: unknown;
}

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/nba/scores";
const DEFAULT_FORMAT: Format = "JSON";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the NBA v3 Scores API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SUBSCRIPTION_KEY });
 * const teams = await client.teamsActive();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiKeyQuery: string | undefined;
  private readonly format: Format;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiKeyQuery = options.apiKeyQuery;
    this.format = options.format ?? DEFAULT_FORMAT;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    params: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = fillPath(pathTemplate, params);
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /{format}/AllTeams` — every team, active or not. */
  async teamsAll(params: FormatParams = {}, options: RequestOptions = {}): Promise<Team[]> {
    return this.get<Team[]>("/{format}/AllTeams", { format: this.fmt(params.format) }, options);
  }

  /** `GET /{format}/AreAnyGamesInProgress` — whether a game is being played right now. */
  async areGamesInProgress(params: FormatParams = {}, options: RequestOptions = {}): Promise<boolean> {
    return this.get<boolean>(
      "/{format}/AreAnyGamesInProgress",
      { format: this.fmt(params.format) },
      options
    );
  }

  /** `GET /{format}/CurrentSeason` — the current season descriptor. */
  async currentSeason(params: FormatParams = {}, options: RequestOptions = {}): Promise<Season> {
    return this.get<Season>("/{format}/CurrentSeason", { format: this.fmt(params.format) }, options);
  }

  /** `GET /{format}/DepthCharts` — depth charts of every team. */
  async depthCharts(params: FormatParams = {}, options: RequestOptions = {}): Promise<TeamDepthChart[]> {
    return this.get<TeamDepthChart[]>("/{format}/DepthCharts", { format: this.fmt(params.format) }, options);
  }

  /** `GET /{format}/FreeAgents` — details of every free agent. */
  async freeAgents(params: FormatParams = {}, options: RequestOptions = {}): Promise<Player[]> {
    return this.get<Player[]>("/{format}/FreeAgents", { format: this.fmt(params.format) }, options);
  }

  /** `GET /{format}/Games/{season}` — full schedule of a season. */
  async schedules(params: SeasonParams, options: RequestOptions = {}): Promise<Game[]> {
    return this.get<Game[]>(
      "/{format}/Games/{season}",
      { format: this.fmt(params.format), season: params.season },
      options
    );
  }

  /** `GET /{format}/GamesByDate/{date}` — games played on a given date. */
  async gamesByDate(params: DateParams, options: RequestOptions = {}): Promise<Game[]> {
    return this.get<Game[]>(
      "/{format}/GamesByDate/{date}",
      { format: this.fmt(params.format), date: params.date },
      options
    );
  }

  /** `GET /{format}/News` — latest league news. */
  async news(params: FormatParams = {}, options: RequestOptions = {}): Promise<News[]> {
    return this.get<News[]>("/{format}/News", { format: this.fmt(params.format) }, options);
  }

  /** `GET /{format}/NewsByDate/{date}` — news published on a given date. */
  async newsByDate(params: DateParams, options: RequestOptions = {}): Promise<News[]> {
    return this.get<News[]>(
      "/{format}/NewsByDate/{date}",
      { format: this.fmt(params.format), date: params.date },
      options
    );
  }

  /** `GET /{format}/NewsByPlayerID/{playerid}` — news mentioning a player. */
  async newsByPlayer(params: PlayerIdParams, options: RequestOptions = {}): Promise<News[]> {
    return this.get<News[]>(
      "/{format}/NewsByPlayerID/{playerid}",
      { format: this.fmt(params.format), playerid: params.playerid },
      options
    );
  }

  /** `GET /{format}/Player/{playerid}` — details of a single player. */
  async playerDetailsByPlayer(params: PlayerIdParams, options: RequestOptions = {}): Promise<Player> {
    return this.get<Player>(
      "/{format}/Player/{playerid}",
      { format: this.fmt(params.format), playerid: params.playerid },
      options
    );
  }

  /** `GET /{format}/Players` — details of every active player. */
  async playersActive(params: FormatParams = {}, options: RequestOptions = {}): Promise<Player[]> {
    return this.get<Player[]>("/{format}/Players", { format: this.fmt(params.format) }, options);
  }

  /** `GET /{format}/Players/{team}` — active players of one team. */
  async playersByTeam(params: TeamParams, options: RequestOptions = {}): Promise<Player[]> {
    return this.get<Player[]>(
      "/{format}/Players/{team}",
      { format: this.fmt(params.format), team: params.team },
      options
    );
  }

  /** `GET /{format}/PlayersBasic/{team}` — trimmed active players of one team. */
  async playersByTeamBasic(params: TeamParams, options: RequestOptions = {}): Promise<PlayerBasic[]> {
    return this.get<PlayerBasic[]>(
      "/{format}/PlayersBasic/{team}",
      { format: this.fmt(params.format), team: params.team },
      options
    );
  }

  /** `GET /{format}/Referees` — full list of NBA referees. */
  async referees(params: FormatParams = {}, options: RequestOptions = {}): Promise<Referee[]> {
    return this.get<Referee[]>("/{format}/Referees", { format: this.fmt(params.format) }, options);
  }

  /** `GET /{format}/SchedulesBasic/{season}` — trimmed schedule of a season. */
  async schedulesBasic(params: SeasonParams, options: RequestOptions = {}): Promise<ScheduleBasic[]> {
    return this.get<ScheduleBasic[]>(
      "/{format}/SchedulesBasic/{season}",
      { format: this.fmt(params.format), season: params.season },
      options
    );
  }

  /** `GET /{format}/ScoresBasic/{date}` — trimmed scores of a date. */
  async gamesByDateBasic(params: DateParams, options: RequestOptions = {}): Promise<ScoreBasic[]> {
    return this.get<ScoreBasic[]>(
      "/{format}/ScoresBasic/{date}",
      { format: this.fmt(params.format), date: params.date },
      options
    );
  }

  /** `GET /{format}/Stadiums` — every arena. */
  async stadiums(params: FormatParams = {}, options: RequestOptions = {}): Promise<Stadium[]> {
    return this.get<Stadium[]>("/{format}/Stadiums", { format: this.fmt(params.format) }, options);
  }

  /** `GET /{format}/Standings/{season}` — standings of a season. */
  async standings(params: SeasonParams, options: RequestOptions = {}): Promise<Standing[]> {
    return this.get<Standing[]>(
      "/{format}/Standings/{season}",
      { format: this.fmt(params.format), season: params.season },
      options
    );
  }

  /** `GET /{format}/TeamGameStatsByDate/{date}` — team box scores of a date. */
  async teamGameStatsByDate(params: DateParams, options: RequestOptions = {}): Promise<TeamGame[]> {
    return this.get<TeamGame[]>(
      "/{format}/TeamGameStatsByDate/{date}",
      { format: this.fmt(params.format), date: params.date },
      options
    );
  }

  /** `GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}` — game log. */
  async teamGameLogsBySeason(params: TeamGameLogsParams, options: RequestOptions = {}): Promise<TeamGame[]> {
    return this.get<TeamGame[]>(
      "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
      {
        format: this.fmt(params.format),
        season: params.season,
        teamid: params.teamid,
        numberofgames: params.numberofgames,
      },
      options
    );
  }

  /** `GET /{format}/TeamSeasonStats/{season}` — team season statistics. */
  async teamSeasonStats(params: SeasonParams, options: RequestOptions = {}): Promise<TeamSeason[]> {
    return this.get<TeamSeason[]>(
      "/{format}/TeamSeasonStats/{season}",
      { format: this.fmt(params.format), season: params.season },
      options
    );
  }

  /** `GET /{format}/teams` — active teams only. */
  async teamsActive(params: FormatParams = {}, options: RequestOptions = {}): Promise<Team[]> {
    return this.get<Team[]>("/{format}/teams", { format: this.fmt(params.format) }, options);
  }

  private fmt(format: Format | undefined): string {
    return format ?? this.format;
  }

  private async get<T>(
    pathTemplate: string,
    params: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    return this.request<T>("GET", pathTemplate, params, options);
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    params: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    const query: Record<string, QueryValue> = { key: this.apiKeyQuery };
    const url = this.buildUrl(pathTemplate, params, query);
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
        if (this.apiKey !== undefined && this.apiKey !== "") {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
