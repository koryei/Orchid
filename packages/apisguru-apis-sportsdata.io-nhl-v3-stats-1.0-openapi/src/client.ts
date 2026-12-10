/**
 * Zero-dependency TypeScript SDK for the NHL v3 Stats API
 * (`apisguru-apis-sportsdata.io-nhl-v3-stats-1.0-openapi`).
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
  { method: "GET", path: "/{format}/AllTeams", operationId: "TeamsAll" },
  { method: "GET", path: "/{format}/AreAnyGamesInProgress", operationId: "AreGamesInProgress" },
  { method: "GET", path: "/{format}/BoxScore/{gameid}", operationId: "BoxScore" },
  { method: "GET", path: "/{format}/BoxScores/{date}", operationId: "BoxScoresByDate" },
  { method: "GET", path: "/{format}/BoxScoresDelta/{date}/{minutes}", operationId: "BoxScoresByDateDelta" },
  { method: "GET", path: "/{format}/CurrentSeason", operationId: "CurrentSeason" },
  { method: "GET", path: "/{format}/DfsSlatesByDate/{date}", operationId: "DfsSlatesByDate" },
  { method: "GET", path: "/{format}/FreeAgents", operationId: "PlayerDetailsByFreeAgent" },
  { method: "GET", path: "/{format}/Games/{season}", operationId: "Schedules" },
  { method: "GET", path: "/{format}/GamesByDate/{date}", operationId: "GamesByDate" },
  { method: "GET", path: "/{format}/LinesBySeason/{season}", operationId: "LineCombinationsBySeason" },
  { method: "GET", path: "/{format}/News", operationId: "News" },
  { method: "GET", path: "/{format}/NewsByDate/{date}", operationId: "NewsByDate" },
  { method: "GET", path: "/{format}/NewsByPlayerID/{playerid}", operationId: "NewsByPlayer" },
  { method: "GET", path: "/{format}/Player/{playerid}", operationId: "PlayerDetailsByPlayer" },
  { method: "GET", path: "/{format}/PlayerGameStatsByDate/{date}", operationId: "PlayerGameStatsByDate" },
  {
    method: "GET",
    path: "/{format}/PlayerGameStatsByPlayer/{date}/{playerid}",
    operationId: "PlayerGameStatsByPlayer",
  },
  {
    method: "GET",
    path: "/{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}",
    operationId: "PlayerGameLogsBySeason",
  },
  { method: "GET", path: "/{format}/PlayerSeasonStats/{season}", operationId: "PlayerSeasonStats" },
  {
    method: "GET",
    path: "/{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}",
    operationId: "PlayerSeasonStatsByPlayer",
  },
  {
    method: "GET",
    path: "/{format}/PlayerSeasonStatsByTeam/{season}/{team}",
    operationId: "PlayerSeasonStatsByTeam",
  },
  { method: "GET", path: "/{format}/Players", operationId: "PlayerDetailsByActive" },
  { method: "GET", path: "/{format}/Players/{team}", operationId: "PlayersByTeam" },
  { method: "GET", path: "/{format}/Stadiums", operationId: "Stadiums" },
  { method: "GET", path: "/{format}/Standings/{season}", operationId: "Standings" },
  { method: "GET", path: "/{format}/TeamGameStatsByDate/{date}", operationId: "TeamGameStatsByDate" },
  {
    method: "GET",
    path: "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
    operationId: "TeamGameLogsBySeason",
  },
  { method: "GET", path: "/{format}/TeamSeasonStats/{season}", operationId: "TeamSeasonStats" },
  {
    method: "GET",
    path: "/{format}/TeamStatsAllowedByPosition/{season}",
    operationId: "TeamStatsAllowedByPosition",
  },
  { method: "GET", path: "/{format}/teams", operationId: "TeamsActive" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Response format accepted by every endpoint path segment. */
export type Format = "XML" | "JSON";

/** Generic JSON object used for entities the API may extend over time. */
export interface JsonRecord {
  readonly [key: string]: unknown;
}

