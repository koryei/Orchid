/**
 * Zero-dependency TypeScript SDK for the SportsDataIO Soccer v3 Scores API
 * (`apisguru-apis-sportsdata.io-soccer-v3-scores-1.0-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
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
  { method: "GET", path: "/{format}/CanceledMemberships", operationId: "CanceledMemberships" },
  {
    method: "GET",
    path: "/{format}/CompetitionDetails/{competition}",
    operationId: "CompetitionFixturesLeagueDetails",
  },
  {
    method: "GET",
    path: "/{format}/CompetitionHierarchy",
    operationId: "CompetitionHierarchyLeagueHierarchy",
  },
  { method: "GET", path: "/{format}/Competitions", operationId: "CompetitionsLeagues" },
  { method: "GET", path: "/{format}/GamesByDate/{date}", operationId: "GamesByDate" },
  { method: "GET", path: "/{format}/HistoricalMemberships", operationId: "MembershipsHistorical" },
  {
    method: "GET",
    path: "/{format}/HistoricalMembershipsByCompetition/{competition}",
    operationId: "MembershipsByCompetitionHistorical",
  },
  {
    method: "GET",
    path: "/{format}/HistoricalMembershipsByTeam/{teamid}",
    operationId: "MembershipsByTeamHistorical",
  },
  {
    method: "GET",
    path: "/{format}/MembershipsByCompetition/{competition}",
    operationId: "MembershipsByCompetitionActive",
  },
  { method: "GET", path: "/{format}/MembershipsByTeam/{teamid}", operationId: "MembershipsByTeamActive" },
  { method: "GET", path: "/{format}/Player/{playerid}", operationId: "Player" },
  { method: "GET", path: "/{format}/Players", operationId: "Players" },
  { method: "GET", path: "/{format}/PlayersByTeam/{teamid}", operationId: "PlayersByTeam" },
  {
    method: "GET",
    path: "/{format}/RecentlyChangedMemberships/{days}",
    operationId: "MembershipsRecentlyChanged",
  },
  { method: "GET", path: "/{format}/Schedule/{roundid}", operationId: "Schedule" },
  { method: "GET", path: "/{format}/SeasonTeams/{seasonid}", operationId: "SeasonTeams" },
  { method: "GET", path: "/{format}/Standings/{roundid}", operationId: "Standings" },
  { method: "GET", path: "/{format}/TeamGameStatsByDate/{date}", operationId: "TeamGameStatsByDate" },
  { method: "GET", path: "/{format}/TeamSeasonStats/{roundid}", operationId: "TeamSeasonStats" },
  { method: "GET", path: "/{format}/Teams", operationId: "Teams" },
  {
    method: "GET",
    path: "/{format}/UpcomingScheduleByPlayer/{playerid}",
    operationId: "UpcomingScheduleByPlayer",
  },
  { method: "GET", path: "/{format}/Venues", operationId: "Venues" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path or query parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Response format accepted by every endpoint of this API. */
export type Format = "json" | "xml";

/**
 * Base shape shared by every API entity.
 *
 * The API is open ended: entities carry extra properties beyond the ones typed
 * here, so unknown keys are exposed as `unknown` (narrow before use).
 */
export interface Entity {
  readonly [key: string]: unknown;
}

/** A player registration on a team for a period of time. */
export interface Membership extends Entity {
  readonly MembershipId: number;
  readonly TeamId: number;
  readonly PlayerId: number;
  readonly Active: boolean;
  readonly PlayerName?: string | null;
  readonly TeamName?: string | null;
}

/** A membership that is no longer active. */
export interface CanceledMembership extends Entity {
  readonly CanceledMembershipId: number;
  readonly MembershipId: number;
  readonly PlayerID: number;
  readonly TeamId: number;
}

/** A country / area grouping competitions. */
export interface Area extends Entity {
  readonly AreaId: number;
  readonly Name?: string | null;
  readonly CountryCode?: string | null;
}

/** A competition (league) summary. */
export interface Competition extends Entity {
  readonly CompetitionId: number;
  readonly AreaId: number;
  readonly Name?: string | null;
  readonly Key?: string | null;
  readonly Gender?: string | null;
  readonly Type?: string | null;
}

