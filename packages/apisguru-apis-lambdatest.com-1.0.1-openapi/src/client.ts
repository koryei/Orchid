/**
 * Zero-dependency TypeScript SDK for the LambdaTest Screenshots API
 * (`apisguru-apis-lambdatest.com-1.0.1-openapi`).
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
  { method: "POST", path: "/", operationId: "Start Screenshot Test" },
  { method: "GET", path: "/devices", operationId: "devices" },
  { method: "GET", path: "/locations", operationId: "Locations" },
  { method: "GET", path: "/os-browsers", operationId: "os-browsers" },
  { method: "GET", path: "/profiles", operationId: "Profiles" },
  { method: "GET", path: "/resolutions", operationId: "Resolutions" },
  { method: "PUT", path: "/stop/{test_id}", operationId: "stop screenshots test" },
  { method: "GET", path: "/{test_id}", operationId: "screenshots" },
  { method: "GET", path: "/{test_id}/zip", operationId: "ZippedScreenshots" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Browser/version matrix for one operating system. */
export interface Browsers {
  readonly chrome?: readonly string[];
  readonly firefox?: readonly string[];
  readonly opera?: readonly string[];
}

/** Device list for one mobile operating system. */
export interface Devices {
  readonly devices?: readonly string[];
}

/** Screenshot configuration keyed by operating system. */
export interface ScreenshotConfigs {
  readonly "macos mojave"?: Browsers;
  readonly "windows 10"?: Browsers;
  readonly [os: string]: Browsers | Devices | undefined;
}

/** Payload accepted by `POST /` to start a screenshot test. */
export interface ScreenshotPayload {
  readonly url?: string;
  readonly configs?: ScreenshotConfigs;
  readonly defer_time?: number;
  readonly email?: boolean;
  readonly mac_res?: string;
  readonly win_res?: string;
  readonly layout?: string;
  readonly smart_scroll?: boolean;
  readonly tunnel?: boolean;
  readonly tunnel_identifier?: string;
  readonly callback_url?: string;
  readonly username?: string;
  readonly password?: string;
  readonly profile_id?: string;
  readonly country_code?: string;
}

/** Response of `POST /` on success. */
export interface StartScreenshotSuccess {
  readonly test_id?: string;
}

/** A single captured screenshot. */
export interface ScreenshotType {
  readonly activity_id?: string;
  readonly browser?: string;
  readonly browser_version?: string;
  readonly os?: string;
  readonly resolution?: string;
  readonly screenshot_url?: string;
  readonly thumbnail_url?: string;
  readonly status?: string;
}

/** Detailed screenshot test representation. */
export interface ScreenshotDetails {
  readonly test_id?: string;
  readonly test_status?: string;
  readonly url?: string;
  readonly callback_url?: string;
  readonly defer_time?: number;
  readonly screenshots?: readonly ScreenshotType[];
}

/** Message-only API response. */
export interface MessageResponse {
  readonly message?: string;
}

/** Response of `GET /{test_id}/zip`. */
export interface ZippedScreenshotsSuccess {
  readonly url?: string;
}

/** Geolocation entry returned by `GET /locations`. */
export interface LocationEntry {
  readonly code?: string;
  readonly name?: string;
}

/** Response of `GET /locations`. */
export interface LocationsResponse {
  readonly locations?: readonly LocationEntry[];
}

/** Login profile returned by `GET /profiles`. */
export interface Profile {
  readonly name?: string;
  readonly profile_config?: {
    readonly credentials?: { readonly username?: string; readonly password?: string };
    readonly locators?: {
      readonly username?: { readonly type?: string; readonly value?: string };
      readonly password?: { readonly type?: string; readonly value?: string };
      readonly submit?: { readonly type?: string; readonly value?: string };
    };
    readonly login_url?: string;
    readonly profile_name?: string;
  };
}

/** Response of `GET /profiles`. */
export interface ProfilesResponse {
  readonly profiles?: readonly Profile[];
}

/** Response of `GET /os-browsers`. */
export interface OsBrowsersResponse {
  readonly [os: string]: Browsers | undefined;
}

