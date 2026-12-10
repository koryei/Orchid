/**
 * Zero-dependency TypeScript SDK for the NPR Listening Service
 * (`apisguru-apis-npr.org-listening-2-swagger`).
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
  { method: "GET", path: "/v2/aggregation/{aggId}/recommendations", operationId: "getAggRecommendations" },
  { method: "GET", path: "/v2/channels", operationId: "getChannels" },
  { method: "GET", path: "/v2/history", operationId: "getHistory" },
  {
    method: "GET",
    path: "/v2/organizations/{orgId}/categories/{category}/recommendations",
    operationId: "getOrganizationCategory",
  },
  { method: "GET", path: "/v2/organizations/{orgId}/recommendations", operationId: "getOrganizationOverview" },
  { method: "GET", path: "/v2/promo/recommendations", operationId: "getPromo" },
  { method: "POST", path: "/v2/ratings", operationId: "postRating" },
  { method: "GET", path: "/v2/recommendations", operationId: "getRecommendations" },
  { method: "GET", path: "/v2/search/recommendations", operationId: "getSearchRecommendations" },
];

/** HTTP verbs used by the service. */
export type HttpMethod = "GET" | "POST";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON value as returned by the service. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A serialized error returned inside a Collection.Doc+JSON document. */
export interface ApiErrorEntry {
  readonly code: number;
  readonly debug?: string;
  readonly text?: string;
}

/** Base Collection.Doc+JSON envelope used by every response. */
export interface CollectionDoc<A, I, L = Record<string, JsonValue>> {
  readonly version: string;
  readonly href: string;
  readonly attributes: A;
  readonly items: readonly I[];
  readonly links: L;
  readonly errors: readonly ApiErrorEntry[];
}

/** A hyperlink with an optional MIME type. */
export interface Link {
  readonly href: string;
  readonly "content-type"?: string;
  readonly linkText?: string;
}

/** A user's affiliation with a program or podcast. */
export interface Affiliation {
  readonly id: number;
  readonly href: string;
  readonly following: boolean;
  readonly title?: string;
  readonly rating?: number;
  readonly daysSinceLastListen?: number;
  readonly notif_following?: readonly string[];
  readonly notif_rated?: readonly string[];
}

/** Metadata about an aggregation (program or podcast). */
export interface AggregationData {
  readonly type: "aggregation";
  readonly affiliation: string;
  readonly title: string;
  readonly affiliationMeta?: Affiliation;
  readonly description?: string;
  readonly provider?: string;
  readonly station?: string;
}

/** Links attached to an aggregation document. */
export interface AggregationLinks {
  readonly binge?: readonly Link[];
  readonly image?: readonly Link[];
  readonly more?: readonly Link[];
  readonly web?: readonly Link[];
}

/** Organization branding. */
export interface Brand {
  readonly name: string;
  readonly call: string;
  readonly marketCity: string;
  readonly band?: string;
  readonly frequency?: string;
  readonly marketState?: string;
  readonly tagline?: string;
}

/** Media metadata for a recommendation. */
export interface AudioItemData {
  readonly type: string;
  readonly uid: string;
  readonly title: string;
  readonly skippable: boolean;
  readonly rationale: string;
  readonly rating: RatingData;
  readonly album?: string;
  readonly artist?: string;
  readonly audioTitle?: string;
  readonly bingeAggId?: string;
  readonly button?: string;
  readonly date?: string;
  readonly description?: string;
  readonly duration?: number;
  readonly expires?: string;
  readonly inFlow?: boolean;
  readonly label?: string;
  readonly primary?: boolean;
  readonly program?: string;
  readonly provider?: string;
  readonly slug?: string;
  readonly song?: string;
  readonly streamGuid?: string;
  readonly unavailableText?: string;
}

/** Links attached to an audio item. */
export interface AudioItemLinks {
  readonly action?: readonly Link[];
  readonly audio?: readonly Link[];
  readonly binge?: readonly Link[];
  readonly image?: readonly Link[];
  readonly onramps?: readonly Link[];
  readonly ratings?: readonly Link[];
  readonly recommendations?: readonly Link[];
  readonly "stream-metadata"?: readonly Link[];
  readonly up?: readonly Link[];
  readonly web?: readonly Link[];
}

/** A single audio recommendation. */
export type AudioItemDocument = CollectionDoc<AudioItemData, JsonValue, AudioItemLinks>;

/** A list of audio recommendations. */
export type AudioItemListDocument = CollectionDoc<Record<string, JsonValue>, AudioItemDocument>;

/** Aggregation recommendations plus aggregation metadata. */
export type AggregationAudioItemListDocument = CollectionDoc<AggregationData, AudioItemDocument, AggregationLinks>;

/** Metadata for a category of content. */
export interface CategoryData {
  readonly type: string;
  readonly title: string;
  readonly displayType?: "default" | "show" | "playable" | "newscast";
}

