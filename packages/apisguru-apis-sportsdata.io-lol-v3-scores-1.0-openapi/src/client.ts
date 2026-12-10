/**
 * Zero-dependency TypeScript SDK for the LoL v3 Scores API
 * (`apisguru-apis-sportsdata.io-lol-v3-scores-1.0-openapi`).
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
  { method: "GET", path: "/{format}/ActiveMemberships", operationId: "MembershipsActive" },
  { method: "GET", path: "/{format}/Areas", operationId: "AreasCountries" },
  {
    method: "GET",
    path: "/{format}/CompetitionDetails/{competitionid}",
    operationId: "CompetitionFixturesLeagueDetails",
  },
  { method: "GET", path: "/{format}/Competitions", operationId: "CompetitionsLeagues" },
  { method: "GET", path: "/{format}/GamesByDate/{date}", operationId: "GamesByDate" },
  { method: "GET", path: "/{format}/HistoricalMemberships", operationId: "MembershipsHistorical" },
  {
    method: "GET",
    path: "/{format}/HistoricalMembershipsByTeam/{teamid}",
    operationId: "MembershipsByTeamHistorical",
  },
  { method: "GET", path: "/{format}/MembershipsByTeam/{teamid}", operationId: "MembershipsByTeamActive" },
  { method: "GET", path: "/{format}/Player/{playerid}", operationId: "Player" },
  { method: "GET", path: "/{format}/Players", operationId: "Players" },
  { method: "GET", path: "/{format}/PlayersByTeam/{teamid}", operationId: "PlayersByTeam" },
  { method: "GET", path: "/{format}/Schedule/{roundid}", operationId: "Schedule" },
  { method: "GET", path: "/{format}/SeasonTeams/{seasonid}", operationId: "SeasonTeams" },
  { method: "GET", path: "/{format}/Standings/{roundid}", operationId: "Standings" },
  { method: "GET", path: "/{format}/Teams", operationId: "Teams" },
  { method: "GET", path: "/{format}/Venues", operationId: "Venues" },
];

/** Response format accepted by the `{format}` path parameter. */
export type Format = "json" | "xml";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Country/area record. */
export interface Area {
  AreaId?: number;
  CountryCode?: string | null;
  Name?: string | null;
}

/** Round inside a season. */
export interface Round {
  CurrentRound?: boolean;
  CurrentWeek?: number | null;
  EndDate?: string | null;
  Name?: string | null;
  RoundId?: number;
  Season?: number;
  SeasonId?: number;
  SeasonType?: number;
  StartDate?: string | null;
  Type?: string | null;
}

/** Season of a competition. */
export interface Season {
  CompetitionId?: number;
  CompetitionName?: string | null;
  CurrentSeason?: boolean;
  EndDate?: string | null;
  Name?: string | null;
  Rounds?: Round[];
  Season?: number;
  SeasonId?: number;
  StartDate?: string | null;
}

/** Team record. */
export interface Team {
  Active?: boolean;
  AreaId?: number | null;
  AreaName?: string | null;
  Email?: string | null;
  Facebook?: string | null;
  Founded?: number | null;
  Gender?: string | null;
  Instagram?: string | null;
  Key?: string | null;
  Name?: string | null;
  PrimaryColor?: string | null;
  QuaternaryColor?: string | null;
  SecondaryColor?: string | null;
  ShortName?: string | null;
  TeamId?: number;
  TertiaryColor?: string | null;
  Twitter?: string | null;
  Type?: string | null;
  Website?: string | null;
  YouTube?: string | null;
}

/** Player record. */
export interface Player {
  BirthCity?: string | null;
  BirthCountry?: string | null;
  BirthDate?: string | null;
  CommonName?: string | null;
  FirstName?: string | null;
  Gender?: string | null;
  LastName?: string | null;
  MatchName?: string | null;
  Nationality?: string | null;
  PlayerId?: number;
  Position?: string | null;
  Updated?: string | null;
}

/** Team record enriched with its roster. */
export interface TeamDetail extends Team {
  Players?: Player[];
}

