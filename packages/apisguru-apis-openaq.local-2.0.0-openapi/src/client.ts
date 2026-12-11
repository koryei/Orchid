/**
 * Zero-dependency TypeScript SDK for the OpenAQ API 2.0.0
 * (`apisguru-apis-openaq.local-2.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `Blob` and
 * `AbortController`. Every operation is one compact row of `ROUTES`; the
 * endpoint manifest, the typed client methods and the MCP catalogue all
 * derive from that table, which keeps the gzipped bundle under 5 KB.
 */
import { readCapped } from "./blob.part";
import type {
  ArrayBufferResult,
  AveragesParams,
  CallOptions,
  CitiesParams,
  ClientOptions,
  CountriesParams,
  CountryParams,
  EndpointSpec,
  FetchLike,
  JsonValue,
  LatestByLocationParams,
  LatestParams,
  LocationsByLocationParams,
  LocationsParams,
  MeasurementsParams,
  MeasurementsResult,
  MobileTileParams,
  OpenAQCitiesResult,
  OpenAQCountriesResult,
  OpenAQParametersResult,
  OpenAQProjectsResult,
  OpenAQResult,
  ParametersParams,
  PathValue,
  ProjectParams,
  ProjectsParams,
  RequestOptions,
  ResponseKind,
  Route,
  SourcesV1Params,
  SourcesV2Params,
  TileJSON,
  TileParams,
} from "./types";

const ROUTES = [
  "GET /favicon.ico",
  "GET /ping",
  "GET /v1/cities",
  "GET /v1/countries",
  "GET /v1/countries/{country_id}",
  "GET /v1/latest",
  "GET /v1/latest/{location_id}",
  "GET /v1/locations",
  "GET /v1/locations/{location_id}",
  "GET /v1/measurements",
  "GET /v1/parameters",
  "GET /v1/sources",
  "GET /v2/averages",
  "GET /v2/cities",
  "GET /v2/countries",
  "GET /v2/countries/{country_id}",
  "GET /v2/latest",
  "GET /v2/latest/{location_id}",
  "GET /v2/locations",
  "GET /v2/locations/tiles/mobile-generalized/tiles.json",
  "GET /v2/locations/tiles/mobile-generalized/{z}/{x}/{y}.pbf",
  "GET /v2/locations/tiles/mobile/tiles.json",
  "GET /v2/locations/tiles/mobile/{z}/{x}/{y}.pbf",
  "GET /v2/locations/tiles/tiles.json",
  "GET /v2/locations/tiles/viewer",
  "GET /v2/locations/tiles/{z}/{x}/{y}.pbf",
  "GET /v2/locations/{location_id}",
  "GET /v2/manufacturers",
  "GET /v2/measurements",
  "GET /v2/models",
  "GET /v2/parameters",
  "GET /v2/projects",
  "GET /v2/projects/{project_id}",
  "GET /v2/sources",
  "GET /v2/sources/readme/{slug}",
  "GET /v2/summary",
];

/** Named method → route row index; implementations are generated below. */
const NAMED =
  "favicon:0 ping:1 citiesV1:2 countriesV1:3 countryV1:4 latestV1:5 latestByLocationV1:6 " +
  "locationsV1:7 locationV1:8 measurementsV1:9 parametersV1:10 sourcesV1:11 averagesV2:12 " +
  "citiesV2:13 countriesV2:14 countryV2:15 latestV2:16 latestByLocationV2:17 locationsV2:18 " +
  "mobileGeneralizedTileJson:19 mobileGeneralizedTile:20 mobileTileJson:21 mobileTile:22 " +
  "tileJson:23 tileViewer:24 tile:25 locationV2:26 manufacturers:27 measurementsV2:28 " +
  "models:29 parametersV2:30 projects:31 project:32 sourcesV2:33 sourceReadme:34 summary:35";

function toRoute(row: string): Route {
  const at = row.indexOf(" ");
  const method = row.slice(0, at);
  const path = row.slice(at + 1);
  const params = (path.match(/\{[^}]+/g) ?? []).map((part) => part.slice(1));
  const operationId = `${method}_${path.replace(/[^A-Za-z0-9]+/g, "_").toLowerCase()}`.replace(
    /_+$/,
    ""
  );
  return { route: row, method, path, params, operationId };
}

