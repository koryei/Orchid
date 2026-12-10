/**
 * Zero-dependency TypeScript SDK for the Halo API Stats service
 * (`apisguru-apis-haloapi.com-stats-1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Authentication uses the `Ocp-Apim-Subscription-Key` header (or the
 * `subscription-key` query parameter) declared by the OpenAPI document.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/h5/arena/matches/{matchId}", operationId: "Halo-5-Match-Result-Arena" },
  { method: "GET", path: "/h5/campaign/matches/{matchId}", operationId: "Halo-5-Match-Result-Campaign" },
  { method: "GET", path: "/h5/companies/{companyId}", operationId: "Halo-5-Company" },
  { method: "GET", path: "/h5/companies/{companyId}/commendations", operationId: "Halo-5-Company-Commendations" },
  { method: "GET", path: "/h5/custom/matches/{matchId}", operationId: "Halo-5-Match-Result-Custom" },
  { method: "GET", path: "/h5/customlocal/matches/{matchId}", operationId: "Halo-5-Match-Result-Custom-Local" },
  { method: "GET", path: "/h5/matches/{matchId}/events", operationId: "Halo-5-Match-Events" },
  {
    method: "GET",
    path: "/h5/player-leaderboards/csr/{seasonId}/{playlistId}",
    operationId: "Halo-5-Leaderboard-Player-CSR",
  },
  { method: "GET", path: "/h5/players/{player}/commendations", operationId: "Halo-5-Player-Commendations" },
  { method: "GET", path: "/h5/players/{player}/matches", operationId: "Halo-5-Player-Match-History" },
  { method: "GET", path: "/h5/servicerecords/arena", operationId: "Halo-5-Player-Service-Records-Arena" },
  { method: "GET", path: "/h5/servicerecords/campaign", operationId: "Halo-5-Player-Service-Records-Campaign" },
  { method: "GET", path: "/h5/servicerecords/custom", operationId: "Halo-5-Player-Service-Records-Custom" },
  {
    method: "GET",
    path: "/h5/servicerecords/customlocal",
    operationId: "Halo-5-Player-Service-Records-Custom-Local",
  },
  { method: "GET", path: "/h5/servicerecords/warzone", operationId: "Halo-5-Player-Service-Records-Warzone" },
  { method: "GET", path: "/h5/warzone/matches/{matchId}", operationId: "Halo-5-Match-Result-Warzone" },
  { method: "GET", path: "/h5pc/custom/matches/{matchId}", operationId: "Halo-5-PC-Match-Result-Custom" },
  { method: "GET", path: "/h5pc/players/{player}/matches", operationId: "Halo-5-PC-Player-Match-History" },
  { method: "GET", path: "/h5pc/servicerecords/custom", operationId: "Halo-5-PC-Player-Service-Records-Custom" },
  { method: "GET", path: "/hw2/matches/{matchId}", operationId: "Halo-Wars-2-Match-Result" },
  { method: "GET", path: "/hw2/matches/{matchId}/events", operationId: "Halo-Wars-2-Match-Events" },
  {
    method: "GET",
    path: "/hw2/player-leaderboards/csr/{seasonId}/{playlistId}",
    operationId: "Halo-Wars-2-Leaderboard-Player-CSR",
  },
  {
    method: "GET",
    path: "/hw2/players/{player}/campaign-progress",
    operationId: "Halo-Wars-2-Player-Campaign-Progress",
  },
  { method: "GET", path: "/hw2/players/{player}/matches", operationId: "Halo-Wars-2-Player-Match-History" },
  { method: "GET", path: "/hw2/players/{player}/stats", operationId: "Halo-Wars-2-Player-Stats-Summary" },
  {
    method: "GET",
    path: "/hw2/players/{player}/stats/seasons/{seasonId}",
    operationId: "Halo-Wars-2-Player-Season-Stats-Summary",
  },
  { method: "GET", path: "/hw2/playlist/{playlistId}/rating", operationId: "Halo-Wars-2-Player-Playlist-Ratings" },
  { method: "GET", path: "/hw2/xp", operationId: "Halo-Wars-2-Player-XPs" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A decoded JSON value returned by the Halo Stats API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Per-call options accepted by every operation. */
