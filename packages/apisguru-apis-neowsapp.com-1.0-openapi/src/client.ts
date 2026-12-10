/**
 * Zero-dependency TypeScript SDK for the NeoWs (Near Earth Object Web Service) API.
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface EstimatedDiameter {
  /** An estimate of the maximum size of the asteroid, based on absolute magnitude. */
  estimated_diameter_max?: number;
  /** An estimate of the minimum size of the asteroid, based on absolute magnitude. */
  estimated_diameter_min?: number;
}

export interface EstimatedDiameterContainer {
  feet?: EstimatedDiameter;
  kilometers?: EstimatedDiameter;
  meters?: EstimatedDiameter;
  miles?: EstimatedDiameter;
}

export interface MissDistance {
  astronomical?: string;
  kilometers?: string;
  lunar?: string;
  miles?: string;
}

export interface RelVelocity {
  kilometers_per_hour?: string;
  miles_per_hour?: string;
}

export interface CloseApproachData {
  close_approach_date?: string;
  close_approach_date_full?: string;
  epoch_date_close_approach?: number;
  miss_distance?: MissDistance;
  orbiting_body?: string;
  relative_velocity?: RelVelocity;
}

export interface OrbitClass {
  orbit_class_description?: string;
  orbit_class_range?: string;
  orbit_class_type?: string;
}

export interface OrbitalData {
  aphelion_distance?: string;
  ascending_node_longitude?: string;
  data_arc_in_days?: number;
  eccentricity?: string;
  epoch_osculation?: string;
  equinox?: string;
  first_observation_date?: string;
  inclination?: string;
  jupiter_tisserand_invariant?: string;
  last_observation_date?: string;
  mean_anomaly?: string;
  mean_motion?: string;
  minimum_orbit_intersection?: string;
  observations_used?: number;
  orbit_class?: OrbitClass;
  orbit_determination_date?: string;
  orbit_id?: string;
  orbit_uncertainty?: string;
  orbital_period?: string;
  perihelion_argument?: string;
  perihelion_distance?: string;
  perihelion_time?: string;
  semi_major_axis?: string;
}

export interface NearEarthObject {
  absolute_magnitude_h?: number;
  close_approach_data?: CloseApproachData[];
  designation?: string;
  estimated_diameter?: EstimatedDiameterContainer;
  is_potentially_hazardous_asteroid?: boolean;
  is_sentry_object?: boolean;
  name?: string;
  name_limited?: string;
  nasa_jpl_url?: string;
  neo_reference_id?: string;
  orbital_data?: OrbitalData;
  sentry_data?: string;
}

export interface NearEarthObjectList {
  element_count?: number;
  links?: Record<string, unknown>;
  near_earth_objects?: Record<string, NearEarthObject[]>;
}

export interface PageMetaData {
  number?: number;
  size?: number;
  total_elements?: number;
  total_pages?: number;
}

export interface SentryImpactRiskObject {
  Palermo_scale_max?: string;
  absolute_magnitude?: string;
  average_lunar_distance?: number;
  designation?: string;
  estimated_diameter?: string;
  fullname?: string;
  impact_probability?: string;
  is_active_sentry_object?: boolean;
  last_obs?: string;
  last_obs_jd?: string;
  palermo_scale_ave?: string;
  potential_impacts?: string;
  removal_date?: string;
  sentryId?: string;
  torino_scale?: string;
  v_infinity?: string;
  year_range_max?: string;
  year_range_min?: string;
}

export interface SentryObjectPagingDto {
  links?: Record<string, unknown>;
  page?: PageMetaData;
  sentry_objects?: SentryImpactRiskObject[];
}

export interface UrlInfo {
  authority?: string;
  content?: unknown;
  defaultPort?: number;
  file?: string;
  host?: string;
  path?: string;
  port?: number;
  protocol?: string;
  query?: string;
  ref?: string;
  userInfo?: string;
}

export interface Statistics {
  close_approach_count?: number;
  last_updated?: string;
  nasa_jpl_url?: UrlInfo;
  near_earth_object_count?: number;
  source?: string;
}

export interface FeedParams {
  /** Start of the date range, formatted yyyy-MM-dd. */
  startDate?: string;
  /** End of the date range, formatted yyyy-MM-dd. Max span is 7 days. */
  endDate?: string;
  detailed?: boolean;
}

export interface FeedTodayParams {
  detailed?: boolean;
}

export interface BrowseParams {
  page?: number;
  size?: number;
}