/** NHL team (`Team` schema). */
export interface Team extends JsonRecord {
  readonly TeamID?: number;
  readonly GlobalTeamID?: number;
  readonly Key?: string | null;
  readonly City?: string | null;
  readonly Name?: string | null;
  readonly Conference?: string | null;
  readonly Division?: string | null;
  readonly Active?: boolean;
}

/** Player profile (`Player` schema). */
export interface Player extends JsonRecord {
  readonly PlayerID?: number;
  readonly TeamID?: number | null;
  readonly Team?: string | null;
  readonly FirstName?: string | null;
  readonly LastName?: string | null;
  readonly Position?: string | null;
  readonly Status?: string | null;
  readonly InjuryStatus?: string | null;
}

/** Game header (`Game` schema). */
export interface Game extends JsonRecord {
  readonly GameID?: number;
  readonly Season?: number;
  readonly SeasonType?: number;
  readonly DateTime?: string | null;
  readonly HomeTeam?: string | null;
  readonly AwayTeam?: string | null;
  readonly HomeTeamScore?: number | null;
  readonly AwayTeamScore?: number | null;
  readonly Status?: string | null;
}

/** Per-player box score line (`PlayerGame` schema). */
export interface PlayerGame extends JsonRecord {
  readonly StatID?: number;
  readonly PlayerID?: number | null;
  readonly Team?: string | null;
  readonly Name?: string | null;
  readonly Position?: string | null;
  readonly Goals?: number | null;
  readonly Assists?: number | null;
  readonly FantasyPoints?: number | null;
}

/** Season player aggregate (`PlayerSeason` schema). */
export interface PlayerSeason extends JsonRecord {
  readonly StatID?: number;
  readonly PlayerID?: number | null;
  readonly Team?: string | null;
  readonly Season?: number | null;
  readonly Games?: number | null;
  readonly Goals?: number | null;
  readonly Assists?: number | null;
  readonly FantasyPoints?: number | null;
}

/** Per-team game line (`TeamGame` schema). */
export interface TeamGame extends JsonRecord {
  readonly StatID?: number;
  readonly TeamID?: number | null;
  readonly Team?: string | null;
  readonly GameID?: number | null;
  readonly Goals?: number | null;
  readonly ShotsOnGoal?: number | null;
}

/** Per-team season aggregate (`TeamSeason` schema). */
export interface TeamSeason extends JsonRecord {
  readonly StatID?: number;
  readonly TeamID?: number | null;
  readonly Team?: string | null;
  readonly Season?: number | null;
  readonly Games?: number | null;
  readonly Wins?: number | null;
  readonly Losses?: number | null;
  readonly Goals?: number | null;
}

/** Box score envelope (`BoxScore` schema). */
export interface BoxScore extends JsonRecord {
  readonly Game?: Game;
  readonly Periods?: readonly JsonRecord[];
  readonly PlayerGames?: readonly PlayerGame[];
  readonly TeamGames?: readonly TeamGame[];
}

/** DFS slate (`DfsSlate` schema). */
export interface DfsSlate extends JsonRecord {
  readonly SlateID?: number;
  readonly Operator?: string | null;
  readonly OperatorName?: string | null;
  readonly NumberOfGames?: number | null;
  readonly SalaryCap?: number | null;
}

/** News article (`News` schema). */
export interface News extends JsonRecord {
  readonly NewsID?: number;
  readonly Title?: string | null;
  readonly Content?: string | null;
  readonly Url?: string | null;
  readonly Source?: string | null;
  readonly Team?: string | null;
  readonly Updated?: string | null;
}

/** Stadium (`Stadium` schema). */
export interface Stadium extends JsonRecord {
  readonly StadiumID?: number;
  readonly Name?: string | null;
  readonly City?: string | null;
  readonly State?: string | null;
  readonly Country?: string | null;
  readonly Capacity?: number | null;
  readonly Active?: boolean;
}

