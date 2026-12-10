/**
 * Zero-dependency TypeScript SDK for the HSBC Branch Locator API
 * (`apisguru-apis-hsbc.com-branches-2.2.1-swagger`).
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
  { method: "GET", path: "/open-banking/v2.2/branches", operationId: "getAllBranches" },
  {
    method: "GET",
    path: "/x-open-banking/v2.2/branches/country/{country}",
    operationId: "getBranchesByCountry",
  },
  {
    method: "GET",
    path: "/x-open-banking/v2.2/branches/country/{country}/town/{town}",
    operationId: "getBranchesByCountryAndTown",
  },
  {
    method: "GET",
    path: "/x-open-banking/v2.2/branches/geo-location/lat/{latitude}/long/{longitude}",
    operationId: "getBranchesByGeoLocation",
  },
  {
    method: "GET",
    path: "/x-open-banking/v2.2/branches/postcode/{postcode}",
    operationId: "getBranchesByPostcode",
  },
  {
    method: "GET",
    path: "/x-open-banking/v2.2/branches/sortcode/{sortcode}",
    operationId: "getBranchesBySortCode",
  },
];

/** Response media type mandated by the Open Banking standard. */
export const OPEN_BANKING_MEDIA_TYPE = "application/prs.openbanking.opendata.v2.2+json";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Branch type codeset. */
export type BranchType = "Mobile" | "Physical";

/** Day of the week for standard availability. */
export type DayName = "Friday" | "Monday" | "Saturday" | "Sunday" | "Thursday" | "Tuesday" | "Wednesday";

/** Opening and closing times for one availability window. */
export interface OpeningHours {
  readonly OpeningTime: string;
  readonly ClosingTime: string;
}

/** Working-day information. */
export interface Day {
  readonly Name: DayName;
  readonly Notes?: string;
  readonly OpeningHours: readonly OpeningHours[];
}

/** Standard hours of availability. */
export interface StandardAvailability {
  readonly Day: readonly Day[];
}

/** Non-standard hours of availability (holidays and special periods). */
export interface NonStandardAvailability {
  readonly Name: string;
  readonly Notes?: string;
  readonly StartDate?: string;
  readonly EndDate?: string;
  readonly Day?: readonly Day[];
}

/** Availability of a branch. */
export interface Availability {
  readonly StandardAvailability: StandardAvailability;
  readonly NonStandardAvailability?: NonStandardAvailability;
}

/** Geographic coordinates of a branch. */
export interface GeographicCoordinates {
  readonly Latitude: string;
  readonly Longitude: string;
}

/** Geographic location of a branch. */
export interface GeoLocation {
  readonly GeographicCoordinates: GeographicCoordinates;
}

/** Postal address of a branch. */
export interface PostalAddress {
  readonly PostCode: string;
  readonly AddressLine?: readonly string[];
  readonly BuildingNumber?: string;
  readonly Country?: string;
  readonly CountrySubDivision?: readonly string[];
  readonly GeoLocation?: GeoLocation;
  readonly StreetName?: string;
  readonly TownName?: string;
}

/** Contact information entry. */
export interface ContactInfo {
  readonly ContactType: string;
  readonly ContactContent: string;
  readonly ContactDescription?: string;
  readonly OtherContactType?: {
    readonly Code?: string;
    readonly Description: string;
    readonly Name: string;
  };
}

/** A branch of the organisation. */
export interface Branch {
  readonly Identification: string;
  readonly SequenceNumber: string;
  readonly Type: BranchType;
  readonly CustomerSegment: readonly string[];
  readonly PostalAddress: PostalAddress;
  readonly Name?: string;
  readonly Note?: string;
  readonly Photo?: string;
  readonly Accessibility?: readonly string[];
  readonly Availability?: Availability;
  readonly ContactInfo?: readonly ContactInfo[];
  readonly ServiceAndFacility?: readonly string[];
  readonly SortCode?: readonly string[];
  readonly OtherAccessibility?: readonly { readonly Code?: string; readonly Description: string; readonly Name: string }[];
  readonly OtherCustomerSegment?: readonly { readonly Code?: string; readonly Description: string; readonly Name: string }[];
  readonly OtherServiceAndFacility?: readonly { readonly Code?: string; readonly Description: string; readonly Name: string }[];
}

