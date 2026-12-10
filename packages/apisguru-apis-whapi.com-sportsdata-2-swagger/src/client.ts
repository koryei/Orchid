/**
 * Zero-dependency TypeScript SDK for the William Hill SportsData API
 * (`apisguru-apis-whapi.com-sportsdata-2-swagger`).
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
  { method: "GET", path: "/classes/{classId}/competitions/", operationId: "getCompetitionsForClass" },
  { method: "GET", path: "/classes/{classId}/events/", operationId: "getEventsForClass" },
  { method: "GET", path: "/competitions/{competitionId}", operationId: "getCompetition" },
  { method: "GET", path: "/competitions/{competitionId}/events/", operationId: "getEventsForCompetition" },
  { method: "GET", path: "/competitions/{competitionId}/marketgroups/", operationId: "getMarketGroupsForCompetition" },
  { method: "GET", path: "/competitions/{competitionId}/marketsByGroupid", operationId: "getMarketsByGroupId" },
  { method: "GET", path: "/events/", operationId: "getEvents" },
  { method: "GET", path: "/events/{eventId}", operationId: "getEvent" },
  { method: "GET", path: "/events/{eventId}/competitors", operationId: "getEventCompetitors" },
  { method: "GET", path: "/events/{eventId}/markets/", operationId: "getMarkets" },
  { method: "GET", path: "/events/{eventId}/markets/{marketId}/selections/", operationId: "getSelections" },
  { method: "GET", path: "/sports/", operationId: "getSports" },
  { method: "GET", path: "/sports/{sportId}/classes/", operationId: "getClassesForSport" },
  { method: "GET", path: "/sports/{sportId}/competitions/", operationId: "getCompetitionsForSport" },
  { method: "GET", path: "/topbets/", operationId: "getTopBets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Error entry returned by the API in an `errors` wrapper. */
export interface ApiErrorItem {
  readonly code?: string;
  readonly message?: string;
  readonly field?: string;
}

/** Wrapper returned by the API for failing requests. */
export interface ErrorsWrapper {
  readonly errors: readonly ApiErrorItem[];
}

/** A price rendered in all supported formats. */
export interface PriceFormatted {
  readonly american?: string;
  readonly decimal?: number;
  readonly fractional?: string;
}

/** A sport, e.g. `OB_SP9` (Football). */
export interface Sport {
  readonly id: string;
  readonly name: string;
  readonly isPublished?: boolean;
}

/** A class belonging to a sport. */
export interface SportsClass {
  readonly id: string;
  readonly name: string;
  readonly status?: string;
  readonly isPublished?: boolean;
}

/** A competition belonging to a class. */
export interface Competition {
  readonly id: string;
  readonly name: string;
  readonly status: string;
  readonly description?: string;
  readonly displayed?: boolean;
  readonly isPublished?: boolean;
  readonly order?: number;
  readonly parentIds?: readonly string[];
  readonly channels?: readonly string[];
  readonly flags?: readonly string[];
  readonly cashinAvailable?: boolean;
  readonly betInRunningDelay?: number;
}

/** A market belonging to an event. */
export interface Market {
  readonly id: string;
  readonly name: string;
  readonly status: string;
  readonly description?: string;
  readonly displayed?: boolean;
  readonly isPublished?: boolean;
  readonly isInPlayMarket?: boolean;
  readonly antepostMarket?: boolean;
  readonly bestOddsGuaranteed?: boolean;
  readonly betInRunningDelay?: number;
  readonly channels?: string;
  readonly eachWay?: boolean;
  readonly eachWayFactorDen?: number;
  readonly eachWayFactorNum?: number;
  readonly eachWayPlaces?: number;
  readonly earlyPriceAvailable?: boolean;
  readonly fcAvailable?: boolean;
  readonly firstFourAvailable?: boolean;
  readonly firstPriceAvailable?: boolean;
  readonly flags?: string;
  readonly hcapMakeup?: number;
  readonly hcapValue?: number;
  readonly livePriceAvailable?: boolean;
  readonly marketGroupCollectionId?: string;
  readonly marketGroupId?: string;
  readonly marketGroupName?: string;
  readonly marketSort?: string;
  readonly order?: number;
  readonly parentIds?: readonly string[];
  readonly quinellaAvailable?: boolean;
  readonly settled?: boolean;
  readonly startingPriceAvailable?: boolean;
  readonly tcAvailable?: boolean;
  readonly selections?: readonly Selection[];
}

