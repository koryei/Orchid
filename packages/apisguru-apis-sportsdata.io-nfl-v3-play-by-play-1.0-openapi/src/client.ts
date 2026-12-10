/**
 * Zero-dependency TypeScript SDK for the NFL v3 Play-by-Play API
 * (`apisguru-apis-sportsdata.io-nfl-v3-play-by-play-1.0-openapi`).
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
  { method: "GET", path: "/{format}/PlayByPlay/{season}/{week}/{hometeam}", operationId: "PlayByPlay" },
  { method: "GET", path: "/{format}/PlayByPlayDelta/{season}/{week}/{minutes}", operationId: "PlayByPlayDelta" },
  { method: "GET", path: "/{format}/SimulatedPlayByPlay/{numberofplays}", operationId: "PlayByPlaySimulation" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Response encoding supported by the API (`XML` is the document default, `JSON` is decoded here). */
export type Format = "JSON" | "XML";

/** Player statistics recorded for a single play. */
export interface PlayStat {
  readonly PlayStatID?: number;
  readonly PlayID?: number;
  readonly PlayerID?: number;
  readonly Sequence?: number;
  readonly Name?: string | null;
  readonly Team?: string | null;
  readonly Opponent?: string | null;
  readonly HomeOrAway?: string | null;
  readonly Direction?: string | null;
  readonly Created?: string | null;
  readonly Updated?: string | null;
  readonly AssistedTackles?: number | null;
  readonly SoloTackles?: number | null;
  readonly TacklesForLoss?: number | null;
  readonly Sacks?: number | null;
  readonly SackYards?: number | null;
  readonly Safeties?: number | null;
  readonly PassesDefended?: number | null;
  readonly Penalties?: number | null;
  readonly PenaltyYards?: number | null;
  readonly Fumbles?: number | null;
  readonly FumblesForced?: number | null;
  readonly FumblesLost?: number | null;
  readonly FumblesRecovered?: number | null;
  readonly FumbleReturnYards?: number | null;
  readonly FumbleReturnTouchdowns?: number | null;
  readonly Interceptions?: number | null;
  readonly InterceptionReturnYards?: number | null;
  readonly InterceptionReturnTouchdowns?: number | null;
  readonly PassingAttempts?: number | null;
  readonly PassingCompletions?: number | null;
  readonly PassingInterceptions?: number | null;
  readonly PassingSacks?: number | null;
  readonly PassingSackYards?: number | null;
  readonly PassingTouchdowns?: number | null;
  readonly PassingYards?: number | null;
  readonly RushingAttempts?: number | null;
  readonly RushingTouchdowns?: number | null;
  readonly RushingYards?: number | null;
  readonly Receptions?: number | null;
  readonly ReceivingTargets?: number | null;
  readonly ReceivingTouchdowns?: number | null;
  readonly ReceivingYards?: number | null;
  readonly Kickoffs?: number | null;
  readonly KickoffYards?: number | null;
  readonly KickoffTouchbacks?: number | null;
  readonly KickReturns?: number | null;
  readonly KickReturnYards?: number | null;
  readonly KickReturnTouchdowns?: number | null;
  readonly Punts?: number | null;
  readonly PuntYards?: number | null;
  readonly PuntTouchbacks?: number | null;
  readonly PuntsHadBlocked?: number | null;
  readonly PuntReturns?: number | null;
  readonly PuntReturnYards?: number | null;
  readonly PuntReturnTouchdowns?: number | null;
  readonly FieldGoalsAttempted?: number | null;
  readonly FieldGoalsMade?: number | null;
  readonly FieldGoalsYards?: number | null;
  readonly FieldGoalsHadBlocked?: number | null;
  readonly FieldGoalReturns?: number | null;
  readonly FieldGoalReturnYards?: number | null;
  readonly FieldGoalReturnTouchdowns?: number | null;
  readonly ExtraPointsAttempted?: number | null;
  readonly ExtraPointsMade?: number | null;
  readonly ExtraPointsHadBlocked?: number | null;
  readonly TwoPointConversionAttempts?: number | null;
  readonly TwoPointConversionPasses?: number | null;
  readonly TwoPointConversionReceptions?: number | null;
  readonly TwoPointConversionReturns?: number | null;
  readonly TwoPointConversionRuns?: number | null;
  readonly BlockedKicks?: number | null;
  readonly BlockedKickReturns?: number | null;
  readonly BlockedKickReturnYards?: number | null;
  readonly BlockedKickReturnTouchdowns?: number | null;
}