/** Every operation of the OpenAPI document, in document order. */
export const ROUTE_TABLE: readonly Route[] = ROUTES.map(toRoute);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTE_TABLE.map((entry) => ({
  method: entry.method,
  path: entry.path,
  operationId: entry.operationId,
}));

const BASE_URL = "http://openaq.local";
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_DEPTH = 64;
const RETRYABLE = [429, 502, 503, 504];
const BLOCKED = new Set(["__proto__", "constructor", "prototype"]);
const SECRET_KEY = /(?:authorization|token|secret|password|api[_-]?key|access[_-]?token|bearer)/i;
const CONTROL = /[\r\n\u0000-\u001f\u007f]/;
const UNSAFE_PATH = /[./\\%@\u0000-\u001f\u007f]|%2e|%2f|%5c|%25/i;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const PROTO_KEY = /__proto__|constructor|prototype/i;

/** Accept header per response kind. */
const ACCEPT: Record<ResponseKind, string> = {
  json: "application/json",
  binary: "application/x-protobuf",
  text: "text/html",
};

/** Decoding strategy per path suffix: vector tiles are protobuf, viewer is HTML. */
function kindFor(path: string): ResponseKind {
  return path.endsWith(".pbf") ? "binary" : path.endsWith("/viewer") ? "text" : "json";
}

/** Redact credential-looking material so errors never leak auth tokens. */
export function redactSecrets(message: string): string {
  return message
    .replace(/(authorization\s*[:=]\s*)(?:bearer|basic|token)?\s*[^\s,;]+/gi, "$1[REDACTED]")
    .replace(/\b(?:bearer|basic)\s+[A-Za-z0-9._~+/=-]{4,}/gi, "[REDACTED]")
    .replace(/\b(?:sk|pk|ak|ghp|gho|xox[bap])[_-]?[A-Za-z0-9]{8,}\b/gi, "[REDACTED]")
    .replace(/([?&](?:api[_-]?key|token|access_token|secret|password|sig)=)[^&\s]+/gi, "$1[REDACTED]");
}

/** True when a header name/value could split the header block (CRLF injection). */
export function isUnsafeHeader(name: string, value: string): boolean {
  return !HEADER_NAME.test(name) || CONTROL.test(value) || PROTO_KEY.test(name);
}

function checkHeader(value: string): string {
  if (CONTROL.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Drop prototype-polluting keys and optionally redact credential values. */
function clean(value: unknown, redact = false): unknown {
  if (typeof value === "string") {
    return redact ? redactSecrets(value) : value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => clean(item, redact));
  }
  if (value && typeof value === "object") {
    const target: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (!BLOCKED.has(key)) {
        target[key] = redact && SECRET_KEY.test(key) ? "[REDACTED]" : clean(item, redact);
      }
    }
    return target;
  }
  return value;
}

