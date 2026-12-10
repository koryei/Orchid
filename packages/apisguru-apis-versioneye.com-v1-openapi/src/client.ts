/**
 * Zero-dependency TypeScript SDK for the VersionEye API V1
 * (`apisguru-apis-versioneye.com-v1-openapi`).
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
  { method: "GET", path: "/api/v1/scans", operationId: "listScans" },
  { method: "GET", path: "/api/v1/scans/{id}", operationId: "getScan" },
  { method: "GET", path: "/api/v1/scans/{id}/files/{file_id}", operationId: "getScanFile" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Fields shared by every project scan record returned by the API. */
export interface ProjectScan {
  readonly id?: string;
  readonly name?: string;
  readonly created_at?: string;
  readonly dependencies_count?: number;
  readonly file_count?: number;
  readonly file_ids?: readonly string[];
  readonly license_unknown_count?: number;
  readonly license_violations_count?: number;
  readonly outdated_count?: number;
  readonly outdated_perc_count?: number;
  readonly post_process?: boolean;
  readonly source?: string;
  readonly sv_count?: number;
  readonly unknown_count?: number;
  readonly [key: string]: unknown;
}

/** Paginated scan listing returned inside the `result` envelope. */
export interface ScansPage {
  readonly current_page?: number;
  readonly max_pages?: number;
  readonly organisation?: string;
  readonly per_page?: number;
  readonly project_filter?: string | null;
  readonly project_scans?: readonly ProjectScan[];
  readonly total_count?: number;
  readonly [key: string]: unknown;
}

/** Top-level envelope of `GET /api/v1/scans`. */
export interface ScansEnvelope {
  readonly result?: ScansPage;
  readonly [key: string]: unknown;
}

/** A single dependency row of a scan file. */
export interface ScanDependency {
  readonly id?: string;
  readonly name?: string;
  readonly language?: string;
  readonly lang_key?: string;
  readonly lang_name?: string;
  readonly version_current?: string;
  readonly version_requested?: string;
  readonly scope?: string;
  readonly outdated?: boolean;
  readonly licenses?: readonly { readonly name?: string; readonly on_license_whitelist?: boolean }[];
  readonly [key: string]: unknown;
}

/** Detailed file object of a scan, as returned by `GET /api/v1/scans/{id}/files/{file_id}`. */
export interface ScanFile {
  readonly id?: string;
  readonly file_name?: string;
  readonly language?: string;
  readonly dependency_manager?: string;
  readonly dependencies?: readonly ScanDependency[];
  readonly dependencies_count?: number;
  readonly current_page?: number;
  readonly max_pages?: number;
  readonly per_page?: number;
  readonly scopes?: readonly string[];
  readonly parsing_errors?: readonly unknown[];
  readonly outdated_perc_count?: number;
  readonly [key: string]: unknown;
}

/** Query parameters accepted by {@link OrchidClient.listScans}. */
export interface ScansParams {
  /** Filters scans by project name. */
  name?: string;
  /** Page size, sent as a string exactly like the API expects. */
  perPage?: string | number;
}

/** Query parameters accepted by {@link OrchidClient.getScanFile}. */
export interface ScanFileParams {
  /** Page size for the dependency listing. */
  perPage?: string | number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `apiKey` header (OpenAPI `api_key` scheme). */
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

const DEFAULT_BASE_URL = "https://www.versioneye.com";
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

function pathSegment(value: string, label: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error(`${label} is required`);
  }
  if (trimmed.includes("..") || trimmed.includes("/") || trimmed.includes("\\")) {
    throw new Error(`Invalid ${label}: path traversal characters are not allowed`);
  }
  return encodeURIComponent(trimmed);
}

function asString(value: string | number | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  return String(value);
}

/**
 * Typed client for the VersionEye API V1.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.VERSIONEYE_API_KEY });
 * const scans = await client.listScans({ perPage: 50 });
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

  /** `GET /api/v1/scans` — retrieves all scans. */
  listScans(params: ScansParams = {}, options: RequestOptions = {}): Promise<ScansEnvelope> {
    return this.request<ScansEnvelope>("GET", "/api/v1/scans", {
      name: params.name,
      per_page: asString(params.perPage),
    }, options);
  }

  /** `GET /api/v1/scans/{id}` — retrieves a project scan result. */
  getScan(id: string, options: RequestOptions = {}): Promise<ProjectScan> {
    return this.request<ProjectScan>("GET", `/api/v1/scans/${pathSegment(id, "scan id")}`, {}, options);
  }

  /** `GET /api/v1/scans/{id}/files/{file_id}` — retrieves a file object with its dependencies. */
  getScanFile(
    id: string,
    fileId: string,
    params: ScanFileParams = {},
    options: RequestOptions = {}
  ): Promise<ScanFile> {
    const path = `/api/v1/scans/${pathSegment(id, "scan id")}/files/${pathSegment(fileId, "file id")}`;
    return this.request<ScanFile>("GET", path, { per_page: asString(params.perPage) }, options);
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
        if (this.apiKey !== undefined) {
          headers.set("apiKey", sanitizeHeaderValue(this.apiKey));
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
