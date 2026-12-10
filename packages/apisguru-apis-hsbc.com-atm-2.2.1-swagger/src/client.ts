/**
 * Zero-dependency TypeScript SDK for the HSBC ATM Locator API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type AtmService =
  | "Balance"
  | "BillPayments"
  | "CashDeposits"
  | "CharityDonation"
  | "ChequeDeposits"
  | "CashWithdrawal"
  | "EnvelopeDeposit"
  | "FastCash"
  | "MobileBankingRegistration"
  | "MobilePaymentRegistration"
  | "MobilePhoneTopUp"
  | "OrderStatement"
  | "Other"
  | "PINActivation"
  | "PINChange"
  | "PINUnblock"
  | "MiniStatement";

export type AccessibilityType =
  | "AudioCashMachine"
  | "AutomaticDoors"
  | "ExternalRamp"
  | "InductionLoop"
  | "InternalRamp"
  | "LevelAccess"
  | "LowerLevelCounter"
  | "Other"
  | "WheelchairAccess";

export type LocationCategory =
  | "BranchExternal"
  | "BranchInternal"
  | "BranchLobby"
  | "Other"
  | "RetailerOutlet"
  | "RemoteUnit";

export interface CodeNameDescription {
  Code?: string;
  Description: string;
  Name: string;
}

export interface Branch {
  Identification?: string;
}

export interface Site {
  Identification?: string;
  Name?: string;
}

export interface GeographicCoordinates {
  Latitude: string;
  Longitude: string;
}

export interface GeoLocation {
  GeographicCoordinates: GeographicCoordinates;
}

export interface PostalAddress {
  AddressLine?: string[];
  BuildingNumber?: string;
  Country?: string;
  CountrySubDivision?: string[];
  GeoLocation?: GeoLocation;
  PostCode?: string;
  StreetName?: string;
  TownName?: string;
}

export interface AtmLocation {
  LocationCategory?: LocationCategory[];
  OtherLocationCategory?: CodeNameDescription[];
  PostalAddress: PostalAddress;
  Site?: Site;
}

export interface Atm {
  ATMServices?: AtmService[];
  Access24HoursIndicator?: boolean;
  Accessibility?: AccessibilityType[];
  Branch?: Branch;
  Identification: string;
  Location: AtmLocation;
  MinimumPossibleAmount?: string;
  Note?: string[];
  OtherATMServices?: CodeNameDescription[];
  OtherAccessibility?: CodeNameDescription[];
  SupportedCurrencies: string[];
  SupportedLanguages?: string[];
}

export interface Brand {
  ATM: Atm[];
  BrandName: string;
}

export interface AtmDefinition {
  Brand: Brand[];
}

export interface MetaDefinition {
  Agreement: string;
  LastUpdated: string;
  License: string;
  TermsOfUse: string;
  TotalResults: number;
}

export interface AtmDefinitionMeta {
  data: AtmDefinition[];
  meta: MetaDefinition;
}

export interface ErrorDefinition {
  description: string;
  status: string;
  title: string;
}

export type AtmResponse = AtmDefinitionMeta;

export interface GeoLocationParams {
  latitude: string;
  longitude: string;
  radius: number;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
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
  {
    method: "GET",
    path: "/open-banking/v2.2/atms",
    operationId: "get_atms",
  },
  {
    method: "GET",
    path: "/x-open-banking/v2.2/atms/country/{country}",
    operationId: "get_atms_by_country",
  },
  {
    method: "GET",
    path: "/x-open-banking/v2.2/atms/country/{country}/town/{town}",
    operationId: "get_atms_by_country_and_town",
  },
  {
    method: "GET",
    path: "/x-open-banking/v2.2/atms/geo-location/lat/{latitude}/long/{longitude}",
    operationId: "get_atms_by_geo_location",
  },
  {
    method: "GET",
    path: "/x-open-banking/v2.2/atms/postcode/{postcode}",
    operationId: "get_atms_by_postcode",
  },
];

export const DEFAULT_BASE_URL = "https://dikpeqbnwi3kx.cloudfront.net";

export const OPEN_BANKING_CONTENT_TYPE = "application/prs.openbanking.opendata.v2.2+json";

const COORDINATE_PATTERN = /^-?\d{1,3}(\.\d+)?$/;

export function encodePathSegment(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} must be a non-empty string`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error(`${name} must not contain CRLF sequences`);
  }
  return encodeURIComponent(value);
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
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

function assertCoordinate(name: string, value: string, min: number, max: number): void {
  if (typeof value !== "string" || !COORDINATE_PATTERN.test(value)) {
    throw new Error(`${name} must be a decimal degree string`);
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    throw new Error(`${name} must be between ${min} and ${max}`);
  }
}

function assertRadius(radius: number): void {
  if (!Number.isInteger(radius) || radius < 1 || radius > 10) {
    throw new Error("radius must be an integer between 1 and 10");
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class AtmLocatorClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = { Accept: OPEN_BANKING_CONTENT_TYPE, ...(options.headers ?? {}) };
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string, query: Record<string, string | undefined>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await delay(retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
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
    throw new ApiError("Request failed after retries", 0, undefined);
  }

  /** Returns every ATM HSBC operates (GET /open-banking/v2.2/atms). */
  async getAtms(): Promise<AtmResponse> {
    return this.request<AtmResponse>("GET", "/open-banking/v2.2/atms", {});
  }

  /** Returns every ATM in the given ISO country code (GET /x-open-banking/v2.2/atms/country/{country}). */
  async getAtmsByCountry(country: string): Promise<AtmResponse> {
    const segment = encodePathSegment("country", country);
    return this.request<AtmResponse>("GET", `/x-open-banking/v2.2/atms/country/${segment}`, {});
  }

  /** Returns every ATM in the given town of a country (GET /x-open-banking/v2.2/atms/country/{country}/town/{town}). */
  async getAtmsByCountryAndTown(country: string, town: string): Promise<AtmResponse> {
    const countrySegment = encodePathSegment("country", country);
    const townSegment = encodePathSegment("town", town);
    return this.request<AtmResponse>(
      "GET",
      `/x-open-banking/v2.2/atms/country/${countrySegment}/town/${townSegment}`,
      {}
    );
  }

  /** Returns every ATM within a radius in miles of a coordinate (GET /x-open-banking/v2.2/atms/geo-location/lat/{latitude}/long/{longitude}). */
  async getAtmsByGeoLocation(params: GeoLocationParams): Promise<AtmResponse> {
    assertCoordinate("latitude", params.latitude, -90, 90);
    assertCoordinate("longitude", params.longitude, -180, 180);
    assertRadius(params.radius);
    const latSegment = encodePathSegment("latitude", params.latitude);
    const longSegment = encodePathSegment("longitude", params.longitude);
    return this.request<AtmResponse>(
      "GET",
      `/x-open-banking/v2.2/atms/geo-location/lat/${latSegment}/long/${longSegment}`,
      { radius: String(params.radius) }
    );
  }

  /** Returns every ATM within 5 miles of a postcode (GET /x-open-banking/v2.2/atms/postcode/{postcode}). */
  async getAtmsByPostcode(postcode: string): Promise<AtmResponse> {
    const segment = encodePathSegment("postcode", postcode);
    return this.request<AtmResponse>("GET", `/x-open-banking/v2.2/atms/postcode/${segment}`, {});
  }
}

export function createClient(options: ClientOptions = {}): AtmLocatorClient {
  return new AtmLocatorClient(options);
}
