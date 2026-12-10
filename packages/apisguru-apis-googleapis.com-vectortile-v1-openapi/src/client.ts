/**
 * Zero-dependency TypeScript SDK for the Google Semantic Tile API v1
 * (`apisguru-apis-googleapis.com-vectortile-v1-openapi`).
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
  { method: "GET", path: "/v1/{name}", operationId: "vectortile.terraintiles.get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Terrain encodings the client understands. */
export type TerrainFormat = "TERRAIN_FORMAT_UNKNOWN" | "FIRST_DERIVATIVE" | "SECOND_DERIVATIVE";

/** Platform reported through `clientInfo.platform`. */
export type ClientPlatform =
  | "PLATFORM_UNSPECIFIED"
  | "EDITOR"
  | "MAC_OS"
  | "WINDOWS"
  | "LINUX"
  | "ANDROID"
  | "IOS"
  | "WEB_GL";

/** V1 error format selector (`$.xgafv`). */
export type Xgafv = "1" | "2";

/** Response data format selector (`alt`). */
export type AltFormat = "json" | "media" | "proto";

/** Global Google API System Parameters accepted by every operation. */
export interface GlobalQueryParams {
  /** `$.xgafv` — V1 error format. */
  xgafv?: Xgafv;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: AltFormat;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key for the calling project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier (at most 40 characters). */
  quotaUser?: string;
  /** Upload protocol for media (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (`media`, `multipart`). */
  uploadType?: string;
}

/** Caller identity metadata for a tile request. */
export interface ClientInfo {
  /** API client name and version, e.g. the SDK calling the API. */
  apiClient?: string;
  /** Application ID, such as an Android package name or iOS bundle identifier. */
  applicationId?: string;
  /** Application version number, such as "1.2.3". */
  applicationVersion?: string;
  /** Device model as reported by the device. */
  deviceModel?: string;
  /** Operating system name and version, e.g. "Mac OS X 10.10.4". */
  operatingSystem?: string;
  /** Platform where the application is running. */
  platform?: ClientPlatform;
  /** Client-generated, persisted user ID. Required and must be non-empty. */
  userId?: string;
}

/** Query parameters of `GET /v1/{name}` (terrain tiles). */
export interface TerrainTileParams extends GlobalQueryParams {
  /** Precision of terrain altitudes in centimeters (1 to 1,000,000). */
  altitudePrecisionCentimeters?: number;
  /** Caller identity metadata. */
  clientInfo?: ClientInfo;
  /** Maximum allowed resolution of the returned elevation heightmap (1 to 1024). */
  maxElevationResolutionCells?: number;
  /** Minimum allowed resolution of the returned elevation heightmap (0 to 1024). */
  minElevationResolutionCells?: number;
  /** Terrain formats the client understands (repeated query parameter). */
  terrainFormats?: readonly TerrainFormat[];
  /** Whether 3D building models should be enabled. */
  enableModeledVolumes?: boolean;
  /** Whether political features should be returned. */
  enablePoliticalFeatures?: boolean;
  /** Whether private roads should be returned. */
  enablePrivateRoads?: boolean;
  /** Whether unclipped buildings should be returned. */
  enableUnclippedBuildings?: boolean;
  /** BCP-47 language code for requested names, such as "en-US". */
  languageCode?: string;
  /** Unicode country/region code (CLDR) of the request location, such as "US". */
  regionCode?: string;
}

/** Metadata needed to order a basemap element relative to others. */
export interface BasemapZOrder {
  readonly zPlane?: number;
  readonly zGrade?: number;
  readonly zWithinGrade?: number;
}

/** Global tile coordinates. */
export interface TileCoordinates {
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
}

/** A row of altitude points ordered from west to east. */
export interface ElevationRow {
  readonly altitudeDiffs?: readonly number[];
}

/** Terrain elevation encoded as first differences. */
export interface FirstDerivativeElevationGrid {
  readonly altitudeMultiplier?: number;
  readonly rows?: readonly ElevationRow[];
}

/** Terrain elevation encoded as second differences. */
export interface SecondDerivativeElevationGrid {
  readonly altitudeMultiplier?: number;
  readonly columnCount?: number;
  readonly encodedData?: string;
  readonly rowCount?: number;
}

/** A tile containing terrain information for the region it covers. */
export interface TerrainTile {
  readonly coordinates?: TileCoordinates;
  readonly firstDerivative?: FirstDerivativeElevationGrid;
  readonly secondDerivative?: SecondDerivativeElevationGrid;
  readonly name?: string;
}