export interface RequestOptions {
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
  /** Per-call subscription key overriding the client key. */
  apiKey?: string;
}

/** Path parameters of the match-result and match-events operations. */
export interface MatchParams extends RequestOptions {
  matchId: string;
}

/** Path parameters of the company operations. */
export interface CompanyParams extends RequestOptions {
  companyId: string;
}

/** Path parameters of the player operations. */
export interface PlayerParams extends RequestOptions {
  player: string;
}

/** Parameters of `/h5/players/{player}/matches` and `/h5pc/players/{player}/matches`. */
export interface PlayerMatchesParams extends PlayerParams {
  /** Comma separated game modes (`arena,campaign,custom,customlocal,warzone`). */
  modes?: string;
  /** 0-based index of the first result. */
  start?: number;
  /** Maximum number of results (1-25). */
  count?: number;
  /** Populates the time component of `MatchCompletedDate`. */
  includeTimes?: boolean;
}

/** Parameters of the CSR leaderboard operations. */
export interface CsrLeaderboardParams extends RequestOptions {
  seasonId: string;
  playlistId: string;
  /** Maximum number of results (1-250). */
  count?: number;
}

/** Parameters of `/hw2/players/{player}/matches`. */
export interface WarsPlayerMatchesParams extends PlayerParams {
  /** Match type filter (`custom` or `matchmaking`). */
  matchType?: string;
  start?: number;
  count?: number;
}

/** Parameters of `/hw2/players/{player}/stats/seasons/{seasonId}`. */
export interface WarsSeasonStatsParams extends PlayerParams {
  /** A Season ID or `current`. */
  seasonId: string;
}

/** Parameters of the `/servicerecords/*` operations. */
export interface ServiceRecordsParams extends RequestOptions {
  /** Comma separated Gamertags (up to 32). */
  players: string;
  /** Season ID, `NonSeasonal`, or omitted for the current season. */
  seasonId?: string;
}

/** Parameters of `/hw2/playlist/{playlistId}/rating`. */
export interface PlaylistRatingParams extends RequestOptions {
  playlistId: string;
  /** Comma separated Gamertags (up to 6). */
  players: string;
}

