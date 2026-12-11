/**
 * Zero-dependency TypeScript SDK for the SportsDataIO NFL v3 Stats API.
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 * Every caller-controlled path segment, query entry and header is validated
 * before it reaches the wire (see {@link ./security}).
 *
 * All 76 operations share ONE transport implementation. Each operation is a
 * row in the route table ({@link ./routes}); the per-operation methods are
 * installed on the prototype from that table, so the runtime bundle carries a
 * single dispatcher instead of 76 hand written wrappers.
 */
import { pathFor, pathParamNames, ROUTES, type RouteMethod } from "./routes";
import {
  assertSafeHeader,
  assertSafePathValue,
  assertSafeQueryEntry,
  normalizeBaseUrl,
  normalizeRelativePath,
  redactText,
  redactValue,
} from "./security";

export { SDK_ENDPOINTS, pathFor, ROUTES } from "./routes";
export type { EndpointSpec, Route, RouteMethod } from "./routes";

/** Loose JSON object shape used for free-form SportsDataIO payloads. */
export type JsonObject = Record<string, unknown>;

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Path parameters accepted by every NFL v3 Stats operation. */
export interface PathParams {
  [name: string]: string | number;
}

/** Configuration for {@link NflStatsClient}. */
export interface NflStatsClientConfig {
  baseUrl?: string;
  apiKey?: string;
  apiKeyHeader?: string;
  apiKeyQueryParam?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  /**
   * Async credential source (for example an OAuth token endpoint).
   *
   * It is resolved at most once at a time: concurrent requests share a single
   * in-flight refresh, so 24 parallel calls never mint 24 tokens. A rejected
   * refresh is not cached, so the next request retries it.
   */
  tokenProvider?: () => Promise<string>;
}

/** Error thrown for every non-2xx response. */
export class NflStatsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "NflStatsApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default base URL of the NFL v3 Stats API. */
export const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/nfl/stats";

/** Header used for the `apiKeyHeader` security scheme in the OpenAPI spec. */
export const DEFAULT_API_KEY_HEADER = "Ocp-Apim-Subscription-Key";

/** Query parameter used for the `apiKeyQuery` security scheme in the OpenAPI spec. */
export const DEFAULT_API_KEY_QUERY_PARAM = "key";

/** Response format accepted by the `{format}` path parameter. */
export type ResponseFormat = "JSON" | "XML";

/** Player subcategory accepted by the box score delta endpoint. */
export type PlayersToInclude = "all" | "fantasy" | "idp";

/** Position filter accepted by the league leaders endpoints. */
export type LeaderPosition =
  | "ALL"
  | "OFFENSE"
  | "QB"
  | "RB"
  | "WR"
  | "TE"
  | "DEFENSE"
  | "DL"
  | "LB"
  | "DB"
  | "K";

/** Sort column accepted by the league leaders endpoints. */
export type LeaderColumn =
  | "FantasyPoints"
  | "PassingYards"
  | "RushingYards"
  | "Receptions"
  | "Sacks"
  | "Interceptions"
  | "Touchdowns";

/** Timeframe filter accepted by `/{format}/Timeframes/{type}`. */
export type TimeframeType = "current" | "upcoming" | "completed" | "recent" | "all";

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

function parseBody(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text.length === 0 ? undefined : text;
  }
}

function backoff(attempt: number, retryAfter: string | null): number {
  const seconds = Number(retryAfter);
  return seconds > 0 ? Math.min(seconds * 1000, 2000) : 50 * (attempt + 1);
}

/** Fills `{name}` placeholders in an OpenAPI path template. */
export function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    const text = String(value);
    assertSafePathValue(name, text);
    return encodeURIComponent(text);
  });
}
/**
 * Transport core shared by every operation.
 *
 * Auth, timeouts, abort signals and retry-with-backoff live here; the
 * per-operation methods installed below are one-line dispatchers. The private
 * fields use short names on purpose: property names survive minification, so
 * one-letter fields keep the gzipped bundle small.
 */
export class NflStatsClient {
  private readonly u: string;
  private readonly h: Record<string, string>;
  private readonly f: typeof globalThis.fetch;
  private readonly t: number;
  private readonly r: number;
  private readonly s: AbortSignal | undefined;
  private readonly k: string | undefined;
  private readonly kh: string;
  private readonly kp: string;
  private readonly tp: (() => Promise<string>) | undefined;
  private pending: Promise<string> | null;

