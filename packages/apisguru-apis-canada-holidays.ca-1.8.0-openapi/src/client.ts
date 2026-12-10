/**
 * Zero-dependency TypeScript SDK for the Canada Holidays API
 * (`apisguru-apis-canada-holidays.ca-1.8.0-openapi`).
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
  { method: "GET", path: "/api/v1", operationId: "Root" },
  { method: "GET", path: "/api/v1/holidays", operationId: "Holidays" },
  { method: "GET", path: "/api/v1/holidays/{holidayId}", operationId: "Holiday" },
  { method: "GET", path: "/api/v1/provinces", operationId: "Provinces" },
  { method: "GET", path: "/api/v1/provinces/{provinceId}", operationId: "Province" },
  { method: "GET", path: "/api/v1/spec", operationId: "Spec" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Canadian province or territory abbreviations accepted by the API. */
export const PROVINCE_IDS = [
  "AB",
  "BC",
  "MB",
  "NB",
  "NL",
  "NS",
  "NT",
  "NU",
  "ON",
  "PE",
  "QC",
  "SK",
  "YT",
] as const;

/** A Canadian province abbreviation. */
export type ProvinceId = (typeof PROVINCE_IDS)[number];

/** A Canadian holiday with the regions that observe it. */
export interface Holiday {
  readonly id: number;
  readonly date: string;
  readonly observedDate: string;
  readonly nameEn: string;
  readonly nameFr: string;
  readonly federal: number;
  readonly optional?: number;
  readonly provinces?: readonly Province[];
}

/** A Canadian province or territory with its associated holidays. */
export interface Province {
  readonly id: string;
  readonly nameEn: string;
  readonly nameFr: string;
  readonly sourceEn: string;
  readonly sourceLink: string;
  readonly optional?: number;
  readonly holidays?: readonly Holiday[];
  readonly nextHoliday?: Holiday;
  readonly provinces?: readonly Holiday[];
}

/** Entry of the root welcome message `_links` map. */
export interface RootLink {
  readonly href: string;
}

/** Payload of `GET /api/v1`. */
export interface RootResponse {
  readonly message: string;
  readonly _links: {
    readonly holidays: RootLink;
    readonly provinces: RootLink;
    readonly self: RootLink;
    readonly spec: RootLink;
  };
}

/** Payload of `GET /api/v1/holidays`. */
export interface HolidaysResponse {
  readonly holidays: readonly Holiday[];
}

/** Payload of `GET /api/v1/holidays/{holidayId}`. */
export interface HolidayResponse {
  readonly holiday: Holiday;
}

/** Payload of `GET /api/v1/provinces`. */
export interface ProvincesResponse {
  readonly provinces: readonly Province[];
}

/** Payload of `GET /api/v1/provinces/{provinceId}`. */
export interface ProvinceResponse {
  readonly province: Province;
}

/** Error payload returned for 400/404 responses. */
export interface ApiErrorBody {
  readonly error?: {
    readonly message: string;
    readonly status: number;
    readonly timestamp: string;
  };
}

/** Shared year filter accepted by the holiday and province endpoints. */
export interface YearParams {
  /** A calendar year between 2016 and 2029 (API default 2023). */
  year?: number;
}

/** Parameters accepted by {@link OrchidClient.getHolidays}. */
export interface HolidaysParams extends YearParams {
  /** `true`/`1` returns only federal holidays, `false`/`0` returns none. */
  federal?: "1" | "0" | "true" | "false";
  /** `true`/`1` adds optional holidays from Alberta and BC. */
  optional?: "1" | "0" | "true" | "false";
}

/** Parameters accepted by {@link OrchidClient.getHoliday}. */
export interface HolidayParams extends YearParams {
  /** `true`/`1` adds provinces that optionally celebrate this holiday. */
  optional?: "1" | "0" | "true" | "false";
}

/** Parameters accepted by {@link OrchidClient.getProvinces}. */
export interface ProvincesParams extends YearParams {
  /** `true`/`1` adds optional holidays from Alberta and BC. */
  optional?: "1" | "0" | "true" | "false";
}

/** Parameters accepted by {@link OrchidClient.getProvince}. */
export type ProvinceParams = ProvincesParams;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the `canada-holidays.ca` origin of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://canada-holidays.ca";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_ACCEPT = "application/json";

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

function isProvinceId(value: string): value is ProvinceId {
  return (PROVINCE_IDS as readonly string[]).includes(value);
}

/**
 * Typed client for the Canada Holidays API.
 *
 * @example
 * const client = new OrchidClient();
 * const { holidays } = await client.getHolidays({ year: 2023, federal: "1" });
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

  /** `GET /api/v1` — welcome message with links to the other resources. */
  async getRoot(options: RequestOptions = {}): Promise<RootResponse> {
    return this.requestJson<RootResponse>("GET", "/api/v1", {}, options);
  }

  /** `GET /api/v1/holidays` — all Canadian public holidays with their regions. */
  async getHolidays(params: HolidaysParams = {}, options: RequestOptions = {}): Promise<HolidaysResponse> {
    return this.requestJson<HolidaysResponse>(
      "GET",
      "/api/v1/holidays",
      { year: params.year, federal: params.federal, optional: params.optional },
      options
    );
  }

  /** `GET /api/v1/holidays/{holidayId}` — one holiday by its integer id (1–32). */
  async getHoliday(
    holidayId: number,
    params: HolidayParams = {},
    options: RequestOptions = {}
  ): Promise<HolidayResponse> {
    if (!Number.isInteger(holidayId) || holidayId < 1) {
      throw new RangeError(`holidayId must be a positive integer, got ${String(holidayId)}`);
    }
    return this.requestJson<HolidayResponse>(
      "GET",
      `/api/v1/holidays/${encodeURIComponent(String(holidayId))}`,
      { year: params.year, optional: params.optional },
      options
    );
  }

  /** `GET /api/v1/provinces` — every province and territory with its holidays. */
  async getProvinces(params: ProvincesParams = {}, options: RequestOptions = {}): Promise<ProvincesResponse> {
    return this.requestJson<ProvincesResponse>(
      "GET",
      "/api/v1/provinces",
      { year: params.year, optional: params.optional },
      options
    );
  }

  /** `GET /api/v1/provinces/{provinceId}` — one province by abbreviation. */
  async getProvince(
    provinceId: ProvinceId,
    params: ProvinceParams = {},
    options: RequestOptions = {}
  ): Promise<ProvinceResponse> {
    if (!isProvinceId(provinceId)) {
      throw new RangeError(`Unknown province abbreviation: ${String(provinceId)}`);
    }
    return this.requestJson<ProvinceResponse>(
      "GET",
      `/api/v1/provinces/${encodeURIComponent(provinceId)}`,
      { year: params.year, optional: params.optional },
      options
    );
  }

  /** `GET /api/v1/spec` — the JSON API schema as a YAML document. */
  async getSpec(options: RequestOptions = {}): Promise<string> {
    return this.requestText("GET", "/api/v1/spec", {}, options, "text/yaml");
  }

  private async requestJson<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const text = await this.requestText(method, path, query, options, JSON_ACCEPT);
    return parseJson(text, true) as T;
  }

  private async requestText(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    accept: string
  ): Promise<string> {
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
        const text = await response.text();

        if (response.ok) {
          return text;
        }
        const body = parseJson(text, false);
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
