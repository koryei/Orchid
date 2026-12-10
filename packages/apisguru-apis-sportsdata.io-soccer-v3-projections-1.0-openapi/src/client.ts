/**
 * Zero-dependency TypeScript SDK for the SportsDataIO Soccer v3 Projections API
 * (`apisguru-apis-sportsdata.io-soccer-v3-projections-1.0-openapi`).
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
  { method: "GET", path: "/{format}/DfsSlatesByDate/{date}", operationId: "DfsSlatesByDate" },
  {
    method: "GET",
    path: "/{format}/InjuredPlayers/{competition}",
    operationId: "InjuredPlayersByCompetition",
  },
  {
    method: "GET",
    path: "/{format}/PlayerGameProjectionStatsByCompetition/{competition}/{date}",
    operationId: "ProjectedPlayerGameStatsByCompetitionWDfsSalaries",
  },
  {
    method: "GET",
    path: "/{format}/PlayerGameProjectionStatsByDate/{date}",
    operationId: "ProjectedPlayerGameStatsByDateWDfsSalaries",
  },
  {
    method: "GET",
    path: "/{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
    operationId: "ProjectedPlayerGameStatsByPlayerWDfsSalaries",
  },
  {
    method: "GET",
    path: "/{format}/UpcomingDfsSlatesByCompetition/{competitionId}",
    operationId: "UpcomingDfsSlatesByCompetition",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Response serialisation accepted by the API (`format` path parameter). */
export type ResponseFormat = "json" | "xml";

/** One DFS slate (a contest grouping of games and players). */
export interface DfsSlate {
  readonly CompetitionId?: number | null;
  readonly DfsSlateGames?: readonly DfsSlateGame[] | null;
  readonly DfsSlatePlayers?: readonly DfsSlatePlayer[] | null;
  readonly IsMultiDaySlate?: boolean | null;
  readonly NumberOfGames?: number | null;
  readonly Operator?: string | null;
  readonly OperatorDay?: string | null;
  readonly OperatorGameType?: string | null;
  readonly OperatorName?: string | null;
  readonly OperatorSlateID?: number | null;
  readonly OperatorStartTime?: string | null;
  readonly RemovedByOperator?: boolean | null;
  readonly SalaryCap?: number | null;
  readonly SlateID?: number | null;
  readonly SlateRosterSlots?: readonly (string | null)[] | null;
}

/** A game belonging to a DFS slate. */
export interface DfsSlateGame {
  readonly Game?: Game | null;
  readonly GameID?: number | null;
  readonly OperatorGameID?: number | null;
  readonly RemovedByOperator?: boolean | null;
  readonly SlateGameID?: number | null;
  readonly SlateID?: number | null;
}

/** A player belonging to a DFS slate. */
export interface DfsSlatePlayer {
  readonly OperatorPlayerID?: string | null;
  readonly OperatorPlayerName?: string | null;
  readonly OperatorPosition?: string | null;
  readonly OperatorRosterSlots?: readonly (string | null)[] | null;
  readonly OperatorSalary?: number | null;
  readonly OperatorSlatePlayerID?: string | null;
  readonly PlayerGameProjectionStatID?: number | null;
  readonly PlayerID?: number | null;
  readonly RemovedByOperator?: boolean | null;
  readonly SlateGameID?: number | null;
  readonly SlateID?: number | null;
  readonly SlatePlayerID?: number | null;
  readonly Team?: string | null;
  readonly TeamID?: number | null;
}