/** Links attached to a category document. */
export interface CategoryLinks {
  readonly more?: readonly Link[];
}

/** A channel the user can focus recommendations on. */
export interface ChannelData {
  readonly id: string;
  readonly fullName: string;
  readonly description: string;
  readonly displayType?: "default" | "show" | "playable" | "newscast";
  readonly emptyText?: string;
  readonly refreshRule?: number;
}

/** A single channel document. */
export type ChannelDocument = CollectionDoc<ChannelData, JsonValue>;

/** Attributes of the channels list. */
export interface ChannelsData {
  readonly defaultChannel?: string;
}

/** The list of available channels. */
export type ChannelsDocument = CollectionDoc<ChannelsData, ChannelDocument>;

/** Organization overview metadata. */
export interface OrganizationOverviewData {
  readonly type: "organization";
  readonly brand: Brand;
  readonly home?: boolean;
}

/** Links attached to an organization overview. */
export interface OrganizationOverviewLinks {
  readonly image?: readonly Link[];
  readonly related?: readonly Link[];
  readonly web?: readonly Link[];
}

/** A category of audio from an organization. */
export type OrganizationCategoryAudioListDocument = CollectionDoc<CategoryData, AudioItemDocument, CategoryLinks>;

/** Details about an organization and its recent audio. */
export type OrganizationOverviewDocument = CollectionDoc<
  OrganizationOverviewData,
  OrganizationCategoryAudioListDocument,
  OrganizationOverviewLinks
>;

/** A rating payload echoed back by the service. */
export interface RatingData {
  readonly mediaId: string;
  readonly origin: string;
  readonly rating: string;
  readonly elapsed: number;
  readonly duration: number;
  readonly timestamp: string;
  readonly channel: string;
  readonly cohort: string;
  readonly affiliations?: readonly Record<string, unknown>[];
}

/** Search result metadata. */
export interface SearchMetaData {
  readonly query: string;
}

/** A search hit: either an audio item or an aggregation list. */
export interface SearchItemDocument {
  readonly type: "audio" | "aggregation";
  readonly ifTypeAudio?: AudioItemDocument;
  readonly ifTypeAggregation?: AggregationAudioItemListDocument;
}

/** Search results. */
export type SearchListDocument = CollectionDoc<SearchMetaData, SearchItemDocument>;

/** Error envelope returned for 4xx/5xx responses. */
export type ErrorDocument = CollectionDoc<Record<string, JsonValue>, JsonValue>;

/** Values accepted by the `channel` query parameter. */
export type ChannelId =
  | "npr"
  | "followed"
  | "recommended"
  | "emailstories"
  | "emailprograms"
  | "lapsedusersemail"
  | "ongoing email"
  | "newscasts"
  | "shows";

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Static OAuth access token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Async token source used to refresh expired tokens (deduplicated across concurrent calls). */
  tokenProvider?: () => Promise<string> | string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Parameters for `GET /v2/aggregation/{aggId}/recommendations`. */
export interface AggregationRecommendationsParams {
  readonly aggId: number;
  readonly startNum?: number;
}

/** Parameters for `GET /v2/channels`. */
export interface ChannelsParams {
  readonly exploreOnly?: boolean;
}

/** Parameters for `GET /v2/organizations/{orgId}/categories/{category}/recommendations`. */
export interface OrganizationCategoryParams {
  readonly orgId: number;
  readonly category: "newscast" | "story" | "podcast";
}

/** Parameters for `GET /v2/organizations/{orgId}/recommendations`. */
export interface OrganizationOverviewParams {
  readonly orgId: number;
}

/** Parameters shared by the recommendation endpoints. */
export interface RecommendationsParams {
  readonly channel?: ChannelId;
  readonly sharedMediaId?: string;
  readonly notifiedMediaId?: string;
}

/** Parameters for `POST /v2/ratings`. */
export interface PostRatingParams {
  readonly ratings: readonly RatingData[];
  readonly recommend?: boolean;
  readonly channel?: ChannelId;
  readonly advertisingId?: string;
}

/** Parameters for `GET /v2/search/recommendations`. */
export interface SearchRecommendationsParams {
  readonly searchTerms: string;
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

const DEFAULT_BASE_URL = "https://listening.api.npr.org";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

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

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function parseRetryAfter(value: string | null): number | undefined {
  if (value === null || value === "") {
    return undefined;
  }
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000;
  }
  const date = Date.parse(value);
  if (Number.isFinite(date)) {
    return Math.max(0, date - Date.now());
  }
  return undefined;
}

