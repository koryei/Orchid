/**
 * Zero-dependency TypeScript SDK for the SportsDataIO NFL v3 Scores API.
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 *
 * Every (METHOD, path) pair published by the OpenAPI document is represented
 * in SDK_ENDPOINTS and exposed as a typed client method.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Any JSON value returned by the API. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** Base shape for API models: known properties are typed, extras stay accessible. */
export interface NflEntity {
  [key: string]: unknown;
}

export interface DepthChart extends NflEntity {
  DepthChartID?: number;
  PlayerID?: number;
  Name?: string;
  Position?: string;
  PositionCategory?: string;
  DepthOrder?: number;
  TeamID?: number;
  Updated?: string;
}

export interface TeamDepthChart extends NflEntity {
  TeamID?: number;
  Offense?: DepthChart[];
  Defense?: DepthChart[];
  SpecialTeams?: DepthChart[];
}

export interface Stadium extends NflEntity {
  StadiumID?: number;
  Name?: string;
  City?: string;
  State?: string;
  Country?: string;
  Capacity?: number;
  PlayingSurface?: string;
  Type?: string;
  GeoLat?: number;
  GeoLong?: number;
}

export interface Team extends NflEntity {
  TeamID?: number;
  Key?: string;
  Name?: string;
  City?: string;
  FullName?: string;
  Conference?: string;
  Division?: string;
  ByeWeek?: number;
  HeadCoach?: string;
  OffensiveCoordinator?: string;
  DefensiveCoordinator?: string;
  SpecialTeamsCoach?: string;
  StadiumID?: number;
  StadiumDetails?: Stadium;
  GlobalTeamID?: number;
  PlayerID?: number;
  PrimaryColor?: string;
  SecondaryColor?: string;
  TertiaryColor?: string;
  QuaternaryColor?: string;
  WikipediaLogoUrl?: string;
  WikipediaWordMarkUrl?: string;
}

export interface TeamBasic extends NflEntity {
  TeamID?: number;
  Key?: string;
  Name?: string;
  City?: string;
  FullName?: string;
  Conference?: string;
  Division?: string;
  ByeWeek?: number;
  StadiumID?: number;
  GlobalTeamID?: number;
  PlayerID?: number;
}

export interface Bye extends NflEntity {
  Season?: number;
  Team?: string;
  Week?: number;
}

export interface News extends NflEntity {
  NewsID?: number;
  Title?: string;
  Content?: string;
  Url?: string;
  Source?: string;
  Author?: string;
  Updated?: string;
  TimeAgo?: string;
  Team?: string;
  PlayerID?: number;
  Categories?: string;
}

export interface ScoringDetail extends NflEntity {
  ScoringDetailID?: number;
  ScoringPlayID?: number;
  GameKey?: string;
  PlayerID?: number;
  ScoringType?: string;
  Length?: number;
  Team?: string;
  Season?: number;
  SeasonType?: number;
  Week?: number;
}

export interface PlayerSeason extends NflEntity {
  PlayerSeasonID?: number;
  PlayerID?: number;
  Season?: number;
  SeasonType?: number;
  Team?: string;
  Position?: string;
  FantasyPoints?: number;
  Touchdowns?: number;
  PassingYards?: number;
  RushingYards?: number;
  ReceivingYards?: number;
  Tackles?: number;
  Interceptions?: number;
  ScoringDetails?: ScoringDetail[];
}

export interface Player extends NflEntity {
  PlayerID?: number;
  Name?: string;
  FirstName?: string;
  LastName?: string;
  ShortName?: string;
  Position?: string;
  PositionCategory?: string;
  Team?: string;
  TeamID?: number;
  CurrentTeam?: string;
  Number?: number;
  Status?: string;
  InjuryStatus?: string;
  Experience?: number;
  College?: string;
  PhotoUrl?: string;
  Age?: number;
  Active?: boolean;
}

export interface PlayerDetail extends Player {
  LatestNews?: News[];
  PlayerSeason?: PlayerSeason;
}

export interface Game extends NflEntity {
  GameID?: number;
  ScoreID?: number;
  Season?: number;
  SeasonType?: number;
  Week?: number;
  AwayTeam?: string;
  HomeTeam?: string;
  AwayScore?: number;
  HomeScore?: number;
  TotalScore?: number;
  Date?: string;
  StadiumDetails?: Stadium;
  IsGameOver?: boolean;
}

