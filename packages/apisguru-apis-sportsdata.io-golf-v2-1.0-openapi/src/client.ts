/**
 * Zero-dependency TypeScript SDK for the SportsDataIO Golf v2 API
 * (`apisguru-apis-sportsdata.io-golf-v2-1.0-openapi`).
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
  { method: "GET", path: "/{format}/CurrentSeason", operationId: "CurrentSeason" },
  {
    method: "GET",
    path: "/{format}/DfsSlatesByTournament/{tournamentid}",
    operationId: "DfsSlates",
  },
  { method: "GET", path: "/{format}/Injuries", operationId: "Injuries" },
  { method: "GET", path: "/{format}/InjuriesByHistorical", operationId: "InjuriesHistorical" },
  { method: "GET", path: "/{format}/Leaderboard/{tournamentid}", operationId: "Leaderboard" },
  { method: "GET", path: "/{format}/News", operationId: "News" },
  { method: "GET", path: "/{format}/NewsByDate/{date}", operationId: "NewsByDate" },
  { method: "GET", path: "/{format}/NewsByPlayerID/{playerid}", operationId: "NewsByPlayer" },
  { method: "GET", path: "/{format}/Player/{playerid}", operationId: "Player" },
  {
    method: "GET",
    path: "/{format}/PlayerSeasonStats/{season}",
    operationId: "PlayerSeasonStatsWWorldGolfRankings",
  },
  {
    method: "GET",
    path: "/{format}/PlayerTournamentProjectionStats/{tournamentid}",
    operationId: "PlayerTournamentProjectedStatsWDraftkingsSalaries",
  },
  {
    method: "GET",
    path: "/{format}/PlayerTournamentStatsByPlayer/{tournamentid}/{playerid}",
    operationId: "PlayerTournamentStatsByPlayer",
  },
  { method: "GET", path: "/{format}/Players", operationId: "Players" },
  { method: "GET", path: "/{format}/Tournaments", operationId: "Schedule" },
  { method: "GET", path: "/{format}/Tournaments/{season}", operationId: "ScheduleBySeason" },
];

/** Response encoding accepted by every operation's `format` path parameter. */
export type ResponseFormat = "XML" | "JSON";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A round of a golf tournament. */
export interface Round {
  readonly RoundID: number;
  readonly TournamentID: number;
  readonly Number: number | null;
  readonly Day: string | null;
}

/** A tournament season. */
export interface Season {
  readonly SeasonID: number;
  readonly Description: string | null;
  readonly StartDate: string | null;
  readonly EndDate: string | null;
}

/** A golf tournament. */
export interface Tournament {
  readonly TournamentID: number;
  readonly IsInProgress: boolean;
  readonly IsOver: boolean;
  readonly Name: string | null;
  readonly StartDate: string | null;
  readonly StartDateTime: string | null;
  readonly EndDate: string | null;
  readonly Venue: string | null;
  readonly Location: string | null;
  readonly City: string | null;
  readonly State: string | null;
  readonly Country: string | null;
  readonly ZipCode: string | null;
  readonly TimeZone: string | null;
  readonly Format: string | null;
  readonly Par: number | null;
  readonly Yards: number | null;
  readonly Purse: number | null;
  readonly Canceled: boolean | null;
  readonly Covered: boolean | null;
  readonly OddsCoverage: string | null;
  readonly SportRadarTournamentID: string | null;
  readonly Rounds: readonly Round[] | null;
}

/** A player's score on a single hole. */
export interface PlayerHole {
  readonly PlayerRoundID: number;
  readonly Number: number | null;
  readonly Par: number | null;
  readonly Score: number | null;
  readonly ToPar: number | null;
  readonly IsPar: boolean;
  readonly Birdie: boolean;
  readonly Bogey: boolean;
  readonly DoubleBogey: boolean;
  readonly Eagle: boolean;
  readonly DoubleEagle: boolean;
  readonly HoleInOne: boolean;
  readonly WorseThanDoubleBogey: boolean;
}

