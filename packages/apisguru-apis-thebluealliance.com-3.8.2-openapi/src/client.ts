/**
 * Zero-dependency TypeScript SDK for The Blue Alliance API v3
 * (`apisguru-apis-thebluealliance.com-3.8.2-openapi`).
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
  { method: "GET", path: "/district/{district_key}/events", operationId: "getDistrictEvents" },
  { method: "GET", path: "/district/{district_key}/events/keys", operationId: "getDistrictEventsKeys" },
  { method: "GET", path: "/district/{district_key}/events/simple", operationId: "getDistrictEventsSimple" },
  { method: "GET", path: "/district/{district_key}/rankings", operationId: "getDistrictRankings" },
  { method: "GET", path: "/district/{district_key}/teams", operationId: "getDistrictTeams" },
  { method: "GET", path: "/district/{district_key}/teams/keys", operationId: "getDistrictTeamsKeys" },
  { method: "GET", path: "/district/{district_key}/teams/simple", operationId: "getDistrictTeamsSimple" },
  { method: "GET", path: "/districts/{year}", operationId: "getDistrictsByYear" },
  { method: "GET", path: "/event/{event_key}", operationId: "getEvent" },
  { method: "GET", path: "/event/{event_key}/alliances", operationId: "getEventAlliances" },
  { method: "GET", path: "/event/{event_key}/awards", operationId: "getEventAwards" },
  { method: "GET", path: "/event/{event_key}/district_points", operationId: "getEventDistrictPoints" },
  { method: "GET", path: "/event/{event_key}/insights", operationId: "getEventInsights" },
  { method: "GET", path: "/event/{event_key}/matches", operationId: "getEventMatches" },
  { method: "GET", path: "/event/{event_key}/matches/keys", operationId: "getEventMatchesKeys" },
  { method: "GET", path: "/event/{event_key}/matches/simple", operationId: "getEventMatchesSimple" },
  { method: "GET", path: "/event/{event_key}/matches/timeseries", operationId: "getEventMatchTimeseries" },
  { method: "GET", path: "/event/{event_key}/oprs", operationId: "getEventOPRs" },
  { method: "GET", path: "/event/{event_key}/predictions", operationId: "getEventPredictions" },
  { method: "GET", path: "/event/{event_key}/rankings", operationId: "getEventRankings" },
  { method: "GET", path: "/event/{event_key}/simple", operationId: "getEventSimple" },
  { method: "GET", path: "/event/{event_key}/teams", operationId: "getEventTeams" },
  { method: "GET", path: "/event/{event_key}/teams/keys", operationId: "getEventTeamsKeys" },
  { method: "GET", path: "/event/{event_key}/teams/simple", operationId: "getEventTeamsSimple" },
  { method: "GET", path: "/event/{event_key}/teams/statuses", operationId: "getEventTeamsStatuses" },
  { method: "GET", path: "/events/{year}", operationId: "getEventsByYear" },
  { method: "GET", path: "/events/{year}/keys", operationId: "getEventsByYearKeys" },
  { method: "GET", path: "/events/{year}/simple", operationId: "getEventsByYearSimple" },
  { method: "GET", path: "/match/{match_key}", operationId: "getMatch" },
  { method: "GET", path: "/match/{match_key}/simple", operationId: "getMatchSimple" },
  { method: "GET", path: "/match/{match_key}/timeseries", operationId: "getMatchTimeseries" },
  { method: "GET", path: "/match/{match_key}/zebra_motionworks", operationId: "getMatchZebra" },
  { method: "GET", path: "/status", operationId: "getStatus" },
  { method: "GET", path: "/team/{team_key}", operationId: "getTeam" },
  { method: "GET", path: "/team/{team_key}/awards", operationId: "getTeamAwards" },
  { method: "GET", path: "/team/{team_key}/awards/{year}", operationId: "getTeamAwardsByYear" },
  { method: "GET", path: "/team/{team_key}/districts", operationId: "getTeamDistricts" },
  { method: "GET", path: "/team/{team_key}/event/{event_key}/awards", operationId: "getTeamEventAwards" },
  { method: "GET", path: "/team/{team_key}/event/{event_key}/matches", operationId: "getTeamEventMatches" },
  { method: "GET", path: "/team/{team_key}/event/{event_key}/matches/keys", operationId: "getTeamEventMatchesKeys" },
  { method: "GET", path: "/team/{team_key}/event/{event_key}/matches/simple", operationId: "getTeamEventMatchesSimple" },
  { method: "GET", path: "/team/{team_key}/event/{event_key}/status", operationId: "getTeamEventStatus" },
  { method: "GET", path: "/team/{team_key}/events", operationId: "getTeamEvents" },
  { method: "GET", path: "/team/{team_key}/events/keys", operationId: "getTeamEventsKeys" },
  { method: "GET", path: "/team/{team_key}/events/simple", operationId: "getTeamEventsSimple" },
  { method: "GET", path: "/team/{team_key}/events/{year}", operationId: "getTeamEventsByYear" },
  { method: "GET", path: "/team/{team_key}/events/{year}/keys", operationId: "getTeamEventsByYearKeys" },
  { method: "GET", path: "/team/{team_key}/events/{year}/simple", operationId: "getTeamEventsByYearSimple" },
  { method: "GET", path: "/team/{team_key}/events/{year}/statuses", operationId: "getTeamEventsStatusesByYear" },
  { method: "GET", path: "/team/{team_key}/matches/{year}", operationId: "getTeamMatchesByYear" },
  { method: "GET", path: "/team/{team_key}/matches/{year}/keys", operationId: "getTeamMatchesByYearKeys" },
  { method: "GET", path: "/team/{team_key}/matches/{year}/simple", operationId: "getTeamMatchesByYearSimple" },
  { method: "GET", path: "/team/{team_key}/media/tag/{media_tag}", operationId: "getTeamMediaByTag" },
  { method: "GET", path: "/team/{team_key}/media/tag/{media_tag}/{year}", operationId: "getTeamMediaByTagYear" },
  { method: "GET", path: "/team/{team_key}/media/{year}", operationId: "getTeamMediaByYear" },
  { method: "GET", path: "/team/{team_key}/robots", operationId: "getTeamRobots" },
  { method: "GET", path: "/team/{team_key}/simple", operationId: "getTeamSimple" },
  { method: "GET", path: "/team/{team_key}/social_media", operationId: "getTeamSocialMedia" },
  { method: "GET", path: "/team/{team_key}/years_participated", operationId: "getTeamYearsParticipated" },
  { method: "GET", path: "/teams/{page_num}", operationId: "getTeams" },
  { method: "GET", path: "/teams/{page_num}/keys", operationId: "getTeamsKeys" },
  { method: "GET", path: "/teams/{page_num}/simple", operationId: "getTeamsSimple" },
  { method: "GET", path: "/teams/{year}/{page_num}", operationId: "getTeamsByYear" },
  { method: "GET", path: "/teams/{year}/{page_num}/keys", operationId: "getTeamsByYearKeys" },
  { method: "GET", path: "/teams/{year}/{page_num}/simple", operationId: "getTeamsByYearSimple" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Loose JSON object shape used for year-specific payloads. */
