/**
 * Zero-dependency TypeScript SDK for the NHL v3 Projections API
 * (`apisguru-apis-sportsdata.io-nhl-v3-projections-1.0-openapi`).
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
  { method: "GET", path: "/{format}/InjuredPlayers", operationId: "InjuredPlayers" },
  {
    method: "GET",
    path: "/{format}/PlayerGameProjectionStatsByDate/{date}",
    operationId: "ProjectedPlayerGameStatsByDateWInjuriesDfsSalaries",
  },
  {
    method: "GET",
    path: "/{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
    operationId: "ProjectedPlayerGameStatsByPlayerWInjuriesDfsSalaries",
  },
  {
    method: "GET",
    path: "/{format}/StartingGoaltendersByDate/{date}",
    operationId: "StartingGoaltendersByDate",
  },
];

/** Serialization requested from the API. */
export type ResponseFormat = "JSON" | "XML";

/** Payload produced for a serialization: `XML` yields text, `JSON` yields `T`. */
export type Payload<F extends ResponseFormat, T> = F extends "XML" ? string : T;

/** Format selector accepted by every endpoint. */
export type FormatParams<F extends ResponseFormat = ResponseFormat> = { format?: F };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link NhlProjectionsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key for the API. */
  apiKey?: string;
  /** Where to place the subscription key (default `header`). */
  authMode?: "header" | "query";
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

/** A DFS slate game entry. */
export interface DfsSlateGame {
  Game?: Game;
  GameID?: number | null;
  OperatorGameID?: number | null;
  RemovedByOperator?: boolean | null;
  SlateGameID: number;
  SlateID: number;
}

/** A DFS slate player entry. */
export interface DfsSlatePlayer {
  OperatorPlayerID?: string | null;
  OperatorPlayerName?: string | null;
  OperatorPosition?: string | null;
  OperatorRosterSlots?: (string | null)[] | null;
  OperatorSalary?: number | null;
  OperatorSlatePlayerID?: string | null;
  PlayerGameProjectionStatID?: number | null;
  PlayerID?: number | null;
  RemovedByOperator?: boolean | null;
  SlateGameID?: number | null;
  SlateID: number;
  SlatePlayerID: number;
  Team?: string | null;
  TeamID?: number | null;
}

/** A DFS slate with its games and playable players. */
export interface DfsSlate {
  DfsSlateGames?: DfsSlateGame[] | null;
  DfsSlatePlayers?: DfsSlatePlayer[] | null;
  IsMultiDaySlate?: boolean | null;
  NumberOfGames?: number | null;
  Operator?: string | null;
  OperatorDay?: string | null;
  OperatorGameType?: string | null;
  OperatorName?: string | null;
  OperatorSlateID?: number | null;
  OperatorStartTime?: string | null;
  RemovedByOperator?: boolean | null;
  SalaryCap?: number | null;
  SlateID: number;
  SlateRosterSlots?: (string | null)[] | null;
}

/** A scoring play inside a period. */
export interface ScoringPlay {
  AllowedByTeamID?: number | null;
  AssistedByPlayerID1?: number | null;
  AssistedByPlayerID2?: number | null;
  AwayTeamScore?: number | null;
  EmptyNet?: boolean | null;
  HomeTeamScore?: number | null;
  PeriodID: number;
  PowerPlay?: boolean | null;
  ScoredByPlayerID?: number | null;
  ScoredByTeamID?: number | null;
  ScoringPlayID: number;
  Sequence?: number | null;
  ShortHanded?: boolean | null;
  TimeRemainingMinutes?: number | null;
  TimeRemainingSeconds?: number | null;
}

