/**
 * Zero-dependency TypeScript SDK for the LoL v3 Stats API
 * (`apisguru-apis-sportsdata.io-lol-v3-stats-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The operation catalogue is a single compact route table; every request
 * function is built lazily from it, which keeps the bundle tiny.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Shared prefix of every documented path. */
const P = "/{format}/";

/** `pathTail:methodName` for 100% of the OpenAPI operations. */
const ROUTE_TABLE =
  "ActiveMemberships:membershipsActive;Areas:areasCountries;BoxScore/{gameid}:boxScore;" +
  "BoxScores/{date}:boxScoresByDate;Champions:champions;CompetitionDetails/{competitionid}:competitionFixturesLeagueDetails;" +
  "Competitions:competitionsLeagues;GamesByDate/{date}:gamesByDate;HistoricalMemberships:membershipsHistorical;" +
  "HistoricalMembershipsByTeam/{teamid}:membershipsByTeamHistorical;Items:items;" +
  "MembershipsByTeam/{teamid}:membershipsByTeamActive;Player/{playerid}:player;Players:players;" +
  "PlayersByTeam/{teamid}:playersByTeam;Schedule/{roundid}:schedule;SeasonTeams/{seasonid}:seasonTeams;" +
  "Spells:spells;Standings/{roundid}:standings;Teams:teams;Venues:venues";

const ROUTES: readonly (readonly [string, string])[] = ROUTE_TABLE.split(";").map(
  (entry) => entry.split(":") as unknown as readonly [string, string]
);

function operationIdOf(tail: string): string {
  return tail.replace(/[^A-Za-z0-9]+(.)?/g, (_match, next: string | undefined) =>
    next === undefined ? "" : next.toUpperCase()
  );
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([tail]) => ({
  method: "GET",
  path: `${P}${tail}`,
  operationId: operationIdOf(tail),
}));

/** Response format accepted by every operation. */
export type Format = "json" | "xml";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
  apiKey?: string;
  /** Subscription key sent as the `key` query parameter. */
  queryKey?: string;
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

/** Structural JSON payload returned by the API. */
export type Json = { [key: string]: Json | string | number | boolean | null | undefined };

/** Path parameters shared by every operation (the `format` segment). */
export interface FormatParams {
  format?: Format;
}

export type GameIdParams = FormatParams & { gameid: string };
export type DateParams = FormatParams & { date: string };
export type CompetitionIdParams = FormatParams & { competitionid: string };
export type TeamIdParams = FormatParams & { teamid: string };
export type PlayerIdParams = FormatParams & { playerid: string };
export type RoundIdParams = FormatParams & { roundid: string };
export type SeasonIdParams = FormatParams & { seasonid: string };

export type Area = Json;
export type ChampionInfo = Json;
export type Champion = Json;
export type Item = Json;
export type Spell = Json;
export type Round = Json;
export type Season = Json;
export type Game = Json;
export type MatchBan = Json;
export type PlayerMatch = Json;
export type TeamMatch = Json;
export type PlayerGame = Json;
export type TeamGame = Json;
export type Match = Json;
export type BoxScore = Json;
export type Membership = Json;
export type Player = Json;
export type Competition = Json;
export type Team = Json;
export type TeamDetail = Json;
export type CompetitionDetail = Json;
export type SeasonTeam = Json;
export type Standing = Json;
export type Venue = Json;

/** Typed operations of the client, one per OpenAPI operation. */
interface Ops {
  membershipsActive(params?: FormatParams, options?: RequestOptions): Promise<Membership[]>;
  areasCountries(params?: FormatParams, options?: RequestOptions): Promise<Area[]>;
  boxScore(params: GameIdParams, options?: RequestOptions): Promise<BoxScore[]>;
  boxScoresByDate(params: DateParams, options?: RequestOptions): Promise<BoxScore[]>;
  champions(params?: FormatParams, options?: RequestOptions): Promise<Champion[]>;
  competitionFixturesLeagueDetails(
    params: CompetitionIdParams,
    options?: RequestOptions
  ): Promise<CompetitionDetail>;
  competitionsLeagues(params?: FormatParams, options?: RequestOptions): Promise<Competition[]>;
  gamesByDate(params: DateParams, options?: RequestOptions): Promise<Game[]>;
  membershipsHistorical(params?: FormatParams, options?: RequestOptions): Promise<Membership[]>;
  membershipsByTeamHistorical(params: TeamIdParams, options?: RequestOptions): Promise<Membership[]>;
  items(params?: FormatParams, options?: RequestOptions): Promise<Item[]>;
  membershipsByTeamActive(params: TeamIdParams, options?: RequestOptions): Promise<Membership[]>;
  player(params: PlayerIdParams, options?: RequestOptions): Promise<Player>;
  players(params?: FormatParams, options?: RequestOptions): Promise<Player[]>;
  playersByTeam(params: TeamIdParams, options?: RequestOptions): Promise<Player[]>;
  schedule(params: RoundIdParams, options?: RequestOptions): Promise<Game[]>;
  seasonTeams(params: SeasonIdParams, options?: RequestOptions): Promise<SeasonTeam[]>;
  spells(params?: FormatParams, options?: RequestOptions): Promise<Spell[]>;
  standings(params: RoundIdParams, options?: RequestOptions): Promise<Standing[]>;
  teams(params?: FormatParams, options?: RequestOptions): Promise<Team[]>;
  venues(params?: FormatParams, options?: RequestOptions): Promise<Venue[]>;
}

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/lol/stats";
const API_KEY_HEADER = "Ocp-Apim-Subscription-Key";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Maximum accepted length of a single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 256;
/** Maximum accepted length of a single query value. */
export const MAX_QUERY_VALUE_LENGTH = 2048;
/** Maximum accepted length of a header value. */
export const MAX_HEADER_VALUE_LENGTH = 4096;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** Reject CRLF, NUL and other control characters inside a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (typeof value !== "string") {
    throw new Error("Invalid header value type");
  }
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Validate a header name and reject prototype-polluting names. */
export function sanitizeHeaderName(name: string): string {
  if (isForbiddenKey(name) || !HEADER_NAME_PATTERN.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  return name;
}

/**
 * Validate and percent-encode a path parameter.
 *
 * The value is always `encodeURIComponent`-encoded so `../`, `%2e%2e` and
 * encoded slashes can never escape the documented endpoint path. Values that
 * cannot be represented safely (control characters, absolute URLs, oversized
 * payloads) are rejected instead.
 */
export function sanitizePathParam(name: string, value: string | number): string {
  if (typeof value !== "string" && typeof value !== "number") {
    throw new Error(`Invalid type for path parameter: ${name}`);
  }
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  let decoded = raw;
  for (let pass = 0; pass < 3; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new Error(`Malformed percent-encoding in path parameter: ${name}`);
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (decoded.includes("://") || /^[a-z][a-z0-9+.-]*:/i.test(decoded)) {
    throw new Error(`Absolute URL rejected in path parameter: ${name}`);
  }
  return encodeURIComponent(raw);
}

/** Validate a query parameter name/value pair. */
export function sanitizeQueryParam(name: string, value: string): void {
  if (isForbiddenKey(name)) {
    throw new Error(`Dangerous query parameter name rejected: ${name}`);
  }
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error(`Query parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in query parameter: ${name}`);
  }
}

/** Remove prototype-polluting keys from a parsed JSON payload. */
export function stripPrototypePollution(value: unknown, depth = 0): unknown {
  if (depth > 32) {
    throw new Error("Response payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => stripPrototypePollution(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (isForbiddenKey(key)) {
        continue;
      }
      clean[key] = stripPrototypePollution(entry, depth + 1);
    }
    return clean;
  }
  return value;
}

