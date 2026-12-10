/**
 * Zero-dependency TypeScript SDK for the OpenFIGI API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type NumberInterval = [number | null, number | null] | null;
export type DateInterval = [string | null, string | null] | null;

export interface MappingJob {
  idType: string;
  idValue: string | number;
  currency?: string | null;
  exchCode?: string | null;
  expiration?: DateInterval;
  maturity?: DateInterval;
  contractSize?: NumberInterval;
  coupon?: NumberInterval;
  includeUnlistedEquities?: boolean | null;
  marketSecDes?: string | null;
  micCode?: string | null;
  optionType?: "Put" | "Call" | null;
  securityType?: string | null;
  securityType2?: string | null;
  stateCode?: string | null;
  strike?: NumberInterval;
}

export interface FigiResult {
  figi: string;
  compositeFIGI?: string | null;
  exchCode?: string | null;
  marketSector?: string | null;
  metadata?: string | null;
  name?: string | null;
  securityDescription?: string | null;
  securityType?: string | null;
  securityType2?: string | null;
  shareClassFIGI?: string | null;
  ticker?: string | null;
}

export interface MappingJobResultFigiList {
  data?: FigiResult[];
}

export interface MappingJobResultFigiNotFound {
  warning?: string;
}

export type MappingJobResult = MappingJobResultFigiList | MappingJobResultFigiNotFound;

export type BulkMappingJob = MappingJob[];
export type BulkMappingJobResult = MappingJobResult[];

export interface MappingValues {
  values?: string[];
}

export type MappingValueKey =
  | "idType"
  | "exchCode"
  | "micCode"
  | "currency"
  | "marketSecDes"
  | "securityType"
  | "securityType2";

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/mapping", operationId: "mapIdentifiers" },
  { method: "GET", path: "/mapping/values/{key}", operationId: "getMappingValues" },
];

const DEFAULT_BASE_URL = "https://api.openfigi.com/v1";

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

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function encodePathSegment(value: string): string {
  if (value === "" || value === "." || value === "..") {
    throw new Error("Invalid path segment");
  }
  return encodeURIComponent(value);
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class OpenFigiClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = { ...(options.headers ?? {}) };
    if (options.apiKey) {
      this.headers["X-OPENFIGI-APIKEY"] = options.apiKey;
    }
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      headers.set("Accept", "application/json");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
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

  /** Map third-party identifiers to FIGIs (POST /mapping). */
  async mapIdentifiers(jobs: BulkMappingJob): Promise<BulkMappingJobResult> {
    if (!Array.isArray(jobs) || jobs.length === 0) {
      throw new Error("jobs must be a non-empty array");
    }
    for (const job of jobs) {
      if (!job.idType || job.idValue === undefined || job.idValue === null || job.idValue === "") {
        throw new Error("each job requires idType and idValue");
      }
    }
    return this.request<BulkMappingJobResult>("POST", "/mapping", {}, jobs);
  }

  /** Get enum-like values for a mapping field (GET /mapping/values/{key}). */
  async getMappingValues(key: MappingValueKey): Promise<MappingValues> {
    return this.request<MappingValues>("GET", `/mapping/values/${encodePathSegment(key)}`, {});
  }
}

export function createClient(options: ClientOptions = {}): OpenFigiClient {
  return new OpenFigiClient(options);
}
