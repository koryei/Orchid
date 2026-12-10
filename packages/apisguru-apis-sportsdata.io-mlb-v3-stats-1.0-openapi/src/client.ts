/**
 * Zero-dependency TypeScript SDK for the MLB v3 Stats API
 * (`apisguru-apis-sportsdata.io-mlb-v3-stats-1.0-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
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
  { method: "GET", path: "/{format}/BoxScore/{gameid}", operationId: "BoxScore" },
  { method: "GET", path: "/{format}/BoxScores/{date}", operationId: "BoxScoresByDate" },
  { method: "GET", path: "/{format}/BoxScoresDelta/{date}/{minutes}", operationId: "BoxScoresByDateDelta" },
  { method: "GET", path: "/{format}/CurrentSeason", operationId: "CurrentSeason" },
  { method: "GET", path: "/{format}/DfsSlatesByDate/{date}", operationId: "DfsSlatesByDate" },
  { method: "GET", path: "/{format}/FreeAgents", operationId: "PlayerDetailsByFreeAgents" },
  { method: "GET", path: "/{format}/Games/{season}", operationId: "Schedules" },
  { method: "GET", path: "/{format}/GamesByDate/{date}", operationId: "GamesByDate" },
  { method: "GET", path: "/{format}/HitterVsPitcher/{hitterid}/{pitcherid}", operationId: "BatterVsPitcherStats" },
  { method: "GET", path: "/{format}/News", operationId: "News" },
  { method: "GET", path: "/{format}/NewsByDate/{date}", operationId: "NewsByDate" },
  { method: "GET", path: "/{format}/NewsByPlayerID/{playerid}", operationId: "NewsByPlayer" },
  { method: "GET", path: "/{format}/Player/{playerid}", operationId: "PlayerDetailsByPlayer" },
  { method: "GET", path: "/{format}/PlayerGameStatsByDate/{date}", operationId: "PlayerGameStatsByDate" },
  { method: "GET", path: "/{format}/PlayerGameStatsByPlayer/{date}/{playerid}", operationId: "PlayerGameStatsByPlayer" },
  { method: "GET", path: "/{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}", operationId: "PlayerGameLogsBySeason" },
  { method: "GET", path: "/{format}/PlayerSeasonAwayStats/{season}", operationId: "PlayerSeasonAwayStats" },
  { method: "GET", path: "/{format}/PlayerSeasonHomeStats/{season}", operationId: "PlayerSeasonHomeStats" },
  { method: "GET", path: "/{format}/PlayerSeasonSplitStats/{season}/{split}", operationId: "PlayerSeasonSplitStats" },
  { method: "GET", path: "/{format}/PlayerSeasonStats/{season}", operationId: "PlayerSeasonStats" },
  { method: "GET", path: "/{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}", operationId: "PlayerSeasonStatsByPlayer" },
  { method: "GET", path: "/{format}/PlayerSeasonStatsByTeam/{season}/{team}", operationId: "PlayerSeasonStatsByTeam" },
  { method: "GET", path: "/{format}/PlayerSeasonStatsSplitByTeam/{season}", operationId: "PlayerSeasonStatsSplitByTeam" },
  { method: "GET", path: "/{format}/Players", operationId: "PlayerDetailsByActive" },
  { method: "GET", path: "/{format}/Players/{team}", operationId: "PlayersByTeam" },
  { method: "GET", path: "/{format}/Stadiums", operationId: "Stadiums" },
  { method: "GET", path: "/{format}/Standings/{season}", operationId: "Standings" },
  { method: "GET", path: "/{format}/TeamGameStatsByDate/{date}", operationId: "TeamGameStatsByDate" },
  { method: "GET", path: "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}", operationId: "TeamGameLogsBySeason" },
  { method: "GET", path: "/{format}/TeamHittersVsPitcher/{gameid}/{team}", operationId: "TeamHittingVsStartingPitcher" },
  { method: "GET", path: "/{format}/TeamSeasonStats/{season}", operationId: "TeamSeasonStats" },
  { method: "GET", path: "/{format}/teams", operationId: "TeamsActive" },
];

/** Response serialisation supported by the API. */
export type Format = "JSON" | "XML";

