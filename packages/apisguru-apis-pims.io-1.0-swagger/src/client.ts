/**
 * Zero-dependency TypeScript SDK for the Pims API
 * (`apisguru-apis-pims.io-1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`,
 * `TextEncoder` and `btoa`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path template plus operation id of every operation (all are `GET`). */
const ROUTES: readonly (readonly [string, string])[] = [
  ["/categories", "fetchAllCategories"],
  ["/categories/{category_id}", "fetchOneCategory"],
  ["/channels", "fetchAllChannels"],
  ["/channels/{channel_id}", "fetchOneChannel"],
  ["/events", "fetchAllEvents"],
  ["/events/{event_id}", "fetchOneEvent"],
  ["/events/{event_id}/capacities", "fetchAllEventsCapacities"],
  ["/events/{event_id}/capacities/{capacity_id}", "fetchOneEventCapacity"],
  ["/events/{event_id}/categories", "fetchAllEventsCategories"],
  ["/events/{event_id}/categories/{category_id}", "fetchOneEventCategory"],
  ["/events/{event_id}/channels", "fetchAllEventsChannels"],
  ["/events/{event_id}/channels/{channel_id}", "fetchOneEventChannel"],
  ["/events/{event_id}/promotions", "fetchAllEventsPromotions"],
  ["/events/{event_id}/ticket-counts", "fetchAllTicketCounts"],
  ["/events/{event_id}/ticket-counts/detailed", "fetchAllDetailedTicketCounts"],
  ["/events/{event_id}/ticket-counts/detailed/{ticket_count_id}", "fetchOneDetailedTicketCount"],
  ["/events/{event_id}/ticket-counts/{ticket_count_id}", "fetchOneTicketCount"],
  ["/price-ranges", "fetchAllPriceRanges"],
  ["/price-ranges/{price_range_id}", "fetchOnePriceRange"],
  ["/promotions", "fetchAllPromotions"],
  ["/promotions/{promotion_id}", "fetchOnePromotion"],
  ["/series", "fetchAllSeries"],
  ["/series/{series_id}", "fetchOneSeries"],
  ["/series/{series_id}/events", "fetchAllSeriesEvents"],
  ["/series/{series_id}/promotions", "fetchAllSeriesPromotions"],
  ["/venues", "fetchAllVenues"],
  ["/venues/{venue_id}", "fetchOneVenue"],
  ["/venues/{venue_id}/events", "fetchAllVenuesEvents"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([path, operationId]) => ({
  method: "GET",
  path,
  operationId,
}));

/** Languages accepted by the `Accept-Language` header. */
export type AcceptLanguage = "de" | "en" | "fr";

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the demo server of the OpenAPI document. */
  baseUrl?: string;
  /** Basic-auth user name. */
  username?: string;
  /** Basic-auth password. */
  password?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Default `Accept-Language` header value. */
  acceptLanguage?: AcceptLanguage;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Parameters shared by every request helper. */
export interface RequestParams {
  /** Values substituted into `{name}` placeholders of the path template. */
  path?: Readonly<Record<string, string | number>>;
  /** Query-string parameters; `undefined`, `null` and `""` are dropped. */
  query?: Readonly<Record<string, QueryValue>>;
  /** `Accept-Language` header override. */
  acceptLanguage?: AcceptLanguage;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Common shape of paginated list endpoints. */
export interface ListParams {
  /** Maximum number of items in the response (server default 25). */
  page_size?: number;
  /** Language used for translatable labels. */
  acceptLanguage?: AcceptLanguage;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Sort orders accepted by `GET /events`. */
export type EventSort =
  | "label"
  | "-label"
  | "datetime"
  | "-datetime"
  | "venue_label"
  | "-venue_label"
  | "city"
  | "-city";

/** Sort orders accepted by `GET /promotions`. */
export type PromotionSort = "date" | "-date" | "total_cost" | "-total_cost";

/** Sort orders accepted by ticket-count endpoints. */
export type DateSort = "date" | "-date";

/** Sort orders accepted by `GET /categories` and `GET /price-ranges`. */
export type LabelOrderSort = "label" | "-label" | "order" | "-order";

/** Sort orders accepted by capacity endpoints. */
export type CapacitySort = "date" | "-date";

/** Sort orders accepted by `GET /channels`. */
export type ChannelSort = "label" | "-label" | "order" | "-order";

/** Sort orders accepted by `GET /series`. */
export type SeriesSort =
  | "label"
  | "-label"
  | "first_date"
  | "-first_date"
  | "last_date"
  | "-last_date";

/** Sort orders accepted by `GET /venues`. */
export type VenueSort = "label" | "-label" | "city" | "-city" | "country" | "-country";

/** Parameters accepted by `GET /events`, `GET /series/:id/events` and `GET /venues/:id/events`. */
export interface EventsParams extends ListParams {
  label?: string;
  from_datetime?: string;
  to_datetime?: string;
  city?: string;
  sort?: EventSort;
}

/** Parameters accepted by promotion endpoints. */
export interface PromotionsParams extends ListParams {
  label?: string;
  from_date?: string;
  to_date?: string;
  type?: string;
  family?: string;
  sort?: PromotionSort;
}

/** Parameters accepted by ticket-count endpoints. */
export interface TicketCountsParams extends ListParams {
  from_date?: string;
  to_date?: string;
  show_ignored?: boolean;
  show_not_approved?: boolean;
  sort?: DateSort;
}

/** Parameters accepted by `GET /categories`. */
export interface CategoriesParams extends ListParams {
  label?: string;
  show_ignored?: boolean;
  sort?: LabelOrderSort;
}

/** Parameters accepted by `GET /channels`. */
export interface ChannelsParams extends ListParams {
  label?: string;
  show_ignored?: boolean;
  sort?: ChannelSort;
}

/** Parameters accepted by `GET /price-ranges`. */
export interface PriceRangesParams extends ListParams {
  label?: string;
  show_ignored?: boolean;
  sort?: LabelOrderSort;
}

/** Parameters accepted by `GET /series`. */
export interface SeriesParams extends ListParams {
  label?: string;
  from_date?: string;
  to_date?: string;
  type?: "TOU" | "LGS";
  sort?: SeriesSort;
}

/** Parameters accepted by `GET /venues`. */
export interface VenuesParams extends ListParams {
  label?: string;
  city?: string;
  country_code?: string;
  type?: "SAL" | "FES";
  sort?: VenueSort;
}

/** HAL link object. */
export interface HalLink {
  readonly href: string;
}

/** HAL pagination envelope shared by every collection response. */
export interface HalPage {
  readonly _links?: Readonly<Record<string, HalLink>>;
  readonly _embedded?: Readonly<Record<string, readonly unknown[]>>;
  readonly page?: number;
  readonly page_count?: number;
  readonly page_size?: number;
  readonly total_items?: number;
}

/** Key/label pair used for translatable enumerations. */
export interface TranslatedValue<Id extends string = string> {
  readonly id: Id;
  readonly label: string;
}

/** Venue type discriminator. */
export type VenueTypeId = "SAL" | "FES";

/** Venue as returned by the API. */
export interface Venue {
  readonly id: number;
  readonly type: TranslatedValue<VenueTypeId>;
  readonly label: string;
  readonly first_address: string | null;
  readonly second_address: string | null;
  readonly zip_code: string | null;
  readonly city: string;
  readonly major_city: string | null;
  readonly country_code: string;
  readonly creation_timestamp: number;
  readonly last_update_timestamp: number;
  readonly alternative_labels?: readonly string[];
}

/** Category as returned by the API. */
export interface Category {
  readonly id: number;
  readonly label: string;
  readonly short_label: string | null;
  readonly ignored: boolean;
  readonly last_update_timestamp: number;
}

/** Channel as returned by the API. */
export interface Channel {
  readonly id: number;
  readonly label: string;
  readonly short_label: string | null;
  readonly ignored: boolean;
  readonly last_update_timestamp: number;
}

/** Price range as returned by the API. */
export interface PriceRange {
  readonly id: number;
  readonly label: string;
  readonly short_label: string | null;
  readonly ignored: boolean;
  readonly last_update_timestamp: number;
}

/** Contract attached to an event or a series. */
export interface Contract {
  readonly type: TranslatedValue<"PRO" | "COP" | "PLO" | "COR" | "CES">;
  readonly partner?: { readonly id: number; readonly label: string } | null;
}

/** Event as returned by the API. */
export interface Event {
  readonly id: number;
  readonly series_id: number | null;
  readonly label: string;
  readonly datetime: string;
  readonly venue: Venue;
  readonly input_type: TranslatedValue<"DET" | "GLO">;
  readonly contract: Contract;
  readonly free: boolean;
  readonly creation_timestamp: number;
  readonly last_update_timestamp: number;
  readonly break_even?: number;
  readonly cancellation_date?: string;
  readonly costing_capacity?: number;
  readonly currency?: string;
  readonly general_sales_date?: string;
  readonly max_capacity?: number;
  readonly presales_date?: string;
  readonly sold_out_date?: string;
}

/** Series as returned by the API. */
export interface Series {
  readonly id: number;
  readonly type: TranslatedValue<"TOU" | "LGS">;
  readonly label: string;
  readonly first_date: string;
  readonly last_date: string;
  readonly creation_timestamp: number;
  readonly last_update_timestamp: number;
  readonly contract?: Contract;
  readonly costing_capacity?: number | null;
  readonly venue?: Venue;
}

/** Cost block of a promotion. */
export interface PromotionCost {
  readonly type: TranslatedValue<"PAY" | "ECH" | "GRA">;
  readonly currency?: string | null;
  readonly exchange?: string | null;
  readonly quantity?: number | null;
  readonly state?: TranslatedValue<"PRE" | "ENG" | "FAC" | "PAY"> | null;
  readonly unit_cost?: number | null;
  readonly valorized_quantity?: number | null;
  readonly valorized_unit_cost?: number | null;
}

/** Share of a promotion applied to one event or series. */
export interface PromotionShare {
  readonly event_id?: number | null;
  readonly series_id?: number | null;
  readonly quantity?: number | null;
  readonly unit_cost?: number | null;
  readonly valorized_quantity?: number | null;
  readonly valorized_unit_cost?: number | null;
}

/** Promotion as returned by the API. */
export interface Promotion {
  readonly id: number;
  readonly type: {
    readonly id: string;
    readonly label: string;
    readonly family: TranslatedValue;
  };
  readonly label: string;
  readonly supplier: { readonly id: number; readonly label: string } | null;
  readonly start_date: string | null;
  readonly end_date: string | null;
  readonly cost: PromotionCost;
  readonly comments: string | null;
  readonly applied_to: readonly PromotionShare[];
}

/** Ticket count as returned by the API. */
export interface TicketCount {
  readonly id: number;
  readonly date: string;
  readonly comment: string | null;
  readonly approved: boolean;
  readonly final: boolean;
  readonly sales: number;
  readonly currency?: string;
  readonly gross?: number;
  readonly reservations?: number;
}

/** Price-range line of a detailed ticket count. */
export interface DetailedTicketCountPriceRange {
  readonly id: number;
  readonly sales: number | null;
  readonly gross: number | null;
  readonly currency: string;
  readonly reservations?: number | null;
}

/** Category line of a detailed ticket count. */
export interface DetailedTicketCountCategory {
  readonly id: number;
  readonly event_price_ranges: readonly DetailedTicketCountPriceRange[];
}

/** Channel line of a detailed ticket count. */
export interface DetailedTicketCountChannel {
  readonly id: number;
  readonly event_categories: readonly DetailedTicketCountCategory[];
}

/** Detailed ticket count as returned by the API. */
export interface DetailedTicketCount {
  readonly id: number;
  readonly date: string;
  readonly comment: string | null;
  readonly approved: boolean;
  readonly final: boolean;
  readonly event_channels?: readonly DetailedTicketCountChannel[];
}

/** Category capacity line of an event capacity. */
export interface EventCapacityCategory {
  readonly id: number;
  readonly total_capacity: number;
  readonly kills: number | null;
  readonly comps: number | null;
  readonly holds: number | null;
  readonly sellable_capacity: number;
}

/** Event capacity as returned by the API. */
export interface EventCapacity {
  readonly id: number;
  readonly date: string;
  readonly event_categories?: readonly EventCapacityCategory[];
}

/** Event price range as returned by the API. */
export interface EventPriceRange {
  readonly id: number;
  readonly price_range: PriceRange;
  readonly base_price: number;
  readonly public_price: number | null;
  readonly currency: string;
  readonly ignored?: boolean;
}

/** Event category as returned by the API. */
export interface EventCategory {
  readonly id: number;
  readonly ignored: boolean;
  readonly category: Category;
  readonly event_price_ranges: readonly EventPriceRange[];
}

/** Event channel as returned by the API. */
export interface EventChannel {
  readonly id: number;
  readonly ignored: boolean;
  readonly channel: Channel;
}

const DEFAULT_BASE_URL = "https://demo.pims.io/api";
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PLACEHOLDER = /\{([^}]+)\}/g;
const META_KEYS: ReadonlySet<string> = new Set(["signal", "acceptLanguage"]);

/** Substitute `{name}` placeholders in a path template. */
export function fillPath(
  template: string,
  values: Readonly<Record<string, string | number>> = {}
): string {
  return template.replace(PLACEHOLDER, (_match: string, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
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

function basicAuth(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

/**
 * Typed client for the Pims API.
 *
 * @example
 * const client = new OrchidClient({ username, password });
 * const venues = await client.fetchAllVenues({ page_size: 50 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly options: ClientOptions;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.options = options;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build an absolute URL for a known endpoint path, guarding against SSRF. */
  buildUrl(template: string, params: RequestParams = {}): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const relative = fillPath(template.startsWith("/") ? template : `/${template}`, params.path);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(params.query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any operation of the manifest with typed parameters. */
  async request<T = unknown>(
    method: string,
    template: string,
    params: RequestParams = {}
  ): Promise<T> {
    const url = this.buildUrl(template, params);
    const language = params.acceptLanguage ?? this.options.acceptLanguage;
    const maxRetries = this.options.maxRetries ?? 2;
    const baseDelay = this.options.baseDelayMs ?? 50;
    let attempt = 0;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.options.timeoutMs ?? 15_000);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.options.headers ?? {})) {
          if (/[\r\n]/.test(value)) {
            throw new Error("Invalid CRLF sequence in header value");
          }
          headers.set(key, value);
        }
        if (this.options.username !== undefined) {
          headers.set(
            "Authorization",
            basicAuth(this.options.username, this.options.password ?? "")
          );
        }
        if (language !== undefined) {
          headers.set("Accept-Language", language);
        }
        headers.set("Accept", "application/hal+json, application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < maxRetries) {
          attempt += 1;
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : baseDelay * attempt
          );
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${template}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError || attempt >= maxRetries) {
          throw error;
        }
        attempt += 1;
        await sleep(baseDelay * attempt);
      } finally {
        clearTimeout(timer);
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /** Route one call: path placeholders from the template, everything else as query. */
  private call<T>(index: number, params: object = {}): Promise<T> {
    const endpoint = SDK_ENDPOINTS[index] as EndpointSpec;
    const names = [...endpoint.path.matchAll(PLACEHOLDER)].map((match) => match[1]);
    const path: Record<string, string | number> = {};
    const query: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(params)) {
      if (META_KEYS.has(key)) continue;
      if (names.includes(key)) {
        path[key] = value as string | number;
      } else {
        query[key] = value as QueryValue;
      }
    }
    const meta = params as { acceptLanguage?: AcceptLanguage; signal?: AbortSignal };
    return this.request<T>(endpoint.method, endpoint.path, {
      path,
      query,
      acceptLanguage: meta.acceptLanguage,
      signal: meta.signal,
    });
  }

  /** `GET /categories` — find all categories. */
  fetchAllCategories(params: CategoriesParams = {}): Promise<Category[]> {
    return this.call(0, params);
  }

  /** `GET /categories/{category_id}` — get one category by ID. */
  fetchOneCategory(
    params: { category_id: number } & Pick<ListParams, "acceptLanguage" | "signal">
  ): Promise<Category> {
    return this.call(1, params);
  }

  /** `GET /channels` — find all channels. */
  fetchAllChannels(params: ChannelsParams = {}): Promise<Channel[]> {
    return this.call(2, params);
  }

  /** `GET /channels/{channel_id}` — get one channel by ID. */
  fetchOneChannel(
    params: { channel_id: number } & Pick<ListParams, "acceptLanguage" | "signal">
  ): Promise<Channel> {
    return this.call(3, params);
  }

  /** `GET /events` — find all events. */
  fetchAllEvents(params: EventsParams = {}): Promise<Event[]> {
    return this.call(4, params);
  }

  /** `GET /events/{event_id}` — get one event by ID. */
  fetchOneEvent(
    params: { event_id: number } & Pick<ListParams, "acceptLanguage" | "signal">
  ): Promise<Event> {
    return this.call(5, params);
  }

  /** `GET /events/{event_id}/capacities` — find all capacities for one event. */
  fetchAllEventsCapacities(
    params: { event_id: number; show_ignored?: boolean; sort?: CapacitySort } & ListParams
  ): Promise<EventCapacity[]> {
    return this.call(6, params);
  }

  /** `GET /events/{event_id}/capacities/{capacity_id}` — get one capacity by ID. */
  fetchOneEventCapacity(params: {
    event_id: number;
    capacity_id: number;
    show_ignored?: boolean;
    signal?: AbortSignal;
  }): Promise<EventCapacity> {
    return this.call(7, params);
  }

  /** `GET /events/{event_id}/categories` — find all categories for one event. */
  fetchAllEventsCategories(
    params: { event_id: number; show_ignored?: boolean } & ListParams
  ): Promise<EventCategory[]> {
    return this.call(8, params);
  }

  /** `GET /events/{event_id}/categories/{category_id}` — get one event category. */
  fetchOneEventCategory(params: {
    event_id: number;
    category_id: number;
    show_ignored?: boolean;
    signal?: AbortSignal;
  }): Promise<EventCategory> {
    return this.call(9, params);
  }

  /** `GET /events/{event_id}/channels` — find all channels for one event. */
  fetchAllEventsChannels(
    params: { event_id: number; show_ignored?: boolean } & ListParams
  ): Promise<EventChannel[]> {
    return this.call(10, params);
  }

  /** `GET /events/{event_id}/channels/{channel_id}` — get one event channel. */
  fetchOneEventChannel(params: {
    event_id: number;
    channel_id: number;
    signal?: AbortSignal;
  }): Promise<EventChannel> {
    return this.call(11, params);
  }

  /** `GET /events/{event_id}/promotions` — find all promotions for one event. */
  fetchAllEventsPromotions(params: PromotionsParams & { event_id: number }): Promise<Promotion[]> {
    return this.call(12, params);
  }

  /** `GET /events/{event_id}/ticket-counts` — find all ticket counts for one event. */
  fetchAllTicketCounts(params: TicketCountsParams & { event_id: number }): Promise<TicketCount[]> {
    return this.call(13, params);
  }

  /** `GET /events/{event_id}/ticket-counts/detailed` — detailed ticket counts. */
  fetchAllDetailedTicketCounts(
    params: TicketCountsParams & { event_id: number }
  ): Promise<DetailedTicketCount[]> {
    return this.call(14, params);
  }

  /** `GET /events/{event_id}/ticket-counts/detailed/{ticket_count_id}`. */
  fetchOneDetailedTicketCount(params: {
    event_id: number;
    ticket_count_id: number;
    show_ignored?: boolean;
    signal?: AbortSignal;
  }): Promise<DetailedTicketCount> {
    return this.call(15, params);
  }

  /** `GET /events/{event_id}/ticket-counts/{ticket_count_id}`. */
  fetchOneTicketCount(params: {
    event_id: number;
    ticket_count_id: number;
    show_ignored?: boolean;
    signal?: AbortSignal;
  }): Promise<TicketCount> {
    return this.call(16, params);
  }

  /** `GET /price-ranges` — find all price ranges. */
  fetchAllPriceRanges(params: PriceRangesParams = {}): Promise<PriceRange[]> {
    return this.call(17, params);
  }

  /** `GET /price-ranges/{price_range_id}` — get one price range by ID. */
  fetchOnePriceRange(
    params: { price_range_id: number } & Pick<ListParams, "acceptLanguage" | "signal">
  ): Promise<PriceRange> {
    return this.call(18, params);
  }

  /** `GET /promotions` — find all promotions. */
  fetchAllPromotions(params: PromotionsParams = {}): Promise<Promotion[]> {
    return this.call(19, params);
  }

  /** `GET /promotions/{promotion_id}` — get one promotion by ID. */
  fetchOnePromotion(
    params: { promotion_id: number } & Pick<ListParams, "acceptLanguage" | "signal">
  ): Promise<Promotion> {
    return this.call(20, params);
  }

  /** `GET /series` — find all series. */
  fetchAllSeries(params: SeriesParams = {}): Promise<Series[]> {
    return this.call(21, params);
  }

  /** `GET /series/{series_id}` — get one series by ID. */
  fetchOneSeries(
    params: { series_id: number } & Pick<ListParams, "acceptLanguage" | "signal">
  ): Promise<Series> {
    return this.call(22, params);
  }

  /** `GET /series/{series_id}/events` — find all events for one series. */
  fetchAllSeriesEvents(params: EventsParams & { series_id: number }): Promise<Event[]> {
    return this.call(23, params);
  }

  /** `GET /series/{series_id}/promotions` — find all promotions for one series. */
  fetchAllSeriesPromotions(params: PromotionsParams & { series_id: number }): Promise<Promotion[]> {
    return this.call(24, params);
  }

  /** `GET /venues` — find all venues. */
  fetchAllVenues(params: VenuesParams = {}): Promise<Venue[]> {
    return this.call(25, params);
  }

  /** `GET /venues/{venue_id}` — get one venue by ID. */
  fetchOneVenue(
    params: { venue_id: number } & Pick<ListParams, "acceptLanguage" | "signal">
  ): Promise<Venue> {
    return this.call(26, params);
  }

  /** `GET /venues/{venue_id}/events` — find all events for one venue. */
  fetchAllVenuesEvents(params: EventsParams & { venue_id: number }): Promise<Event[]> {
    return this.call(27, params);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
