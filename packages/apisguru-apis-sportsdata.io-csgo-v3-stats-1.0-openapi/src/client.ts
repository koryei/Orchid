/**
 * Zero-dependency TypeScript SDK for the CS:GO v3 Stats API (sportsdata.io).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 * No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-sportsdata.io-csgo-v3-stats-1.0-openapi.json`.
 */
import type {
  Area,
  BoxScore,
  Competition,
  CompetitionDetail,
  Game,
  Membership,
  Player,
  SeasonTeam,
  Standing,
  Team,
  Venue,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Response serialization accepted by the `format` path segment. */
export type ResponseFormat = "json" | "xml";

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link CsgoStatsClient}. */
export interface CsgoStatsClientOptions {
  /** API root, defaults to `https://azure-api.sportsdata.io/v3/csgo/stats`. */
  baseUrl?: string;
  /** Subscription key sent as `Ocp-Apim-Subscription-Key`. */
  apiKey?: string;
  /** Subscription key sent as the `key` query parameter instead of a header. */
  queryApiKey?: string;
  /** Default response format for every call, defaults to `json`. */
  format?: ResponseFormat;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 20000. */
  timeoutMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class CsgoStatsApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CsgoStatsApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/csgo/stats";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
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

function isRetryable(err: unknown): boolean {
  if (err instanceof CsgoStatsApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the CS:GO v3 Stats API. */
export class CsgoStatsClient {
  readonly baseUrl: string;
  readonly format: ResponseFormat;
  private readonly apiKey?: string;
  private readonly queryApiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: CsgoStatsClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.format = options.format ?? "json";
    this.apiKey = options.apiKey;
    this.queryApiKey = options.queryApiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 20_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query: Record<string, string | number | boolean | undefined> = { ...opts.query };
    if (this.queryApiKey) {
      query.key = this.queryApiKey;
    }
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof CsgoStatsApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * 2 ** attempt;
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers({ Accept: "application/json" });
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    if (this.apiKey) {
      headers.set("Ocp-Apim-Subscription-Key", rejectHeaderInjection(this.apiKey));
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onAbort = (): void => controller.abort();
    opts.signal?.addEventListener("abort", onAbort, { once: true });
    try {
      const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new CsgoStatsApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
    }
  }

  private get<T>(
    pathTemplate: string,
    pathParams: Record<string, string | number | boolean> = {},
    opts: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>("GET", pathTemplate, {
      ...opts,
      pathParams: { format: this.format, ...pathParams },
    });
  }

  // ---- memberships --------------------------------------------------------

  /** `GET /{format}/ActiveMemberships` - Memberships (Active). */
  membershipsActive(format?: ResponseFormat): Promise<Membership[]> {
    return this.get<Membership[]>("/{format}/ActiveMemberships", format ? { format } : {});
  }

  /** `GET /{format}/HistoricalMemberships` - Memberships (Historical). */
  membershipsHistorical(format?: ResponseFormat): Promise<Membership[]> {
    return this.get<Membership[]>("/{format}/HistoricalMemberships", format ? { format } : {});
  }

  /** `GET /{format}/MembershipsByTeam/{teamid}` - Memberships by Team (Active). */
  membershipsByTeamActive(teamid: string | number, format?: ResponseFormat): Promise<Membership[]> {
    return this.get<Membership[]>("/{format}/MembershipsByTeam/{teamid}", {
      teamid,
      ...(format ? { format } : {}),
    });
  }

  /** `GET /{format}/HistoricalMembershipsByTeam/{teamid}` - Memberships by Team (Historical). */
  membershipsByTeamHistorical(teamid: string | number, format?: ResponseFormat): Promise<Membership[]> {
    return this.get<Membership[]>("/{format}/HistoricalMembershipsByTeam/{teamid}", {
      teamid,
      ...(format ? { format } : {}),
    });
  }

  // ---- areas --------------------------------------------------------------

  /** `GET /{format}/Areas` - Areas (Countries). */
  areasCountries(format?: ResponseFormat): Promise<Area[]> {
    return this.get<Area[]>("/{format}/Areas", format ? { format } : {});
  }

  // ---- games --------------------------------------------------------------

  /** `GET /{format}/BoxScore/{gameid}` - Box Score. */
  boxScore(gameid: string | number, format?: ResponseFormat): Promise<BoxScore[]> {
    return this.get<BoxScore[]>("/{format}/BoxScore/{gameid}", { gameid, ...(format ? { format } : {}) });
  }

  /** `GET /{format}/BoxScores/{date}` - Box Scores by Date. */
  boxScoresByDate(date: string, format?: ResponseFormat): Promise<BoxScore[]> {
    return this.get<BoxScore[]>("/{format}/BoxScores/{date}", { date, ...(format ? { format } : {}) });
  }

  /** `GET /{format}/GamesByDate/{date}` - Games by Date. */
  gamesByDate(date: string, format?: ResponseFormat): Promise<Game[]> {
    return this.get<Game[]>("/{format}/GamesByDate/{date}", { date, ...(format ? { format } : {}) });
  }

  /** `GET /{format}/Schedule/{roundid}` - Schedule. */
  schedule(roundid: string | number, format?: ResponseFormat): Promise<Game[]> {
    return this.get<Game[]>("/{format}/Schedule/{roundid}", { roundid, ...(format ? { format } : {}) });
  }

  // ---- competitions -------------------------------------------------------

  /** `GET /{format}/CompetitionDetails/{competitionid}` - Competition Fixtures (League Details). */
  competitionFixturesLeagueDetails(competitionid: string | number, format?: ResponseFormat): Promise<CompetitionDetail> {
    return this.get<CompetitionDetail>("/{format}/CompetitionDetails/{competitionid}", {
      competitionid,
      ...(format ? { format } : {}),
    });
  }

  /** `GET /{format}/Competitions` - Competitions (Leagues). */
  competitionsLeagues(format?: ResponseFormat): Promise<Competition[]> {
    return this.get<Competition[]>("/{format}/Competitions", format ? { format } : {});
  }

  /** `GET /{format}/SeasonTeams/{seasonid}` - Season Teams. */
  seasonTeams(seasonid: string | number, format?: ResponseFormat): Promise<SeasonTeam[]> {
    return this.get<SeasonTeam[]>("/{format}/SeasonTeams/{seasonid}", { seasonid, ...(format ? { format } : {}) });
  }

  /** `GET /{format}/Standings/{roundid}` - Standings. */
  standings(roundid: string | number, format?: ResponseFormat): Promise<Standing[]> {
    return this.get<Standing[]>("/{format}/Standings/{roundid}", { roundid, ...(format ? { format } : {}) });
  }

  // ---- players ------------------------------------------------------------

  /** `GET /{format}/Player/{playerid}` - Player. */
  player(playerid: string | number, format?: ResponseFormat): Promise<Player> {
    return this.get<Player>("/{format}/Player/{playerid}", { playerid, ...(format ? { format } : {}) });
  }

  /** `GET /{format}/Players` - Players. */
  players(format?: ResponseFormat): Promise<Player[]> {
    return this.get<Player[]>("/{format}/Players", format ? { format } : {});
  }

  /** `GET /{format}/PlayersByTeam/{teamid}` - Players by Team. */
  playersByTeam(teamid: string | number, format?: ResponseFormat): Promise<Player[]> {
    return this.get<Player[]>("/{format}/PlayersByTeam/{teamid}", { teamid, ...(format ? { format } : {}) });
  }

  // ---- teams & venues -----------------------------------------------------

  /** `GET /{format}/Teams` - Teams. */
  teams(format?: ResponseFormat): Promise<Team[]> {
    return this.get<Team[]>("/{format}/Teams", format ? { format } : {});
  }

  /** `GET /{format}/Venues` - Venues. */
  venues(format?: ResponseFormat): Promise<Venue[]> {
    return this.get<Venue[]>("/{format}/Venues", format ? { format } : {});
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/{format}/ActiveMemberships", operationId: "MembershipsActive" },
  { method: "GET", path: "/{format}/Areas", operationId: "AreasCountries" },
  { method: "GET", path: "/{format}/BoxScore/{gameid}", operationId: "BoxScore" },
  { method: "GET", path: "/{format}/BoxScores/{date}", operationId: "BoxScoresByDate" },
  {
    method: "GET",
    path: "/{format}/CompetitionDetails/{competitionid}",
    operationId: "CompetitionFixturesLeagueDetails",
  },
  { method: "GET", path: "/{format}/Competitions", operationId: "CompetitionsLeagues" },
  { method: "GET", path: "/{format}/GamesByDate/{date}", operationId: "GamesByDate" },
  { method: "GET", path: "/{format}/HistoricalMemberships", operationId: "MembershipsHistorical" },
  { method: "GET", path: "/{format}/HistoricalMembershipsByTeam/{teamid}", operationId: "MembershipsByTeamHistorical" },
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
