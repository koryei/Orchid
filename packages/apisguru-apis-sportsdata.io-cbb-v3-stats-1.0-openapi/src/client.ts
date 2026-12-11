/**
 * Zero-dependency TypeScript SDK for the SportsDataIO "CBB v3 Stats" API
 * (`apisguru-apis-sportsdata.io-cbb-v3-stats-1.0-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `URLSearchParams`,
 * `Headers` and `AbortController` — no runtime npm dependencies.
 *
 * Hardened against hostile inputs: origin-override/SSRF base URLs, path
 * traversal in path parameters, prototype-polluted parameter objects, CRLF
 * header injection and subscription-key leakage in error messages.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A single operation tuple: `[method, path, operationId]`. */
type Operation = readonly [method: string, path: string, operationId: string];

/** Every operation of the CBB v3 Stats OpenAPI document. */
const OPS = {
  areAnyGamesInProgress: ["GET", "/{format}/AreAnyGamesInProgress", "AreGamesInProgress"],
  boxScore: ["GET", "/{format}/BoxScore/{gameid}", "BoxScore"],
  boxScoresByDate: ["GET", "/{format}/BoxScores/{date}", "BoxScoresByDate"],
  boxScoresByDateDelta: ["GET", "/{format}/BoxScoresDelta/{date}/{minutes}", "BoxScoresByDateDelta"],
  currentSeason: ["GET", "/{format}/CurrentSeason", "CurrentSeason"],
  schedules: ["GET", "/{format}/Games/{season}", "Schedules"],
  gamesByDate: ["GET", "/{format}/GamesByDate/{date}", "GamesByDate"],
  injuredPlayers: ["GET", "/{format}/InjuredPlayers", "InjuredPlayers"],
  leagueHierarchy: ["GET", "/{format}/LeagueHierarchy", "LeagueHierarchy"],
  playerDetailsByPlayer: ["GET", "/{format}/Player/{playerid}", "PlayerDetailsByPlayer"],
  projectedPlayerGameStatsByDate: [
    "GET",
    "/{format}/PlayerGameProjectionStatsByDate/{date}",
    "ProjectedPlayerGameStatsByDate",
  ],
  projectedPlayerGameStatsByPlayer: [
    "GET",
    "/{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
    "ProjectedPlayerGameStatsByPlayer",
  ],
  playerGameStatsByDate: ["GET", "/{format}/PlayerGameStatsByDate/{date}", "PlayerGameStatsByDate"],
  playerGameStatsByPlayer: [
    "GET",
    "/{format}/PlayerGameStatsByPlayer/{date}/{playerid}",
    "PlayerGameStatsByPlayer",
  ],
  playerGameLogsBySeason: [
    "GET",
    "/{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}",
    "PlayerGameLogsBySeason",
  ],
  playerSeasonStats: ["GET", "/{format}/PlayerSeasonStats/{season}", "PlayerSeasonStats"],
  playerSeasonStatsByPlayer: [
    "GET",
    "/{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}",
    "PlayerSeasonStatsByPlayer",
  ],
  playerSeasonStatsByTeam: [
    "GET",
    "/{format}/PlayerSeasonStatsByTeam/{season}/{team}",
    "PlayerSeasonStatsByTeam",
  ],
  playerDetailsByActive: ["GET", "/{format}/Players", "PlayerDetailsByActive"],
  playerDetailsByTeam: ["GET", "/{format}/Players/{team}", "PlayerDetailsByTeam"],
  stadiums: ["GET", "/{format}/Stadiums", "Stadiums"],
  teamGameStatsByDate: ["GET", "/{format}/TeamGameStatsByDate/{date}", "TeamGameStatsByDate"],
  teamGameLogsBySeason: [
    "GET",
    "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
    "TeamGameLogsBySeason",
  ],
  teamSeasonStats: ["GET", "/{format}/TeamSeasonStats/{season}", "TeamSeasonStats"],
  tournamentHierarchy: ["GET", "/{format}/Tournament/{season}", "TournamentHierarchy"],
  teams: ["GET", "/{format}/teams", "Teams"],
} as const satisfies Record<string, Operation>;

