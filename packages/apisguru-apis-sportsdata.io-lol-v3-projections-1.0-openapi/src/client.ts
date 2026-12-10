/**
 * Zero-dependency TypeScript SDK for the SportsData LoL v3 Projections API.
 * Pure Web Standards only: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Response format accepted by every path template. */
export type ResponseFormat = "json" | "xml";

export interface DfsSlateGame {
  Game?: Game;
  GameID?: number;
  OperatorGameID?: number;
  RemovedByOperator?: boolean;
  SlateGameID: number;
  SlateID: number;
}

export interface DfsSlatePlayer {
  OperatorPlayerID?: string;
  OperatorPlayerName?: string;
  OperatorPosition?: string;
  OperatorRosterSlots?: Array<string | null>;
  OperatorSalary?: number;
  OperatorSlatePlayerID?: string;
  PlayerGameProjectionStatID?: number;
  PlayerID?: number;
  RemovedByOperator?: boolean;
  SlateGameID?: number;
  SlateID: number;
  SlatePlayerID: number;
  Team?: string;
  TeamID?: number;
}

export interface DfsSlate {
  DfsSlateGames?: DfsSlateGame[];
  DfsSlatePlayers?: DfsSlatePlayer[];
  IsMultiDaySlate?: boolean;
  NumberOfGames?: number;
  Operator?: string;
  OperatorDay?: string;
  OperatorGameType?: string;
  OperatorName?: string;
  OperatorSlateID?: number;
  OperatorStartTime?: string;
  RemovedByOperator?: boolean;
  SalaryCap?: number;
  SlateID: number;
  SlateRosterSlots?: Array<string | null>;
  VideoGameId?: number;
}

export interface Game {
  BestOf?: string;
  DateTime?: string;
  Day?: string;
  DrawMoneyLine?: number;
  GameId: number;
  Group?: string;
  IsClosed?: boolean;
  PointSpread?: number;
  RoundId: number;
  Season: number;
  SeasonType: number;
  Status?: string;
  TeamAId?: number;
  TeamAKey?: string;
  TeamAMoneyLine?: number;
  TeamAName?: string;
  TeamAPointSpreadPayout?: number;
  TeamAScore?: number;
  TeamBId?: number;
  TeamBKey?: string;
  TeamBMoneyLine?: number;
  TeamBName?: string;
  TeamBPointSpreadPayout?: number;
  TeamBScore?: number;
  Updated?: string;
  UpdatedUtc?: string;
  VenueId?: number;
  VenueType?: string;
  Week?: number;
  Winner?: string;
}

export interface PlayerGameProjection {
  Assists?: number;
  CombatPlayerScore?: number;
  DateTime?: string;
  Day?: string;
  Deaths?: number;
  DoubleKills?: number;
  FantasyPoints?: number;
  GameId: number;
  Games: number;
  GoldEarned?: number;
  GoldSpent?: number;
  InhibitorKills?: number;
  IsClosed: boolean;
  KillingSpree?: number;
  Kills?: number;
  LargestCriticalStrike?: number;
  LargestKillingSpree?: number;
  LargestMultiKill?: number;
  LongestTimeSpentLiving?: number;
  MagicDamageDealt?: number;
  MagicDamageDealtToChampions?: number;
  MagicDamageTaken?: number;
  MatchName?: string;
  Matches: number;
  Name?: string;
  NeutralMinionsKIlled?: number;
  NeutralMinionsKIlledTeamJungle?: number;
  NeutralMinionsKilledEnemyJungle?: number;
  ObjectivePlayerScore?: number;
  Opponent?: string;
  OpponentId: number;
  PentaKills?: number;
  PhysicalDamageDealt?: number;
  PhysicalDamageDealtToChampions?: number;
  PhysicalDamageTaken?: number;
  PlayerId: number;
  Position?: string;
  QuadraKills?: number;
  SightWardsBoughtInGame?: number;
  Team?: string;
  TeamId?: number;
  TenKillsOrAssists?: number;
  TotalDamageDealt?: number;
  TotalDamageDealtToChampions?: number;
  TotalDamageTaken?: number;
  TotalHeal?: number;
  TotalMinionsKilled?: number;
  TotalPlayerScore?: number;
  TotalTimeCrowdControlDealt?: number;
  TotalUnitsHealed?: number;
  TripleKills?: number;
  TrueDamageDealt?: number;
  TrueDamageDealtToChampions?: number;
  TrueDamageTaken?: number;
  TurretKills?: number;
  UnrealKills?: number;
  Updated?: string;
  VisionWardsBoughtInGame?: number;
  WardsKilled?: number;
  WardsPlaced?: number;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiKey?: string;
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
  {
    method: "GET",
    path: "/{format}/DfsSlatesByDate/{date}",
    operationId: "DfsSlatesByDate",
  },
  {
    method: "GET",
    path: "/{format}/PlayerGameProjectionStatsByDate/{date}",
    operationId: "ProjectedPlayerGameStatsByDate",
  },
  {
    method: "GET",
    path: "/{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
    operationId: "ProjectedPlayerGameStatsByPlayer",
  },
];

export const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/lol/projections";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodeSegment(value: string, name: string): string {
  if (!value) {
    throw new Error(`${name} is required`);
  }
  return encodeURIComponent(value);
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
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

export class LolProjectionsClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string): Promise<T> {
    const url = buildUrl(this.baseUrl, path, {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.apiKey) {
        headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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

  /** Dfs Slates By Date (GET /{format}/DfsSlatesByDate/{date}). */
  async dfsSlatesByDate(format: ResponseFormat, date: string): Promise<DfsSlate[]> {
    const path = `/${encodeSegment(format, "format")}/DfsSlatesByDate/${encodeSegment(date, "date")}`;
    return this.request<DfsSlate[]>("GET", path);
  }

  /** Projected Player Game Stats by Date (GET /{format}/PlayerGameProjectionStatsByDate/{date}). */
  async projectedPlayerGameStatsByDate(format: ResponseFormat, date: string): Promise<PlayerGameProjection[]> {
    const path = `/${encodeSegment(format, "format")}/PlayerGameProjectionStatsByDate/${encodeSegment(date, "date")}`;
    return this.request<PlayerGameProjection[]>("GET", path);
  }

  /** Projected Player Game Stats by Player (GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}). */
  async projectedPlayerGameStatsByPlayer(
    format: ResponseFormat,
    date: string,
    playerId: string,
  ): Promise<PlayerGameProjection[]> {
    const path = `/${encodeSegment(format, "format")}/PlayerGameProjectionStatsByPlayer/${encodeSegment(
      date,
      "date",
    )}/${encodeSegment(playerId, "playerid")}`;
    return this.request<PlayerGameProjection[]>("GET", path);
  }
}

export function createClient(options: ClientOptions = {}): LolProjectionsClient {
  return new LolProjectionsClient(options);
}
