/**
 * Zero-dependency TypeScript SDK for the Gisgraphy webservices
 * (`apisguru-apis-gisgraphy.com-4.0.0-swagger`).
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
  { method: "GET", path: "/addressparser/parse", operationId: "addressparsing" },
  { method: "GET", path: "/fulltext/search", operationId: "fulltxtsearch" },
  { method: "GET", path: "/geocoding/geocode", operationId: "geocode" },
  { method: "GET", path: "/geoloc/search", operationId: "geoloc" },
  { method: "GET", path: "/reversegeocoding/reversegeocode", operationId: "reversegeocode" },
  { method: "GET", path: "/street/find", operationId: "streetsearch" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Output formats supported by the Gisgraphy webservices. */
export type OutputFormat = "XML" | "JSON" | "PHP" | "RUBY" | "PYTHON" | "YAML" | "ATOM" | "GEORSS";

/** Output verbosity of the fulltext engine. */
export type OutputStyle = "SHORT" | "MEDIUM" | "LONG" | "FULL";

/** Query parameters shared by every paginated webservice. */
export interface CommonParams {
  format?: OutputFormat;
  from?: number;
  to?: number;
  callback?: string;
  indent?: boolean;
}

/** One parsed address component. */
export interface Address {
  readonly [key: string]: string | number | boolean | readonly string[] | undefined;
}

/** Envelope returned by the address parser and geocoder endpoints. */
export interface AddressResultsDto {
  readonly QTime?: number;
  readonly message?: string;
  readonly numFound?: number;
  readonly parsedAddress?: Address;
  readonly result?: readonly Address[];
}

/** A feature (place, street, POI) with its distance to the query point. */
export interface GisFeatureDistance {
  readonly [key: string]: string | number | boolean | readonly string[] | undefined;
}

/** Envelope returned by the geolocalisation endpoint. */
export interface GeolocResultsDto {
  readonly QTime?: number;
  readonly error?: string;
  readonly numFound?: number;
  readonly result?: readonly GisFeatureDistance[];
}

/** One fulltext search hit. */
export interface SolrResponseDto {
  readonly [key: string]: string | number | boolean | readonly string[] | undefined;
}

/** Envelope returned by the fulltext search endpoint. */
export interface FulltextResultsDto {
  readonly QTime?: number;
  readonly maxScore?: number;
  readonly message?: string;
  readonly numFound?: number;
  readonly result?: readonly SolrResponseDto[];
  readonly resultsSize?: number;
}

/** One street hit with its distance to the query point. */
export interface StreetDistance {
  readonly [key: string]: string | number | boolean | undefined;
}

/** Envelope returned by the street search endpoint. */
export interface StreetSearchResultsDto {
  readonly QTime?: number;
  readonly error?: string;
  readonly numFound?: number;
  readonly result?: readonly StreetDistance[];
}

/** Parameters accepted by {@link OrchidClient.addressParsing}. */
export interface AddressParseParams extends CommonParams {
  address: string;
  country?: string;
  standardize?: boolean;
  geocode?: boolean;
}

/** Parameters accepted by {@link OrchidClient.fulltextSearch}. */
export interface FulltextSearchParams extends CommonParams {
  q: string;
  allwordsrequired: boolean;
  spellchecking?: string;
  lat?: number;
  lng?: number;
  radius?: number;
  suggest?: boolean;
  style?: OutputStyle;
  country?: string;
  lang?: string;
}

/** Parameters accepted by {@link OrchidClient.geocode}. */
export interface GeocodeParams extends CommonParams {
  address: string;
  country?: string;
  postal?: string;
}

/** Parameters accepted by {@link OrchidClient.geoloc}. */
export interface GeolocParams extends CommonParams {
  lat: number;
  lng: number;
  radius?: number;
  distance?: boolean;
  placetype?: string;
}

/** Parameters accepted by {@link OrchidClient.reverseGeocode}. */
export interface ReverseGeocodeParams extends CommonParams {
  lat: number;
  lng: number;
}

/** Parameters accepted by {@link OrchidClient.streetSearch}. */
export interface StreetSearchParams extends CommonParams {
  lat: number;
  lng: number;
  radius?: number;
  oneway?: boolean;
  distance?: boolean;
  streettype?: string;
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

const DEFAULT_BASE_URL = "https://free.gisgraphy.com";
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
      return text;
    }
    return text;
  }
}

