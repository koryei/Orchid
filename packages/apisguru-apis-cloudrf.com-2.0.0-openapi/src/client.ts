/**
 * Zero-dependency TypeScript SDK for the Cloud-RF API 2.0.0
 * (`apisguru-apis-cloudrf.com-2.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Authentication uses the `key` request header (OpenAPI `ApiKeyAuth`).
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/archive/delete", operationId: "delete" },
  { method: "GET", path: "/archive/delete/network", operationId: "deleteNetwork" },
  { method: "GET", path: "/archive/export", operationId: "export" },
  { method: "GET", path: "/archive/list", operationId: "list" },
  { method: "POST", path: "/area", operationId: "area" },
  { method: "POST", path: "/clutter/add", operationId: "addClutter" },
  { method: "GET", path: "/interference", operationId: "interference" },
  { method: "GET", path: "/mesh", operationId: "mesh" },
  { method: "GET", path: "/network", operationId: "network" },
  { method: "POST", path: "/path", operationId: "path" },
  { method: "POST", path: "/points", operationId: "points" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON value accepted as a request body. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Antenna configuration (`components.schemas.Antenna`). */
export interface Antenna {
  /** Antenna pattern code. 1=Vertical dipole (Omni-directional). */
  ant?: number;
  /** Antenna azimuth in degrees north. */
  azi?: number;
  /** Custom antenna horizontal beamwidth in degrees (only with ant=0). */
  hbw?: number;
  /** Antenna polarization, `h` or `v`. */
  pol?: "h" | "v";
  /** Antenna tilt in degrees below the horizon (inverted). */
  tlt?: number;
  /** Transmitter antenna gain in dBi. */
  txg?: number;
  /** Feeder loss in dB. */
  txl?: number;
  /** Custom antenna vertical beamwidth in degrees (only with ant=0). */
  vbw?: number;
}

/** Clutter/environment options (`components.schemas.Environment`). */
export interface Environment {
  /** Clutter loss. 0=DSM only, 1=Hard/LOS, 2=Soft/NLOS. */
  cll?: number;
  /** Clutter mode. 0=DSM only, 1=System & custom, 2=Custom only. */
  clm?: number;
  /** Clutter attenuation override in dB/m. */
  mat?: number;
}

/** Propagation model options (`components.schemas.Model`). */
export interface Model {
  /** Radio climate for the ITM model (1-7). */
  cli?: number;
  /** Knife edge diffraction (0-1). */
  ked?: number;
  /** Propagation model subtype/environment (1-3). */
  pe?: number;
  /** Propagation model code. */
  pm?: number;
  /** ITM required reliability as %. */
  rel?: number;
  /** Terrain code for the ITM model (1-6). */
  ter?: number;
}

/** Output/raster options (`components.schemas.Output`). */
export interface Output {
  /** Bit error rate code. */
  ber?: number;
  /** Colour schema code or filename. */
  col?: string;
  /** Modulation code. */
  mod?: number;
  /** Noise floor in dBm. */
  nf?: number;
  /** Measured units. 1=dB, 2=dBm, 3=dBuV, 4=SNR. */
  out?: number;
  /** Radius in kilometres. */
  rad?: number;
  /** Resolution in metres. */
  res?: number;
  /** Distance units, metric or imperial. */
  units?: "metric" | "imperial";
}

/** Transmitter site (`components.schemas.Transmitter`). */
export interface Transmitter {
  /** Altitude above ground level in metres or feet. */
  alt?: number;
  /** Bandwidth in MHz. */
  bwi?: number;
  /** Centre frequency in megahertz. */
  frq?: number;
  /** Latitude in decimal degrees. */
  lat?: number;
  /** Longitude in decimal degrees. */
  lon?: number;
  /** Transmitter power in watts before the antenna. */
  txw?: number;
}

/** Receiver site (`components.schemas.Receiver`). */
export interface Receiver {
  /** Altitude above ground level in metres or feet. */
  alt?: number;
  /** Latitude in decimal degrees. */
  lat?: number;
  /** Longitude in decimal degrees. */
  lon?: number;
  /** Receiver antenna gain in dBi. */
  rxg?: number;
  /** Receiver sensitivity/threshold in measured units. */
  rxs?: number;
}

