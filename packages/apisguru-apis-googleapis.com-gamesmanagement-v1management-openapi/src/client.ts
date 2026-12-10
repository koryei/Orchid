/**
 * Zero-dependency TypeScript SDK for the Google Play Game Management API
 * (`apisguru-apis-googleapis.com-gamesmanagement-v1management-openapi`).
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
  { method: "POST", path: "/games/v1management/achievements/reset", operationId: "gamesManagement.achievements.resetAll" },
  {
    method: "POST",
    path: "/games/v1management/achievements/resetAllForAllPlayers",
    operationId: "gamesManagement.achievements.resetAllForAllPlayers",
  },
  {
    method: "POST",
    path: "/games/v1management/achievements/resetMultipleForAllPlayers",
    operationId: "gamesManagement.achievements.resetMultipleForAllPlayers",
  },
  {
    method: "POST",
    path: "/games/v1management/achievements/{achievementId}/reset",
    operationId: "gamesManagement.achievements.reset",
  },
  {
    method: "POST",
    path: "/games/v1management/achievements/{achievementId}/resetForAllPlayers",
    operationId: "gamesManagement.achievements.resetForAllPlayers",
  },
  {
    method: "GET",
    path: "/games/v1management/applications/{applicationId}/players/hidden",
    operationId: "gamesManagement.applications.listHidden",
  },
  {
    method: "DELETE",
    path: "/games/v1management/applications/{applicationId}/players/hidden/{playerId}",
    operationId: "gamesManagement.players.unhide",
  },
  {
    method: "POST",
    path: "/games/v1management/applications/{applicationId}/players/hidden/{playerId}",
    operationId: "gamesManagement.players.hide",
  },
  { method: "POST", path: "/games/v1management/events/reset", operationId: "gamesManagement.events.resetAll" },
  {
    method: "POST",
    path: "/games/v1management/events/resetAllForAllPlayers",
    operationId: "gamesManagement.events.resetAllForAllPlayers",
  },
  {
    method: "POST",
    path: "/games/v1management/events/resetMultipleForAllPlayers",
    operationId: "gamesManagement.events.resetMultipleForAllPlayers",
  },
  { method: "POST", path: "/games/v1management/events/{eventId}/reset", operationId: "gamesManagement.events.reset" },
  {
    method: "POST",
    path: "/games/v1management/events/{eventId}/resetForAllPlayers",
    operationId: "gamesManagement.events.resetForAllPlayers",
  },
  {
    method: "POST",
    path: "/games/v1management/leaderboards/{leaderboardId}/scores/reset",
    operationId: "gamesManagement.scores.reset",
  },
  {
    method: "POST",
    path: "/games/v1management/leaderboards/{leaderboardId}/scores/resetForAllPlayers",
    operationId: "gamesManagement.scores.resetForAllPlayers",
  },
  { method: "POST", path: "/games/v1management/scores/reset", operationId: "gamesManagement.scores.resetAll" },
  {
    method: "POST",
    path: "/games/v1management/scores/resetAllForAllPlayers",
    operationId: "gamesManagement.scores.resetAllForAllPlayers",
  },
  {
    method: "POST",
    path: "/games/v1management/scores/resetMultipleForAllPlayers",
    operationId: "gamesManagement.scores.resetMultipleForAllPlayers",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Google common query parameters shared by every operation. */
export interface GoogleQueryParams {
  /** V1 error format (`"1"` or `"2"`). */
  dollarXgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns indented responses. */
  prettyPrint?: boolean;
  /** Arbitrary quota-tracking string (max 40 chars). */
  quotaUser?: string;
  /** Upload protocol for media requests. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media requests. */
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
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
  query?: GoogleQueryParams;
}

/** An achievement reset result entry. */
export interface AchievementResetResponse {
  readonly currentState?: string;
  readonly definitionId?: string;
  readonly kind?: string;
  readonly updateOccurred?: boolean;
}

/** Response of `achievements.reset`. */
export interface AchievementResetAllResponse {
  readonly kind?: string;
  readonly results?: readonly AchievementResetResponse[];
}

/** Body of `achievements.resetMultipleForAllPlayers`. */
export interface AchievementResetMultipleForAllRequest {
  readonly achievement_ids?: readonly string[];
  readonly kind?: string;
}

/** Body of `events.resetMultipleForAllPlayers`. */
export interface EventsResetMultipleForAllRequest {
  readonly event_ids?: readonly string[];
  readonly kind?: string;
}

/** Body of `scores.resetMultipleForAllPlayers`. */
export interface ScoresResetMultipleForAllRequest {
  readonly kind?: string;
  readonly leaderboard_ids?: readonly string[];
}

