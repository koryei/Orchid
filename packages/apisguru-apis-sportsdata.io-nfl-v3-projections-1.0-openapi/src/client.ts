/**
 * Zero-dependency TypeScript SDK for the NFL v3 Projections API
 * (`apisguru-apis-sportsdata.io-nfl-v3-projections-1.0-openapi`).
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
  {
    method: "GET",
    path: "/{format}/DfsSlateOwnershipProjectionsBySlateID/{slateId}",
    operationId: "DfsSlateOwnershipProjectionsBySlateid",
  },
  { method: "GET", path: "/{format}/DfsSlatesByDate/{date}", operationId: "DfsSlatesByDate" },
  { method: "GET", path: "/{format}/DfsSlatesByWeek/{season}/{week}", operationId: "DfsSlatesByWeek" },
  {
    method: "GET",
    path: "/{format}/FantasyDefenseProjectionsByGame/{season}/{week}",
    operationId: "ProjectedFantasyDefenseGameStatsWDfsSalaries",
  },
  {
    method: "GET",
    path: "/{format}/FantasyDefenseProjectionsBySeason/{season}",
    operationId: "ProjectedFantasyDefenseSeasonStatsWAdp",
  },
  {
    method: "GET",
    path: "/{format}/IdpPlayerGameProjectionStatsByPlayerID/{season}/{week}/{playerid}",
    operationId: "IdpProjectedPlayerGameStatsByPlayerWInjuriesLineupsDfsSalaries",
  },
  {
    method: "GET",
    path: "/{format}/IdpPlayerGameProjectionStatsByTeam/{season}/{week}/{team}",
    operationId: "IdpProjectedPlayerGameStatsByTeamWInjuriesLineupsDfsSalaries",
  },
  {
    method: "GET",
    path: "/{format}/IdpPlayerGameProjectionStatsByWeek/{season}/{week}",
    operationId: "IdpProjectedPlayerGameStatsByWeekWInjuriesLineupsDfsSalaries",
  },
  { method: "GET", path: "/{format}/InjuredPlayers", operationId: "InjuredPlayers" },
  {
    method: "GET",
    path: "/{format}/PlayerGameProjectionStatsByPlayerID/{season}/{week}/{playerid}",
    operationId: "ProjectedPlayerGameStatsByPlayerWInjuriesLineupsDfsSalaries",
  },
  {
    method: "GET",
    path: "/{format}/PlayerGameProjectionStatsByTeam/{season}/{week}/{team}",
    operationId: "ProjectedPlayerGameStatsByTeamWInjuriesLineupsDfsSalaries",
  },
  {
    method: "GET",
    path: "/{format}/PlayerGameProjectionStatsByWeek/{season}/{week}",
    operationId: "ProjectedPlayerGameStatsByWeekWInjuriesLineupsDfsSalaries",
  },
  {
    method: "GET",
    path: "/{format}/PlayerSeasonProjectionStats/{season}",
    operationId: "ProjectedPlayerSeasonStatsWAdp",
  },
  {
    method: "GET",
    path: "/{format}/PlayerSeasonProjectionStatsByPlayerID/{season}/{playerid}",
    operationId: "ProjectedPlayerSeasonStatsByPlayerWAdp",
  },
  {
    method: "GET",
    path: "/{format}/PlayerSeasonProjectionStatsByTeam/{season}/{team}",
    operationId: "ProjectedPlayerSeasonStatsByTeamWAdp",
  },
  {
    method: "GET",
    path: "/{format}/UpcomingDfsSlateOwnershipProjections",
    operationId: "UpcomingDfsSlateOwnershipProjections",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Response serialization accepted by the `{format}` path segment. */
export type ResponseFormat = "XML" | "JSON";

/** Any JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A player or team schedule entry. */
export interface Schedule {
  readonly GameKey?: string | null;
  readonly Season?: number;
  readonly Week?: number;
  readonly AwayTeam?: string | null;
  readonly HomeTeam?: string | null;
  readonly [field: string]: unknown;
}

/** A DFS slate with its games and players. */
export interface DfsSlate {
  readonly SlateID?: number;
  readonly Operator?: string | null;
  readonly OperatorName?: string | null;
  readonly SalaryCap?: number | null;
  readonly [field: string]: unknown;
}

