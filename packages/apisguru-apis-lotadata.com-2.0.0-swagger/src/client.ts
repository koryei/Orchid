/**
 * Zero-dependency TypeScript SDK for the LotaData API
 * (`apisguru-apis-lotadata.com-2.0.0-swagger`).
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
  { method: "GET", path: "/events", operationId: "searchEvents" },
  { method: "GET", path: "/events/{id}", operationId: "getEvent" },
  { method: "GET", path: "/places", operationId: "searchPlaces" },
  { method: "GET", path: "/places/{id}", operationId: "getPlace" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Scalar accepted as a query-string parameter. */
export type QueryScalar = string | number | boolean;

/** Value accepted as a query-string parameter (arrays are repeated). */
export type QueryValue = QueryScalar | readonly QueryScalar[] | null | undefined;

/** Fieldset selector for event resources. */
export type EventFieldset = "summary" | "detail" | "context" | "minicontext";

/** Fieldset selector for place resources. */
export type PlaceFieldset = "summary" | "detail" | "context";

/** Identifier for a taxonomy feature. */
export interface FeatureReference {
  "@id"?: string;
  "@type"?: string;
  name?: string;
}

/** Physical world address. */
export interface Address {
  country?: string;
  formatted?: string;
  locality?: string;
  postalCode?: string;
  region?: string;
  street?: string;
  unit?: string;
}

/** Contact information for a place or event. */
export interface ContactDetail {
  displayPhone?: string;
  email?: string;
  facebookUrl?: string;
  instagramName?: string;
  lastfmUrl?: string;
  soundcloudUrl?: string;
  spotifyUrl?: string;
  twitterName?: string;
  url?: string;
  youtubeUrl?: string;
}

/** Image metadata. */
export interface ImageMeta {
  "@id"?: string;
  caption?: string;
  height?: number;
  url?: string;
  width?: number;
}

/** Latitude/longitude pair. */
export interface GeoPt {
  lat?: number;
  lon?: number;
}

/** Shape defined per the GeoJSON specification. */
export interface GeoJsonObject {
  type?: string;
  coordinates?: readonly (number | readonly number[])[];
}

/** Virtual address of an online-only place. */
export interface VirtualLocation {
  domain?: string;
  platform?: string;
  url?: string;
}

/** Type of a place resource. */
export type PlaceType =
  | "Place"
  | "LocalBusiness"
  | "AdministrativeArea"
  | "TouristAttraction"
  | "Landform"
  | "LandmarksOrHistoricalBuildings"
  | "Residence"
  | "Virtual";

/** Unique location reference. */
export interface PlaceReference {
  "@id"?: string;
  "@type"?: PlaceType;
  address?: Address;
  geo?: GeoPt;
  geometry?: GeoJsonObject;
  location?: VirtualLocation;
  logo?: ImageMeta;
  name?: string;
  tag?: readonly FeatureReference[];
}

/** Opening-hours window for a set of weekdays. */
export interface Timeframe {
  closes?: string;
  dayOfWeek?: readonly number[];
  open247?: boolean;
  opens?: string;
}

/** Ticketing option for an event. */
export interface TicketOffer {
  availability?:
    | "Discontinued"
    | "InStock"
    | "InStoreOnly"
    | "LimitedAvailability"
    | "OnlineOnly"
    | "OutOfStock"
    | "PreOrder"
    | "SoldOut";
  category?: "primary" | "secondary" | "presale" | "member" | "premium" | "unknown";
  donation?: boolean;
  fee?: number;
  highPrice?: number;
  inventory?: { available?: number; total?: number };
  name?: string;
  price?: number;
  priceCurrency?: string;
  priceUnknown?: boolean;
  url?: string;
}

/** Reference to a parent or sibling event occurrence. */
export interface OccurrenceReference {
  "@id"?: string;
  name?: string;
  startDate?: string;
}

/** Kind of event occurrence. */
export type EventType = "Organized" | "Screening" | "Environmental" | "Virtual";