/** 100% of the `(METHOD, path)` pairs defined by the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.values(OPS).map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

/** Response format accepted by every operation's `{format}` path segment. */
export type ResponseFormat = "JSON" | "XML";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Values accepted for a path template segment. */
export type PathParams = Record<string, string | number | undefined>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root; defaults to the OpenAPI server `https://azure-api.sportsdata.io/v3/cbb/stats`. */
  baseUrl?: string;
  /** Subscription key sent as `Ocp-Apim-Subscription-Key` (or `key` when `apiKeyIn` is `"query"`). */
  apiKey?: string;
  /** Where the subscription key is transmitted (default `"header"`). */
  apiKeyIn?: "header" | "query";
  /** Default `{format}` path value (default `"JSON"`). */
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/cbb/stats";
const API_KEY_HEADER = "Ocp-Apim-Subscription-Key";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** `Period` schema. */
export interface Period {
  readonly PeriodID: number;
  readonly GameID: number;
  readonly Number: number;
  readonly AwayScore?: number;
  readonly HomeScore?: number;
  readonly Name?: string;
  readonly Type?: string;
}

/** `Stadium` schema. */
export interface Stadium {
  readonly StadiumID: number;
  readonly Active: boolean;
  readonly Address?: string;
  readonly Capacity?: number;
  readonly City?: string;
  readonly Country?: string;
  readonly GeoLat?: number;
  readonly GeoLong?: number;
  readonly Name?: string;
  readonly State?: string;
  readonly Zip?: string;
}

/** `Team` schema. */
export interface Team {
  readonly TeamID: number;
  readonly GlobalTeamID: number;
  readonly Active: boolean;
  readonly ApRank?: number;
  readonly Conference?: string;
  readonly ConferenceID?: number;
  readonly ConferenceLosses?: number;
  readonly ConferenceWins?: number;
  readonly Key?: string;
  readonly Losses?: number;
  readonly Name?: string;
  readonly School?: string;
  readonly ShortDisplayName?: string;
  readonly Stadium?: Stadium;
  readonly TeamLogoUrl?: string;
  readonly Wins?: number;
}

/** `Conference` schema. */
export interface Conference {
  readonly ConferenceID: number;
  readonly Name?: string;
  readonly Teams?: readonly Team[];
}

/** `Season` schema. */
export interface Season {
  readonly Season: number;
  readonly EndYear: number;
  readonly StartYear: number;
  readonly ApiSeason?: string;
  readonly Description?: string;
  readonly PostSeasonStartDate?: string;
  readonly RegularSeasonStartDate?: string;
}

/** `Game` schema. */
export interface Game {
  readonly GameID: number;
  readonly GlobalGameID: number;
  readonly Season: number;
  readonly SeasonType: number;
  readonly IsClosed: boolean;
  readonly Attendance?: number;
  readonly AwayPointSpreadPayout?: number;
  readonly AwayRotationNumber?: number;
  readonly AwayTeam?: string;
  readonly AwayTeamID?: number;
  readonly AwayTeamMoneyLine?: number;
  readonly AwayTeamPreviousGameID?: number;
  readonly AwayTeamPreviousGlobalGameID?: number;
  readonly AwayTeamScore?: number;
  readonly AwayTeamSeed?: number;
  readonly BottomTeamPreviousGameId?: number;
  readonly Bracket?: string;
  readonly Channel?: string;
  readonly DateTime?: string;
  readonly DateTimeUTC?: string;
  readonly Day?: string;
  readonly GameEndDateTime?: string;
  readonly GlobalAwayTeamID?: number;
  readonly GlobalHomeTeamID?: number;
  readonly HomePointSpreadPayout?: number;
  readonly HomeRotationNumber?: number;
  readonly HomeTeam?: string;
  readonly HomeTeamID?: number;
  readonly HomeTeamMoneyLine?: number;
  readonly HomeTeamPreviousGameID?: number;
  readonly HomeTeamPreviousGlobalGameID?: number;
  readonly HomeTeamScore?: number;
  readonly HomeTeamSeed?: number;
  readonly NeutralVenue?: boolean;
  readonly OverPayout?: number;
  readonly OverUnder?: number;
  readonly Period?: string;
  readonly Periods?: readonly Period[];
  readonly PointSpread?: number;
  readonly Round?: number;
  readonly Stadium?: Stadium;
  readonly Status?: string;
  readonly TimeRemainingMinutes?: number;
  readonly TimeRemainingSeconds?: number;
  readonly TopTeamPreviousGameId?: number;
  readonly TournamentDisplayOrder?: number;
  readonly TournamentDisplayOrderForHomeTeam?: string;
  readonly TournamentID?: number;
  readonly UnderPayout?: number;
  readonly Updated?: string;
}