/** A penalty inside a period. */
export interface Penalty {
  BenchPenaltyServedByPlayerID?: number | null;
  Description?: string | null;
  DrawnByPlayerID?: number | null;
  DrawnByTeamID?: number | null;
  IsBenchPenalty?: boolean | null;
  PenalizedPlayerID?: number | null;
  PenalizedTeamID?: number | null;
  PenaltyID: number;
  PenaltyMinutes?: number | null;
  PeriodID: number;
  Sequence?: number | null;
  TimeRemainingMinutes?: number | null;
  TimeRemainingSeconds?: number | null;
}

/** A single period of a game. */
export interface Period {
  AwayScore?: number | null;
  GameID: number;
  HomeScore?: number | null;
  Name?: string | null;
  Penalties?: Penalty[] | null;
  PeriodID: number;
  ScoringPlays?: ScoringPlay[] | null;
}

/** Playoff series metadata attached to a game. */
export interface Series {
  AwayTeamWins: number;
  GameNumber: number;
  HomeTeamWins: number;
  MaxLength: number;
}

/** A scheduled or completed NHL game. */
export interface Game {
  Attendance?: number | null;
  AwayRotationNumber?: number | null;
  AwayTeam?: string | null;
  AwayTeamID: number;
  AwayTeamMoneyLine?: number | null;
  AwayTeamScore?: number | null;
  Channel?: string | null;
  DateTime?: string | null;
  DateTimeUTC?: string | null;
  Day?: string | null;
  GameEndDateTime?: string | null;
  GameID: number;
  GlobalAwayTeamID: number;
  GlobalGameID: number;
  GlobalHomeTeamID: number;
  HomeRotationNumber?: number | null;
  HomeTeam?: string | null;
  HomeTeamID: number;
  HomeTeamMoneyLine?: number | null;
  HomeTeamScore?: number | null;
  IsClosed?: boolean | null;
  LastPlay?: string | null;
  NeutralVenue?: boolean | null;
  OverPayout?: number | null;
  OverUnder?: number | null;
  Period?: string | null;
  Periods?: Period[] | null;
  PointSpread?: number | null;
  PointSpreadAwayTeamMoneyLine?: number | null;
  PointSpreadHomeTeamMoneyLine?: number | null;
  Season: number;
  SeasonType: number;
  SeriesInfo?: Series;
  StadiumID?: number | null;
  Status?: string | null;
  TimeRemainingMinutes?: number | null;
  TimeRemainingSeconds?: number | null;
  UnderPayout?: number | null;
  Updated?: string | null;
}

/** A player record, including injury details when reported. */
export interface Player {
  BirthCity?: string | null;
  BirthDate?: string | null;
  BirthState?: string | null;
  Catches?: string | null;
  DepthChartOrder?: number | null;
  DepthChartPosition?: string | null;
  DraftKingsName?: string | null;
  DraftKingsPlayerID?: number | null;
  FanDuelName?: string | null;
  FanDuelPlayerID?: number | null;
  FantasyAlarmPlayerID?: number | null;
  FantasyDraftName?: string | null;
  FantasyDraftPlayerID?: number | null;
  FirstName?: string | null;
  GlobalTeamID?: number | null;
  Height?: number | null;
  InjuryBodyPart?: string | null;
  InjuryNotes?: string | null;
  InjuryStartDate?: string | null;
  InjuryStatus?: string | null;
  Jersey?: number | null;
  LastName?: string | null;
  PhotoUrl?: string | null;
  PlayerID: number;
  Position?: string | null;
  RotoWirePlayerID?: number | null;
  RotoworldPlayerID?: number | null;
  Shoots?: string | null;
  SportRadarPlayerID?: string | null;
  SportsDirectPlayerID?: number | null;
  StatsPlayerID?: number | null;
  Status?: string | null;
  Team?: string | null;
  TeamID?: number | null;
  UsaTodayHeadshotNoBackgroundUpdated?: string | null;
  UsaTodayHeadshotNoBackgroundUrl?: string | null;
  UsaTodayHeadshotUpdated?: string | null;
  UsaTodayHeadshotUrl?: string | null;
  UsaTodayPlayerID?: number | null;
  Weight?: number | null;
  XmlTeamPlayerID?: number | null;
  YahooName?: string | null;
  YahooPlayerID?: number | null;
}