  constructor(config: NflStatsClientConfig = {}) {
    this.u = normalizeBaseUrl(config.baseUrl ?? DEFAULT_BASE_URL);
    this.h = { Accept: "application/json", ...config.headers };
    for (const [name, value] of Object.entries(this.h)) {
      assertSafeHeader(name, String(value));
    }
    this.f = config.fetch ?? globalThis.fetch;
    this.t = config.timeoutMs ?? 15_000;
    this.r = config.maxRetries ?? 2;
    this.s = config.signal;
    this.k = config.apiKey;
    this.kh = config.apiKeyHeader ?? DEFAULT_API_KEY_HEADER;
    this.kp = config.apiKeyQueryParam ?? DEFAULT_API_KEY_QUERY_PARAM;
    this.tp = config.tokenProvider;
    this.pending = null;
    assertSafeHeader(this.kh, this.k ?? "");
    assertSafeQueryEntry(this.kp, this.k ?? "");
  }

  /**
   * Current credential, refreshing it at most once for all concurrent callers.
   *
   * The in-flight promise is shared, so a burst of parallel requests performs
   * exactly one refresh. A failed refresh clears the slot instead of caching
   * the rejection, so the next call tries again.
   */
  private async credential(): Promise<string | undefined> {
    if (this.tp === undefined) {
      return this.k;
    }
    if (this.pending === null) {
      const started = this.tp();
      this.pending = started;
      started.then(
        () => {
          if (this.pending === started) {
            this.pending = null;
          }
        },
        () => {
          if (this.pending === started) {
            this.pending = null;
          }
        }
      );
    }
    return await this.pending;
  }

  /** Resolves a filled endpoint path against the configured base URL. */
  buildUrl(path: string, query?: Record<string, string | number | undefined>): string {
    const base = new URL(this.u);
    const prefix = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${prefix}${normalizeRelativePath(path)}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    for (const [name, value] of Object.entries(query ?? {})) {
      if (value !== undefined) {
        const text = String(value);
        assertSafeQueryEntry(name, text);
        url.searchParams.set(name, text);
      }
    }
    return url.toString();
  }

  /** Calls one OpenAPI operation by ID with its path parameters. */
  async send<T>(operationId: string, params: PathParams, options?: RequestOptions): Promise<T> {
    const path = fillPath(pathFor(operationId), params);
    const key = await this.credential();
    const url = this.buildUrl(path, key === undefined ? undefined : { [this.kp]: key });
    const extra = options?.headers ?? {};
    for (const [name, value] of Object.entries(extra)) {
      assertSafeHeader(name, String(value));
    }
    const secrets = [key ?? "", ...Object.values(this.h), ...Object.values(extra)];
    const external = options?.signal ?? this.s;
    const auth: Record<string, string> = key === undefined ? {} : { [this.kh]: key };

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.t);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (external?.aborted === true) {
        controller.abort();
      }
      try {
        const headers = new Headers({ ...this.h, ...extra, ...auth });
        const response = await this.f(url, { method: "GET", headers, signal: controller.signal });
        const body = parseBody(await response.text());
        if (response.ok) {
          return body as T;
        }
        const status = response.status;
        if ((status === 429 || (status > 501 && status < 505)) && attempt < this.r) {
          await sleep(backoff(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new NflStatsApiError(
          redactText(`HTTP ${status} for GET ${path}`, secrets),
          status,
          redactValue(body, secrets)
        );
      } catch (error) {
        if (error instanceof NflStatsApiError || attempt >= this.r) {
          throw error;
        }
        if (external?.aborted === true) {
          throw error;
        }
        await sleep(backoff(attempt, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

/** Signature shared by every generated operation method. */
export type Operation = <T = unknown>(...args: (string | number | RequestOptions | undefined)[]) => Promise<T>;

/**
 * Client with one typed method per OpenAPI operation, e.g. `client.teams()` or
 * `client.boxScores("2023", "1")`.
 *
 * Positional arguments map onto the path template's parameters in order, the
 * next argument is the optional `format` (defaulting to JSON) and the last one
 * is the optional request options bag.
 */
export interface NflStatsClient extends Record<RouteMethod, Operation> {}

for (const [operationId, template, name] of ROUTES) {
  const names = pathParamNames(template);
  Object.defineProperty(NflStatsClient.prototype, name, {
    value: function dispatch(this: NflStatsClient, ...args: (string | number | RequestOptions | undefined)[]): Promise<unknown> {
      const params: PathParams = { format: (args[names.length] as string | undefined) ?? "JSON" };
      names.forEach((param, index) => {
        params[param] = args[index] as string | number;
      });
      return this.send(operationId, params, args[names.length + 1] as RequestOptions | undefined);
    },
    writable: true,
    configurable: true,
  });
}

/** Creates a client with the given configuration. */
export function createClient(config: NflStatsClientConfig = {}): NflStatsClient {
  return new NflStatsClient(config);
}