function toQuery(params: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

function requireParam(name: string, value: unknown): void {
  if (value === undefined || value === null || value === "") {
    throw new Error(`Missing required parameter: ${name}`);
  }
}

/**
 * Typed client for the Gisgraphy webservices.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.GISGRAPHY_KEY });
 * const parsed = await client.addressParsing({ address: "10 rue de la Paix, Paris" });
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined) {
      url.searchParams.set("api_key", this.apiKey);
    }
    return url;
  }

  /** `GET /addressparser/parse` — split a raw address into several parts. */
  async addressParsing(params: AddressParseParams, options: RequestOptions = {}): Promise<AddressResultsDto> {
    requireParam("address", params.address);
    return this.request<AddressResultsDto>(
      "GET",
      "/addressparser/parse",
      toQuery({
        address: params.address,
        country: params.country,
        format: params.format,
        callback: params.callback,
        indent: params.indent,
        standardize: params.standardize,
        geocode: params.geocode,
      }),
      options
    );
  }

  /** `GET /fulltext/search` — search for places by text around a GPS point. */
  async fulltextSearch(params: FulltextSearchParams, options: RequestOptions = {}): Promise<FulltextResultsDto> {
    requireParam("q", params.q);
    requireParam("allwordsrequired", params.allwordsrequired);
    return this.request<FulltextResultsDto>(
      "GET",
      "/fulltext/search",
      toQuery({
        q: params.q,
        allwordsrequired: params.allwordsrequired,
        spellchecking: params.spellchecking,
        lat: params.lat,
        lng: params.lng,
        radius: params.radius,
        suggest: params.suggest,
        style: params.style,
        country: params.country,
        lang: params.lang,
        format: params.format,
        from: params.from,
        to: params.to,
        callback: params.callback,
        indent: params.indent,
      }),
      options
    );
  }

  /** `GET /geocoding/geocode` — geocode an address. */
  async geocode(params: GeocodeParams, options: RequestOptions = {}): Promise<AddressResultsDto> {
    requireParam("address", params.address);
    return this.request<AddressResultsDto>(
      "GET",
      "/geocoding/geocode",
      toQuery({
        address: params.address,
        country: params.country,
        postal: params.postal,
        format: params.format,
        from: params.from,
        to: params.to,
        callback: params.callback,
        indent: params.indent,
      }),
      options
    );
  }

  /** `GET /geoloc/search` — search features around a GPS position. */
  async geoloc(params: GeolocParams, options: RequestOptions = {}): Promise<GeolocResultsDto> {
    requireParam("lat", params.lat);
    requireParam("lng", params.lng);
    return this.request<GeolocResultsDto>(
      "GET",
      "/geoloc/search",
      toQuery({
        lat: params.lat,
        lng: params.lng,
        radius: params.radius,
        distance: params.distance,
        placetype: params.placetype,
        format: params.format,
        from: params.from,
        to: params.to,
        callback: params.callback,
        indent: params.indent,
      }),
      options
    );
  }

  /** `GET /reversegeocoding/reversegeocode` — reverse geocode an address. */
  async reverseGeocode(
    params: ReverseGeocodeParams,
    options: RequestOptions = {}
  ): Promise<AddressResultsDto> {
    requireParam("lat", params.lat);
    requireParam("lng", params.lng);
    return this.request<AddressResultsDto>(
      "GET",
      "/reversegeocoding/reversegeocode",
      toQuery({
        lat: params.lat,
        lng: params.lng,
        format: params.format,
        from: params.from,
        to: params.to,
        callback: params.callback,
        indent: params.indent,
      }),
      options
    );
  }

  /** `GET /street/find` — search streets by GPS position. */
  async streetSearch(
    params: StreetSearchParams,
    options: RequestOptions = {}
  ): Promise<StreetSearchResultsDto> {
    requireParam("lat", params.lat);
    requireParam("lng", params.lng);
    return this.request<StreetSearchResultsDto>(
      "GET",
      "/street/find",
      toQuery({
        lat: params.lat,
        lng: params.lng,
        radius: params.radius,
        oneway: params.oneway,
        distance: params.distance,
        streettype: params.streettype,
        format: params.format,
        from: params.from,
        to: params.to,
        callback: params.callback,
        indent: params.indent,
      }),
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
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
