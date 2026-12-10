/**
 * Zero-dependency TypeScript SDK for the Daymet Single Pixel Extraction Tool API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type DaymetFormat = "csv" | "json";

export interface DaymetQueryParams {
  /** Latitude component of location, in decimal degrees. */
  lat: number;
  /** Longitude component of location, in decimal degrees. */
  lon: number;
  /** Daymet daily weather variables, for example tmax, tmin, prcp, dayl, srad, swe, vp. */
  vars?: readonly string[];
  /** Subset on years, for example 2010, 2011. */
  years?: readonly string[];
  /** Subset on dates (start date), ISO `YYYY-MM-DD`. */
  start?: string;
  /** Subset on dates (end date), ISO `YYYY-MM-DD`. */
  end?: string;
  /** Data retrieval format. */
  format: DaymetFormat;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/api/data", operationId: "get_api_data" },
  { method: "GET", path: "/preview", operationId: "get_preview" },
  { method: "GET", path: "/send/saveData", operationId: "get_send_saveData" },
  { method: "GET", path: "/visualize", operationId: "get_visualize" },
];

const DEFAULT_BASE_URL = "https://daymet.ornl.gov/single-pixel";
const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = parseBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function joinList(values: readonly string[] | undefined): string | undefined {
  if (!values || values.length === 0) return undefined;
  return values.join(",");
}

function toQuery(params: DaymetQueryParams): Record<string, string | undefined> {
  if (!Number.isFinite(params.lat) || !Number.isFinite(params.lon)) {
    throw new Error("lat and lon must be finite numbers");
  }
  if (params.format !== "csv" && params.format !== "json") {
    throw new Error(`Unsupported format: ${String(params.format)}`);
  }
  return {
    lat: String(params.lat),
    lon: String(params.lon),
    vars: joinList(params.vars),
    years: joinList(params.years),
    start: params.start,
    end: params.end,
    format: params.format,
  };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class DaymetClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request(method: string, path: string, params: DaymetQueryParams): Promise<string> {
    const url = buildUrl(this.baseUrl, path, toQuery(params));
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        if (response.ok) {
          return text;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, text);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Download Daymet data for a single point (GET /api/data). */
  async downloadData(params: DaymetQueryParams): Promise<string> {
    return this.request("GET", "/api/data", params);
  }

  /** Preview Daymet data as an HTML table (GET /preview). */
  async previewData(params: DaymetQueryParams): Promise<string> {
    return this.request("GET", "/preview", params);
  }

  /** Download Daymet data through the save endpoint (GET /send/saveData). */
  async saveData(params: DaymetQueryParams): Promise<string> {
    return this.request("GET", "/send/saveData", params);
  }

  /** Visualize Daymet data with Plotly (GET /visualize). */
  async visualizeData(params: DaymetQueryParams): Promise<string> {
    return this.request("GET", "/visualize", params);
  }
}

export function createClient(options: ClientOptions = {}): DaymetClient {
  return new DaymetClient(options);
}