/** A selection (outcome) belonging to a market. */
export interface Selection {
  readonly id: string;
  readonly name: string;
  readonly status: string;
  readonly oddsDecimal: number;
  readonly oddsFractional: number;
  readonly description?: string;
  readonly displayed?: boolean;
  readonly isPublished?: boolean;
  readonly channels?: readonly string[];
  readonly parentIds?: readonly string[];
  readonly cashinPriceDen?: number;
  readonly cashinPriceNum?: number;
  readonly csAway?: number;
  readonly csHome?: number;
  readonly currentPriceDen?: number;
  readonly currentPriceNum?: number;
  readonly order?: number;
  readonly priceFormatted?: PriceFormatted;
  readonly result?: string;
  readonly resultType?: string;
  readonly runnerNum?: number;
  readonly settled?: boolean;
}

/** An event (fixture or race) with optional nested markets. */
export interface Event {
  readonly id: string;
  readonly name: string;
  readonly startDateTime: string;
  readonly status: string;
  readonly description?: string;
  readonly displayed?: boolean;
  readonly isPublished?: boolean;
  readonly bettingStatus?: string;
  readonly betInRunningDelay?: number;
  readonly cashinAvailable?: boolean;
  readonly channels?: readonly string[];
  readonly country?: string;
  readonly eventSort?: string;
  readonly flags?: readonly string[];
  readonly hasInPlayMarkets?: boolean;
  readonly hasLivePrices?: boolean;
  readonly isInPlay?: boolean;
  readonly order?: number;
  readonly parentIds?: readonly string[];
  readonly raceNum?: string;
  readonly settled?: boolean;
  readonly marketCountActiveInPlay?: number;
  readonly marketCountActivePreMatch?: number;
  readonly marketCountActiveTotal?: number;
  readonly marketCountInPlay?: number;
  readonly marketCountPreMatch?: number;
  readonly markets?: readonly Market[];
}

/** A market group used to cluster markets inside a competition. */
export interface MarketGroup {
  readonly id: string;
  readonly name: string;
  readonly collectionId?: string;
  readonly competitionId?: string;
  readonly marketSort?: string;
}

/** A competitor (runner) of an event. */
export interface Competitor {
  readonly id: number;
  readonly silkImageUrl: string;
  readonly name?: string;
  readonly age?: number;
  readonly colour?: string;
  readonly drawNumber?: number;
  readonly formGuide?: string;
  readonly jockeyName?: string;
  readonly overview?: string;
  readonly ownerName?: string;
  readonly rating?: string;
  readonly sex?: string;
  readonly trainerName?: string;
  readonly weightPounds?: string;
}

/** A weighted selection returned by the top bets endpoint. */
export interface TopBet {
  readonly weight?: string;
  readonly sport?: Sport;
  readonly competition?: Competition;
  readonly event?: Event;
  readonly market?: Market;
  readonly selection?: Selection;
}

/** `{ sports: [...] }` response wrapper. */
export interface SportsWrapper {
  readonly sports: readonly Sport[];
}

/** `{ classes: [...] }` response wrapper. */
export interface ClassesWrapper {
  readonly classes: readonly SportsClass[];
}

/** `{ competitions: [...] }` response wrapper. */
export interface CompetitionsWrapper {
  readonly competitions: readonly Competition[];
}

/** `{ events: [...] }` response wrapper. */
export interface EventsWrapper {
  readonly events: readonly Event[];
}

/** `{ markets: [...] }` response wrapper. */
export interface MarketsWrapper {
  readonly markets: readonly Market[];
}

/** `{ marketGroups: [...] }` response wrapper. */
export interface MarketGroupsWrapper {
  readonly marketGroups: readonly MarketGroup[];
}

/** `{ selections: [...] }` response wrapper. */
export interface SelectionsWrapper {
  readonly selections: readonly Selection[];
}

/** `{ competitors: [...] }` response wrapper. */
export interface EventCompetitorsWrapper {
  readonly competitors: readonly Competitor[];
}

/** `{ bets: [...] }` response wrapper. */
export interface TopBetsWrapper {
  readonly bets: readonly TopBet[];
}

/**
 * Filters shared by the SportsData endpoints. Every field is optional and is
 * only sent when defined; arrays are serialised as comma-separated values.
 */
