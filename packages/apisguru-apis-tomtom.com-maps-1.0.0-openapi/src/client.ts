/**
 * Zero-dependency TypeScript SDK for the TomTom Maps API
 * (`apisguru-apis-tomtom.com-maps-1.0.0-openapi`).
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
  { method: "GET", path: "/map/{versionNumber}/copyrights.{format}", operationId: "getCopyrights" },
  { method: "GET", path: "/map/{versionNumber}/copyrights/caption.{format}", operationId: "getCopyrightsCaption" },
  {
    method: "GET",
    path: "/map/{versionNumber}/copyrights/{minLon}/{minLat}/{maxLon}/{maxLat}.{format}",
    operationId: "getCopyrightsBoundingBox",
  },
  { method: "GET", path: "/map/{versionNumber}/copyrights/{zoom}/{X}/{Y}.{format}", operationId: "getCopyrightsTile" },
  { method: "GET", path: "/map/{versionNumber}/staticimage", operationId: "getStaticImage" },
  { method: "GET", path: "/map/{versionNumber}/tile/{layer}/{style}/{zoom}/{X}/{Y}.pbf", operationId: "getVectorTile" },
  {
    method: "GET",
    path: "/map/{versionNumber}/tile/{layer}/{style}/{zoom}/{X}/{Y}.{format}",
    operationId: "getRasterTile",
  },
  { method: "GET", path: "/map/{versionNumber}/wms/", operationId: "GetMap" },
  { method: "GET", path: "/map/{versionNumber}/wms//", operationId: "GetCapabilities" },
  {
    method: "GET",
    path: "/map/{versionNumber}/wmts/{key}/{wmtsVersion}/WMTSCapabilities.xml",
    operationId: "getWmtsCapabilities",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter value. */
export type PathValue = string | number;

/** Response format of the copyright endpoints. */
export type CopyrightFormat = "json" | "jsonp" | "xml";

/** Raster/vector tile layer. */
export type MapLayer = "basic" | "hybrid" | "labels";

/** Raster tile style. */
export type RasterStyle = "main" | "night";

/** Static image format. */
export type StaticImageFormat = "png" | "jpg" | "jpeg";

/** Raster tile image format. */
export type RasterTileFormat = "jpg" | "png";

/** Geopolitical view for raster endpoints. */
export type RasterView = "Unified" | "IN";