/** Response of `GET /devices`. */
export interface OsDevicesResponse {
  readonly [os: string]: Devices | undefined;
}

/** Response of `GET /resolutions`. */
export interface ResolutionsResponse {
  readonly mac_res?: readonly string[];
  readonly win_res?: readonly string[];
}

/** Parameters of `GET /devices` and `GET /os-browsers`. */
export interface OsQueryParams {
  os?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Username for HTTP basic authentication. */
  username?: string;
  /** Password for HTTP basic authentication. */
  password?: string;
  /** Pre-encoded `Authorization` header value (overrides username/password). */
  authorization?: string;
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

const DEFAULT_BASE_URL = "https://api.lambdatest.com/screenshots/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeBasic(username: string, password: string): string {
  return `Basic ${btoa(`${username}:${password}`)}`;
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

function segment(value: string): string {
  if (value.length === 0 || /[/?#\\]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path segment: ${JSON.stringify(value)}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the LambdaTest Screenshots API.
 *
 * @example
 * const client = new OrchidClient({ username, password });
 * const devices = await client.devices({ os: "ios 12.0" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.username = options.username;
    this.password = options.password;
    this.authorization = options.authorization;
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

  /** `POST /` — start a screenshot test. */
  async startScreenshotTest(
    payload: ScreenshotPayload,
    options: RequestOptions = {}
  ): Promise<StartScreenshotSuccess> {
    return this.request<StartScreenshotSuccess>("POST", "/", { body: payload, ...options });
  }

  /** `GET /devices` — available device combinations. */
  async devices(params: OsQueryParams = {}, options: RequestOptions = {}): Promise<OsDevicesResponse> {
    return this.request<OsDevicesResponse>("GET", "/devices", { query: { os: params.os }, ...options });
  }

  /** `GET /locations` — available geolocations. */
  async locations(options: RequestOptions = {}): Promise<LocationsResponse> {
    return this.request<LocationsResponse>("GET", "/locations", options);
  }

  /** `GET /os-browsers` — available os/browser combinations. */
  async osBrowsers(params: OsQueryParams = {}, options: RequestOptions = {}): Promise<OsBrowsersResponse> {
    return this.request<OsBrowsersResponse>("GET", "/os-browsers", { query: { os: params.os }, ...options });
  }

  /** `GET /profiles` — login profiles. */
  async profiles(options: RequestOptions = {}): Promise<ProfilesResponse> {
    return this.request<ProfilesResponse>("GET", "/profiles", options);
  }

  /** `GET /resolutions` — available resolutions per OS. */
  async resolutions(options: RequestOptions = {}): Promise<ResolutionsResponse> {
    return this.request<ResolutionsResponse>("GET", "/resolutions", options);
  }

  /** `PUT /stop/{test_id}` — stop a running screenshot test. */
  async stopScreenshotTest(testId: string, options: RequestOptions = {}): Promise<MessageResponse> {
    return this.request<MessageResponse>("PUT", `/stop/${segment(testId)}`, options);
  }

  /** `GET /{test_id}` — details of a screenshot test. */
  async screenshotDetails(testId: string, options: RequestOptions = {}): Promise<ScreenshotDetails> {
    return this.request<ScreenshotDetails>("GET", `/${segment(testId)}`, options);
  }

  /** `GET /{test_id}/zip` — zipped screenshots of a test. */
  async zippedScreenshots(testId: string, options: RequestOptions = {}): Promise<ZippedScreenshotsSuccess> {
    return this.request<ZippedScreenshotsSuccess>("GET", `/${segment(testId)}/zip`, options);
  }

  private async request<T>(
    method: string,
    path: string,
    init: RequestOptions & { query?: Record<string, QueryValue>; body?: unknown } = {}
  ): Promise<T> {
    const url = this.buildUrl(path, init.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const auth =
          this.authorization ??
          (this.username !== undefined && this.password !== undefined
            ? encodeBasic(this.username, this.password)
            : undefined);
        if (auth !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(auth));
        }

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          requestInit.body = JSON.stringify(init.body);
        }

        const response = await this.fetchFn(url, requestInit);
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
        init.signal?.removeEventListener("abort", forwardAbort);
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