/** A player's scorecard for one round. */
export interface PlayerRound {
  readonly PlayerRoundID: number;
  readonly PlayerTournamentID: number;
  readonly Number: number | null;
  readonly Day: string | null;
  readonly Par: number | null;
  readonly Score: number | null;
  readonly TeeTime: string | null;
  readonly BackNineStart: boolean | null;
  readonly Birdies: number | null;
  readonly Bogeys: number | null;
  readonly DoubleBogeys: number | null;
  readonly DoubleEagles: number | null;
  readonly Eagles: number | null;
  readonly HoleInOnes: number | null;
  readonly Pars: number | null;
  readonly TripleBogeys: number | null;
  readonly WorseThanDoubleBogey: number | null;
  readonly WorseThanTripleBogey: number | null;
  readonly BogeyFree: boolean;
  readonly IncludesFiveOrMoreBirdiesOrBetter: boolean;
  readonly IncludesStreakOfThreeBirdiesOrBetter: boolean;
  readonly IncludesStreakOfFourBirdiesOrBetter: boolean;
  readonly IncludesStreakOfFiveBirdiesOrBetter: boolean;
  readonly IncludesStreakOfSixBirdiesOrBetter: boolean;
  readonly BounceBackCount: number | null;
  readonly ConsecutiveBirdieOrBetterCount: number | null;
  readonly LongestBirdieOrBetterStreak: number | null;
  readonly Holes: readonly PlayerHole[] | null;
}

/** A player's tournament totals. */
export interface PlayerTournament {
  readonly PlayerTournamentID: number;
  readonly PlayerID: number;
  readonly TournamentID: number;
  readonly IsWithdrawn: boolean;
  readonly Name: string | null;
  readonly Country: string | null;
  readonly Rank: number | null;
  readonly TotalScore: number | null;
  readonly TotalStrokes: number | null;
  readonly TotalThrough: number | null;
  readonly FantasyPoints: number | null;
  readonly FantasyPointsDraftKings: number | null;
  readonly FantasyPointsFanDuel: number | null;
  readonly FantasyPointsFantasyDraft: number | null;
  readonly FantasyPointsYahoo: number | null;
  readonly DraftKingsSalary: number | null;
  readonly FanDuelSalary: number | null;
  readonly FantasyDraftSalary: number | null;
  readonly Earnings: number | null;
  readonly FedExPoints: number | null;
  readonly OddsToWin: number | null;
  readonly OddsToWinDescription: string | null;
  readonly TeeTime: string | null;
  readonly TournamentStatus: string | null;
  readonly IsAlternate: boolean | null;
  readonly MadeCut: number | null;
  readonly MadeCutDidNotFinish: boolean | null;
  readonly Win: number | null;
  readonly Birdies: number | null;
  readonly Bogeys: number | null;
  readonly Pars: number | null;
  readonly Eagles: number | null;
  readonly DoubleEagles: number | null;
  readonly DoubleBogeys: number | null;
  readonly TripleBogeys: number | null;
  readonly WorseThanDoubleBogey: number | null;
  readonly WorseThanTripleBogey: number | null;
  readonly HoleInOnes: number | null;
  readonly BogeyFreeRounds: number | null;
  readonly RoundsUnderSeventy: number | null;
  readonly BounceBackCount: number | null;
  readonly ConsecutiveBirdieOrBetterCount: number | null;
  readonly StreaksOfThreeBirdiesOrBetter: number | null;
  readonly StreaksOfFourBirdiesOrBetter: number | null;
  readonly StreaksOfFiveBirdiesOrBetter: number | null;
  readonly StreaksOfSixBirdiesOrBetter: number | null;
  readonly RoundsWithFiveOrMoreBirdiesOrBetter: number | null;
  readonly Rounds: readonly PlayerRound[] | null;
}

/** A projected player tournament stat line (identical shape to {@link PlayerTournament}). */
export type PlayerTournamentProjection = PlayerTournament;

/** A leaderboard payload. */
export interface Leaderboard {
  readonly Tournament: Tournament | null;
  readonly Players: readonly PlayerTournament[] | null;
}

/** A player's season summary. */
export interface PlayerSeason {
  readonly PlayerSeasonID: number;
  readonly PlayerID: number;
  readonly Season: number;
  readonly Name: string | null;
  readonly Events: number | null;
  readonly AveragePoints: number | null;
  readonly TotalPoints: number | null;
  readonly PointsGained: number | null;
  readonly PointsLost: number | null;
  readonly WorldGolfRank: number | null;
  readonly WorldGolfRankLastWeek: number | null;
}

/** A professional golfer. */
export interface Player {
  readonly PlayerID: number;
  readonly FirstName: string | null;
  readonly LastName: string | null;
  readonly Country: string | null;
  readonly BirthDate: string | null;
  readonly BirthCity: string | null;
  readonly BirthState: string | null;
  readonly College: string | null;
  readonly Weight: number | null;
  readonly Swings: string | null;
  readonly PgaDebut: number | null;
  readonly PgaTourPlayerID: number | null;
  readonly DraftKingsPlayerID: number | null;
  readonly DraftKingsName: string | null;
  readonly FanDuelPlayerID: number | null;
  readonly FanDuelName: string | null;
  readonly FantasyDraftPlayerID: number | null;
  readonly FantasyDraftName: string | null;
  readonly FantasyAlarmPlayerID: number | null;
  readonly RotoWirePlayerID: number | null;
  readonly RotoworldPlayerID: number | null;
  readonly SportRadarPlayerID: string | null;
  readonly YahooPlayerID: number | null;
  readonly PhotoUrl: string | null;
}

