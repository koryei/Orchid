/**
 * Zero-dependency TypeScript SDK for the Google Play Game Services Publishing
 * API `v1configuration`.
 *
 * Only Web Standards are used: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Every operation of the OpenAPI document is implemented
 * here and declared in {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)`
 * parity with
 * `specs/valid/apisguru-apis-googleapis.com-gamesconfiguration-v1configuration-openapi.json`.
 */
import type {
  AchievementConfiguration,
  AchievementConfigurationListResponse,
  GoogleQueryParams,
  LeaderboardConfiguration,
  LeaderboardConfigurationListResponse,
  ListQueryParams,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link GamesConfigurationClient}. */
export interface GamesConfigurationClientOptions {
  /** API root, defaults to `https://gamesconfiguration.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth bearer token. */
  token?: string;
  /** Async OAuth bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** API key sent as the `key` query parameter when set. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class GamesConfigurationApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "GamesConfigurationApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://gamesconfiguration.googleapis.com";

/**
 * Maps the SDK's camelCase query parameter names onto the wire names used by
 * Google discovery documents (`$.xgafv` is the only renamed parameter).
 */
const QUERY_WIRE_NAMES: Readonly<Record<string, string>> = { xgafv: "$.xgafv" };

function toWireQuery(query: Record<string, string | number | boolean | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    out[QUERY_WIRE_NAMES[key] ?? key] = String(value);
  }
  return out;
}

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
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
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
    for (const [key, value] of Object.entries(toWireQuery(query))) {
      url.searchParams.set(key, value);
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
  if (err instanceof GamesConfigurationApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Play Game Services Publishing API `v1configuration`. */
export class GamesConfigurationClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly apiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: GamesConfigurationClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query: Record<string, string | number | boolean | undefined> = { ...opts.query };
    if (this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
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
          err instanceof GamesConfigurationApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new GamesConfigurationApiError(
        `HTTP ${response.status} for ${method} ${url}`,
        response.status,
        parsed
      );
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- achievementConfigurations ------------------------------------------

  /** `GET /games/v1configuration/achievements/{achievementId}` - Retrieves the metadata of an achievement configuration. */
  getAchievement(achievementId: string, params: GoogleQueryParams = {}): Promise<AchievementConfiguration> {
    return this.request<AchievementConfiguration>("GET", "/games/v1configuration/achievements/{achievementId}", {
      pathParams: { achievementId },
      query: { ...params },
    });
  }

  /** `PUT /games/v1configuration/achievements/{achievementId}` - Updates the metadata of an achievement configuration. */
  updateAchievement(
    achievementId: string,
    body: AchievementConfiguration,
    params: GoogleQueryParams = {}
  ): Promise<AchievementConfiguration> {
    return this.request<AchievementConfiguration>("PUT", "/games/v1configuration/achievements/{achievementId}", {
      pathParams: { achievementId },
      query: { ...params },
      body,
    });
  }

  /** `DELETE /games/v1configuration/achievements/{achievementId}` - Deletes an achievement configuration. */
  async deleteAchievement(achievementId: string, params: GoogleQueryParams = {}): Promise<void> {
    await this.request<void>("DELETE", "/games/v1configuration/achievements/{achievementId}", {
      pathParams: { achievementId },
      query: { ...params },
    });
  }

  /** `GET /games/v1configuration/applications/{applicationId}/achievements` - Lists the achievement configurations of an application. */
  listAchievements(
    applicationId: string,
    params: ListQueryParams = {}
  ): Promise<AchievementConfigurationListResponse> {
    return this.request<AchievementConfigurationListResponse>(
      "GET",
      "/games/v1configuration/applications/{applicationId}/achievements",
      { pathParams: { applicationId }, query: { ...params } }
    );
  }

  /** `POST /games/v1configuration/applications/{applicationId}/achievements` - Inserts a new achievement configuration. */
  insertAchievement(
    applicationId: string,
    body: AchievementConfiguration,
    params: GoogleQueryParams = {}
  ): Promise<AchievementConfiguration> {
    return this.request<AchievementConfiguration>(
      "POST",
      "/games/v1configuration/applications/{applicationId}/achievements",
      { pathParams: { applicationId }, query: { ...params }, body }
    );
  }

  // ---- leaderboardConfigurations ------------------------------------------

  /** `GET /games/v1configuration/applications/{applicationId}/leaderboards` - Lists the leaderboard configurations of an application. */
  listLeaderboards(
    applicationId: string,
    params: ListQueryParams = {}
  ): Promise<LeaderboardConfigurationListResponse> {
    return this.request<LeaderboardConfigurationListResponse>(
      "GET",
      "/games/v1configuration/applications/{applicationId}/leaderboards",
      { pathParams: { applicationId }, query: { ...params } }
    );
  }

  /** `POST /games/v1configuration/applications/{applicationId}/leaderboards` - Inserts a new leaderboard configuration. */
  insertLeaderboard(
    applicationId: string,
    body: LeaderboardConfiguration,
    params: GoogleQueryParams = {}
  ): Promise<LeaderboardConfiguration> {
    return this.request<LeaderboardConfiguration>(
      "POST",
      "/games/v1configuration/applications/{applicationId}/leaderboards",
      { pathParams: { applicationId }, query: { ...params }, body }
    );
  }

  /** `GET /games/v1configuration/leaderboards/{leaderboardId}` - Retrieves the metadata of a leaderboard configuration. */
  getLeaderboard(leaderboardId: string, params: GoogleQueryParams = {}): Promise<LeaderboardConfiguration> {
    return this.request<LeaderboardConfiguration>("GET", "/games/v1configuration/leaderboards/{leaderboardId}", {
      pathParams: { leaderboardId },
      query: { ...params },
    });
  }

  /** `PUT /games/v1configuration/leaderboards/{leaderboardId}` - Updates the metadata of a leaderboard configuration. */
  updateLeaderboard(
    leaderboardId: string,
    body: LeaderboardConfiguration,
    params: GoogleQueryParams = {}
  ): Promise<LeaderboardConfiguration> {
    return this.request<LeaderboardConfiguration>("PUT", "/games/v1configuration/leaderboards/{leaderboardId}", {
      pathParams: { leaderboardId },
      query: { ...params },
      body,
    });
  }

  /** `DELETE /games/v1configuration/leaderboards/{leaderboardId}` - Deletes a leaderboard configuration. */
  async deleteLeaderboard(leaderboardId: string, params: GoogleQueryParams = {}): Promise<void> {
    await this.request<void>("DELETE", "/games/v1configuration/leaderboards/{leaderboardId}", {
      pathParams: { leaderboardId },
      query: { ...params },
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/games/v1configuration/achievements/{achievementId}",
    operationId: "gamesConfiguration.achievementConfigurations.get",
  },
  {
    method: "PUT",
    path: "/games/v1configuration/achievements/{achievementId}",
    operationId: "gamesConfiguration.achievementConfigurations.update",
  },
  {
    method: "DELETE",
    path: "/games/v1configuration/achievements/{achievementId}",
    operationId: "gamesConfiguration.achievementConfigurations.delete",
  },
  {
    method: "GET",
    path: "/games/v1configuration/applications/{applicationId}/achievements",
    operationId: "gamesConfiguration.achievementConfigurations.list",
  },
  {
    method: "POST",
    path: "/games/v1configuration/applications/{applicationId}/achievements",
    operationId: "gamesConfiguration.achievementConfigurations.insert",
  },
  {
    method: "GET",
    path: "/games/v1configuration/applications/{applicationId}/leaderboards",
    operationId: "gamesConfiguration.leaderboardConfigurations.list",
  },
  {
    method: "POST",
    path: "/games/v1configuration/applications/{applicationId}/leaderboards",
    operationId: "gamesConfiguration.leaderboardConfigurations.insert",
  },
  {
    method: "GET",
    path: "/games/v1configuration/leaderboards/{leaderboardId}",
    operationId: "gamesConfiguration.leaderboardConfigurations.get",
  },
  {
    method: "PUT",
    path: "/games/v1configuration/leaderboards/{leaderboardId}",
    operationId: "gamesConfiguration.leaderboardConfigurations.update",
  },
  {
    method: "DELETE",
    path: "/games/v1configuration/leaderboards/{leaderboardId}",
    operationId: "gamesConfiguration.leaderboardConfigurations.delete",
  },
];