export type Json = Record<string, unknown>;

/** A Win-Loss-Tie record for a team or an alliance. */
export interface WltRecord {
  wins: number;
  losses: number;
  ties: number;
  [key: string]: unknown;
}

/** Full team record. */
export interface Team {
  key: string;
  name: string;
  team_number: number;
  nickname?: string;
  city?: string;
  state_prov?: string;
  country?: string;
  rookie_year?: number;
  website?: string;
  school_name?: string;
  [key: string]: unknown;
}

/** Short-form team record. */
export interface TeamSimple {
  key: string;
  name: string;
  team_number: number;
  nickname?: string;
  city?: string;
  state_prov?: string;
  country?: string;
  [key: string]: unknown;
}

/** Full event record. */
export interface Event {
  key: string;
  name: string;
  event_code: string;
  event_type: number;
  event_type_string: string;
  start_date: string;
  end_date: string;
  year: number;
  city?: string;
  state_prov?: string;
  country?: string;
  [key: string]: unknown;
}

/** Short-form event record. */
export interface EventSimple {
  key: string;
  name: string;
  event_code: string;
  event_type: number;
  start_date: string;
  end_date: string;
  year: number;
  [key: string]: unknown;
}

/** Full match record. */
export interface Match {
  key: string;
  event_key: string;
  comp_level: string;
  match_number: number;
  set_number: number;
  alliances?: Json;
  score_breakdown?: Json;
  winning_alliance?: string;
  [key: string]: unknown;
}

