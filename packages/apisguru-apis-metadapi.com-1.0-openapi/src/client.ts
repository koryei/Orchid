/**
 * Zero-dependency TypeScript SDK for the Metadapi Zip Code Data API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ApiLinks {
  first?: string;
  last?: string;
  next?: string;
  prev?: string;
  self: string;
}

export interface ListMeta {
  count: number;
  limit: number;
  offset: number;
}

export interface CountMeta {
  count: number;
}

export interface ApiErrorEntry {
  detail: string;
  status: string;
  title: string;
}

export interface ApiErrorBody {
  errors: ApiErrorEntry[];
}

export interface MessageBody {
  message: string;
  statusCode: number;
}

export interface DistanceData {
  zipCode1: string;
  zipCode2: string;
  distanceKm: number;
  distanceMi: number;
}

export interface DistanceResponse {
  links: { self: string };
  data: DistanceData;
}

export interface County {
  countyFipsCode: string;
  uspsCountyName: string;
  titleCaseCountyName: string;
}

export interface MsaState {
  stateCode: string;
  stateFipsCode: string;
  stateName: string;
  counties?: County[];
}

export interface MsaGroup {
  msaCode: string;
  msaName: string;
  states: MsaState[];
}

export interface MsaGroupListResponse {
  links: ApiLinks;
  meta: ListMeta;
  data: MsaGroup[];
}

export interface MsaGroupResponse {
  links: { self: string };
  meta: CountMeta;
  data: MsaGroup;
}

export interface RadiusEntry {
  zipCode: string;
  latitude: number;
  longitude: number;
  zipCodeUrl: string;
  distanceKm: number;
  distanceMi: number;
}

export interface RadiusResponse {
  links: { self: string };
  meta: CountMeta;
  data: RadiusEntry[];
}

export interface CityAlias {
  titleCaseCityName: string;
  uspsCityAbbr: string | null;
  uspsCityKey: string;
  uspsCityMailingInd: boolean;
  uspsCityName: string;
  uspsMainCityInd: boolean;
}

export interface ZipCodeStatistic {
  year: number;
  totalPopulation: number;
  malePopulation: number;
  femalePopulation: number;
}

export interface ZipCode {
  zipCode: string;
  uspsMainCityKey: string;
  uspsMainCityName: string;
  titleCaseCityName: string;
  zipClassificationCode: string | null;
  zipClassificationDesc: string;
  uspsFacilityCode: string;
  uspsFacilityName: string;
  uspsCityMailingInd: boolean;
  uspsDeliveryCode: string;
  uspsDeliveryDesc: string;
  uspsCarrierRouteSortCode: string;
  uspsCarrierRouteRateSortDesc: string;
  uniqueZipNameInd: boolean;
  uspsFinanceNumber: string;
  stateCode: string;
  stateName: string;
  stateFipsCode: string;
  stateAbbr: string;
  countyFipsCode: string;
  uspsCountyName: string;
  titleCaseCountyName: string;
  landAreaMi2: number | null;
  waterAreaMi2: number | null;
  landAreaKm2: number | null;
  waterAreaKm2: number | null;
  divisionCode: string;
  divisionName: string;
  regionCode: string;
  regionName: string;
  msaCode: string;
  msaName: string;
  latitude?: number | null;
  longitude?: number | null;
  cityAliases: CityAlias[];
  zipCodeStatistics: ZipCodeStatistic[] | null;
}

export interface ZipCodeListResponse {
  links: ApiLinks;
  meta: ListMeta;
  data: ZipCode[];
}

export interface ZipCodeResponse {
  links: ApiLinks;
  data: ZipCode;
}

export interface DistanceParams {
  zipCode1: string;
  zipCode2: string;
}

export interface MsaGroupsParams {
  limit: number;
  offset: number;
  stateCode?: string;
}

export interface RadiusParams {
  zipCode: string;
  radius: number;
  uom: "mi" | "km";
}

export interface ZipCodesParams {
  offset?: number;
  limit?: number;
  zipcode?: string;
  uspsMainCityKey?: string;
  zipClassificationCode?: string;
  uspsFacilityCode?: string;
  uspsDeliveryCode?: string;
  uspsCarrierRouteSortCode?: string;
  uniqueZipNameInd?: boolean;
  uspsFinanceNumber?: string;
  stateCode?: string;
  stateFipsCode?: string;
  countyFipsCode?: string;
  divisionCode?: string;
  regionCode?: string;
  msaCode?: string;
}

export type QueryValue = string | number | boolean | undefined;

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  subscriptionKey?: string;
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
  { method: "GET", path: "/zipc/v1", operationId: "get-zipc-v1" },
  { method: "GET", path: "/zipc/v1/distance", operationId: "get-distance" },
  { method: "GET", path: "/zipc/v1/msagroups", operationId: "get-msagroups" },
  { method: "GET", path: "/zipc/v1/msagroups/{msaCode}", operationId: "get-msagroups-msacode" },
  { method: "GET", path: "/zipc/v1/radius", operationId: "get-radius" },
  { method: "GET", path: "/zipc/v1/zipcodes", operationId: "get-zipcodes" },
  { method: "GET", path: "/zipc/v1/zipcodes/{zipcode}", operationId: "get-zipcode" },
];

const DEFAULT_BASE_URL = "https://global.metadapi.com";
const SUBSCRIPTION_HEADER = "Ocp-Apim-Subscription-Key";

function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue>): string {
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
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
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

function encodePathSegment(value: string): string {
  if (!value) {
    throw new Error("Path parameter is required");
  }
  return encodeURIComponent(value);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ZipCodeClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly subscriptionKey: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.subscriptionKey = options.subscriptionKey;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string, query: Record<string, QueryValue>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.subscriptionKey) {
        headers.set(SUBSCRIPTION_HEADER, sanitizeHeaderValue(this.subscriptionKey));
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
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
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

  /** Validate a license key (GET /zipc/v1). Returns void on 204. */
  async validateLicenseKey(): Promise<void> {
    await this.request<undefined>("GET", "/zipc/v1", {});
  }

  /** Distance between two zip codes (GET /zipc/v1/distance). */
  async getDistance(params: DistanceParams): Promise<DistanceResponse> {
    return this.request<DistanceResponse>("GET", "/zipc/v1/distance", {
      zipCode1: params.zipCode1,
      zipCode2: params.zipCode2,
    });
  }

  /** List all MSA groups (GET /zipc/v1/msagroups). */
  async listMsaGroups(params: MsaGroupsParams): Promise<MsaGroupListResponse> {
    return this.request<MsaGroupListResponse>("GET", "/zipc/v1/msagroups", {
      limit: params.limit,
      offset: params.offset,
      stateCode: params.stateCode,
    });
  }

  /** Single MSA group details (GET /zipc/v1/msagroups/{msaCode}). */
  async getMsaGroup(msaCode: string): Promise<MsaGroupResponse> {
    return this.request<MsaGroupResponse>("GET", `/zipc/v1/msagroups/${encodePathSegment(msaCode)}`, {});
  }

  /** Zip codes within a radius (GET /zipc/v1/radius). */
  async getRadius(params: RadiusParams): Promise<RadiusResponse> {
    return this.request<RadiusResponse>("GET", "/zipc/v1/radius", {
      zipCode: params.zipCode,
      radius: params.radius,
      uom: params.uom,
    });
  }

  /** List zip codes with filters (GET /zipc/v1/zipcodes). */
  async listZipCodes(params: ZipCodesParams = {}): Promise<ZipCodeListResponse> {
    return this.request<ZipCodeListResponse>("GET", "/zipc/v1/zipcodes", {
      offset: params.offset,
      limit: params.limit,
      zipcode: params.zipcode,
      uspsMainCityKey: params.uspsMainCityKey,
      zipClassificationCode: params.zipClassificationCode,
      uspsFacilityCode: params.uspsFacilityCode,
      uspsDeliveryCode: params.uspsDeliveryCode,
      uspsCarrierRouteSortCode: params.uspsCarrierRouteSortCode,
      uniqueZipNameInd: params.uniqueZipNameInd,
      uspsFinanceNumber: params.uspsFinanceNumber,
      stateCode: params.stateCode,
      stateFipsCode: params.stateFipsCode,
      countyFipsCode: params.countyFipsCode,
      divisionCode: params.divisionCode,
      regionCode: params.regionCode,
      msaCode: params.msaCode,
    });
  }

  /** Zip code details (GET /zipc/v1/zipcodes/{zipcode}). */
  async getZipCode(zipcode: string): Promise<ZipCodeResponse> {
    return this.request<ZipCodeResponse>("GET", `/zipc/v1/zipcodes/${encodePathSegment(zipcode)}`, {});
  }
}

export function createClient(options: ClientOptions = {}): ZipCodeClient {
  return new ZipCodeClient(options);
}
