/**
 * Zero-dependency TypeScript SDK for the CHANGE API v1
 * (`apisguru-apis-change.local-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`,
 * `TextEncoder` and `btoa`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/api/v1/donations/carbon_calculate",
    operationId: "calculateShippingCarbonOffset",
  },
  { method: "GET", path: "/api/v1/donations/carbon_stats", operationId: "getCarbonOffsetStats" },
  { method: "POST", path: "/api/v1/donations/create", operationId: "createDonation" },
  {
    method: "GET",
    path: "/api/v1/donations/crypto_calculate",
    operationId: "calculateCryptoCarbonOffset",
  },
  { method: "GET", path: "/api/v1/donations/index", operationId: "listDonations" },
  { method: "GET", path: "/api/v1/donations/show", operationId: "getDonation" },
  { method: "GET", path: "/api/v1/nonprofits/list", operationId: "searchNonprofits" },
  { method: "GET", path: "/api/v1/nonprofits/show", operationId: "getNonprofit" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Primary transportation method of a shipment. */
export type TransportationMethod = "air" | "truck" | "rail" | "sea";

/** Currency of an offset cryptocurrency transaction. */
export type CryptoCurrency = "eth" | "btc";

/** Who funds a donation. */
export type FundingSource = "merchant" | "customer";

/** Query parameters of `GET /api/v1/donations/carbon_calculate`. */
export interface CarbonCalculateParams {
  readonly origin_address?: number;
  readonly destination_address?: number;
  readonly distance_mi?: number;
  readonly weight_lb: number;
  readonly transportation_method?: TransportationMethod;
}

/** Query parameters of `GET /api/v1/donations/carbon_stats`. */
export interface CarbonStatsParams {
  readonly id?: number;
}

/** Query parameters of `POST /api/v1/donations/create`. */
export interface CreateDonationParams {
  readonly amount: string;
  readonly nonprofit_id: string;
  readonly funding_source: FundingSource;
  readonly zip_code?: string;
}

/** Query parameters of `GET /api/v1/donations/crypto_calculate`. */
export interface CryptoCalculateParams {
  readonly count?: number;
  readonly currency: CryptoCurrency;
}

/** Query parameters of `GET /api/v1/donations/index`. */
export interface DonationIndexParams {
  readonly page?: number;
}

/** Query parameters of `GET /api/v1/donations/show`. */
export interface DonationShowParams {
  readonly id: string;
}

/** Query parameters of `GET /api/v1/nonprofits/list`. */
export interface NonprofitListParams {
  readonly name?: string;
  readonly page?: number;
}

/** Query parameters of `GET /api/v1/nonprofits/show`. */
export interface NonprofitShowParams {
  readonly id: string;
}

/** Response of the carbon calculation endpoints. */
export interface CarbonCalculation {
  readonly amount: number;
  readonly nonprofit_id: string;
}

/** Response of `GET /api/v1/donations/carbon_stats`. */
export interface CarbonStats {
  readonly amount: number;
  readonly co2_tonnes_offset: number;
  readonly trees: number;
}

/** Response of `POST /api/v1/donations/create` and `GET /api/v1/donations/show`. */
export interface Donation {
  readonly amount: number;
  readonly external_id: string | null;
  readonly id: string;
  readonly live_mode: boolean;
  readonly merchant_id: string;
  readonly nonprofit_id: string;
  readonly order_value: number | null;
  readonly zip_code: string | null;
}

/** One row of the paginated donation listing. */
export interface DonationRecord {
  readonly amount: number;
  readonly created_at: string;
  readonly customer_funded: boolean;
  readonly external_id: string | null;
  readonly id: number;
  readonly invoice_id: number;
  readonly merchant_id: number;
  readonly nonprofit_id: number;
  readonly order_value: number | null;
  readonly public_id: string;
  readonly region: string | null;
  readonly sandbox: boolean;
  readonly updated_at: string;
  readonly zip_code: string | null;
}

/** Response of `GET /api/v1/donations/index`. */
export interface DonationPage {
  readonly donations: readonly DonationRecord[];
  readonly page: number;
}

