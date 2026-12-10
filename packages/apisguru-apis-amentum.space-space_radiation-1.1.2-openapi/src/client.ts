/**
 * Zero-dependency TypeScript SDK for the Amentum Space Radiation API
 * (`apisguru-apis-amentum.space-space_radiation-1.1.2-openapi`).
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
  { method: "GET", path: "/gcr/flux_dlr", operationId: "app.api.endpoints.GCR.calculate_dlr_flux" },
  {
    method: "GET",
    path: "/trapped/flux_mean",
    operationId: "app.api.endpoints.TrappedRadiation.calculate_flux_mean",
  },
  {
    method: "GET",
    path: "/trapped/flux_percentile",
    operationId: "app.api.endpoints.TrappedRadiation.calculate_flux_percentile",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Trapped-radiation model identifier accepted by the `model` parameter. */
export type TrappedModel = "AE9" | "AP9" | "SPME" | "SPMH" | "SPMHE" | "SPMO";

/** Coordinate system accepted by the `coord_sys` parameter. */
export type CoordSystem = "GDZ" | "GEO" | "GEI";

/** Coordinate unit accepted by the `coord_units` parameter. */
export type CoordUnits = "KM" | "RE";

/** A flux value together with its units. */
export interface FluxAtEnergy {
  readonly flux?: {
    readonly units?: string;
    readonly value?: number;
  };
}

/** A spectrum of flux values at the corresponding particle energies. */
export interface Flux {
  readonly energies?: {
    readonly data?: readonly number[];
    readonly units?: string;
  };
  readonly flux?: {
    readonly data?: readonly number[];
    readonly units?: string;
  };
}

/** Calendar/time parameters shared by every endpoint. */
export interface DateTimeParams {
  year: number;
  month: number;
  day: number;
}

/** Parameters accepted by {@link OrchidClient.getGcrFluxDlr}. */
export interface GcrFluxDlrParams extends DateTimeParams {
  /** Particle atomic number. */
  z: number;
  /** Particle energy in MeV/n, valid range [0, 10^6]. */
  energy: number;
}

/** Positional parameters accepted by the trapped-radiation endpoints. */
export interface TrappedPositionParams {
  model: TrappedModel;
  coord_sys: CoordSystem;
  coord_units: CoordUnits;
  /** First coordinate (X for GEI/GEO, altitude for GDZ). */
  coord1: number;
  /** Second coordinate (Y for GEI/GEO, latitude for GDZ). */
  coord2: number;
  /** Third coordinate (Z for GEI/GEO, longitude for GDZ). */
  coord3: number;
}

/** Parameters accepted by {@link OrchidClient.getTrappedFluxMean}. */
export interface TrappedFluxMeanParams extends TrappedPositionParams, DateTimeParams {
  hour: number;
  minute: number;
  second: number;
}

/** Parameters accepted by {@link OrchidClient.getTrappedFluxPercentile}. */
export interface TrappedFluxPercentileParams extends TrappedFluxMeanParams {
  /** Integer percentile at which to calculate the flux (50 is the median). */
  percentile: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Amentum space radiation host. */
  baseUrl?: string;
  /** API key sent in the `API-Key` header. */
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

const DEFAULT_BASE_URL = "https://spacerad.amentum.io";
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
 * Typed client for the Amentum Space Radiation API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const flux = await client.getGcrFluxDlr({ year: 2017, month: 1, day: 1, z: 6, energy: 100 });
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /gcr/flux_dlr` — DLR galactic cosmic ray flux for an energy, atomic number and date. */
  async getGcrFluxDlr(params: GcrFluxDlrParams, options: RequestOptions = {}): Promise<FluxAtEnergy> {
    return this.request<FluxAtEnergy>(
      "GET",
      "/gcr/flux_dlr",
      {
        year: params.year,
        month: params.month,
        day: params.day,
        z: params.z,
        energy: params.energy,
      },
      options
    );
  }

  /** `GET /trapped/flux_mean` — mean trapped-radiation flux at given coordinates and date-time. */
  async getTrappedFluxMean(params: TrappedFluxMeanParams, options: RequestOptions = {}): Promise<Flux> {
    return this.request<Flux>("GET", "/trapped/flux_mean", this.trappedQuery(params), options);
  }

  /** `GET /trapped/flux_percentile` — percentile trapped-radiation flux at given coordinates and date-time. */
  async getTrappedFluxPercentile(
    params: TrappedFluxPercentileParams,
    options: RequestOptions = {}
  ): Promise<Flux> {
    return this.request<Flux>(
      "GET",
      "/trapped/flux_percentile",
      { ...this.trappedQuery(params), percentile: params.percentile },
      options
    );
  }

  private trappedQuery(params: TrappedFluxMeanParams): Record<string, QueryValue> {
    return {
      model: params.model,
      coord_sys: params.coord_sys,
      coord_units: params.coord_units,
      coord1: params.coord1,
      coord2: params.coord2,
      coord3: params.coord3,
      year: params.year,
      month: params.month,
      day: params.day,
      hour: params.hour,
      minute: params.minute,
      second: params.second,
    };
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
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined && this.apiKey.length > 0) {
          headers.set("API-Key", sanitizeHeaderValue(this.apiKey));
        }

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
