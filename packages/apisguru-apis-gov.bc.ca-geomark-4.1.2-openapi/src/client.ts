/**
 * Zero-dependency TypeScript SDK for the GeoMark Web Service REST API
 * (`apisguru-apis-gov.bc.ca-geomark-4.1.2-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the GeoMark OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/geomarks/copy", operationId: "copyGeomark" },
  { method: "POST", path: "/geomarks/new", operationId: "createGeomark" },
  { method: "GET", path: "/geomarks/{geomarkId}.{fileFormatExtension}", operationId: "getGeomark" },
  {
    method: "GET",
    path: "/geomarks/{geomarkId}/boundingBox.{fileFormatExtension}",
    operationId: "getBoundingBox",
  },
  { method: "GET", path: "/geomarks/{geomarkId}/feature.{fileFormatExtension}", operationId: "getFeature" },
  { method: "GET", path: "/geomarks/{geomarkId}/parts.{fileFormatExtension}", operationId: "getParts" },
  { method: "GET", path: "/geomarks/{geomarkId}/point.{fileFormatExtension}", operationId: "getPoint" },
];

/** The file format name extension of a geomark resource. */
export type GeomarkFormat =
  | "json"
  | "xml"
  | "kml"
  | "kmz"
  | "shp"
  | "shpz"
  | "geojson"
  | "gml"
  | "gpkg"
  | "wkt";

/** Coordinate system identifiers supported by GeoMark. */
export type Srid = 4326 | 3005 | 3857 | 26907 | 26908 | 26909 | 26910 | 26911;

/** Buffer join style used when `bufferMetres` is set. */
export type BufferJoin = "ROUND" | "MITRE" | "BEVEL";

/** Buffer end-cap style used when `bufferMetres` is set. */
export type BufferCap = "ROUND" | "SQUARE" | "FLAT";

/** Value accepted as a query-string parameter or form field. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Values substituted into an OpenAPI path template. */
export type PathParams = Record<string, string | number>;

/** Decoded GeoMark response envelope. */
export interface GeomarkResult<T = unknown> {
  readonly status: number;
  readonly contentType: string;
  readonly data: T;
}

/** Query parameters shared by every geomark download resource. */
export interface DownloadQuery {
  srid?: Srid;
}

/** Query parameters of `POST /geomarks/copy`. */
export interface CopyGeomarkParams {
  /** One or more geomark URLs or identifiers to create the new geomark from. */
  geomarkUrl: string | readonly string[];
  resultFormat?: GeomarkFormat;
  allowOverlap?: boolean;
  callback?: string;
  redirectUrl?: string;
  failureRedirectUrl?: string;
  bufferMetres?: number;
  bufferJoin?: BufferJoin;
  bufferCap?: BufferCap;
  bufferMitreLimit?: number;
  bufferSegments?: number;
}

/** Form fields of `POST /geomarks/new`. */
export interface NewGeomarkFields {
  /** The binary or character content representing the geometry or geometries. */
  body: string;
  format?: GeomarkFormat;
  resultFormat?: GeomarkFormat;
  srid?: Srid;
  multiple?: boolean;
  allowOverlap?: boolean;
  bufferMetres?: number;
  bufferJoin?: BufferJoin;
  bufferCap?: BufferCap;
  bufferMitreLimit?: number;
  bufferSegments?: number;
  callback?: string;
  redirectUrl?: string;
  failureRedirectUrl?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the production server of the OpenAPI document. */
  baseUrl?: string;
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

/** Internal description of one HTTP call. */
interface RequestInput {
  readonly pathParams?: PathParams;
  readonly query?: Record<string, QueryValue>;
  readonly body?: string;
  readonly contentType?: string;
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

const DEFAULT_BASE_URL = "https://apps.gov.bc.ca/pub/geomark";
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

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([^}]+)\}/g, (match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    return encodeURIComponent(String(value));
  });
}

function appendValue(target: URLSearchParams, key: string, value: QueryValue): void {
  if (value === undefined || value === null || value === "") {
    return;
  }
  if (typeof value === "object") {
    for (const item of value) {
      target.append(key, String(item));
    }
    return;
  }
  target.append(key, String(value));
}

function encodeFields(entries: readonly (readonly [string, QueryValue])[]): string {
  const params = new URLSearchParams();
  for (const [key, value] of entries) {
    appendValue(params, key, value);
  }
  return params.toString();
}

function parsePayload(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (contentType.toLowerCase().includes("json")) {
    try {
      return JSON.parse(text);
    } catch {
      if (ok) {
        throw new ApiError("Malformed JSON response", 200, text);
      }
      return text;
    }
  }
  return text;
}

