/**
 * Zero-dependency TypeScript SDK for the SportsDataIO NFL v3 Stats API.
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 * Every caller-controlled path segment, query entry and header is validated
 * before it reaches the wire (see {@link ./security}).
 */
import {
  assertSafeHeader,
  assertSafePathValue,
  assertSafeQueryEntry,
  normalizeBaseUrl,
  normalizeRelativePath,
  redactText,
  redactValue,
} from "./security";

/** Loose JSON object shape used for free-form SportsDataIO payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Path parameters accepted by every NFL v3 Stats operation. */
export interface PathParams {
  [name: string]: string | number;
}

/** Configuration for {@link NflStatsClient}. */
export interface NflStatsClientConfig {
  baseUrl?: string;
  apiKey?: string;
  apiKeyHeader?: string;
  apiKeyQueryParam?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class NflStatsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "NflStatsApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default base URL of the NFL v3 Stats API. */
export const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/nfl/stats";

/** Header used for the `apiKeyHeader` security scheme in the OpenAPI spec. */
export const DEFAULT_API_KEY_HEADER = "Ocp-Apim-Subscription-Key";

/** Query parameter used for the `apiKeyQuery` security scheme in the OpenAPI spec. */
export const DEFAULT_API_KEY_QUERY_PARAM = "key";

/** Response format accepted by the `{format}` path parameter. */
export type ResponseFormat = "JSON" | "XML";

/** Player subcategory accepted by the box score delta endpoint. */
export type PlayersToInclude = "all" | "fantasy" | "idp";

/** Position filter accepted by the league leaders endpoints. */
export type LeaderPosition =
  | "ALL"
  | "OFFENSE"
  | "QB"
  | "RB"
  | "WR"
  | "TE"
  | "DEFENSE"
  | "DL"
  | "LB"
  | "DB"
  | "K";

/** Sort column accepted by the league leaders endpoints. */
export type LeaderColumn =
  | "FantasyPoints"
  | "PassingYards"
  | "RushingYards"
  | "Receptions"
  | "Sacks"
  | "Interceptions"
  | "Touchdowns";

/** Timeframe filter accepted by `/{format}/Timeframes/{type}`. */
export type TimeframeType = "current" | "upcoming" | "completed" | "recent" | "all";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Fills `{name}` placeholders in an OpenAPI path template. */
export function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    const text = String(value);
    assertSafePathValue(name, text);
    return encodeURIComponent(text);
  });
}