/** Player level metadata. */
export interface GamesPlayerLevelResource {
  readonly level?: number;
  readonly maxExperiencePoints?: string;
  readonly minExperiencePoints?: string;
}

/** Player experience metadata. */
export interface GamesPlayerExperienceInfoResource {
  readonly currentExperiencePoints?: string;
  readonly currentLevel?: GamesPlayerLevelResource;
  readonly lastLevelUpTimestampMillis?: string;
  readonly nextLevel?: GamesPlayerLevelResource;
}

/** Profile settings of a player. */
export interface ProfileSettings {
  readonly kind?: string;
  readonly profileVisible?: boolean;
}

/** A Player resource. */
export interface Player {
  readonly avatarImageUrl?: string;
  readonly bannerUrlLandscape?: string;
  readonly bannerUrlPortrait?: string;
  readonly displayName?: string;
  readonly experienceInfo?: GamesPlayerExperienceInfoResource;
  readonly kind?: string;
  readonly name?: { readonly familyName?: string; readonly givenName?: string };
  readonly originalPlayerId?: string;
  readonly playerId?: string;
  readonly profileSettings?: ProfileSettings;
  readonly title?: string;
}

/** A hidden player entry. */
export interface HiddenPlayer {
  readonly hiddenTimeMillis?: string;
  readonly kind?: string;
  readonly player?: Player;
}

/** A list of hidden players. */
export interface HiddenPlayerList {
  readonly items?: readonly HiddenPlayer[];
  readonly kind?: string;
  readonly nextPageToken?: string;
}

/** A leaderboard reset result. */
export interface PlayerScoreResetResponse {
  readonly definitionId?: string;
  readonly kind?: string;
  readonly resetScoreTimeSpans?: readonly string[];
}

/** A list of leaderboard reset results. */
export interface PlayerScoreResetAllResponse {
  readonly kind?: string;
  readonly results?: readonly PlayerScoreResetResponse[];
}

/** Parameters accepted by {@link OrchidClient.listHiddenPlayers}. */
export interface ListHiddenParams {
  /** Maximum number of player resources to return. */
  maxResults?: number;
  /** Token returned by the previous request. */
  pageToken?: string;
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

const DEFAULT_BASE_URL = "https://gamesmanagement.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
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

function googleQuery(params: GoogleQueryParams | undefined, apiKey: string | undefined): Record<string, QueryValue> {
  const merged: Record<string, QueryValue> = {
    "$.xgafv": params?.dollarXgafv,
    access_token: params?.accessToken,
    alt: params?.alt,
    callback: params?.callback,
    fields: params?.fields,
    key: params?.key ?? apiKey,
    oauth_token: params?.oauthToken,
    prettyPrint: params?.prettyPrint,
    quotaUser: params?.quotaUser,
    upload_protocol: params?.uploadProtocol,
    uploadType: params?.uploadType,
  };
  return merged;
}

/** Typed client for the Google Play Game Management API. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams?: Record<string, string | number | boolean>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
      const value = pathParams?.[rawKey];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${rawKey}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /games/v1management/achievements/reset` */
  async achievementsResetAll(options: RequestOptions = {}): Promise<AchievementResetAllResponse> {
    return this.request("POST", "/games/v1management/achievements/reset", {}, options);
  }

  /** `POST /games/v1management/achievements/resetAllForAllPlayers` */
  async achievementsResetAllForAllPlayers(options: RequestOptions = {}): Promise<void> {
    await this.request("POST", "/games/v1management/achievements/resetAllForAllPlayers", {}, options);
  }

  /** `POST /games/v1management/achievements/resetMultipleForAllPlayers` */
  async achievementsResetMultipleForAllPlayers(
    body: AchievementResetMultipleForAllRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request(
      "POST",
      "/games/v1management/achievements/resetMultipleForAllPlayers",
      { body },
      options
    );
  }

  /** `POST /games/v1management/achievements/{achievementId}/reset` */
  async achievementsReset(
    achievementId: string,
    options: RequestOptions = {}
  ): Promise<AchievementResetResponse> {
    return this.request(
      "POST",
      "/games/v1management/achievements/{achievementId}/reset",
      { pathParams: { achievementId } },
      options
    );
  }

  /** `POST /games/v1management/achievements/{achievementId}/resetForAllPlayers` */
  async achievementsResetForAllPlayers(achievementId: string, options: RequestOptions = {}): Promise<void> {
    await this.request(
      "POST",
      "/games/v1management/achievements/{achievementId}/resetForAllPlayers",
      { pathParams: { achievementId } },
      options
    );
  }

