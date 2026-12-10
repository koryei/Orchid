/**
 * Zero-dependency TypeScript SDK for the Ticketmaster Commerce API v2
 * (`apisguru-apis-ticketmaster.com-commerce-v2-swagger`).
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
  { method: "GET", path: "/commerce/v2/events/{eventId}/offers", operationId: "getEventOffers" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Hypermedia link value. */
export interface HrefLinkValue {
  readonly href?: string;
}

/** Self-referential link container. */
export interface SimpleLinks {
  readonly self?: HrefLinkValue;
}

/** Generic link container. */
export interface Links {
  readonly self?: HrefLinkValue;
}

/** Reference to another response object. */
export interface ResponseObjectRef {
  readonly id?: string;
  readonly type?: string;
}

/** List of references with links. */
export interface ResponseObjectRefList {
  readonly _links?: Links;
  readonly data?: readonly ResponseObjectRef[];
}

/** List of references with simple links. */
export interface ResponseObjectRefListSimpleLinks {
  readonly _links?: SimpleLinks;
  readonly data?: readonly ResponseObjectRef[];
}

/** Purchase limits for an offer or an offering response. */
export interface Limit {
  readonly min?: number;
  readonly max?: number;
  readonly multiples?: number;
  readonly sellableQty?: string;
  readonly maxAccessibleSeats?: number;
  readonly maxCompanionSeatsPerAccessibleSeat?: number;
}

/** Descriptive details shown alongside an offer. */
export interface OfferDetails {
  readonly link?: string;
  readonly linkText?: string;
  readonly text?: string;
}

/** Fee component of an offer price. */
export interface OfferPriceFee {
  readonly label?: string;
  readonly type?: string;
  readonly value?: string;
}

/** Tax component of an offer price. */
export interface OfferPriceTax {
  readonly label?: string;
  readonly type?: string;
  readonly value?: string;
}

/** Price of a single offer. */
export interface OfferPrice {
  readonly priceZone?: string;
  readonly total?: string;
  readonly value?: string;
  readonly fees?: readonly OfferPriceFee[];
  readonly taxes?: readonly OfferPriceTax[];
}

/** Relationships of an offer. */
export interface OfferRelationships {
  readonly areas?: ResponseObjectRefList;
  readonly offerSets?: ResponseObjectRefList;
  readonly passwords?: ResponseObjectRefList;
  readonly priceZones?: ResponseObjectRefList;
  readonly products?: ResponseObjectRefList;
}

/** Attributes of an offer. */
export interface OfferAttributes {
  readonly currency?: string;
  readonly description?: string;
  readonly end?: string;
  readonly start?: string;
  readonly limit?: Limit;
  readonly name?: string;
  readonly offerDetails?: OfferDetails;
  readonly offerType?: string;
  readonly prices?: readonly OfferPrice[];
  readonly rank?: number;
}

/** A purchasable offer. */
export interface Offer {
  readonly _links?: SimpleLinks;
  readonly attributes?: OfferAttributes;
  readonly id?: string;
  readonly relationships?: OfferRelationships;
  readonly type?: string;
}

/** Attributes of an offered price. */
export interface OfferedPriceAttributes {
  readonly currency?: string;
  readonly value?: string;
}

/** Relationships of an offered price. */
export interface OfferedPriceRelationships {
  readonly areas?: ResponseObjectRefList;
  readonly offers?: ResponseObjectRefListSimpleLinks;
  readonly priceZones?: ResponseObjectRefListSimpleLinks;
}

/** A resolved price attached to an offering response. */
export interface OfferedPrice {
  readonly _links?: SimpleLinks;
  readonly attributes?: OfferedPriceAttributes;
  readonly id?: string;
  readonly relationships?: OfferedPriceRelationships;
  readonly type?: string;
}

/** List of offered prices. */
export interface ResponseObjectListOfferedPriceSimpleLinks {
  readonly _links?: SimpleLinks;
  readonly data?: readonly OfferedPrice[];
}

/** Area attributes. */
export interface AreaAttributes {
  readonly areaType?: "LEVEL" | "SECTION" | "AREA";
  readonly description?: string;
  readonly name?: string;
  readonly rank?: number;
}

/** Relationships of an area. */
export interface AreaRelationships {
  readonly areas?: ResponseObjectRefList;
  readonly offers?: ResponseObjectRefList;
  readonly priceZones?: ResponseObjectRefList;
}

/** A seating area. */
export interface Area {
  readonly _links?: SimpleLinks;
  readonly attributes?: AreaAttributes;
  readonly id?: string;
  readonly relationships?: AreaRelationships;
  readonly type?: string;
}

/** Attributes of an attribute reference. */
export interface AttributeRefAttributes {
  readonly description?: string;
}

/** An attribute reference. */
export interface AttributeRef {
  readonly _links?: SimpleLinks;
  readonly attributes?: AttributeRefAttributes;
  readonly id?: string;
  readonly type?: string;
}

/** A hold reference. */
export interface HoldRef {
  readonly _links?: SimpleLinks;
  readonly id?: string;
  readonly type?: string;
}

/** A prompt required to unlock a password protected offer. */
export interface Prompt {
  readonly id?: string;
  readonly text?: string;
}

/** Attributes of a password. */
export interface PasswordAttributes {
  readonly end?: string;
  readonly start?: string;
  readonly exclusive?: boolean;
  readonly link?: string;
  readonly linkLabel?: string;
  readonly name?: string;
  readonly prompts?: readonly Prompt[];
  readonly text?: string;
  readonly textLabel?: string;
  readonly type?: string;
}

/** Metadata carried by a password. */
export interface PasswordMetadata {
  readonly offerIds?: readonly string[];
}