/** A player's projected ownership percentage on a DFS slate. */
export interface DfsSlatePlayerOwnershipProjection {
  readonly SlateID?: number;
  readonly PlayerID?: number | null;
  readonly ProjectedOwnershipPercentage?: number;
  readonly IsCaptain?: boolean;
  readonly [field: string]: unknown;
}

/** A DFS slate together with its ownership projections. */
export interface DfsSlateWithOwnershipProjection {
  readonly SlateID?: number;
  readonly Operator?: string | null;
  readonly OperatorStartTime?: string | null;
  readonly SlateOwnershipProjections?: DfsSlatePlayerOwnershipProjection[];
  readonly [field: string]: unknown;
}

/** A projected team-defense stat line for a single game. */
export interface FantasyDefenseGameProjection {
  readonly PlayerID?: number | null;
  readonly Team?: string | null;
  readonly Season?: number;
  readonly Week?: number | null;
  readonly FantasyPoints?: number | null;
  readonly [field: string]: unknown;
}

/** A projected team-defense stat line for a whole season. */
export interface FantasyDefenseSeasonProjection {
  readonly PlayerID?: number | null;
  readonly Team?: string | null;
  readonly Season?: number;
  readonly FantasyPoints?: number | null;
  readonly [field: string]: unknown;
}

/** An NFL player. */
export interface Player {
  readonly PlayerID?: number;
  readonly Name?: string | null;
  readonly Team?: string | null;
  readonly Position?: string | null;
  readonly InjuryStatus?: string | null;
  readonly [field: string]: unknown;
}

/** A player's projected stat line for a single game. */
export interface PlayerGameProjection {
  readonly PlayerID?: number | null;
  readonly Name?: string | null;
  readonly Team?: string | null;
  readonly Position?: string | null;
  readonly Season?: number;
  readonly Week?: number;
  readonly FantasyPoints?: number;
  readonly [field: string]: unknown;
}

