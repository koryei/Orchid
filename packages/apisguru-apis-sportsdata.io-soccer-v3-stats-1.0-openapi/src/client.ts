/**
 * Zero-dependency TypeScript SDK for the SportsDataIO Soccer v3 Stats API
 * (`apisguru-apis-sportsdata.io-soccer-v3-stats-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One endpoint descriptor paired with its metadata. */
export interface ApiOperation extends EndpointSpec {
  readonly summary: string;
  readonly pathParams: readonly string[];
  readonly queryParams: readonly string[];
}

/**
 * Compact route table: `suffix:operationId` pairs, each suffix appended to
 * `/{format}/`. Every operation of the OpenAPI document is listed exactly once.
 */
const ROUTES =
  "ActiveMemberships:MembershipsActive Areas:AreasCountries BoxScore/{gameid}:BoxScore " +
  "BoxScores/{date}:BoxScoresByDate BoxScoresByCompetition/{competition}/{date}:BoxScoresByDateByCompetition " +
  "BoxScoresDelta/{date}/{minutes}:BoxScoresByDateDelta " +
  "BoxScoresDeltaByCompetition/{competition}/{date}/{minutes}:BoxScoresDeltaByDateByCompetition " +
  "CompetitionDetails/{competition}:CompetitionFixturesLeagueDetails CompetitionHierarchy:CompetitionHierarchyLeagueHierarchy " +
  "Competitions:CompetitionsLeagues DfsSlatesByDate/{date}:DfsSlatesByDate GamesByDate/{date}:GamesByDate " +
  "HistoricalMemberships:MembershipsHistorical HistoricalMembershipsByCompetition/{competition}:MembershipsByCompetitionHistorical " +
  "HistoricalMembershipsByTeam/{teamid}:MembershipsByTeamHistorical MembershipsByCompetition/{competition}:MembershipsByCompetitionActive " +
  "MembershipsByTeam/{teamid}:MembershipsByTeamActive Player/{playerid}:Player " +
  "PlayerGameStatsByDate/{date}:PlayerGameStatsByDate PlayerGameStatsByPlayer/{date}/{playerid}:PlayerGameStatsByPlayer " +
  "PlayerSeasonStats/{roundid}:PlayerSeasonStats PlayerSeasonStatsByPlayer/{roundid}/{playerid}:PlayerSeasonStatsByPlayer " +
  "PlayerSeasonStatsByTeam/{roundid}/{team}:PlayerSeasonStatsByTeam Players:Players PlayersByTeam/{teamid}:PlayersByTeam " +
  "RecentlyChangedMemberships/{days}:MembershipsRecentlyChanged Schedule/{roundid}:Schedule SeasonTeams/{seasonid}:SeasonTeams " +
  "Standings/{roundid}:Standings TeamGameStatsByDate/{date}:TeamGameStatsByDate TeamSeasonStats/{roundid}:TeamSeasonStats " +
  "Teams:Teams UpcomingDfsSlatesByCompetition/{competitionId}:UpcomingDfsSlatesByCompetition " +
  "UpcomingScheduleByPlayer/{playerid}:UpcomingScheduleByPlayer Venues:Venues";

const PREFIX = "/{format}/";