/** A competition with its current season, games and teams. */
export interface CompetitionDetail extends Entity {
  readonly CompetitionId: number;
  readonly AreaId: number;
  readonly Name?: string | null;
  readonly Key?: string | null;
  readonly Games?: readonly Game[];
  readonly Teams?: readonly TeamDetail[];
}

/** A team with its roster embedded. */
export interface TeamDetail extends Team {
  readonly Players?: readonly Player[];
}

/** A scheduled or finished match. */
export interface Game extends Entity {
  readonly GameId: number;
  readonly GlobalGameId: number;
  readonly RoundId: number;
  readonly Season: number;
  readonly SeasonType: number;
  readonly HomeTeamName?: string | null;
  readonly AwayTeamName?: string | null;
  readonly HomeTeamScore?: number | null;
  readonly AwayTeamScore?: number | null;
  readonly DateTime?: string | null;
  readonly Status?: string | null;
}

/** A soccer player profile. */
export interface Player extends Entity {
  readonly PlayerId: number;
  readonly FirstName?: string | null;
  readonly LastName?: string | null;
  readonly Position?: string | null;
  readonly TeamId?: number | null;
  readonly Nationality?: string | null;
}

/** A club. */
export interface Team extends Entity {
  readonly TeamId: number;
  readonly GlobalTeamId: number;
  readonly Active: boolean;
  readonly Name?: string | null;
  readonly Key?: string | null;
  readonly AreaName?: string | null;
  readonly VenueId?: number | null;
}

/** A team's aggregate statistics for a single game. */
export interface TeamGame extends Entity {
  readonly StatId: number;
  readonly Season: number;
  readonly SeasonType: number;
  readonly TeamId?: number | null;
  readonly GameId?: number | null;
  readonly Goals?: number | null;
  readonly Possession?: number | null;
}

/** A team's aggregate statistics for a season. */
export interface TeamSeason extends Entity {
  readonly StatId: number;
  readonly Season: number;
  readonly SeasonType: number;
  readonly TeamId?: number | null;
  readonly Goals?: number | null;
  readonly Possession?: number | null;
}

/** A team participating in a season. */
export interface SeasonTeam extends Entity {
  readonly SeasonTeamId: number;
  readonly SeasonId: number;
  readonly TeamId: number;
  readonly Active: boolean;
  readonly TeamName?: string | null;
  readonly Team?: Team;
}

/** A league table row. */
export interface Standing extends Entity {
  readonly StandingId: number;
  readonly RoundId: number;
  readonly TeamId: number;
  readonly Name?: string | null;
  readonly Points?: number | null;
  readonly Wins?: number | null;
  readonly Draws?: number | null;
  readonly Losses?: number | null;
}

