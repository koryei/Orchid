/**
 * Zero-dependency TypeScript SDK for the World Time API
 * (`apisguru-apis-worldtimeapi.org-20210108-openapi`).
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
  { method: "GET", path: "/ip", operationId: "getIp" },
  { method: "GET", path: "/ip.txt", operationId: "getIpText" },
  { method: "GET", path: "/ip/{ipv4}", operationId: "getIpForIpv4" },
  { method: "GET", path: "/ip/{ipv4}.txt", operationId: "getIpForIpv4Text" },
  { method: "GET", path: "/timezone", operationId: "listTimezones" },
  { method: "GET", path: "/timezone.txt", operationId: "listTimezonesText" },
  { method: "GET", path: "/timezone/{area}", operationId: "listTimezonesForArea" },
  { method: "GET", path: "/timezone/{area}.txt", operationId: "listTimezonesForAreaText" },
  { method: "GET", path: "/timezone/{area}/{location}", operationId: "getTimeForLocation" },
  { method: "GET", path: "/timezone/{area}/{location}.txt", operationId: "getTimeForLocationText" },
  { method: "GET", path: "/timezone/{area}/{location}/{region}", operationId: "getTimeForRegion" },
  { method: "GET", path: "/timezone/{area}/{location}/{region}.txt", operationId: "getTimeForRegionText" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The current time for a timezone, as returned by the JSON endpoints. */
export interface DateTimeResponse {
  /** the abbreviated name of the timezone */
  abbreviation: string;
  /** the IP of the client making the request */
  client_ip: string;
  /** an ISO8601-valid string representing the current, local date/time */
  datetime: string;
  /** current day number of the week, where sunday is 0 */
  day_of_week: number;
  /** ordinal date of the current year */
  day_of_year: number;
  /** flag indicating whether the local time is in daylight savings */
  dst: boolean;
  /** the datetime when daylight savings started for this timezone */
  dst_from?: string;
  /** the difference in seconds between local time and daylight saving time */
  dst_offset: number;
  /** the datetime when daylight savings will end for this timezone */
  dst_until?: string;
  /** the difference in seconds between local time and UTC, excluding DST */
  raw_offset?: number;
  /** timezone in `Area/Location` or `Area/Location/Region` format */
  timezone: string;
  /** number of seconds since the Epoch */
  unixtime: number;
  /** an ISO8601-valid string representing the current date/time in UTC */
  utc_datetime: string;
  /** an ISO8601-valid string representing the offset from UTC */
  utc_offset: string;
  /** the current week number */
  week_number: number;
}

/** A list of available timezones, as returned by the JSON list endpoints. */
export type TimezoneList = readonly string[];

/** Error envelope returned by the API for unexpected failures. */
export interface ApiErrorBody {
  readonly error?: string;
}

/** Constructor options for {@link WorldTimeClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://worldtimeapi.org/api";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

type ResponseKind = "json" | "text";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  if (value.includes("/") || value.includes("..") || /[\r\n]/.test(value)) {
    throw new Error(`Invalid ${name}: ${value}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseJson(text: string, ok: boolean): unknown {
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
 * Typed client for the World Time API.
 *
 * @example
 * const client = new WorldTimeClient();
 * const now = await client.getTimeForLocation({ area: "Europe", location: "London" });
 */
export class WorldTimeClient {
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

  /** `GET /ip` — the current time based on the caller's IP address. */
  async getIp(options: RequestOptions = {}): Promise<DateTimeResponse> {
    return this.request<DateTimeResponse>("GET", "/ip", "json", options);
  }

  /** `GET /ip.txt` — the current time based on the caller's IP address, as plain text. */
  async getIpText(options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/ip.txt", "text", options);
  }

  /** `GET /ip/{ipv4}` — the current time based on an IPv4 address. */
  async getIpForIpv4(params: { ipv4: string }, options: RequestOptions = {}): Promise<DateTimeResponse> {
    return this.request<DateTimeResponse>("GET", `/ip/${segment(params.ipv4, "ipv4")}`, "json", options);
  }

  /** `GET /ip/{ipv4}.txt` — the current time based on an IPv4 address, as plain text. */
  async getIpForIpv4Text(params: { ipv4: string }, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", `/ip/${segment(params.ipv4, "ipv4")}.txt`, "text", options);
  }

  /** `GET /timezone` — a listing of all timezones. */
  async listTimezones(options: RequestOptions = {}): Promise<TimezoneList> {
    return this.request<TimezoneList>("GET", "/timezone", "json", options);
  }

  /** `GET /timezone.txt` — a listing of all timezones, one per line. */
  async listTimezonesText(options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/timezone.txt", "text", options);
  }

  /** `GET /timezone/{area}` — timezones available for an area. */
  async listTimezonesForArea(params: { area: string }, options: RequestOptions = {}): Promise<TimezoneList> {
    return this.request<TimezoneList>("GET", `/timezone/${segment(params.area, "area")}`, "json", options);
  }

  /** `GET /timezone/{area}.txt` — timezones available for an area, as plain text. */
  async listTimezonesForAreaText(params: { area: string }, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", `/timezone/${segment(params.area, "area")}.txt`, "text", options);
  }

  /** `GET /timezone/{area}/{location}` — the current time for a timezone. */
  async getTimeForLocation(
    params: { area: string; location: string },
    options: RequestOptions = {}
  ): Promise<DateTimeResponse> {
    return this.request<DateTimeResponse>(
      "GET",
      `/timezone/${segment(params.area, "area")}/${segment(params.location, "location")}`,
      "json",
      options
    );
  }

  /** `GET /timezone/{area}/{location}.txt` — the current time for a timezone, as plain text. */
  async getTimeForLocationText(
    params: { area: string; location: string },
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "GET",
      `/timezone/${segment(params.area, "area")}/${segment(params.location, "location")}.txt`,
      "text",
      options
    );
  }

  /** `GET /timezone/{area}/{location}/{region}` — the current time for a timezone. */
  async getTimeForRegion(
    params: { area: string; location: string; region: string },
    options: RequestOptions = {}
  ): Promise<DateTimeResponse> {
    return this.request<DateTimeResponse>(
      "GET",
      `/timezone/${segment(params.area, "area")}/${segment(params.location, "location")}/${segment(
        params.region,
        "region"
      )}`,
      "json",
      options
    );
  }

  /** `GET /timezone/{area}/{location}/{region}.txt` — the current time for a timezone, as plain text. */
  async getTimeForRegionText(
    params: { area: string; location: string; region: string },
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request<string>(
      "GET",
      `/timezone/${segment(params.area, "area")}/${segment(params.location, "location")}/${segment(
        params.region,
        "region"
      )}.txt`,
      "text",
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    kind: ResponseKind,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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
        headers.set("Accept", kind === "json" ? "application/json" : "text/plain");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = kind === "text" ? text : parseJson(text, response.ok);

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

/** Convenience factory mirroring `new WorldTimeClient(options)`. */
export function createClient(options: ClientOptions = {}): WorldTimeClient {
  return new WorldTimeClient(options);
}
