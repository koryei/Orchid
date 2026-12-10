/**
 * Zero-dependency TypeScript SDK for the Wyjyt geo calculate API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface GeoConvertRequest {
  coordinates?: string;
  format?: string;
  system?: string;
}

export interface GeoConvertResponse {
  coordinates?: string;
}

export interface GeoDistanceRequest {
  coordinate1?: string;
  coordinate2?: string;
  useEllipse?: boolean;
}

export interface GeoDistanceResponse {
  bearing?: number;
  meters?: number;
}

export interface GeoFenceRequest {
  checkCoordinates?: string[];
  fenceCoordinates?: string[];
}

export interface GeoFenceResponse {
  distances?: number[];
  insides?: boolean[];
}

export interface GeoSkyRequest {
  coordinate?: string;
  date?: string;
}

export interface MoonIllum {
  angle?: number;
  fraction?: number;
  phase?: number;
  phaseName?: string;
  phaseNameEnum?: number;
}

export interface LunarEclipseDetails {
  date?: string;
  hasEclipseData?: boolean;
  midEclipse?: string;
  partialEclispeBegin?: string;
  partialEclispeEnd?: string;
  penumbralEclipseBegin?: string;
  penumbralEclispeEnd?: string;
  totalEclipseBegin?: string;
  totalEclipseEnd?: string;
  type?: number;
}

export interface SolarEclipseDetails {
  aorTDuration?: string;
  aorTEclipseBegin?: string;
  aorTEclipseEnd?: string;
  date?: string;
  hasEclipseData?: boolean;
  maximumEclipse?: string;
  partialEclispeBegin?: string;
  partialEclispeEnd?: string;
  type?: number;
}

export interface GeoEventDto {
  fall?: string;
  lastApogee?: string;
  lastPerigee?: string;
  nextApogee?: string;
  nextPerigee?: string;
  spring?: string;
  summer?: string;
  winter?: string;
  zodiacSign?: string;
}

export interface GeoMoonDto {
  altitude?: number;
  azimuth?: number;
  bearing?: number;
  declination?: number;
  distance?: number;
  illumination?: MoonIllum;
  isUp?: boolean;
  lastEclipse?: LunarEclipseDetails;
  name?: string;
  nextEclipse?: LunarEclipseDetails;
  rightAscension?: number;
  rise?: string;
  set?: string;
  sign?: string;
}

export interface GeoSunDto {
  altitude?: number;
  azimuth?: number;
  dawn?: string;
  declination?: number;
  dusk?: string;
  isUp?: boolean;
  lastEclipse?: SolarEclipseDetails;
  nextEclipse?: SolarEclipseDetails;
  noon?: string;
  rightAscension?: number;
  rise?: string;
  set?: string;
}

export interface GeoSkyResponse {
  event?: GeoEventDto;
  moon?: GeoMoonDto;
  sun?: GeoSunDto;
}

export interface WyjytErrorResponse {
  reason?: string;
  success?: boolean;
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
  { method: "POST", path: "/Convert", operationId: "Convert" },
  { method: "POST", path: "/Distance", operationId: "Distance" },
  { method: "POST", path: "/Fence", operationId: "Fence" },
  { method: "POST", path: "/Sky", operationId: "Sky" },
];

const DEFAULT_BASE_URL = "https://wyjyt-geo-calculate.azurewebsites.net/api";

function buildUrl(baseUrl: string, path: string): string {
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

export class GeoCalculateClient {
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

  private async request<T>(method: string, path: string, body: unknown): Promise<T> {
    const url = buildUrl(this.baseUrl, path);
    const payload = JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ "Content-Type": "application/json" });
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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

  /** Convert the list of geo coordinates to a standard format (POST /Convert). */
  async convert(params: GeoConvertRequest): Promise<GeoConvertResponse> {
    return this.request<GeoConvertResponse>("POST", "/Convert", params);
  }

  /** Calculate the distance between two geo coordinates (POST /Distance). */
  async distance(params: GeoDistanceRequest): Promise<GeoDistanceResponse> {
    return this.request<GeoDistanceResponse>("POST", "/Distance", params);
  }

  /** Check if a list of coordinates are inside of a fence of coordinates (POST /Fence). */
  async fence(params: GeoFenceRequest): Promise<GeoFenceResponse> {
    return this.request<GeoFenceResponse>("POST", "/Fence", params);
  }

  /** Calculate sun, moon, eclipse and sky information (POST /Sky). */
  async sky(params: GeoSkyRequest): Promise<GeoSkyResponse> {
    return this.request<GeoSkyResponse>("POST", "/Sky", params);
  }
}

export function createClient(options: ClientOptions = {}): GeoCalculateClient {
  return new GeoCalculateClient(options);
}