/** A projected player game stat line with injuries and DFS salaries. */
export interface PlayerGameProjection {
  Assists?: number | null;
  BenchPenaltyMinutes?: number | null;
  Blocks?: number | null;
  DateTime?: string | null;
  Day?: string | null;
  DraftKingsPosition?: string | null;
  DraftKingsSalary?: number | null;
  EmptyNetGoals?: number | null;
  FaceoffsLost?: number | null;
  FaceoffsWon?: number | null;
  FanDuelPosition?: string | null;
  FanDuelSalary?: number | null;
  FantasyDataSalary?: number | null;
  FantasyDraftPosition?: string | null;
  FantasyDraftSalary?: number | null;
  FantasyPoints?: number | null;
  FantasyPointsDraftKings?: number | null;
  FantasyPointsFanDuel?: number | null;
  FantasyPointsFantasyDraft?: number | null;
  FantasyPointsYahoo?: number | null;
  GameID?: number | null;
  Games?: number | null;
  Giveaways?: number | null;
  GlobalGameID?: number | null;
  GlobalOpponentID?: number | null;
  GlobalTeamID?: number | null;
  Goals?: number | null;
  GoaltendingGoalsAgainst?: number | null;
  GoaltendingLosses?: number | null;
  GoaltendingMinutes?: number | null;
  GoaltendingOvertimeLosses?: number | null;
  GoaltendingSaves?: number | null;
  GoaltendingSeconds?: number | null;
  GoaltendingShotsAgainst?: number | null;
  GoaltendingShutouts?: number | null;
  GoaltendingWins?: number | null;
  HatTricks?: number | null;
  Hits?: number | null;
  HomeOrAway?: string | null;
  InjuryBodyPart?: string | null;
  InjuryNotes?: string | null;
  InjuryStartDate?: string | null;
  InjuryStatus?: string | null;
  IsGameOver: boolean;
  Minutes?: number | null;
  Name?: string | null;
  Opponent?: string | null;
  OpponentID?: number | null;
  OpponentPositionRank?: number | null;
  OpponentRank?: number | null;
  PenaltyMinutes?: number | null;
  PlayerID?: number | null;
  PlusMinus?: number | null;
  Position?: string | null;
  PowerPlayAssists?: number | null;
  PowerPlayGoals?: number | null;
  Season?: number | null;
  SeasonType?: number | null;
  Seconds?: number | null;
  Shifts?: number | null;
  ShootoutGoals?: number | null;
  ShortHandedAssists?: number | null;
  ShortHandedGoals?: number | null;
  ShotsOnGoal?: number | null;
  Started?: number | null;
  StatID: number;
  Takeaways?: number | null;
  Team?: string | null;
  TeamID?: number | null;
  Updated?: string | null;
  YahooPosition?: string | null;
  YahooSalary?: number | null;
}

/** A goaltender entry with confirmation state. */
export interface Goaltender {
  Confirmed: boolean;
  FirstName?: string | null;
  Jersey?: number | null;
  LastName?: string | null;
  PlayerID: number;
  Team?: string | null;
  TeamID: number;
}