export interface Score extends NflEntity {
  ScoreID?: number;
  GameKey?: string;
  Season?: number;
  SeasonType?: number;
  Week?: number;
  AwayTeam?: string;
  HomeTeam?: string;
  AwayScore?: number;
  HomeScore?: number;
  Quarter?: string;
  TimeRemaining?: string;
  Status?: string;
  Down?: number;
  Distance?: string;
  Possession?: string;
  YardLine?: number;
  IsInProgress?: boolean;
  IsOver?: boolean;
  IsOvertime?: boolean;
  HasStarted?: boolean;
  Date?: string;
  DateTime?: string;
  StadiumDetails?: Stadium;
}

export interface ScoreBasic extends NflEntity {
  ScoreID?: number;
  GameID?: number;
  GameKey?: string;
  Season?: number;
  SeasonType?: number;
  Week?: number;
  AwayTeam?: string;
  HomeTeam?: string;
  AwayScore?: number;
  HomeScore?: number;
  Quarter?: string;
  TimeRemaining?: string;
  Status?: string;
}

export interface Schedule extends NflEntity {
  ScoreID?: number;
  GameKey?: string;
  Season?: number;
  SeasonType?: number;
  Week?: number;
  AwayTeam?: string;
  HomeTeam?: string;
  Date?: string;
  DateTime?: string;
  Status?: string;
  OverUnder?: number;
  PointSpread?: number;
  StadiumDetails?: Stadium;
}

export interface ScheduleBasic extends NflEntity {
  GameID?: number;
  ScoreID?: number;
  GameKey?: string;
  Season?: number;
  SeasonType?: number;
  Week?: number;
  AwayTeam?: string;
  HomeTeam?: string;
  Date?: string;
  DateTime?: string;
  DateTimeUTC?: string;
  Status?: string;
  Closed?: boolean;
  Canceled?: boolean;
}

export interface Standing extends NflEntity {
  Team?: string;
  TeamID?: number;
  Name?: string;
  Conference?: string;
  Division?: string;
  Wins?: number;
  Losses?: number;
  Ties?: number;
  Percentage?: number;
  PointsFor?: number;
  PointsAgainst?: number;
  NetPoints?: number;
  DivisionRank?: number;
  ConferenceRank?: number;
  Season?: number;
  SeasonType?: number;
}

export interface TeamGame extends NflEntity {
  TeamGameID?: number;
  ScoreID?: number;
  Team?: string;
  Opponent?: string;
  Season?: number;
  SeasonType?: number;
  Week?: number;
  Date?: string;
  HomeOrAway?: string;
  Score?: number;
  OpponentScore?: number;
  TotalScore?: number;
  OffensivePlays?: number;
  OffensiveYards?: number;
  Touchdowns?: number;
}

export interface TeamSeason extends NflEntity {
  TeamSeasonID?: number;
  TeamStatID?: number;
  Team?: string;
  Season?: number;
  SeasonType?: number;
  Score?: number;
  OpponentScore?: number;
  Touchdowns?: number;
  OffensivePlays?: number;
  OffensiveYards?: number;
}

export interface Timeframe extends NflEntity {
  Name?: string;
  ShortName?: string;
  Season?: number;
  SeasonType?: number;
  Week?: number;
  StartDate?: string;
  EndDate?: string;
  HasStarted?: boolean;
  HasEnded?: boolean;
  HasGames?: boolean;
  ApiSeason?: string;
  ApiWeek?: string;
}

export interface Referee extends NflEntity {
  RefereeID?: number;
  Name?: string;
  Number?: number;
  Position?: string;
  College?: string;
  Experience?: number;
}

/** Response format accepted by every endpoint. */
export type Format = "JSON" | "XML";

/** Timeframe filter accepted by the Timeframes endpoint. */
export type TimeframeType = "current" | "upcoming" | "completed" | "recent" | "all";

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiKey?: string;
  apiKeyInQuery?: boolean;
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

