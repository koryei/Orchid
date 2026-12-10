/**
 * Zero-dependency TypeScript SDK for the balldontlie NBA API
 * (`apisguru-apis-balldontlie.io-1.0.0-openapi`).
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
  { method: "GET", path: "/api/v1/games", operationId: "allGamesExampleParameters" },
  { method: "GET", path: "/api/v1/games/32881", operationId: "specificGame" },
  { method: "GET", path: "/api/v1/players", operationId: "allPlayersSearch" },
  { method: "GET", path: "/api/v1/players/237", operationId: "specificPlayer" },
  { method: "GET", path: "/api/v1/stats", operationId: "allStatsExampleParameters" },
  { method: "GET", path: "/api/v1/teams", operationId: "allTeams" },
  { method: "GET", path: "/api/v1/teams/1", operationId: "specificTeam" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A team as returned by the balldontlie API. */
export interface Team {
  readonly id: number;
  readonly conference?: string;
  readonly division?: string;
  readonly city?: string;
  readonly name?: string;
  readonly full_name?: string;
  readonly abbreviation?: string;
}

/** A player as returned by the balldontlie API. */
export interface Player {
  readonly id: number;
  readonly first_name?: string;
  readonly last_name?: string;
  readonly position?: string;
  readonly height_feet?: number | null;
  readonly height_inches?: number | null;
  readonly weight_pounds?: number | null;
  readonly team?: Team;
}

/** A game as returned by the balldontlie API. */
export interface Game {
  readonly id: number;
  readonly date?: string;
  readonly season?: number;
  readonly period?: number;
  readonly status?: string;
  readonly time?: string;
  readonly postseason?: boolean;
  readonly home_team_score?: number;
  readonly visitor_team_score?: number;
  readonly home_team?: Team;
  readonly visitor_team?: Team;
}

/** A stat line as returned by the balldontlie API. */
export interface Stat {
  readonly id: number;
  readonly min?: string;
  readonly pts?: number;
  readonly ast?: number;
  readonly reb?: number;
  readonly game?: Game;
  readonly player?: Player;
  readonly team?: Team;
}

/** Generic paginated envelope used by the balldontlie API. */
export interface Paginated<T> {
  readonly data: readonly T[];
  readonly meta?: {
    readonly total_pages?: number;
    readonly current_page?: number;
    readonly next_page?: number | null;
    readonly per_page?: number;
    readonly total_count?: number;
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

/** Query parameters accepted by `GET /api/v1/games`. */
export interface GamesParams {
  seasons?: readonly number[];
  teamIds?: readonly number[];
  perPage?: number;
  cursor?: number;
}

/** Query parameters accepted by `GET /api/v1/players`. */
export interface PlayersParams {
  search?: string;
  perPage?: number;
  cursor?: number;
}

/** Query parameters accepted by `GET /api/v1/stats`. */
export interface StatsParams {
  seasons?: readonly number[];
  playerIds?: readonly number[];
  perPage?: number;
  cursor?: number;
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

const DEFAULT_BASE_URL = "https://balldontlie.io";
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

function joinIds(ids: readonly number[] | undefined): string | undefined {
  if (ids === undefined || ids.length === 0) {
    return undefined;
  }
  return ids.join(",");
}

function assertId(value: number, label: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`Invalid ${label}: ${String(value)}`);
  }
  return value;
}

/**
 * Typed client for the balldontlie NBA API.
 *
 * @example
 * const client = new OrchidClient();
 * const teams = await client.allTeams();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /api/v1/games` — all games, optionally filtered by seasons and teams. */
  async allGames(params: GamesParams = {}, options: RequestOptions = {}): Promise<Paginated<Game>> {
    return this.request<Paginated<Game>>(
      "GET",
      "/api/v1/games",
      {
        "seasons[]": joinIds(params.seasons),
        "team_ids[]": joinIds(params.teamIds),
        per_page: params.perPage,
        cursor: params.cursor,
      },
      options
    );
  }

  /** `GET /api/v1/games/{id}` — one specific game. */
  async specificGame(gameId = 32_881, options: RequestOptions = {}): Promise<Game> {
    const id = assertId(gameId, "gameId");
    const body = await this.request<{ data: Game }>("GET", `/api/v1/games/${id}`, {}, options);
    return body.data;
  }

  /** `GET /api/v1/players` — all players, optionally filtered by a search term. */
  async allPlayers(params: PlayersParams = {}, options: RequestOptions = {}): Promise<Paginated<Player>> {
    return this.request<Paginated<Player>>(
      "GET",
      "/api/v1/players",
      { search: params.search, per_page: params.perPage, cursor: params.cursor },
      options
    );
  }

  /** `GET /api/v1/players/{id}` — one specific player. */
  async specificPlayer(playerId = 237, options: RequestOptions = {}): Promise<Player> {
    const id = assertId(playerId, "playerId");
    const body = await this.request<{ data: Player }>("GET", `/api/v1/players/${id}`, {}, options);
    return body.data;
  }

  /** `GET /api/v1/stats` — all stats, optionally filtered by seasons and players. */
  async allStats(params: StatsParams = {}, options: RequestOptions = {}): Promise<Paginated<Stat>> {
    return this.request<Paginated<Stat>>(
      "GET",
      "/api/v1/stats",
      {
        "season[]": joinIds(params.seasons),
        "player_ids[]": joinIds(params.playerIds),
        per_page: params.perPage,
        cursor: params.cursor,
      },
      options
    );
  }

  /** `GET /api/v1/teams` — all teams. */
  async allTeams(options: RequestOptions = {}): Promise<Paginated<Team>> {
    return this.request<Paginated<Team>>("GET", "/api/v1/teams", {}, options);
  }

  /** `GET /api/v1/teams/{id}` — one specific team. */
  async specificTeam(teamId = 1, options: RequestOptions = {}): Promise<Team> {
    const id = assertId(teamId, "teamId");
    const body = await this.request<{ data: Team }>("GET", `/api/v1/teams/${id}`, {}, options);
    return body.data;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
