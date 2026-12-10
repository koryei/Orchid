/**
 * Zero-dependency TypeScript SDK for the CS:GO v3 Scores API
 * (`apisguru-apis-sportsdata.io-csgo-v3-scores-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** Response format accepted by every operation of this API. */
export type Format = "json" | "xml";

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

/** Country/area record (`Area` schema). */
export interface Area {
  AreaId: number;
  CountryCode?: string | null;
  Name?: string | null;
}

/** Competition (league) record (`Competition` schema). */
export interface Competition {
  AreaId: number;
  AreaName?: string | null;
  CompetitionId: number;
  Format?: string | null;
  Gender?: string | null;
  Name?: string | null;
  PlayerStatsCoverage?: boolean | null;
  Seasons?: Season[] | null;
  Type?: string | null;
}

/** Competition detail including the current season, games and teams. */
export interface CompetitionDetail {
  AreaId: number;
  AreaName?: string | null;
  CompetitionId: number;
  CurrentSeason?: Season | null;
  Format?: string | null;
  Games?: Game[] | null;
  Gender?: string | null;
  Name?: string | null;
  PlayerStatsCoverage?: boolean | null;
  Seasons?: Season[] | null;
  Teams?: TeamDetail[] | null;
  Type?: string | null;
}

/** Game (match) record (`Game` schema). */
export interface Game {
  BestOf?: string | null;
  DateTime?: string | null;
  Day?: string | null;
  DrawMoneyLine?: number | null;
  GameId: number;
  Group?: string | null;
  IsClosed?: boolean | null;
  PointSpread?: number | null;
  RoundId: number;
  Season: number;
  SeasonType: number;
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

/** Player membership in a team (`Membership` schema). */
export interface Membership {
  Active: boolean;
  EndDate?: string | null;
  MembershipId: number;
  PlayerId: number;
  PlayerName?: string | null;
  StartDate?: string | null;
  TeamArea?: string | null;
  TeamId: number;
  TeamName?: string | null;
  Updated?: string | null;
}

/** Player record (`Player` schema). */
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
  PlayerId: number;
  Position?: string | null;
  Updated?: string | null;
}

/** Round (stage) of a season (`Round` schema). */
export interface Round {
  CurrentRound: boolean;
  CurrentWeek?: number | null;
  EndDate?: string | null;
  Name?: string | null;
  RoundId: number;
  Season: number;
  SeasonId: number;
  SeasonType: number;
  StartDate?: string | null;
  Type?: string | null;
}

/** Season of a competition (`Season` schema). */
export interface Season {
  CompetitionId: number;
  CompetitionName?: string | null;
  CurrentSeason: boolean;
  EndDate?: string | null;
  Name?: string | null;
  Rounds?: Round[] | null;
  Season: number;
  SeasonId: number;
  StartDate?: string | null;
}

/** Team participating in a season (`SeasonTeam` schema). */
export interface SeasonTeam {
  Active: boolean;
  Gender?: string | null;
  SeasonId: number;
  SeasonTeamId: number;
  Team?: Team | null;
  TeamId: number;
  TeamName?: string | null;
  Type?: string | null;
}

/** Standing row of a round (`Standing` schema). */
export interface Standing {
  Games: number;
  Group?: string | null;
  Losses: number;
  Name?: string | null;
  Order?: number | null;
  Points: number;
  RoundId: number;
  ScoreAgainst: number;
  ScoreDifference: number;
  ScoreFor: number;
  StandingId: number;
  TeamId: number;
  Wins: number;
}

/** Team record (`Team` schema). */
export interface Team {
  Active: boolean;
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
  TeamId: number;
  TertiaryColor?: string | null;
  Twitter?: string | null;
  Type?: string | null;
  Website?: string | null;
  YouTube?: string | null;
}

/** Team detail including its roster (`TeamDetail` schema). */
export interface TeamDetail extends Team {
  Players?: Player[] | null;
}

/** Venue record (`Venue` schema). */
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
  Open: boolean;
  Opened?: number | null;
  VenueId: number;
  Zip?: string | null;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path or query parameter. */
export type ParamValue = string | number | boolean | null | undefined;

/** Where the API key is transmitted (`Ocp-Apim-Subscription-Key` header or `key` query). */
export type ApiKeyLocation = "header" | "query";

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key (subscription key). */
  apiKey?: string;
  /** How to transmit the API key (default `header`). */
  apiKeyIn?: ApiKeyLocation;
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