/** A stadium. */
export interface Venue extends Entity {
  readonly VenueId: number;
  readonly Open: boolean;
  readonly Name?: string | null;
  readonly City?: string | null;
  readonly Country?: string | null;
  readonly Capacity?: number | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as `Ocp-Apim-Subscription-Key` (or `key` query). */
  apiKey?: string;
  /** Where the subscription key is sent, defaults to `header`. */
  keyLocation?: "header" | "query";
  /** Default response format, `json` unless overridden. */
  format?: Format;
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
  /** Caller cancellation signal. */
  signal?: AbortSignal;
  /** Overrides the client response format for this call. */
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/soccer/scores";
const SUBSCRIPTION_HEADER = "Ocp-Apim-Subscription-Key";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(name: string, value: string): string {
  const encoded = encodeURIComponent(value);
  if (encoded === "." || encoded === ".." || /%2f|%5c/i.test(encoded)) {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  return encoded;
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
 * Typed client for the Soccer v3 Scores API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SPORTSDATA_KEY });
 * const teams = await client.teams();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly format: Format;
  private readonly apiKey: string | undefined;
  private readonly keyLocation: "header" | "query";
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.format = options.format ?? "json";
    this.apiKey = options.apiKey;
    this.keyLocation = options.keyLocation ?? "header";
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL, filling path parameters and appending the rest as query. */
  buildUrl(template: string, params: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const used = new Set<string>();
    const path = template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined || value === null || value === "") {
        throw new Error(`Missing path parameter: ${name}`);
      }
      used.add(name);
      return encodePathValue(name, String(value));
    });
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    for (const [key, value] of Object.entries(params)) {
      if (used.has(key) || value === undefined || value === null || value === "") {
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Execute any operation described by {@link SDK_ENDPOINTS}. */
  async request<T = unknown>(
    endpoint: { readonly method: string; readonly path: string },
    params: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const query: Record<string, QueryValue> = { ...params };
    if (query.format === undefined) {
      query.format = options.format ?? this.format;
    }
    if (this.keyLocation === "query" && this.apiKey !== undefined) {
      query.key = this.apiKey;
    }
    const url = this.buildUrl(endpoint.path, query);
    const method = endpoint.method.toUpperCase();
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
        if (this.keyLocation === "header" && this.apiKey !== undefined) {
          headers.set(SUBSCRIPTION_HEADER, sanitizeHeaderValue(this.apiKey));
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${endpoint.path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${endpoint.path}`);
  }

  private get<T>(
    template: string,
    params: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    return this.request<T>({ method: "GET", path: template }, params, options);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /{format}/ActiveMemberships` - active player memberships. */
  activeMemberships(options: RequestOptions = {}): Promise<Membership[]> {
    return this.get<Membership[]>("/{format}/ActiveMemberships", {}, options);
  }

  /** `GET /{format}/Areas` - countries / areas. */
  areas(options: RequestOptions = {}): Promise<Area[]> {
    return this.get<Area[]>("/{format}/Areas", {}, options);
  }

  /** `GET /{format}/CanceledMemberships` - canceled memberships. */
  canceledMemberships(options: RequestOptions = {}): Promise<CanceledMembership> {
    return this.get<CanceledMembership>("/{format}/CanceledMemberships", {}, options);
  }

  /** `GET /{format}/CompetitionDetails/{competition}` - one competition in detail. */
  competitionDetails(competition: string | number, options: RequestOptions = {}): Promise<CompetitionDetail> {
    return this.get<CompetitionDetail>(
      "/{format}/CompetitionDetails/{competition}",
      { competition },
      options
    );
  }

  /** `GET /{format}/CompetitionHierarchy` - competition hierarchy. */
  competitionHierarchy(options: RequestOptions = {}): Promise<Area[]> {
    return this.get<Area[]>("/{format}/CompetitionHierarchy", {}, options);
  }

  /** `GET /{format}/Competitions` - all competitions. */
  competitions(options: RequestOptions = {}): Promise<Competition[]> {
    return this.get<Competition[]>("/{format}/Competitions", {}, options);
  }

  /** `GET /{format}/GamesByDate/{date}` - games played on a date. */
  gamesByDate(date: string, options: RequestOptions = {}): Promise<Game[]> {
    return this.get<Game[]>("/{format}/GamesByDate/{date}", { date }, options);
  }

  /** `GET /{format}/HistoricalMemberships` - every historical membership. */
  historicalMemberships(options: RequestOptions = {}): Promise<Membership[]> {
    return this.get<Membership[]>("/{format}/HistoricalMemberships", {}, options);
  }

  /** `GET /{format}/HistoricalMembershipsByCompetition/{competition}` - historical memberships of a competition. */
  historicalMembershipsByCompetition(
    competition: string | number,
    options: RequestOptions = {}
  ): Promise<Membership[]> {
    return this.get<Membership[]>(
      "/{format}/HistoricalMembershipsByCompetition/{competition}",
      { competition },
      options
    );
  }

  /** `GET /{format}/HistoricalMembershipsByTeam/{teamid}` - historical memberships of a team. */
  historicalMembershipsByTeam(teamid: string | number, options: RequestOptions = {}): Promise<Membership[]> {
    return this.get<Membership[]>(
      "/{format}/HistoricalMembershipsByTeam/{teamid}",
      { teamid },
      options
    );
  }

  /** `GET /{format}/MembershipsByCompetition/{competition}` - active memberships of a competition. */
  membershipsByCompetition(competition: string | number, options: RequestOptions = {}): Promise<Membership[]> {
    return this.get<Membership[]>(
      "/{format}/MembershipsByCompetition/{competition}",
      { competition },
      options
    );
  }

  /** `GET /{format}/MembershipsByTeam/{teamid}` - active memberships of a team. */
  membershipsByTeam(teamid: string | number, options: RequestOptions = {}): Promise<Membership[]> {
    return this.get<Membership[]>("/{format}/MembershipsByTeam/{teamid}", { teamid }, options);
  }

  /** `GET /{format}/Player/{playerid}` - one player. */
  player(playerid: string | number, options: RequestOptions = {}): Promise<Player> {
    return this.get<Player>("/{format}/Player/{playerid}", { playerid }, options);
  }

  /** `GET /{format}/Players` - all players. */
  players(options: RequestOptions = {}): Promise<Player[]> {
    return this.get<Player[]>("/{format}/Players", {}, options);
  }

  /** `GET /{format}/PlayersByTeam/{teamid}` - roster of a team. */
  playersByTeam(teamid: string | number, options: RequestOptions = {}): Promise<Player[]> {
    return this.get<Player[]>("/{format}/PlayersByTeam/{teamid}", { teamid }, options);
  }

  /** `GET /{format}/RecentlyChangedMemberships/{days}` - memberships changed in the last N days. */
  recentlyChangedMemberships(days: string | number, options: RequestOptions = {}): Promise<Membership[]> {
    return this.get<Membership[]>(
      "/{format}/RecentlyChangedMemberships/{days}",
      { days },
      options
    );
  }

  /** `GET /{format}/Schedule/{roundid}` - schedule of a round. */
  schedule(roundid: string | number, options: RequestOptions = {}): Promise<Game[]> {
    return this.get<Game[]>("/{format}/Schedule/{roundid}", { roundid }, options);
  }

  /** `GET /{format}/SeasonTeams/{seasonid}` - teams of a season. */
  seasonTeams(seasonid: string | number, options: RequestOptions = {}): Promise<SeasonTeam[]> {
    return this.get<SeasonTeam[]>("/{format}/SeasonTeams/{seasonid}", { seasonid }, options);
  }

  /** `GET /{format}/Standings/{roundid}` - standings of a round. */
  standings(roundid: string | number, options: RequestOptions = {}): Promise<Standing[]> {
    return this.get<Standing[]>("/{format}/Standings/{roundid}", { roundid }, options);
  }

  /** `GET /{format}/TeamGameStatsByDate/{date}` - team game statistics for a date. */
  teamGameStatsByDate(date: string, options: RequestOptions = {}): Promise<TeamGame[]> {
    return this.get<TeamGame[]>("/{format}/TeamGameStatsByDate/{date}", { date }, options);
  }

  /** `GET /{format}/TeamSeasonStats/{roundid}` - team season statistics of a round. */
  teamSeasonStats(roundid: string | number, options: RequestOptions = {}): Promise<TeamSeason[]> {
    return this.get<TeamSeason[]>("/{format}/TeamSeasonStats/{roundid}", { roundid }, options);
  }

  /** `GET /{format}/Teams` - all teams. */
  teams(options: RequestOptions = {}): Promise<Team[]> {
    return this.get<Team[]>("/{format}/Teams", {}, options);
  }

  /** `GET /{format}/UpcomingScheduleByPlayer/{playerid}` - upcoming games of a player. */
  upcomingScheduleByPlayer(playerid: string | number, options: RequestOptions = {}): Promise<Game[]> {
    return this.get<Game[]>(
      "/{format}/UpcomingScheduleByPlayer/{playerid}",
      { playerid },
      options
    );
  }

  /** `GET /{format}/Venues` - all venues. */
  venues(options: RequestOptions = {}): Promise<Venue[]> {
    return this.get<Venue[]>("/{format}/Venues", {}, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