/** Every (method, path) pair exposed by this SDK, in OpenAPI order. */
export const SDK_ENDPOINTS = [
  { method: "GET", path: "/{format}/ActiveBoxScores", operationId: "LegacyBoxScoresActive" },
  { method: "GET", path: "/{format}/AllTeams", operationId: "TeamsAll" },
  { method: "GET", path: "/{format}/AreAnyGamesInProgress", operationId: "AreGamesInProgress" },
  { method: "GET", path: "/{format}/BoxScore/{season}/{week}/{hometeam}", operationId: "LegacyBoxScore" },
  { method: "GET", path: "/{format}/BoxScoreByScoreIDV3/{scoreid}", operationId: "BoxScoreByScoreidV" },
  { method: "GET", path: "/{format}/BoxScoreV3/{season}/{week}/{hometeam}", operationId: "BoxScoreV" },
  { method: "GET", path: "/{format}/BoxScores/{season}/{week}", operationId: "LegacyBoxScores" },
  { method: "GET", path: "/{format}/BoxScoresDelta/{season}/{week}/{minutes}", operationId: "LegacyBoxScoresDelta" },
  {
    method: "GET",
    path: "/{format}/BoxScoresDeltaV3/{season}/{week}/{playerstoinclude}/{minutes}",
    operationId: "BoxScoresDeltaV",
  },
  { method: "GET", path: "/{format}/Byes/{season}", operationId: "ByeWeeks" },
  { method: "GET", path: "/{format}/CurrentSeason", operationId: "SeasonCurrent" },
  { method: "GET", path: "/{format}/CurrentWeek", operationId: "WeekCurrent" },
  { method: "GET", path: "/{format}/DailyFantasyPlayers/{date}", operationId: "DailyFantasyPlayers" },
  { method: "GET", path: "/{format}/DailyFantasyPoints/{date}", operationId: "DailyFantasyScoring" },
  { method: "GET", path: "/{format}/DfsSlatesByDate/{date}", operationId: "DfsSlatesByDate" },
  { method: "GET", path: "/{format}/DfsSlatesByWeek/{season}/{week}", operationId: "DfsSlatesByWeek" },
  { method: "GET", path: "/{format}/FantasyDefenseByGame/{season}/{week}", operationId: "FantasyDefenseGameStats" },
  {
    method: "GET",
    path: "/{format}/FantasyDefenseByGameByTeam/{season}/{week}/{team}",
    operationId: "FantasyDefenseGameStatsByTeam",
  },
  { method: "GET", path: "/{format}/FantasyDefenseBySeason/{season}", operationId: "FantasyDefenseSeasonStats" },
  {
    method: "GET",
    path: "/{format}/FantasyDefenseBySeasonByTeam/{season}/{team}",
    operationId: "FantasyDefenseSeasonStatsByTeam",
  },
  { method: "GET", path: "/{format}/FantasyPlayers", operationId: "FantasyPlayersWithAdp" },
  { method: "GET", path: "/{format}/FantasyPlayersIDP", operationId: "IdpFantasyPlayersWithAdp" },
  { method: "GET", path: "/{format}/FinalBoxScores", operationId: "LegacyBoxScoresFinal" },
  { method: "GET", path: "/{format}/FreeAgents", operationId: "PlayerDetailsByFreeAgents" },
  {
    method: "GET",
    path: "/{format}/GameLeagueLeaders/{season}/{week}/{position}/{column}",
    operationId: "LeagueLeadersByWeek",
  },
  {
    method: "GET",
    path: "/{format}/GameStats/{season}",
    operationId: "GameStatsBySeasonDeprecatedUseTeamGameStatsInstead",
  },
  {
    method: "GET",
    path: "/{format}/GameStatsByWeek/{season}/{week}",
    operationId: "GameStatsByWeekDeprecatedUseTeamGameStatsInstead",
  },
  { method: "GET", path: "/{format}/Injuries/{season}/{week}", operationId: "Injuries" },
  { method: "GET", path: "/{format}/Injuries/{season}/{week}/{team}", operationId: "InjuriesByTeam" },
  { method: "GET", path: "/{format}/LastCompletedSeason", operationId: "SeasonLastCompleted" },
  { method: "GET", path: "/{format}/LastCompletedWeek", operationId: "WeekLastCompleted" },
  { method: "GET", path: "/{format}/LiveBoxScores", operationId: "LegacyBoxScoresLive" },
  { method: "GET", path: "/{format}/News", operationId: "News" },
  { method: "GET", path: "/{format}/NewsByDate/{date}", operationId: "NewsByDate" },
  { method: "GET", path: "/{format}/NewsByPlayerID/{playerid}", operationId: "NewsByPlayer" },
  { method: "GET", path: "/{format}/NewsByTeam/{team}", operationId: "NewsByTeam" },
  { method: "GET", path: "/{format}/Player/{playerid}", operationId: "PlayerDetailsByPlayer" },
  {
    method: "GET",
    path: "/{format}/PlayerGameRedZoneInsideFiveStats/{season}/{week}",
    operationId: "PlayerGameRedZoneStatsInsideFive",
  },
  {
    method: "GET",
    path: "/{format}/PlayerGameRedZoneInsideTenStats/{season}/{week}",
    operationId: "PlayerGameRedZoneStatsInsideTen",
  },
  {
    method: "GET",
    path: "/{format}/PlayerGameRedZoneStats/{season}/{week}",
    operationId: "PlayerGameRedZoneStats",
  },
  {
    method: "GET",
    path: "/{format}/PlayerGameStatsByPlayerID/{season}/{week}/{playerid}",
    operationId: "PlayerGameStatsByPlayer",
  },
  {
    method: "GET",
    path: "/{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}",
    operationId: "PlayerGameLogsBySeason",
  },
  {
    method: "GET",
    path: "/{format}/PlayerGameStatsByTeam/{season}/{week}/{team}",
    operationId: "PlayerGameStatsByTeam",
  },
  {
    method: "GET",
    path: "/{format}/PlayerGameStatsByWeek/{season}/{week}",
    operationId: "PlayerGameStatsByWeek",
  },
  {
    method: "GET",
    path: "/{format}/PlayerGameStatsByWeekDelta/{season}/{week}/{minutes}",
    operationId: "PlayerGameStatsByWeekDelta",
  },
  { method: "GET", path: "/{format}/PlayerGameStatsDelta/{minutes}", operationId: "PlayerGameStatsDelta" },
  {
    method: "GET",
    path: "/{format}/PlayerOwnership/{season}/{week}",
    operationId: "FantasyPlayerOwnershipPercentagesSeasonLong",
  },
  {
    method: "GET",
    path: "/{format}/PlayerSeasonRedZoneInsideFiveStats/{season}",
    operationId: "PlayerSeasonRedZoneStatsInsideFive",
  },
  {
    method: "GET",
    path: "/{format}/PlayerSeasonRedZoneInsideTenStats/{season}",
    operationId: "PlayerSeasonRedZoneStatsInsideTen",
  },
  {
    method: "GET",
    path: "/{format}/PlayerSeasonRedZoneStats/{season}",
    operationId: "PlayerSeasonRedZoneStats",
  },
  { method: "GET", path: "/{format}/PlayerSeasonStats/{season}", operationId: "PlayerSeasonStats" },
  {
    method: "GET",
    path: "/{format}/PlayerSeasonStatsByPlayerID/{season}/{playerid}",
    operationId: "PlayerSeasonStatsByPlayer",
  },
  {
    method: "GET",
    path: "/{format}/PlayerSeasonStatsByTeam/{season}/{team}",
    operationId: "PlayerSeasonStatsByTeam",
  },
  {
    method: "GET",
    path: "/{format}/PlayerSeasonThirdDownStats/{season}",
    operationId: "PlayerSeasonThirdDownStats",
  },
  { method: "GET", path: "/{format}/Players", operationId: "PlayerDetailsByAvailable" },
  { method: "GET", path: "/{format}/Players/{team}", operationId: "PlayerDetailsByTeam" },
  { method: "GET", path: "/{format}/ProBowlers/{season}", operationId: "ProBowlers" },
  {
    method: "GET",
    path: "/{format}/RecentlyUpdatedBoxScores/{minutes}",
    operationId: "LegacyBoxScoresDeltaCurrentWeek",
  },
  { method: "GET", path: "/{format}/Rookies/{season}", operationId: "PlayerDetailsByRookieDraftYear" },
  { method: "GET", path: "/{format}/Schedules/{season}", operationId: "Schedule" },
  { method: "GET", path: "/{format}/Scores/{season}", operationId: "ScoresBySeason" },
  { method: "GET", path: "/{format}/ScoresByDate/{date}", operationId: "ScoresByDate" },
  { method: "GET", path: "/{format}/ScoresByWeek/{season}/{week}", operationId: "ScoresByWeek" },
  {
    method: "GET",
    path: "/{format}/SeasonLeagueLeaders/{season}/{position}/{column}",
    operationId: "LeagueLeadersBySeason",
  },
  {
    method: "GET",
    path: "/{format}/SimulatedBoxScoresV3/{numberofplays}",
    operationId: "BoxScoresVSimulation",
  },
  {
    method: "GET",
    path: "/{format}/SimulatedScores/{numberofplays}",
    operationId: "ScoresByWeekSimulation",
  },
  { method: "GET", path: "/{format}/Stadiums", operationId: "Stadiums" },
  { method: "GET", path: "/{format}/Standings/{season}", operationId: "Standings" },
  { method: "GET", path: "/{format}/TeamGameStats/{season}/{week}", operationId: "TeamGameStats" },
  {
    method: "GET",
    path: "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
    operationId: "TeamGameLogsBySeason",
  },
  { method: "GET", path: "/{format}/TeamSeasonStats/{season}", operationId: "TeamSeasonStats" },
  { method: "GET", path: "/{format}/Teams", operationId: "TeamsActive" },
  { method: "GET", path: "/{format}/Teams/{season}", operationId: "TeamsBySeason" },
  { method: "GET", path: "/{format}/Timeframes/{type}", operationId: "Timeframes" },
  { method: "GET", path: "/{format}/UpcomingSeason", operationId: "SeasonUpcoming" },
  { method: "GET", path: "/{format}/UpcomingWeek", operationId: "WeekUpcoming" },
] as const satisfies readonly EndpointSpec[];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the SportsDataIO NFL v3 Stats API.
 *
 * All transport concerns (auth, timeouts, abort signals, retry with backoff)
 * live in one place so each endpoint method stays a one-liner.
 */
