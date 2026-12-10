/**
 * Zero-dependency TypeScript SDK for the Lufthansa Partner API (1.0).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-lufthansa.com-partner-1.0-openapi.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link LufthansaClient}. */
export interface LufthansaClientOptions {
  /** API root, defaults to `https://api.lufthansa.com/v1`. */
  baseUrl?: string;
  /** Static OAuth bearer token. */
  token?: string;
  /** OAuth client id, used to mint a token when no static token is supplied. */
  clientId?: string;
  /** OAuth client secret, paired with {@link LufthansaClientOptions.clientId}. */
  clientSecret?: string;
  /** OAuth token endpoint, defaults to `<baseUrl>/partners/oauth/token`. */
  tokenUrl?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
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
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class LufthansaApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "LufthansaApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://api.lufthansa.com/v1";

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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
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
  if (err instanceof LufthansaApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Accept header values understood by the Partner API. */
export type AcceptHeader = "application/json" | "application/xml";

// ---- operation parameter shapes ------------------------------------------

export interface BaggageTripAndContactParams {
  /** Bag tag number, PNR, boarding card or FQTV ID. */
  searchID: string;
  /** `application/json` or `application/xml`. */
  accept: AcceptHeader;
}

export interface AllFaresParams {
  catalogues: string;
  origin: string;
  destination: string;
  travelDate: string;
  returnDate?: string;
  cabinClass?: string;
  travelers?: string;
  fareFamily?: string;
  trackingid?: string;
  accept?: AcceptHeader;
}

export interface BestFaresParams {
  catalogues: string;
  origin: string;
  destination: string;
  travelDate: string;
  tripDuration: string;
  range: "byday" | "bymonth";
  accept: AcceptHeader;
  cabinClass?: string;
  country?: string;
  trackingid?: string;
  fareFamily?: string;
}

export interface DeepLinkParams {
  catalogues: string;
  trackingid: string;
  country: string;
  lang: string;
  accept: AcceptHeader;
  origin?: string;
  originName?: string;
  destination?: string;
  destinationName?: string;
  travelDate?: string;
  returnDate?: string;
  cabinClass?: string;
  outboundSegments?: string;
  returnSegments?: string;
  travelers?: string;
  fare?: string;
  netFare?: string;
  fareCurrency?: string;
  partnerid?: string;
  encryptionKey?: string;
}

export interface DeepLinkFfpParams {
  catalogues: string;
  origin: string;
  destination: string;
  travelDate: string;
  trackingid: string;
  country: string;
  lang: string;
  accept: AcceptHeader;
  returnDate?: string;
  cabinClass?: string;
  travelers?: string;
  partnerid?: string;
  encryptionKey?: string;
}

export interface DeepLinkItcoParams extends DeepLinkFfpParams {
  outboundSegments: string;
  fare: string;
  fareCurrency: string;
  returnSegments?: string;
  netFare?: string;
}

export interface FaresParams {
  catalogues: string;
  segments: string;
  carriers: string;
  accept: AcceptHeader;
  travelers?: string;
  fareTypes?: string;
}

export interface LowestFaresParams {
  catalogues: string;
  origin: string;
  destination: string;
  travelDate: string;
  accept: AcceptHeader;
  returnDate?: string;
  cabinClass?: string;
  travelers?: string;
  fareFamily?: string;
  country?: string;
}

export interface FaresSubscriptionsParams {
  origin: string;
  destination: string;
  cabinClass: string;
  tripDuration: string;
  email: string;
  lang: string;
  accept: AcceptHeader;
  country?: string;
  trackingid?: string;
}

export interface OndRouteParams {
  origin: string;
  destination: string;
  accept: AcceptHeader;
  catalogues?: string;
  limit?: string;
  offset?: string;
}

export interface OndStatusParams {
  accept: AcceptHeader;
  catalogues?: string;
  newRoutes?: string;
  oldRoutes?: string;
}

export interface TopOndParams {
  accept: AcceptHeader;
  catalogues?: string;
  origin?: string;
}

export interface OrdersParams {
  orderID: string;
  name: string;
  accept: AcceptHeader;
}

export interface AutoCheckInParams {
  ticketnumber: string;
  emailAddress: string;
  accept: AcceptHeader;
}

export interface PriceOffersParams {
  origin: string;
  destination: string;
  departureDate: string;
  returnDate: string;
  service?: string;
}

export interface SeatDetailsParams {
  aircraftCode: string;
  cabinCode: string;
  accept: AcceptHeader;
  lang?: string;
}

/** Typed client for the Lufthansa Partner API. */
export class LufthansaClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly clientId?: string;
  private readonly clientSecret?: string;
  private readonly tokenUrl: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private cachedToken?: { value: string; expiresAt: number };

  constructor(options: LufthansaClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.clientId = options.clientId;
    this.clientSecret = options.clientSecret;
    this.tokenUrl = options.tokenUrl ?? `${this.baseUrl.replace(/\/+$/, "")}/partners/oauth/token`;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof LufthansaApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  /** Resolves the bearer token, minting and caching one via OAuth if needed. */
  private async resolveToken(): Promise<string | undefined> {
    if (this.getToken) {
      return this.getToken();
    }
    if (this.token) {
      return this.token;
    }
    if (!this.clientId || !this.clientSecret) {
      return undefined;
    }
    if (this.cachedToken && this.cachedToken.expiresAt > Date.now()) {
      return this.cachedToken.value;
    }
    const response = await this.fetchFn(this.tokenUrl, {
      method: "POST",
      headers: new Headers({
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      }),
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: this.clientId,
        client_secret: this.clientSecret,
      }).toString(),
    });
    const text = await response.text();
    const parsed = parseBody(text);
    if (!response.ok) {
      throw new LufthansaApiError(`OAuth token request failed with ${response.status}`, response.status, parsed);
    }
    const payload = (parsed ?? {}) as { access_token?: unknown; expires_in?: unknown };
    const value = typeof payload.access_token === "string" ? payload.access_token : "";
    if (value.length === 0) {
      throw new LufthansaApiError("OAuth token response did not include access_token", response.status, parsed);
    }
    const ttlSeconds = typeof payload.expires_in === "number" ? payload.expires_in : 1800;
    this.cachedToken = { value, expiresAt: Date.now() + Math.max(ttlSeconds - 30, 0) * 1000 };
    return value;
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
    const bearer = await this.resolveToken();
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (opts.body instanceof FormData || typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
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
      const error = new LufthansaApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- baggage ------------------------------------------------------------

  /** `GET /baggage/baggagetripandcontact/{searchID}` - Baggage Trip and Contact. */
  baggageTripAndContact(params: BaggageTripAndContactParams): Promise<unknown> {
    return this.request<unknown>("GET", "/baggage/baggagetripandcontact/{searchID}", {
      pathParams: { searchID: params.searchID },
      headers: { Accept: params.accept },
    });
  }

  // ---- offers / fares -----------------------------------------------------

  /** `GET /offers/fares/allfares` - All Fares. */
  allFares(params: AllFaresParams): Promise<unknown> {
    return this.request<unknown>("GET", "/offers/fares/allfares", {
      query: {
        catalogues: params.catalogues,
        origin: params.origin,
        destination: params.destination,
        "travel-date": params.travelDate,
        "return-date": params.returnDate,
        "cabin-class": params.cabinClass,
        travelers: params.travelers,
        "fare-family": params.fareFamily,
        trackingid: params.trackingid,
      },
      headers: params.accept ? { Accept: params.accept } : undefined,
    });
  }

  /** `GET /offers/fares/bestfares` - Best Fares. */
  bestFares(params: BestFaresParams): Promise<unknown> {
    return this.request<unknown>("GET", "/offers/fares/bestfares", {
      query: {
        catalogues: params.catalogues,
        origin: params.origin,
        destination: params.destination,
        "travel-date": params.travelDate,
        "trip-duration": params.tripDuration,
        range: params.range,
        "cabin-class": params.cabinClass,
        country: params.country,
        trackingid: params.trackingid,
        "fare-family": params.fareFamily,
      },
      headers: { Accept: params.accept },
    });
  }

  /** `GET /offers/fares/deeplink` - Deep Links. */
  deepLink(params: DeepLinkParams): Promise<unknown> {
    return this.request<unknown>("GET", "/offers/fares/deeplink", {
      query: {
        catalogues: params.catalogues,
        trackingid: params.trackingid,
        country: params.country,
        lang: params.lang,
        origin: params.origin,
        "origin-name": params.originName,
        destination: params.destination,
        "destination-name": params.destinationName,
        "travel-date": params.travelDate,
        "return-date": params.returnDate,
        "cabin-class": params.cabinClass,
        "outbound-segments": params.outboundSegments,
        "return-segments": params.returnSegments,
        travelers: params.travelers,
        fare: params.fare,
        "net-fare": params.netFare,
        "fare-currency": params.fareCurrency,
        partnerid: params.partnerid,
        "encryption-key": params.encryptionKey,
      },
      headers: { Accept: params.accept },
    });
  }

  /** `GET /offers/fares/deeplink/ffp` - LH Deep Links - FFP. */
  deepLinkFfp(params: DeepLinkFfpParams): Promise<unknown> {
    return this.request<unknown>("GET", "/offers/fares/deeplink/ffp", {
      query: {
        catalogues: params.catalogues,
        origin: params.origin,
        destination: params.destination,
        "travel-date": params.travelDate,
        trackingid: params.trackingid,
        country: params.country,
        lang: params.lang,
        "return-date": params.returnDate,
        "cabin-class": params.cabinClass,
        travelers: params.travelers,
        partnerid: params.partnerid,
        "encryption-key": params.encryptionKey,
      },
      headers: { Accept: params.accept },
    });
  }

  /** `GET /offers/fares/deeplink/itco` - LH Deep Links - ITCO. */
  deepLinkItco(params: DeepLinkItcoParams): Promise<unknown> {
    return this.request<unknown>("GET", "/offers/fares/deeplink/itco", {
      query: {
        catalogues: params.catalogues,
        origin: params.origin,
        destination: params.destination,
        "travel-date": params.travelDate,
        "outbound-segments": params.outboundSegments,
        fare: params.fare,
        "fare-currency": params.fareCurrency,
        trackingid: params.trackingid,
        country: params.country,
        lang: params.lang,
        "return-date": params.returnDate,
        "cabin-class": params.cabinClass,
        "return-segments": params.returnSegments,
        travelers: params.travelers,
        "net-fare": params.netFare,
        partnerid: params.partnerid,
        "encryption-key": params.encryptionKey,
      },
      headers: { Accept: params.accept },
    });
  }

  /** `GET /offers/fares/fares` - Fares. */
  fares(params: FaresParams): Promise<unknown> {
    return this.request<unknown>("GET", "/offers/fares/fares", {
      query: {
        catalogues: params.catalogues,
        segments: params.segments,
        carriers: params.carriers,
        travelers: params.travelers,
        "fare-types": params.fareTypes,
      },
      headers: { Accept: params.accept },
    });
  }

  /** `GET /offers/fares/lowestfares` - Lowest Fares. */
  lowestFares(params: LowestFaresParams): Promise<unknown> {
    return this.request<unknown>("GET", "/offers/fares/lowestfares", {
      query: {
        catalogues: params.catalogues,
        origin: params.origin,
        destination: params.destination,
        "travel-date": params.travelDate,
        "return-date": params.returnDate,
        "cabin-class": params.cabinClass,
        travelers: params.travelers,
        "fare-family": params.fareFamily,
        country: params.country,
      },
      headers: { Accept: params.accept },
    });
  }

  /** `GET /offers/fares/subscriptions` - Fares Subscriptions. */
  faresSubscriptions(params: FaresSubscriptionsParams): Promise<unknown> {
    return this.request<unknown>("GET", "/offers/fares/subscriptions", {
      query: {
        origin: params.origin,
        destination: params.destination,
        "cabin-class": params.cabinClass,
        "trip-duration": params.tripDuration,
        email: params.email,
        lang: params.lang,
        country: params.country,
        trackingid: params.trackingid,
      },
      headers: { Accept: params.accept },
    });
  }

  // ---- offers / OND -------------------------------------------------------

  /** `GET /offers/ond/route/{origin}/{destination}` - OND Route. */
  ondRoute(params: OndRouteParams): Promise<unknown> {
    return this.request<unknown>("GET", "/offers/ond/route/{origin}/{destination}", {
      pathParams: { origin: params.origin, destination: params.destination },
      query: { catalogues: params.catalogues, limit: params.limit, offset: params.offset },
      headers: { Accept: params.accept },
    });
  }

  /** `GET /offers/ond/status` - OND Status. */
  ondStatus(params: OndStatusParams): Promise<unknown> {
    return this.request<unknown>("GET", "/offers/ond/status", {
      query: { catalogues: params.catalogues, "new-routes": params.newRoutes, "old-routes": params.oldRoutes },
      headers: { Accept: params.accept },
    });
  }

  /** `GET /offers/ond/top` - Top OND. */
  topOnd(params: TopOndParams): Promise<unknown> {
    return this.request<unknown>("GET", "/offers/ond/top", {
      query: { catalogues: params.catalogues, origin: params.origin },
      headers: { Accept: params.accept },
    });
  }

  // ---- orders -------------------------------------------------------------

  /** `GET /orders/orders/{orderID}/{name}` - Orders. */
  orders(params: OrdersParams): Promise<unknown> {
    return this.request<unknown>("GET", "/orders/orders/{orderID}/{name}", {
      pathParams: { orderID: params.orderID, name: params.name },
      headers: { Accept: params.accept },
    });
  }

  // ---- preflight ----------------------------------------------------------

  /** `PUT /preflight/autocheckin/{ticketnumber}` - Auto Check-In. */
  autoCheckIn(params: AutoCheckInParams): Promise<unknown> {
    return this.request<unknown>("PUT", "/preflight/autocheckin/{ticketnumber}", {
      pathParams: { ticketnumber: params.ticketnumber },
      query: { emailAddress: params.emailAddress },
      headers: { Accept: params.accept },
    });
  }

  // ---- promotions ---------------------------------------------------------

  /** `GET /promotions/priceoffers/flights/ond/{origin}/{destination}` - Price Offers. */
  priceOffers(params: PriceOffersParams): Promise<unknown> {
    return this.request<unknown>("GET", "/promotions/priceoffers/flights/ond/{origin}/{destination}", {
      pathParams: { origin: params.origin, destination: params.destination },
      query: {
        departureDate: params.departureDate,
        returnDate: params.returnDate,
        service: params.service,
      },
    });
  }

  // ---- references ---------------------------------------------------------

  /** `GET /references/seatdetails/{aircraftCode}/{cabinCode}` - Seat Details. */
  seatDetails(params: SeatDetailsParams): Promise<unknown> {
    return this.request<unknown>("GET", "/references/seatdetails/{aircraftCode}/{cabinCode}", {
      pathParams: { aircraftCode: params.aircraftCode, cabinCode: params.cabinCode },
      query: { lang: params.lang },
      headers: { Accept: params.accept },
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/baggage/baggagetripandcontact/{searchID}", operationId: "baggageTripAndContact" },
  { method: "GET", path: "/offers/fares/allfares", operationId: "allFares" },
  { method: "GET", path: "/offers/fares/bestfares", operationId: "bestFares" },
  { method: "GET", path: "/offers/fares/deeplink", operationId: "deepLink" },
  { method: "GET", path: "/offers/fares/deeplink/ffp", operationId: "deepLinkFfp" },
  { method: "GET", path: "/offers/fares/deeplink/itco", operationId: "deepLinkItco" },
  { method: "GET", path: "/offers/fares/fares", operationId: "fares" },
  { method: "GET", path: "/offers/fares/lowestfares", operationId: "lowestFares" },
  { method: "GET", path: "/offers/fares/subscriptions", operationId: "faresSubscriptions" },
  { method: "GET", path: "/offers/ond/route/{origin}/{destination}", operationId: "ondRoute" },
  { method: "GET", path: "/offers/ond/status", operationId: "ondStatus" },
  { method: "GET", path: "/offers/ond/top", operationId: "topOnd" },
  { method: "GET", path: "/orders/orders/{orderID}/{name}", operationId: "orders" },
  { method: "PUT", path: "/preflight/autocheckin/{ticketnumber}", operationId: "autoCheckIn" },
  { method: "GET", path: "/promotions/priceoffers/flights/ond/{origin}/{destination}", operationId: "priceOffers" },
  { method: "GET", path: "/references/seatdetails/{aircraftCode}/{cabinCode}", operationId: "seatDetails" },
];