export interface SportsDataParams {
  /** Per-call API key overriding the client key (sent as the `apiKey` query parameter). */
  readonly apiKey?: string;
  readonly isPublished?: string;
  readonly fields?: readonly string[];
  readonly include?: readonly string[];
  readonly exclude?: readonly string[];
  readonly displayed?: string;
  readonly channel?: string;
  readonly status?: string;
  readonly sort?: string;
  readonly offset?: number;
  readonly limit?: number;
  readonly culture?: string;
  readonly settled?: boolean;
  readonly includeEmpty?: boolean;
  readonly headlineSummary?: boolean;
  readonly includeAllDescendants?: boolean;
  readonly isInPlay?: boolean;
  readonly marketCount?: number;
  readonly date?: string;
  readonly dateFrom?: string;
  readonly dateTo?: string;
  readonly eventSort?: string;
  readonly marketPublished?: string;
  readonly marketStatus?: string;
  readonly marketDisplayed?: string;
  readonly marketChannel?: string;
  readonly marketSort?: string;
  readonly marketEW?: string;
  readonly selectionStatus?: string;
  readonly selectionChannel?: string;
  readonly selectionPublished?: string;
  readonly marketGroupId?: string;
  readonly name?: string;
  readonly ids?: readonly string[];
  readonly marketIds?: readonly string[];
  readonly sportIds?: readonly string[];
  readonly competitionIds?: readonly string[];
  readonly topBetEventId?: string;
  readonly sortName?: string;
  readonly locale?: string;
}

/** Query parameters accepted by the SDK (everything but the API key). */
export type SportsDataQuery = Omit<SportsDataParams, "apiKey">;