export class NflStatsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly apiKey: string | undefined;
  private readonly apiKeyHeader: string;
  private readonly apiKeyQueryParam: string;

  constructor(config: NflStatsClientConfig = {}) {
    this.baseUrl = normalizeBaseUrl(config.baseUrl ?? DEFAULT_BASE_URL);
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    for (const [name, value] of Object.entries(this.defaultHeaders)) {
      assertSafeHeader(name, String(value));
    }
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.apiKey = config.apiKey;
    this.apiKeyHeader = config.apiKeyHeader ?? DEFAULT_API_KEY_HEADER;
    this.apiKeyQueryParam = config.apiKeyQueryParam ?? DEFAULT_API_KEY_QUERY_PARAM;
    assertSafeHeader(this.apiKeyHeader, this.apiKey ?? "");
    assertSafeQueryEntry(this.apiKeyQueryParam, this.apiKey ?? "");
  }

  /** Secrets this client knows about, redacted from every error it raises. */
  private get secrets(): string[] {
    return [this.apiKey ?? "", ...Object.values(this.defaultHeaders)];
  }

  /** Resolves a filled endpoint path against the configured base URL. */
  buildUrl(path: string, query?: Record<string, string | number | undefined>): string {
    const base = new URL(this.baseUrl);
    const relative = normalizeRelativePath(path);
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    if (!url.pathname.startsWith(prefix === "" ? "/" : `${prefix}/`)) {
      throw new Error("Refusing to send a request outside the configured API path");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined) {
        const text = String(value);
        assertSafeQueryEntry(key, text);
        url.searchParams.set(key, text);
      }
    }
    return url.toString();
  }

  private async request<T>(pathTemplate: string, params: PathParams, options?: RequestOptions): Promise<T> {
    const path = fillPath(pathTemplate, params);
    const query: Record<string, string> = {};
    if (this.apiKey !== undefined) {
      query[this.apiKeyQueryParam] = this.apiKey;
    }
    const url = this.buildUrl(path, query);
    const extraHeaders = options?.headers ?? {};
    for (const [name, value] of Object.entries(extraHeaders)) {
      assertSafeHeader(name, String(value));
    }
    const secrets = [...this.secrets, ...Object.values(extraHeaders)];
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (this.apiKey !== undefined) {
          headers.set(this.apiKeyHeader, this.apiKey);
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "GET",
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new NflStatsApiError(
          redactText(`HTTP ${response.status} for GET ${path}`, secrets),
          response.status,
          redactValue(parsed, secrets)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof NflStatsApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  activeBoxScores<T = JsonObject[]>(format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/ActiveBoxScores", { format }, options);
  }

  allTeams<T = JsonObject[]>(format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/AllTeams", { format }, options);
  }

  areGamesInProgress<T = boolean>(format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/AreAnyGamesInProgress", { format }, options);
  }

  boxScore<T = JsonObject>(
    season: string,
    week: string,
    homeTeam: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "/{format}/BoxScore/{season}/{week}/{hometeam}",
      { format, season, week, hometeam: homeTeam },
      options
    );
  }

  boxScoreByScoreId<T = JsonObject>(
    scoreId: string | number,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/BoxScoreByScoreIDV3/{scoreid}", { format, scoreid: scoreId }, options);
  }

  boxScoreV3<T = JsonObject>(
    season: string,
    week: string,
    homeTeam: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "/{format}/BoxScoreV3/{season}/{week}/{hometeam}",
      { format, season, week, hometeam: homeTeam },
      options
    );
  }

  boxScores<T = JsonObject[]>(
    season: string,
    week: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/BoxScores/{season}/{week}", { format, season, week }, options);
  }

  boxScoresDelta<T = JsonObject[]>(
    season: string,
    week: string,
    minutes: string | number,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "/{format}/BoxScoresDelta/{season}/{week}/{minutes}",
      { format, season, week, minutes },
      options
    );
  }

  boxScoresDeltaV3<T = JsonObject[]>(
    season: string,
    week: string,
    playersToInclude: PlayersToInclude,
    minutes: string | number,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "/{format}/BoxScoresDeltaV3/{season}/{week}/{playerstoinclude}/{minutes}",
      { format, season, week, playerstoinclude: playersToInclude, minutes },
      options
    );
  }

  byeWeeks<T = JsonObject[]>(season: string, format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/Byes/{season}", { format, season }, options);
  }

  currentSeason<T = number | null>(format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/CurrentSeason", { format }, options);
  }

  currentWeek<T = number | null>(format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/CurrentWeek", { format }, options);
  }

  dailyFantasyPlayers<T = JsonObject[]>(
    date: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/DailyFantasyPlayers/{date}", { format, date }, options);
  }

  dailyFantasyPoints<T = JsonObject[]>(
    date: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/DailyFantasyPoints/{date}", { format, date }, options);
  }

  dfsSlatesByDate<T = JsonObject[]>(
    date: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/DfsSlatesByDate/{date}", { format, date }, options);
  }

  dfsSlatesByWeek<T = JsonObject[]>(
    season: string,
    week: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/DfsSlatesByWeek/{season}/{week}", { format, season, week }, options);
  }

  fantasyDefenseByGame<T = JsonObject[]>(
    season: string,
    week: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/FantasyDefenseByGame/{season}/{week}", { format, season, week }, options);
  }

  fantasyDefenseByGameByTeam<T = JsonObject>(
    season: string,
    week: string,
    team: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "/{format}/FantasyDefenseByGameByTeam/{season}/{week}/{team}",
      { format, season, week, team },
      options
    );
  }

  fantasyDefenseBySeason<T = JsonObject[]>(
    season: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/FantasyDefenseBySeason/{season}", { format, season }, options);
  }

  fantasyDefenseBySeasonByTeam<T = JsonObject>(
    season: string,
    team: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "/{format}/FantasyDefenseBySeasonByTeam/{season}/{team}",
      { format, season, team },
      options
    );
  }

  fantasyPlayers<T = JsonObject[]>(format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/FantasyPlayers", { format }, options);
  }

  idpFantasyPlayers<T = JsonObject[]>(format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/FantasyPlayersIDP", { format }, options);
  }

  finalBoxScores<T = JsonObject[]>(format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/FinalBoxScores", { format }, options);
  }

  freeAgents<T = JsonObject[]>(format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/FreeAgents", { format }, options);
  }

  leagueLeadersByWeek<T = JsonObject[]>(
    season: string,
    week: string,
    position: LeaderPosition,
    column: LeaderColumn,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "/{format}/GameLeagueLeaders/{season}/{week}/{position}/{column}",
      { format, season, week, position, column },
      options
    );
  }

  gameStatsBySeason<T = JsonObject[]>(
    season: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/GameStats/{season}", { format, season }, options);
  }

  gameStatsByWeek<T = JsonObject[]>(
    season: string,
    week: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/GameStatsByWeek/{season}/{week}", { format, season, week }, options);
  }

  injuries<T = JsonObject[]>(
    season: string,
    week: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/Injuries/{season}/{week}", { format, season, week }, options);
  }

  injuriesByTeam<T = JsonObject[]>(
    season: string,
    week: string,
    team: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "/{format}/Injuries/{season}/{week}/{team}",
      { format, season, week, team },
      options
    );
  }

  lastCompletedSeason<T = number | null>(format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/LastCompletedSeason", { format }, options);
  }

  lastCompletedWeek<T = number | null>(format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/LastCompletedWeek", { format }, options);
  }

  liveBoxScores<T = JsonObject[]>(format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/LiveBoxScores", { format }, options);
  }

  news<T = JsonObject[]>(format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/News", { format }, options);
  }

  newsByDate<T = JsonObject[]>(date: string, format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/NewsByDate/{date}", { format, date }, options);
  }

  newsByPlayer<T = JsonObject[]>(
    playerId: string | number,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/NewsByPlayerID/{playerid}", { format, playerid: playerId }, options);
  }

  newsByTeam<T = JsonObject[]>(team: string, format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/NewsByTeam/{team}", { format, team }, options);
  }

  player<T = JsonObject>(
    playerId: string | number,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/Player/{playerid}", { format, playerid: playerId }, options);
  }

  playerGameRedZoneStatsInsideFive<T = JsonObject[]>(
    season: string,
    week: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "/{format}/PlayerGameRedZoneInsideFiveStats/{season}/{week}",
      { format, season, week },
      options
    );
  }

  playerGameRedZoneStatsInsideTen<T = JsonObject[]>(
    season: string,
    week: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "/{format}/PlayerGameRedZoneInsideTenStats/{season}/{week}",
      { format, season, week },
      options
    );
  }

  playerGameRedZoneStats<T = JsonObject[]>(
    season: string,
    week: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/PlayerGameRedZoneStats/{season}/{week}", { format, season, week }, options);
  }

  playerGameStatsByPlayer<T = JsonObject>(
    season: string,
    week: string,
    playerId: string | number,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "/{format}/PlayerGameStatsByPlayerID/{season}/{week}/{playerid}",
      { format, season, week, playerid: playerId },
      options
    );
  }

  playerGameLogsBySeason<T = JsonObject[]>(
    season: string,
    playerId: string | number,
    numberOfGames: string | number,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "/{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}",
      { format, season, playerid: playerId, numberofgames: numberOfGames },
      options
    );
  }

  playerGameStatsByTeam<T = JsonObject[]>(
    season: string,
    week: string,
    team: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "/{format}/PlayerGameStatsByTeam/{season}/{week}/{team}",
      { format, season, week, team },
      options
    );
  }

  playerGameStatsByWeek<T = JsonObject[]>(
    season: string,
    week: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/PlayerGameStatsByWeek/{season}/{week}", { format, season, week }, options);
  }

  playerGameStatsByWeekDelta<T = JsonObject[]>(
    season: string,
    week: string,
    minutes: string | number,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "/{format}/PlayerGameStatsByWeekDelta/{season}/{week}/{minutes}",
      { format, season, week, minutes },
      options
    );
  }

  playerGameStatsDelta<T = JsonObject[]>(
    minutes: string | number,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/PlayerGameStatsDelta/{minutes}", { format, minutes }, options);
  }

  playerOwnership<T = JsonObject[]>(
    season: string,
    week: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/PlayerOwnership/{season}/{week}", { format, season, week }, options);
  }

  playerSeasonRedZoneStatsInsideFive<T = JsonObject[]>(
    season: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/PlayerSeasonRedZoneInsideFiveStats/{season}", { format, season }, options);
  }

  playerSeasonRedZoneStatsInsideTen<T = JsonObject[]>(
    season: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/PlayerSeasonRedZoneInsideTenStats/{season}", { format, season }, options);
  }

  playerSeasonRedZoneStats<T = JsonObject[]>(
    season: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/PlayerSeasonRedZoneStats/{season}", { format, season }, options);
  }

  playerSeasonStats<T = JsonObject[]>(
    season: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/PlayerSeasonStats/{season}", { format, season }, options);
  }

  playerSeasonStatsByPlayer<T = JsonObject[]>(
    season: string,
    playerId: string | number,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "/{format}/PlayerSeasonStatsByPlayerID/{season}/{playerid}",
      { format, season, playerid: playerId },
      options
    );
  }

  playerSeasonStatsByTeam<T = JsonObject[]>(
    season: string,
    team: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/PlayerSeasonStatsByTeam/{season}/{team}", { format, season, team }, options);
  }

  playerSeasonThirdDownStats<T = JsonObject[]>(
    season: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/PlayerSeasonThirdDownStats/{season}", { format, season }, options);
  }

  players<T = JsonObject[]>(format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/Players", { format }, options);
  }

  playersByTeam<T = JsonObject[]>(
    team: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/Players/{team}", { format, team }, options);
  }

  proBowlers<T = JsonObject[]>(
    season: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/ProBowlers/{season}", { format, season }, options);
  }

  recentlyUpdatedBoxScores<T = JsonObject[]>(
    minutes: string | number,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/RecentlyUpdatedBoxScores/{minutes}", { format, minutes }, options);
  }

  rookies<T = JsonObject[]>(season: string, format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/Rookies/{season}", { format, season }, options);
  }

  schedules<T = JsonObject[]>(season: string, format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/Schedules/{season}", { format, season }, options);
  }

  scores<T = JsonObject[]>(season: string, format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/Scores/{season}", { format, season }, options);
  }

  scoresByDate<T = JsonObject[]>(date: string, format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/ScoresByDate/{date}", { format, date }, options);
  }

  scoresByWeek<T = JsonObject[]>(
    season: string,
    week: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/ScoresByWeek/{season}/{week}", { format, season, week }, options);
  }

  leagueLeadersBySeason<T = JsonObject[]>(
    season: string,
    position: LeaderPosition,
    column: LeaderColumn,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "/{format}/SeasonLeagueLeaders/{season}/{position}/{column}",
      { format, season, position, column },
      options
    );
  }

  simulatedBoxScoresV3<T = JsonObject[]>(
    numberOfPlays: string | number,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "/{format}/SimulatedBoxScoresV3/{numberofplays}",
      { format, numberofplays: numberOfPlays },
      options
    );
  }

  simulatedScores<T = JsonObject[]>(
    numberOfPlays: string | number,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "/{format}/SimulatedScores/{numberofplays}",
      { format, numberofplays: numberOfPlays },
      options
    );
  }

  stadiums<T = JsonObject[]>(format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/Stadiums", { format }, options);
  }

  standings<T = JsonObject[]>(season: string, format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/Standings/{season}", { format, season }, options);
  }

  teamGameStats<T = JsonObject[]>(
    season: string,
    week: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/TeamGameStats/{season}/{week}", { format, season, week }, options);
  }

  teamGameLogsBySeason<T = JsonObject[]>(
    season: string,
    teamId: string | number,
    numberOfGames: string | number,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(
      "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
      { format, season, teamid: teamId, numberofgames: numberOfGames },
      options
    );
  }

  teamSeasonStats<T = JsonObject[]>(
    season: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/TeamSeasonStats/{season}", { format, season }, options);
  }

  teams<T = JsonObject[]>(format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/Teams", { format }, options);
  }

  teamsBySeason<T = JsonObject[]>(
    season: string,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/Teams/{season}", { format, season }, options);
  }

  timeframes<T = JsonObject[]>(
    type: TimeframeType,
    format: ResponseFormat = "JSON",
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("/{format}/Timeframes/{type}", { format, type }, options);
  }

  upcomingSeason<T = number | null>(format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/UpcomingSeason", { format }, options);
  }

  upcomingWeek<T = number | null>(format: ResponseFormat = "JSON", options?: RequestOptions): Promise<T> {
    return this.request<T>("/{format}/UpcomingWeek", { format }, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: NflStatsClientConfig = {}): NflStatsClient {
  return new NflStatsClient(config);
}