/** Competition (league) record. */
export interface Competition {
  AreaId?: number;
  AreaName?: string | null;
  CompetitionId?: number;
  Format?: string | null;
  Gender?: string | null;
  Name?: string | null;
  PlayerStatsCoverage?: boolean | null;
  Seasons?: Season[];
  Type?: string | null;
}

/** Competition record enriched with the current season, games and teams. */
export interface CompetitionDetail extends Competition {
  CurrentSeason?: Season;
  Games?: Game[];
  Teams?: TeamDetail[];
}

/** Game record. */
export interface Game {
  BestOf?: string | null;
  DateTime?: string | null;
  Day?: string | null;
  DrawMoneyLine?: number | null;
  GameId?: number;
  Group?: string | null;
  IsClosed?: boolean | null;
  PointSpread?: number | null;
  RoundId?: number;
  Season?: number;
  SeasonType?: number;
  Status?: string | null;
  TeamAId?: number | null;
  TeamAKey?: string | null;
  TeamAMoneyLine?: number | null;
  TeamAName?: string | null;
  TeamAPointSpreadPayout?: number | null;
  TeamAScore?: number | null;
  TeamBId?: number | null;
  TeamBKey?: string | null;
  TeamBMoneyLine?: number | null;
  TeamBName?: string | null;
  TeamBPointSpreadPayout?: number | null;
  TeamBScore?: number | null;
  Updated?: string | null;
  UpdatedUtc?: string | null;
  VenueId?: number | null;
  VenueType?: string | null;
  Week?: number | null;
  Winner?: string | null;
}

/** Membership of a player in a team. */
export interface Membership {
  Active?: boolean;
  EndDate?: string | null;
  MembershipId?: number;
  PlayerId?: number;
  PlayerName?: string | null;
  StartDate?: string | null;
  TeamArea?: string | null;
  TeamId?: number;
  TeamName?: string | null;
  Updated?: string | null;
}

/** Season team record. */
export interface SeasonTeam {
  Active?: boolean;
  Gender?: string | null;
  SeasonId?: number;
  SeasonTeamId?: number;
  Team?: Team;
  TeamId?: number;
  TeamName?: string | null;
  Type?: string | null;
}

/** Standing row of a round. */
export interface Standing {
  Games?: number;
  Group?: string | null;
  Losses?: number;
  Name?: string | null;
  Order?: number | null;
  Points?: number;
  RoundId?: number;
  ScoreAgainst?: number;
  ScoreDifference?: number;
  ScoreFor?: number;
  StandingId?: number;
  TeamId?: number;
  Wins?: number;
}