/** Relationships of a password. */
export interface PasswordRelationships {
  readonly offers?: ResponseObjectRefListSimpleLinks;
}

/** A password guarding protected offers. */
export interface Password {
  readonly _links?: SimpleLinks;
  readonly attributes?: PasswordAttributes;
  readonly id?: string;
  readonly metadata?: PasswordMetadata;
  readonly relationships?: PasswordRelationships;
  readonly type?: string;
}

/** Attributes of a price zone. */
export interface PriceZoneAttributes {
  readonly currency?: string;
  readonly name?: string;
}

/** Relationships of a price zone. */
export interface PriceZoneRelationships {
  readonly areas?: ResponseObjectRefList;
  readonly offers?: ResponseObjectRefList;
}

/** A price zone grouping offers and areas. */
export interface PriceZone {
  readonly _links?: SimpleLinks;
  readonly attributes?: PriceZoneAttributes;
  readonly id?: string;
  readonly relationships?: PriceZoneRelationships;
  readonly type?: string;
}

/** List of areas. */
export interface ResponseObjectListAreaSimpleLinks {
  readonly _links?: SimpleLinks;
  readonly data?: readonly Area[];
}

/** List of attribute references. */
export interface ResponseObjectListAttributeRefSimpleLinks {
  readonly _links?: SimpleLinks;
  readonly data?: readonly AttributeRef[];
}

/** List of hold references. */
export interface ResponseObjectListHoldRefSimpleLinks {
  readonly _links?: SimpleLinks;
  readonly data?: readonly HoldRef[];
}

/** List of passwords. */
export interface ResponseObjectListPasswordSimpleLinks {
  readonly _links?: SimpleLinks;
  readonly data?: readonly Password[];
}

/** List of price zones. */
export interface ResponseObjectListPriceZoneSimpleLinks {
  readonly _links?: SimpleLinks;
  readonly data?: readonly PriceZone[];
}

/** Embedded related resources of an offering response. */
export interface OfferingResponseEmbeddedData {
  readonly areas?: ResponseObjectListAreaSimpleLinks;
  readonly attributesRefs?: ResponseObjectListAttributeRefSimpleLinks;
  readonly holds?: ResponseObjectListHoldRefSimpleLinks;
  readonly passwords?: ResponseObjectListPasswordSimpleLinks;
  readonly priceZones?: ResponseObjectListPriceZoneSimpleLinks;
}

/** Source of an event mapping. */
export interface Source {
  readonly id?: string;
  readonly name?: string;
}

/** Mapping between the requested event and the upstream event. */
export interface EventMappingView {
  readonly id?: string;
  readonly source?: Source;
  readonly type?: string;
}

/** Metadata of an offering response. */
export interface OfferingResponseMetadata {
  readonly accessibleSeatingEnabled?: boolean;
  readonly eventMapping?: EventMappingView;
}

/** Response returned by `GET /commerce/v2/events/{eventId}/offers`. */
export interface OfferingResponse {
  readonly _embedded?: OfferingResponseEmbeddedData;
  readonly debug?: readonly string[];
  readonly limits?: Limit;
  readonly metadata?: OfferingResponseMetadata;
  readonly offers?: readonly Offer[];
  readonly prices?: ResponseObjectListOfferedPriceSimpleLinks;
}

/** Parameters accepted by {@link OrchidClient.getEventOffers}. */
export interface EventOffersParams {
  /** Event identifier substituted into the request path. */
  eventId: string;
  /** Query-string access token (`access_token`). */
  accessToken?: string;
  /** Query-string API key (`api-key`). */
  apiKey?: string;
  /** Header `X-SSL-CERT-UID` (API key for external API developer). */
  sslCertUid?: string;
  /** Header `X-TM-ACCESS-TOKEN` (access token). */
  accessTokenHeader?: string;
  /** Display id of a protected offer to un-hide, sent as a JSON string body. */
  displayId?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://www.ticketmaster.com`. */
  baseUrl?: string;
  /** Optional API key sent as the `api-key` query parameter. */
  apiKey?: string;
  /** Optional access token sent as the `access_token` query parameter. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://www.ticketmaster.com";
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

/**
 * Typed client for the Ticketmaster Commerce API v2.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const offering = await client.getEventOffers({ eventId: "1F0001" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiKey: string | undefined;
  readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    if (path.includes("..") || path.includes("\\")) {
      throw new Error("Path traversal rejected");
    }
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

  /**
   * `GET /commerce/v2/events/{eventId}/offers` — returns the offers, prices and
   * embedded resources available for one event.
   */
  async getEventOffers(
    params: EventOffersParams,
    options: RequestOptions = {}
  ): Promise<OfferingResponse> {
    if (!params.eventId) {
      throw new Error("eventId is required");
    }
    const path = `/commerce/v2/events/${encodeURIComponent(params.eventId)}/offers`;
    const headers: Record<string, string> = {};
    if (params.sslCertUid !== undefined) {
      headers["X-SSL-CERT-UID"] = params.sslCertUid;
    }
    if (params.accessTokenHeader !== undefined) {
      headers["X-TM-ACCESS-TOKEN"] = params.accessTokenHeader;
    }
    const body = params.displayId === undefined ? undefined : JSON.stringify(params.displayId);
    return this.request<OfferingResponse>(
      "GET",
      path,
      {
        access_token: params.accessToken ?? this.accessToken,
        "api-key": params.apiKey ?? this.apiKey,
      },
      { body, headers, signal: options.signal }
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    extra: { body?: string; headers: Record<string, string>; signal?: AbortSignal }
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      extra.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(extra.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (extra.body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (extra.body !== undefined) {
          init.body = extra.body;
        }
        const response = await this.fetchFn(url, init);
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
        extra.signal?.removeEventListener("abort", forwardAbort);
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