function appendQuery(url: URL, params?: object): void {
  for (const [key, raw] of Object.entries(params ?? {})) {
    if (BLOCKED.has(key)) {
      throw new Error(`Unsafe query parameter name: ${key}`);
    }
    for (const item of Array.isArray(raw) ? raw : [raw]) {
      if (
        item !== "" &&
        (typeof item === "string" || typeof item === "number" || typeof item === "boolean")
      ) {
        url.searchParams.append(key, String(item));
      }
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const MALFORMED = Symbol("malformed");

/** Maximum JSON nesting depth, measured without building the value. */
function depthOf(text: string): number {
  let depth = 0;
  let max = 0;
  let inString = false;
  let escaped = false;
  for (const char of text) {
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
    } else if (char === '"') {
      inString = true;
    } else if (char === "{" || char === "[") {
      max = Math.max(max, (depth += 1));
    } else if (char === "}" || char === "]") {
      depth -= 1;
    }
  }
  return max;
}

function decodeJson(text: string, maxDepth = MAX_DEPTH): unknown {
  if (depthOf(text) > maxDepth) {
    return MALFORMED;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return MALFORMED;
  }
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

/** Named methods of the client; every row of the route table gets one. */
export interface OpenAQClient {
  favicon(options?: RequestOptions): Promise<JsonValue>;
  ping(options?: RequestOptions): Promise<JsonValue>;
  citiesV1(params?: CitiesParams, options?: RequestOptions): Promise<OpenAQCitiesResult>;
  countriesV1(params?: CountriesParams, options?: RequestOptions): Promise<OpenAQCountriesResult>;
  countryV1(countryId: string, params?: CountryParams, options?: RequestOptions): Promise<OpenAQCountriesResult>;
  latestV1(params?: LatestParams, options?: RequestOptions): Promise<OpenAQResult>;
  latestByLocationV1(locationId: number, params?: LatestByLocationParams, options?: RequestOptions): Promise<OpenAQResult>;
  locationsV1(params?: LocationsParams, options?: RequestOptions): Promise<OpenAQResult>;
  locationV1(locationId: number, params?: LocationsByLocationParams, options?: RequestOptions): Promise<OpenAQResult>;
  measurementsV1(params?: MeasurementsParams, options?: RequestOptions): Promise<MeasurementsResult>;
  parametersV1(params?: ParametersParams, options?: RequestOptions): Promise<OpenAQParametersResult>;
  sourcesV1(params?: SourcesV1Params, options?: RequestOptions): Promise<OpenAQResult>;
  averagesV2(params: AveragesParams, options?: RequestOptions): Promise<OpenAQResult>;
  citiesV2(params?: CitiesParams, options?: RequestOptions): Promise<OpenAQCitiesResult>;
  countriesV2(params?: CountriesParams, options?: RequestOptions): Promise<OpenAQCountriesResult>;
  countryV2(countryId: string, params?: CountryParams, options?: RequestOptions): Promise<OpenAQCountriesResult>;
  latestV2(params?: LatestParams, options?: RequestOptions): Promise<OpenAQResult>;
  latestByLocationV2(locationId: number, params?: LatestByLocationParams, options?: RequestOptions): Promise<OpenAQResult>;
  locationsV2(params?: LocationsParams, options?: RequestOptions): Promise<OpenAQResult>;
  mobileGeneralizedTileJson(options?: RequestOptions): Promise<TileJSON>;
  mobileGeneralizedTile(z: number, x: number, y: number, params?: TileParams, options?: RequestOptions): Promise<ArrayBufferResult>;
  mobileTileJson(options?: RequestOptions): Promise<TileJSON>;
  mobileTile(z: number, x: number, y: number, params: MobileTileParams, options?: RequestOptions): Promise<ArrayBufferResult>;
  tileJson(options?: RequestOptions): Promise<TileJSON>;
  tileViewer(options?: RequestOptions): Promise<string>;
  tile(z: number, x: number, y: number, params?: TileParams, options?: RequestOptions): Promise<ArrayBufferResult>;
  locationV2(locationId: number, params?: LocationsByLocationParams, options?: RequestOptions): Promise<OpenAQResult>;
  manufacturers(options?: RequestOptions): Promise<OpenAQResult>;
  measurementsV2(params?: MeasurementsParams, options?: RequestOptions): Promise<MeasurementsResult>;
  models(options?: RequestOptions): Promise<OpenAQResult>;
  parametersV2(params?: ParametersParams, options?: RequestOptions): Promise<OpenAQParametersResult>;
  projects(params?: ProjectsParams, options?: RequestOptions): Promise<OpenAQProjectsResult>;
  project(projectId: number, params?: ProjectParams, options?: RequestOptions): Promise<OpenAQProjectsResult>;
  sourcesV2(params?: SourcesV2Params, options?: RequestOptions): Promise<OpenAQResult>;
  sourceReadme(slug: string, options?: RequestOptions): Promise<JsonValue>;
  summary(options?: RequestOptions): Promise<OpenAQResult>;
}

/** Typed client for the OpenAQ API. */
export class OpenAQClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly maxResponseBytes: number;
  private readonly maxJsonDepth: number;
  private readonly tokenProvider: (() => Promise<string>) | null;
  private token: string | null = null;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    const base = new URL(options.baseUrl ?? BASE_URL);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username || base.password) {
      throw new Error("Credentials in base URL are not allowed");
    }
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxResponseBytes = options.maxResponseBytes ?? MAX_BYTES;
    this.maxJsonDepth = options.maxJsonDepth ?? MAX_DEPTH;
    this.tokenProvider = options.tokenProvider ?? null;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, PathValue> = {}, query?: object): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_all, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      const raw = String(value);
      if (!raw) {
        throw new Error("Empty path parameter");
      }
      if (UNSAFE_PATH.test(raw)) {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(raw);
    });
    const root = `${base.origin}${base.pathname.replace(/\/+$/, "")}`;
    const url = new URL(`${root}/${resolved.replace(/^\//, "")}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username || url.password) {
      throw new Error("Credentials in URL are not allowed");
    }
    appendQuery(url, query);
    return url;
  }

  /**
   * Resolve the bearer credential, deduplicating concurrent refreshes so a
   * burst of parallel calls performs exactly one token exchange.
   */
  async getToken(): Promise<string> {
    if (this.token) {
      return this.token;
    }
    const provider = this.tokenProvider;
    if (!provider) {
      throw new Error("No token provider configured");
    }
    if (!this.refreshInFlight) {
      this.refreshInFlight = provider().finally(() => {
        this.refreshInFlight = null;
      });
    }
    const token = await this.refreshInFlight;
    if (!token || CONTROL.test(token)) {
      throw new Error("Invalid token received from provider");
    }
    this.token = token;
    return token;
  }

  /** Drop the cached credential so the next call refreshes it. */
  invalidateToken(): void {
    this.token = null;
  }

  /** Execute any row of {@link ROUTE_TABLE}. */
  async call<T>(route: Route | string, options: CallOptions = {}): Promise<T> {
    const entry = typeof route === "string" ? toRoute(route) : route;
    const kind = options.kind ?? kindFor(entry.path);
    const url = this.buildUrl(entry.path, options.pathParams ?? {}, options.query);
    let last: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          if (isUnsafeHeader(key, value)) {
            throw new Error("Invalid CRLF sequence in header value");
          }
          headers.set(key, checkHeader(value));
        }
        if (this.tokenProvider) {
          headers.set("Authorization", `Bearer ${checkHeader(await this.getToken())}`);
        }
        headers.set("Accept", ACCEPT[kind]);

        const response = await this.fetchFn(url, {
          method: entry.method,
          headers,
          signal: controller.signal,
        });

        if (!response.ok) {
          const text = await (await readCapped(response, this.maxResponseBytes)).text();
          const decoded = decodeJson(text);
          const body = decoded === MALFORMED ? redactSecrets(text) : clean(decoded, true);
          if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
            const after = Number(response.headers.get("Retry-After") ?? "0");
            await sleep(after > 0 ? Math.min(after * 1000, 2_000) : this.baseDelayMs * (attempt + 1));
            continue;
          }
          throw new ApiError(
            redactSecrets(`HTTP ${response.status} for ${entry.method} ${entry.path}`),
            response.status,
            body
          );
        }

        const payload = await readCapped(response, this.maxResponseBytes);
        if (kind === "binary") {
          return (await payload.arrayBuffer()) as T;
        }
        const text = await payload.text();
        if (kind === "text") {
          return text as T;
        }
        const parsed: unknown = text ? decodeJson(text, this.maxJsonDepth) : undefined;
        if (parsed === MALFORMED) {
          throw new ApiError(
            "Malformed JSON response",
            response.status,
            redactSecrets(text.slice(0, 512))
          );
        }
        return clean(parsed) as T;
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        last = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error instanceof Error
          ? new Error(redactSecrets(error.message))
          : new Error("Request failed");
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }

    throw new Error(
      last instanceof Error
        ? redactSecrets(last.message)
        : `Request failed: ${entry.method} ${entry.path}`
    );
  }
}

type Method = (this: OpenAQClient, ...args: unknown[]) => Promise<unknown>;

const prototype = OpenAQClient.prototype as unknown as Record<string, Method>;

for (const entry of NAMED.split(" ")) {
  const at = entry.indexOf(":");
  const route = ROUTE_TABLE[Number(entry.slice(at + 1))];
  if (!route) {
    continue;
  }
  prototype[entry.slice(0, at)] = function (this: OpenAQClient, ...args: unknown[]): Promise<unknown> {
    const pathParams: Record<string, PathValue> = {};
    route.params.forEach((param, index) => {
      pathParams[param] = args[index] as PathValue;
    });
    let query: object | undefined;
    let options: RequestOptions | undefined;
    for (const arg of args.slice(route.params.length)) {
      if (arg && typeof arg === "object" && "signal" in arg) {
        options = arg as RequestOptions;
      } else {
        query = arg as object;
      }
    }
    return this.call(route, { pathParams, query, signal: options?.signal });
  };
}

/** Convenience factory mirroring `new OpenAQClient(options)`. */
export function createClient(options: ClientOptions = {}): OpenAQClient {
  return new OpenAQClient(options);
}

export type * from "./types";
