/**
 * Zero-dependency TypeScript SDK for the BigDataCloud IP Geolocation API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface LocalityInfo {
  administrative?: ReadonlyArray<LocalityAdministrativeEntry>;
  informative?: ReadonlyArray<LocalityInformativeEntry>;
}

export interface LocalityAdministrativeEntry {
  adminLevel?: number;
  description?: string;
  geonameId?: number;
  isoCode?: string;
  isoName?: string;
  name?: string;
  order?: number;
  wikidataId?: string;
}

export interface LocalityInformativeEntry {
  description?: string;
  geonameId?: number;
  isoCode?: string;
  name?: string;
  order?: number;
  wikidataId?: string;
}

export interface ConfidenceCoordinate {
  latitude: number;
  longitude: number;
}

export interface ConfidenceArea {
  radiusKm?: number;
  coordinates?: ReadonlyArray<ConfidenceCoordinate>;
}

export interface HazardReport {
  isHostingAsn?: boolean;
  isKnownAbuser?: boolean;
  isProxy?: boolean;
  isTor?: boolean;
  isTorExit?: boolean;
  threatLevel?: string;
}

export interface IpGeolocationFull {
  ip?: string;
  network?: string;
  city?: string;
  locality?: string;
  subdivision?: string;
  country?: string;
  countryCode?: string;
  continent?: string;
  continentCode?: string;
  postalCode?: string;
  latitude?: number;
  longitude?: number;
  asn?: string;
  asName?: string;
  asOrganization?: string;
  isEU?: boolean;
  isAnycast?: boolean;
  localityLanguageRequested?: string;
  localityLanguageUsed?: string;
  confidence?: number;
  hazardReport?: HazardReport;
  localityInfo?: LocalityInfo;
}

export interface IpGeolocationConfidence {
  ip?: string;
  network?: string;
  city?: string;
  country?: string;
  countryCode?: string;
  latitude?: number;
  longitude?: number;
  confidence?: number;
  confidenceArea?: ConfidenceArea;
  localityLanguageRequested?: string;
  localityLanguageUsed?: string;
  localityInfo?: LocalityInfo;
}

export interface CommonLookupParams {
  key?: string;
  ip?: string;
  localityLanguage?: string;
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
    path: "/data/ip-geolocation-full",
    operationId: "ipGeolocationWithConfidenceAreaAndHazardReportApi",
  },
  {
    method: "GET",
    path: "/data/ip-geolocation-with-confidence",
    operationId: "ipGeolocationWithConfidenceAreaApi",
  },
];

const DEFAULT_BASE_URL = "https://api.bigdatacloud.net";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class IpGeolocationClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string, query: Record<string, string | undefined>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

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

  /** Full geolocation report with confidence area and hazard report (GET /data/ip-geolocation-full). */
  async ipGeolocationFull(params: CommonLookupParams = {}): Promise<IpGeolocationFull> {
    return this.request<IpGeolocationFull>("GET", "/data/ip-geolocation-full", {
      ip: params.ip,
      localityLanguage: params.localityLanguage,
      key: params.key,
    });
  }

  /** Geolocation confidence area only (GET /data/ip-geolocation-with-confidence). */
  async ipGeolocationWithConfidence(params: CommonLookupParams = {}): Promise<IpGeolocationConfidence> {
    return this.request<IpGeolocationConfidence>("GET", "/data/ip-geolocation-with-confidence", {
      ip: params.ip,
      localityLanguage: params.localityLanguage,
      key: params.key,
    });
  }
}

export function createClient(options: ClientOptions = {}): IpGeolocationClient {
  return new IpGeolocationClient(options);
}