/** Event occurrence detail, limited to the requested fieldset. */
export interface EventOccurrenceDetail {
  "@id"?: string;
  "@type"?: EventType;
  activity?: readonly FeatureReference[];
  ambience?: readonly FeatureReference[];
  at?: PlaceReference;
  awayTeam?: FeatureReference;
  category?: readonly FeatureReference[];
  contactPoint?: ContactDetail;
  description?: string;
  doorTime?: string;
  duration?: string;
  endApprox?: boolean;
  endDate?: string;
  extTaxonomy?: readonly FeatureReference[];
  genre?: readonly FeatureReference[];
  headline?: string;
  homeTeam?: FeatureReference;
  htmlDescription?: string;
  image?: ImageMeta;
  inLanguage?: FeatureReference;
  name?: string;
  noTime?: boolean;
  offers?: readonly TicketOffer[];
  onDemand?: boolean;
  performer?: readonly FeatureReference[];
  photo?: readonly ImageMeta[];
  startDate?: string;
  superEvent?: OccurrenceReference;
  updated?: string;
  url?: string;
  workPerformed?: readonly FeatureReference[];
}

/** Place detail, limited to the requested fieldset. */
export interface PlaceDetail extends PlaceReference {
  ambience?: readonly FeatureReference[];
  category?: readonly FeatureReference[];
  contact?: ContactDetail;
  function?: readonly FeatureReference[];
  openingHours?: readonly Timeframe[];
  photo?: readonly ImageMeta[];
}

/** Invocation statistics for a search. */
export interface SearchStatsMetaResult {
  count?: number;
  fieldset?: string;
  runtime?: number;
}

/** Filters understood and executed by the events search. */
export interface EventsQuery {
  activity?: readonly string[];
  category?: readonly string[];
  limit?: number;
}

/** Response of `GET /events`. */
export interface EventsSearchResponse {
  events?: readonly EventOccurrenceDetail[];
  query?: EventsQuery;
  stats?: SearchStatsMetaResult;
}

/** Filters understood and executed by the places search. */
export interface PlacesQuery {
  address?: Address;
  category?: readonly string[];
  limit?: number;
}

/** Response of `GET /places`. */
export interface PlacesSearchResponse {
  places?: readonly PlaceDetail[];
  query?: PlacesQuery;
  stats?: SearchStatsMetaResult;
}

/** Error envelope returned by the API for 4xx responses. */
export interface ApiErrorBody {
  cause?: { expected?: string; path?: string; rule?: string; value?: string };
  message?: string;
  status?: number;
  tracking?: { id?: string; session?: string };
}

/** Parameters accepted by {@link OrchidClient.searchEvents}. */
export interface EventsSearchParams {
  /** EventCategory ids (Tier 1), repeated as `category`. */
  category?: readonly string[];
  /** Activity type ids complementing `category`. */
  activity?: string;
  /** Ambience ids. */
  ambience?: string;
  /** Genre ids. */
  genre?: string;
  /** Match on event and place names. */
  name?: string;
  /** Free-text query over titles, descriptions, tags and category. */
  q?: string;
  /** Start on or after this date (2015-10-16). */
  from_day?: string;
  /** Start on or before this date (2015-10-16). */
  to_day?: string;
  /** Minimum capacity at the location. */
  capacity_min?: number;
  /** Maximum capacity at the location. */
  capacity_max?: number;
  /** `latitude,longitude` of the origin point. */
  center?: string;
  /** Distance from the origin in meters. */
  radius?: number;
  /** Bounding-box corners (`lat,lng`), repeated. Requires 0 or 2 pairs. */
  bbox?: readonly string[];
  /** Closed custom polygon, ordered `lat,lng` pairs, repeated. */
  polygon?: readonly string[];
  /** Search within a geopolitical place id. */
  within?: string;
  /** Result offset. */
  offset?: number;
  /** Maximum number of results. */
  limit?: number;
  /** Response detail level (defaults to `context`). */
  fieldset?: EventFieldset;
}

/** Parameters accepted by {@link OrchidClient.getEvent}. */
export interface EventDetailParams {
  /** Response detail level (defaults to `summary`). */
  fieldset?: EventFieldset;
}