/** Short-form match record. */
export interface MatchSimple {
  key: string;
  event_key: string;
  comp_level: string;
  match_number: number;
  set_number: number;
  alliances?: Json;
  winning_alliance?: string;
  [key: string]: unknown;
}

/** Award record. */
export interface Award {
  name: string;
  award_type: number;
  event_key: string;
  year: number;
  recipient_list?: readonly Json[];
  [key: string]: unknown;
}

/** Media record. */
export interface Media {
  type: string;
  foreign_key: string;
  details?: Json;
  preferred?: boolean;
  view_url?: string;
  direct_url?: string;
  [key: string]: unknown;
}

/** District descriptor. */
export interface DistrictList {
  key: string;
  display_name: string;
  abbreviation: string;
  year: number;
  [key: string]: unknown;
}

/** District ranking row. */
export interface DistrictRanking {
  team_key: string;
  rank: number;
  point_total: number;
  rookie_bonus?: number;
  event_points?: readonly Json[];
  [key: string]: unknown;
}

/** Team status at a single event. */
export interface TeamEventStatus {
  qual?: Json;
  playoff?: Json;
  alliance?: Json;
  alliance_status_str?: string;
  playoff_status_str?: string;
  overall_status_str?: string;
  next_match_key?: string | null;
  last_match_key?: string | null;
  [key: string]: unknown;
}

/** Event ranking payload. */
export interface EventRanking {
  rankings: readonly Json[];
  sort_order_info: readonly Json[];
  extra_stats_info?: readonly Json[];
  [key: string]: unknown;
}

/** Event OPR payload. */
export interface EventOPRs {
  oprs?: Record<string, number>;
  dprs?: Record<string, number>;
  ccwms?: Record<string, number>;
  [key: string]: unknown;
}

/** Event district points payload. */
export interface EventDistrictPoints {
  points: Record<string, Json>;
  tiebreakers?: Record<string, Json>;
  [key: string]: unknown;
}

/** Event insights payload (year specific). */
export interface EventInsights {
  qual?: Json;
  playoff?: Json;
  [key: string]: unknown;
}

/** Event predictions payload (year specific). */
export interface EventPredictions {
  [key: string]: unknown;
}

/** API status payload. */
export interface ApiStatus {
  current_season: number;
  max_season: number;
  is_datafeed_down: boolean;
  down_events: readonly string[];
  android?: Json;
  ios?: Json;
  [key: string]: unknown;
}

/** Zebra MotionWorks payload. */
export interface Zebra {
  key: string;
  times: readonly number[];
  alliances: Json;
  [key: string]: unknown;
}

/** Team robot record. */
export interface TeamRobot {
  key: string;
  team_key: string;
  year: number;
  robot_name: string;
  [key: string]: unknown;
}

/** Elimination alliance record. */
export interface EliminationAlliance {
  picks: readonly string[];
  name?: string | null;
  backup?: Json;
  declines?: readonly string[];
  status?: Json;
  [key: string]: unknown;
}

/** Constructor options for {@link TBAClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** TBA auth key sent in the `X-TBA-Auth-Key` header. */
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
  /** Sent as `If-None-Match` to enable ETag based caching. */
  ifNoneMatch?: string;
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

const DEFAULT_BASE_URL = "https://www.thebluealliance.com/api/v3";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for The Blue Alliance API v3.
 *
 * @example
 * const client = new TBAClient({ apiKey: process.env.TBA_KEY });
 * const team = await client.getTeam("frc254");
 */