const ENDPOINTS = {
  allTeams: { method: "GET", path: "/{format}/AllTeams", operationId: "TeamsAll" },
  gamesInProgress: { method: "GET", path: "/{format}/AreAnyGamesInProgress", operationId: "AreGamesInProgress" },
  byeWeeks: { method: "GET", path: "/{format}/Byes/{season}", operationId: "ByeWeeks" },
  currentSeason: { method: "GET", path: "/{format}/CurrentSeason", operationId: "SeasonCurrent" },
  currentWeek: { method: "GET", path: "/{format}/CurrentWeek", operationId: "WeekCurrent" },
  depthCharts: { method: "GET", path: "/{format}/DepthCharts", operationId: "DepthCharts" },
  freeAgents: { method: "GET", path: "/{format}/FreeAgents", operationId: "PlayerDetailsByFreeAgents" },
  gameStatsBySeason: {
    method: "GET",
    path: "/{format}/GameStats/{season}",
    operationId: "GameStatsBySeasonDeprecatedUseTeamGameStatsInstead",
  },
  gameStatsByWeek: {
    method: "GET",
    path: "/{format}/GameStatsByWeek/{season}/{week}",
    operationId: "GameStatsByWeekDeprecatedUseTeamGameStatsInstead",
  },
  lastCompletedSeason: { method: "GET", path: "/{format}/LastCompletedSeason", operationId: "SeasonLastCompleted" },
  lastCompletedWeek: { method: "GET", path: "/{format}/LastCompletedWeek", operationId: "WeekLastCompleted" },
  news: { method: "GET", path: "/{format}/News", operationId: "News" },
  newsByDate: { method: "GET", path: "/{format}/NewsByDate/{date}", operationId: "NewsByDate" },
  newsByPlayer: { method: "GET", path: "/{format}/NewsByPlayerID/{playerid}", operationId: "NewsByPlayer" },
  newsByTeam: { method: "GET", path: "/{format}/NewsByTeam/{team}", operationId: "NewsByTeam" },
  ping: { method: "GET", path: "/{format}/Ping/{seconds}", operationId: "XPing" },
  playerDetails: { method: "GET", path: "/{format}/Player/{playerid}", operationId: "PlayerDetailsByPlayer" },
  players: { method: "GET", path: "/{format}/Players", operationId: "PlayerDetailsByAvailable" },
  playersByTeam: { method: "GET", path: "/{format}/Players/{team}", operationId: "PlayerDetailsByTeam" },
  playersBasicByTeam: { method: "GET", path: "/{format}/PlayersBasic/{team}", operationId: "PlayersByTeamBasic" },
  referees: { method: "GET", path: "/{format}/Referees", operationId: "Referees" },
  rookies: { method: "GET", path: "/{format}/Rookies/{season}", operationId: "PlayerDetailsByRookieDraftYear" },
  schedules: { method: "GET", path: "/{format}/Schedules/{season}", operationId: "Schedule" },
  schedulesBasic: { method: "GET", path: "/{format}/SchedulesBasic/{season}", operationId: "ScheduleBasic" },
  scoresBySeason: { method: "GET", path: "/{format}/Scores/{season}", operationId: "ScoresBySeason" },
  scoresByWeekBasic: { method: "GET", path: "/{format}/ScoresBasic/{season}/{week}", operationId: "ScoresByWeekBasic" },
  scoresByDate: { method: "GET", path: "/{format}/ScoresByDate/{date}", operationId: "ScoresByDate" },
  scoresByWeek: { method: "GET", path: "/{format}/ScoresByWeek/{season}/{week}", operationId: "ScoresByWeek" },
  simulatedScores: {
    method: "GET",
    path: "/{format}/SimulatedScores/{numberofplays}",
    operationId: "ScoresByWeekSimulation",
  },
  stadiums: { method: "GET", path: "/{format}/Stadiums", operationId: "Stadiums" },
  standings: { method: "GET", path: "/{format}/Standings/{season}", operationId: "Standings" },
  teamGameStats: { method: "GET", path: "/{format}/TeamGameStats/{season}/{week}", operationId: "TeamGameStats" },
  teamGameLogsBySeason: {
    method: "GET",
    path: "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
    operationId: "TeamGameLogsBySeason",
  },
  teamSeasonStats: { method: "GET", path: "/{format}/TeamSeasonStats/{season}", operationId: "TeamSeasonStats" },
  teamsActive: { method: "GET", path: "/{format}/Teams", operationId: "TeamsActive" },
  teamsBySeason: { method: "GET", path: "/{format}/Teams/{season}", operationId: "TeamsBySeason" },
  teamsBasic: { method: "GET", path: "/{format}/TeamsBasic", operationId: "TeamsBasic" },
  timeframes: { method: "GET", path: "/{format}/Timeframes/{type}", operationId: "Timeframes" },
  upcomingSeason: { method: "GET", path: "/{format}/UpcomingSeason", operationId: "SeasonUpcoming" },
  upcomingWeek: { method: "GET", path: "/{format}/UpcomingWeek", operationId: "WeekUpcoming" },
} as const;

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = Object.values(ENDPOINTS);

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/nfl/scores";
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

