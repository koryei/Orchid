/**
 * Zero-dependency TypeScript SDK for the SportsDataIO MLB v3 Projections API
 * (`apisguru-apis-sportsdata.io-mlb-v3-projections-1.0-openapi`).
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
  { method: "GET", path: "/{format}/DepthCharts", operationId: "DepthCharts" },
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
    path: "/{format}/PlayerSeasonProjectionStats/{season}",
    operationId: "ProjectedPlayerSeasonStatsWithAdp",
  },
  { method: "GET", path: "/{format}/StartingLineupsByDate/{date}", operationId: "StartingLineupsByDate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the projections endpoints. */
export type PathValue = string | number;

/** Response serialization understood by the API. */
export type Format = "JSON" | "XML";

/** Loosely typed API entity: documented fields plus any future ones. */
export interface ApiEntity {
  readonly [field: string]: unknown;
}

/** One row of a team depth chart. */
export interface DepthChart extends ApiEntity {
  readonly DepthChartID: number;
  readonly TeamID: number;
  readonly DepthOrder?: number | null;
  readonly Name?: string | null;
  readonly PlayerID?: number | null;
  readonly Position?: string | null;
  readonly PositionCategory?: string | null;
  readonly Updated?: string | null;
}

/** Depth chart payload for a single team. */
export interface TeamDepthChart extends ApiEntity {
  readonly TeamID: number;
  readonly DepthCharts?: DepthChart[] | null;
}

/** A player entry of a DFS slate roster. */
export interface DfsSlatePlayer extends ApiEntity {
  readonly SlateID: number;
  readonly SlatePlayerID: number;
  readonly PlayerID?: number | null;
  readonly OperatorPlayerName?: string | null;
  readonly OperatorPosition?: string | null;
  readonly OperatorSalary?: number | null;
  readonly Team?: string | null;
}

/** A game entry of a DFS slate. */
export interface DfsSlateGame extends ApiEntity {
  readonly SlateGameID: number;
  readonly SlateID: number;
  readonly GameID?: number | null;
  readonly OperatorGameID?: number | null;
}

/** A DFS slate offered by an operator. */
export interface DfsSlate extends ApiEntity {
  readonly SlateID: number;
  readonly Operator?: string | null;
  readonly OperatorName?: string | null;
  readonly OperatorDay?: string | null;
  readonly OperatorGameType?: string | null;
  readonly OperatorSlateID?: number | null;
  readonly OperatorStartTime?: string | null;
  readonly NumberOfGames?: number | null;
  readonly SalaryCap?: number | null;
  readonly IsMultiDaySlate?: boolean | null;
  readonly RemovedByOperator?: boolean | null;
  readonly DfsSlateGames?: DfsSlateGame[] | null;
  readonly DfsSlatePlayers?: DfsSlatePlayer[] | null;
  readonly SlateRosterSlots?: (string | null)[] | null;
}

/** An MLB player with biographical and injury metadata. */
export interface Player extends ApiEntity {
  readonly PlayerID: number;
  readonly TeamID?: number | null;
  readonly FirstName?: string | null;
  readonly LastName?: string | null;
  readonly Position?: string | null;
  readonly PositionCategory?: string | null;
  readonly Status?: string | null;
  readonly InjuryStatus?: string | null;
  readonly InjuryBodyPart?: string | null;
  readonly InjuryNotes?: string | null;
  readonly InjuryStartDate?: string | null;
}

/** A projected game stat line for one player. */
export interface PlayerGameProjection extends ApiEntity {
  readonly StatID: number;
  readonly IsGameOver: boolean;
  readonly PlayerID?: number | null;
  readonly Name?: string | null;
  readonly Team?: string | null;
  readonly Position?: string | null;
  readonly Opponent?: string | null;
  readonly FantasyPoints?: number | null;
  readonly DraftKingsSalary?: number | null;
  readonly FanDuelSalary?: number | null;
  readonly InjuryStatus?: string | null;
}

/** A projected season stat line for one player. */
export interface PlayerSeasonProjection extends ApiEntity {
  readonly StatID: number;
  readonly PlayerID?: number | null;
  readonly Name?: string | null;
  readonly Team?: string | null;
  readonly Position?: string | null;
  readonly AverageDraftPosition?: number | null;
  readonly AuctionValue?: number | null;
  readonly FantasyPoints?: number | null;
}

