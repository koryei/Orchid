/**
 * Zero-dependency TypeScript SDK for the Ticketmaster Discovery API v2.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | readonly string[] | undefined;

export interface ClientOptions {
  baseUrl?: string;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

/** A classification level (segment, genre, sub-genre, type or sub-type). */
export interface Level {
  id?: string;
  name?: string;
}

export type Segment = Level;
export type Genre = Level;

export interface Image {
  attribution?: string;
  fallback?: boolean;
  height?: number;
  ratio?: "16_9" | "3_2" | "4_3";
  url?: string;
  width?: number;
}

export interface Classification {
  genre?: Level;
  primary?: boolean;
  segment?: Segment;
  subGenre?: Level;
  subType?: Level;
  type?: Level;
}

export interface ExternalLink {
  id?: string;
  url?: string;
}

export interface Attraction {
  additionalInfo?: string;
  classifications?: Classification[];
  description?: string;
  externalLinks?: Record<string, ExternalLink[]>;
  id: string;
  images?: Image[];
  locale?: string;
  name?: string;
  test?: boolean;
  type?: "event" | "venue" | "attraction";
  upcomingEvents?: Record<string, number>;
  url?: string;
}

export interface Address {
  line1?: string;
  line2?: string;
  line3?: string;
}

export interface City {
  name?: string;
}

export interface Country {
  countryCode?: string;
  name?: string;
}

export interface State {
  name?: string;
  stateCode?: string;
}

export interface Area {
  name?: string;
}

export interface Location {
  latitude?: number;
  longitude?: number;
}

export interface Place {
  address?: Address;
  area?: Area;
  city?: City;
  country?: Country;
  location?: Location;
  name?: string;
  postalCode?: string;
  state?: State;
}

export interface DateTimeZone {
  fixed?: boolean;
  id?: string;
}

export interface Chronology {
  zone?: DateTimeZone;
}

export interface DurationFieldType {
  name?: string;
}

export interface DateTimeFieldType {
  durationType?: DurationFieldType;
  name?: string;
  rangeDurationType?: DurationFieldType;
}

export interface DurationField {
  name?: string;
  precise?: boolean;
  supported?: boolean;
  type?: DurationFieldType;
  unitMillis?: number;
}

export interface DateTimeField {
  durationField?: DurationField;
  leapDurationField?: DurationField;
  lenient?: boolean;
  maximumValue?: number;
  minimumValue?: number;
  name?: string;
  rangeDurationField?: DurationField;
  supported?: boolean;
  type?: DateTimeFieldType;
}

export interface LocalTime {
  chronology?: Chronology;
  fieldTypes?: DateTimeFieldType[];
  fields?: DateTimeField[];
  hourOfDay?: number;
  millisOfDay?: number;
  millisOfSecond?: number;
  minuteOfHour?: number;
  secondOfMinute?: number;
  values?: number[];
}

export interface AccessDates {
  endApproximate?: boolean;
  endDateTime?: string;
  startApproximate?: boolean;
  startDateTime?: string;
}

export interface EndDates {
  approximate?: boolean;
  dateTime?: string;
  localDate?: string;
  localTime?: LocalTime;
  noSpecificTime?: boolean;
}

export interface StartDates {
  dateTBA?: boolean;
  dateTBD?: boolean;
  dateTime?: string;
  localDate?: string;
  localTime?: LocalTime;
  noSpecificTime?: boolean;
  timeTBA?: boolean;
}

export interface EventStatus {
  code?: "onsale" | "offsale" | "canceled" | "postponed" | "rescheduled";
}

export interface EventDates {
  access?: AccessDates;
  end?: EndDates;
  spanMultipleDays?: boolean;
  start?: StartDates;
  status?: EventStatus;
  timezone?: string;
}

export interface Presale {
  description?: string;
  endDateTime?: string;
  name?: string;
  startDateTime?: string;
  url?: string;
}

export interface PublicSaleDates {
  endDateTime?: string;
  startDateTime?: string;
  startTBD?: boolean;
}