/** A player's projected stat line for a whole season. */
export interface PlayerSeasonProjection {
  readonly PlayerID?: number | null;
  readonly Name?: string | null;
  readonly Team?: string | null;
  readonly Position?: string | null;
  readonly Season?: number;
  readonly FantasyPoints?: number;
  readonly [field: string]: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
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

/** Common `{format}` path parameter. */
export interface FormatParams {
  readonly format?: ResponseFormat;
}

/** `{format}/{season}` path parameters. */
export interface SeasonParams extends FormatParams {
  readonly season: string;
}

/** `{format}/{season}/{week}` path parameters. */
export interface SeasonWeekParams extends SeasonParams {
  readonly week: string;
}

/** `{format}/{season}/{week}/{playerid}` path parameters. */
export interface SeasonWeekPlayerParams extends SeasonWeekParams {
  readonly playerid: string;
}

/** `{format}/{season}/{week}/{team}` path parameters. */
export interface SeasonWeekTeamParams extends SeasonWeekParams {
  readonly team: string;
}

/** `{format}/{season}/{playerid}` path parameters. */
export interface SeasonPlayerParams extends SeasonParams {
  readonly playerid: string;
}

/** `{format}/{season}/{team}` path parameters. */
export interface SeasonTeamParams extends SeasonParams {
  readonly team: string;
}

/** `{format}/{date}` path parameters. */
export interface DateParams extends FormatParams {
  readonly date: string;
}

/** `{format}/{slateId}` path parameters. */
export interface SlateParams extends FormatParams {
  readonly slateId: string;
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/nfl/projections";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_PATH_CHARS = /[\u0000-\u001f\u007f/\\]/;

function encodePathParam(name: string, value: string): string {
  if (value.length === 0 || UNSAFE_PATH_CHARS.test(value) || value.includes("..")) {
    throw new Error(`Invalid path parameter "${name}"`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}"`);
    }
    return encodePathParam(name, value);
  });
}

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
 * Typed client for the NFL v3 Projections API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SUBSCRIPTION_KEY });
 * const slates = await client.dfsSlatesByWeek({ season: "2024REG", week: "1" });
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /{format}/DfsSlateOwnershipProjectionsBySlateID/{slateId}` */
  async dfsSlateOwnershipProjectionsBySlateid(
    params: SlateParams,
    options: RequestOptions = {}
  ): Promise<DfsSlateWithOwnershipProjection> {
    return this.request<DfsSlateWithOwnershipProjection>(
      "/{format}/DfsSlateOwnershipProjectionsBySlateID/{slateId}",
      { format: params.format ?? "JSON", slateId: params.slateId },
      options
    );
  }

  /** `GET /{format}/DfsSlatesByDate/{date}` */
  async dfsSlatesByDate(params: DateParams, options: RequestOptions = {}): Promise<DfsSlate[]> {
    return this.request<DfsSlate[]>(
      "/{format}/DfsSlatesByDate/{date}",
      { format: params.format ?? "JSON", date: params.date },
      options
    );
  }

  /** `GET /{format}/DfsSlatesByWeek/{season}/{week}` */
  async dfsSlatesByWeek(params: SeasonWeekParams, options: RequestOptions = {}): Promise<DfsSlate[]> {
    return this.request<DfsSlate[]>(
      "/{format}/DfsSlatesByWeek/{season}/{week}",
      { format: params.format ?? "JSON", season: params.season, week: params.week },
      options
    );
  }

  /** `GET /{format}/FantasyDefenseProjectionsByGame/{season}/{week}` */
  async projectedFantasyDefenseGameStatsWDfsSalaries(
    params: SeasonWeekParams,
    options: RequestOptions = {}
  ): Promise<FantasyDefenseGameProjection[]> {
    return this.request<FantasyDefenseGameProjection[]>(
      "/{format}/FantasyDefenseProjectionsByGame/{season}/{week}",
      { format: params.format ?? "JSON", season: params.season, week: params.week },
      options
    );
  }

  /** `GET /{format}/FantasyDefenseProjectionsBySeason/{season}` */
  async projectedFantasyDefenseSeasonStatsWAdp(
    params: SeasonParams,
    options: RequestOptions = {}
  ): Promise<FantasyDefenseSeasonProjection[]> {
    return this.request<FantasyDefenseSeasonProjection[]>(
      "/{format}/FantasyDefenseProjectionsBySeason/{season}",
      { format: params.format ?? "JSON", season: params.season },
      options
    );
  }

  /** `GET /{format}/IdpPlayerGameProjectionStatsByPlayerID/{season}/{week}/{playerid}` */
  async idpProjectedPlayerGameStatsByPlayerWInjuriesLineupsDfsSalaries(
    params: SeasonWeekPlayerParams,
    options: RequestOptions = {}
  ): Promise<PlayerGameProjection> {
    return this.request<PlayerGameProjection>(
      "/{format}/IdpPlayerGameProjectionStatsByPlayerID/{season}/{week}/{playerid}",
      {
        format: params.format ?? "JSON",
        season: params.season,
        week: params.week,
        playerid: params.playerid,
      },
      options
    );
  }

  /** `GET /{format}/IdpPlayerGameProjectionStatsByTeam/{season}/{week}/{team}` */
  async idpProjectedPlayerGameStatsByTeamWInjuriesLineupsDfsSalaries(
    params: SeasonWeekTeamParams,
    options: RequestOptions = {}
  ): Promise<PlayerGameProjection[]> {
    return this.request<PlayerGameProjection[]>(
      "/{format}/IdpPlayerGameProjectionStatsByTeam/{season}/{week}/{team}",
      { format: params.format ?? "JSON", season: params.season, week: params.week, team: params.team },
      options
    );
  }

  /** `GET /{format}/IdpPlayerGameProjectionStatsByWeek/{season}/{week}` */
  async idpProjectedPlayerGameStatsByWeekWInjuriesLineupsDfsSalaries(
    params: SeasonWeekParams,
    options: RequestOptions = {}
  ): Promise<PlayerGameProjection[]> {
    return this.request<PlayerGameProjection[]>(
      "/{format}/IdpPlayerGameProjectionStatsByWeek/{season}/{week}",
      { format: params.format ?? "JSON", season: params.season, week: params.week },
      options
    );
  }

  /** `GET /{format}/InjuredPlayers` */
  async injuredPlayers(params: FormatParams = {}, options: RequestOptions = {}): Promise<Player[]> {
    return this.request<Player[]>("/{format}/InjuredPlayers", { format: params.format ?? "JSON" }, options);
  }

  /** `GET /{format}/PlayerGameProjectionStatsByPlayerID/{season}/{week}/{playerid}` */
  async projectedPlayerGameStatsByPlayerWInjuriesLineupsDfsSalaries(
    params: SeasonWeekPlayerParams,
    options: RequestOptions = {}
  ): Promise<PlayerGameProjection> {
    return this.request<PlayerGameProjection>(
      "/{format}/PlayerGameProjectionStatsByPlayerID/{season}/{week}/{playerid}",
      {
        format: params.format ?? "JSON",
        season: params.season,
        week: params.week,
        playerid: params.playerid,
      },
      options
    );
  }

  /** `GET /{format}/PlayerGameProjectionStatsByTeam/{season}/{week}/{team}` */
  async projectedPlayerGameStatsByTeamWInjuriesLineupsDfsSalaries(
    params: SeasonWeekTeamParams,
    options: RequestOptions = {}
  ): Promise<PlayerGameProjection[]> {
    return this.request<PlayerGameProjection[]>(
      "/{format}/PlayerGameProjectionStatsByTeam/{season}/{week}/{team}",
      { format: params.format ?? "JSON", season: params.season, week: params.week, team: params.team },
      options
    );
  }

  /** `GET /{format}/PlayerGameProjectionStatsByWeek/{season}/{week}` */
  async projectedPlayerGameStatsByWeekWInjuriesLineupsDfsSalaries(
    params: SeasonWeekParams,
    options: RequestOptions = {}
  ): Promise<PlayerGameProjection[]> {
    return this.request<PlayerGameProjection[]>(
      "/{format}/PlayerGameProjectionStatsByWeek/{season}/{week}",
      { format: params.format ?? "JSON", season: params.season, week: params.week },
      options
    );
  }

  /** `GET /{format}/PlayerSeasonProjectionStats/{season}` */
  async projectedPlayerSeasonStatsWAdp(
    params: SeasonParams,
    options: RequestOptions = {}
  ): Promise<PlayerSeasonProjection[]> {
    return this.request<PlayerSeasonProjection[]>(
      "/{format}/PlayerSeasonProjectionStats/{season}",
      { format: params.format ?? "JSON", season: params.season },
      options
    );
  }

  /** `GET /{format}/PlayerSeasonProjectionStatsByPlayerID/{season}/{playerid}` */
  async projectedPlayerSeasonStatsByPlayerWAdp(
    params: SeasonPlayerParams,
    options: RequestOptions = {}
  ): Promise<PlayerSeasonProjection> {
    return this.request<PlayerSeasonProjection>(
      "/{format}/PlayerSeasonProjectionStatsByPlayerID/{season}/{playerid}",
      { format: params.format ?? "JSON", season: params.season, playerid: params.playerid },
      options
    );
  }

  /** `GET /{format}/PlayerSeasonProjectionStatsByTeam/{season}/{team}` */
  async projectedPlayerSeasonStatsByTeamWAdp(
    params: SeasonTeamParams,
    options: RequestOptions = {}
  ): Promise<PlayerSeasonProjection[]> {
    return this.request<PlayerSeasonProjection[]>(
      "/{format}/PlayerSeasonProjectionStatsByTeam/{season}/{team}",
      { format: params.format ?? "JSON", season: params.season, team: params.team },
      options
    );
  }

  /** `GET /{format}/UpcomingDfsSlateOwnershipProjections` */
  async upcomingDfsSlateOwnershipProjections(
    params: FormatParams = {},
    options: RequestOptions = {}
  ): Promise<DfsSlateWithOwnershipProjection[]> {
    return this.request<DfsSlateWithOwnershipProjection[]>(
      "/{format}/UpcomingDfsSlateOwnershipProjections",
      { format: params.format ?? "JSON" },
      options
    );
  }

  private async request<T>(
    template: string,
    pathParams: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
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
        if (this.apiKey !== undefined) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: GET ${path}`);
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