function splitRoutes(): EndpointSpec[] {
  return ROUTES.split(" ").map((entry) => {
    const at = entry.indexOf(":");
    return {
      method: "GET",
      path: `${PREFIX}${entry.slice(0, at)}`,
      operationId: entry.slice(at + 1),
    };
  });
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = splitRoutes();

function title(text: string): string {
  return text
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .replace(/([A-Za-z])(\d)/g, "$1 $2");
}

/** Semantic catalogue of every operation: summary, parameters and metadata. */
export const OPERATIONS: readonly ApiOperation[] = SDK_ENDPOINTS.map((endpoint) => {
  const suffix = endpoint.path.slice(PREFIX.length);
  const placeholders = suffix.match(/\{[A-Za-z0-9_]+\}/g) ?? [];
  return {
    ...endpoint,
    summary: title(suffix.split("/")[0] ?? ""),
    pathParams: ["format", ...placeholders.map((p) => p.slice(1, -1))],
    queryParams: [],
  };
});

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path template placeholders for one operation (`format` defaults to `json`). */
export interface PathParams {
  format?: string;
  [name: string]: string | undefined;
}

/** Generic JSON payload: an object, an array, a primitive or `null`. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** One item of any list endpoint, keyed by the field names of its schema. */
export type Resource = { readonly [field: string]: JsonValue | undefined };

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as `Ocp-Apim-Subscription-Key`. */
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

/** Parameters for endpoints keyed by a single identifier. */
export interface IdParams {
  format?: string;
  id: string;
}

/** Parameters for endpoints keyed by two identifiers. */
export interface PairParams {
  format?: string;
  first: string;
  second: string;
}

/** Parameters for endpoints keyed by three identifiers. */
export interface TripleParams {
  format?: string;
  first: string;
  second: string;
  third: string;
}

/** Parameters for the box-score delta window endpoint. */
export interface DeltaParams {
  format?: string;
  date: string;
  minutes: string;
}

/** Parameters for the competition-scoped box-score delta endpoint. */
export interface CompetitionDeltaParams {
  format?: string;
  competition: string;
  date: string;
  minutes: string;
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/soccer/stats";
const RETRYABLE = [429, 502, 503, 504];
const FORMAT_ONLY: { format?: string } = {};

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

function encodeSegment(name: string, value: string): string {
  const text = String(value);
  if (text.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (text === "." || text === "..") {
    throw new Error(`Invalid path parameter ${name}: ${text}`);
  }
  return encodeURIComponent(text);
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
 * Typed client for the SportsDataIO Soccer v3 Stats API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: "your-subscription-key" });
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

  /** Build a same-origin URL for an endpoint path template. */
  buildUrl(template: string, pathParams: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    const resolved = template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) =>
      encodeSegment(name, pathParams[name] ?? "")
    );
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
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

  /** Execute one operation by `operationId` and decode its JSON payload. */
  call<T>(
    operationId: string,
    pathParams: PathParams = {},
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const operation = OPERATIONS.find((entry) => entry.operationId === operationId);
    if (!operation) {
      return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    }
    return this.request<T>(operation.method, operation.path, pathParams, query, options);
  }

  /** Execute the operation registered for an exact path template. */
  callPath<T>(
    template: string,
    pathParams: PathParams = {},
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const operation = OPERATIONS.find((entry) => entry.path === template);
    if (!operation) {
      return Promise.reject(new Error(`Unknown path: ${template}`));
    }
    return this.request<T>(operation.method, operation.path, pathParams, query, options);
  }

  private get<T>(suffix: string, params: PathParams = {}, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", `${PREFIX}${suffix}`, params, {}, options);
  }

  private id<T>(suffix: string, name: string, params: IdParams, options: RequestOptions): Promise<T> {
    return this.get<T>(suffix, { format: params.format, [name]: params.id }, options);
  }

  private pair<T>(
    suffix: string,
    first: string,
    second: string,
    params: PairParams,
    options: RequestOptions
  ): Promise<T> {
    return this.get<T>(suffix, { format: params.format, [first]: params.first, [second]: params.second }, options);
  }

  /** `GET /{format}/ActiveMemberships` - Memberships (Active). */
  activeMemberships(params: { format?: string } = FORMAT_ONLY, options: RequestOptions = {}): Promise<Resource[]> {
    return this.get<Resource[]>("ActiveMemberships", params, options);
  }

  /** `GET /{format}/Areas` - Areas (Countries). */
  areas(params: { format?: string } = FORMAT_ONLY, options: RequestOptions = {}): Promise<Resource[]> {
    return this.get<Resource[]>("Areas", params, options);
  }

  /** `GET /{format}/BoxScore/{gameid}` - Box Score. */
  boxScore(params: IdParams, options: RequestOptions = {}): Promise<Resource> {
    return this.id<Resource>("BoxScore/{gameid}", "gameid", params, options);
  }

  /** `GET /{format}/BoxScores/{date}` - Box Scores by Date. */
  boxScoresByDate(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.id<Resource[]>("BoxScores/{date}", "date", params, options);
  }

  /** `GET /{format}/BoxScoresByCompetition/{competition}/{date}` - Box Scores by Date by Competition. */
  boxScoresByDateByCompetition(params: PairParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.pair<Resource[]>(
      "BoxScoresByCompetition/{competition}/{date}",
      "competition",
      "date",
      params,
      options
    );
  }

  /** `GET /{format}/BoxScoresDelta/{date}/{minutes}` - Box Scores by Date Delta. */
  boxScoresDelta(params: DeltaParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.get<Resource[]>(
      "BoxScoresDelta/{date}/{minutes}",
      { format: params.format, date: params.date, minutes: params.minutes },
      options
    );
  }

  /** `GET /{format}/BoxScoresDeltaByCompetition/{competition}/{date}/{minutes}` - Box Scores Delta by Date by Competition. */
  boxScoresDeltaByCompetition(params: CompetitionDeltaParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.get<Resource[]>(
      "BoxScoresDeltaByCompetition/{competition}/{date}/{minutes}",
      { format: params.format, competition: params.competition, date: params.date, minutes: params.minutes },
      options
    );
  }

  /** `GET /{format}/CompetitionDetails/{competition}` - Competition Fixtures (League Details). */
  competitionDetails(params: IdParams, options: RequestOptions = {}): Promise<Resource> {
    return this.id<Resource>("CompetitionDetails/{competition}", "competition", params, options);
  }

  /** `GET /{format}/CompetitionHierarchy` - Competition Hierarchy (League Hierarchy). */
  competitionHierarchy(params: { format?: string } = FORMAT_ONLY, options: RequestOptions = {}): Promise<Resource[]> {
    return this.get<Resource[]>("CompetitionHierarchy", params, options);
  }

  /** `GET /{format}/Competitions` - Competitions (Leagues). */
  competitions(params: { format?: string } = FORMAT_ONLY, options: RequestOptions = {}): Promise<Resource[]> {
    return this.get<Resource[]>("Competitions", params, options);
  }

  /** `GET /{format}/DfsSlatesByDate/{date}` - Dfs Slates By Date. */
  dfsSlatesByDate(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.id<Resource[]>("DfsSlatesByDate/{date}", "date", params, options);
  }

  /** `GET /{format}/GamesByDate/{date}` - Games by Date. */
  gamesByDate(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.id<Resource[]>("GamesByDate/{date}", "date", params, options);
  }

  /** `GET /{format}/HistoricalMemberships` - Memberships (Historical). */
  historicalMemberships(params: { format?: string } = FORMAT_ONLY, options: RequestOptions = {}): Promise<Resource[]> {
    return this.get<Resource[]>("HistoricalMemberships", params, options);
  }

  /** `GET /{format}/HistoricalMembershipsByCompetition/{competition}` - Memberships by Competition (Historical). */
  historicalMembershipsByCompetition(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.id<Resource[]>("HistoricalMembershipsByCompetition/{competition}", "competition", params, options);
  }

  /** `GET /{format}/HistoricalMembershipsByTeam/{teamid}` - Memberships by Team (Historical). */
  historicalMembershipsByTeam(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.id<Resource[]>("HistoricalMembershipsByTeam/{teamid}", "teamid", params, options);
  }

  /** `GET /{format}/MembershipsByCompetition/{competition}` - Memberships by Competition (Active). */
  membershipsByCompetition(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.id<Resource[]>("MembershipsByCompetition/{competition}", "competition", params, options);
  }

  /** `GET /{format}/MembershipsByTeam/{teamid}` - Memberships by Team (Active). */
  membershipsByTeam(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.id<Resource[]>("MembershipsByTeam/{teamid}", "teamid", params, options);
  }

  /** `GET /{format}/Player/{playerid}` - Player. */
  player(params: IdParams, options: RequestOptions = {}): Promise<Resource> {
    return this.id<Resource>("Player/{playerid}", "playerid", params, options);
  }

  /** `GET /{format}/PlayerGameStatsByDate/{date}` - Player Game Stats by Date. */
  playerGameStatsByDate(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.id<Resource[]>("PlayerGameStatsByDate/{date}", "date", params, options);
  }

  /** `GET /{format}/PlayerGameStatsByPlayer/{date}/{playerid}` - Player Game Stats by Player. */
  playerGameStatsByPlayer(params: PairParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.pair<Resource[]>("PlayerGameStatsByPlayer/{date}/{playerid}", "date", "playerid", params, options);
  }

  /** `GET /{format}/PlayerSeasonStats/{roundid}` - Player Season Stats. */
  playerSeasonStats(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.id<Resource[]>("PlayerSeasonStats/{roundid}", "roundid", params, options);
  }

  /** `GET /{format}/PlayerSeasonStatsByPlayer/{roundid}/{playerid}` - Player Season Stats by Player. */
  playerSeasonStatsByPlayer(params: PairParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.pair<Resource[]>("PlayerSeasonStatsByPlayer/{roundid}/{playerid}", "roundid", "playerid", params, options);
  }

  /** `GET /{format}/PlayerSeasonStatsByTeam/{roundid}/{team}` - Player Season Stats by Team. */
  playerSeasonStatsByTeam(params: PairParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.pair<Resource[]>("PlayerSeasonStatsByTeam/{roundid}/{team}", "roundid", "team", params, options);
  }

  /** `GET /{format}/Players` - Players. */
  players(params: { format?: string } = FORMAT_ONLY, options: RequestOptions = {}): Promise<Resource[]> {
    return this.get<Resource[]>("Players", params, options);
  }

  /** `GET /{format}/PlayersByTeam/{teamid}` - Players by Team. */
  playersByTeam(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.id<Resource[]>("PlayersByTeam/{teamid}", "teamid", params, options);
  }

  /** `GET /{format}/RecentlyChangedMemberships/{days}` - Memberships (Recently Changed). */
  recentlyChangedMemberships(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.id<Resource[]>("RecentlyChangedMemberships/{days}", "days", params, options);
  }

  /** `GET /{format}/Schedule/{roundid}` - Schedule. */
  schedule(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.id<Resource[]>("Schedule/{roundid}", "roundid", params, options);
  }

  /** `GET /{format}/SeasonTeams/{seasonid}` - Season Teams. */
  seasonTeams(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.id<Resource[]>("SeasonTeams/{seasonid}", "seasonid", params, options);
  }

  /** `GET /{format}/Standings/{roundid}` - Standings. */
  standings(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.id<Resource[]>("Standings/{roundid}", "roundid", params, options);
  }

  /** `GET /{format}/TeamGameStatsByDate/{date}` - Team Game Stats by Date. */
  teamGameStatsByDate(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.id<Resource[]>("TeamGameStatsByDate/{date}", "date", params, options);
  }

  /** `GET /{format}/TeamSeasonStats/{roundid}` - Team Season Stats. */
  teamSeasonStats(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.id<Resource[]>("TeamSeasonStats/{roundid}", "roundid", params, options);
  }

  /** `GET /{format}/Teams` - Teams. */
  teams(params: { format?: string } = FORMAT_ONLY, options: RequestOptions = {}): Promise<Resource[]> {
    return this.get<Resource[]>("Teams", params, options);
  }

  /** `GET /{format}/UpcomingDfsSlatesByCompetition/{competitionId}` - Upcoming Dfs Slates By Competition. */
  upcomingDfsSlatesByCompetition(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.id<Resource[]>("UpcomingDfsSlatesByCompetition/{competitionId}", "competitionId", params, options);
  }

  /** `GET /{format}/UpcomingScheduleByPlayer/{playerid}` - Upcoming Schedule By Player. */
  upcomingScheduleByPlayer(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.id<Resource[]>("UpcomingScheduleByPlayer/{playerid}", "playerid", params, options);
  }

  /** `GET /{format}/Venues` - Venues. */
  venues(params: { format?: string } = FORMAT_ONLY, options: RequestOptions = {}): Promise<Resource[]> {
    return this.get<Resource[]>("Venues", params, options);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: PathParams,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const resolved: PathParams = { format: "json" };
    for (const [key, value] of Object.entries(pathParams)) {
      if (value !== undefined) {
        resolved[key] = value;
      }
    }
    const url = this.buildUrl(path, resolved, query);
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
        if (this.apiKey !== undefined && this.apiKey.length > 0) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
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