/** The scoring play attached to a play, when the play produced points. */
export interface ScoringPlay {
  readonly ScoringPlayID?: number;
  readonly ScoreID?: number;
  readonly Season?: number;
  readonly SeasonType?: number;
  readonly Week?: number;
  readonly Sequence?: number | null;
  readonly Team?: string | null;
  readonly Quarter?: string | null;
  readonly HomeTeam?: string | null;
  readonly AwayTeam?: string | null;
  readonly HomeScore?: number | null;
  readonly AwayScore?: number | null;
  readonly PlayDescription?: string | null;
  readonly TimeRemaining?: string | null;
  readonly Date?: string | null;
  readonly GameKey?: string | null;
}

/** A single play from the play-by-play feed. */
export interface Play {
  readonly PlayID?: number;
  readonly QuarterID?: number;
  readonly Sequence?: number | null;
  readonly QuarterName?: string | null;
  readonly Type?: string | null;
  readonly Description?: string | null;
  readonly Team?: string | null;
  readonly Opponent?: string | null;
  readonly Down?: number | null;
  readonly Distance?: number | null;
  readonly YardLine?: number | null;
  readonly YardLineTerritory?: string | null;
  readonly YardsToEndZone?: number | null;
  readonly YardsGained?: number | null;
  readonly TimeRemainingMinutes?: number | null;
  readonly TimeRemainingSeconds?: number | null;
  readonly PlayTime?: string | null;
  readonly IsScoringPlay?: boolean | null;
  readonly ScoringPlay?: ScoringPlay;
  readonly PlayStats?: readonly PlayStat[];
  readonly Created?: string | null;
  readonly Updated?: string | null;
}

/** Per-quarter score summary. */
export interface Quarter {
  readonly QuarterID?: number;
  readonly ScoreID?: number;
  readonly Number?: number;
  readonly Name?: string | null;
  readonly Description?: string | null;
  readonly HomeTeamScore?: number | null;
  readonly AwayTeamScore?: number | null;
  readonly Created?: string | null;
  readonly Updated?: string | null;
}

/** Stadium metadata embedded in the score. */
export interface Stadium {
  readonly StadiumID?: number;
  readonly Name?: string | null;
  readonly City?: string | null;
  readonly State?: string | null;
  readonly Country?: string | null;
  readonly Capacity?: number | null;
  readonly PlayingSurface?: string | null;
  readonly Type?: string | null;
  readonly GeoLat?: number | null;
  readonly GeoLong?: number | null;
}

/** Game score and clock state. */
export interface Score {
  readonly ScoreID?: number;
  readonly Season?: number;
  readonly SeasonType?: number;
  readonly Week?: number;
  readonly Attendance?: number;
  readonly HomeTeam?: string | null;
  readonly AwayTeam?: string | null;
  readonly HomeTeamID?: number | null;
  readonly AwayTeamID?: number | null;
  readonly HomeScore?: number | null;
  readonly AwayScore?: number | null;
  readonly HomeScoreOvertime?: number | null;
  readonly AwayScoreOvertime?: number | null;
  readonly HomeScoreQuarter1?: number | null;
  readonly HomeScoreQuarter2?: number | null;
  readonly HomeScoreQuarter3?: number | null;
  readonly HomeScoreQuarter4?: number | null;
  readonly AwayScoreQuarter1?: number | null;
  readonly AwayScoreQuarter2?: number | null;
  readonly AwayScoreQuarter3?: number | null;
  readonly AwayScoreQuarter4?: number | null;
  readonly HomeTimeouts?: number | null;
  readonly AwayTimeouts?: number | null;
  readonly HomeRotationNumber?: number | null;
  readonly AwayRotationNumber?: number | null;
  readonly HomeTeamMoneyLine?: number | null;
  readonly AwayTeamMoneyLine?: number | null;
  readonly GlobalHomeTeamID?: number | null;
  readonly GlobalAwayTeamID?: number | null;
  readonly GlobalGameID?: number | null;
  readonly GameKey?: string | null;
  readonly Date?: string | null;
  readonly DateTime?: string | null;
  readonly DateTimeUTC?: string | null;
  readonly Day?: string | null;
  readonly GameEndDateTime?: string | null;
  readonly LastUpdated?: string | null;
  readonly Status?: string | null;
  readonly Quarter?: string | null;
  readonly QuarterDescription?: string | null;
  readonly TimeRemaining?: string | null;
  readonly Down?: number | null;
  readonly Distance?: string | null;
  readonly DownAndDistance?: string | null;
  readonly Possession?: string | null;
  readonly RedZone?: string | null;
  readonly YardLine?: number | null;
  readonly YardLineTerritory?: string | null;
  readonly LastPlay?: string | null;
  readonly Channel?: string | null;
  readonly Canceled?: boolean | null;
  readonly Closed?: boolean | null;
  readonly NeutralVenue?: boolean | null;
  readonly HasStarted?: boolean;
  readonly Has1stQuarterStarted?: boolean;
  readonly Has2ndQuarterStarted?: boolean;
  readonly Has3rdQuarterStarted?: boolean;
  readonly Has4thQuarterStarted?: boolean;
  readonly IsInProgress?: boolean;
  readonly IsOver?: boolean;
  readonly IsOvertime?: boolean;
  readonly PointSpread?: number | null;
  readonly PointSpreadHomeTeamMoneyLine?: number | null;
  readonly PointSpreadAwayTeamMoneyLine?: number | null;
  readonly OverUnder?: number | null;
  readonly OverPayout?: number | null;
  readonly UnderPayout?: number | null;
  readonly ForecastDescription?: string | null;
  readonly ForecastTempHigh?: number | null;
  readonly ForecastTempLow?: number | null;
  readonly ForecastWindChill?: number | null;
  readonly ForecastWindSpeed?: number | null;
  readonly RefereeID?: number | null;
  readonly StadiumID?: number | null;
  readonly StadiumDetails?: Stadium;
  readonly GeoLat?: number | null;
  readonly GeoLong?: number | null;
}