/** Base shape of every entity returned by the API (forward compatible). */
export interface Entity {
  readonly [key: string]: unknown;
}

/** A value accepted as a path parameter. */
export type PathValue = string | number;

/** A value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** An MLB franchise. */
export interface Team extends Entity {
  readonly TeamID: number;
  readonly GlobalTeamID: number;
  readonly Active: boolean;
  readonly Name?: string;
  readonly City?: string;
  readonly Key?: string;
  readonly League?: string;
  readonly Division?: string;
  readonly StadiumID?: number;
}

/** The current season descriptor. */
export interface Season extends Entity {
  readonly Season: number;
  readonly ApiSeason?: string;
  readonly SeasonType?: string;
  readonly RegularSeasonStartDate?: string;
  readonly PostSeasonStartDate?: string;
}

/** A ballpark. */
export interface Stadium extends Entity {
  readonly StadiumID: number;
  readonly Active: boolean;
  readonly Name?: string;
  readonly City?: string;
  readonly State?: string;
  readonly Capacity?: number;
}

/** A divisional / league standing row. */
export interface Standing extends Entity {
  readonly TeamID: number;
  readonly Season: number;
  readonly SeasonType: number;
  readonly Name?: string;
  readonly Wins?: number;
  readonly Losses?: number;
  readonly Percentage?: number;
  readonly DivisionRank?: number;
}

/** A news item. */
export interface News extends Entity {
  readonly NewsID: number;
  readonly Title?: string;
  readonly Content?: string;
  readonly Url?: string;
  readonly Updated?: string;
}

/** A scheduled or completed game. */
export interface Game extends Entity {
  readonly GameID: number;
  readonly GlobalGameID: number;
  readonly Season: number;
  readonly SeasonType: number;
  readonly IsClosed: boolean;
  readonly AwayTeamID: number;
  readonly HomeTeamID: number;
  readonly AwayTeam?: string;
  readonly HomeTeam?: string;
}

/** A player profile. */
export interface Player extends Entity {
  readonly PlayerID: number;
  readonly FirstName?: string;
  readonly LastName?: string;
  readonly Position?: string;
  readonly Team?: string;
  readonly TeamID?: number;
}

/** Per-game player statistics. */
export interface PlayerGame extends Entity {
  readonly StatID: number;
  readonly IsGameOver: boolean;
  readonly PlayerID?: number;
  readonly TeamID?: number;
  readonly GameID?: number;
}

/** Per-season player statistics. */
export interface PlayerSeason extends Entity {
  readonly StatID: number;
  readonly PlayerID?: number;
  readonly TeamID?: number;
  readonly Season?: number;
}

/** Per-game team statistics. */
export interface TeamGame extends Entity {
  readonly StatID: number;
  readonly IsGameOver: boolean;
  readonly TeamID?: number;
  readonly GameID?: number;
}

/** Per-season team statistics. */
export interface TeamSeason extends Entity {
  readonly StatID: number;
  readonly TeamID?: number;
  readonly Season?: number;
}

/** A single inning of a box score. */
export interface Inning extends Entity {
  readonly InningID: number;
  readonly GameID: number;
  readonly InningNumber: number;
}

/** A playoff series descriptor. */
export interface Series extends Entity {
  readonly GameNumber: number;
  readonly MaxLength: number;
  readonly AwayTeamWins: number;
  readonly HomeTeamWins: number;
}

/** A full box score. */
export interface BoxScore extends Entity {
  readonly Game?: Game;
  readonly Innings?: readonly Inning[];
  readonly PlayerGames?: readonly PlayerGame[];
  readonly TeamGames?: readonly TeamGame[];
}

/** A DFS slate. */
export interface DfsSlate extends Entity {
  readonly SlateID: number;
  readonly Operator?: string;
  readonly NumberOfGames?: number;
}