/** `BoxScore` schema. */
export interface BoxScore {
  readonly Game?: Game;
  readonly Periods?: readonly Period[];
  readonly PlayerGames?: readonly PlayerGame[];
  readonly TeamGames?: readonly TeamGame[];
}

/** `Player` schema. */
export interface Player {
  readonly PlayerID: number;
  readonly BirthCity?: string;
  readonly BirthState?: string;
  readonly Class?: string;
  readonly FantasyAlarmPlayerID?: number;
  readonly FirstName?: string;
  readonly GlobalTeamID?: number;
  readonly Height?: number;
  readonly HighSchool?: string;
  readonly InjuryBodyPart?: string;
  readonly InjuryNotes?: string;
  readonly InjuryStartDate?: string;
  readonly InjuryStatus?: string;
  readonly Jersey?: number;
  readonly LastName?: string;
  readonly Position?: string;
  readonly RotoWirePlayerID?: number;
  readonly RotoworldPlayerID?: number;
  readonly SportRadarPlayerID?: string;
  readonly Team?: string;
  readonly TeamID?: number;
  readonly Weight?: number;
}

/** `PlayerGame` schema. */
export interface PlayerGame {
  readonly StatID: number;
  readonly IsGameOver: boolean;
  readonly Assists?: number;
  readonly AssistsPercentage?: number;
  readonly BlockedShots?: number;
  readonly BlocksPercentage?: number;
  readonly DateTime?: string;
  readonly Day?: string;
  readonly DefensiveRebounds?: number;
  readonly DefensiveReboundsPercentage?: number;
  readonly DraftKingsPosition?: string;
  readonly DraftKingsSalary?: number;
  readonly EffectiveFieldGoalsPercentage?: number;
  readonly FanDuelPosition?: string;
  readonly FanDuelSalary?: number;
  readonly FantasyDataSalary?: number;
  readonly FantasyPoints?: number;
  readonly FantasyPointsDraftKings?: number;
  readonly FantasyPointsFanDuel?: number;
  readonly FantasyPointsYahoo?: number;
  readonly FieldGoalsAttempted?: number;
  readonly FieldGoalsMade?: number;
  readonly FieldGoalsPercentage?: number;
  readonly FreeThrowsAttempted?: number;
  readonly FreeThrowsMade?: number;
  readonly FreeThrowsPercentage?: number;
  readonly GameID?: number;
  readonly Games?: number;
  readonly GlobalGameID?: number;
  readonly GlobalOpponentID?: number;
  readonly GlobalTeamID?: number;
  readonly HomeOrAway?: string;
  readonly InjuryBodyPart?: string;
  readonly InjuryNotes?: string;
  readonly InjuryStartDate?: string;
  readonly InjuryStatus?: string;
  readonly Minutes?: number;
  readonly Name?: string;
  readonly OffensiveRebounds?: number;
  readonly OffensiveReboundsPercentage?: number;
  readonly Opponent?: string;
  readonly OpponentID?: number;
  readonly OpponentPositionRank?: number;
  readonly OpponentRank?: number;
  readonly PersonalFouls?: number;
  readonly PlayerEfficiencyRating?: number;
  readonly PlayerID?: number;
  readonly Points?: number;
  readonly Position?: string;
  readonly Rebounds?: number;
  readonly Season?: number;
  readonly SeasonType?: number;
  readonly Steals?: number;
  readonly StealsPercentage?: number;
  readonly Team?: string;
  readonly TeamID?: number;
  readonly ThreePointersAttempted?: number;
  readonly ThreePointersMade?: number;
  readonly ThreePointersPercentage?: number;
  readonly TotalReboundsPercentage?: number;
  readonly TrueShootingAttempts?: number;
  readonly TrueShootingPercentage?: number;
  readonly TurnOversPercentage?: number;
  readonly Turnovers?: number;
  readonly TwoPointersAttempted?: number;
  readonly TwoPointersMade?: number;
  readonly TwoPointersPercentage?: number;
  readonly Updated?: string;
  readonly UsageRatePercentage?: number;
  readonly YahooPosition?: string;
  readonly YahooSalary?: number;
}