/** A brand owned by the organisation. */
export interface Brand {
  readonly BrandName: string;
  readonly Branch: readonly Branch[];
}

/** Environment of a branch. */
export interface BranchDefinition {
  readonly Brand: readonly Brand[];
}

/** Metadata attached to every Open Banking response. */
export interface MetaDefinition {
  readonly Agreement: string;
  readonly LastUpdated: string;
  readonly License: string;
  readonly TermsOfUse: string;
  readonly TotalResults: number;
}

/** Standard Open Banking envelope returned by every branch endpoint. */
export interface BranchDefinitionMeta {
  readonly meta: MetaDefinition;
  readonly data: readonly BranchDefinition[];
}

/** Standard Open Banking error envelope. */
export interface ErrorDefinition {
  readonly status: string;
  readonly title: string;
  readonly description: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://dikpeqbnwi3kx.cloudfront.net";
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

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the HSBC Branch Locator API.
 *
 * @example
 * const client = new OrchidClient();
 * const branches = await client.getBranchesByPostcode("SW1A1AA");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    if (url.pathname.includes("..")) {
      throw new Error("Path traversal blocked");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /open-banking/v2.2/branches` — every branch in the United Kingdom. */
  async getAllBranches(options: RequestOptions = {}): Promise<BranchDefinitionMeta> {
    return this.request<BranchDefinitionMeta>("GET", "/open-banking/v2.2/branches", {}, options);
  }

  /** `GET /x-open-banking/v2.2/branches/country/{country}` — branches in a country. */
  async getBranchesByCountry(country: string, options: RequestOptions = {}): Promise<BranchDefinitionMeta> {
    const path = fillPath("/x-open-banking/v2.2/branches/country/{country}", { country });
    return this.request<BranchDefinitionMeta>("GET", path, {}, options);
  }

  /** `GET /x-open-banking/v2.2/branches/country/{country}/town/{town}` — branches in a town. */
  async getBranchesByCountryAndTown(
    country: string,
    town: string,
    options: RequestOptions = {}
  ): Promise<BranchDefinitionMeta> {
    const path = fillPath("/x-open-banking/v2.2/branches/country/{country}/town/{town}", { country, town });
    return this.request<BranchDefinitionMeta>("GET", path, {}, options);
  }

  /**
   * `GET /x-open-banking/v2.2/branches/geo-location/lat/{latitude}/long/{longitude}` —
   * branches within `radius` miles (1 to 10) of a coordinate.
   */
  async getBranchesByGeoLocation(
    latitude: string | number,
    longitude: string | number,
    radius: number,
    options: RequestOptions = {}
  ): Promise<BranchDefinitionMeta> {
    const path = fillPath("/x-open-banking/v2.2/branches/geo-location/lat/{latitude}/long/{longitude}", {
      latitude,
      longitude,
    });
    return this.request<BranchDefinitionMeta>("GET", path, { radius }, options);
  }

  /** `GET /x-open-banking/v2.2/branches/postcode/{postcode}` — branches near a postcode. */
  async getBranchesByPostcode(postcode: string, options: RequestOptions = {}): Promise<BranchDefinitionMeta> {
    const path = fillPath("/x-open-banking/v2.2/branches/postcode/{postcode}", { postcode });
    return this.request<BranchDefinitionMeta>("GET", path, {}, options);
  }

  /** `GET /x-open-banking/v2.2/branches/sortcode/{sortcode}` — the branch for a sort code. */
  async getBranchesBySortCode(sortcode: string, options: RequestOptions = {}): Promise<BranchDefinitionMeta> {
    const path = fillPath("/x-open-banking/v2.2/branches/sortcode/{sortcode}", { sortcode });
    return this.request<BranchDefinitionMeta>("GET", path, {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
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
        headers.set("Accept", OPEN_BANKING_MEDIA_TYPE);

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