/** Parameters of `getMarketsByGroupId`: both filters are required. */
export interface MarketsByGroupIdParams extends SportsDataQuery {
  readonly marketSort: string;
  readonly marketGroupId: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `apiKey` query parameter on every request. */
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

const DEFAULT_BASE_URL = "https://sandbox.whapi.com/v2/sportsdata";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** SDK field name -> OpenAPI query parameter name (identity unless declared here). */
const QUERY_NAMES: Readonly<Record<keyof SportsDataQuery, string>> = {
  isPublished: "isPublished",
  fields: "fields",
  include: "include",
  exclude: "exclude",
  displayed: "displayed",
  channel: "channel",
  status: "status",
  sort: "sort",
  offset: "offset",
  limit: "limit",
  culture: "culture",
  settled: "settled",
  includeEmpty: "includeEmpty",
  headlineSummary: "headlineSummary",
  includeAllDescendants: "includeAllDescendants",
  isInPlay: "isInPlay",
  marketCount: "marketCount",
  date: "date",
  dateFrom: "dateFrom",
  dateTo: "dateTo",
  eventSort: "eventSort",
  marketPublished: "marketPublished",
  marketStatus: "marketStatus",
  marketDisplayed: "marketDisplayed",
  marketChannel: "marketChannel",
  marketSort: "marketSort",
  marketEW: "marketEW",
  selectionStatus: "selectionStatus",
  selectionChannel: "selectionChannel",
  selectionPublished: "selectionPublished",
  marketGroupId: "marketGroupId",
  name: "name",
  ids: "ids",
  marketIds: "marketIds",
  sportIds: "sportIds",
  competitionIds: "competitionIds",
  topBetEventId: "param_topBetEventId",
  sortName: "sortName",
  locale: "Locale",
};

const QUERY_FIELDS = Object.keys(QUERY_NAMES) as (keyof SportsDataQuery)[];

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

function fillPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value === "." || value === ".." || /[\\/]/.test(value)) {
      throw new Error(`Invalid path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function appendQuery(url: URL, query: SportsDataQuery, apiKey: string | undefined): void {
  if (apiKey !== undefined && apiKey.length > 0) {
    url.searchParams.set("apiKey", apiKey);
  }
  for (const field of QUERY_FIELDS) {
    const value = query[field];
    if (value === undefined || value === "") {
      continue;
    }
    const name = QUERY_NAMES[field];
    if (Array.isArray(value)) {
      if (value.length > 0) {
        url.searchParams.set(name, value.join(","));
      }
    } else {
      url.searchParams.set(name, String(value));
    }
  }
}

/**
 * Typed client for the William Hill SportsData API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.WH_API_KEY });
 * const sports = await client.getSports();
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
  buildUrl(path: string, query: SportsDataQuery = {}, apiKey?: string): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query, apiKey ?? this.apiKey);
    return url;
  }

  /** `GET /classes/{classId}/competitions/` */
  getCompetitionsForClass(
    classId: string,
    params: SportsDataParams = {},
    options: RequestOptions = {}
  ): Promise<CompetitionsWrapper> {
    return this.request("GET", "/classes/{classId}/competitions/", { classId }, params, options);
  }

  /** `GET /classes/{classId}/events/` */
  getEventsForClass(
    classId: string,
    params: SportsDataParams = {},
    options: RequestOptions = {}
  ): Promise<EventsWrapper> {
    return this.request("GET", "/classes/{classId}/events/", { classId }, params, options);
  }

  /** `GET /competitions/{competitionId}` */
  getCompetition(
    competitionId: string,
    params: SportsDataParams = {},
    options: RequestOptions = {}
  ): Promise<Competition> {
    return this.request("GET", "/competitions/{competitionId}", { competitionId }, params, options);
  }

  /** `GET /competitions/{competitionId}/events/` */
  getEventsForCompetition(
    competitionId: string,
    params: SportsDataParams = {},
    options: RequestOptions = {}
  ): Promise<EventsWrapper> {
    return this.request("GET", "/competitions/{competitionId}/events/", { competitionId }, params, options);
  }

  /** `GET /competitions/{competitionId}/marketgroups/` */
  getMarketGroupsForCompetition(
    competitionId: string,
    params: SportsDataParams = {},
    options: RequestOptions = {}
  ): Promise<MarketGroupsWrapper> {
    return this.request("GET", "/competitions/{competitionId}/marketgroups/", { competitionId }, params, options);
  }

  /** `GET /competitions/{competitionId}/marketsByGroupid` */
  getMarketsByGroupId(
    competitionId: string,
    params: MarketsByGroupIdParams,
    options: RequestOptions = {}
  ): Promise<MarketGroupsWrapper> {
    if (!params.marketSort || !params.marketGroupId) {
      return Promise.reject(new Error("marketSort and marketGroupId are required"));
    }
    return this.request("GET", "/competitions/{competitionId}/marketsByGroupid", { competitionId }, params, options);
  }

  /** `GET /events/` */
  getEvents(params: SportsDataParams = {}, options: RequestOptions = {}): Promise<EventsWrapper> {
    return this.request("GET", "/events/", {}, params, options);
  }

  /** `GET /events/{eventId}` */
  getEvent(eventId: string, params: SportsDataParams = {}, options: RequestOptions = {}): Promise<EventsWrapper> {
    return this.request("GET", "/events/{eventId}", { eventId }, params, options);
  }

  /** `GET /events/{eventId}/competitors` */
  getEventCompetitors(
    eventId: string,
    params: SportsDataParams = {},
    options: RequestOptions = {}
  ): Promise<EventCompetitorsWrapper> {
    return this.request("GET", "/events/{eventId}/competitors", { eventId }, params, options);
  }

  /** `GET /events/{eventId}/markets/` */
  getMarkets(
    eventId: string,
    params: SportsDataParams = {},
    options: RequestOptions = {}
  ): Promise<MarketsWrapper> {
    return this.request("GET", "/events/{eventId}/markets/", { eventId }, params, options);
  }

  /** `GET /events/{eventId}/markets/{marketId}/selections/` */
  getSelections(
    eventId: string,
    marketId: string,
    params: SportsDataParams = {},
    options: RequestOptions = {}
  ): Promise<SelectionsWrapper> {
    return this.request(
      "GET",
      "/events/{eventId}/markets/{marketId}/selections/",
      { eventId, marketId },
      params,
      options
    );
  }

  /** `GET /sports/` */
  getSports(params: SportsDataParams = {}, options: RequestOptions = {}): Promise<SportsWrapper> {
    return this.request("GET", "/sports/", {}, params, options);
  }

  /** `GET /sports/{sportId}/classes/` */
  getClassesForSport(
    sportId: string,
    params: SportsDataParams = {},
    options: RequestOptions = {}
  ): Promise<ClassesWrapper> {
    return this.request("GET", "/sports/{sportId}/classes/", { sportId }, params, options);
  }

  /** `GET /sports/{sportId}/competitions/` */
  getCompetitionsForSport(
    sportId: string,
    params: SportsDataParams = {},
    options: RequestOptions = {}
  ): Promise<CompetitionsWrapper> {
    return this.request("GET", "/sports/{sportId}/competitions/", { sportId }, params, options);
  }

  /** `GET /topbets/` */
  getTopBets(params: SportsDataParams = {}, options: RequestOptions = {}): Promise<TopBetsWrapper> {
    return this.request("GET", "/topbets/", {}, params, options);
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string>>,
    params: SportsDataParams,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const perCallKey = params.apiKey;
    const query: SportsDataQuery = params;
    const url = this.buildUrl(path, query, perCallKey ?? this.apiKey);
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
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