  /** `GET /games/v1management/applications/{applicationId}/players/hidden` */
  async listHiddenPlayers(
    applicationId: string,
    params: ListHiddenParams = {},
    options: RequestOptions = {}
  ): Promise<HiddenPlayerList> {
    return this.request(
      "GET",
      "/games/v1management/applications/{applicationId}/players/hidden",
      {
        pathParams: { applicationId },
        query: { ...googleQuery(options.query, this.apiKey), maxResults: params.maxResults, pageToken: params.pageToken },
      },
      options
    );
  }

  /** `DELETE /games/v1management/applications/{applicationId}/players/hidden/{playerId}` */
  async unhidePlayer(applicationId: string, playerId: string, options: RequestOptions = {}): Promise<void> {
    await this.request(
      "DELETE",
      "/games/v1management/applications/{applicationId}/players/hidden/{playerId}",
      { pathParams: { applicationId, playerId } },
      options
    );
  }

  /** `POST /games/v1management/applications/{applicationId}/players/hidden/{playerId}` */
  async hidePlayer(applicationId: string, playerId: string, options: RequestOptions = {}): Promise<void> {
    await this.request(
      "POST",
      "/games/v1management/applications/{applicationId}/players/hidden/{playerId}",
      { pathParams: { applicationId, playerId } },
      options
    );
  }

  /** `POST /games/v1management/events/reset` */
  async eventsResetAll(options: RequestOptions = {}): Promise<void> {
    await this.request("POST", "/games/v1management/events/reset", {}, options);
  }

  /** `POST /games/v1management/events/resetAllForAllPlayers` */
  async eventsResetAllForAllPlayers(options: RequestOptions = {}): Promise<void> {
    await this.request("POST", "/games/v1management/events/resetAllForAllPlayers", {}, options);
  }

  /** `POST /games/v1management/events/resetMultipleForAllPlayers` */
  async eventsResetMultipleForAllPlayers(
    body: EventsResetMultipleForAllRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request("POST", "/games/v1management/events/resetMultipleForAllPlayers", { body }, options);
  }

  /** `POST /games/v1management/events/{eventId}/reset` */
  async eventsReset(eventId: string, options: RequestOptions = {}): Promise<void> {
    await this.request(
      "POST",
      "/games/v1management/events/{eventId}/reset",
      { pathParams: { eventId } },
      options
    );
  }

  /** `POST /games/v1management/events/{eventId}/resetForAllPlayers` */
  async eventsResetForAllPlayers(eventId: string, options: RequestOptions = {}): Promise<void> {
    await this.request(
      "POST",
      "/games/v1management/events/{eventId}/resetForAllPlayers",
      { pathParams: { eventId } },
      options
    );
  }

  /** `POST /games/v1management/leaderboards/{leaderboardId}/scores/reset` */
  async scoresReset(leaderboardId: string, options: RequestOptions = {}): Promise<PlayerScoreResetResponse> {
    return this.request(
      "POST",
      "/games/v1management/leaderboards/{leaderboardId}/scores/reset",
      { pathParams: { leaderboardId } },
      options
    );
  }

  /** `POST /games/v1management/leaderboards/{leaderboardId}/scores/resetForAllPlayers` */
  async scoresResetForAllPlayers(leaderboardId: string, options: RequestOptions = {}): Promise<void> {
    await this.request(
      "POST",
      "/games/v1management/leaderboards/{leaderboardId}/scores/resetForAllPlayers",
      { pathParams: { leaderboardId } },
      options
    );
  }

  /** `POST /games/v1management/scores/reset` */
  async scoresResetAll(options: RequestOptions = {}): Promise<PlayerScoreResetAllResponse> {
    return this.request("POST", "/games/v1management/scores/reset", {}, options);
  }

  /** `POST /games/v1management/scores/resetAllForAllPlayers` */
  async scoresResetAllForAllPlayers(options: RequestOptions = {}): Promise<void> {
    await this.request("POST", "/games/v1management/scores/resetAllForAllPlayers", {}, options);
  }

  /** `POST /games/v1management/scores/resetMultipleForAllPlayers` */
  async scoresResetMultipleForAllPlayers(
    body: ScoresResetMultipleForAllRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request("POST", "/games/v1management/scores/resetMultipleForAllPlayers", { body }, options);
  }

  private async request<T>(
    method: string,
    path: string,
    call: {
      pathParams?: Record<string, string | number | boolean>;
      query?: Record<string, QueryValue>;
      body?: unknown;
    },
    options: RequestOptions
  ): Promise<T> {
    const query = call.query ?? googleQuery(options.query, this.apiKey);
    const url = this.buildUrl(path, call.pathParams, query);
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
        if (this.accessToken) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (call.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(call.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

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