/** Full play-by-play payload for one game. */
export interface PlayByPlay {
  readonly Plays?: readonly Play[];
  readonly Quarters?: readonly Quarter[];
  readonly Score?: Score;
}

/** Parameters for `GET /{format}/PlayByPlay/{season}/{week}/{hometeam}`. */
export interface PlayByPlayParams {
  readonly season: string;
  readonly week: string;
  readonly hometeam: string;
  readonly format?: Format;
}

/** Parameters for `GET /{format}/PlayByPlayDelta/{season}/{week}/{minutes}`. */
export interface PlayByPlayDeltaParams {
  readonly season: string;
  readonly week: string;
  readonly minutes: string;
  readonly format?: Format;
}

/** Parameters for `GET /{format}/SimulatedPlayByPlay/{numberofplays}`. */
export interface SimulationParams {
  readonly numberofplays: string;
  readonly format?: Format;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent in the `Ocp-Apim-Subscription-Key` header. */
  subscriptionKey?: string;
  /** Key sent as the `key` query parameter (alternative to the header). */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/nfl/pbp";
const SUBSCRIPTION_HEADER = "Ocp-Apim-Subscription-Key";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PLACEHOLDER = /\{([^}]+)\}/g;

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

/**
 * Typed client for the NFL v3 Play-by-Play API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionKey: process.env.SUBSCRIPTION_KEY });
 * const feed = await client.playByPlay({ season: "2015REG", week: "1", hometeam: "WAS" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionKey: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionKey = options.subscriptionKey;
    this.apiKey = options.apiKey;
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
    query: Record<string, QueryValue> = {}
  ): URL {
    const rendered = path.replace(PATH_PLACEHOLDER, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = rendered.startsWith("/") ? rendered : `/${rendered}`;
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

  /** `GET /{format}/PlayByPlay/{season}/{week}/{hometeam}` — full play-by-play for one game. */
  async playByPlay(params: PlayByPlayParams, options: RequestOptions = {}): Promise<PlayByPlay> {
    return this.request<PlayByPlay>("GET", "/{format}/PlayByPlay/{season}/{week}/{hometeam}", {
      pathParams: {
        format: params.format ?? "JSON",
        season: params.season,
        week: params.week,
        hometeam: params.hometeam,
      },
      options,
    });
  }

  /** `GET /{format}/PlayByPlayDelta/{season}/{week}/{minutes}` — plays changed in the last N minutes. */
  async playByPlayDelta(
    params: PlayByPlayDeltaParams,
    options: RequestOptions = {}
  ): Promise<readonly PlayByPlay[]> {
    return this.request<readonly PlayByPlay[]>(
      "GET",
      "/{format}/PlayByPlayDelta/{season}/{week}/{minutes}",
      {
        pathParams: {
          format: params.format ?? "JSON",
          season: params.season,
          week: params.week,
          minutes: params.minutes,
        },
        options,
      }
    );
  }

  /** `GET /{format}/SimulatedPlayByPlay/{numberofplays}` — simulated live play-by-play. */
  async playByPlaySimulation(
    params: SimulationParams,
    options: RequestOptions = {}
  ): Promise<readonly PlayByPlay[]> {
    return this.request<readonly PlayByPlay[]>("GET", "/{format}/SimulatedPlayByPlay/{numberofplays}", {
      pathParams: { format: params.format ?? "JSON", numberofplays: params.numberofplays },
      options,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    call: {
      pathParams: Record<string, PathValue>;
      query?: Record<string, QueryValue>;
      options: RequestOptions;
    }
  ): Promise<T> {
    const query: Record<string, QueryValue> = { ...call.query, key: this.apiKey };
    const url = this.buildUrl(path, call.pathParams, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.subscriptionKey !== undefined) {
          headers.set(SUBSCRIPTION_HEADER, sanitizeHeaderValue(this.subscriptionKey));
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
        call.options.signal?.removeEventListener("abort", forwardAbort);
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