/** One starting lineup entry. */
export interface Lineup extends ApiEntity {
  readonly PlayerID: number;
  readonly TeamID: number;
  readonly FirstName?: string | null;
  readonly LastName?: string | null;
  readonly Position?: string | null;
  readonly BattingOrder?: number | null;
  readonly Confirmed?: boolean | null;
  readonly Starting?: boolean | null;
  readonly Team?: string | null;
}

/** Starting lineups for a single game. */
export interface StartingLineups extends ApiEntity {
  readonly GameID: number;
  readonly Season: number;
  readonly SeasonType: number;
  readonly AwayTeam?: string | null;
  readonly HomeTeam?: string | null;
  readonly DateTime?: string | null;
  readonly Day?: string | null;
  readonly Status?: string | null;
  readonly AwayBattingLineup?: Lineup[] | null;
  readonly HomeBattingLineup?: Lineup[] | null;
  readonly AwayStartingPitcher?: Lineup | null;
  readonly HomeStartingPitcher?: Lineup | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key for the API (header or query, see `apiKeyIn`). */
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

/** Error thrown for non-2xx responses. */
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/mlb/projections";
const SUBSCRIPTION_HEADER = "Ocp-Apim-Subscription-Key";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function assertFormat(format: string): Format {
  if (format !== "JSON" && format !== "XML") {
    throw new Error(`Unsupported format: ${format} (expected JSON or XML)`);
  }
  return format;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, values: Record<string, PathValue>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, name: string): string => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the MLB v3 Projections API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: subscriptionKey });
 * const charts = await client.depthCharts("JSON");
 */
export class OrchidClient {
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
    if (this.apiKey !== undefined && this.apiKeyIn === "query") {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  /** `GET /{format}/DepthCharts` — depth charts for all active teams. */
  async depthCharts(format: Format = "JSON", options: RequestOptions = {}): Promise<TeamDepthChart[]> {
    return this.get<TeamDepthChart[]>("/{format}/DepthCharts", { format: assertFormat(format) }, options);
  }

  /** `GET /{format}/DfsSlatesByDate/{date}` — DFS slates for a date. */
  async dfsSlatesByDate(
    date: string,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<DfsSlate[]> {
    return this.get<DfsSlate[]>(
      "/{format}/DfsSlatesByDate/{date}",
      { format: assertFormat(format), date },
      options
    );
  }

  /** `GET /{format}/InjuredPlayers` — currently injured players with details. */
  async injuredPlayers(format: Format = "JSON", options: RequestOptions = {}): Promise<Player[]> {
    return this.get<Player[]>("/{format}/InjuredPlayers", { format: assertFormat(format) }, options);
  }

  /** `GET /{format}/PlayerGameProjectionStatsByDate/{date}` — projected game stats for a date. */
  async projectedPlayerGameStatsByDate(
    date: string,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<PlayerGameProjection[]> {
    return this.get<PlayerGameProjection[]>(
      "/{format}/PlayerGameProjectionStatsByDate/{date}",
      { format: assertFormat(format), date },
      options
    );
  }

  /** `GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}` — projected game stats for a player. */
  async projectedPlayerGameStatsByPlayer(
    date: string,
    playerid: string | number,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<PlayerGameProjection[]> {
    return this.get<PlayerGameProjection[]>(
      "/{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
      { format: assertFormat(format), date, playerid },
      options
    );
  }

  /** `GET /{format}/PlayerSeasonProjectionStats/{season}` — projected season stats with ADP. */
  async projectedPlayerSeasonStats(
    season: string | number,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<PlayerSeasonProjection[]> {
    return this.get<PlayerSeasonProjection[]>(
      "/{format}/PlayerSeasonProjectionStats/{season}",
      { format: assertFormat(format), season },
      options
    );
  }

  /** `GET /{format}/StartingLineupsByDate/{date}` — starting lineups for a date. */
  async startingLineupsByDate(
    date: string,
    format: Format = "JSON",
    options: RequestOptions = {}
  ): Promise<StartingLineups[]> {
    return this.get<StartingLineups[]>(
      "/{format}/StartingLineupsByDate/{date}",
      { format: assertFormat(format), date },
      options
    );
  }

  private async get<T>(
    template: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions
  ): Promise<T> {
    return this.request<T>("GET", fillPath(template, pathParams), options);
  }

  private async request<T>(method: string, path: string, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(path);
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
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined && this.apiKeyIn === "header") {
          headers.set(SUBSCRIPTION_HEADER, sanitizeHeaderValue(this.apiKey));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text);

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