export interface SentryParams {
  isActive?: boolean;
  page?: number;
  size?: number;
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
  { method: "GET", path: "/rest/v1/feed", operationId: "retrieveNearEarthObjectFeed" },
  { method: "GET", path: "/rest/v1/feed/today", operationId: "retrieveNEOFeedToday" },
  { method: "GET", path: "/rest/v1/neo/browse", operationId: "browseNearEarthObjects" },
  { method: "GET", path: "/rest/v1/neo/sentry", operationId: "retrieveSentryRiskData" },
  { method: "GET", path: "/rest/v1/neo/sentry/{asteroid_id}", operationId: "retrieveSentryRiskDataById" },
  { method: "GET", path: "/rest/v1/neo/{asteroid_id}", operationId: "retrieveNearEarthObjectById" },
  { method: "GET", path: "/rest/v1/stats", operationId: "retrieveCurrentNeoStatistics" },
];

const DEFAULT_BASE_URL = "https://www.neowsapp.com";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function assertDate(value: string, field: string): string {
  if (!DATE_PATTERN.test(value)) {
    throw new Error(`${field} must be formatted yyyy-MM-dd`);
  }
  return value;
}

function assertPositiveInteger(value: number, field: string): string {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${field} must be a non-negative integer`);
  }
  return String(value);
}

function sanitizePathParam(value: string): string {
  const raw = value.trim();
  if (raw.length === 0) {
    throw new Error("asteroidId is required");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("\0")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class NeoWsClient {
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request<T>(method: string, path: string, query: Record<string, string | undefined>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.apiKey !== undefined && this.apiKey.length > 0) {
        headers.set("X-Api-Key", sanitizeHeaderValue(this.apiKey));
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

  /** Get a list of Near Earth Objects within a date range (GET /rest/v1/feed). */
  async retrieveFeed(params: FeedParams = {}): Promise<NearEarthObjectList> {
    return this.request<NearEarthObjectList>("GET", "/rest/v1/feed", {
      start_date: params.startDate === undefined ? undefined : assertDate(params.startDate, "startDate"),
      end_date: params.endDate === undefined ? undefined : assertDate(params.endDate, "endDate"),
      detailed: params.detailed === undefined ? undefined : String(params.detailed),
    });
  }

  /** Get a list of Near Earth Objects for today (GET /rest/v1/feed/today). */
  async retrieveFeedToday(params: FeedTodayParams = {}): Promise<NearEarthObjectList> {
    return this.request<NearEarthObjectList>("GET", "/rest/v1/feed/today", {
      detailed: params.detailed === undefined ? undefined : String(params.detailed),
    });
  }

  /** Retrieve a paginated list of Near Earth Objects (GET /rest/v1/neo/browse). */
  async browse(params: BrowseParams = {}): Promise<NearEarthObjectList> {
    return this.request<NearEarthObjectList>("GET", "/rest/v1/neo/browse", {
      page: params.page === undefined ? undefined : assertPositiveInteger(params.page, "page"),
      size: params.size === undefined ? undefined : assertPositiveInteger(params.size, "size"),
    });
  }

  /** Retrieve Near Earth Objects from the NASA Sentry data set (GET /rest/v1/neo/sentry). */
  async retrieveSentryRiskData(params: SentryParams = {}): Promise<SentryObjectPagingDto> {
    return this.request<SentryObjectPagingDto>("GET", "/rest/v1/neo/sentry", {
      is_active: params.isActive === undefined ? undefined : String(params.isActive),
      page: params.page === undefined ? undefined : assertPositiveInteger(params.page, "page"),
      size: params.size === undefined ? undefined : assertPositiveInteger(params.size, "size"),
    });
  }

  /** Retrieve a Sentry Near Earth Object by ID (GET /rest/v1/neo/sentry/{asteroid_id}). */
  async retrieveSentryRiskDataById(asteroidId: string): Promise<SentryImpactRiskObject> {
    return this.request<SentryImpactRiskObject>(
      "GET",
      `/rest/v1/neo/sentry/${sanitizePathParam(asteroidId)}`,
      {}
    );
  }

  /** Retrieve a Near Earth Object with a given id (GET /rest/v1/neo/{asteroid_id}). */
  async retrieveById(asteroidId: string): Promise<NearEarthObject> {
    return this.request<NearEarthObject>("GET", `/rest/v1/neo/${sanitizePathParam(asteroidId)}`, {});
  }

  /** Get the Near Earth Object data set totals (GET /rest/v1/stats). */
  async retrieveStats(): Promise<Statistics> {
    return this.request<Statistics>("GET", "/rest/v1/stats", {});
  }
}

export function createClient(options: ClientOptions = {}): NeoWsClient {
  return new NeoWsClient(options);
}