/** A soccer fixture with score, odds and status metadata. */
export interface Game {
  readonly Attendance?: number | null;
  readonly AwayTeamCountryCode?: string | null;
  readonly AwayTeamFormation?: string | null;
  readonly AwayTeamId?: number | null;
  readonly AwayTeamKey?: string | null;
  readonly AwayTeamMoneyLine?: number | null;
  readonly AwayTeamName?: string | null;
  readonly AwayTeamPointSpreadPayout?: number | null;
  readonly AwayTeamScore?: number | null;
  readonly AwayTeamScoreExtraTime?: number | null;
  readonly AwayTeamScorePenalty?: number | null;
  readonly AwayTeamScorePeriod1?: number | null;
  readonly AwayTeamScorePeriod2?: number | null;
  readonly Clock?: number | null;
  readonly ClockDisplay?: string | null;
  readonly ClockExtra?: number | null;
  readonly DateTime?: string | null;
  readonly Day?: string | null;
  readonly DrawMoneyLine?: number | null;
  readonly GameId?: number | null;
  readonly GlobalAwayTeamId?: number | null;
  readonly GlobalGameId?: number | null;
  readonly GlobalHomeTeamId?: number | null;
  readonly Group?: string | null;
  readonly HomeTeamCountryCode?: string | null;
  readonly HomeTeamFormation?: string | null;
  readonly HomeTeamId?: number | null;
  readonly HomeTeamKey?: string | null;
  readonly HomeTeamMoneyLine?: number | null;
  readonly HomeTeamName?: string | null;
  readonly HomeTeamPointSpreadPayout?: number | null;
  readonly HomeTeamScore?: number | null;
  readonly HomeTeamScoreExtraTime?: number | null;
  readonly HomeTeamScorePenalty?: number | null;
  readonly HomeTeamScorePeriod1?: number | null;
  readonly HomeTeamScorePeriod2?: number | null;
  readonly IsClosed?: boolean | null;
  readonly OverPayout?: number | null;
  readonly OverUnder?: number | null;
  readonly Period?: string | null;
  readonly PlayoffAggregateScore?: PlayoffAggregateScore | null;
  readonly PointSpread?: number | null;
  readonly RoundId?: number | null;
  readonly Season?: number | null;
  readonly SeasonType?: number | null;
  readonly Status?: string | null;
  readonly UnderPayout?: number | null;
  readonly Updated?: string | null;
  readonly UpdatedUtc?: string | null;
  readonly VenueId?: number | null;
  readonly VenueType?: string | null;
  readonly Week?: number | null;
  readonly Winner?: string | null;
}

/** Two-legged tie aggregate score. */
export interface PlayoffAggregateScore {
  readonly Created?: string | null;
  readonly TeamA_AggregateScore?: number | null;
  readonly TeamA_Id?: number | null;
  readonly TeamB_AggregateScore?: number | null;
  readonly TeamB_Id?: number | null;
  readonly Updated?: string | null;
  readonly WinningTeamId?: number | null;
}

/** A soccer player with biographical and injury metadata. */
export interface Player {
  readonly BirthCity?: string | null;
  readonly BirthCountry?: string | null;
  readonly BirthDate?: string | null;
  readonly CommonName?: string | null;
  readonly DraftKingsPosition?: string | null;
  readonly FirstName?: string | null;
  readonly Foot?: string | null;
  readonly Gender?: string | null;
  readonly Height?: number | null;
  readonly InjuryBodyPart?: string | null;
  readonly InjuryNotes?: string | null;
  readonly InjuryStartDate?: string | null;
  readonly InjuryStatus?: string | null;
  readonly Jersey?: number | null;
  readonly LastName?: string | null;
  readonly Nationality?: string | null;
  readonly PhotoUrl?: string | null;
  readonly PlayerId?: number | null;
  readonly Position?: string | null;
  readonly PositionCategory?: string | null;
  readonly RotoWirePlayerID?: number | null;
  readonly ShortName?: string | null;
  readonly Updated?: string | null;
  readonly UsaTodayHeadshotNoBackgroundUpdated?: string | null;
  readonly UsaTodayHeadshotNoBackgroundUrl?: string | null;
  readonly UsaTodayHeadshotUpdated?: string | null;
  readonly UsaTodayHeadshotUrl?: string | null;
  readonly UsaTodayPlayerID?: number | null;
  readonly Weight?: number | null;
}