/** Constructor options for {@link VectorTileClient}. */
export interface ClientOptions {
  /** API root; defaults to the first server of the OpenAPI document. */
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://vectortile.googleapis.com/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SAFE_SEGMENT = /^[A-Za-z0-9@,._:-]+$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(segment: string): string {
  return encodeURIComponent(segment)
    .replace(/%40/g, "@")
    .replace(/%2C/g, ",")
    .replace(/%3A/g, ":");
}

/**
 * Validate and encode a tile resource name such as `terraintiles/@1,2,3z`.
 * Rejects traversal, encoded traversal, control characters and empty segments.
 */
export function encodeResourceName(name: string): string {
  if (name.length === 0) {
    throw new Error("Empty path parameter: name");
  }
  if (/[\\\u0000-\u001f\u007f?#]/.test(name) || /%2e|%2f|%5c/i.test(name)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  const segments = name.split("/");
  return segments
    .map((segment) => {
      if (segment.length === 0 || segment === "." || segment === ".." || !SAFE_SEGMENT.test(segment)) {
        throw new Error(`Unsafe path parameter: ${name}`);
      }
      return encodeSegment(segment);
    })
    .join("/");
}

function pushParam(pairs: [string, QueryValue][], key: string, value: QueryValue): void {
  if (value === undefined || value === null || value === "") {
    return;
  }
  pairs.push([key, value]);
}

function clientInfoPairs(info: ClientInfo | undefined): [string, QueryValue][] {
  if (!info) {
    return [];
  }
  return [
    ["clientInfo.apiClient", info.apiClient],
    ["clientInfo.applicationId", info.applicationId],
    ["clientInfo.applicationVersion", info.applicationVersion],
    ["clientInfo.deviceModel", info.deviceModel],
    ["clientInfo.operatingSystem", info.operatingSystem],
    ["clientInfo.platform", info.platform],
    ["clientInfo.userId", info.userId],
  ];
}

function globalPairs(params: GlobalQueryParams): [string, QueryValue][] {
  return [
    ["$.xgafv", params.xgafv],
    ["access_token", params.accessToken],
    ["alt", params.alt],
    ["callback", params.callback],
    ["fields", params.fields],
    ["key", params.key],
    ["oauth_token", params.oauthToken],
    ["prettyPrint", params.prettyPrint],
    ["quotaUser", params.quotaUser],
    ["upload_protocol", params.uploadProtocol],
    ["uploadType", params.uploadType],
  ];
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
 * Typed client for the Google Semantic Tile API.
 *
 * @example
 * const client = new VectorTileClient();
 * const tile = await client.getTerrainTile("terraintiles/@1,2,3z");
 */
export class VectorTileClient {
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
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: readonly (readonly [string, QueryValue])[] = []
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeResourceName(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of query) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.append(key, String(value));
      }
    }
    return url;
  }

  /** Build the query pairs for a terrain tile request. */
  terrainTileQuery(params: TerrainTileParams = {}): [string, QueryValue][] {
    const pairs: [string, QueryValue][] = [];
    pushParam(pairs, "altitudePrecisionCentimeters", params.altitudePrecisionCentimeters);
    for (const [key, value] of clientInfoPairs(params.clientInfo)) {
      pushParam(pairs, key, value);
    }
    pushParam(pairs, "maxElevationResolutionCells", params.maxElevationResolutionCells);
    pushParam(pairs, "minElevationResolutionCells", params.minElevationResolutionCells);
    for (const format of params.terrainFormats ?? []) {
      pushParam(pairs, "terrainFormats", format);
    }
    pushParam(pairs, "enableModeledVolumes", params.enableModeledVolumes);
    pushParam(pairs, "enablePoliticalFeatures", params.enablePoliticalFeatures);
    pushParam(pairs, "enablePrivateRoads", params.enablePrivateRoads);
    pushParam(pairs, "enableUnclippedBuildings", params.enableUnclippedBuildings);
    pushParam(pairs, "languageCode", params.languageCode);
    pushParam(pairs, "regionCode", params.regionCode);
    for (const [key, value] of globalPairs(params)) {
      pushParam(pairs, key, value);
    }
    return pairs;
  }

  /**
   * `GET /v1/{name}` (vectortile.terraintiles.get) — get a terrain tile by its
   * tile resource name, e.g. `terraintiles/@1,2,3z`.
   */
  async getTerrainTile(
    name: string,
    params: TerrainTileParams = {},
    options: RequestOptions = {}
  ): Promise<TerrainTile> {
    return this.request<TerrainTile>("GET", "/v1/{name}", { name }, this.terrainTileQuery(params), options);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: readonly (readonly [string, QueryValue])[],
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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

/** Convenience factory mirroring `new VectorTileClient(options)`. */
export function createClient(options: ClientOptions = {}): VectorTileClient {
  return new VectorTileClient(options);
}