/** An injury record. */
export interface Injury {
  readonly InjuryID: number;
  readonly PlayerID: number;
  readonly Active: boolean;
  readonly Name: string | null;
  readonly Status: string | null;
  readonly BodyPart: string | null;
  readonly StartDate: string | null;
  readonly ExpectedReturn: string | null;
}

/** A news article. */
export interface NewsItem {
  readonly NewsID: number;
  readonly PlayerID: number | null;
  readonly Title: string | null;
  readonly Content: string | null;
  readonly Url: string | null;
  readonly Source: string | null;
  readonly Author: string | null;
  readonly Categories: string | null;
  readonly OriginalSource: string | null;
  readonly OriginalSourceUrl: string | null;
  readonly TermsOfUse: string | null;
  readonly Updated: string | null;
}

/** A DFS slate player entry. */
export interface DfsSlatePlayer {
  readonly SlateID: number;
  readonly SlatePlayerID: number;
  readonly SlateTournamentID: number | null;
  readonly PlayerID: number | null;
  readonly PlayerTournamentProjectionID: number | null;
  readonly OperatorPlayerID: string | null;
  readonly OperatorPlayerName: string | null;
  readonly OperatorPosition: string | null;
  readonly OperatorSalary: number | null;
  readonly OperatorSlatePlayerID: string | null;
  readonly OperatorRosterSlots: readonly (string | null)[] | null;
  readonly RemovedByOperator: boolean | null;
}

/** A DFS slate tournament entry. */
export interface DfsSlateTournament {
  readonly SlateID: number;
  readonly SlateTournamentID: number;
  readonly TournamentID: number | null;
  readonly OperatorTournamentID: number | null;
  readonly RemovedByOperator: boolean | null;
  readonly Tournament: Tournament | null;
}

/** A DFS slate. */
export interface DfsSlate {
  readonly SlateID: number;
  readonly Operator: string | null;
  readonly OperatorName: string | null;
  readonly OperatorDay: string | null;
  readonly OperatorGameType: string | null;
  readonly OperatorStartTime: string | null;
  readonly OperatorSlateID: number | null;
  readonly NumberOfTournaments: number | null;
  readonly IsMultiDaySlate: boolean | null;
  readonly RemovedByOperator: boolean | null;
  readonly SlateRosterSlots: readonly (string | null)[] | null;
  readonly DfsSlatePlayers: readonly DfsSlatePlayer[] | null;
  readonly DfsSlateTournaments: readonly DfsSlateTournament[] | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as `Ocp-Apim-Subscription-Key` (or the `key` query param). */
  apiKey?: string;
  /** Where the subscription key is sent (default `header`). */
  apiKeyLocation?: "header" | "query";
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

const DEFAULT_BASE_URL = "http://azure-api.sportsdata.io/golf/v2";
const SUBSCRIPTION_HEADER = "Ocp-Apim-Subscription-Key";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value for ${name}`);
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

function segment(value: string | number): string {
  return encodeURIComponent(String(value));
}

/**
 * Typed client for the SportsDataIO Golf v2 API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SPORTSDATA_KEY });
 * const tournaments = await client.tournaments("JSON");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiKeyLocation: "header" | "query";
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiKeyLocation = options.apiKeyLocation ?? "header";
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /{format}/CurrentSeason` — the current tournament season. */
  currentSeason(format: ResponseFormat = "JSON", options: RequestOptions = {}): Promise<Season> {
    return this.request<Season>(`/${segment(format)}/CurrentSeason`, {}, options);
  }

  /** `GET /{format}/DfsSlatesByTournament/{tournamentid}` — DFS slates for a tournament. */
  dfsSlatesByTournament(
    format: ResponseFormat,
    tournamentid: string | number,
    options: RequestOptions = {}
  ): Promise<DfsSlate[]> {
    return this.request<DfsSlate[]>(
      `/${segment(format)}/DfsSlatesByTournament/${segment(tournamentid)}`,
      {},
      options
    );
  }

  /** `GET /{format}/Injuries` — current injuries. */
  injuries(format: ResponseFormat = "JSON", options: RequestOptions = {}): Promise<Injury[]> {
    return this.request<Injury[]>(`/${segment(format)}/Injuries`, {}, options);
  }

  /** `GET /{format}/InjuriesByHistorical` — historical injuries. */
  injuriesHistorical(
    format: ResponseFormat = "JSON",
    options: RequestOptions = {}
  ): Promise<Injury[]> {
    return this.request<Injury[]>(`/${segment(format)}/InjuriesByHistorical`, {}, options);
  }

