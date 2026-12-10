/**
 * Zero-dependency TypeScript SDK for the Discovery Market Research API
 * (`apisguru-apis-gsa.gov-0.1-swagger`).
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
  { method: "GET", path: "/api/contracts/", operationId: "List_Contracts_GET" },
  { method: "GET", path: "/api/metadata/", operationId: "Metadata_GET" },
  { method: "GET", path: "/api/naics/", operationId: "List_Naics_GET" },
  { method: "GET", path: "/api/vendor/{duns}", operationId: "Get_Vendor_GET" },
  { method: "GET", path: "/api/vendors/", operationId: "List_Vendors_GET" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameters accepted by {@link OrchidClient.listContracts}. */
export interface ContractsParams {
  /** A 9-digit DUNS number that uniquely identifies a vendor (required). */
  duns: string;
  /** A six digit NAICS code used to filter by contracts with a certain NAICS. */
  naics?: string;
  /** A field to sort on: date, status, agency or amount. */
  sort?: string;
  /** Sort direction: asc or desc. */
  direction?: string;
  /** The page to start on (results paginate in increments of 100, begins at 1). */
  page?: string;
}

/** Parameters accepted by {@link OrchidClient.listVendors}. */
export interface VendorsParams {
  /** A six digit NAICS code (required). */
  naics: string;
  /** Two-character setaside codes, e.g. `["A6", "A5"]`. */
  setasides?: readonly string[] | string;
  /** Either `oasis` or `oasissb`. */
  vehicle?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `api_key` query parameter. */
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

const DEFAULT_BASE_URL = "https://discovery.gsa.gov";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DUNS_PATTERN = /^\d{9}$/;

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

function encodePathSegment(value: string): string {
  return encodeURIComponent(value);
}

function normalizeSetasides(setasides: readonly string[] | string | undefined): string | undefined {
  if (setasides === undefined) {
    return undefined;
  }
  if (typeof setasides === "string") {
    return setasides;
  }
  return setasides.join(",");
}

/**
 * Typed client for the Discovery Market Research API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const metadata = await client.getMetadata();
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
    if (this.apiKey !== undefined && !url.searchParams.has("api_key")) {
      url.searchParams.set("api_key", this.apiKey);
    }
    return url;
  }

  /** `GET /api/contracts/` — contract history from FPDS for a vendor. */
  async listContracts(params: ContractsParams, options: RequestOptions = {}): Promise<unknown> {
    if (!DUNS_PATTERN.test(params.duns)) {
      throw new Error("duns must be a 9-digit DUNS number");
    }
    return this.request<unknown>(
      "GET",
      "/api/contracts/",
      {
        duns: params.duns,
        naics: params.naics,
        sort: params.sort,
        direction: params.direction,
        page: params.page,
      },
      options
    );
  }

  /** `GET /api/metadata/` — metadata for the most recent SAM and FPDS data loads. */
  async getMetadata(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/api/metadata/", {}, options);
  }

  /** `GET /api/naics/` — every NAICS code relevant to the OASIS family of vehicles. */
  async listNaics(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/api/naics/", {}, options);
  }

  /** `GET /api/vendor/{duns}` — a single vendor by 9 digit DUNS number. */
  async getVendor(duns: string, options: RequestOptions = {}): Promise<unknown> {
    if (!DUNS_PATTERN.test(duns)) {
      throw new Error("duns must be a 9-digit DUNS number");
    }
    return this.request<unknown>("GET", `/api/vendor/${encodePathSegment(duns)}`, {}, options);
  }

  /** `GET /api/vendors/` — vendors filtered by NAICS code (and optional setasides/vehicle). */
  async listVendors(params: VendorsParams, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      "/api/vendors/",
      {
        naics: params.naics,
        setasides: normalizeSetasides(params.setasides),
        vehicle: params.vehicle,
      },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