/** Parameters of `/hw2/xp`. */
export interface XpParams extends RequestOptions {
  /** Comma separated Gamertags (up to 6). */
  players: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://www.haloapi.com/stats";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const API_KEY_HEADER = "Ocp-Apim-Subscription-Key";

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
 * Typed client for the Halo Stats API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.HALO_KEY });
 * const match = await client.halo5MatchResultArena({ matchId: "abc" });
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

  /** `GET /h5/arena/matches/{matchId}` - Halo 5 Match Result, Arena. */
  halo5MatchResultArena(params: MatchParams): Promise<JsonValue> {
    return this.request("GET", "/h5/arena/matches/{matchId}", params, { matchId: params.matchId });
  }

  /** `GET /h5/campaign/matches/{matchId}` - Halo 5 Match Result, Campaign. */
  halo5MatchResultCampaign(params: MatchParams): Promise<JsonValue> {
    return this.request("GET", "/h5/campaign/matches/{matchId}", params, { matchId: params.matchId });
  }

  /** `GET /h5/companies/{companyId}` - Halo 5 Company details. */
  halo5Company(params: CompanyParams): Promise<JsonValue> {
    return this.request("GET", "/h5/companies/{companyId}", params, { companyId: params.companyId });
  }

  /** `GET /h5/companies/{companyId}/commendations` - Halo 5 Company commendations. */
  halo5CompanyCommendations(params: CompanyParams): Promise<JsonValue> {
    return this.request("GET", "/h5/companies/{companyId}/commendations", params, {
      companyId: params.companyId,
    });
  }

  /** `GET /h5/custom/matches/{matchId}` - Halo 5 Match Result, Custom. */
  halo5MatchResultCustom(params: MatchParams): Promise<JsonValue> {
    return this.request("GET", "/h5/custom/matches/{matchId}", params, { matchId: params.matchId });
  }

  /** `GET /h5/customlocal/matches/{matchId}` - Halo 5 Match Result, Custom Local. */
  halo5MatchResultCustomLocal(params: MatchParams): Promise<JsonValue> {
    return this.request("GET", "/h5/customlocal/matches/{matchId}", params, { matchId: params.matchId });
  }

  /** `GET /h5/matches/{matchId}/events` - Halo 5 Match Events. */
  halo5MatchEvents(params: MatchParams): Promise<JsonValue> {
    return this.request("GET", "/h5/matches/{matchId}/events", params, { matchId: params.matchId });
  }

  /** `GET /h5/player-leaderboards/csr/{seasonId}/{playlistId}` - Halo 5 CSR leaderboard. */
  halo5LeaderboardPlayerCsr(params: CsrLeaderboardParams): Promise<JsonValue> {
    return this.request(
      "GET",
      "/h5/player-leaderboards/csr/{seasonId}/{playlistId}",
      params,
      { seasonId: params.seasonId, playlistId: params.playlistId },
      { count: params.count }
    );
  }

  /** `GET /h5/players/{player}/commendations` - Halo 5 Player Commendations. */
  halo5PlayerCommendations(params: PlayerParams): Promise<JsonValue> {
    return this.request("GET", "/h5/players/{player}/commendations", params, { player: params.player });
  }

  /** `GET /h5/players/{player}/matches` - Halo 5 Player Match History. */
  halo5PlayerMatchHistory(params: PlayerMatchesParams): Promise<JsonValue> {
    return this.request(
      "GET",
      "/h5/players/{player}/matches",
      params,
      { player: params.player },
      {
        modes: params.modes,
        start: params.start,
        count: params.count,
        "include-times": params.includeTimes,
      }
    );
  }

  /** `GET /h5/servicerecords/arena` - Halo 5 Service Records, Arena. */
  halo5ServiceRecordsArena(params: ServiceRecordsParams): Promise<JsonValue> {
    return this.request(
      "GET",
      "/h5/servicerecords/arena",
      params,
      {},
      { players: params.players, seasonId: params.seasonId }
    );
  }

  /** `GET /h5/servicerecords/campaign` - Halo 5 Service Records, Campaign. */
  halo5ServiceRecordsCampaign(params: ServiceRecordsParams): Promise<JsonValue> {
    return this.request("GET", "/h5/servicerecords/campaign", params, {}, { players: params.players });
  }

  /** `GET /h5/servicerecords/custom` - Halo 5 Service Records, Custom. */
  halo5ServiceRecordsCustom(params: ServiceRecordsParams): Promise<JsonValue> {
    return this.request("GET", "/h5/servicerecords/custom", params, {}, { players: params.players });
  }

  /** `GET /h5/servicerecords/customlocal` - Halo 5 Service Records, Custom Local. */
  halo5ServiceRecordsCustomLocal(params: ServiceRecordsParams): Promise<JsonValue> {
    return this.request("GET", "/h5/servicerecords/customlocal", params, {}, { players: params.players });
  }

  /** `GET /h5/servicerecords/warzone` - Halo 5 Service Records, Warzone. */
  halo5ServiceRecordsWarzone(params: ServiceRecordsParams): Promise<JsonValue> {
    return this.request("GET", "/h5/servicerecords/warzone", params, {}, { players: params.players });
  }

  /** `GET /h5/warzone/matches/{matchId}` - Halo 5 Match Result, Warzone. */
  halo5MatchResultWarzone(params: MatchParams): Promise<JsonValue> {
    return this.request("GET", "/h5/warzone/matches/{matchId}", params, { matchId: params.matchId });
  }

  /** `GET /h5pc/custom/matches/{matchId}` - Halo 5 PC Match Result, Custom. */
  halo5PcMatchResultCustom(params: MatchParams): Promise<JsonValue> {
    return this.request("GET", "/h5pc/custom/matches/{matchId}", params, { matchId: params.matchId });
  }

  /** `GET /h5pc/players/{player}/matches` - Halo 5 PC Player Match History. */
  halo5PcPlayerMatchHistory(params: PlayerMatchesParams): Promise<JsonValue> {
    return this.request(
      "GET",
      "/h5pc/players/{player}/matches",
      params,
      { player: params.player },
      {
        modes: params.modes,
        start: params.start,
        count: params.count,
        "include-times": params.includeTimes,
      }
    );
  }

  /** `GET /h5pc/servicerecords/custom` - Halo 5 PC Service Records, Custom. */
  halo5PcServiceRecordsCustom(params: ServiceRecordsParams): Promise<JsonValue> {
    return this.request("GET", "/h5pc/servicerecords/custom", params, {}, { players: params.players });
  }

  /** `GET /hw2/matches/{matchId}` - Halo Wars 2 Match Result. */
  haloWars2MatchResult(params: MatchParams): Promise<JsonValue> {
    return this.request("GET", "/hw2/matches/{matchId}", params, { matchId: params.matchId });
  }

  /** `GET /hw2/matches/{matchId}/events` - Halo Wars 2 Match Events. */
  haloWars2MatchEvents(params: MatchParams): Promise<JsonValue> {
    return this.request("GET", "/hw2/matches/{matchId}/events", params, { matchId: params.matchId });
  }

  /** `GET /hw2/player-leaderboards/csr/{seasonId}/{playlistId}` - Halo Wars 2 CSR leaderboard. */
  haloWars2LeaderboardPlayerCsr(params: CsrLeaderboardParams): Promise<JsonValue> {
    return this.request(
      "GET",
      "/hw2/player-leaderboards/csr/{seasonId}/{playlistId}",
      params,
      { seasonId: params.seasonId, playlistId: params.playlistId },
      { count: params.count }
    );
  }

  /** `GET /hw2/players/{player}/campaign-progress` - Halo Wars 2 Campaign Progress. */
  haloWars2PlayerCampaignProgress(params: PlayerParams): Promise<JsonValue> {
    return this.request("GET", "/hw2/players/{player}/campaign-progress", params, { player: params.player });
  }

  /** `GET /hw2/players/{player}/matches` - Halo Wars 2 Player Match History. */
  haloWars2PlayerMatchHistory(params: WarsPlayerMatchesParams): Promise<JsonValue> {
    return this.request(
      "GET",
      "/hw2/players/{player}/matches",
      params,
      { player: params.player },
      { matchType: params.matchType, start: params.start, count: params.count }
    );
  }

  /** `GET /hw2/players/{player}/stats` - Halo Wars 2 Player Stats Summary. */
  haloWars2PlayerStatsSummary(params: PlayerParams): Promise<JsonValue> {
    return this.request("GET", "/hw2/players/{player}/stats", params, { player: params.player });
  }

  /** `GET /hw2/players/{player}/stats/seasons/{seasonId}` - Halo Wars 2 Player Season Stats. */
  haloWars2PlayerSeasonStatsSummary(params: WarsSeasonStatsParams): Promise<JsonValue> {
    return this.request("GET", "/hw2/players/{player}/stats/seasons/{seasonId}", params, {
      player: params.player,
      seasonId: params.seasonId,
    });
  }

  /** `GET /hw2/playlist/{playlistId}/rating` - Halo Wars 2 Playlist Ratings. */
  haloWars2PlayerPlaylistRatings(params: PlaylistRatingParams): Promise<JsonValue> {
    return this.request(
      "GET",
      "/hw2/playlist/{playlistId}/rating",
      params,
      { playlistId: params.playlistId },
      { players: params.players }
    );
  }

  /** `GET /hw2/xp` - Halo Wars 2 Player XP and rank. */
  haloWars2PlayerXps(params: XpParams): Promise<JsonValue> {
    return this.request("GET", "/hw2/xp", params, {}, { players: params.players });
  }

  private async request(
    method: string,
    template: string,
    options: RequestOptions,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue> = {}
  ): Promise<JsonValue> {
    let path = template;
    for (const [name, value] of Object.entries(pathParams)) {
      path = path.split(`{${name}}`).join(encodeURIComponent(value));
    }
    const url = this.buildUrl(path, query);
    const apiKey = options.apiKey ?? this.apiKey;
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
        if (apiKey !== undefined && apiKey.length > 0) {
          headers.set(API_KEY_HEADER, sanitizeHeaderValue(apiKey));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as JsonValue;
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