  /** `GET /{format}/Leaderboard/{tournamentid}` — leaderboard for a tournament. */
  leaderboard(
    format: ResponseFormat,
    tournamentid: string | number,
    options: RequestOptions = {}
  ): Promise<Leaderboard> {
    return this.request<Leaderboard>(
      `/${segment(format)}/Leaderboard/${segment(tournamentid)}`,
      {},
      options
    );
  }

  /** `GET /{format}/News` — latest news. */
  news(format: ResponseFormat = "JSON", options: RequestOptions = {}): Promise<NewsItem[]> {
    return this.request<NewsItem[]>(`/${segment(format)}/News`, {}, options);
  }

  /** `GET /{format}/NewsByDate/{date}` — news for a date (`2015-JUL-31`). */
  newsByDate(
    format: ResponseFormat,
    date: string,
    options: RequestOptions = {}
  ): Promise<NewsItem[]> {
    return this.request<NewsItem[]>(`/${segment(format)}/NewsByDate/${segment(date)}`, {}, options);
  }

  /** `GET /{format}/NewsByPlayerID/{playerid}` — news for a player. */
  newsByPlayerId(
    format: ResponseFormat,
    playerid: string | number,
    options: RequestOptions = {}
  ): Promise<NewsItem[]> {
    return this.request<NewsItem[]>(
      `/${segment(format)}/NewsByPlayerID/${segment(playerid)}`,
      {},
      options
    );
  }

  /** `GET /{format}/Player/{playerid}` — a single player. */
  player(
    format: ResponseFormat,
    playerid: string | number,
    options: RequestOptions = {}
  ): Promise<Player> {
    return this.request<Player>(`/${segment(format)}/Player/${segment(playerid)}`, {}, options);
  }

  /** `GET /{format}/PlayerSeasonStats/{season}` — player season stats with world ranking. */
  playerSeasonStats(
    format: ResponseFormat,
    season: string | number,
    options: RequestOptions = {}
  ): Promise<PlayerSeason[]> {
    return this.request<PlayerSeason[]>(
      `/${segment(format)}/PlayerSeasonStats/${segment(season)}`,
      {},
      options
    );
  }

  /** `GET /{format}/PlayerTournamentProjectionStats/{tournamentid}` — projected stats with salaries. */
  playerTournamentProjectionStats(
    format: ResponseFormat,
    tournamentid: string | number,
    options: RequestOptions = {}
  ): Promise<PlayerTournamentProjection[]> {
    return this.request<PlayerTournamentProjection[]>(
      `/${segment(format)}/PlayerTournamentProjectionStats/${segment(tournamentid)}`,
      {},
      options
    );
  }

  /** `GET /{format}/PlayerTournamentStatsByPlayer/{tournamentid}/{playerid}`. */
  playerTournamentStatsByPlayer(
    format: ResponseFormat,
    tournamentid: string | number,
    playerid: string | number,
    options: RequestOptions = {}
  ): Promise<PlayerTournament> {
    return this.request<PlayerTournament>(
      `/${segment(format)}/PlayerTournamentStatsByPlayer/${segment(tournamentid)}/${segment(playerid)}`,
      {},
      options
    );
  }

  /** `GET /{format}/Players` — every player. */
  players(format: ResponseFormat = "JSON", options: RequestOptions = {}): Promise<Player[]> {
    return this.request<Player[]>(`/${segment(format)}/Players`, {}, options);
  }

  /** `GET /{format}/Tournaments` — the tournament schedule. */
  tournaments(format: ResponseFormat = "JSON", options: RequestOptions = {}): Promise<Tournament[]> {
    return this.request<Tournament[]>(`/${segment(format)}/Tournaments`, {}, options);
  }

  /** `GET /{format}/Tournaments/{season}` — the schedule for one season. */
  tournamentsBySeason(
    format: ResponseFormat,
    season: string | number,
    options: RequestOptions = {}
  ): Promise<Tournament[]> {
    return this.request<Tournament[]>(
      `/${segment(format)}/Tournaments/${segment(season)}`,
      {},
      options
    );
  }

  private async request<T>(
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const usesQueryKey = this.apiKeyLocation === "query" && this.apiKey !== undefined;
    const url = this.buildUrl(path, usesQueryKey ? { ...query, key: this.apiKey } : query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(key, value));
        }
        if (this.apiKey !== undefined && !usesQueryKey) {
          headers.set(SUBSCRIPTION_HEADER, sanitizeHeaderValue(SUBSCRIPTION_HEADER, this.apiKey));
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
