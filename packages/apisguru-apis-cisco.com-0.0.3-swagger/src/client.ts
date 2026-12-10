/**
 * Zero-dependency TypeScript SDK for the Cisco PSIRT openVuln API
 * (`apisguru-apis-cisco.com-0.0.3-swagger`).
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
  { method: "GET", path: "/security/advisories/cvrf/advisory/{advisory_id}", operationId: "getCvrfAdvisoryById" },
  { method: "GET", path: "/security/advisories/cvrf/all", operationId: "getCvrfAll" },
  { method: "GET", path: "/security/advisories/cvrf/cve/{cve_id}", operationId: "getCvrfByCve" },
  { method: "GET", path: "/security/advisories/cvrf/latest/{number}", operationId: "getCvrfLatest" },
  { method: "GET", path: "/security/advisories/cvrf/product", operationId: "getCvrfByProduct" },
  { method: "GET", path: "/security/advisories/cvrf/severity/{severity}", operationId: "getCvrfBySeverity" },
  {
    method: "GET",
    path: "/security/advisories/cvrf/severity/{severity}/firstpublished",
    operationId: "getCvrfBySeverityFirstPublished",
  },
  {
    method: "GET",
    path: "/security/advisories/cvrf/severity/{severity}/lastpublished",
    operationId: "getCvrfBySeverityLastPublished",
  },
  { method: "GET", path: "/security/advisories/cvrf/year/{year}", operationId: "getCvrfByYear" },
  { method: "GET", path: "/security/advisories/ios", operationId: "getIos" },
  { method: "GET", path: "/security/advisories/iosxe", operationId: "getIosXe" },
  { method: "GET", path: "/security/advisories/oval/advisory/{advisory_id}", operationId: "getOvalAdvisoryById" },
  { method: "GET", path: "/security/advisories/oval/all", operationId: "getOvalAll" },
  { method: "GET", path: "/security/advisories/oval/cve/{cve_id}", operationId: "getOvalByCve" },
  { method: "GET", path: "/security/advisories/oval/latest/{number}", operationId: "getOvalLatest" },
  { method: "GET", path: "/security/advisories/oval/product", operationId: "getOvalByProduct" },
  { method: "GET", path: "/security/advisories/oval/severity/{severity}", operationId: "getOvalBySeverity" },
  {
    method: "GET",
    path: "/security/advisories/oval/severity/{severity}/firstpublished",
    operationId: "getOvalBySeverityFirstPublished",
  },
  {
    method: "GET",
    path: "/security/advisories/oval/severity/{severity}/lastpublished",
    operationId: "getOvalBySeverityLastPublished",
  },
];

/** Security impact rating accepted by the severity endpoints. */
export type Severity = "critical" | "high" | "medium" | "low";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter values keyed by their OpenAPI template name. */
export type PathParams = Record<string, string | number>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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

/** Parameters shared by the date-range filtered severity listings. */
export interface DateRangeParams {
  /** Inclusive start date in `YYYY-MM-DD` form. */
  startDate: string;
  /** Inclusive end date in `YYYY-MM-DD` form. */
  endDate: string;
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

const DEFAULT_BASE_URL = "https://api.cisco.com";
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
 * Typed client for the Cisco PSIRT openVuln API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.CISCO_TOKEN });
 * const advisories = await client.getCvrfAll();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand an OpenAPI path template such as `/cvrf/year/{year}`. */
  static expandPath(template: string, params: PathParams): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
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
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /security/advisories/cvrf/advisory/{advisory_id}` */
  async getCvrfAdvisoryById(advisoryId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/security/advisories/cvrf/advisory/{advisory_id}", { advisory_id: advisoryId }, {}, options);
  }

  /** `GET /security/advisories/cvrf/all` */
  async getCvrfAll(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/security/advisories/cvrf/all", {}, {}, options);
  }

  /** `GET /security/advisories/cvrf/cve/{cve_id}` */
  async getCvrfByCve(cveId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/security/advisories/cvrf/cve/{cve_id}", { cve_id: cveId }, {}, options);
  }

  /** `GET /security/advisories/cvrf/latest/{number}` */
  async getCvrfLatest(number: number, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/security/advisories/cvrf/latest/{number}", { number }, {}, options);
  }

  /** `GET /security/advisories/cvrf/product?product=` */
  async getCvrfByProduct(product: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/security/advisories/cvrf/product", {}, { product }, options);
  }

  /** `GET /security/advisories/cvrf/severity/{severity}` */
  async getCvrfBySeverity(severity: Severity, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/security/advisories/cvrf/severity/{severity}", { severity }, {}, options);
  }

  /** `GET /security/advisories/cvrf/severity/{severity}/firstpublished` */
  async getCvrfBySeverityFirstPublished(
    severity: Severity,
    range: DateRangeParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      "/security/advisories/cvrf/severity/{severity}/firstpublished",
      { severity },
      { startDate: range.startDate, endDate: range.endDate },
      options
    );
  }

  /** `GET /security/advisories/cvrf/severity/{severity}/lastpublished` */
  async getCvrfBySeverityLastPublished(
    severity: Severity,
    range: DateRangeParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      "/security/advisories/cvrf/severity/{severity}/lastpublished",
      { severity },
      { startDate: range.startDate, endDate: range.endDate },
      options
    );
  }

  /** `GET /security/advisories/cvrf/year/{year}` */
  async getCvrfByYear(year: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/security/advisories/cvrf/year/{year}", { year }, {}, options);
  }

  /** `GET /security/advisories/ios?version=` */
  async getIos(version: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/security/advisories/ios", {}, { version }, options);
  }

  /** `GET /security/advisories/iosxe?version=` */
  async getIosXe(version: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/security/advisories/iosxe", {}, { version }, options);
  }

  /** `GET /security/advisories/oval/advisory/{advisory_id}` */
  async getOvalAdvisoryById(advisoryId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/security/advisories/oval/advisory/{advisory_id}", { advisory_id: advisoryId }, {}, options);
  }

  /** `GET /security/advisories/oval/all` */
  async getOvalAll(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/security/advisories/oval/all", {}, {}, options);
  }

  /** `GET /security/advisories/oval/cve/{cve_id}` */
  async getOvalByCve(cveId: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/security/advisories/oval/cve/{cve_id}", { cve_id: cveId }, {}, options);
  }

  /** `GET /security/advisories/oval/latest/{number}` */
  async getOvalLatest(number: number, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/security/advisories/oval/latest/{number}", { number }, {}, options);
  }

  /** `GET /security/advisories/oval/product?product=` */
  async getOvalByProduct(product: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/security/advisories/oval/product", {}, { product }, options);
  }

  /** `GET /security/advisories/oval/severity/{severity}` */
  async getOvalBySeverity(severity: Severity, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/security/advisories/oval/severity/{severity}", { severity }, {}, options);
  }

  /** `GET /security/advisories/oval/severity/{severity}/firstpublished` */
  async getOvalBySeverityFirstPublished(
    severity: Severity,
    range: DateRangeParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      "/security/advisories/oval/severity/{severity}/firstpublished",
      { severity },
      { startDate: range.startDate, endDate: range.endDate },
      options
    );
  }

  /** `GET /security/advisories/oval/severity/{severity}/lastpublished` */
  async getOvalBySeverityLastPublished(
    severity: Severity,
    range: DateRangeParams,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      "/security/advisories/oval/severity/{severity}/lastpublished",
      { severity },
      { startDate: range.startDate, endDate: range.endDate },
      options
    );
  }

  private async request(
    method: string,
    template: string,
    pathParams: PathParams,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<unknown> {
    const path = OrchidClient.expandPath(template, pathParams);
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
