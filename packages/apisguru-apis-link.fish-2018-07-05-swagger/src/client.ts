/**
 * Zero-dependency TypeScript SDK for the link.fish API
 * (`apisguru-apis-link.fish-2018-07-05-swagger`).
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
  { method: "GET", path: "/Urls/apps", operationId: "getUrlsApps" },
  { method: "GET", path: "/Urls/browser-data", operationId: "getUrlsBrowserData" },
  { method: "GET", path: "/Urls/browser-screenshot", operationId: "getUrlsBrowserScreenshot" },
  { method: "GET", path: "/Urls/data", operationId: "getUrlsData" },
  { method: "GET", path: "/Urls/data-raw", operationId: "getUrlsDataRaw" },
  { method: "GET", path: "/Urls/data-tabular", operationId: "getUrlsDataTabular" },
  { method: "GET", path: "/Urls/geo-coordinates", operationId: "getUrlsGeoCoordinates" },
  { method: "GET", path: "/Urls/social-media", operationId: "getUrlsSocialMedia" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Error payload returned by the API for non-2xx responses. */
export interface ApiResponseError {
  readonly status: string;
  readonly message: string;
}

/** Mobile app identifiers found on a page (`GET /Urls/apps`). */
export interface Apps {
  readonly url: string;
  readonly android?: string;
  readonly ios?: string;
}

/** Extracted data (`GET /Urls/data`). */
export interface Url {
  readonly url: string;
  readonly statusCode: string;
  readonly title: string;
  readonly items: readonly Record<string, unknown>[];
  readonly additionalData: Record<string, unknown>;
  readonly favicon?: string;
}

/** Extracted data including an optional screenshot (`GET /Urls/browser-data`). */
export interface UrlBrowser extends Url {
  readonly screenshot?: string;
}

/** Raw JSON/XML payload (`GET /Urls/data-raw`). */
export interface DataRaw {
  readonly url: string;
  readonly statusCode: string;
  readonly data: Record<string, unknown>;
  readonly sourceFormat?: string;
}

/** Tabular extraction result (`GET /Urls/data-tabular`). */
export interface DataTabular {
  readonly url: string;
  readonly statusCode: string;
  readonly data: {
    readonly data?: readonly (readonly string[])[];
    readonly metadata?: Record<string, unknown>;
  };
}

/** Geo coordinates found on a page (`GET /Urls/geo-coordinates`). */
export interface GeoCoordinates {
  readonly url: string;
  readonly latitude?: number;
  readonly longitude?: number;
}

/** Social media accounts found on a page (`GET /Urls/social-media`). */
export interface SocialMedia {
  readonly url: string;
  readonly facebookPage?: string;
  readonly githubUser?: string;
  readonly linkedInCompany?: string;
  readonly twitter?: string;
}

/** Item format selector shared by the extraction endpoints. */
export type ItemFormat = "normal" | "flat";

/** Screenshot mode shared by the browser endpoints. */
export type ScreenshotMode = "none" | "normal" | "full";

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Account email used as HTTP Basic auth username. */
  email?: string;
  /** API access token used as HTTP Basic auth password. */
  token?: string;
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

/** Parameters for `GET /Urls/apps`. */
export interface UrlsAppsParams {
  url: string;
  return_urls?: boolean;
  browser_render?: boolean;
}

/** Parameters for `GET /Urls/browser-data`. */
export interface UrlsBrowserDataParams {
  url: string;
  item_format?: ItemFormat;
  simplify_special_types?: boolean;
  include_raw_html?: boolean;
  screenshot?: ScreenshotMode;
  screenshot_width?: number;
  screenshot_file_format?: "png" | "jpg";
}

/** Parameters for `GET /Urls/browser-screenshot`. */
export interface UrlsBrowserScreenshotParams {
  url: string;
  type?: "normal" | "full";
  file_format?: "png" | "jpg";
  width?: number;
}

/** Parameters for `GET /Urls/data`. */
export interface UrlsDataParams {
  url: string;
  item_format?: ItemFormat;
  simplify_special_types?: boolean;
  include_raw_html?: boolean;
  browser_render?: boolean;
}