/** Venue record. */
export interface Venue {
  Address?: string | null;
  Capacity?: number | null;
  City?: string | null;
  Country?: string | null;
  GeoLat?: number | null;
  GeoLong?: number | null;
  Name?: string | null;
  Nickname1?: string | null;
  Nickname2?: string | null;
  Open?: boolean;
  Opened?: number | null;
  VenueId?: number;
  Zip?: string | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first HTTPS server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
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

/** Parameters shared by every operation (`{format}` path parameter). */
export interface FormatParams {
  /** Desired response format (default `json`). */
  format?: Format;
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/lol/scores";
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
 * Typed client for the LoL v3 Scores API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SUBSCRIPTION_KEY });
 * const teams = await client.teams();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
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

  /** `GET /{format}/ActiveMemberships` — active memberships. */
  activeMemberships(params: FormatParams = {}, options: RequestOptions = {}): Promise<Membership[]> {
    return this.get<Membership[]>("/{format}/ActiveMemberships", params, options);
  }

  /** `GET /{format}/Areas` — areas (countries). */
  areas(params: FormatParams = {}, options: RequestOptions = {}): Promise<Area[]> {
    return this.get<Area[]>("/{format}/Areas", params, options);
  }

  /** `GET /{format}/CompetitionDetails/{competitionid}` — competition fixtures (league details). */
  competitionDetails(
    competitionId: string,
    params: FormatParams = {},
    options: RequestOptions = {}
  ): Promise<CompetitionDetail> {
    return this.get<CompetitionDetail>(
      "/{format}/CompetitionDetails/{competitionid}",
      params,
      options,
      competitionId
    );
  }

  /** `GET /{format}/Competitions` — competitions (leagues). */
  competitions(params: FormatParams = {}, options: RequestOptions = {}): Promise<Competition[]> {
    return this.get<Competition[]>("/{format}/Competitions", params, options);
  }

  /** `GET /{format}/GamesByDate/{date}` — games by date. */
  gamesByDate(date: string, params: FormatParams = {}, options: RequestOptions = {}): Promise<Game[]> {
    return this.get<Game[]>("/{format}/GamesByDate/{date}", params, options, date);
  }

  /** `GET /{format}/HistoricalMemberships` — memberships (historical). */
  historicalMemberships(
    params: FormatParams = {},
    options: RequestOptions = {}
  ): Promise<Membership[]> {
    return this.get<Membership[]>("/{format}/HistoricalMemberships", params, options);
  }

  /** `GET /{format}/HistoricalMembershipsByTeam/{teamid}` — memberships by team (historical). */
  historicalMembershipsByTeam(
    teamId: string,
    params: FormatParams = {},
    options: RequestOptions = {}
  ): Promise<Membership[]> {
    return this.get<Membership[]>(
      "/{format}/HistoricalMembershipsByTeam/{teamid}",
      params,
      options,
      teamId
    );
  }

  /** `GET /{format}/MembershipsByTeam/{teamid}` — memberships by team (active). */
  membershipsByTeam(
    teamId: string,
    params: FormatParams = {},
    options: RequestOptions = {}
  ): Promise<Membership[]> {
    return this.get<Membership[]>("/{format}/MembershipsByTeam/{teamid}", params, options, teamId);
  }

  /** `GET /{format}/Player/{playerid}` — player. */
  player(playerId: string, params: FormatParams = {}, options: RequestOptions = {}): Promise<Player> {
    return this.get<Player>("/{format}/Player/{playerid}", params, options, playerId);
  }

  /** `GET /{format}/Players` — players. */
  players(params: FormatParams = {}, options: RequestOptions = {}): Promise<Player[]> {
    return this.get<Player[]>("/{format}/Players", params, options);
  }

  /** `GET /{format}/PlayersByTeam/{teamid}` — players by team. */
  playersByTeam(
    teamId: string,
    params: FormatParams = {},
    options: RequestOptions = {}
  ): Promise<Player[]> {
    return this.get<Player[]>("/{format}/PlayersByTeam/{teamid}", params, options, teamId);
  }

  /** `GET /{format}/Schedule/{roundid}` — schedule. */
  schedule(roundId: string, params: FormatParams = {}, options: RequestOptions = {}): Promise<Game[]> {
    return this.get<Game[]>("/{format}/Schedule/{roundid}", params, options, roundId);
  }

  /** `GET /{format}/SeasonTeams/{seasonid}` — season teams. */
  seasonTeams(
    seasonId: string,
    params: FormatParams = {},
    options: RequestOptions = {}
  ): Promise<SeasonTeam[]> {
    return this.get<SeasonTeam[]>("/{format}/SeasonTeams/{seasonid}", params, options, seasonId);
  }

  /** `GET /{format}/Standings/{roundid}` — standings. */
  standings(
    roundId: string,
    params: FormatParams = {},
    options: RequestOptions = {}
  ): Promise<Standing[]> {
    return this.get<Standing[]>("/{format}/Standings/{roundid}", params, options, roundId);
  }

  /** `GET /{format}/Teams` — teams. */
  teams(params: FormatParams = {}, options: RequestOptions = {}): Promise<Team[]> {
    return this.get<Team[]>("/{format}/Teams", params, options);
  }

  /** `GET /{format}/Venues` — venues. */
  venues(params: FormatParams = {}, options: RequestOptions = {}): Promise<Venue[]> {
    return this.get<Venue[]>("/{format}/Venues", params, options);
  }

  private async get<T>(
    template: string,
    params: FormatParams,
    options: RequestOptions,
    pathValue?: string
  ): Promise<T> {
    const format = params.format ?? "json";
    let path = template.replace("{format}", encodeURIComponent(format));
    if (pathValue !== undefined) {
      path = path.replace(/\{[^}/]+\}/, encodeURIComponent(pathValue));
    }
    return this.request<T>("GET", path, {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.apiKey !== undefined) {
      headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
    }
    headers.set("Accept", "application/json");

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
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