export interface EventSalesDates {
  presales?: Presale[];
  public?: PublicSaleDates;
}

export interface PriceRange {
  currency?: string;
  max?: number;
  min?: number;
  type?: "standard";
}

export interface Outlet {
  type?: string;
  url?: string;
}

export interface Product {
  id?: string;
  name?: string;
  type?: string;
  url?: string;
}

export interface Promoter {
  description?: string;
  id?: string;
  name?: string;
}

export interface SeatMap {
  staticUrl?: string;
}

export interface Accessibility {
  info?: string;
}

export interface Event {
  accessibility?: Accessibility;
  additionalInfo?: string;
  classifications?: Classification[];
  dates?: EventDates;
  description?: string;
  distance?: number;
  externalLinks?: Record<string, ExternalLink[]>;
  id: string;
  images?: Image[];
  info?: string;
  locale?: string;
  location?: Location;
  name?: string;
  outlets?: Outlet[];
  place?: Place;
  pleaseNote?: string;
  priceRanges?: PriceRange[];
  products?: Product[];
  promoter?: Promoter;
  promoters?: Promoter[];
  sales?: EventSalesDates;
  seatmap?: SeatMap;
  test?: boolean;
  type?: "event" | "venue" | "attraction";
  units?: string;
  url?: string;
}

export interface EventImages {
  id: string;
  images?: Image[];
  type?: "event";
}

export interface Dma {
  id?: number;
}

export interface Market {
  id?: string;
}

export interface Twitter {
  handle?: string;
  hashtags?: string[];
}

export interface Social {
  twitter?: Twitter;
}

export interface VenueBoxOfficeInfo {
  acceptedPaymentDetail?: string;
  openHoursDetail?: string;
  phoneNumberDetail?: string;
  willCallDetail?: string;
}

export interface VenueGeneralInfo {
  childRule?: string;
  generalRule?: string;
}

export interface Geometry {
  location?: Location;
}

export interface GeocodeExtension {
  city?: string;
  country?: string;
  county?: string;
  formattedAddress?: string;
  geometry?: Geometry;
  postalCode?: string;
  route?: string;
  state?: string;
  streetNumber?: string;
}

export interface GeolocationVenueExtensions {
  geocode?: GeocodeExtension;
}

export interface VenueExtensions {
  geolocation?: GeolocationVenueExtensions;
}

export interface Venue {
  accessibleSeatingDetail?: string;
  additionalInfo?: string;
  address?: Address;
  boxOfficeInfo?: VenueBoxOfficeInfo;
  city?: City;
  country?: Country;
  currency?: string;
  description?: string;
  distance?: number;
  dma?: Dma[];
  externalLinks?: Record<string, ExternalLink[]>;
  generalInfo?: VenueGeneralInfo;
  id: string;
  images?: Image[];
  locale?: string;
  location?: Location;
  markets?: Market[];
  name?: string;
  parkingDetail?: string;
  postalCode?: string;
  social?: Social;
  state?: State;
  test?: boolean;
  timezone?: string;
  type?: "event" | "venue" | "attraction";
  units?: string;
  upcomingEvents?: Record<string, number>;
  url?: string;
}

/** Shared paging/locale query parameters accepted by every discovery endpoint. */
export interface CommonParams {
  page?: string;
  size?: string;
  locale?: string;
  includeLicensedContent?: "yes" | "no";
  includeSpellcheck?: "yes" | "no";
}

export interface EntityFilterParams extends CommonParams {
  keyword?: string;
  id?: string;
  source?: "ticketmaster" | "universe" | "frontgate" | "tmr";
  includeTest?: "yes" | "no" | "only";
}

export interface AttractionSearchParams extends EntityFilterParams {
  sort?: "name,asc" | "name,desc" | "relevance,asc" | "relevance,desc";
  classificationName?: string[];
  classificationId?: string[];
}

export interface ClassificationSearchParams extends EntityFilterParams {
  sort?: "name,asc" | "name,desc";
}