/** Parameters for `GET /Urls/data-raw`. */
export interface UrlsDataRawParams {
  url: string;
}

/** Parameters for `GET /Urls/data-tabular`. */
export interface UrlsDataTabularParams {
  url: string;
  selector?: string;
  browser_render?: boolean;
}

/** Parameters for `GET /Urls/geo-coordinates`. */
export interface UrlsGeoCoordinatesParams {
  url: string;
  browser_render?: boolean;
}

/** Parameters for `GET /Urls/social-media`. */
export interface UrlsSocialMediaParams {
  url: string;
  return_urls?: boolean;
  browser_render?: boolean;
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

const DEFAULT_BASE_URL = "https://api.link.fish";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function toBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseJson<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

function errorBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function toQuery(params: object): Record<string, QueryValue> {
  return params as Record<string, QueryValue>;
}

/**
 * Typed client for the link.fish API.
 *
 * @example
 * const client = new OrchidClient({ email, token });
 * const apps = await client.getUrlsApps({ url: "https://example.com" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authorization =
      options.email !== undefined && options.token !== undefined
        ? `Basic ${toBase64(`${options.email}:${options.token}`)}`
        : undefined;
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

  /** `GET /Urls/apps` — mobile apps found on a page. */
  async getUrlsApps(params: UrlsAppsParams, options: RequestOptions = {}): Promise<Apps> {
    return this.json<Apps>("GET", "/Urls/apps", toQuery(params), options);
  }

  /** `GET /Urls/browser-data` — full browser extraction. */
  async getUrlsBrowserData(params: UrlsBrowserDataParams, options: RequestOptions = {}): Promise<UrlBrowser> {
    return this.json<UrlBrowser>("GET", "/Urls/browser-data", toQuery(params), options);
  }

  /** `GET /Urls/browser-screenshot` — binary screenshot of a page. */
  async getUrlsBrowserScreenshot(
    params: UrlsBrowserScreenshotParams,
    options: RequestOptions = {}
  ): Promise<Uint8Array> {
    const accept = params.file_format === "jpg" ? "image/jpeg" : "image/png";
    const response = await this.send("GET", "/Urls/browser-screenshot", toQuery(params), options, accept);
    return new Uint8Array(await response.arrayBuffer());
  }

  /** `GET /Urls/data` — structured data extraction. */
  async getUrlsData(params: UrlsDataParams, options: RequestOptions = {}): Promise<Url> {
    return this.json<Url>("GET", "/Urls/data", toQuery(params), options);
  }

  /** `GET /Urls/data-raw` — raw JSON/XML payload of a URL. */
  async getUrlsDataRaw(params: UrlsDataRawParams, options: RequestOptions = {}): Promise<DataRaw> {
    return this.json<DataRaw>("GET", "/Urls/data-raw", toQuery(params), options);
  }

  /** `GET /Urls/data-tabular` — tabular data extraction. */
  async getUrlsDataTabular(params: UrlsDataTabularParams, options: RequestOptions = {}): Promise<DataTabular> {
    return this.json<DataTabular>("GET", "/Urls/data-tabular", toQuery(params), options);
  }

  /** `GET /Urls/geo-coordinates` — geo coordinates found on a page. */
  async getUrlsGeoCoordinates(
    params: UrlsGeoCoordinatesParams,
    options: RequestOptions = {}
  ): Promise<GeoCoordinates> {
    return this.json<GeoCoordinates>("GET", "/Urls/geo-coordinates", toQuery(params), options);
  }

  /** `GET /Urls/social-media` — social media accounts found on a page. */
  async getUrlsSocialMedia(params: UrlsSocialMediaParams, options: RequestOptions = {}): Promise<SocialMedia> {
    return this.json<SocialMedia>("GET", "/Urls/social-media", toQuery(params), options);
  }

  private async json<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, path, query, options, "application/json");
    return parseJson<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
        if (this.authorization !== undefined) {
          headers.set("Authorization", this.authorization);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        if (response.ok) {
          return response;
        }
        const body = errorBody(await response.text());
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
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