/** `PlayerGameProjection` schema (identical field set to `PlayerGame`). */
export type PlayerGameProjection = PlayerGame;

/** `PlayerSeason` schema. */
export interface PlayerSeason {
  readonly StatID: number;
  readonly Assists?: number;
  readonly AssistsPercentage?: number;
  readonly BlockedShots?: number;
  readonly BlocksPercentage?: number;
  readonly DefensiveRebounds?: number;
  readonly DefensiveReboundsPercentage?: number;
  readonly EffectiveFieldGoalsPercentage?: number;
  readonly FantasyPoints?: number;
  readonly FantasyPointsDraftKings?: number;
  readonly FantasyPointsFanDuel?: number;
  readonly FantasyPointsYahoo?: number;
  readonly FieldGoalsAttempted?: number;
  readonly FieldGoalsMade?: number;
  readonly FieldGoalsPercentage?: number;
  readonly FreeThrowsAttempted?: number;
  readonly FreeThrowsMade?: number;
  readonly FreeThrowsPercentage?: number;
  readonly Games?: number;
  readonly GlobalTeamID?: number;
  readonly Minutes?: number;
  readonly Name?: string;
  readonly OffensiveRebounds?: number;
  readonly OffensiveReboundsPercentage?: number;
  readonly PersonalFouls?: number;
  readonly PlayerEfficiencyRating?: number;
  readonly PlayerID?: number;
  readonly Points?: number;
  readonly Position?: string;
  readonly Rebounds?: number;
  readonly Season?: number;
  readonly SeasonType?: number;
  readonly Steals?: number;
  readonly StealsPercentage?: number;
  readonly Team?: string;
  readonly TeamID?: number;
  readonly ThreePointersAttempted?: number;
  readonly ThreePointersMade?: number;
  readonly ThreePointersPercentage?: number;
  readonly TotalReboundsPercentage?: number;
  readonly TrueShootingAttempts?: number;
  readonly TrueShootingPercentage?: number;
  readonly TurnOversPercentage?: number;
  readonly Turnovers?: number;
  readonly TwoPointersAttempted?: number;
  readonly TwoPointersMade?: number;
  readonly TwoPointersPercentage?: number;
  readonly Updated?: string;
  readonly UsageRatePercentage?: number;
}

