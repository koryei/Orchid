/**
 * Zero-dependency TypeScript SDK for the SportsDataIO "CBB v3 Stats" API
 * (`apisguru-apis-sportsdata.io-cbb-v3-stats-1.0-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `URLSearchParams`,
 * `Headers` and `AbortController` — no runtime npm dependencies.
 *
 * Hardened against hostile inputs: origin-override/SSRF base URLs, path
 * traversal in path parameters, prototype-polluted parameter objects, CRLF
 * header injection and subscription-key leakage in error messages.
 */
import type {
  BoxScore,
  ClientOptions,
  Conference,
  EndpointSpec,
  FetchLike,
  Game,
  PathParams,
  Player,
  PlayerGame,
  PlayerGameProjection,
  PlayerSeason,
  RequestOptions,
  ResponseFormat,
  Season,
  Stadium,
  Team,
  TeamGame,
  TeamSeason,
  Tournament,
} from "./schema";

export type {
  BoxScore,
  ClientOptions,
  Conference,
  EndpointSpec,
  FetchLike,
  Game,
  PathParams,
  Period,
  Player,
  PlayerGame,
  PlayerGameProjection,
  PlayerSeason,
  RequestOptions,
  ResponseFormat,
  Season,
  Stadium,
  Team,
  TeamGame,
  TeamSeason,
  Tournament,
} from "./schema";

/**
 * Compact route table: `"<operationId> <path>"` for every operation of the
 * OpenAPI document. One string per operation keeps the bundle small while
 * still deriving the endpoint manifest, the path table and the method names.
 */
const ROUTES: readonly string[] = [
  "AreGamesInProgress /AreAnyGamesInProgress",
  "BoxScore /BoxScore/{gameid}",
  "BoxScoresByDate /BoxScores/{date}",
  "BoxScoresByDateDelta /BoxScoresDelta/{date}/{minutes}",
  "CurrentSeason /CurrentSeason",
  "Schedules /Games/{season}",
  "GamesByDate /GamesByDate/{date}",
  "InjuredPlayers /InjuredPlayers",
  "LeagueHierarchy /LeagueHierarchy",
  "PlayerDetailsByPlayer /Player/{playerid}",
  "ProjectedPlayerGameStatsByDate /PlayerGameProjectionStatsByDate/{date}",
  "ProjectedPlayerGameStatsByPlayer /PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
  "PlayerGameStatsByDate /PlayerGameStatsByDate/{date}",
  "PlayerGameStatsByPlayer /PlayerGameStatsByPlayer/{date}/{playerid}",
  "PlayerGameLogsBySeason /PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}",
  "PlayerSeasonStats /PlayerSeasonStats/{season}",
  "PlayerSeasonStatsByPlayer /PlayerSeasonStatsByPlayer/{season}/{playerid}",
  "PlayerSeasonStatsByTeam /PlayerSeasonStatsByTeam/{season}/{team}",
  "PlayerDetailsByActive /Players",
  "PlayerDetailsByTeam /Players/{team}",
  "Stadiums /Stadiums",
  "TeamGameStatsByDate /TeamGameStatsByDate/{date}",
  "TeamGameLogsBySeason /TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
  "TeamSeasonStats /TeamSeasonStats/{season}",
  "TournamentHierarchy /Tournament/{season}",
  "Teams /teams",
];

/** `operationId -> "/{format}/..."` template table. */
const PATHS: Record<string, string> = {};

/** 100% of the `(METHOD, path)` pairs defined by the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((route) => {
  const space = route.indexOf(" ");
  const operationId = route.slice(0, space);
  const path = "/{format}" + route.slice(space + 1);
  PATHS[operationId] = path;
  return { method: "GET", path, operationId };
});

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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/cbb/stats";
const API_KEY_HEADER = "Ocp-Apim-Subscription-Key";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_PARAM_LENGTH = 255;

/** Dangerous parameter names that would pollute `Object.prototype`. */
const FORBIDDEN_PARAM_KEYS = new Set(["__proto__", "prototype", "constructor"]);

/** Percent-encoded traversal sequences that must never reach the path. */
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;

/** Reject traversal, control characters, encoded separators and oversize values. */
function assertSafeParamValue(name: string, raw: string): void {
  if (raw.length > MAX_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error(`Control character in path parameter: ${name}`);
  }
  if (ENCODED_TRAVERSAL.test(raw)) {
    throw new Error(`Encoded traversal sequence in path parameter: ${name}`);
  }
  if (raw.includes("/") || raw.includes("\\") || raw.includes("..")) {
    throw new Error(`Path traversal blocked in parameter: ${name}`);
  }
}