/** Constructor options for {@link MlbStatsClient}. */
export interface ClientOptions {
  /** API root, defaults to the production server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key (`Ocp-Apim-Subscription-Key` header or `key` query). */
  apiKey?: string;
  /** Where the subscription key is sent (default `header`). */
  apiKeyIn?: "header" | "query";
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/mlb/stats";
const API_KEY_HEADER = "Ocp-Apim-Subscription-Key";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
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
 * Typed client for the MLB v3 Stats API.
 *
 * @example
 * const client = new MlbStatsClient({ apiKey: process.env.SUBSCRIPTION_KEY });
 * const teams = await client.teamsAll();
 */
export class MlbStatsClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiKeyIn: "header" | "query";
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiKeyIn = options.apiKeyIn ?? "header";
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /{format}/AllTeams` (`TeamsAll`) - all MLB teams. */
  async teamsAll(format: Format = "JSON", options: RequestOptions = {}): Promise<Team[]> {
    return this.get<Team[]>("/{format}/AllTeams", { format }, options);
  }

  /** `GET /{format}/AreAnyGamesInProgress` (`AreGamesInProgress`) - live game flag. */
  async areGamesInProgress(format: Format = "JSON", options: RequestOptions = {}): Promise<boolean> {
    return this.get<boolean>("/{format}/AreAnyGamesInProgress", { format }, options);
  }

  /** `GET /{format}/BoxScore/{gameid}` (`BoxScore`) - box score for one game. */
  async boxScore(gameid: string, format: Format = "JSON", options: RequestOptions = {}): Promise<BoxScore> {
    return this.get<BoxScore>("/{format}/BoxScore/{gameid}", { format, gameid }, options);
  }

  /** `GET /{format}/BoxScores/{date}` (`BoxScoresByDate`) - box scores for a date. */
  async boxScoresByDate(date: string, format: Format = "JSON", options: RequestOptions = {}): Promise<BoxScore[]> {
    return this.get<BoxScore[]>("/{format}/BoxScores/{date}", { format, date }, options);
  }

  /** `GET /{format}/BoxScoresDelta/{date}/{minutes}` (`BoxScoresByDateDelta`) - changed box scores. */
  async boxScoresByDateDelta(
    date: string,
    minutes: string,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<BoxScore[]> {
    return this.get<BoxScore[]>("/{format}/BoxScoresDelta/{date}/{minutes}", { format, date, minutes }, options);
  }

  /** `GET /{format}/CurrentSeason` (`CurrentSeason`) - the current season descriptor. */
  async currentSeason(format: Format = "JSON", options: RequestOptions = {}): Promise<Season> {
    return this.get<Season>("/{format}/CurrentSeason", { format }, options);
  }

  /** `GET /{format}/DfsSlatesByDate/{date}` (`DfsSlatesByDate`) - DFS slates for a date. */
  async dfsSlatesByDate(date: string, format: Format = "JSON", options: RequestOptions = {}): Promise<DfsSlate[]> {
    return this.get<DfsSlate[]>("/{format}/DfsSlatesByDate/{date}", { format, date }, options);
  }

  /** `GET /{format}/FreeAgents` (`PlayerDetailsByFreeAgents`) - free agent players. */
  async freeAgents(format: Format = "JSON", options: RequestOptions = {}): Promise<Player[]> {
    return this.get<Player[]>("/{format}/FreeAgents", { format }, options);
  }

  /** `GET /{format}/Games/{season}` (`Schedules`) - games of a season. */
  async schedules(season: string, format: Format = "JSON", options: RequestOptions = {}): Promise<Game[]> {
    return this.get<Game[]>("/{format}/Games/{season}", { format, season }, options);
  }

  /** `GET /{format}/GamesByDate/{date}` (`GamesByDate`) - games on a date. */
  async gamesByDate(date: string, format: Format = "JSON", options: RequestOptions = {}): Promise<Game[]> {
    return this.get<Game[]>("/{format}/GamesByDate/{date}", { format, date }, options);
  }

  /** `GET /{format}/HitterVsPitcher/{hitterid}/{pitcherid}` (`BatterVsPitcherStats`) - batter vs pitcher splits. */
  async batterVsPitcherStats(
    hitterid: string,
    pitcherid: string,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<PlayerSeason[]> {
    return this.get<PlayerSeason[]>(
      "/{format}/HitterVsPitcher/{hitterid}/{pitcherid}",
      { format, hitterid, pitcherid },
      options
    );
  }

  /** `GET /{format}/News` (`News`) - latest news. */
  async news(format: Format = "JSON", options: RequestOptions = {}): Promise<News[]> {
    return this.get<News[]>("/{format}/News", { format }, options);
  }

  /** `GET /{format}/NewsByDate/{date}` (`NewsByDate`) - news for a date. */
  async newsByDate(date: string, format: Format = "JSON", options: RequestOptions = {}): Promise<News[]> {
    return this.get<News[]>("/{format}/NewsByDate/{date}", { format, date }, options);
  }

  /** `GET /{format}/NewsByPlayerID/{playerid}` (`NewsByPlayer`) - news for a player. */
  async newsByPlayer(playerid: string, format: Format = "JSON", options: RequestOptions = {}): Promise<News[]> {
    return this.get<News[]>("/{format}/NewsByPlayerID/{playerid}", { format, playerid }, options);
  }

  /** `GET /{format}/Player/{playerid}` (`PlayerDetailsByPlayer`) - one player profile. */
  async playerDetailsByPlayer(
    playerid: string,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<Player> {
    return this.get<Player>("/{format}/Player/{playerid}", { format, playerid }, options);
  }

  /** `GET /{format}/PlayerGameStatsByDate/{date}` (`PlayerGameStatsByDate`) - player game stats for a date. */
  async playerGameStatsByDate(
    date: string,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<PlayerGame[]> {
    return this.get<PlayerGame[]>("/{format}/PlayerGameStatsByDate/{date}", { format, date }, options);
  }

  /** `GET /{format}/PlayerGameStatsByPlayer/{date}/{playerid}` (`PlayerGameStatsByPlayer`) - one player's game stats. */
  async playerGameStatsByPlayer(
    date: string,
    playerid: string,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<PlayerGame> {
    return this.get<PlayerGame>(
      "/{format}/PlayerGameStatsByPlayer/{date}/{playerid}",
      { format, date, playerid },
      options
    );
  }

  /** `GET /{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}` (`PlayerGameLogsBySeason`). */
  async playerGameLogsBySeason(
    season: string,
    playerid: string,
    numberofgames: string,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<PlayerGame[]> {
    return this.get<PlayerGame[]>(
      "/{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}",
      { format, season, playerid, numberofgames },
      options
    );
  }

  /** `GET /{format}/PlayerSeasonAwayStats/{season}` (`PlayerSeasonAwayStats`) - away splits. */
  async playerSeasonAwayStats(
    season: string,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<PlayerSeason[]> {
    return this.get<PlayerSeason[]>("/{format}/PlayerSeasonAwayStats/{season}", { format, season }, options);
  }

  /** `GET /{format}/PlayerSeasonHomeStats/{season}` (`PlayerSeasonHomeStats`) - home splits. */
  async playerSeasonHomeStats(
    season: string,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<PlayerSeason[]> {
    return this.get<PlayerSeason[]>("/{format}/PlayerSeasonHomeStats/{season}", { format, season }, options);
  }

  /** `GET /{format}/PlayerSeasonSplitStats/{season}/{split}` (`PlayerSeasonSplitStats`) - handedness splits. */
  async playerSeasonSplitStats(
    season: string,
    split: "L" | "R" | "S",
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<PlayerSeason[]> {
    return this.get<PlayerSeason[]>(
      "/{format}/PlayerSeasonSplitStats/{season}/{split}",
      { format, season, split },
      options
    );
  }

  /** `GET /{format}/PlayerSeasonStats/{season}` (`PlayerSeasonStats`) - season stats for all players. */
  async playerSeasonStats(
    season: string,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<PlayerSeason[]> {
    return this.get<PlayerSeason[]>("/{format}/PlayerSeasonStats/{season}", { format, season }, options);
  }

  /** `GET /{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}` (`PlayerSeasonStatsByPlayer`). */
  async playerSeasonStatsByPlayer(
    season: string,
    playerid: string,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<PlayerSeason> {
    return this.get<PlayerSeason>(
      "/{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}",
      { format, season, playerid },
      options
    );
  }

  /** `GET /{format}/PlayerSeasonStatsByTeam/{season}/{team}` (`PlayerSeasonStatsByTeam`). */
  async playerSeasonStatsByTeam(
    season: string,
    team: string,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<PlayerSeason[]> {
    return this.get<PlayerSeason[]>("/{format}/PlayerSeasonStatsByTeam/{season}/{team}", { format, season, team }, options);
  }

  /** `GET /{format}/PlayerSeasonStatsSplitByTeam/{season}` (`PlayerSeasonStatsSplitByTeam`). */
  async playerSeasonStatsSplitByTeam(
    season: string,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<PlayerSeason[]> {
    return this.get<PlayerSeason[]>(
      "/{format}/PlayerSeasonStatsSplitByTeam/{season}",
      { format, season },
      options
    );
  }

  /** `GET /{format}/Players` (`PlayerDetailsByActive`) - all active players. */
  async playerDetailsByActive(format: Format = "JSON", options: RequestOptions = {}): Promise<Player[]> {
    return this.get<Player[]>("/{format}/Players", { format }, options);
  }

  /** `GET /{format}/Players/{team}` (`PlayersByTeam`) - active players of a team. */
  async playersByTeam(team: string, format: Format = "JSON", options: RequestOptions = {}): Promise<Player[]> {
    return this.get<Player[]>("/{format}/Players/{team}", { format, team }, options);
  }

  /** `GET /{format}/Stadiums` (`Stadiums`) - all stadiums. */
  async stadiums(format: Format = "JSON", options: RequestOptions = {}): Promise<Stadium[]> {
    return this.get<Stadium[]>("/{format}/Stadiums", { format }, options);
  }

  /** `GET /{format}/Standings/{season}` (`Standings`) - standings for a season. */
  async standings(season: string, format: Format = "JSON", options: RequestOptions = {}): Promise<Standing[]> {
    return this.get<Standing[]>("/{format}/Standings/{season}", { format, season }, options);
  }

  /** `GET /{format}/TeamGameStatsByDate/{date}` (`TeamGameStatsByDate`) - team game stats for a date. */
  async teamGameStatsByDate(
    date: string,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<TeamGame[]> {
    return this.get<TeamGame[]>("/{format}/TeamGameStatsByDate/{date}", { format, date }, options);
  }

  /** `GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}` (`TeamGameLogsBySeason`). */
  async teamGameLogsBySeason(
    season: string,
    teamid: string,
    numberofgames: string,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<TeamGame[]> {
    return this.get<TeamGame[]>(
      "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
      { format, season, teamid, numberofgames },
      options
    );
  }

  /** `GET /{format}/TeamHittersVsPitcher/{gameid}/{team}` (`TeamHittingVsStartingPitcher`). */
  async teamHittingVsStartingPitcher(
    gameid: string,
    team: string,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<PlayerSeason[]> {
    return this.get<PlayerSeason[]>(
      "/{format}/TeamHittersVsPitcher/{gameid}/{team}",
      { format, gameid, team },
      options
    );
  }

  /** `GET /{format}/TeamSeasonStats/{season}` (`TeamSeasonStats`) - team season stats. */
  async teamSeasonStats(
    season: string,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<TeamSeason[]> {
    return this.get<TeamSeason[]>("/{format}/TeamSeasonStats/{season}", { format, season }, options);
  }

  /** `GET /{format}/teams` (`TeamsActive`) - active teams. */
  async teamsActive(format: Format = "JSON", options: RequestOptions = {}): Promise<Team[]> {
    return this.get<Team[]>("/{format}/teams", { format }, options);
  }

  /** Execute any endpoint by its path template (used by the MCP bridge). */
  async request<T>(
    path: string,
    pathParams: Record<string, PathValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return this.get<T>(path, pathParams, options);
  }

  private async get<T>(
    path: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions
  ): Promise<T> {
    const query: Record<string, QueryValue> = {};
    if (this.apiKey && this.apiKeyIn === "query") {
      query.key = this.apiKey;
    }
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.apiKey && this.apiKeyIn === "header") {
          headers.set(API_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries && !options.signal?.aborted) {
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
    throw new Error(`Request failed: GET ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new MlbStatsClient(options)`. */
export function createClient(options: ClientOptions = {}): MlbStatsClient {
  return new MlbStatsClient(options);
}
