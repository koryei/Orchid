/**
 * Zero-dependency TypeScript SDK for the Lyft API
 * (`apisguru-apis-lyft.com-1.0.0-swagger`).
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
  { method: "GET", path: "/cost", operationId: "GetCost" },
  { method: "GET", path: "/drivers", operationId: "GetDrivers" },
  { method: "GET", path: "/eta", operationId: "GetETA" },
  { method: "GET", path: "/profile", operationId: "GetProfile" },
  { method: "GET", path: "/rides", operationId: "GetRides" },
  { method: "POST", path: "/rides", operationId: "NewRide" },
  { method: "GET", path: "/rides/{id}", operationId: "GetRide" },
  { method: "POST", path: "/rides/{id}/cancel", operationId: "CancelRide" },
  { method: "PUT", path: "/rides/{id}/destination", operationId: "SetRideDestination" },
  { method: "PUT", path: "/rides/{id}/rating", operationId: "SetRideRating" },
  { method: "GET", path: "/rides/{id}/receipt", operationId: "GetRideReceipt" },
  { method: "GET", path: "/ridetypes", operationId: "GetRideTypes" },
  { method: "PUT", path: "/sandbox/primetime", operationId: "SetPrimeTime" },
  { method: "PUT", path: "/sandbox/rides/{id}", operationId: "SetRideStatus" },
  { method: "PUT", path: "/sandbox/ridetypes", operationId: "SetRideTypes" },
  { method: "PUT", path: "/sandbox/ridetypes/{ride_type}", operationId: "SetRideTypeAvailability" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object used for unmodelled payload fields. */
export type JsonObject = Record<string, unknown>;

/** Ride type identifiers accepted by the Lyft API. */
export type RideType =
  | "lyft"
  | "lyft_line"
  | "lyft_plus"
  | "lyft_premier"
  | "lyft_lux"
  | "lyft_luxsuv";

/** Ride lifecycle status. */
export type RideStatus =
  | "pending"
  | "accepted"
  | "arrived"
  | "pickedUp"
  | "droppedOff"
  | "canceled"
  | "scheduled"
  | "unknown";

/** Error payload returned by the API on 4xx responses. */
export interface ApiErrorBody {
  error?: string;
  error_description?: string;
  error_detail?: readonly { field_name?: string }[];
  error_uri?: string;
  cost_token?: string;
  primetime_percentage?: string;
  primetime_multiplier?: number;
  primetime_confirmation_token?: string;
  token_duration?: string;
}

/** A latitude/longitude pair. */
export interface LatLng {
  lat: number;
  lng: number;
}

/** A location with an optional human readable address. */
export interface Location extends LatLng {
  address?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.lyft.com/v1`. */
  baseUrl?: string;
  /** OAuth access token sent as a Bearer credential. */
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
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://api.lyft.com/v1";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/** Parameters for `GET /cost`. */
export interface CostParams {
  startLat: number;
  startLng: number;
  endLat?: number;
  endLng?: number;
  rideType?: RideType;
}

/** Parameters for `GET /drivers`. */
export interface DriversParams {
  lat: number;
  lng: number;
}

/** Parameters for `GET /eta`. */
export interface EtaParams {
  lat: number;
  lng: number;
  destinationLat?: number;
  destinationLng?: number;
  rideType?: RideType;
}

/** Parameters for `GET /rides`. */
export interface RidesParams {
  startTime: string;
  endTime?: string;
  limit?: number;
}

/** Body for `POST /rides`. */
export interface NewRideBody {
  ride_type: RideType;
  origin: Location;
  destination?: Location;
  cost_token?: string;
  primetime_confirmation_token?: string;
}

/** Body for `POST /rides/{id}/cancel`. */
export interface CancellationRequestBody {
  cancel_confirmation_token?: string;
}

/** Body for `PUT /rides/{id}/rating`. */
export interface RatingRequestBody {
  rating: number;
  feedback?: string;
  tip?: { amount: number; currency: string };
}

/** Body for `PUT /sandbox/primetime`. */
export interface SandboxPrimetimeBody extends LatLng {
  primetime_percentage: string;
}

/** Body for `PUT /sandbox/rides/{id}`. */
export interface SandboxRideStatusBody {
  status: RideStatus;
}

/** Body for `PUT /sandbox/ridetypes`. */
export interface SandboxRideTypeBody extends LatLng {
  ride_types: RideType[];
}

/** Body for `PUT /sandbox/ridetypes/{ride_type}`. */
export interface SandboxDriverAvailabilityBody extends LatLng {
  driver_availability: boolean;
}

/** Generic decoded JSON response. */
export type JsonResponse = JsonObject | readonly unknown[] | string | number | boolean | null;

/**
 * Typed client for the Lyft API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.LYFT_TOKEN });
 * const etas = await client.getEta({ lat: 37.78, lng: -122.42 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /cost` — cost estimates between two points. */
  async getCost(params: CostParams, options: RequestOptions = {}): Promise<JsonResponse> {
    return this.request("GET", "/cost", {}, {
      ride_type: params.rideType,
      start_lat: params.startLat,
      start_lng: params.startLng,
      end_lat: params.endLat,
      end_lng: params.endLng,
    }, undefined, options);
  }