/** Projected and confirmed starting goaltenders for a game. */
export interface StartingGoaltenders {
  AwayGoaltender?: Goaltender;
  AwayTeam?: string | null;
  AwayTeamID?: number | null;
  DateTime?: string | null;
  Day?: string | null;
  GameID: number;
  HomeGoaltender?: Goaltender;
  HomeTeam?: string | null;
  HomeTeamID?: number | null;
  Season: number;
  SeasonType: number;
  Status?: string | null;
}

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/nhl/projections";
const SUBSCRIPTION_HEADER = "Ocp-Apim-Subscription-Key";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function parsePayload(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const looksJson = contentType.includes("json") || /^[[{]/.test(text.trim());
  if (!looksJson) {
    return text;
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
 * Typed client for the NHL v3 Projections API.
 *
 * @example
 * const client = new NhlProjectionsClient({ apiKey: process.env.SUBSCRIPTION_KEY });
 * const players = await client.injuredPlayers();
 */
export class NhlProjectionsClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly authMode: "header" | "query";
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.authMode = options.authMode ?? "header";
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const rootPath = baseUrl.pathname.endsWith("/") ? baseUrl.pathname : `${baseUrl.pathname}/`;
    if (url.pathname !== baseUrl.pathname && !url.pathname.startsWith(rootPath)) {
      throw new Error("Path traversal blocked");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /{format}/DfsSlatesByDate/{date}` — DFS slates for a date. */
  async dfsSlatesByDate<F extends ResponseFormat = "JSON">(
    date: string,
    params: FormatParams<F> = {},
    options: RequestOptions = {}
  ): Promise<Payload<F, DfsSlate[]>> {
    return this.request<Payload<F, DfsSlate[]>>(
      "/{format}/DfsSlatesByDate/{date}",
      { format: params.format ?? "JSON", date },
      options
    );
  }

  /** `GET /{format}/InjuredPlayers` — every currently injured player. */
  async injuredPlayers<F extends ResponseFormat = "JSON">(
    params: FormatParams<F> = {},
    options: RequestOptions = {}
  ): Promise<Payload<F, Player[]>> {
    return this.request<Payload<F, Player[]>>(
      "/{format}/InjuredPlayers",
      { format: params.format ?? "JSON" },
      options
    );
  }

  /** `GET /{format}/PlayerGameProjectionStatsByDate/{date}` — projections for a date. */
  async projectedPlayerGameStatsByDate<F extends ResponseFormat = "JSON">(
    date: string,
    params: FormatParams<F> = {},
    options: RequestOptions = {}
  ): Promise<Payload<F, PlayerGameProjection[]>> {
    return this.request<Payload<F, PlayerGameProjection[]>>(
      "/{format}/PlayerGameProjectionStatsByDate/{date}",
      { format: params.format ?? "JSON", date },
      options
    );
  }

  /** `GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}` — one player's projection. */
  async projectedPlayerGameStatsByPlayer<F extends ResponseFormat = "JSON">(
    date: string,
    playerId: string | number,
    params: FormatParams<F> = {},
    options: RequestOptions = {}
  ): Promise<Payload<F, PlayerGameProjection>> {
    return this.request<Payload<F, PlayerGameProjection>>(
      "/{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
      { format: params.format ?? "JSON", date, playerid: String(playerId) },
      options
    );
  }

  /** `GET /{format}/StartingGoaltendersByDate/{date}` — projected and confirmed starters. */
  async startingGoaltendersByDate<F extends ResponseFormat = "JSON">(
    date: string,
    params: FormatParams<F> = {},
    options: RequestOptions = {}
  ): Promise<Payload<F, StartingGoaltenders[]>> {
    return this.request<Payload<F, StartingGoaltenders[]>>(
      "/{format}/StartingGoaltendersByDate/{date}",
      { format: params.format ?? "JSON", date },
      options
    );
  }

  private async request<T>(
    pathTemplate: string,
    pathParams: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
    const query: Record<string, QueryValue> = {};
    if (this.apiKey !== undefined && this.authMode === "query") {
      query["key"] = this.apiKey;
    }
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
        if (this.apiKey !== undefined && this.authMode === "header") {
          headers.set(SUBSCRIPTION_HEADER, sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        const contentType = response.headers.get("Content-Type") ?? "";
        const parsed = parsePayload(text, contentType, response.ok);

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

/** Convenience factory mirroring `new NhlProjectionsClient(options)`. */
export function createClient(options: ClientOptions = {}): NhlProjectionsClient {
  return new NhlProjectionsClient(options);
}