export interface EventSearchParams extends EntityFilterParams {
  sort?: string;
  startDateTime?: string;
  endDateTime?: string;
  onsaleStartDateTime?: string;
  onsaleOnStartDate?: string;
  onsaleOnAfterStartDate?: string;
  onsaleEndDateTime?: string;
  city?: string;
  countryCode?: string;
  stateCode?: string;
  postalCode?: string;
  venueId?: string;
  attractionId?: string;
  segmentId?: string;
  segmentName?: string;
  classificationName?: string[];
  classificationId?: string[];
  marketId?: string;
  promoterId?: string;
  dmaId?: string;
  includeTBA?: "yes" | "no" | "only";
  includeTBD?: "yes" | "no" | "only";
  clientVisibility?: string;
  latlong?: string;
  radius?: string;
  unit?: "miles" | "km";
  geoPoint?: string;
}

export interface SuggestSearchParams {
  keyword?: string;
  source?: "ticketmaster" | "universe" | "frontgate" | "tmr";
  latlong?: string;
  radius?: string;
  unit?: "miles" | "km";
  size?: string;
  includeFuzzy?: "yes" | "no";
  clientVisibility?: string;
  countryCode?: string;
  includeTBA?: "yes" | "no" | "only";
  includeTBD?: "yes" | "no" | "only";
  segmentId?: string;
  geoPoint?: string;
  locale?: string;
  includeLicensedContent?: "yes" | "no";
  includeSpellcheck?: "yes" | "no";
}

export interface VenueSearchParams extends EntityFilterParams {
  sort?: "name,asc" | "name,desc" | "relevance,asc" | "relevance,desc" | "distance,asc" | "distance,desc";
  stateCode?: string;
  countryCode?: string;
  latlong?: string;
  radius?: string;
  unit?: "miles" | "km";
  geoPoint?: string;
}

export interface DetailParams {
  locale?: string;
  includeLicensedContent?: "yes" | "no";
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/discovery/v2/attractions", operationId: "find" },
  { method: "GET", path: "/discovery/v2/attractions/{id}", operationId: "get" },
  { method: "GET", path: "/discovery/v2/classifications", operationId: "findClassifications" },
  { method: "GET", path: "/discovery/v2/classifications/genres/{id}", operationId: "getGenre" },
  { method: "GET", path: "/discovery/v2/classifications/segments/{id}", operationId: "getSegment" },
  { method: "GET", path: "/discovery/v2/classifications/subgenres/{id}", operationId: "getSubgenre" },
  { method: "GET", path: "/discovery/v2/classifications/{id}", operationId: "getClassification" },
  { method: "GET", path: "/discovery/v2/events", operationId: "findEvents" },
  { method: "GET", path: "/discovery/v2/events/{id}", operationId: "getEvent" },
  { method: "GET", path: "/discovery/v2/events/{id}/images", operationId: "getImages" },
  { method: "GET", path: "/discovery/v2/suggest", operationId: "findSuggest" },
  { method: "GET", path: "/discovery/v2/venues", operationId: "findVenues" },
  { method: "GET", path: "/discovery/v2/venues/{id}", operationId: "getVenue" },
];

const DEFAULT_BASE_URL = "https://www.ticketmaster.com";