/** One nonprofit of the CHANGE network. */
export interface Nonprofit {
  readonly address_line: string;
  readonly city: string;
  readonly classification: string;
  readonly ein: string;
  readonly icon_url: string;
  readonly id: string;
  readonly last_verified_at: string | null;
  readonly memo: string | null;
  readonly mission: string;
  readonly name: string;
  readonly state: string;
  readonly website: string;
  readonly zip_code: string;
}

/** Response of `GET /api/v1/nonprofits/list`. */
export interface NonprofitPage {
  readonly nonprofits: readonly Nonprofit[];
  readonly page: number;
}

/** Structured error payload returned by the API. */
export interface ApiErrorBody {
  readonly code?: string;
  readonly detail?: string;
  readonly status?: number;
  readonly title?: string;
}

/** Constructor options for {@link ChangeClient}. */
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
  /** HTTP basic auth credentials. */
  username?: string;
  password?: string;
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

const DEFAULT_BASE_URL = "https://api.getchange.io";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeBasicAuth(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

function toQuery(params: object | undefined): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  if (!params) {
    return query;
  }
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  return query;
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
 * Typed client for the CHANGE API v1.
 *
 * @example
 * const client = new ChangeClient();
 * const stats = await client.getCarbonStats({});
 */
export class ChangeClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly authorization: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.authorization =
      options.username === undefined
        ? undefined
        : encodeBasicAuth(options.username, options.password ?? "");
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /api/v1/donations/carbon_calculate` — offset a physical shipment. */
  async calculateCarbonOffset(
    params: CarbonCalculateParams,
    options: RequestOptions = {}
  ): Promise<CarbonCalculation> {
    return this.request<CarbonCalculation>(
      "GET",
      "/api/v1/donations/carbon_calculate",
      toQuery(params),
      options
    );
  }

  /** `GET /api/v1/donations/carbon_stats` — carbon offset impact stats. */
  async getCarbonStats(
    params: CarbonStatsParams = {},
    options: RequestOptions = {}
  ): Promise<CarbonStats> {
    return this.request<CarbonStats>(
      "GET",
      "/api/v1/donations/carbon_stats",
      toQuery(params),
      options
    );
  }

  /** `POST /api/v1/donations/create` — create a donation to any nonprofit. */
  async createDonation(
    params: CreateDonationParams,
    options: RequestOptions = {}
  ): Promise<Donation> {
    return this.request<Donation>("POST", "/api/v1/donations/create", toQuery(params), options);
  }

  /** `GET /api/v1/donations/crypto_calculate` — offset a crypto transaction. */
  async calculateCryptoOffset(
    params: CryptoCalculateParams,
    options: RequestOptions = {}
  ): Promise<CarbonCalculation> {
    return this.request<CarbonCalculation>(
      "GET",
      "/api/v1/donations/crypto_calculate",
      toQuery(params),
      options
    );
  }

  /** `GET /api/v1/donations/index` — paginated list of your donations. */
  async listDonations(
    params: DonationIndexParams = {},
    options: RequestOptions = {}
  ): Promise<DonationPage> {
    return this.request<DonationPage>(
      "GET",
      "/api/v1/donations/index",
      toQuery(params),
      options
    );
  }

  /** `GET /api/v1/donations/show` — retrieve one donation. */
  async getDonation(params: DonationShowParams, options: RequestOptions = {}): Promise<Donation> {
    return this.request<Donation>("GET", "/api/v1/donations/show", toQuery(params), options);
  }

  /** `GET /api/v1/nonprofits/list` — paginated nonprofit search. */
  async searchNonprofits(
    params: NonprofitListParams = {},
    options: RequestOptions = {}
  ): Promise<NonprofitPage> {
    return this.request<NonprofitPage>(
      "GET",
      "/api/v1/nonprofits/list",
      toQuery(params),
      options
    );
  }

  /** `GET /api/v1/nonprofits/show` — retrieve one nonprofit. */
  async getNonprofit(
    params: NonprofitShowParams,
    options: RequestOptions = {}
  ): Promise<Nonprofit> {
    return this.request<Nonprofit>("GET", "/api/v1/nonprofits/show", toQuery(params), options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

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
        if (this.authorization !== undefined) {
          headers.set("Authorization", this.authorization);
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

/** Convenience factory mirroring `new ChangeClient(options)`. */
export function createClient(options: ClientOptions = {}): ChangeClient {
  return new ChangeClient(options);
}