/** A projected player box score with DFS salaries and fantasy points. */
export interface PlayerGameProjection {
  readonly Assists?: number | null;
  readonly BlockedShots?: number | null;
  readonly Captain?: boolean | null;
  readonly CornersWon?: number | null;
  readonly Crosses?: number | null;
  readonly DateTime?: string | null;
  readonly Day?: string | null;
  readonly DefenderCleanSheets?: number | null;
  readonly DraftKingsPosition?: string | null;
  readonly DraftKingsSalary?: number | null;
  readonly FanDuelPosition?: string | null;
  readonly FanDuelSalary?: number | null;
  readonly FantasyPoints?: number | null;
  readonly FantasyPointsDraftKings?: number | null;
  readonly FantasyPointsFanDuel?: number | null;
  readonly FantasyPointsMondogoal?: number | null;
  readonly FantasyPointsYahoo?: number | null;
  readonly Fouled?: number | null;
  readonly Fouls?: number | null;
  readonly GameId?: number | null;
  readonly Games?: number | null;
  readonly GlobalGameId?: number | null;
  readonly GlobalOpponentId?: number | null;
  readonly GlobalTeamId?: number | null;
  readonly GoalkeeperCleanSheets?: number | null;
  readonly GoalkeeperGoalsAgainst?: number | null;
  readonly GoalkeeperSaves?: number | null;
  readonly GoalkeeperSingleGoalAgainst?: number | null;
  readonly GoalkeeperWins?: number | null;
  readonly Goals?: number | null;
  readonly HomeOrAway?: string | null;
  readonly InjuryBodyPart?: string | null;
  readonly InjuryNotes?: string | null;
  readonly InjuryStartDate?: string | null;
  readonly InjuryStatus?: string | null;
  readonly Interceptions?: number | null;
  readonly IsGameOver?: boolean | null;
  readonly Jersey?: number | null;
  readonly LastManTackle?: number | null;
  readonly Minutes?: number | null;
  readonly MondogoalPosition?: string | null;
  readonly MondogoalSalary?: number | null;
  readonly Name?: string | null;
  readonly Offsides?: number | null;
  readonly Opponent?: string | null;
  readonly OpponentId?: number | null;
  readonly OpponentScore?: number | null;
  readonly OwnGoals?: number | null;
  readonly Passes?: number | null;
  readonly PassesCompleted?: number | null;
  readonly PenaltiesConceded?: number | null;
  readonly PenaltiesWon?: number | null;
  readonly PenaltyKickGoals?: number | null;
  readonly PenaltyKickMisses?: number | null;
  readonly PenaltyKickSaves?: number | null;
  readonly PlayerId?: number | null;
  readonly Position?: string | null;
  readonly PositionCategory?: string | null;
  readonly RedCards?: number | null;
  readonly RoundId?: number | null;
  readonly Score?: number | null;
  readonly Season?: number | null;
  readonly SeasonType?: number | null;
  readonly ShortName?: string | null;
  readonly Shots?: number | null;
  readonly ShotsOnGoal?: number | null;
  readonly Started?: number | null;
  readonly StatId?: number | null;
  readonly Suspension?: boolean | null;
  readonly SuspensionReason?: string | null;
  readonly Tackles?: number | null;
  readonly TacklesWon?: number | null;
  readonly Team?: string | null;
  readonly TeamId?: number | null;
  readonly Touches?: number | null;
  readonly Updated?: string | null;
  readonly UpdatedUtc?: string | null;
  readonly YahooPosition?: string | null;
  readonly YahooSalary?: number | null;
  readonly YellowCards?: number | null;
  readonly YellowRedCards?: number | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API subscription key, sent as `Ocp-Apim-Subscription-Key` (or `?key=`). */
  apiKey?: string;
  /** How the subscription key is transmitted (default `header`). */
  apiKeyLocation?: "header" | "query";
  /** Response serialisation for the `{format}` path parameter (default `json`). */
  format?: ResponseFormat;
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
  /** Overrides the client-level `format` for a single call. */
  format?: ResponseFormat;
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/soccer/projections";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const FORMAT_SEGMENT = /^(json|xml)$/i;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function requireSegment(value: string, name: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the SportsDataIO Soccer v3 Projections API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: "sub-key" });
 * const slates = await client.dfsSlatesByDate("2020-02-18");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly format: ResponseFormat;
  private readonly apiKey: string | undefined;
  private readonly apiKeyLocation: "header" | "query";
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.format = options.format ?? "json";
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

