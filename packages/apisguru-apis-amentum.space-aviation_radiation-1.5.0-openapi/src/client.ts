/**
 * Zero-dependency TypeScript SDK for the Amentum Aviation Radiation API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type Cari7Particle =
  | "total"
  | "neutron"
  | "photon"
  | "e-"
  | "e+"
  | "mu-"
  | "mu+"
  | "proton"
  | "pi-"
  | "pi+"
  | "deuteron"
  | "triton"
  | "helion"
  | "alpha"
  | "Li"
  | "Be"
  | "B"
  | "C"
  | "N"
  | "O"
  | "F"
  | "Ne"
  | "Na"
  | "Mg"
  | "Al"
  | "Si"
  | "P"
  | "S"
  | "Cl"
  | "Ar"
  | "K"
  | "Ca"
  | "Sc"
  | "Ti"
  | "V"
  | "Cr"
  | "Mn"
  | "Fe";

export type ParmaParticle = "total" | "e-" | "e+" | "mu+" | "mu-" | "gamma" | "neutron" | "proton" | "alpha";

export interface DoseRate {
  units?: string;
  value?: number;
}

export interface DoseResponse {
  "dose rate"?: DoseRate;
}

export interface SpectrumAxis {
  data?: number[];
  units?: string;
}

export interface IntensityResponse {
  energies?: SpectrumAxis;
  intensities?: SpectrumAxis;
}

export interface RouteDose {
  date?: string;
  destination?: string;
  origin?: string;
  units?: string;
  value?: number;
}

export interface RouteDoseResponse {
  dose?: RouteDose;
}

export interface PointQuery {
  altitude: number;
  latitude: number;
  longitude: number;
  year: number;
  month: number;
  day: number;
  utc: number;
  particle: Cari7Particle;
}

export interface ParmaQuery {
  altitude?: number;
  atmosphericDepth?: number;
  latitude: number;
  longitude: number;
  year: number;
  month: number;
  day: number;
  particle: ParmaParticle;
}

export interface ParmaIntensityQuery extends ParmaQuery {
  angle: number;
}

export interface RouteQuery {
  origin: string;
  destination: string;
  altitude?: number;
  duration?: number;
  initialAltitude?: number;
  cruisingAltitudes?: number[];
  climbTimes?: number[];
  cruisingTimes?: number[];
  descentTime?: number;
  finalAltitude?: number;
  year: number;
  month: number;
  day: number;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiKey?: string;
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
  { method: "GET", path: "/cari7/ambient_dose", operationId: "app.api_cari7.endpoints.CARI7.ambient_dose" },
  { method: "GET", path: "/cari7/effective_dose", operationId: "app.api_cari7.endpoints.CARI7.effective_dose" },
  { method: "GET", path: "/parma/ambient_dose", operationId: "app.api_parma.endpoints.PARMA.ambient_dose" },
  {
    method: "GET",
    path: "/parma/differential_intensity",
    operationId: "app.api_parma.endpoints.PARMA.differential_intensity",
  },
  { method: "GET", path: "/parma/effective_dose", operationId: "app.api_parma.endpoints.PARMA.effective_dose" },
  { method: "GET", path: "/route/ambient_dose", operationId: "app.api_icaro.endpoints.ICARO.ambient_dose" },
  { method: "GET", path: "/route/effective_dose", operationId: "app.api_icaro.endpoints.ICARO.effective_dose" },
];

const DEFAULT_BASE_URL = "https://avrad.amentum.io";

type QueryValue = string | number | boolean | ReadonlyArray<string | number> | undefined;

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, String(item));
      }
    } else {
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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class AviationRadiationClient {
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
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(path: string, query: Record<string, QueryValue>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("accept", "application/json");
      if (this.apiKey) {
        headers.set("API-Key", sanitizeHeaderValue(this.apiKey));
      }
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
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

  /** CARI7 ambient dose equivalent rate at a point (GET /cari7/ambient_dose). */
  async cari7AmbientDose(params: PointQuery): Promise<DoseResponse> {
    return this.request<DoseResponse>("/cari7/ambient_dose", {
      altitude: params.altitude,
      latitude: params.latitude,
      longitude: params.longitude,
      year: params.year,
      month: params.month,
      day: params.day,
      utc: params.utc,
      particle: params.particle,
    });
  }

  /** CARI7 effective dose rate at a point (GET /cari7/effective_dose). */
  async cari7EffectiveDose(params: PointQuery): Promise<DoseResponse> {
    return this.request<DoseResponse>("/cari7/effective_dose", {
      altitude: params.altitude,
      latitude: params.latitude,
      longitude: params.longitude,
      year: params.year,
      month: params.month,
      day: params.day,
      utc: params.utc,
      particle: params.particle,
    });
  }

  /** PARMA ambient dose equivalent rate at a point (GET /parma/ambient_dose). */
  async parmaAmbientDose(params: ParmaQuery): Promise<DoseResponse> {
    return this.request<DoseResponse>("/parma/ambient_dose", this.parmaParams(params));
  }

  /** PARMA effective dose rate at a point (GET /parma/effective_dose). */
  async parmaEffectiveDose(params: ParmaQuery): Promise<DoseResponse> {
    return this.request<DoseResponse>("/parma/effective_dose", this.parmaParams(params));
  }

  /** PARMA energy differential intensity at a zenith angle (GET /parma/differential_intensity). */
  async parmaDifferentialIntensity(params: ParmaIntensityQuery): Promise<IntensityResponse> {
    return this.request<IntensityResponse>("/parma/differential_intensity", {
      ...this.parmaParams(params),
      angle: params.angle,
    });
  }

  /** Ambient equivalent dose along a great circle route (GET /route/ambient_dose). */
  async routeAmbientDose(params: RouteQuery): Promise<RouteDoseResponse> {
    return this.request<RouteDoseResponse>("/route/ambient_dose", this.routeParams(params));
  }

  /** Total effective dose along a great circle route (GET /route/effective_dose). */
  async routeEffectiveDose(params: RouteQuery): Promise<RouteDoseResponse> {
    return this.request<RouteDoseResponse>("/route/effective_dose", this.routeParams(params));
  }

  private parmaParams(params: ParmaQuery): Record<string, QueryValue> {
    return {
      altitude: params.altitude,
      atmospheric_depth: params.atmosphericDepth,
      latitude: params.latitude,
      longitude: params.longitude,
      year: params.year,
      month: params.month,
      day: params.day,
      particle: params.particle,
    };
  }

  private routeParams(params: RouteQuery): Record<string, QueryValue> {
    return {
      origin: params.origin,
      destination: params.destination,
      altitude: params.altitude,
      duration: params.duration,
      initial_altitude: params.initialAltitude,
      cruising_altitudes: params.cruisingAltitudes,
      climb_times: params.climbTimes,
      cruising_times: params.cruisingTimes,
      descent_time: params.descentTime,
      final_altitude: params.finalAltitude,
      year: params.year,
      month: params.month,
      day: params.day,
    };
  }
}

export function createClient(options: ClientOptions = {}): AviationRadiationClient {
  return new AviationRadiationClient(options);
}