/** A single transmitter coordinate (`components.schemas.Point`). */
export interface Point {
  /** Altitude above ground level in metres or feet. */
  alt?: number;
  /** Latitude in decimal degrees. */
  lat?: number;
  /** Longitude in decimal degrees. */
  lon?: number;
}

/** GeoJSON feature for clutter upload (`components.schemas.Feature`). */
export interface Feature {
  /** GeoJSON geometry as a string. */
  geometry?: string;
  /** Feature properties as a string, e.g. `{'height':4,'material':1}`. */
  properties?: string;
  /** GeoJSON type, normally `Feature`. */
  type?: string;
}

/** Shared body of the coverage calculation endpoints. */
export interface CalculationRequest {
  antenna?: Antenna;
  environment?: Environment;
  model?: Model;
  /** Network name/group. */
  network?: string;
  output?: Output;
  receiver?: Receiver;
  /** Site name. */
  site?: string;
  transmitter?: Transmitter;
}

/** Body of `POST /points`. */
export interface PointsRequest extends CalculationRequest {
  points?: Point[];
}

/** Body of `POST /clutter/add`. */
export interface ClutterRequest {
  features?: Feature[];
  name?: string;
  type?: string;
}

/** Raster/vector export format accepted by `GET /archive/export`. */
export type ExportFormat = "kml" | "kmzppa" | "shp" | "tiff";

/** Query parameters of `GET /archive/list`. */
export interface ArchiveListParams {
  /** North bounding box. */
  n?: number;
  /** East bounding box. */
  e?: number;
  /** South bounding box. */
  s?: number;
  /** West bounding box. */
  w?: number;
}

/** Query parameters of `GET /network`. */
export interface NetworkParams {
  /** Network name. */
  net: string;
  /** Super layer name. */
  nam: string;
  /** Latitude in decimal degrees. */
  lat: number;
  /** Longitude in decimal degrees. */
  lon: number;
  /** Height above ground level in metres. */
  alt: number;
  /** Receiver gain in dBi. */
  rxg?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API2.0 key sent in the `key` request header. */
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

const DEFAULT_BASE_URL = "https://api.cloudrf.com";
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
 * Typed client for the Cloud-RF API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.CLOUDRF_KEY });
 * const archive = await client.listArchive({ n: 52 });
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

  /** `GET /archive/delete` — delete a calculation from the database. */
  deleteCalculation(cid: number, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/archive/delete", { cid }, undefined, options);
  }

  /** `GET /archive/delete/network` — delete an entire network. */
  deleteNetwork(nid: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/archive/delete/network", { nid }, undefined, options);
  }

  /** `GET /archive/export` — export a calculation in a GIS file format. */
  exportCalculation(file: string, fmt: ExportFormat, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/archive/export", { file, fmt }, undefined, options);
  }

  /** `GET /archive/list` — list calculations from your archive. */
  listArchive(params: ArchiveListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "GET",
      "/archive/list",
      { n: params.n, e: params.e, s: params.s, w: params.w },
      undefined,
      options
    );
  }

  /** `POST /area` — create a point-to-multipoint heatmap. */
  area(body: CalculationRequest, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/area", {}, body, options);
  }

  /** `POST /clutter/add` — upload clutter data as GeoJSON. */
  addClutter(body: ClutterRequest, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/clutter/add", {}, body, options);
  }

  /** `GET /interference` — find the best server for overlapping coverage. */
  interference(network: string, name: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/interference", { network, name }, undefined, options);
  }

  /** `GET /mesh` — merge sites into a super layer. */
  mesh(network: string, name: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/mesh", { network, name }, undefined, options);
  }

  /** `GET /network` — find the best server for a receiver location. */
  network(params: NetworkParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "GET",
      "/network",
      { net: params.net, nam: params.nam, lat: params.lat, lon: params.lon, alt: params.alt, rxg: params.rxg },
      undefined,
      options
    );
  }

  /** `POST /path` — point-to-point path profile analysis. */
  path(body: CalculationRequest, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/path", {}, body, options);
  }

  /** `POST /points` — point-to-multipoint path profile analysis. */
  points(body: PointsRequest, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/points", {}, body, options);
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonValue | object | undefined,
    options: RequestOptions
  ): Promise<unknown> {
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
        if (this.apiKey !== undefined) {
          headers.set("key", sanitizeHeaderValue(this.apiKey));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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