/** Standings row (`Standing` schema). */
export interface Standing extends JsonRecord {
  readonly TeamID?: number;
  readonly Season?: number;
  readonly SeasonType?: number;
  readonly Name?: string | null;
  readonly Wins?: number | null;
  readonly Losses?: number | null;
  readonly OvertimeLosses?: number | null;
  readonly Percentage?: number | null;
}

/** Season descriptor (`Season` schema). */
export interface Season extends JsonRecord {
  readonly Season?: number;
  readonly StartYear?: number;
  readonly EndYear?: number;
  readonly SeasonType?: string | null;
  readonly Description?: string | null;
}

/** Line combinations for a team (`TeamLine` schema). */
export interface TeamLine extends JsonRecord {
  readonly TeamID?: number;
  readonly Key?: string | null;
  readonly FullName?: string | null;
  readonly EvenStrengthLines?: readonly JsonRecord[];
  readonly PowerPlayLines?: readonly JsonRecord[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
  apiKey?: string;
  /** Send the subscription key as the `key` query parameter instead of a header. */
  apiKeyInQuery?: boolean;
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

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/nhl/stats";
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

function seg(value: string | number): string {
  return encodeURIComponent(String(value));
}

function fmt(format: Format | undefined): string {
  return format ?? "JSON";
}

/**
 * Typed client for the NHL v3 Stats API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SUBSCRIPTION_KEY });
 * const teams = await client.teamsAll();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiKeyInQuery: boolean;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiKeyInQuery = options.apiKeyInQuery ?? false;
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

  /** `GET /{format}/AllTeams` — all teams, active and historical. */
  teamsAll(format?: Format, options: RequestOptions = {}): Promise<Team[]> {
    return this.request<Team[]>(`/${seg(fmt(format))}/AllTeams`, options);
  }

  /** `GET /{format}/AreAnyGamesInProgress` — whether at least one game is live. */
  areGamesInProgress(format?: Format, options: RequestOptions = {}): Promise<boolean> {
    return this.request<boolean>(`/${seg(fmt(format))}/AreAnyGamesInProgress`, options);
  }

  /** `GET /{format}/BoxScore/{gameid}` — box score for a single game. */
  boxScore(gameid: string, format?: Format, options: RequestOptions = {}): Promise<BoxScore> {
    return this.request<BoxScore>(`/${seg(fmt(format))}/BoxScore/${seg(gameid)}`, options);
  }

  /** `GET /{format}/BoxScores/{date}` — box scores for every game on a date. */
  boxScoresByDate(date: string, format?: Format, options: RequestOptions = {}): Promise<BoxScore[]> {
    return this.request<BoxScore[]>(`/${seg(fmt(format))}/BoxScores/${seg(date)}`, options);
  }

  /** `GET /{format}/BoxScoresDelta/{date}/{minutes}` — box scores changed in the last N minutes. */
  boxScoresByDateDelta(
    date: string,
    minutes: string,
    format?: Format,
    options: RequestOptions = {}
  ): Promise<BoxScore[]> {
    return this.request<BoxScore[]>(`/${seg(fmt(format))}/BoxScoresDelta/${seg(date)}/${seg(minutes)}`, options);
  }

  /** `GET /{format}/CurrentSeason` — the current season descriptor. */
  currentSeason(format?: Format, options: RequestOptions = {}): Promise<Season> {
    return this.request<Season>(`/${seg(fmt(format))}/CurrentSeason`, options);
  }

  /** `GET /{format}/DfsSlatesByDate/{date}` — DFS slates for a date. */
  dfsSlatesByDate(date: string, format?: Format, options: RequestOptions = {}): Promise<DfsSlate[]> {
    return this.request<DfsSlate[]>(`/${seg(fmt(format))}/DfsSlatesByDate/${seg(date)}`, options);
  }

  /** `GET /{format}/FreeAgents` — player details for free agents. */
  freeAgents(format?: Format, options: RequestOptions = {}): Promise<Player[]> {
    return this.request<Player[]>(`/${seg(fmt(format))}/FreeAgents`, options);
  }

  /** `GET /{format}/Games/{season}` — schedule for a season. */
  schedules(season: string, format?: Format, options: RequestOptions = {}): Promise<Game[]> {
    return this.request<Game[]>(`/${seg(fmt(format))}/Games/${seg(season)}`, options);
  }

  /** `GET /{format}/GamesByDate/{date}` — games played on a date. */
  gamesByDate(date: string, format?: Format, options: RequestOptions = {}): Promise<Game[]> {
    return this.request<Game[]>(`/${seg(fmt(format))}/GamesByDate/${seg(date)}`, options);
  }

  /** `GET /{format}/LinesBySeason/{season}` — line combinations for a season. */
  lineCombinationsBySeason(season: string, format?: Format, options: RequestOptions = {}): Promise<TeamLine[]> {
    return this.request<TeamLine[]>(`/${seg(fmt(format))}/LinesBySeason/${seg(season)}`, options);
  }

  /** `GET /{format}/News` — latest news. */
  news(format?: Format, options: RequestOptions = {}): Promise<News[]> {
    return this.request<News[]>(`/${seg(fmt(format))}/News`, options);
  }

  /** `GET /{format}/NewsByDate/{date}` — news published on a date. */
  newsByDate(date: string, format?: Format, options: RequestOptions = {}): Promise<News[]> {
    return this.request<News[]>(`/${seg(fmt(format))}/NewsByDate/${seg(date)}`, options);
  }

  /** `GET /{format}/NewsByPlayerID/{playerid}` — news for one player. */
  newsByPlayer(playerid: string, format?: Format, options: RequestOptions = {}): Promise<News[]> {
    return this.request<News[]>(`/${seg(fmt(format))}/NewsByPlayerID/${seg(playerid)}`, options);
  }

  /** `GET /{format}/Player/{playerid}` — player details by player id. */
  playerDetailsByPlayer(playerid: string, format?: Format, options: RequestOptions = {}): Promise<Player> {
    return this.request<Player>(`/${seg(fmt(format))}/Player/${seg(playerid)}`, options);
  }

  /** `GET /{format}/PlayerGameStatsByDate/{date}` — player game stats for a date. */
  playerGameStatsByDate(date: string, format?: Format, options: RequestOptions = {}): Promise<PlayerGame[]> {
    return this.request<PlayerGame[]>(`/${seg(fmt(format))}/PlayerGameStatsByDate/${seg(date)}`, options);
  }

  /** `GET /{format}/PlayerGameStatsByPlayer/{date}/{playerid}` — one player's game stats. */
  playerGameStatsByPlayer(
    date: string,
    playerid: string,
    format?: Format,
    options: RequestOptions = {}
  ): Promise<PlayerGame> {
    return this.request<PlayerGame>(
      `/${seg(fmt(format))}/PlayerGameStatsByPlayer/${seg(date)}/${seg(playerid)}`,
      options
    );
  }

  /** `GET /{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}` — player game log. */
  playerGameLogsBySeason(
    season: string,
    playerid: string,
    numberofgames: string,
    format?: Format,
    options: RequestOptions = {}
  ): Promise<PlayerGame[]> {
    return this.request<PlayerGame[]>(
      `/${seg(fmt(format))}/PlayerGameStatsBySeason/${seg(season)}/${seg(playerid)}/${seg(numberofgames)}`,
      options
    );
  }

  /** `GET /{format}/PlayerSeasonStats/{season}` — player season stats. */
  playerSeasonStats(season: string, format?: Format, options: RequestOptions = {}): Promise<PlayerSeason[]> {
    return this.request<PlayerSeason[]>(`/${seg(fmt(format))}/PlayerSeasonStats/${seg(season)}`, options);
  }

  /** `GET /{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}` — one player's season stats. */
  playerSeasonStatsByPlayer(
    season: string,
    playerid: string,
    format?: Format,
    options: RequestOptions = {}
  ): Promise<PlayerSeason> {
    return this.request<PlayerSeason>(
      `/${seg(fmt(format))}/PlayerSeasonStatsByPlayer/${seg(season)}/${seg(playerid)}`,
      options
    );
  }

  /** `GET /{format}/PlayerSeasonStatsByTeam/{season}/{team}` — season stats for a team. */
  playerSeasonStatsByTeam(
    season: string,
    team: string,
    format?: Format,
    options: RequestOptions = {}
  ): Promise<PlayerSeason[]> {
    return this.request<PlayerSeason[]>(
      `/${seg(fmt(format))}/PlayerSeasonStatsByTeam/${seg(season)}/${seg(team)}`,
      options
    );
  }

  /** `GET /{format}/Players` — active players. */
  players(format?: Format, options: RequestOptions = {}): Promise<Player[]> {
    return this.request<Player[]>(`/${seg(fmt(format))}/Players`, options);
  }

  /** `GET /{format}/Players/{team}` — players on a team. */
  playersByTeam(team: string, format?: Format, options: RequestOptions = {}): Promise<Player[]> {
    return this.request<Player[]>(`/${seg(fmt(format))}/Players/${seg(team)}`, options);
  }

  /** `GET /{format}/Stadiums` — stadiums. */
  stadiums(format?: Format, options: RequestOptions = {}): Promise<Stadium[]> {
    return this.request<Stadium[]>(`/${seg(fmt(format))}/Stadiums`, options);
  }

  /** `GET /{format}/Standings/{season}` — standings for a season. */
  standings(season: string, format?: Format, options: RequestOptions = {}): Promise<Standing[]> {
    return this.request<Standing[]>(`/${seg(fmt(format))}/Standings/${seg(season)}`, options);
  }

  /** `GET /{format}/TeamGameStatsByDate/{date}` — team game stats for a date. */
  teamGameStatsByDate(date: string, format?: Format, options: RequestOptions = {}): Promise<TeamGame[]> {
    return this.request<TeamGame[]>(`/${seg(fmt(format))}/TeamGameStatsByDate/${seg(date)}`, options);
  }

  /** `GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}` — team game log. */
  teamGameLogsBySeason(
    season: string,
    teamid: string,
    numberofgames: string,
    format?: Format,
    options: RequestOptions = {}
  ): Promise<TeamGame[]> {
    return this.request<TeamGame[]>(
      `/${seg(fmt(format))}/TeamGameStatsBySeason/${seg(season)}/${seg(teamid)}/${seg(numberofgames)}`,
      options
    );
  }

  /** `GET /{format}/TeamSeasonStats/{season}` — team season stats. */
  teamSeasonStats(season: string, format?: Format, options: RequestOptions = {}): Promise<TeamSeason[]> {
    return this.request<TeamSeason[]>(`/${seg(fmt(format))}/TeamSeasonStats/${seg(season)}`, options);
  }

  /** `GET /{format}/TeamStatsAllowedByPosition/{season}` — stats allowed by position. */
  teamStatsAllowedByPosition(
    season: string,
    format?: Format,
    options: RequestOptions = {}
  ): Promise<TeamSeason[]> {
    return this.request<TeamSeason[]>(
      `/${seg(fmt(format))}/TeamStatsAllowedByPosition/${seg(season)}`,
      options
    );
  }

  /** `GET /{format}/teams` — active teams. */
  teamsActive(format?: Format, options: RequestOptions = {}): Promise<Team[]> {
    return this.request<Team[]>(`/${seg(fmt(format))}/teams`, options);
  }

  private async request<T>(path: string, options: RequestOptions): Promise<T> {
    const query: Record<string, QueryValue> = this.apiKeyInQuery ? { key: this.apiKey } : {};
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
        if (this.apiKey !== undefined && !this.apiKeyInQuery) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
        }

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