/** `TeamGame` schema. */
export interface TeamGame {
  readonly StatID: number;
  readonly IsGameOver: boolean;
  readonly Assists?: number;
  readonly AssistsPercentage?: number;
  readonly BlockedShots?: number;
  readonly BlocksPercentage?: number;
  readonly ConferenceLosses?: number;
  readonly ConferenceWins?: number;
  readonly DateTime?: string;
  readonly Day?: string;
  readonly DefensiveRebounds?: number;
  readonly DefensiveReboundsPercentage?: number;
  readonly EffectiveFieldGoalsPercentage?: number;
  readonly FantasyPoints?: number;
  readonly FantasyPointsDraftKings?: number;
  readonly FantasyPointsFanDuel?: number;
  readonly FantasyPointsYahoo?: number;
  readonly FieldGoalsAttempted?: number;
  readonly FieldGoalsMade?: number;
  readonly FieldGoalsPercentage?: number;
  readonly FreeThrowsAttempted?: number;
  readonly FreeThrowsMade?: number;
  readonly FreeThrowsPercentage?: number;
  readonly GameID?: number;
  readonly Games?: number;
  readonly GlobalGameID?: number;
  readonly GlobalOpponentID?: number;
  readonly GlobalTeamID?: number;
  readonly HomeOrAway?: string;
  readonly Losses?: number;
  readonly Minutes?: number;
  readonly Name?: string;
  readonly OffensiveRebounds?: number;
  readonly OffensiveReboundsPercentage?: number;
  readonly Opponent?: string;
  readonly OpponentID?: number;
  readonly PersonalFouls?: number;
  readonly PlayerEfficiencyRating?: number;
  readonly Points?: number;
  readonly Possessions?: number;
  readonly Rebounds?: number;
  readonly Season?: number;
  readonly SeasonType?: number;
  readonly Steals?: number;
  readonly StealsPercentage?: number;
  readonly Team?: string;
  readonly TeamID?: number;
  readonly ThreePointersAttempted?: number;
  readonly ThreePointersMade?: number;
  readonly ThreePointersPercentage?: number;
  readonly TotalReboundsPercentage?: number;
  readonly TrueShootingAttempts?: number;
  readonly TrueShootingPercentage?: number;
  readonly TurnOversPercentage?: number;
  readonly Turnovers?: number;
  readonly TwoPointersAttempted?: number;
  readonly TwoPointersMade?: number;
  readonly TwoPointersPercentage?: number;
  readonly Updated?: string;
  readonly UsageRatePercentage?: number;
  readonly Wins?: number;
}

/** `TeamSeason` schema. */
export interface TeamSeason {
  readonly StatID: number;
  readonly Assists?: number;
  readonly AssistsPercentage?: number;
  readonly BlockedShots?: number;
  readonly BlocksPercentage?: number;
  readonly ConferenceLosses?: number;
  readonly ConferenceWins?: number;
  readonly DefensiveRebounds?: number;
  readonly DefensiveReboundsPercentage?: number;
  readonly EffectiveFieldGoalsPercentage?: number;
  readonly FantasyPoints?: number;
  readonly FantasyPointsDraftKings?: number;
  readonly FantasyPointsFanDuel?: number;
  readonly FantasyPointsYahoo?: number;
  readonly FieldGoalsAttempted?: number;
  readonly FieldGoalsMade?: number;
  readonly FieldGoalsPercentage?: number;
  readonly FreeThrowsAttempted?: number;
  readonly FreeThrowsMade?: number;
  readonly FreeThrowsPercentage?: number;
  readonly Games?: number;
  readonly GlobalTeamID?: number;
  readonly Losses?: number;
  readonly Minutes?: number;
  readonly Name?: string;
  readonly OffensiveRebounds?: number;
  readonly OffensiveReboundsPercentage?: number;
  readonly PersonalFouls?: number;
  readonly PlayerEfficiencyRating?: number;
  readonly Points?: number;
  readonly Possessions?: number;
  readonly Rebounds?: number;
  readonly Season?: number;
  readonly SeasonType?: number;
  readonly Steals?: number;
  readonly StealsPercentage?: number;
  readonly Team?: string;
  readonly TeamID?: number;
  readonly ThreePointersAttempted?: number;
  readonly ThreePointersMade?: number;
  readonly ThreePointersPercentage?: number;
  readonly TotalReboundsPercentage?: number;
  readonly TrueShootingAttempts?: number;
  readonly TrueShootingPercentage?: number;
  readonly TurnOversPercentage?: number;
  readonly Turnovers?: number;
  readonly TwoPointersAttempted?: number;
  readonly TwoPointersMade?: number;
  readonly TwoPointersPercentage?: number;
  readonly Updated?: string;
  readonly UsageRatePercentage?: number;
  readonly Wins?: number;
}