  /** `GET /{format}/DfsSlatesByDate/{date}` — DFS slates for a date. */
  async dfsSlatesByDate(
    date: string,
    options: RequestOptions = {}
  ): Promise<DfsSlate[]> {
    return this.request<DfsSlate[]>(
      "GET",
      `/${this.formatFor(options)}/DfsSlatesByDate/${requireSegment(date, "date")}`,
      {},
      options
    );
  }

  /** `GET /{format}/InjuredPlayers/{competition}` — injured players by competition. */
  async injuredPlayers(
    competition: string,
    options: RequestOptions = {}
  ): Promise<Player[]> {
    return this.request<Player[]>(
      "GET",
      `/${this.formatFor(options)}/InjuredPlayers/${requireSegment(competition, "competition")}`,
      {},
      options
    );
  }

  /** `GET /{format}/PlayerGameProjectionStatsByCompetition/{competition}/{date}`. */
  async projectedPlayerGameStatsByCompetition(
    competition: string,
    date: string,
    options: RequestOptions = {}
  ): Promise<PlayerGameProjection[]> {
    const path = `/${this.formatFor(options)}/PlayerGameProjectionStatsByCompetition/${requireSegment(
      competition,
      "competition"
    )}/${requireSegment(date, "date")}`;
    return this.request<PlayerGameProjection[]>("GET", path, {}, options);
  }

  /** `GET /{format}/PlayerGameProjectionStatsByDate/{date}`. */
  async projectedPlayerGameStatsByDate(
    date: string,
    options: RequestOptions = {}
  ): Promise<PlayerGameProjection[]> {
    return this.request<PlayerGameProjection[]>(
      "GET",
      `/${this.formatFor(options)}/PlayerGameProjectionStatsByDate/${requireSegment(date, "date")}`,
      {},
      options
    );
  }

  /** `GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}`. */
  async projectedPlayerGameStatsByPlayer(
    date: string,
    playerId: string,
    options: RequestOptions = {}
  ): Promise<PlayerGameProjection[]> {
    const path = `/${this.formatFor(options)}/PlayerGameProjectionStatsByPlayer/${requireSegment(
      date,
      "date"
    )}/${requireSegment(playerId, "playerid")}`;
    return this.request<PlayerGameProjection[]>("GET", path, {}, options);
  }

  /** `GET /{format}/UpcomingDfsSlatesByCompetition/{competitionId}`. */
  async upcomingDfsSlatesByCompetition(
    competitionId: string,
    options: RequestOptions = {}
  ): Promise<DfsSlate[]> {
    return this.request<DfsSlate[]>(
      "GET",
      `/${this.formatFor(options)}/UpcomingDfsSlatesByCompetition/${requireSegment(
        competitionId,
        "competitionId"
      )}`,
      {},
      options
    );
  }

  private formatFor(options: RequestOptions): ResponseFormat {
    const format = options.format ?? this.format;
    if (!FORMAT_SEGMENT.test(format)) {
      throw new Error(`Unsupported response format: ${format}`);
    }
    return format.toLowerCase() === "xml" ? "xml" : "json";
  }

  private authQuery(): Record<string, QueryValue> {
    if (this.apiKey && this.apiKeyLocation === "query") {
      return { key: this.apiKey };
    }
    return {};
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...this.authQuery(), ...query });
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
        if (this.apiKey && this.apiKeyLocation === "header") {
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
