/**
 * Zero-dependency TypeScript SDK for the Patrowl Engines API.
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation declared in the OpenAPI document is implemented here and listed in
 * SDK_ENDPOINTS.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Generic JSON envelope returned by the engine pages. */
export interface ApiResponse {
  page?: string;
  status?: string;
}

/** Risk metadata attached to a finding. */
export interface MetaRisk {
  cvss_base_score?: string[];
  cvss_vector?: string[];
  exploit_available?: string[];
  exploitability_ease?: string[];
  patch_publication_date?: string[];
}

/** External vulnerability references attached to a finding. */
export interface MetaVulnRefs {
  bid?: string[];
  cpe?: string[];
  cve?: string[];
  cwe?: string[];
}

export type FindingSeverity = "info" | "low" | "medium" | "high";

/** A single finding produced by a finished scan. */
export interface Finding {
  confidence?: string;
  description?: string;
  issue_id?: number;
  meta_links?: string[];
  meta_risk?: MetaRisk;
  meta_tags?: string[];
  meta_vuln_refs?: MetaVulnRefs;
  raw?: string;
  severity?: FindingSeverity;
  solution?: string;
  target_addrs?: string[];
  target_proto?: string[];
  timestamp?: string;
  title?: string;
  type?: string;
}

export type AssetCriticity = "low" | "medium" | "high";

export type AssetDatatype =
  | "ip"
  | "ip-range"
  | "ip-subnet"
  | "fqdn"
  | "domain"
  | "url"
  | "keyword"
  | "person"
  | "organisation"
  | "path"
  | "application";

/** One asset targeted by a scan. */
export interface ScanAsset {
  criticity?: AssetCriticity;
  datatype?: AssetDatatype;
  id?: string;
  value?: string;
}

/** Payload accepted by POST /startscan. */
export interface ScanDefinition {
  assets?: ScanAsset[];
  options?: Record<string, unknown>;
  scan_id?: number;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  token?: string;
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
  { method: "GET", path: "/", operationId: "getDefaultPage" },
  { method: "GET", path: "/clean", operationId: "CleanScansPage" },
  { method: "GET", path: "/clean/{scanId}", operationId: "CleanScanPage" },
  { method: "GET", path: "/getfindings/{scanId}", operationId: "GetFindingPage" },
  { method: "GET", path: "/info", operationId: "getInfoPage" },
  { method: "GET", path: "/liveness", operationId: "getLivenessPage" },
  { method: "GET", path: "/readiness", operationId: "getReadinessPage" },
  { method: "GET", path: "/reloadconfig", operationId: "reloadConfigurationPage" },
  { method: "POST", path: "/startscan", operationId: "StartScanPage" },
  { method: "GET", path: "/status", operationId: "StatusScansPage" },
  { method: "GET", path: "/status/{scanId}", operationId: "StatusScanPage" },
  { method: "GET", path: "/stop/{scanId}", operationId: "StopScanPage" },
  { method: "GET", path: "/stopscans", operationId: "StopScansPage" },
  { method: "GET", path: "/test", operationId: "getTestPage" },
];

export const DEFAULT_BASE_URL = "http://patrowl.local";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function sanitizePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function buildUrl(baseUrl: string, path: string, pathParams?: Record<string, string | number>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url.toString();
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

function decodeBody(text: string, contentType: string, status: number, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const looksJson = contentType.toLowerCase().includes("json") || /^\s*[[{]/.test(text);
  if (!looksJson) {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

/**
 * Client for the Patrowl Engines REST API.
 *
 * When a `token` is configured it is sent as a bearer `Authorization` header on
 * every request.
 */
export class PatrowlEnginesClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly token: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.token = options.token;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    opts: { pathParams?: Record<string, string | number>; body?: unknown } = {}
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, opts.pathParams);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(value));
      }
      if (this.token) {
        headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
      }
      let payload: string | undefined;
      if (opts.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = decodeBody(
          text,
          response.headers.get("Content-Type") ?? "",
          response.status,
          response.ok
        );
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

  /** Index page (GET /). */
  getDefaultPage(): Promise<ApiResponse> {
    return this.request<ApiResponse>("GET", "/");
  }

  /** Clean all current scans (GET /clean). */
  cleanScans(): Promise<ApiResponse> {
    return this.request<ApiResponse>("GET", "/clean");
  }

  /** Clean the scan identified by id (GET /clean/{scanId}). */
  cleanScan(scanId: number): Promise<ApiResponse> {
    return this.request<ApiResponse>("GET", "/clean/{scanId}", { pathParams: { scanId } });
  }

  /** Findings of a finished scan (GET /getfindings/{scanId}). */
  getFindings(scanId: number): Promise<Finding[]> {
    return this.request<Finding[]>("GET", "/getfindings/{scanId}", { pathParams: { scanId } });
  }

  /** Engine information page (GET /info). */
  getInfo(): Promise<ApiResponse> {
    return this.request<ApiResponse>("GET", "/info");
  }

  /** Liveness probe (GET /liveness). */
  getLiveness(): Promise<unknown> {
    return this.request<unknown>("GET", "/liveness");
  }

  /** Readiness probe (GET /readiness). */
  getReadiness(): Promise<unknown> {
    return this.request<unknown>("GET", "/readiness");
  }

  /** Reload the engine configuration file (GET /reloadconfig). */
  reloadConfig(): Promise<ApiResponse> {
    return this.request<ApiResponse>("GET", "/reloadconfig");
  }

  /** Start a new scan (POST /startscan). */
  startScan(body: ScanDefinition): Promise<ApiResponse> {
    return this.request<ApiResponse>("POST", "/startscan", { body });
  }

  /** Status of all current scans (GET /status). */
  getStatus(): Promise<ApiResponse> {
    return this.request<ApiResponse>("GET", "/status");
  }

  /** Status of one scan (GET /status/{scanId}). */
  getScanStatus(scanId: number): Promise<ApiResponse> {
    return this.request<ApiResponse>("GET", "/status/{scanId}", { pathParams: { scanId } });
  }

  /** Stop one scan (GET /stop/{scanId}). */
  stopScan(scanId: number): Promise<ApiResponse> {
    return this.request<ApiResponse>("GET", "/stop/{scanId}", { pathParams: { scanId } });
  }

  /** Stop all current scans (GET /stopscans). */
  stopScans(): Promise<ApiResponse> {
    return this.request<ApiResponse>("GET", "/stopscans");
  }

  /** Test page (GET /test). */
  getTestPage(): Promise<unknown> {
    return this.request<unknown>("GET", "/test");
  }
}

export function createClient(options: ClientOptions = {}): PatrowlEnginesClient {
  return new PatrowlEnginesClient(options);
}