/**
 * Typed client for the NPR Listening Service.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.NPR_TOKEN });
 * const channels = await client.getChannels({ exploreOnly: true });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly tokenProvider: (() => Promise<string> | string) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private inFlightToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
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

  /** `GET /v2/aggregation/{aggId}/recommendations`. */
  getAggregationRecommendations(
    params: AggregationRecommendationsParams,
    options: RequestOptions = {}
  ): Promise<AggregationAudioItemListDocument> {
    return this.request<AggregationAudioItemListDocument>({
      method: "GET",
      pathTemplate: "/v2/aggregation/{aggId}/recommendations",
      pathParams: { aggId: params.aggId },
      query: { startNum: params.startNum },
      options,
    });
  }

  /** `GET /v2/channels`. */
  getChannels(params: ChannelsParams = {}, options: RequestOptions = {}): Promise<ChannelsDocument> {
    return this.request<ChannelsDocument>({
      method: "GET",
      pathTemplate: "/v2/channels",
      query: { exploreOnly: params.exploreOnly },
      options,
    });
  }

  /** `GET /v2/history`. */
  getHistory(options: RequestOptions = {}): Promise<AudioItemListDocument> {
    return this.request<AudioItemListDocument>({
      method: "GET",
      pathTemplate: "/v2/history",
      options,
    });
  }

  /** `GET /v2/organizations/{orgId}/categories/{category}/recommendations`. */
  getOrganizationCategory(
    params: OrganizationCategoryParams,
    options: RequestOptions = {}
  ): Promise<OrganizationCategoryAudioListDocument> {
    return this.request<OrganizationCategoryAudioListDocument>({
      method: "GET",
      pathTemplate: "/v2/organizations/{orgId}/categories/{category}/recommendations",
      pathParams: { orgId: params.orgId, category: params.category },
      options,
    });
  }

  /** `GET /v2/organizations/{orgId}/recommendations`. */
  getOrganizationOverview(
    params: OrganizationOverviewParams,
    options: RequestOptions = {}
  ): Promise<OrganizationOverviewDocument> {
    return this.request<OrganizationOverviewDocument>({
      method: "GET",
      pathTemplate: "/v2/organizations/{orgId}/recommendations",
      pathParams: { orgId: params.orgId },
      options,
    });
  }

  /** `GET /v2/promo/recommendations`. */
  getPromo(options: RequestOptions = {}): Promise<AudioItemListDocument> {
    return this.request<AudioItemListDocument>({
      method: "GET",
      pathTemplate: "/v2/promo/recommendations",
      options,
    });
  }

  /** `POST /v2/ratings`. */
  postRating(params: PostRatingParams, options: RequestOptions = {}): Promise<AudioItemListDocument> {
    const headers: Record<string, string> = {};
    if (params.advertisingId !== undefined) {
      headers["X-Advertising-ID"] = params.advertisingId;
    }
    return this.request<AudioItemListDocument>({
      method: "POST",
      pathTemplate: "/v2/ratings",
      query: { recommend: params.recommend, channel: params.channel },
      extraHeaders: headers,
      body: params.ratings,
      options,
    });
  }

  /** `GET /v2/recommendations`. */
  getRecommendations(
    params: RecommendationsParams = {},
    options: RequestOptions = {}
  ): Promise<AudioItemListDocument> {
    return this.request<AudioItemListDocument>({
      method: "GET",
      pathTemplate: "/v2/recommendations",
      query: {
        channel: params.channel,
        sharedMediaId: params.sharedMediaId,
        notifiedMediaId: params.notifiedMediaId,
      },
      options,
    });
  }

  /** `GET /v2/search/recommendations`. */
  getSearchRecommendations(
    params: SearchRecommendationsParams,
    options: RequestOptions = {}
  ): Promise<SearchListDocument> {
    return this.request<SearchListDocument>({
      method: "GET",
      pathTemplate: "/v2/search/recommendations",
      query: { searchTerms: params.searchTerms },
      options,
    });
  }

  private resolveToken(): Promise<string | undefined> {
    if (!this.tokenProvider) {
      return Promise.resolve(this.token);
    }
    if (this.inFlightToken === null) {
      const pending = Promise.resolve(this.tokenProvider()).finally(() => {
        this.inFlightToken = null;
      });
      this.inFlightToken = pending;
    }
    return this.inFlightToken;
  }

  private async request<T>(call: {
    method: HttpMethod;
    pathTemplate: string;
    pathParams?: Record<string, string | number>;
    query?: Record<string, QueryValue>;
    extraHeaders?: Record<string, string>;
    body?: unknown;
    options?: RequestOptions;
  }): Promise<T> {
    const path = fillPath(call.pathTemplate, call.pathParams ?? {});
    const url = this.buildUrl(path, call.query);
    const token = await this.resolveToken();
    const signal = call.options?.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(call.extraHeaders ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        if (call.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: call.method,
          headers,
          signal: controller.signal,
          body: call.body === undefined ? null : JSON.stringify(call.body),
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${call.method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    if (retryAfter !== undefined) {
      return Math.min(retryAfter, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