type PathParams = Record<string, string | number | undefined>;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function safeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, name: string) => {
    const raw = params[name];
    if (raw === undefined || raw === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const value = String(raw);
    if (value === "." || value === ".." || /[\/\\]/.test(value)) {
      throw new Error(`Unsafe path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

export class NflScoresClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiKeyInQuery: boolean;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiKeyInQuery = options.apiKeyInQuery ?? false;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private buildUrl(template: string, params: PathParams): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const prefix = base.origin + base.pathname.replace(/\/+$/, "");
    const url = new URL(prefix + fillPath(template, params));
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (this.apiKey && this.apiKeyInQuery) {
      url.searchParams.set("key", this.apiKey);
    }
    return url.toString();
  }

  private async request<T>(endpoint: SdkEndpoint, params: PathParams): Promise<T> {
    const url = this.buildUrl(endpoint.path, params);
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, safeHeaderValue(value));
      }
      if (this.apiKey && !this.apiKeyInQuery) {
        headers.set("Ocp-Apim-Subscription-Key", safeHeaderValue(this.apiKey));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: endpoint.method,
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        let body: unknown = null;
        if (text.length > 0) {
          try {
            body = JSON.parse(text);
          } catch {
            body = text;
          }
        }
        if (response.ok) {
          return body as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, this.maxDelayMs) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, body);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError instanceof Error ? lastError : new Error("Request failed");
  }

  /** Teams (All) - GET /{format}/AllTeams */
  teamsAll(args: { format?: Format } = {}): Promise<Team[]> {
    return this.request<Team[]>(ENDPOINTS.allTeams, { format: args.format ?? "JSON" });
  }

  /** Are Games In Progress - GET /{format}/AreAnyGamesInProgress */
  areGamesInProgress(args: { format?: Format } = {}): Promise<boolean> {
    return this.request<boolean>(ENDPOINTS.gamesInProgress, { format: args.format ?? "JSON" });
  }

  /** Bye Weeks - GET /{format}/Byes/{season} */
  byeWeeks(args: { season: string; format?: Format }): Promise<Bye[]> {
    return this.request<Bye[]>(ENDPOINTS.byeWeeks, { ...args, format: args.format ?? "JSON" });
  }

  /** Season Current - GET /{format}/CurrentSeason */
  currentSeason(args: { format?: Format } = {}): Promise<number | null> {
    return this.request<number | null>(ENDPOINTS.currentSeason, { format: args.format ?? "JSON" });
  }

  /** Week Current - GET /{format}/CurrentWeek */
  currentWeek(args: { format?: Format } = {}): Promise<number | null> {
    return this.request<number | null>(ENDPOINTS.currentWeek, { format: args.format ?? "JSON" });
  }

  /** Depth Charts - GET /{format}/DepthCharts */
  depthCharts(args: { format?: Format } = {}): Promise<TeamDepthChart[]> {
    return this.request<TeamDepthChart[]>(ENDPOINTS.depthCharts, { format: args.format ?? "JSON" });
  }

  /** Player Details by Free Agents - GET /{format}/FreeAgents */
  freeAgents(args: { format?: Format } = {}): Promise<Player[]> {
    return this.request<Player[]>(ENDPOINTS.freeAgents, { format: args.format ?? "JSON" });
  }

  /** Game Stats by Season - GET /{format}/GameStats/{season} */
  gameStatsBySeason(args: { season: string; format?: Format }): Promise<Game[]> {
    return this.request<Game[]>(ENDPOINTS.gameStatsBySeason, { ...args, format: args.format ?? "JSON" });
  }

  /** Game Stats by Week - GET /{format}/GameStatsByWeek/{season}/{week} */
  gameStatsByWeek(args: { season: string; week: string; format?: Format }): Promise<Game[]> {
    return this.request<Game[]>(ENDPOINTS.gameStatsByWeek, { ...args, format: args.format ?? "JSON" });
  }

  /** Season Last Completed - GET /{format}/LastCompletedSeason */
  lastCompletedSeason(args: { format?: Format } = {}): Promise<number | null> {
    return this.request<number | null>(ENDPOINTS.lastCompletedSeason, { format: args.format ?? "JSON" });
  }

  /** Week Last Completed - GET /{format}/LastCompletedWeek */
  lastCompletedWeek(args: { format?: Format } = {}): Promise<number | null> {
    return this.request<number | null>(ENDPOINTS.lastCompletedWeek, { format: args.format ?? "JSON" });
  }

  /** News - GET /{format}/News */
  news(args: { format?: Format } = {}): Promise<News[]> {
    return this.request<News[]>(ENDPOINTS.news, { format: args.format ?? "JSON" });
  }

  /** News by Date - GET /{format}/NewsByDate/{date} */
  newsByDate(args: { date: string; format?: Format }): Promise<News[]> {
    return this.request<News[]>(ENDPOINTS.newsByDate, { ...args, format: args.format ?? "JSON" });
  }

  /** News by Player - GET /{format}/NewsByPlayerID/{playerid} */
  newsByPlayer(args: { playerid: string; format?: Format }): Promise<News[]> {
    return this.request<News[]>(ENDPOINTS.newsByPlayer, { ...args, format: args.format ?? "JSON" });
  }

  /** News by Team - GET /{format}/NewsByTeam/{team} */
  newsByTeam(args: { team: string; format?: Format }): Promise<News[]> {
    return this.request<News[]>(ENDPOINTS.newsByTeam, { ...args, format: args.format ?? "JSON" });
  }

  /** X Ping - GET /{format}/Ping/{seconds} */
  ping(args: { seconds: string; format?: Format }): Promise<Json> {
    return this.request<Json>(ENDPOINTS.ping, { ...args, format: args.format ?? "JSON" });
  }

  /** Player Details by Player - GET /{format}/Player/{playerid} */
  playerDetails(args: { playerid: string; format?: Format }): Promise<PlayerDetail> {
    return this.request<PlayerDetail>(ENDPOINTS.playerDetails, { ...args, format: args.format ?? "JSON" });
  }

  /** Player Details by Available - GET /{format}/Players */
  players(args: { format?: Format } = {}): Promise<Player[]> {
    return this.request<Player[]>(ENDPOINTS.players, { format: args.format ?? "JSON" });
  }

  /** Player Details by Team - GET /{format}/Players/{team} */
  playersByTeam(args: { team: string; format?: Format }): Promise<PlayerDetail[]> {
    return this.request<PlayerDetail[]>(ENDPOINTS.playersByTeam, { ...args, format: args.format ?? "JSON" });
  }

  /** Players by Team (Basic) - GET /{format}/PlayersBasic/{team} */
  playersBasicByTeam(args: { team: string; format?: Format }): Promise<Json> {
    return this.request<Json>(ENDPOINTS.playersBasicByTeam, { ...args, format: args.format ?? "JSON" });
  }

  /** Referees - GET /{format}/Referees */
  referees(args: { format?: Format } = {}): Promise<Referee[]> {
    return this.request<Referee[]>(ENDPOINTS.referees, { format: args.format ?? "JSON" });
  }

  /** Player Details by Rookie Draft Year - GET /{format}/Rookies/{season} */
  rookies(args: { season: string; format?: Format }): Promise<Player[]> {
    return this.request<Player[]>(ENDPOINTS.rookies, { ...args, format: args.format ?? "JSON" });
  }

  /** Schedule - GET /{format}/Schedules/{season} */
  schedules(args: { season: string; format?: Format }): Promise<Schedule[]> {
    return this.request<Schedule[]>(ENDPOINTS.schedules, { ...args, format: args.format ?? "JSON" });
  }

  /** Schedule (Basic) - GET /{format}/SchedulesBasic/{season} */
  schedulesBasic(args: { season: string; format?: Format }): Promise<ScheduleBasic[]> {
    return this.request<ScheduleBasic[]>(ENDPOINTS.schedulesBasic, { ...args, format: args.format ?? "JSON" });
  }

  /** Scores by Season - GET /{format}/Scores/{season} */
  scoresBySeason(args: { season: string; format?: Format }): Promise<Score[]> {
    return this.request<Score[]>(ENDPOINTS.scoresBySeason, { ...args, format: args.format ?? "JSON" });
  }

  /** Scores by Week (Basic) - GET /{format}/ScoresBasic/{season}/{week} */
  scoresByWeekBasic(args: { season: string; week: string; format?: Format }): Promise<ScoreBasic[]> {
    return this.request<ScoreBasic[]>(ENDPOINTS.scoresByWeekBasic, { ...args, format: args.format ?? "JSON" });
  }

  /** Scores by Date - GET /{format}/ScoresByDate/{date} */
  scoresByDate(args: { date: string; format?: Format }): Promise<Score[]> {
    return this.request<Score[]>(ENDPOINTS.scoresByDate, { ...args, format: args.format ?? "JSON" });
  }

  /** Scores by Week - GET /{format}/ScoresByWeek/{season}/{week} */
  scoresByWeek(args: { season: string; week: string; format?: Format }): Promise<Score[]> {
    return this.request<Score[]>(ENDPOINTS.scoresByWeek, { ...args, format: args.format ?? "JSON" });
  }

  /** Scores by Week Simulation - GET /{format}/SimulatedScores/{numberofplays} */
  simulatedScores(args: { numberofplays: string; format?: Format }): Promise<Score[]> {
    return this.request<Score[]>(ENDPOINTS.simulatedScores, { ...args, format: args.format ?? "JSON" });
  }

  /** Stadiums - GET /{format}/Stadiums */
  stadiums(args: { format?: Format } = {}): Promise<Stadium[]> {
    return this.request<Stadium[]>(ENDPOINTS.stadiums, { format: args.format ?? "JSON" });
  }

  /** Standings - GET /{format}/Standings/{season} */
  standings(args: { season: string; format?: Format }): Promise<Standing[]> {
    return this.request<Standing[]>(ENDPOINTS.standings, { ...args, format: args.format ?? "JSON" });
  }

  /** Team Game Stats - GET /{format}/TeamGameStats/{season}/{week} */
  teamGameStats(args: { season: string; week: string; format?: Format }): Promise<TeamGame[]> {
    return this.request<TeamGame[]>(ENDPOINTS.teamGameStats, { ...args, format: args.format ?? "JSON" });
  }

  /** Team Game Logs By Season - GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames} */
  teamGameLogsBySeason(args: {
    season: string;
    teamid: string;
    numberofgames: string;
    format?: Format;
  }): Promise<TeamGame[]> {
    return this.request<TeamGame[]>(ENDPOINTS.teamGameLogsBySeason, { ...args, format: args.format ?? "JSON" });
  }

  /** Team Season Stats - GET /{format}/TeamSeasonStats/{season} */
  teamSeasonStats(args: { season: string; format?: Format }): Promise<TeamSeason[]> {
    return this.request<TeamSeason[]>(ENDPOINTS.teamSeasonStats, { ...args, format: args.format ?? "JSON" });
  }

  /** Teams (Active) - GET /{format}/Teams */
  teamsActive(args: { format?: Format } = {}): Promise<Team[]> {
    return this.request<Team[]>(ENDPOINTS.teamsActive, { format: args.format ?? "JSON" });
  }

  /** Teams by Season - GET /{format}/Teams/{season} */
  teamsBySeason(args: { season: string; format?: Format }): Promise<Team[]> {
    return this.request<Team[]>(ENDPOINTS.teamsBySeason, { ...args, format: args.format ?? "JSON" });
  }

  /** Teams (Basic) - GET /{format}/TeamsBasic */
  teamsBasic(args: { format?: Format } = {}): Promise<TeamBasic[]> {
    return this.request<TeamBasic[]>(ENDPOINTS.teamsBasic, { format: args.format ?? "JSON" });
  }

  /** Timeframes - GET /{format}/Timeframes/{type} */
  timeframes(args: { type: TimeframeType; format?: Format }): Promise<Timeframe[]> {
    return this.request<Timeframe[]>(ENDPOINTS.timeframes, { ...args, format: args.format ?? "JSON" });
  }

  /** Season Upcoming - GET /{format}/UpcomingSeason */
  upcomingSeason(args: { format?: Format } = {}): Promise<number | null> {
    return this.request<number | null>(ENDPOINTS.upcomingSeason, { format: args.format ?? "JSON" });
  }

  /** Week Upcoming - GET /{format}/UpcomingWeek */
  upcomingWeek(args: { format?: Format } = {}): Promise<number | null> {
    return this.request<number | null>(ENDPOINTS.upcomingWeek, { format: args.format ?? "JSON" });
  }
}

export function createClient(options: ClientOptions = {}): NflScoresClient {
  return new NflScoresClient(options);
}