  /** `GET /drivers` — nearby available drivers. */
  async getDrivers(params: DriversParams, options: RequestOptions = {}): Promise<JsonResponse> {
    return this.request("GET", "/drivers", {}, { lat: params.lat, lng: params.lng }, undefined, options);
  }

  /** `GET /eta` — pickup ETA estimates. */
  async getEta(params: EtaParams, options: RequestOptions = {}): Promise<JsonResponse> {
    return this.request("GET", "/eta", {}, {
      lat: params.lat,
      lng: params.lng,
      destination_lat: params.destinationLat,
      destination_lng: params.destinationLng,
      ride_type: params.rideType,
    }, undefined, options);
  }

  /** `GET /profile` — the authenticated user's general info. */
  async getProfile(options: RequestOptions = {}): Promise<JsonResponse> {
    return this.request("GET", "/profile", {}, {}, undefined, options);
  }

  /** `GET /rides` — past and current rides for the passenger. */
  async getRides(params: RidesParams, options: RequestOptions = {}): Promise<JsonResponse> {
    return this.request("GET", "/rides", {}, {
      start_time: params.startTime,
      end_time: params.endTime,
      limit: params.limit,
    }, undefined, options);
  }

  /** `POST /rides` — request a ride. */
  async newRide(body: NewRideBody, options: RequestOptions = {}): Promise<JsonResponse> {
    return this.request("POST", "/rides", {}, {}, body, options);
  }

  /** `GET /rides/{id}` — ride detail for a ride id. */
  async getRide(id: string, options: RequestOptions = {}): Promise<JsonResponse> {
    return this.request("GET", "/rides/{id}", { id }, {}, undefined, options);
  }

  /** `POST /rides/{id}/cancel` — cancel an ongoing ride. */
  async cancelRide(
    id: string,
    body: CancellationRequestBody = {},
    options: RequestOptions = {}
  ): Promise<JsonResponse> {
    return this.request("POST", "/rides/{id}/cancel", { id }, {}, body, options);
  }

  /** `PUT /rides/{id}/destination` — add or update the ride destination. */
  async setRideDestination(id: string, body: Location, options: RequestOptions = {}): Promise<JsonResponse> {
    return this.request("PUT", "/rides/{id}/destination", { id }, {}, body, options);
  }

  /** `PUT /rides/{id}/rating` — rate a completed ride, with optional tip. */
  async setRideRating(
    id: string,
    body: RatingRequestBody,
    options: RequestOptions = {}
  ): Promise<JsonResponse> {
    return this.request("PUT", "/rides/{id}/rating", { id }, {}, body, options);
  }

  /** `GET /rides/{id}/receipt` — receipt of a processed ride. */
  async getRideReceipt(id: string, options: RequestOptions = {}): Promise<JsonResponse> {
    return this.request("GET", "/rides/{id}/receipt", { id }, {}, undefined, options);
  }

  /** `GET /ridetypes` — ride types available at a location. */
  async getRideTypes(
    params: DriversParams & { rideType?: RideType },
    options: RequestOptions = {}
  ): Promise<JsonResponse> {
    return this.request("GET", "/ridetypes", {}, {
      lat: params.lat,
      lng: params.lng,
      ride_type: params.rideType,
    }, undefined, options);
  }

  /** `PUT /sandbox/primetime` — preset a Prime Time percentage. */
  async setPrimeTime(body: SandboxPrimetimeBody, options: RequestOptions = {}): Promise<JsonResponse> {
    return this.request("PUT", "/sandbox/primetime", {}, {}, body, options);
  }

  /** `PUT /sandbox/rides/{id}` — propagate a sandbox ride through a status. */
  async setRideStatus(
    id: string,
    body: SandboxRideStatusBody,
    options: RequestOptions = {}
  ): Promise<JsonResponse> {
    return this.request("PUT", "/sandbox/rides/{id}", { id }, {}, body, options);
  }

  /** `PUT /sandbox/ridetypes` — preset ride types for a region. */
  async setRideTypes(body: SandboxRideTypeBody, options: RequestOptions = {}): Promise<JsonResponse> {
    return this.request("PUT", "/sandbox/ridetypes", {}, {}, body, options);
  }

  /** `PUT /sandbox/ridetypes/{ride_type}` — set driver availability for a ride type. */
  async setRideTypeAvailability(
    rideType: RideType,
    body: SandboxDriverAvailabilityBody,
    options: RequestOptions = {}
  ): Promise<JsonResponse> {
    return this.request(
      "PUT",
      "/sandbox/ridetypes/{ride_type}",
      { ride_type: rideType },
      {},
      body,
      options
    );
  }

  private async request(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<JsonResponse> {
    const path = fillPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, query);
    const token = options.accessToken ?? this.accessToken;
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
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as JsonResponse;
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