/** A path template resolved into a concrete request target. */
export interface ResolvedPath {
  readonly path: string;
  readonly query: Record<string, string>;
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/csgo/scores";
const API_KEY_HEADER = "Ocp-Apim-Subscription-Key";
const API_KEY_QUERY = "key";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_SEGMENT = /[/\\]|\.\.|[\u0000-\u001f\u007f]/;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: ParamValue): string {
  const text = String(value);
  if (text.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (UNSAFE_SEGMENT.test(text)) {
    throw new Error(`Unsafe path parameter: ${text}`);
  }
  return encodeURIComponent(text);
}

/** Substitute `{name}` tokens of an OpenAPI path template; leftover params become query entries. */
export function resolvePath(template: string, params: Record<string, ParamValue> = {}): ResolvedPath {
  const used = new Set<string>();
  const path = template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    used.add(name);
    return segment(value);
  });
  if (path.includes("{")) {
    throw new Error(`Unresolved path template: ${path}`);
  }
  const query: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (used.has(key) || value === undefined || value === null || value === "") {
      continue;
    }
    query[key] = String(value);
  }
  return { path, query };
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
 * Typed client for the CS:GO v3 Scores API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SPORTSDATA_KEY });
 * const games = await client.gamesByDate("2018-01-13");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiKeyIn: ApiKeyLocation;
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
  buildUrl(path: string, query: Record<string, string> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      url.searchParams.set(key, value);
    }
    if (this.apiKey !== undefined && this.apiKeyIn === "query") {
      url.searchParams.set(API_KEY_QUERY, this.apiKey);
    }
    return url;
  }

  /** `GET /{format}/ActiveMemberships` — Memberships (Active). */
  async membershipsActive(format: Format = "json", options: RequestOptions = {}): Promise<Membership[]> {
    return this.request<Membership[]>("GET", "/{format}/ActiveMemberships", { format }, options);
  }

  /** `GET /{format}/Areas` — Areas (Countries). */
  async areasCountries(format: Format = "json", options: RequestOptions = {}): Promise<Area[]> {
    return this.request<Area[]>("GET", "/{format}/Areas", { format }, options);
  }

  /** `GET /{format}/CompetitionDetails/{competitionid}` — Competition Fixtures (League Details). */
  async competitionFixturesLeagueDetails(
    competitionid: string,
    format: Format = "json",
    options: RequestOptions = {}
  ): Promise<CompetitionDetail> {
    return this.request<CompetitionDetail>(
      "GET",
      "/{format}/CompetitionDetails/{competitionid}",
      { format, competitionid },
      options
    );
  }

  /** `GET /{format}/Competitions` — Competitions (Leagues). */
  async competitionsLeagues(format: Format = "json", options: RequestOptions = {}): Promise<Competition[]> {
    return this.request<Competition[]>("GET", "/{format}/Competitions", { format }, options);
  }

  /** `GET /{format}/GamesByDate/{date}` — Games by Date. */
  async gamesByDate(date: string, format: Format = "json", options: RequestOptions = {}): Promise<Game[]> {
    return this.request<Game[]>("GET", "/{format}/GamesByDate/{date}", { format, date }, options);
  }

  /** `GET /{format}/HistoricalMemberships` — Memberships (Historical). */
  async membershipsHistorical(format: Format = "json", options: RequestOptions = {}): Promise<Membership[]> {
    return this.request<Membership[]>("GET", "/{format}/HistoricalMemberships", { format }, options);
  }

  /** `GET /{format}/HistoricalMembershipsByTeam/{teamid}` — Memberships by Team (Historical). */
  async membershipsByTeamHistorical(
    teamid: string,
    format: Format = "json",
    options: RequestOptions = {}
  ): Promise<Membership[]> {
    return this.request<Membership[]>(
      "GET",
      "/{format}/HistoricalMembershipsByTeam/{teamid}",
      { format, teamid },
      options
    );
  }

  /** `GET /{format}/MembershipsByTeam/{teamid}` — Memberships by Team (Active). */
  async membershipsByTeamActive(
    teamid: string,
    format: Format = "json",
    options: RequestOptions = {}
  ): Promise<Membership[]> {
    return this.request<Membership[]>("GET", "/{format}/MembershipsByTeam/{teamid}", { format, teamid }, options);
  }

  /** `GET /{format}/Player/{playerid}` — Player. */
  async player(playerid: string, format: Format = "json", options: RequestOptions = {}): Promise<Player> {
    return this.request<Player>("GET", "/{format}/Player/{playerid}", { format, playerid }, options);
  }

  /** `GET /{format}/Players` — Players. */
  async players(format: Format = "json", options: RequestOptions = {}): Promise<Player[]> {
    return this.request<Player[]>("GET", "/{format}/Players", { format }, options);
  }

  /** `GET /{format}/PlayersByTeam/{teamid}` — Players by Team. */
  async playersByTeam(teamid: string, format: Format = "json", options: RequestOptions = {}): Promise<Player[]> {
    return this.request<Player[]>("GET", "/{format}/PlayersByTeam/{teamid}", { format, teamid }, options);
  }

  /** `GET /{format}/Schedule/{roundid}` — Schedule. */
  async schedule(roundid: string, format: Format = "json", options: RequestOptions = {}): Promise<Game[]> {
    return this.request<Game[]>("GET", "/{format}/Schedule/{roundid}", { format, roundid }, options);
  }

  /** `GET /{format}/SeasonTeams/{seasonid}` — Season Teams. */
  async seasonTeams(seasonid: string, format: Format = "json", options: RequestOptions = {}): Promise<SeasonTeam[]> {
    return this.request<SeasonTeam[]>("GET", "/{format}/SeasonTeams/{seasonid}", { format, seasonid }, options);
  }

  /** `GET /{format}/Standings/{roundid}` — Standings. */
  async standings(roundid: string, format: Format = "json", options: RequestOptions = {}): Promise<Standing[]> {
    return this.request<Standing[]>("GET", "/{format}/Standings/{roundid}", { format, roundid }, options);
  }

  /** `GET /{format}/Teams` — Teams. */
  async teams(format: Format = "json", options: RequestOptions = {}): Promise<Team[]> {
    return this.request<Team[]>("GET", "/{format}/Teams", { format }, options);
  }

  /** `GET /{format}/Venues` — Venues. */
  async venues(format: Format = "json", options: RequestOptions = {}): Promise<Venue[]> {
    return this.request<Venue[]>("GET", "/{format}/Venues", { format }, options);
  }

  private buildHeaders(): Headers {
    const headers = new Headers({ Accept: "application/json" });
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.apiKey !== undefined && this.apiKeyIn === "header") {
      headers.set(API_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request<T>(
    method: string,
    template: string,
    params: Record<string, ParamValue>,
    options: RequestOptions
  ): Promise<T> {
    const resolved = resolvePath(template, params);
    const url = this.buildUrl(resolved.path, resolved.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers: this.buildHeaders(),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