/** Parameters accepted by {@link OrchidClient.searchPlaces}. */
export interface PlacesSearchParams {
  /** PlaceCategory ids (Tier 1), repeated as `category`. */
  category?: readonly string[];
  /** PlaceFunction ids (Tier 2), repeated as `function`. */
  function?: readonly string[];
  /** Ambience ids, comma separated (`form`, `explode=false`). */
  ambience?: readonly string[];
  /** Tag ids, comma separated (`form`, `explode=false`). */
  tag?: readonly string[];
  /** Specific PlaceType to return. */
  type?: string;
  /** Match on place names. */
  name?: string;
  /** Require an exact name match. */
  exact?: boolean;
  /** Minimum capacity at the location. */
  capacity_min?: number;
  /** Maximum capacity at the location. */
  capacity_max?: number;
  /** Street component of the address. */
  street?: string;
  /** City, town, or neighborhood. */
  locality?: string;
  /** Region or state. */
  region?: string;
  /** Postal or zip code. */
  postal_code?: string;
  /** Country component of the address. */
  country?: string;
  /** `latitude,longitude` of the origin point. */
  center?: string;
  /** Distance from the origin in meters. */
  radius?: number;
  /** Bounding-box corners (`lat,lng`), repeated. Requires 0 or 2 pairs. */
  bbox?: readonly string[];
  /** Closed custom polygon, ordered `lat,lng` pairs, repeated. */
  polygon?: readonly string[];
  /** Search within a geopolitical place id. */
  within?: string;
  /** Result offset. */
  offset?: number;
  /** Maximum number of results. */
  limit?: number;
  /** Response detail level (defaults to `context`). */
  fieldset?: PlaceFieldset;
}

/** Parameters accepted by {@link OrchidClient.getPlace}. */
export interface PlaceDetailParams {
  /** Response detail level (defaults to `summary`). */
  fieldset?: EventFieldset;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `api_key` query parameter. */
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

const DEFAULT_BASE_URL = "https://api2.lotadata.com/v2";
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

function applyQuery(url: URL, query: Record<string, QueryValue>): URL {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (typeof value === "object") {
      for (const item of value) {
        if (item === "") continue;
        url.searchParams.append(key, String(item));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
  return url;
}

function fillPath(template: string, values: Record<string, string>): string {
  let path = template;
  for (const [key, value] of Object.entries(values)) {
    path = path.split(`{${key}}`).join(encodeURIComponent(value));
  }
  if (path.includes("{")) {
    throw new Error(`Unresolved path parameters in ${template}`);
  }
  return path;
}

/**
 * Typed client for the LotaData API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const places = await client.searchPlaces({ category: ["restaurant"], name: "Tacos" });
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
    return applyQuery(url, query ?? {});
  }

  /** `GET /events` — find event occurrences in an area at a specific time. */
  async searchEvents(
    params: EventsSearchParams = {},
    options: RequestOptions = {}
  ): Promise<EventsSearchResponse> {
    return this.request<EventsSearchResponse>(
      "GET",
      "/events",
      {
        category: params.category,
        activity: params.activity,
        ambience: params.ambience,
        genre: params.genre,
        name: params.name,
        q: params.q,
        from_day: params.from_day,
        to_day: params.to_day,
        capacity_min: params.capacity_min,
        capacity_max: params.capacity_max,
        center: params.center,
        radius: params.radius,
        bbox: params.bbox,
        polygon: params.polygon,
        within: params.within,
        offset: params.offset,
        limit: params.limit,
        fieldset: params.fieldset ?? "context",
      },
      options
    );
  }

  /** `GET /events/{id}` — details of a single event occurrence. */
  async getEvent(
    id: string,
    params: EventDetailParams = {},
    options: RequestOptions = {}
  ): Promise<EventOccurrenceDetail> {
    return this.request<EventOccurrenceDetail>(
      "GET",
      fillPath("/events/{id}", { id }),
      { fieldset: params.fieldset ?? "summary" },
      options
    );
  }

  /** `GET /places` — search venues, landmarks and regions. */
  async searchPlaces(
    params: PlacesSearchParams = {},
    options: RequestOptions = {}
  ): Promise<PlacesSearchResponse> {
    return this.request<PlacesSearchResponse>(
      "GET",
      "/places",
      {
        category: params.category,
        function: params.function,
        ambience: params.ambience?.join(","),
        tag: params.tag?.join(","),
        type: params.type,
        name: params.name,
        exact: params.exact,
        capacity_min: params.capacity_min,
        capacity_max: params.capacity_max,
        street: params.street,
        locality: params.locality,
        region: params.region,
        postal_code: params.postal_code,
        country: params.country,
        center: params.center,
        radius: params.radius,
        bbox: params.bbox,
        polygon: params.polygon,
        within: params.within,
        offset: params.offset,
        limit: params.limit,
        fieldset: params.fieldset ?? "context",
      },
      options
    );
  }

  /** `GET /places/{id}` — details of a single place. */
  async getPlace(
    id: string,
    params: PlaceDetailParams = {},
    options: RequestOptions = {}
  ): Promise<PlaceDetail> {
    return this.request<PlaceDetail>(
      "GET",
      fillPath("/places/{id}", { id }),
      { fieldset: params.fieldset ?? "summary" },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, api_key: this.apiKey });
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
