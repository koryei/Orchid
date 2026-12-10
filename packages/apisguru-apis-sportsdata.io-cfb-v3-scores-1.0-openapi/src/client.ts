/**
 * Zero-dependency TypeScript SDK for the SportsDataIO CFB v3 Scores API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type ResponseFormat = "JSON" | "XML";

export interface Period {
  AwayScore?: number | null;
  GameID: number;
  HomeScore?: number | null;
  Name?: string | null;
  Number: number;
  PeriodID: number;
}

export interface Stadium {
  Active: boolean;
  City?: string | null;
  Dome: boolean;
  GeoLat?: number | null;
  GeoLong?: number | null;
  Name?: string | null;
  StadiumID: number;
  State?: string | null;
}

export interface Game {
  Attendance?: number | null;
  AwayPointSpreadPayout?: number | null;
  AwayRotationNumber?: number | null;
  AwayTeam?: string | null;
  AwayTeamID: number;
  AwayTeamMoneyLine?: number | null;
  AwayTeamName?: string | null;
  AwayTeamScore?: number | null;
  Channel?: string | null;
  Created?: string | null;
  DateTime?: string | null;
  DateTimeUTC?: string | null;
  Day?: string | null;
  Distance?: number | null;
  Down?: number | null;
  GameEndDateTime?: string | null;
  GameID: number;
  GlobalAwayTeamID: number;
  GlobalGameID: number;
  GlobalHomeTeamID: number;
  HomePointSpreadPayout?: number | null;
  HomeRotationNumber?: number | null;
  HomeTeam?: string | null;
  HomeTeamID: number;
  HomeTeamMoneyLine?: number | null;
  HomeTeamName?: string | null;
  HomeTeamScore?: number | null;
  IsClosed: boolean;
  NeutralVenue?: boolean | null;
  OverPayout?: number | null;
  OverUnder?: number | null;
  Period?: string | null;
  Periods?: Period[] | null;
  PointSpread?: number | null;
  Possession?: string | null;
  Season: number;
  SeasonType: number;
  Stadium?: Stadium | null;
  StadiumID?: number | null;
  Status?: string | null;
  TimeRemainingMinutes?: number | null;
  TimeRemainingSeconds?: number | null;
  Title?: string | null;
  UnderPayout?: number | null;
  Updated?: string | null;
  Week?: number | null;
  YardLine?: number | null;
  YardLineTerritory?: string | null;
}

export interface Player {
  BirthCity?: string | null;
  BirthState?: string | null;
  Class?: string | null;
  Created?: string | null;
  FirstName?: string | null;
  GlobalTeamID?: number | null;
  Height?: number | null;
  InjuryBodyPart?: string | null;
  InjuryNotes?: string | null;
  InjuryStartDate?: string | null;
  InjuryStatus?: string | null;
  Jersey?: number | null;
  LastName?: string | null;
  PlayerID: number;
  Position?: string | null;
  PositionCategory?: string | null;
  Team?: string | null;
  TeamID?: number | null;
  Updated?: string | null;
  Weight?: number | null;
}

export interface PlayerBasic {
  BirthCity?: string | null;
  BirthState?: string | null;
  Class?: string | null;
  Created?: string | null;
  FirstName?: string | null;
  GlobalTeamID?: number | null;
  Height?: number | null;
  Jersey?: number | null;
  LastName?: string | null;
  PlayerID: number;
  Position?: string | null;
  PositionCategory?: string | null;
  Team?: string | null;
  TeamID?: number | null;
  Updated?: string | null;
  Weight?: number | null;
}

export interface ScheduleBasic {
  AwayTeam?: string | null;
  AwayTeamID: number;
  AwayTeamName?: string | null;
  AwayTeamScore?: number | null;
  Created?: string | null;
  DateTime?: string | null;
  DateTimeUTC?: string | null;
  Day?: string | null;
  GameEndDateTime?: string | null;
  GameID: number;
  GlobalAwayTeamID: number;
  GlobalGameID: number;
  GlobalHomeTeamID: number;
  HomeTeam?: string | null;
  HomeTeamID: number;
  HomeTeamName?: string | null;
  HomeTeamScore?: number | null;
  IsClosed: boolean;
  NeutralVenue?: boolean | null;
  Season: number;
  SeasonType: number;
  StadiumID?: number | null;
  Status?: string | null;
  Title?: string | null;
  Updated?: string | null;
  Week?: number | null;
}

export interface Season {
  ApiSeason?: string | null;
  ApiWeek?: number | null;
  Description?: string | null;
  EndYear: number;
  Season: number;
  StartYear: number;
}

export interface Team {
  Active: boolean;
  ApRank?: number | null;
  CoachesRank?: number | null;
  Conference?: string | null;
  ConferenceID?: number | null;
  ConferenceLosses?: number | null;
  ConferenceWins?: number | null;
  GlobalTeamID: number;
  Key?: string | null;
  Losses?: number | null;
  Name?: string | null;
  PlayoffRank?: number | null;
  RankSeason?: number | null;
  RankSeasonType?: number | null;
  RankWeek?: number | null;
  School?: string | null;
  ShortDisplayName?: string | null;
  StadiumID: number;
  TeamID: number;
  TeamLogoUrl?: string | null;
  Wins?: number | null;
}

export interface TeamBasic {
  Active: boolean;
  Conference?: string | null;
  ConferenceID?: number | null;
  GlobalTeamID: number;
  Key?: string | null;
  Name?: string | null;
  School?: string | null;
  ShortDisplayName?: string | null;
  StadiumID: number;
  TeamID: number;
  TeamLogoUrl?: string | null;
}

export interface Conference {
  ConferenceID: number;
  ConferenceName?: string | null;
  DivisionName?: string | null;
  Name?: string | null;
  Teams?: Team[] | null;
}

export interface TeamGame {
  AssistedTackles?: number | null;
  Created?: string | null;
  DateTime?: string | null;
  Day?: string | null;
  ExtraPointsAttempted?: number | null;
  ExtraPointsMade?: number | null;
  FantasyPoints?: number | null;
  FieldGoalPercentage?: number | null;
  FieldGoalsAttempted?: number | null;
  FieldGoalsLongestMade?: number | null;
  FieldGoalsMade?: number | null;
  FirstDowns?: number | null;
  FourthDownAttempts?: number | null;
  FourthDownConversions?: number | null;
  FumbleReturnTouchdowns?: number | null;
  Fumbles?: number | null;
  FumblesLost?: number | null;
  FumblesRecovered?: number | null;
  GameID?: number | null;
  Games?: number | null;
  GlobalGameID?: number | null;
  GlobalOpponentID?: number | null;
  GlobalTeamID?: number | null;
  HomeOrAway?: string | null;
  InterceptionReturnTouchdowns?: number | null;
  InterceptionReturnYards?: number | null;
  Interceptions?: number | null;
  IsGameOver: boolean;
  KickReturnLong?: number | null;
  KickReturnTouchdowns?: number | null;
  KickReturnYards?: number | null;
  KickReturnYardsPerAttempt?: number | null;
  KickReturns?: number | null;
  Name?: string | null;
  Opponent?: string | null;
  OpponentID?: number | null;
  OpponentScore?: number | null;
  PassesDefended?: number | null;
  PassingAttempts?: number | null;
  PassingCompletionPercentage?: number | null;
  PassingCompletions?: number | null;
  PassingInterceptions?: number | null;
  PassingRating?: number | null;
  PassingTouchdowns?: number | null;
  PassingYards?: number | null;
  PassingYardsPerAttempt?: number | null;
  PassingYardsPerCompletion?: number | null;
  Penalties?: number | null;
  PenaltyYards?: number | null;
  PuntAverage?: number | null;
  PuntLong?: number | null;
  PuntReturnLong?: number | null;
  PuntReturnTouchdowns?: number | null;
  PuntReturnYards?: number | null;
  PuntReturnYardsPerAttempt?: number | null;
  PuntReturns?: number | null;
  PuntYards?: number | null;
  Punts?: number | null;
  QuarterbackHurries?: number | null;
  ReceivingLong?: number | null;
  ReceivingTouchdowns?: number | null;
  ReceivingYards?: number | null;
  ReceivingYardsPerReception?: number | null;
  Receptions?: number | null;
  RushingAttempts?: number | null;
  RushingLong?: number | null;
  RushingTouchdowns?: number | null;
  RushingYards?: number | null;
  RushingYardsPerAttempt?: number | null;
  Sacks?: number | null;
  Score?: number | null;
  Season?: number | null;
  SeasonType?: number | null;
  SoloTackles?: number | null;
  StatID: number;
  TacklesForLoss?: number | null;
  Team?: string | null;
  TeamID?: number | null;
  ThirdDownAttempts?: number | null;
  ThirdDownConversions?: number | null;
  TimeOfPossessionMinutes?: number | null;
  TimeOfPossessionSeconds?: number | null;
  Updated?: string | null;
  Week?: number | null;
}

export interface TeamSeason {
  AssistedTackles?: number | null;
  ConferenceLosses?: number | null;
  ConferencePointsAgainst?: number | null;
  ConferencePointsFor?: number | null;
  ConferenceRank?: number | null;
  ConferenceWins?: number | null;
  Created?: string | null;
  DivisionRank?: number | null;
  ExtraPointsAttempted?: number | null;
  ExtraPointsMade?: number | null;
  FantasyPoints?: number | null;
  FieldGoalPercentage?: number | null;
  FieldGoalsAttempted?: number | null;
  FieldGoalsLongestMade?: number | null;
  FieldGoalsMade?: number | null;
  FirstDowns?: number | null;
  FourthDownAttempts?: number | null;
  FourthDownConversions?: number | null;
  FumbleReturnTouchdowns?: number | null;
  Fumbles?: number | null;
  FumblesLost?: number | null;
  FumblesRecovered?: number | null;
  Games?: number | null;
  GlobalTeamID?: number | null;
  HomeLosses?: number | null;
  HomeWins?: number | null;
  InterceptionReturnTouchdowns?: number | null;
  InterceptionReturnYards?: number | null;
  Interceptions?: number | null;
  KickReturnLong?: number | null;
  KickReturnTouchdowns?: number | null;
  KickReturnYards?: number | null;
  KickReturnYardsPerAttempt?: number | null;
  KickReturns?: number | null;
  Losses?: number | null;
  Name?: string | null;
  OpponentScore?: number | null;
  PassesDefended?: number | null;
  PassingAttempts?: number | null;
  PassingCompletionPercentage?: number | null;
  PassingCompletions?: number | null;
  PassingInterceptions?: number | null;
  PassingRating?: number | null;
  PassingTouchdowns?: number | null;
  PassingYards?: number | null;
  PassingYardsPerAttempt?: number | null;
  PassingYardsPerCompletion?: number | null;
  Penalties?: number | null;
  PenaltyYards?: number | null;
  PointsAgainst?: number | null;
  PointsFor?: number | null;
  PuntAverage?: number | null;
  PuntLong?: number | null;
  PuntReturnLong?: number | null;
  PuntReturnTouchdowns?: number | null;
  PuntReturnYards?: number | null;
  PuntReturnYardsPerAttempt?: number | null;
  PuntReturns?: number | null;
  PuntYards?: number | null;
  Punts?: number | null;
  QuarterbackHurries?: number | null;
  ReceivingLong?: number | null;
  ReceivingTouchdowns?: number | null;
  ReceivingYards?: number | null;
  ReceivingYardsPerReception?: number | null;
  Receptions?: number | null;
  RoadLosses?: number | null;
  RoadWins?: number | null;
  RushingAttempts?: number | null;
  RushingLong?: number | null;
  RushingTouchdowns?: number | null;
  RushingYards?: number | null;
  RushingYardsPerAttempt?: number | null;
  Sacks?: number | null;
  Score?: number | null;
  Season?: number | null;
  SeasonType?: number | null;
  SoloTackles?: number | null;
  StatID: number;
  Streak?: number | null;
  TacklesForLoss?: number | null;
  Team?: string | null;
  TeamID?: number | null;
  ThirdDownAttempts?: number | null;
  ThirdDownConversions?: number | null;
  TimeOfPossessionMinutes?: number | null;
  TimeOfPossessionSeconds?: number | null;
  Updated?: string | null;
  Wins?: number | null;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  subscriptionKey?: string;
  apiKey?: string;
  format?: ResponseFormat;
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
  { method: "GET", path: "/{format}/AreAnyGamesInProgress", operationId: "AreGamesInProgress" },
  { method: "GET", path: "/{format}/CurrentSeason", operationId: "CurrentSeason" },
  { method: "GET", path: "/{format}/CurrentSeasonDetails", operationId: "CurrentSeasonDetails" },
  { method: "GET", path: "/{format}/CurrentSeasonType", operationId: "CurrentSeasontype" },
  { method: "GET", path: "/{format}/CurrentWeek", operationId: "CurrentWeek" },
  { method: "GET", path: "/{format}/Games/{season}", operationId: "Schedules" },
  { method: "GET", path: "/{format}/GamesByDate/{date}", operationId: "GamesByDate" },
  { method: "GET", path: "/{format}/GamesByWeek/{season}/{week}", operationId: "GamesByWeek" },
  { method: "GET", path: "/{format}/InjuredPlayers", operationId: "InjuredPlayers" },
  { method: "GET", path: "/{format}/LeagueHierarchy", operationId: "ConferenceHierarchyWithTeams" },
  { method: "GET", path: "/{format}/Player/{playerid}", operationId: "PlayerDetailsByPlayer" },
  { method: "GET", path: "/{format}/Players", operationId: "PlayerDetailsByActive" },
  { method: "GET", path: "/{format}/Players/{team}", operationId: "PlayerDetailsByTeam" },
  { method: "GET", path: "/{format}/PlayersBasic/{team}", operationId: "PlayersByTeamBasic" },
  { method: "GET", path: "/{format}/SchedulesBasic/{season}", operationId: "SchedulesBasic" },
  { method: "GET", path: "/{format}/ScoresBasic/{season}/{week}", operationId: "GamesByWeekBasic" },
  { method: "GET", path: "/{format}/Stadiums", operationId: "Stadiums" },
  {
    method: "GET",
    path: "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
    operationId: "TeamGameLogsBySeason",
  },
  {
    method: "GET",
    path: "/{format}/TeamGameStatsByWeek/{season}/{week}",
    operationId: "TeamGameStatsByWeek",
  },
  { method: "GET", path: "/{format}/TeamSeasonStats/{season}", operationId: "TeamSeasonStatsStandings" },
  { method: "GET", path: "/{format}/Teams", operationId: "Teams" },
  { method: "GET", path: "/{format}/TeamsBasic", operationId: "TeamsBasic" },
];

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/cfb/scores";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodeSegment(value: string, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Path parameter "${name}" is required`);
  }
  if (value === "." || value === ".." || /[\/\\]/.test(value)) {
    throw new Error(`Invalid path parameter "${name}": ${value}`);
  }
  return encodeURIComponent(value);
}

function buildUrl(baseUrl: string, path: string): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class CfbScoresClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly subscriptionKey: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly format: ResponseFormat;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.subscriptionKey = options.subscriptionKey;
    this.apiKey = options.apiKey;
    this.format = options.format ?? "JSON";
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(path: string, query: Record<string, string | undefined> = {}): Promise<T> {
    const url = new URL(buildUrl(this.baseUrl, path));
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, value);
      }
    }
    if (this.apiKey) {
      url.searchParams.set("key", this.apiKey);
    }
    const target = url.toString();
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.subscriptionKey) {
        headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.subscriptionKey));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(target, { method: "GET", headers, signal: controller.signal });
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
      }
    }
    throw lastError;
  }

  /** GET /{format}/AreAnyGamesInProgress */
  areGamesInProgress(): Promise<boolean> {
    return this.request<boolean>(`/${this.format}/AreAnyGamesInProgress`);
  }

  /** GET /{format}/CurrentSeason */
  currentSeason(): Promise<number> {
    return this.request<number>(`/${this.format}/CurrentSeason`);
  }

  /** GET /{format}/CurrentSeasonDetails */
  currentSeasonDetails(): Promise<Season> {
    return this.request<Season>(`/${this.format}/CurrentSeasonDetails`);
  }

  /** GET /{format}/CurrentSeasonType */
  currentSeasonType(): Promise<string | null> {
    return this.request<string | null>(`/${this.format}/CurrentSeasonType`);
  }

  /** GET /{format}/CurrentWeek */
  currentWeek(): Promise<number | null> {
    return this.request<number | null>(`/${this.format}/CurrentWeek`);
  }

  /** GET /{format}/Games/{season} */
  schedules(season: string): Promise<Game[]> {
    return this.request<Game[]>(`/${this.format}/Games/${encodeSegment(season, "season")}`);
  }

  /** GET /{format}/GamesByDate/{date} */
  gamesByDate(date: string): Promise<Game[]> {
    return this.request<Game[]>(`/${this.format}/GamesByDate/${encodeSegment(date, "date")}`);
  }

  /** GET /{format}/GamesByWeek/{season}/{week} */
  gamesByWeek(season: string, week: string): Promise<Game[]> {
    return this.request<Game[]>(
      `/${this.format}/GamesByWeek/${encodeSegment(season, "season")}/${encodeSegment(week, "week")}`,
    );
  }

  /** GET /{format}/InjuredPlayers */
  injuredPlayers(): Promise<Player[]> {
    return this.request<Player[]>(`/${this.format}/InjuredPlayers`);
  }

  /** GET /{format}/LeagueHierarchy */
  leagueHierarchy(): Promise<Conference[]> {
    return this.request<Conference[]>(`/${this.format}/LeagueHierarchy`);
  }

  /** GET /{format}/Player/{playerid} */
  playerDetailsByPlayer(playerid: string): Promise<Player[]> {
    return this.request<Player[]>(`/${this.format}/Player/${encodeSegment(playerid, "playerid")}`);
  }

  /** GET /{format}/Players */
  players(): Promise<Player[]> {
    return this.request<Player[]>(`/${this.format}/Players`);
  }

  /** GET /{format}/Players/{team} */
  playersByTeam(team: string): Promise<Player[]> {
    return this.request<Player[]>(`/${this.format}/Players/${encodeSegment(team, "team")}`);
  }

  /** GET /{format}/PlayersBasic/{team} */
  playersBasicByTeam(team: string): Promise<PlayerBasic[]> {
    return this.request<PlayerBasic[]>(`/${this.format}/PlayersBasic/${encodeSegment(team, "team")}`);
  }

  /** GET /{format}/SchedulesBasic/{season} */
  schedulesBasic(season: string): Promise<ScheduleBasic[]> {
    return this.request<ScheduleBasic[]>(`/${this.format}/SchedulesBasic/${encodeSegment(season, "season")}`);
  }

  /** GET /{format}/ScoresBasic/{season}/{week} */
  scoresBasic(season: string, week: string): Promise<unknown> {
    return this.request<unknown>(
      `/${this.format}/ScoresBasic/${encodeSegment(season, "season")}/${encodeSegment(week, "week")}`,
    );
  }

  /** GET /{format}/Stadiums */
  stadiums(): Promise<Stadium[]> {
    return this.request<Stadium[]>(`/${this.format}/Stadiums`);
  }

  /** GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames} */
  teamGameStatsBySeason(season: string, teamid: string, numberofgames: string): Promise<TeamGame[]> {
    return this.request<TeamGame[]>(
      `/${this.format}/TeamGameStatsBySeason/${encodeSegment(season, "season")}/${encodeSegment(
        teamid,
        "teamid",
      )}/${encodeSegment(numberofgames, "numberofgames")}`,
    );
  }

  /** GET /{format}/TeamGameStatsByWeek/{season}/{week} */
  teamGameStatsByWeek(season: string, week: string): Promise<TeamGame[]> {
    return this.request<TeamGame[]>(
      `/${this.format}/TeamGameStatsByWeek/${encodeSegment(season, "season")}/${encodeSegment(week, "week")}`,
    );
  }

  /** GET /{format}/TeamSeasonStats/{season} */
  teamSeasonStats(season: string): Promise<TeamSeason[]> {
    return this.request<TeamSeason[]>(`/${this.format}/TeamSeasonStats/${encodeSegment(season, "season")}`);
  }

  /** GET /{format}/Teams */
  teams(): Promise<Team[]> {
    return this.request<Team[]>(`/${this.format}/Teams`);
  }

  /** GET /{format}/TeamsBasic */
  teamsBasic(): Promise<TeamBasic[]> {
    return this.request<TeamBasic[]>(`/${this.format}/TeamsBasic`);
  }
}

export function createClient(options: ClientOptions = {}): CfbScoresClient {
  return new CfbScoresClient(options);
}
