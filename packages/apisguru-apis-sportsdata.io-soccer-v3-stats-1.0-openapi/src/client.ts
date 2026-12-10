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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/{format}/ActiveMemberships", operationId: "MembershipsActive" },
  { method: "GET", path: "/{format}/Areas", operationId: "AreasCountries" },
  { method: "GET", path: "/{format}/BoxScore/{gameid}", operationId: "BoxScore" },
  { method: "GET", path: "/{format}/BoxScores/{date}", operationId: "BoxScoresByDate" },
  {
    method: "GET",
    path: "/{format}/BoxScoresByCompetition/{competition}/{date}",
    operationId: "BoxScoresByDateByCompetition",
  },
  { method: "GET", path: "/{format}/BoxScoresDelta/{date}/{minutes}", operationId: "BoxScoresByDateDelta" },
  {
    method: "GET",
    path: "/{format}/BoxScoresDeltaByCompetition/{competition}/{date}/{minutes}",
    operationId: "BoxScoresDeltaByDateByCompetition",
  },
  {
    method: "GET",
    path: "/{format}/CompetitionDetails/{competition}",
    operationId: "CompetitionFixturesLeagueDetails",
  },
  { method: "GET", path: "/{format}/CompetitionHierarchy", operationId: "CompetitionHierarchyLeagueHierarchy" },
  { method: "GET", path: "/{format}/Competitions", operationId: "CompetitionsLeagues" },
  { method: "GET", path: "/{format}/DfsSlatesByDate/{date}", operationId: "DfsSlatesByDate" },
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
  { method: "GET", path: "/{format}/PlayerGameStatsByDate/{date}", operationId: "PlayerGameStatsByDate" },
  {
    method: "GET",
    path: "/{format}/PlayerGameStatsByPlayer/{date}/{playerid}",
    operationId: "PlayerGameStatsByPlayer",
  },
  { method: "GET", path: "/{format}/PlayerSeasonStats/{roundid}", operationId: "PlayerSeasonStats" },
  {
    method: "GET",
    path: "/{format}/PlayerSeasonStatsByPlayer/{roundid}/{playerid}",
    operationId: "PlayerSeasonStatsByPlayer",
  },
  {
    method: "GET",
    path: "/{format}/PlayerSeasonStatsByTeam/{roundid}/{team}",
    operationId: "PlayerSeasonStatsByTeam",
  },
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
    path: "/{format}/UpcomingDfsSlatesByCompetition/{competitionId}",
    operationId: "UpcomingDfsSlatesByCompetition",
  },
  {
    method: "GET",
    path: "/{format}/UpcomingScheduleByPlayer/{playerid}",
    operationId: "UpcomingScheduleByPlayer",
  },
  { method: "GET", path: "/{format}/Venues", operationId: "Venues" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path template placeholders for one operation. */
export interface PathParams {
  /** `format` segment: `json` or `xml`. */
  format?: string;
  gameid?: string;
  date?: string;
  competition?: string;
  minutes?: string;
  teamid?: string;
  playerid?: string;
  roundid?: string;
  team?: string;
  seasonid?: string;
  days?: string;
  competitionId?: string;
}

/** One endpoint descriptor paired with its metadata. */
export interface ApiOperation {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
  readonly pathParams: readonly string[];
  readonly queryParams: readonly string[];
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

/** Semantic catalogue of every operation: summary, parameters and metadata. */
export const OPERATIONS: readonly ApiOperation[] = [
  { method: "GET", path: "/{format}/ActiveMemberships", operationId: "MembershipsActive", summary: "Memberships (Active)", pathParams: ["format"], queryParams: [] },
  { method: "GET", path: "/{format}/Areas", operationId: "AreasCountries", summary: "Areas (Countries)", pathParams: ["format"], queryParams: [] },
  { method: "GET", path: "/{format}/BoxScore/{gameid}", operationId: "BoxScore", summary: "Box Score", pathParams: ["format", "gameid"], queryParams: [] },
  { method: "GET", path: "/{format}/BoxScores/{date}", operationId: "BoxScoresByDate", summary: "Box Scores by Date", pathParams: ["format", "date"], queryParams: [] },
  { method: "GET", path: "/{format}/BoxScoresByCompetition/{competition}/{date}", operationId: "BoxScoresByDateByCompetition", summary: "Box Scores by Date by Competition", pathParams: ["format", "competition", "date"], queryParams: [] },
  { method: "GET", path: "/{format}/BoxScoresDelta/{date}/{minutes}", operationId: "BoxScoresByDateDelta", summary: "Box Scores by Date Delta", pathParams: ["format", "date", "minutes"], queryParams: [] },
  { method: "GET", path: "/{format}/BoxScoresDeltaByCompetition/{competition}/{date}/{minutes}", operationId: "BoxScoresDeltaByDateByCompetition", summary: "Box Scores Delta by Date by Competition", pathParams: ["format", "competition", "date", "minutes"], queryParams: [] },
  { method: "GET", path: "/{format}/CompetitionDetails/{competition}", operationId: "CompetitionFixturesLeagueDetails", summary: "Competition Fixtures (League Details)", pathParams: ["format", "competition"], queryParams: [] },
  { method: "GET", path: "/{format}/CompetitionHierarchy", operationId: "CompetitionHierarchyLeagueHierarchy", summary: "Competition Hierarchy (League Hierarchy)", pathParams: ["format"], queryParams: [] },
  { method: "GET", path: "/{format}/Competitions", operationId: "CompetitionsLeagues", summary: "Competitions (Leagues)", pathParams: ["format"], queryParams: [] },
  { method: "GET", path: "/{format}/DfsSlatesByDate/{date}", operationId: "DfsSlatesByDate", summary: "Dfs Slates By Date", pathParams: ["format", "date"], queryParams: [] },
  { method: "GET", path: "/{format}/GamesByDate/{date}", operationId: "GamesByDate", summary: "Games by Date", pathParams: ["format", "date"], queryParams: [] },
  { method: "GET", path: "/{format}/HistoricalMemberships", operationId: "MembershipsHistorical", summary: "Memberships (Historical)", pathParams: ["format"], queryParams: [] },
  { method: "GET", path: "/{format}/HistoricalMembershipsByCompetition/{competition}", operationId: "MembershipsByCompetitionHistorical", summary: "Memberships by Competition (Historical)", pathParams: ["format", "competition"], queryParams: [] },
  { method: "GET", path: "/{format}/HistoricalMembershipsByTeam/{teamid}", operationId: "MembershipsByTeamHistorical", summary: "Memberships by Team (Historical)", pathParams: ["format", "teamid"], queryParams: [] },
  { method: "GET", path: "/{format}/MembershipsByCompetition/{competition}", operationId: "MembershipsByCompetitionActive", summary: "Memberships by Competition (Active)", pathParams: ["format", "competition"], queryParams: [] },
  { method: "GET", path: "/{format}/MembershipsByTeam/{teamid}", operationId: "MembershipsByTeamActive", summary: "Memberships by Team (Active)", pathParams: ["format", "teamid"], queryParams: [] },
  { method: "GET", path: "/{format}/Player/{playerid}", operationId: "Player", summary: "Player", pathParams: ["format", "playerid"], queryParams: [] },
  { method: "GET", path: "/{format}/PlayerGameStatsByDate/{date}", operationId: "PlayerGameStatsByDate", summary: "Player Game Stats by Date", pathParams: ["format", "date"], queryParams: [] },
  { method: "GET", path: "/{format}/PlayerGameStatsByPlayer/{date}/{playerid}", operationId: "PlayerGameStatsByPlayer", summary: "Player Game Stats by Player", pathParams: ["format", "date", "playerid"], queryParams: [] },
  { method: "GET", path: "/{format}/PlayerSeasonStats/{roundid}", operationId: "PlayerSeasonStats", summary: "Player Season Stats", pathParams: ["format", "roundid"], queryParams: [] },
  { method: "GET", path: "/{format}/PlayerSeasonStatsByPlayer/{roundid}/{playerid}", operationId: "PlayerSeasonStatsByPlayer", summary: "Player Season Stats by Player", pathParams: ["format", "roundid", "playerid"], queryParams: [] },
  { method: "GET", path: "/{format}/PlayerSeasonStatsByTeam/{roundid}/{team}", operationId: "PlayerSeasonStatsByTeam", summary: "Player Season Stats by Team", pathParams: ["format", "roundid", "team"], queryParams: [] },
  { method: "GET", path: "/{format}/Players", operationId: "Players", summary: "Players", pathParams: ["format"], queryParams: [] },
  { method: "GET", path: "/{format}/PlayersByTeam/{teamid}", operationId: "PlayersByTeam", summary: "Players by Team", pathParams: ["format", "teamid"], queryParams: [] },
  { method: "GET", path: "/{format}/RecentlyChangedMemberships/{days}", operationId: "MembershipsRecentlyChanged", summary: "Memberships (Recently Changed)", pathParams: ["format", "days"], queryParams: [] },
  { method: "GET", path: "/{format}/Schedule/{roundid}", operationId: "Schedule", summary: "Schedule", pathParams: ["format", "roundid"], queryParams: [] },
  { method: "GET", path: "/{format}/SeasonTeams/{seasonid}", operationId: "SeasonTeams", summary: "Season Teams", pathParams: ["format", "seasonid"], queryParams: [] },
  { method: "GET", path: "/{format}/Standings/{roundid}", operationId: "Standings", summary: "Standings", pathParams: ["format", "roundid"], queryParams: [] },
  { method: "GET", path: "/{format}/TeamGameStatsByDate/{date}", operationId: "TeamGameStatsByDate", summary: "Team Game Stats by Date", pathParams: ["format", "date"], queryParams: [] },
  { method: "GET", path: "/{format}/TeamSeasonStats/{roundid}", operationId: "TeamSeasonStats", summary: "Team Season Stats", pathParams: ["format", "roundid"], queryParams: [] },
  { method: "GET", path: "/{format}/Teams", operationId: "Teams", summary: "Teams", pathParams: ["format"], queryParams: [] },
  { method: "GET", path: "/{format}/UpcomingDfsSlatesByCompetition/{competitionId}", operationId: "UpcomingDfsSlatesByCompetition", summary: "Upcoming Dfs Slates By Competition", pathParams: ["format", "competitionId"], queryParams: [] },
  { method: "GET", path: "/{format}/UpcomingScheduleByPlayer/{playerid}", operationId: "UpcomingScheduleByPlayer", summary: "Upcoming Schedule By Player", pathParams: ["format", "playerid"], queryParams: [] },
  { method: "GET", path: "/{format}/Venues", operationId: "Venues", summary: "Venues", pathParams: ["format"], queryParams: [] },
];

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/soccer/stats";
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
    const resolved = template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
      const raw = (pathParams as Record<string, string | undefined>)[name];
      return encodeSegment(name, raw === undefined ? "" : raw);
    });
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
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
  async call<T>(
    operationId: string,
    pathParams: PathParams = {},
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const operation = OPERATIONS.find((entry) => entry.operationId === operationId);
    if (!operation) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(operation.method, operation.path, pathParams, query, options);
  }

  /** Execute the operation registered for an exact path template. */
  async callPath<T>(
    template: string,
    pathParams: PathParams = {},
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const operation = OPERATIONS.find((entry) => entry.path === template);
    if (!operation) {
      throw new Error(`Unknown path: ${template}`);
    }
    return this.request<T>(operation.method, operation.path, pathParams, query, options);
  }

  /** `GET /{format}/ActiveMemberships` - Memberships (Active). */
  activeMemberships(params: { format?: string } = {}, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>("GET", "/{format}/ActiveMemberships", params, {}, options);
  }

  /** `GET /{format}/Areas` - Areas (Countries). */
  areas(params: { format?: string } = {}, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>("GET", "/{format}/Areas", params, {}, options);
  }

  /** `GET /{format}/BoxScore/{gameid}` - Box Score. */
  boxScore(params: IdParams, options: RequestOptions = {}): Promise<Resource> {
    return this.request<Resource>("GET", "/{format}/BoxScore/{gameid}", { format: params.format, gameid: params.id }, {}, options);
  }

  /** `GET /{format}/BoxScores/{date}` - Box Scores by Date. */
  boxScoresByDate(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>("GET", "/{format}/BoxScores/{date}", { format: params.format, date: params.id }, {}, options);
  }

  /** `GET /{format}/BoxScoresByCompetition/{competition}/{date}` - Box Scores by Date by Competition. */
  boxScoresByDateByCompetition(params: PairParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>(
      "GET",
      "/{format}/BoxScoresByCompetition/{competition}/{date}",
      { format: params.format, competition: params.first, date: params.second },
      {},
      options
    );
  }

  /** `GET /{format}/BoxScoresDelta/{date}/{minutes}` - Box Scores by Date Delta. */
  boxScoresDelta(params: DeltaParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>(
      "GET",
      "/{format}/BoxScoresDelta/{date}/{minutes}",
      { format: params.format, date: params.date, minutes: params.minutes },
      {},
      options
    );
  }

  /** `GET /{format}/BoxScoresDeltaByCompetition/{competition}/{date}/{minutes}` - Box Scores Delta by Date by Competition. */
  boxScoresDeltaByCompetition(params: CompetitionDeltaParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>(
      "GET",
      "/{format}/BoxScoresDeltaByCompetition/{competition}/{date}/{minutes}",
      { format: params.format, competition: params.competition, date: params.date, minutes: params.minutes },
      {},
      options
    );
  }

  /** `GET /{format}/CompetitionDetails/{competition}` - Competition Fixtures (League Details). */
  competitionDetails(params: IdParams, options: RequestOptions = {}): Promise<Resource> {
    return this.request<Resource>(
      "GET",
      "/{format}/CompetitionDetails/{competition}",
      { format: params.format, competition: params.id },
      {},
      options
    );
  }

  /** `GET /{format}/CompetitionHierarchy` - Competition Hierarchy (League Hierarchy). */
  competitionHierarchy(params: { format?: string } = {}, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>("GET", "/{format}/CompetitionHierarchy", params, {}, options);
  }

  /** `GET /{format}/Competitions` - Competitions (Leagues). */
  competitions(params: { format?: string } = {}, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>("GET", "/{format}/Competitions", params, {}, options);
  }

  /** `GET /{format}/DfsSlatesByDate/{date}` - Dfs Slates By Date. */
  dfsSlatesByDate(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>("GET", "/{format}/DfsSlatesByDate/{date}", { format: params.format, date: params.id }, {}, options);
  }

  /** `GET /{format}/GamesByDate/{date}` - Games by Date. */
  gamesByDate(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>("GET", "/{format}/GamesByDate/{date}", { format: params.format, date: params.id }, {}, options);
  }

  /** `GET /{format}/HistoricalMemberships` - Memberships (Historical). */
  historicalMemberships(params: { format?: string } = {}, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>("GET", "/{format}/HistoricalMemberships", params, {}, options);
  }

  /** `GET /{format}/HistoricalMembershipsByCompetition/{competition}` - Memberships by Competition (Historical). */
  historicalMembershipsByCompetition(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>(
      "GET",
      "/{format}/HistoricalMembershipsByCompetition/{competition}",
      { format: params.format, competition: params.id },
      {},
      options
    );
  }

  /** `GET /{format}/HistoricalMembershipsByTeam/{teamid}` - Memberships by Team (Historical). */
  historicalMembershipsByTeam(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>(
      "GET",
      "/{format}/HistoricalMembershipsByTeam/{teamid}",
      { format: params.format, teamid: params.id },
      {},
      options
    );
  }

  /** `GET /{format}/MembershipsByCompetition/{competition}` - Memberships by Competition (Active). */
  membershipsByCompetition(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>(
      "GET",
      "/{format}/MembershipsByCompetition/{competition}",
      { format: params.format, competition: params.id },
      {},
      options
    );
  }

  /** `GET /{format}/MembershipsByTeam/{teamid}` - Memberships by Team (Active). */
  membershipsByTeam(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>(
      "GET",
      "/{format}/MembershipsByTeam/{teamid}",
      { format: params.format, teamid: params.id },
      {},
      options
    );
  }

  /** `GET /{format}/Player/{playerid}` - Player. */
  player(params: IdParams, options: RequestOptions = {}): Promise<Resource> {
    return this.request<Resource>("GET", "/{format}/Player/{playerid}", { format: params.format, playerid: params.id }, {}, options);
  }

  /** `GET /{format}/PlayerGameStatsByDate/{date}` - Player Game Stats by Date. */
  playerGameStatsByDate(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>(
      "GET",
      "/{format}/PlayerGameStatsByDate/{date}",
      { format: params.format, date: params.id },
      {},
      options
    );
  }

  /** `GET /{format}/PlayerGameStatsByPlayer/{date}/{playerid}` - Player Game Stats by Player. */
  playerGameStatsByPlayer(params: PairParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>(
      "GET",
      "/{format}/PlayerGameStatsByPlayer/{date}/{playerid}",
      { format: params.format, date: params.first, playerid: params.second },
      {},
      options
    );
  }

  /** `GET /{format}/PlayerSeasonStats/{roundid}` - Player Season Stats. */
  playerSeasonStats(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>(
      "GET",
      "/{format}/PlayerSeasonStats/{roundid}",
      { format: params.format, roundid: params.id },
      {},
      options
    );
  }

  /** `GET /{format}/PlayerSeasonStatsByPlayer/{roundid}/{playerid}` - Player Season Stats by Player. */
  playerSeasonStatsByPlayer(params: PairParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>(
      "GET",
      "/{format}/PlayerSeasonStatsByPlayer/{roundid}/{playerid}",
      { format: params.format, roundid: params.first, playerid: params.second },
      {},
      options
    );
  }

  /** `GET /{format}/PlayerSeasonStatsByTeam/{roundid}/{team}` - Player Season Stats by Team. */
  playerSeasonStatsByTeam(params: PairParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>(
      "GET",
      "/{format}/PlayerSeasonStatsByTeam/{roundid}/{team}",
      { format: params.format, roundid: params.first, team: params.second },
      {},
      options
    );
  }

  /** `GET /{format}/Players` - Players. */
  players(params: { format?: string } = {}, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>("GET", "/{format}/Players", params, {}, options);
  }

  /** `GET /{format}/PlayersByTeam/{teamid}` - Players by Team. */
  playersByTeam(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>(
      "GET",
      "/{format}/PlayersByTeam/{teamid}",
      { format: params.format, teamid: params.id },
      {},
      options
    );
  }

  /** `GET /{format}/RecentlyChangedMemberships/{days}` - Memberships (Recently Changed). */
  recentlyChangedMemberships(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>(
      "GET",
      "/{format}/RecentlyChangedMemberships/{days}",
      { format: params.format, days: params.id },
      {},
      options
    );
  }

  /** `GET /{format}/Schedule/{roundid}` - Schedule. */
  schedule(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>("GET", "/{format}/Schedule/{roundid}", { format: params.format, roundid: params.id }, {}, options);
  }

  /** `GET /{format}/SeasonTeams/{seasonid}` - Season Teams. */
  seasonTeams(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>(
      "GET",
      "/{format}/SeasonTeams/{seasonid}",
      { format: params.format, seasonid: params.id },
      {},
      options
    );
  }

  /** `GET /{format}/Standings/{roundid}` - Standings. */
  standings(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>("GET", "/{format}/Standings/{roundid}", { format: params.format, roundid: params.id }, {}, options);
  }

  /** `GET /{format}/TeamGameStatsByDate/{date}` - Team Game Stats by Date. */
  teamGameStatsByDate(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>(
      "GET",
      "/{format}/TeamGameStatsByDate/{date}",
      { format: params.format, date: params.id },
      {},
      options
    );
  }

  /** `GET /{format}/TeamSeasonStats/{roundid}` - Team Season Stats. */
  teamSeasonStats(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>(
      "GET",
      "/{format}/TeamSeasonStats/{roundid}",
      { format: params.format, roundid: params.id },
      {},
      options
    );
  }

  /** `GET /{format}/Teams` - Teams. */
  teams(params: { format?: string } = {}, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>("GET", "/{format}/Teams", params, {}, options);
  }

  /** `GET /{format}/UpcomingDfsSlatesByCompetition/{competitionId}` - Upcoming Dfs Slates By Competition. */
  upcomingDfsSlatesByCompetition(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>(
      "GET",
      "/{format}/UpcomingDfsSlatesByCompetition/{competitionId}",
      { format: params.format, competitionId: params.id },
      {},
      options
    );
  }

  /** `GET /{format}/UpcomingScheduleByPlayer/{playerid}` - Upcoming Schedule By Player. */
  upcomingScheduleByPlayer(params: IdParams, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>(
      "GET",
      "/{format}/UpcomingScheduleByPlayer/{playerid}",
      { format: params.format, playerid: params.id },
      {},
      options
    );
  }

  /** `GET /{format}/Venues` - Venues. */
  venues(params: { format?: string } = {}, options: RequestOptions = {}): Promise<Resource[]> {
    return this.request<Resource[]>("GET", "/{format}/Venues", params, {}, options);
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
        (resolved as Record<string, string>)[key] = value;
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