/** Reject CRLF/NUL header injection. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Redact secret-looking material (API keys, bearer tokens) from text. */
export function redactSecrets(text: string): string {
  return text
    .replace(/(Ocp-Apim-Subscription-Key)[=:]\s*[^\s,;]+/gi, "$1: [REDACTED]")
    .replace(/\bkey=[^&\s]+/gi, "key=[REDACTED]")
    .replace(/\bBearer\s+[^\s,;]+/gi, "Bearer [REDACTED]")
    .replace(/\bsk-[A-Za-z0-9_-]{4,}/g, "[REDACTED]");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Fill `{name}` template segments from own data properties only, so inherited
 * (prototype-polluted) values can never reach a request path.
 */
function fillPath(template: string, params: PathParams): string {
  const source: PathParams = {};
  for (const key of Object.keys(params)) {
    if (FORBIDDEN_PARAM_KEYS.has(key)) {
      continue;
    }
    const descriptor = Object.getOwnPropertyDescriptor(params, key);
    if (!descriptor || typeof descriptor.value === "undefined") {
      continue;
    }
    const value = descriptor.value;
    if (typeof value !== "string" && typeof value !== "number") {
      throw new Error(`Invalid path parameter type: ${key}`);
    }
    source[key] = value;
  }
  return template.replace(/\{(\w+)\}/g, (_match, name: string) => {
    if (FORBIDDEN_PARAM_KEYS.has(name)) {
      throw new Error(`Forbidden path parameter: ${name}`);
    }
    const value = source[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const raw = String(value);
    assertSafeParamValue(name, raw);
    return encodeURIComponent(raw);
  });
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

/**
 * Typed client for the SportsDataIO CBB v3 Stats API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SPORTSDATA_KEY });
 * const teams = await client.teams();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly format: ResponseFormat;
  private readonly apiKey: string | undefined;
  private readonly apiKeyIn: "header" | "query";
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiKeyIn = options.apiKeyIn ?? "header";
    this.format = options.format ?? "JSON";
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for an endpoint path, filling path parameters.
   *
   * Rejects non-HTTP(S) protocols, credentials/userinfo, origin overrides
   * (`@host`, `//host`), backslash normalisation and path traversal so a
   * hostile parameter can never redirect a request to another origin.
   */
  buildUrl(template: string, params: PathParams = {}): URL {
    const merged: PathParams = { ...params };
    if (merged.format === undefined) {
      merged.format = this.format;
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username || baseUrl.password) {
      throw new Error("Credentials in base URL are not allowed");
    }
    const relative = fillPath(template, merged);
    if (relative.includes("\\") || relative.includes("://") || relative.startsWith("//")) {
      throw new Error("Host override blocked in request path");
    }
    const url = new URL(base + (relative.startsWith("/") ? relative : "/" + relative));
    if (url.origin !== baseUrl.origin || url.username || url.password) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const basePath = baseUrl.pathname.endsWith("/") ? baseUrl.pathname : baseUrl.pathname + "/";
    if (!url.pathname.startsWith(basePath)) {
      throw new Error("Path escape blocked (SSRF)");
    }
    if (url.pathname.split("/").some((segment) => segment === "." || segment === "..")) {
      throw new Error("Path traversal blocked");
    }
    if (this.apiKey !== undefined && this.apiKeyIn === "query") {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  /** Dispatch one `GET` operation by `operationId`. */
  async call<T>(
    operationId: string,
    params: PathParams = {},
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("GET", this.buildUrl(PATHS[operationId] ?? "", params), options);
  }

  private async request<T>(method: string, url: URL, options: RequestOptions = {}): Promise<T> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const callerSignal = options.signal;
      const forwardAbort = (): void => controller.abort();
      if (callerSignal) {
        if (callerSignal.aborted) {
          controller.abort();
        } else {
          callerSignal.addEventListener("abort", forwardAbort, { once: true });
        }
      }
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          if (/[\r\n\u0000]/.test(key)) {
            throw new Error("Invalid header name");
          }
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined && this.apiKeyIn === "header") {
          headers.set(API_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const parsed = parseBody(await response.text());

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${url.pathname}`),
          response.status,
          parsed
        );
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
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
  }
}

/**
 * One typed method per OpenAPI operation. Declared as a merged interface so
 * every signature stays explicit while the runtime body is a single shared
 * dispatch helper installed on the prototype.
 */
export interface OrchidClient {
  /** `GET /{format}/AreAnyGamesInProgress` */
  areGamesInProgress(
    params?: { format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<boolean>;
  /** `GET /{format}/BoxScore/{gameid}` */
  boxScore(
    params: { gameid: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<BoxScore>;
  /** `GET /{format}/BoxScores/{date}` */
  boxScoresByDate(
    params: { date: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<BoxScore[]>;
  /** `GET /{format}/BoxScoresDelta/{date}/{minutes}` */
  boxScoresByDateDelta(
    params: { date: string; minutes: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<BoxScore[]>;
  /** `GET /{format}/CurrentSeason` */
  currentSeason(params?: { format?: ResponseFormat }, options?: RequestOptions): Promise<Season>;
  /** `GET /{format}/Games/{season}` */
  schedules(
    params: { season: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<Game[]>;
  /** `GET /{format}/GamesByDate/{date}` */
  gamesByDate(
    params: { date: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<Game[]>;
  /** `GET /{format}/InjuredPlayers` */
  injuredPlayers(
    params?: { format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<Player[]>;
  /** `GET /{format}/LeagueHierarchy` */
  leagueHierarchy(
    params?: { format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<Conference[]>;
  /** `GET /{format}/Player/{playerid}` */
  playerDetailsByPlayer(
    params: { playerid: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<Player>;
  /** `GET /{format}/PlayerGameProjectionStatsByDate/{date}` */
  projectedPlayerGameStatsByDate(
    params: { date: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<PlayerGameProjection[]>;
  /** `GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}` */
  projectedPlayerGameStatsByPlayer(
    params: { date: string; playerid: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<PlayerGameProjection>;
  /** `GET /{format}/PlayerGameStatsByDate/{date}` */
  playerGameStatsByDate(
    params: { date: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<PlayerGame[]>;
  /** `GET /{format}/PlayerGameStatsByPlayer/{date}/{playerid}` */
  playerGameStatsByPlayer(
    params: { date: string; playerid: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<PlayerGame>;
  /** `GET /{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}` */
  playerGameLogsBySeason(
    params: { season: string; playerid: string; numberofgames: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<PlayerGame[]>;
  /** `GET /{format}/PlayerSeasonStats/{season}` */
  playerSeasonStats(
    params: { season: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<PlayerSeason[]>;
  /** `GET /{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}` */
  playerSeasonStatsByPlayer(
    params: { season: string; playerid: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<PlayerSeason>;
  /** `GET /{format}/PlayerSeasonStatsByTeam/{season}/{team}` */
  playerSeasonStatsByTeam(
    params: { season: string; team: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<PlayerSeason[]>;
  /** `GET /{format}/Players` */
  playerDetailsByActive(
    params?: { format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<Player[]>;
  /** `GET /{format}/Players/{team}` */
  playerDetailsByTeam(
    params: { team: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<Player[]>;
  /** `GET /{format}/Stadiums` */
  stadiums(params?: { format?: ResponseFormat }, options?: RequestOptions): Promise<Stadium[]>;
  /** `GET /{format}/TeamGameStatsByDate/{date}` */
  teamGameStatsByDate(
    params: { date: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<TeamGame[]>;
  /** `GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}` */
  teamGameLogsBySeason(
    params: { season: string; teamid: string; numberofgames: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<TeamGame[]>;
  /** `GET /{format}/TeamSeasonStats/{season}` */
  teamSeasonStats(
    params: { season: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<TeamSeason[]>;
  /** `GET /{format}/Tournament/{season}` */
  tournamentHierarchy(
    params: { season: string; format?: ResponseFormat },
    options?: RequestOptions
  ): Promise<Tournament>;
  /** `GET /{format}/teams` */
  teams(params?: { format?: ResponseFormat }, options?: RequestOptions): Promise<Team[]>;
}

/**
 * Install the runtime body of every operation method on the prototype. Each
 * method forwards its `operationId` to the shared dispatch helper, keeping the
 * emitted bundle to a single function per table entry.
 */
const proto = OrchidClient.prototype as unknown as Record<string, unknown>;
for (const operationId of Object.keys(PATHS)) {
  proto[operationId.charAt(0).toLowerCase() + operationId.slice(1)] = function dispatch(
    this: OrchidClient,
    params: PathParams = {},
    options?: RequestOptions
  ): Promise<unknown> {
    return this.call(operationId, params, options);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