/**
 * Typed client for the GeoMark Web Service REST API.
 *
 * @example
 * const client = new OrchidClient();
 * const result = await client.getGeomark("gm-abc", "json", { srid: 3005 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (typeof value === "object") {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /geomarks/copy` — copy geometries from existing geomarks into a new geomark. */
  async copyGeomark(params: CopyGeomarkParams, options: RequestOptions = {}): Promise<GeomarkResult> {
    const query: Record<string, QueryValue> = {
      geomarkUrl: params.geomarkUrl,
      resultFormat: params.resultFormat,
      allowOverlap: params.allowOverlap,
      callback: params.callback,
      redirectUrl: params.redirectUrl,
      failureRedirectUrl: params.failureRedirectUrl,
      bufferMetres: params.bufferMetres,
      bufferJoin: params.bufferJoin,
      bufferCap: params.bufferCap,
      bufferMitreLimit: params.bufferMitreLimit,
      bufferSegments: params.bufferSegments,
    };
    return this.send("POST", "/geomarks/copy", { query }, options);
  }

  /** `POST /geomarks/new` — create a geomark from uploaded geometry content. */
  async createGeomark(fields: NewGeomarkFields, options: RequestOptions = {}): Promise<GeomarkResult> {
    const body = encodeFields([
      ["body", fields.body],
      ["format", fields.format],
      ["resultFormat", fields.resultFormat],
      ["srid", fields.srid],
      ["multiple", fields.multiple],
      ["allowOverlap", fields.allowOverlap],
      ["bufferMetres", fields.bufferMetres],
      ["bufferJoin", fields.bufferJoin],
      ["bufferCap", fields.bufferCap],
      ["bufferMitreLimit", fields.bufferMitreLimit],
      ["bufferSegments", fields.bufferSegments],
      ["callback", fields.callback],
      ["redirectUrl", fields.redirectUrl],
      ["failureRedirectUrl", fields.failureRedirectUrl],
    ]);
    return this.send("POST", "/geomarks/new", { body }, options);
  }

  /** `GET /geomarks/{geomarkId}.{fileFormatExtension}` — attribution/info of a geomark. */
  async getGeomark(
    geomarkId: string,
    fileFormatExtension: GeomarkFormat,
    query: DownloadQuery = {},
    options: RequestOptions = {}
  ): Promise<GeomarkResult> {
    return this.download("/geomarks/{geomarkId}.{fileFormatExtension}", geomarkId, fileFormatExtension, query, options);
  }

  /** `GET /geomarks/{geomarkId}/boundingBox.{fileFormatExtension}` — bounding box of a geomark. */
  async getBoundingBox(
    geomarkId: string,
    fileFormatExtension: GeomarkFormat,
    query: DownloadQuery = {},
    options: RequestOptions = {}
  ): Promise<GeomarkResult> {
    return this.download(
      "/geomarks/{geomarkId}/boundingBox.{fileFormatExtension}",
      geomarkId,
      fileFormatExtension,
      query,
      options
    );
  }

  /** `GET /geomarks/{geomarkId}/feature.{fileFormatExtension}` — feature and attribution. */
  async getFeature(
    geomarkId: string,
    fileFormatExtension: GeomarkFormat,
    query: DownloadQuery = {},
    options: RequestOptions = {}
  ): Promise<GeomarkResult> {
    return this.download(
      "/geomarks/{geomarkId}/feature.{fileFormatExtension}",
      geomarkId,
      fileFormatExtension,
      query,
      options
    );
  }

  /** `GET /geomarks/{geomarkId}/parts.{fileFormatExtension}` — individual geometry parts. */
  async getParts(
    geomarkId: string,
    fileFormatExtension: GeomarkFormat,
    query: DownloadQuery = {},
    options: RequestOptions = {}
  ): Promise<GeomarkResult> {
    return this.download(
      "/geomarks/{geomarkId}/parts.{fileFormatExtension}",
      geomarkId,
      fileFormatExtension,
      query,
      options
    );
  }

  /** `GET /geomarks/{geomarkId}/point.{fileFormatExtension}` — representative point. */
  async getPoint(
    geomarkId: string,
    fileFormatExtension: GeomarkFormat,
    query: DownloadQuery = {},
    options: RequestOptions = {}
  ): Promise<GeomarkResult> {
    return this.download(
      "/geomarks/{geomarkId}/point.{fileFormatExtension}",
      geomarkId,
      fileFormatExtension,
      query,
      options
    );
  }

  private async download(
    template: string,
    geomarkId: string,
    fileFormatExtension: GeomarkFormat,
    query: DownloadQuery,
    options: RequestOptions
  ): Promise<GeomarkResult> {
    return this.send(
      "GET",
      template,
      {
        pathParams: { geomarkId, fileFormatExtension },
        query: { srid: query.srid },
      },
      options
    );
  }

  private async send(
    method: string,
    template: string,
    input: RequestInput,
    options: RequestOptions
  ): Promise<GeomarkResult> {
    const path = fillPath(template, input.pathParams ?? {});
    const url = this.buildUrl(path, input.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => {
        controller.abort();
      };
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "*/*");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (input.body !== undefined) {
          init.body = input.body;
          headers.set("Content-Type", input.contentType ?? "application/x-www-form-urlencoded");
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const contentType = response.headers.get("Content-Type") ?? "";
        const parsed = parsePayload(text, contentType, response.ok);

        if (response.ok) {
          return { status: response.status, contentType, data: parsed };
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
    throw new Error(`Request failed: ${method} ${template}`);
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