/** Redact secrets from an error message before it is surfaced or logged. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let safe = message.replace(/([?&]key=)[^&\s"']*/gi, "$1[redacted]");
  safe = safe.replace(/(Ocp-Apim-Subscription-Key["':=\s]+)[^"',\s}]+/gi, "$1[redacted]");
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length > 0) {
      safe = safe.split(secret).join("[redacted]");
    }
  }
  return safe;
}

function normalizeBaseUrl(raw: string): string {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Base URL must not contain credentials");
  }
  if (parsed.hostname.length === 0) {
    throw new Error("Base URL must contain a host");
  }
  const pathname = parsed.pathname.endsWith("/") ? parsed.pathname.slice(0, -1) : parsed.pathname;
  return `${parsed.origin}${pathname}`;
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
    return stripPrototypePollution(JSON.parse(text));
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the LoL v3 Stats API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SUBSCRIPTION_KEY });
 * const teams = await client.teams();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly queryKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.apiKey = options.apiKey;
    this.queryKey = options.queryKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const self = this as unknown as Record<string, unknown>;
    for (const [tail, name] of ROUTES) {
      self[name] = (params: Record<string, unknown> = {}, opts: RequestOptions = {}) =>
        this.request("GET", P + tail, params, opts);
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("Protocol-relative paths are not allowed (SSRF blocked)");
    }
    if (relative.includes("\\")) {
      throw new Error("Backslash paths are not allowed (SSRF blocked)");
    }
    let url: URL;
    try {
      url = new URL(`${base}${relative}`);
    } catch {
      throw new Error("Invalid request URL");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        sanitizeQueryParam(key, text);
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Redacted description of this client, safe for logs. */
  describe(): string {
    const keyState = this.apiKey !== undefined && this.apiKey.length > 0 ? "header key set" : "no header key";
    const queryState = this.queryKey !== undefined && this.queryKey.length > 0 ? "query key set" : "no query key";
    return `OrchidClient(${this.baseUrl}, ${keyState}, ${queryState})`;
  }

  private resolvePath(path: string, params: Record<string, unknown>): string {
    return path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = name === "format" ? params.format ?? "json" : params[name];
      if (value === undefined || value === null) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return sanitizePathParam(name, value as string | number);
    });
  }

  private safeMessage(message: string): string {
    return redactSecrets(message, [this.apiKey, this.queryKey]);
  }

  private buildHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    if (this.apiKey !== undefined && this.apiKey.length > 0) {
      headers.set(API_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, unknown>,
    options: RequestOptions
  ): Promise<T> {
    const resolved = this.resolvePath(path, pathParams);
    const url = this.buildUrl(resolved, { key: this.queryKey });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders();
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
        throw new ApiError(this.safeMessage(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          const message = this.safeMessage(error.message);
          if (message !== error.message) {
            const redacted = new Error(message);
            redacted.name = error.name;
            throw redacted;
          }
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.safeMessage(lastError.message));
    }
    throw new Error(this.safeMessage(`Request failed: ${method} ${path}`));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Merged declaration: every OpenAPI operation is a method of the client. */
export interface OrchidClient extends Ops {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Convenience helper: true when the caller signal is already aborted. */
export function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Throw when the caller signal is already aborted, before any network call. */
export function assertNotAborted(signal: AbortSignal | undefined): void {
  if (isAborted(signal)) {
    throw new Error("Request aborted");
  }
}