/** Binary payload returned by image/tile endpoints. */
export interface BinaryResult {
  /** Value of the `Content-Type` response header. */
  readonly contentType: string;
  /** Raw response bytes. */
  readonly bytes: Uint8Array;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://api.tomtom.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const TEXT_ACCEPT = "application/json, application/xml, text/xml, text/plain, */*";
const BINARY_ACCEPT = "image/png, image/jpeg, application/x-protobuf, application/octet-stream, */*";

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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const header = response.headers.get("Retry-After");
  const seconds = header === null ? Number.NaN : Number(header);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Substitute `{name}` placeholders with URL-encoded path parameter values. */
export function fillPath(template: string, params: Readonly<Record<string, PathValue>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/** Parameters of `GET /map/{versionNumber}/copyrights.{format}`. */
export interface CopyrightsParams {
  versionNumber?: 1;
  format: CopyrightFormat;
  callback?: string;
}

/** Parameters of `GET /map/{versionNumber}/copyrights/caption.{format}`. */
export interface CopyrightsCaptionParams extends CopyrightsParams {}

/** Parameters of `GET /map/{versionNumber}/copyrights/{minLon}/{minLat}/{maxLon}/{maxLat}.{format}`. */
export interface CopyrightsBoundingBoxParams extends CopyrightsParams {
  minLon: number;
  minLat: number;
  maxLon: number;
  maxLat: number;
}

/** Parameters of `GET /map/{versionNumber}/copyrights/{zoom}/{X}/{Y}.{format}`. */
export interface CopyrightsTileParams extends CopyrightsParams {
  zoom: number;
  x: number;
  y: number;
}

/** Parameters of `GET /map/{versionNumber}/staticimage`. */
export interface StaticImageParams {
  versionNumber?: 1;
  layer?: MapLayer;
  style?: RasterStyle;
  format?: StaticImageFormat;
  zoom?: number;
  center?: string;
  width?: number;
  height?: number;
  bbox?: string;
  view?: RasterView;
}

/** Parameters of `GET /map/{versionNumber}/tile/{layer}/{style}/{zoom}/{X}/{Y}.pbf`. */
export interface VectorTileParams {
  versionNumber?: 1;
  layer: MapLayer;
  style: "main";
  zoom: number;
  x: number;
  y: number;
  view?: "Unified" | "IL" | "IN";
  language?: string;
}

/** Parameters of `GET /map/{versionNumber}/tile/{layer}/{style}/{zoom}/{X}/{Y}.{format}`. */
export interface RasterTileParams {
  versionNumber?: 1;
  layer: MapLayer;
  style: RasterStyle;
  zoom: number;
  x: number;
  y: number;
  format: RasterTileFormat;
  tileSize?: 256 | 512;
  view?: RasterView;
}

/** Parameters of `GET /map/{versionNumber}/wms/` (GetMap). */
export interface WmsMapParams {
  versionNumber?: 1;
  request: "GetMap";
  srs: "EPSG:3857" | "EPSG:4326";
  bbox: string;
  width: number;
  height: number;
  format: "image/jpeg" | "image/png";
  layers: "basic";
  styles?: string;
  service?: "WMS";
  version: "1.1.1";
}

/** Parameters of `GET /map/{versionNumber}/wms//` (GetCapabilities). */
export interface WmsCapabilitiesParams {
  versionNumber?: 1;
  service: "WMS";
  request: "GetCapabilities";
  version?: "1.1.1";
}

/** Parameters of `GET /map/{versionNumber}/wmts/{key}/{wmtsVersion}/WMTSCapabilities.xml`. */
export interface WmtsCapabilitiesParams {
  versionNumber?: 1;
  key: string;
  wmtsVersion: "1.0.0";
}

/**
 * Typed client for the TomTom Maps API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.TOMTOM_KEY });
 * const capabilities = await client.getWmtsCapabilities({ key: "abc", wmtsVersion: "1.0.0" });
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
  buildUrl(path: string, query: Readonly<Record<string, QueryValue>> = {}): URL {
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
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /map/{versionNumber}/copyrights.{format}` — copyrights for the whole world. */
  async getCopyrights(params: CopyrightsParams, options: RequestOptions = {}): Promise<string> {
    const versionNumber = params.versionNumber ?? 1;
    return this.text(
      fillPath("/map/{versionNumber}/copyrights.{format}", { versionNumber, format: params.format }),
      { callback: params.callback },
      options,
      TEXT_ACCEPT
    );
  }

  /** `GET /map/{versionNumber}/copyrights/caption.{format}` — copyright captions. */
  async getCopyrightsCaption(params: CopyrightsCaptionParams, options: RequestOptions = {}): Promise<string> {
    const versionNumber = params.versionNumber ?? 1;
    return this.text(
      fillPath("/map/{versionNumber}/copyrights/caption.{format}", { versionNumber, format: params.format }),
      { callback: params.callback },
      options,
      TEXT_ACCEPT
    );
  }

  /** `GET /map/{versionNumber}/copyrights/{minLon}/{minLat}/{maxLon}/{maxLat}.{format}`. */
  async getCopyrightsBoundingBox(
    params: CopyrightsBoundingBoxParams,
    options: RequestOptions = {}
  ): Promise<string> {
    const versionNumber = params.versionNumber ?? 1;
    return this.text(
      fillPath("/map/{versionNumber}/copyrights/{minLon}/{minLat}/{maxLon}/{maxLat}.{format}", {
        versionNumber,
        format: params.format,
        minLon: params.minLon,
        minLat: params.minLat,
        maxLon: params.maxLon,
        maxLat: params.maxLat,
      }),
      { callback: params.callback },
      options,
      TEXT_ACCEPT
    );
  }

  /** `GET /map/{versionNumber}/copyrights/{zoom}/{X}/{Y}.{format}` — tile copyrights. */
  async getCopyrightsTile(params: CopyrightsTileParams, options: RequestOptions = {}): Promise<string> {
    const versionNumber = params.versionNumber ?? 1;
    return this.text(
      fillPath("/map/{versionNumber}/copyrights/{zoom}/{X}/{Y}.{format}", {
        versionNumber,
        format: params.format,
        zoom: params.zoom,
        X: params.x,
        Y: params.y,
      }),
      { callback: params.callback },
      options,
      TEXT_ACCEPT
    );
  }

  /** `GET /map/{versionNumber}/staticimage` — render a static raster map image. */
  async getStaticImage(params: StaticImageParams = {}, options: RequestOptions = {}): Promise<BinaryResult> {
    const versionNumber = params.versionNumber ?? 1;
    return this.binary(
      fillPath("/map/{versionNumber}/staticimage", { versionNumber }),
      {
        layer: params.layer,
        style: params.style,
        format: params.format,
        zoom: params.zoom,
        center: params.center,
        width: params.width,
        height: params.height,
        bbox: params.bbox,
        view: params.view,
        key: this.apiKey,
      },
      options
    );
  }

  /** `GET /map/{versionNumber}/tile/{layer}/{style}/{zoom}/{X}/{Y}.pbf` — vector tile. */
  async getVectorTile(params: VectorTileParams, options: RequestOptions = {}): Promise<BinaryResult> {
    const versionNumber = params.versionNumber ?? 1;
    return this.binary(
      fillPath("/map/{versionNumber}/tile/{layer}/{style}/{zoom}/{X}/{Y}.pbf", {
        versionNumber,
        layer: params.layer,
        style: params.style,
        zoom: params.zoom,
        X: params.x,
        Y: params.y,
      }),
      { view: params.view, language: params.language, key: this.apiKey },
      options
    );
  }

  /** `GET /map/{versionNumber}/tile/{layer}/{style}/{zoom}/{X}/{Y}.{format}` — raster tile. */
  async getRasterTile(params: RasterTileParams, options: RequestOptions = {}): Promise<BinaryResult> {
    const versionNumber = params.versionNumber ?? 1;
    return this.binary(
      fillPath("/map/{versionNumber}/tile/{layer}/{style}/{zoom}/{X}/{Y}.{format}", {
        versionNumber,
        layer: params.layer,
        style: params.style,
        zoom: params.zoom,
        X: params.x,
        Y: params.y,
        format: params.format,
      }),
      { tileSize: params.tileSize, view: params.view, key: this.apiKey },
      options
    );
  }

  /** `GET /map/{versionNumber}/wms/` — WMS 1.1.1 GetMap. */
  async getWmsMap(params: WmsMapParams, options: RequestOptions = {}): Promise<BinaryResult> {
    const versionNumber = params.versionNumber ?? 1;
    return this.binary(
      fillPath("/map/{versionNumber}/wms/", { versionNumber }),
      {
        request: params.request,
        srs: params.srs,
        bbox: params.bbox,
        width: params.width,
        height: params.height,
        format: params.format,
        layers: params.layers,
        styles: params.styles,
        service: params.service,
        version: params.version,
        key: this.apiKey,
      },
      options
    );
  }

  /** `GET /map/{versionNumber}/wms//` — WMS 1.1.1 GetCapabilities. */
  async getWmsCapabilities(params: WmsCapabilitiesParams, options: RequestOptions = {}): Promise<string> {
    const versionNumber = params.versionNumber ?? 1;
    return this.text(
      fillPath("/map/{versionNumber}/wms//", { versionNumber }),
      { service: params.service, request: params.request, version: params.version, key: this.apiKey },
      options,
      TEXT_ACCEPT
    );
  }

  /** `GET /map/{versionNumber}/wmts/{key}/{wmtsVersion}/WMTSCapabilities.xml` — WMTS 1.0.0. */
  async getWmtsCapabilities(params: WmtsCapabilitiesParams, options: RequestOptions = {}): Promise<string> {
    const versionNumber = params.versionNumber ?? 1;
    return this.text(
      fillPath("/map/{versionNumber}/wmts/{key}/{wmtsVersion}/WMTSCapabilities.xml", {
        versionNumber,
        key: params.key,
        wmtsVersion: params.wmtsVersion,
      }),
      {},
      options,
      TEXT_ACCEPT
    );
  }

  private async text(
    path: string,
    query: Readonly<Record<string, QueryValue>>,
    options: RequestOptions,
    accept: string
  ): Promise<string> {
    const response = await this.send("GET", path, query, options, accept);
    return response.text();
  }

  private async binary(
    path: string,
    query: Readonly<Record<string, QueryValue>>,
    options: RequestOptions
  ): Promise<BinaryResult> {
    const response = await this.send("GET", path, query, options, BINARY_ACCEPT);
    return {
      contentType: response.headers.get("Content-Type") ?? "",
      bytes: new Uint8Array(await response.arrayBuffer()),
    };
  }

  private async send(
    method: string,
    path: string,
    query: Readonly<Record<string, QueryValue>>,
    options: RequestOptions,
    accept: string
  ): Promise<Response> {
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
        headers.set("Accept", accept);

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const delay = retryDelay(response, attempt, this.baseDelayMs);
          await response.text();
          await sleep(delay);
          continue;
        }
        const body = parseBody(await response.text());
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, body);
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