function toQuery<P extends object>(params: P, apiKey?: string): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const key of Object.keys(params) as (keyof P & string)[]) {
    const value = params[key] as QueryValue;
    if (value === undefined || value === "") continue;
    query[key] = value;
  }
  if (apiKey) query.apikey = apiKey;
  return query;
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, key: string): string => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue>): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    const values = typeof value === "string" ? [value] : value;
    for (const item of values) {
      url.searchParams.append(key, item);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function parseMaybeJson(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class DiscoveryClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 25;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private query<P extends object>(params: P): Record<string, QueryValue> {
    return toQuery(params, this.apiKey);
  }

  private async send<T>(
    template: string,
    query: Record<string, QueryValue>,
    mode: "json" | "text" = "json",
    pathParams: Record<string, string> = {},
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    return (await this.request("GET", path, query, mode)) as T;
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    mode: "json" | "text",
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", mode === "text" ? "application/hal+json, application/json" : "application/json");
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        if (response.ok) {
          if (mode === "text") return text;
          if (text.length === 0) return undefined;
          try {
            return JSON.parse(text) as unknown;
          } catch {
            throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
          }
        }
        const body = parseMaybeJson(text);
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, body);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Attraction Search (GET /discovery/v2/attractions). */
  findAttractions(params: AttractionSearchParams = {}): Promise<Attraction[]> {
    return this.send<Attraction[]>("/discovery/v2/attractions", this.query(params));
  }

  /** Get Attraction Details (GET /discovery/v2/attractions/{id}). */
  getAttraction(id: string, params: DetailParams = {}): Promise<Attraction> {
    return this.send<Attraction>("/discovery/v2/attractions/{id}", this.query(params), "json", { id });
  }

  /** Classification Search (GET /discovery/v2/classifications). */
  findClassifications(params: ClassificationSearchParams = {}): Promise<Classification[]> {
    return this.send<Classification[]>("/discovery/v2/classifications", this.query(params));
  }

  /** Get Genre Details (GET /discovery/v2/classifications/genres/{id}). */
  getGenre(id: string, params: DetailParams = {}): Promise<Genre> {
    return this.send<Genre>("/discovery/v2/classifications/genres/{id}", this.query(params), "json", { id });
  }

  /** Get Segment Details (GET /discovery/v2/classifications/segments/{id}). */
  getSegment(id: string, params: DetailParams = {}): Promise<Segment> {
    return this.send<Segment>("/discovery/v2/classifications/segments/{id}", this.query(params), "json", { id });
  }

  /** Get Sub-Genre Details (GET /discovery/v2/classifications/subgenres/{id}). */
  getSubgenre(id: string, params: DetailParams = {}): Promise<Level> {
    return this.send<Level>("/discovery/v2/classifications/subgenres/{id}", this.query(params), "json", { id });
  }

  /** Get Classification Details (GET /discovery/v2/classifications/{id}). */
  getClassification(id: string, params: DetailParams = {}): Promise<Classification> {
    return this.send<Classification>("/discovery/v2/classifications/{id}", this.query(params), "json", { id });
  }

  /** Event Search (GET /discovery/v2/events). */
  findEvents(params: EventSearchParams = {}): Promise<Event[]> {
    return this.send<Event[]>("/discovery/v2/events", this.query(params));
  }

  /** Get Event Details (GET /discovery/v2/events/{id}). */
  getEvent(id: string, params: DetailParams = {}): Promise<Event> {
    return this.send<Event>("/discovery/v2/events/{id}", this.query(params), "json", { id });
  }

  /** Get Event Images (GET /discovery/v2/events/{id}/images). */
  getEventImages(id: string, params: DetailParams = {}): Promise<EventImages> {
    return this.send<EventImages>("/discovery/v2/events/{id}/images", this.query(params), "json", { id });
  }

  /** Find Suggest (GET /discovery/v2/suggest). */
  findSuggest(params: SuggestSearchParams = {}): Promise<string> {
    return this.send<string>("/discovery/v2/suggest", this.query(params), "text");
  }

  /** Venue Search (GET /discovery/v2/venues). */
  findVenues(params: VenueSearchParams = {}): Promise<Venue[]> {
    return this.send<Venue[]>("/discovery/v2/venues", this.query(params));
  }

  /** Get Venue Details (GET /discovery/v2/venues/{id}). */
  getVenue(id: string, params: DetailParams = {}): Promise<Venue> {
    return this.send<Venue>("/discovery/v2/venues/{id}", this.query(params), "json", { id });
  }
}

export function createClient(options: ClientOptions = {}): DiscoveryClient {
  return new DiscoveryClient(options);
}