/** `Tournament` schema. */
export interface Tournament {
  readonly TournamentID: number;
  readonly Season: number;
  readonly Games?: readonly Game[];
  readonly LeftBottomBracketConference?: string;
  readonly LeftTopBracketConference?: string;
  readonly Location?: string;
  readonly Name?: string;
  readonly RightBottomBracketConference?: string;
  readonly RightTopBracketConference?: string;
}

const MAX_PARAM_LENGTH = 256;

/** Dangerous parameter names that would pollute `Object.prototype`. */
const FORBIDDEN_PARAM_KEYS = new Set(["__proto__", "prototype", "constructor"]);

/** Percent-encoded traversal sequences that must never reach the path. */
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;

function assertSafeParamValue(name: string, raw: string): void {
  if (raw.length > MAX_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error(`Control character in path parameter: ${name}`);
  }
  if (ENCODED_TRAVERSAL.test(raw)) {
    throw new Error(`Encoded traversal sequence in path parameter: ${name}`);
  }
  if (raw.includes("/") || raw.includes("\\") || raw.includes("..")) {
    throw new Error(`Path traversal blocked in parameter: ${name}`);
  }
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Redact secret-looking material (API keys, bearer tokens) from text. */
export function redactSecrets(text: string): string {
  return text
    .replace(/(Ocp-Apim-Subscription-Key)[=:]\s*[^\s,;]+/gi, "$1: [REDACTED]")
    .replace(/\bkey=[^&\s]+/gi, "key=[REDACTED]")
    .replace(/\bBearer\s+[^\s,;]+/gi, "Bearer [REDACTED]")
    .replace(/\bsk-[A-Za-z0-9_-]{4,}/g, "[REDACTED]");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: PathParams): string {
  const source: PathParams = {};
  for (const key of Object.keys(params)) {
    if (FORBIDDEN_PARAM_KEYS.has(key)) {
      continue;
    }
    const descriptor = Object.getOwnPropertyDescriptor(params, key);
    if (!descriptor || typeof descriptor.value === "undefined") {
      continue;
    }
    const value = descriptor.value;
    if (typeof value !== "string" && typeof value !== "number") {
      throw new Error(`Invalid path parameter type: ${key}`);
    }
    source[key] = value;
  }
  return template.replace(/\{(\w+)\}/g, (_match, name: string) => {
    if (FORBIDDEN_PARAM_KEYS.has(name)) {
      throw new Error(`Forbidden path parameter: ${name}`);
    }
    const value = source[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const raw = String(value);
    assertSafeParamValue(name, raw);
    return encodeURIComponent(raw);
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
      return text;
    }
    return text;
  }
}

/**
 * Typed client for the SportsDataIO CBB v3 Stats API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SPORTSDATA_KEY });
 * const teams = await client.teams();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly format: ResponseFormat;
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
    this.format = options.format ?? "JSON";
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for an endpoint path, filling path parameters.
   *
   * Rejects non-HTTP(S) protocols, credentials/userinfo, origin overrides
   * (`@host`, `//host`), backslash normalisation and path traversal so a
   * hostile parameter can never redirect a request to another origin.
   */
  buildUrl(template: string, params: PathParams = {}): URL {
    const merged: PathParams = { ...params };
    if (merged.format === undefined) {
      merged.format = this.format;
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username || baseUrl.password) {
      throw new Error("Credentials in base URL are not allowed");
    }
    const relative = fillPath(template, merged);
    if (relative.includes("\\") || relative.includes("://") || relative.startsWith("//")) {
      throw new Error("Host override blocked in request path");
    }
    const url = new URL(`${base}${relative.startsWith("/") ? relative : `/${relative}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username || url.password || url.host !== baseUrl.host) {
      throw new Error("Host override blocked (SSRF)");
    }
    const basePath = baseUrl.pathname.endsWith("/") ? baseUrl.pathname : `${baseUrl.pathname}/`;
    if (!url.pathname.startsWith(basePath)) {
      throw new Error("Path escape blocked (SSRF)");
    }
    const segments = url.pathname.split("/");
    if (segments.some((segment) => segment === "." || segment === "..")) {
      throw new Error("Path traversal blocked");
    }
    if (this.apiKey !== undefined && this.apiKeyIn === "query") {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  private async get<T>(op: Operation, params: PathParams, options: RequestOptions = {}): Promise<T> {
    return this.request<T>(op[0], this.buildUrl(op[1], params), options);
  }

  private async request<T>(method: string, url: URL, options: RequestOptions): Promise<T> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const callerSignal = options.signal;
      const forwardAbort = (): void => controller.abort();
      if (callerSignal) {
        if (callerSignal.aborted) {
          controller.abort();
        } else {
          callerSignal.addEventListener("abort", forwardAbort, { once: true });
        }
      }
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          if (/[\r\n\u0000]/.test(key)) {
            throw new Error("Invalid header name");
          }
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined && this.apiKeyIn === "header") {
          headers.set(API_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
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
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${url.pathname}`),
          response.status,
          parsed
        );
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
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /{format}/AreAnyGamesInProgress` */
  areGamesInProgress(params: { format?: ResponseFormat } = {}, options?: RequestOptions): Promise<boolean> {
    return this.get<boolean>(OPS.areAnyGamesInProgress, params, options);
  }

  /** `GET /{format}/BoxScore/{gameid}` */
  boxScore(
    params: { gameid: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<BoxScore> {
    return this.get<BoxScore>(OPS.boxScore, params, options);
  }

  /** `GET /{format}/BoxScores/{date}` */
  boxScoresByDate(
    params: { date: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<BoxScore[]> {
    return this.get<BoxScore[]>(OPS.boxScoresByDate, params, options);
  }

  /** `GET /{format}/BoxScoresDelta/{date}/{minutes}` */
  boxScoresByDateDelta(
    params: { date: string; minutes: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<BoxScore[]> {
    return this.get<BoxScore[]>(OPS.boxScoresByDateDelta, params, options);
  }

  /** `GET /{format}/CurrentSeason` */
  currentSeason(params: { format?: ResponseFormat } = {}, options?: RequestOptions): Promise<Season> {
    return this.get<Season>(OPS.currentSeason, params, options);
  }

  /** `GET /{format}/Games/{season}` */
  schedules(
    params: { season: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<Game[]> {
    return this.get<Game[]>(OPS.schedules, params, options);
  }

  /** `GET /{format}/GamesByDate/{date}` */
  gamesByDate(
    params: { date: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<Game[]> {
    return this.get<Game[]>(OPS.gamesByDate, params, options);
  }

  /** `GET /{format}/InjuredPlayers` */
  injuredPlayers(params: { format?: ResponseFormat } = {}, options?: RequestOptions): Promise<Player[]> {
    return this.get<Player[]>(OPS.injuredPlayers, params, options);
  }

  /** `GET /{format}/LeagueHierarchy` */
  leagueHierarchy(
    params: { format?: ResponseFormat } = {},
    options?: RequestOptions
  ): Promise<Conference[]> {
    return this.get<Conference[]>(OPS.leagueHierarchy, params, options);
  }

  /** `GET /{format}/Player/{playerid}` */
  playerDetailsByPlayer(
    params: { playerid: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<Player> {
    return this.get<Player>(OPS.playerDetailsByPlayer, params, options);
  }

  /** `GET /{format}/PlayerGameProjectionStatsByDate/{date}` */
  projectedPlayerGameStatsByDate(
    params: { date: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<PlayerGameProjection[]> {
    return this.get<PlayerGameProjection[]>(OPS.projectedPlayerGameStatsByDate, params, options);
  }

  /** `GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}` */
  projectedPlayerGameStatsByPlayer(
    params: { date: string; playerid: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<PlayerGameProjection> {
    return this.get<PlayerGameProjection>(OPS.projectedPlayerGameStatsByPlayer, params, options);
  }

  /** `GET /{format}/PlayerGameStatsByDate/{date}` */
  playerGameStatsByDate(
    params: { date: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<PlayerGame[]> {
    return this.get<PlayerGame[]>(OPS.playerGameStatsByDate, params, options);
  }

  /** `GET /{format}/PlayerGameStatsByPlayer/{date}/{playerid}` */
  playerGameStatsByPlayer(
    params: { date: string; playerid: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<PlayerGame> {
    return this.get<PlayerGame>(OPS.playerGameStatsByPlayer, params, options);
  }

  /** `GET /{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}` */
  playerGameLogsBySeason(
    params: { season: string; playerid: string; numberofgames: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<PlayerGame[]> {
    return this.get<PlayerGame[]>(OPS.playerGameLogsBySeason, params, options);
  }

  /** `GET /{format}/PlayerSeasonStats/{season}` */
  playerSeasonStats(
    params: { season: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<PlayerSeason[]> {
    return this.get<PlayerSeason[]>(OPS.playerSeasonStats, params, options);
  }

  /** `GET /{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}` */
  playerSeasonStatsByPlayer(
    params: { season: string; playerid: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<PlayerSeason> {
    return this.get<PlayerSeason>(OPS.playerSeasonStatsByPlayer, params, options);
  }

  /** `GET /{format}/PlayerSeasonStatsByTeam/{season}/{team}` */
  playerSeasonStatsByTeam(
    params: { season: string; team: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<PlayerSeason[]> {
    return this.get<PlayerSeason[]>(OPS.playerSeasonStatsByTeam, params, options);
  }

  /** `GET /{format}/Players` */
  playerDetailsByActive(
    params: { format?: ResponseFormat } = {},
    options?: RequestOptions
  ): Promise<Player[]> {
    return this.get<Player[]>(OPS.playerDetailsByActive, params, options);
  }

  /** `GET /{format}/Players/{team}` */
  playerDetailsByTeam(
    params: { team: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<Player[]> {
    return this.get<Player[]>(OPS.playerDetailsByTeam, params, options);
  }

  /** `GET /{format}/Stadiums` */
  stadiums(params: { format?: ResponseFormat } = {}, options?: RequestOptions): Promise<Stadium[]> {
    return this.get<Stadium[]>(OPS.stadiums, params, options);
  }

  /** `GET /{format}/TeamGameStatsByDate/{date}` */
  teamGameStatsByDate(
    params: { date: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<TeamGame[]> {
    return this.get<TeamGame[]>(OPS.teamGameStatsByDate, params, options);
  }

  /** `GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}` */
  teamGameLogsBySeason(
    params: { season: string; teamid: string; numberofgames: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<TeamGame[]> {
    return this.get<TeamGame[]>(OPS.teamGameLogsBySeason, params, options);
  }

  /** `GET /{format}/TeamSeasonStats/{season}` */
  teamSeasonStats(
    params: { season: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<TeamSeason[]> {
    return this.get<TeamSeason[]>(OPS.teamSeasonStats, params, options);
  }

  /** `GET /{format}/Tournament/{season}` */
  tournamentHierarchy(
    params: { season: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<Tournament> {
    return this.get<Tournament>(OPS.tournamentHierarchy, params, options);
  }

  /** `GET /{format}/teams` */
  teams(params: { format?: ResponseFormat } = {}, options?: RequestOptions): Promise<Team[]> {
    return this.get<Team[]>(OPS.teams, params, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