export class TBAClient {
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
  buildUrl(path: string, pathParams: Record<string, PathValue> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  /** Endpoint descriptor for an operation id, or `undefined` when unknown. */
  static endpoint(operationId: string): EndpointSpec | undefined {
    return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  }

  /** Execute an operation by its OpenAPI `operationId` with path parameters. */
  async call<T = unknown>(
    operationId: string,
    pathParams: Record<string, PathValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const endpoint = TBAClient.endpoint(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, pathParams, options);
  }

  /** `GET /district/{district_key}/events` */
  getDistrictEvents(districtKey: string, o?: RequestOptions): Promise<Event[]> {
    return this.call<Event[]>("getDistrictEvents", { district_key: districtKey }, o);
  }

  /** `GET /district/{district_key}/events/keys` */
  getDistrictEventsKeys(districtKey: string, o?: RequestOptions): Promise<string[]> {
    return this.call<string[]>("getDistrictEventsKeys", { district_key: districtKey }, o);
  }

  /** `GET /district/{district_key}/events/simple` */
  getDistrictEventsSimple(districtKey: string, o?: RequestOptions): Promise<EventSimple[]> {
    return this.call<EventSimple[]>("getDistrictEventsSimple", { district_key: districtKey }, o);
  }

  /** `GET /district/{district_key}/rankings` */
  getDistrictRankings(districtKey: string, o?: RequestOptions): Promise<DistrictRanking[]> {
    return this.call<DistrictRanking[]>("getDistrictRankings", { district_key: districtKey }, o);
  }

  /** `GET /district/{district_key}/teams` */
  getDistrictTeams(districtKey: string, o?: RequestOptions): Promise<Team[]> {
    return this.call<Team[]>("getDistrictTeams", { district_key: districtKey }, o);
  }

  /** `GET /district/{district_key}/teams/keys` */
  getDistrictTeamsKeys(districtKey: string, o?: RequestOptions): Promise<string[]> {
    return this.call<string[]>("getDistrictTeamsKeys", { district_key: districtKey }, o);
  }

  /** `GET /district/{district_key}/teams/simple` */
  getDistrictTeamsSimple(districtKey: string, o?: RequestOptions): Promise<TeamSimple[]> {
    return this.call<TeamSimple[]>("getDistrictTeamsSimple", { district_key: districtKey }, o);
  }

  /** `GET /districts/{year}` */
  getDistrictsByYear(year: number, o?: RequestOptions): Promise<DistrictList[]> {
    return this.call<DistrictList[]>("getDistrictsByYear", { year }, o);
  }

  /** `GET /event/{event_key}` */
  getEvent(eventKey: string, o?: RequestOptions): Promise<Event> {
    return this.call<Event>("getEvent", { event_key: eventKey }, o);
  }

  /** `GET /event/{event_key}/alliances` */
  getEventAlliances(eventKey: string, o?: RequestOptions): Promise<EliminationAlliance[]> {
    return this.call<EliminationAlliance[]>("getEventAlliances", { event_key: eventKey }, o);
  }

  /** `GET /event/{event_key}/awards` */
  getEventAwards(eventKey: string, o?: RequestOptions): Promise<Award[]> {
    return this.call<Award[]>("getEventAwards", { event_key: eventKey }, o);
  }

  /** `GET /event/{event_key}/district_points` */
  getEventDistrictPoints(eventKey: string, o?: RequestOptions): Promise<EventDistrictPoints> {
    return this.call<EventDistrictPoints>("getEventDistrictPoints", { event_key: eventKey }, o);
  }

  /** `GET /event/{event_key}/insights` */
  getEventInsights(eventKey: string, o?: RequestOptions): Promise<EventInsights> {
    return this.call<EventInsights>("getEventInsights", { event_key: eventKey }, o);
  }

  /** `GET /event/{event_key}/matches` */
  getEventMatches(eventKey: string, o?: RequestOptions): Promise<Match[]> {
    return this.call<Match[]>("getEventMatches", { event_key: eventKey }, o);
  }

  /** `GET /event/{event_key}/matches/keys` */
  getEventMatchesKeys(eventKey: string, o?: RequestOptions): Promise<string[]> {
    return this.call<string[]>("getEventMatchesKeys", { event_key: eventKey }, o);
  }

  /** `GET /event/{event_key}/matches/simple` */
  getEventMatchesSimple(eventKey: string, o?: RequestOptions): Promise<MatchSimple[]> {
    return this.call<MatchSimple[]>("getEventMatchesSimple", { event_key: eventKey }, o);
  }

  /** `GET /event/{event_key}/matches/timeseries` */
  getEventMatchTimeseries(eventKey: string, o?: RequestOptions): Promise<string[]> {
    return this.call<string[]>("getEventMatchTimeseries", { event_key: eventKey }, o);
  }

  /** `GET /event/{event_key}/oprs` */
  getEventOPRs(eventKey: string, o?: RequestOptions): Promise<EventOPRs> {
    return this.call<EventOPRs>("getEventOPRs", { event_key: eventKey }, o);
  }

  /** `GET /event/{event_key}/predictions` */
  getEventPredictions(eventKey: string, o?: RequestOptions): Promise<EventPredictions> {
    return this.call<EventPredictions>("getEventPredictions", { event_key: eventKey }, o);
  }

  /** `GET /event/{event_key}/rankings` */
  getEventRankings(eventKey: string, o?: RequestOptions): Promise<EventRanking> {
    return this.call<EventRanking>("getEventRankings", { event_key: eventKey }, o);
  }

  /** `GET /event/{event_key}/simple` */
  getEventSimple(eventKey: string, o?: RequestOptions): Promise<EventSimple> {
    return this.call<EventSimple>("getEventSimple", { event_key: eventKey }, o);
  }

  /** `GET /event/{event_key}/teams` */
  getEventTeams(eventKey: string, o?: RequestOptions): Promise<Team[]> {
    return this.call<Team[]>("getEventTeams", { event_key: eventKey }, o);
  }

  /** `GET /event/{event_key}/teams/keys` */
  getEventTeamsKeys(eventKey: string, o?: RequestOptions): Promise<string[]> {
    return this.call<string[]>("getEventTeamsKeys", { event_key: eventKey }, o);
  }

  /** `GET /event/{event_key}/teams/simple` */
  getEventTeamsSimple(eventKey: string, o?: RequestOptions): Promise<TeamSimple[]> {
    return this.call<TeamSimple[]>("getEventTeamsSimple", { event_key: eventKey }, o);
  }

  /** `GET /event/{event_key}/teams/statuses` */
  getEventTeamsStatuses(eventKey: string, o?: RequestOptions): Promise<Record<string, TeamEventStatus>> {
    return this.call<Record<string, TeamEventStatus>>("getEventTeamsStatuses", { event_key: eventKey }, o);
  }

  /** `GET /events/{year}` */
  getEventsByYear(year: number, o?: RequestOptions): Promise<Event[]> {
    return this.call<Event[]>("getEventsByYear", { year }, o);
  }

  /** `GET /events/{year}/keys` */
  getEventsByYearKeys(year: number, o?: RequestOptions): Promise<string[]> {
    return this.call<string[]>("getEventsByYearKeys", { year }, o);
  }

  /** `GET /events/{year}/simple` */
  getEventsByYearSimple(year: number, o?: RequestOptions): Promise<EventSimple[]> {
    return this.call<EventSimple[]>("getEventsByYearSimple", { year }, o);
  }

  /** `GET /match/{match_key}` */
  getMatch(matchKey: string, o?: RequestOptions): Promise<Match> {
    return this.call<Match>("getMatch", { match_key: matchKey }, o);
  }

  /** `GET /match/{match_key}/simple` */
  getMatchSimple(matchKey: string, o?: RequestOptions): Promise<MatchSimple> {
    return this.call<MatchSimple>("getMatchSimple", { match_key: matchKey }, o);
  }

  /** `GET /match/{match_key}/timeseries` */
  getMatchTimeseries(matchKey: string, o?: RequestOptions): Promise<Json[]> {
    return this.call<Json[]>("getMatchTimeseries", { match_key: matchKey }, o);
  }

  /** `GET /match/{match_key}/zebra_motionworks` */
  getMatchZebra(matchKey: string, o?: RequestOptions): Promise<Zebra> {
    return this.call<Zebra>("getMatchZebra", { match_key: matchKey }, o);
  }

  /** `GET /status` */
  getStatus(o?: RequestOptions): Promise<ApiStatus> {
    return this.call<ApiStatus>("getStatus", {}, o);
  }

  /** `GET /team/{team_key}` */
  getTeam(teamKey: string, o?: RequestOptions): Promise<Team> {
    return this.call<Team>("getTeam", { team_key: teamKey }, o);
  }

  /** `GET /team/{team_key}/awards` */
  getTeamAwards(teamKey: string, o?: RequestOptions): Promise<Award[]> {
    return this.call<Award[]>("getTeamAwards", { team_key: teamKey }, o);
  }

  /** `GET /team/{team_key}/awards/{year}` */
  getTeamAwardsByYear(teamKey: string, year: number, o?: RequestOptions): Promise<Award[]> {
    return this.call<Award[]>("getTeamAwardsByYear", { team_key: teamKey, year }, o);
  }

  /** `GET /team/{team_key}/districts` */
  getTeamDistricts(teamKey: string, o?: RequestOptions): Promise<DistrictList[]> {
    return this.call<DistrictList[]>("getTeamDistricts", { team_key: teamKey }, o);
  }

  /** `GET /team/{team_key}/event/{event_key}/awards` */
  getTeamEventAwards(teamKey: string, eventKey: string, o?: RequestOptions): Promise<Award[]> {
    return this.call<Award[]>("getTeamEventAwards", { team_key: teamKey, event_key: eventKey }, o);
  }

  /** `GET /team/{team_key}/event/{event_key}/matches` */
  getTeamEventMatches(teamKey: string, eventKey: string, o?: RequestOptions): Promise<Match[]> {
    return this.call<Match[]>("getTeamEventMatches", { team_key: teamKey, event_key: eventKey }, o);
  }

  /** `GET /team/{team_key}/event/{event_key}/matches/keys` */
  getTeamEventMatchesKeys(teamKey: string, eventKey: string, o?: RequestOptions): Promise<string[]> {
    return this.call<string[]>("getTeamEventMatchesKeys", { team_key: teamKey, event_key: eventKey }, o);
  }

  /** `GET /team/{team_key}/event/{event_key}/matches/simple` */
  getTeamEventMatchesSimple(teamKey: string, eventKey: string, o?: RequestOptions): Promise<Match[]> {
    return this.call<Match[]>("getTeamEventMatchesSimple", { team_key: teamKey, event_key: eventKey }, o);
  }

  /** `GET /team/{team_key}/event/{event_key}/status` */
  getTeamEventStatus(teamKey: string, eventKey: string, o?: RequestOptions): Promise<TeamEventStatus> {
    return this.call<TeamEventStatus>("getTeamEventStatus", { team_key: teamKey, event_key: eventKey }, o);
  }

  /** `GET /team/{team_key}/events` */
  getTeamEvents(teamKey: string, o?: RequestOptions): Promise<Event[]> {
    return this.call<Event[]>("getTeamEvents", { team_key: teamKey }, o);
  }

  /** `GET /team/{team_key}/events/keys` */
  getTeamEventsKeys(teamKey: string, o?: RequestOptions): Promise<string[]> {
    return this.call<string[]>("getTeamEventsKeys", { team_key: teamKey }, o);
  }

  /** `GET /team/{team_key}/events/simple` */
  getTeamEventsSimple(teamKey: string, o?: RequestOptions): Promise<EventSimple[]> {
    return this.call<EventSimple[]>("getTeamEventsSimple", { team_key: teamKey }, o);
  }

  /** `GET /team/{team_key}/events/{year}` */
  getTeamEventsByYear(teamKey: string, year: number, o?: RequestOptions): Promise<Event[]> {
    return this.call<Event[]>("getTeamEventsByYear", { team_key: teamKey, year }, o);
  }

  /** `GET /team/{team_key}/events/{year}/keys` */
  getTeamEventsByYearKeys(teamKey: string, year: number, o?: RequestOptions): Promise<string[]> {
    return this.call<string[]>("getTeamEventsByYearKeys", { team_key: teamKey, year }, o);
  }

  /** `GET /team/{team_key}/events/{year}/simple` */
  getTeamEventsByYearSimple(teamKey: string, year: number, o?: RequestOptions): Promise<EventSimple[]> {
    return this.call<EventSimple[]>("getTeamEventsByYearSimple", { team_key: teamKey, year }, o);
  }

  /** `GET /team/{team_key}/events/{year}/statuses` */
  getTeamEventsStatusesByYear(
    teamKey: string,
    year: number,
    o?: RequestOptions
  ): Promise<Record<string, TeamEventStatus>> {
    return this.call<Record<string, TeamEventStatus>>(
      "getTeamEventsStatusesByYear",
      { team_key: teamKey, year },
      o
    );
  }

  /** `GET /team/{team_key}/matches/{year}` */
  getTeamMatchesByYear(teamKey: string, year: number, o?: RequestOptions): Promise<Match[]> {
    return this.call<Match[]>("getTeamMatchesByYear", { team_key: teamKey, year }, o);
  }

  /** `GET /team/{team_key}/matches/{year}/keys` */
  getTeamMatchesByYearKeys(teamKey: string, year: number, o?: RequestOptions): Promise<string[]> {
    return this.call<string[]>("getTeamMatchesByYearKeys", { team_key: teamKey, year }, o);
  }

  /** `GET /team/{team_key}/matches/{year}/simple` */
  getTeamMatchesByYearSimple(teamKey: string, year: number, o?: RequestOptions): Promise<MatchSimple[]> {
    return this.call<MatchSimple[]>("getTeamMatchesByYearSimple", { team_key: teamKey, year }, o);
  }

  /** `GET /team/{team_key}/media/tag/{media_tag}` */
  getTeamMediaByTag(teamKey: string, mediaTag: string, o?: RequestOptions): Promise<Media[]> {
    return this.call<Media[]>("getTeamMediaByTag", { team_key: teamKey, media_tag: mediaTag }, o);
  }

  /** `GET /team/{team_key}/media/tag/{media_tag}/{year}` */
  getTeamMediaByTagYear(teamKey: string, mediaTag: string, year: number, o?: RequestOptions): Promise<Media[]> {
    return this.call<Media[]>("getTeamMediaByTagYear", { team_key: teamKey, media_tag: mediaTag, year }, o);
  }

  /** `GET /team/{team_key}/media/{year}` */
  getTeamMediaByYear(teamKey: string, year: number, o?: RequestOptions): Promise<Media[]> {
    return this.call<Media[]>("getTeamMediaByYear", { team_key: teamKey, year }, o);
  }

  /** `GET /team/{team_key}/robots` */
  getTeamRobots(teamKey: string, o?: RequestOptions): Promise<TeamRobot[]> {
    return this.call<TeamRobot[]>("getTeamRobots", { team_key: teamKey }, o);
  }

  /** `GET /team/{team_key}/simple` */
  getTeamSimple(teamKey: string, o?: RequestOptions): Promise<TeamSimple> {
    return this.call<TeamSimple>("getTeamSimple", { team_key: teamKey }, o);
  }

  /** `GET /team/{team_key}/social_media` */
  getTeamSocialMedia(teamKey: string, o?: RequestOptions): Promise<Media[]> {
    return this.call<Media[]>("getTeamSocialMedia", { team_key: teamKey }, o);
  }

  /** `GET /team/{team_key}/years_participated` */
  getTeamYearsParticipated(teamKey: string, o?: RequestOptions): Promise<number[]> {
    return this.call<number[]>("getTeamYearsParticipated", { team_key: teamKey }, o);
  }

  /** `GET /teams/{page_num}` */
  getTeams(pageNum: number, o?: RequestOptions): Promise<Team[]> {
    return this.call<Team[]>("getTeams", { page_num: pageNum }, o);
  }

  /** `GET /teams/{page_num}/keys` */
  getTeamsKeys(pageNum: number, o?: RequestOptions): Promise<string[]> {
    return this.call<string[]>("getTeamsKeys", { page_num: pageNum }, o);
  }

  /** `GET /teams/{page_num}/simple` */
  getTeamsSimple(pageNum: number, o?: RequestOptions): Promise<TeamSimple[]> {
    return this.call<TeamSimple[]>("getTeamsSimple", { page_num: pageNum }, o);
  }

  /** `GET /teams/{year}/{page_num}` */
  getTeamsByYear(year: number, pageNum: number, o?: RequestOptions): Promise<Team[]> {
    return this.call<Team[]>("getTeamsByYear", { year, page_num: pageNum }, o);
  }

  /** `GET /teams/{year}/{page_num}/keys` */
  getTeamsByYearKeys(year: number, pageNum: number, o?: RequestOptions): Promise<string[]> {
    return this.call<string[]>("getTeamsByYearKeys", { year, page_num: pageNum }, o);
  }

  /** `GET /teams/{year}/{page_num}/simple` */
  getTeamsByYearSimple(year: number, pageNum: number, o?: RequestOptions): Promise<TeamSimple[]> {
    return this.call<TeamSimple[]>("getTeamsByYearSimple", { year, page_num: pageNum }, o);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams);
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
        if (this.apiKey) {
          headers.set("X-TBA-Auth-Key", sanitizeHeaderValue(this.apiKey));
        }
        if (options.ifNoneMatch) {
          headers.set("If-None-Match", sanitizeHeaderValue(options.ifNoneMatch));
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

/** Convenience factory mirroring `new TBAClient(options)`. */
export function createClient(options: ClientOptions = {}): TBAClient {
  return new TBAClient(options);
}
