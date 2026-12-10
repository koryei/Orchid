/**
 * Zero-dependency TypeScript SDK for the Web Security Scanner API (v1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";

export { SDK_ENDPOINTS, type EndpointSpec };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A JSON object as returned by the Web Security Scanner API. */
export type JsonObject = Record<string, unknown>;

/** A ScanConfig resource (`components.schemas.ScanConfig`). */
export interface ScanConfig extends JsonObject {
  name?: string;
  displayName?: string;
  startingUrls?: string[];
  maxQps?: number;
  managedScan?: boolean;
  staticIpScan?: boolean;
}

/** A ScanRun resource (`components.schemas.ScanRun`). */
export interface ScanRun extends JsonObject {
  name?: string;
  executionState?: "EXECUTION_STATE_UNSPECIFIED" | "QUEUED" | "SCANNING" | "FINISHED";
  resultState?: "RESULT_STATE_UNSPECIFIED" | "SUCCESS" | "ERROR" | "KILLED";
  progressPercent?: number;
  hasVulnerabilities?: boolean;
}

/** A Finding resource (`components.schemas.Finding`). */
export interface Finding extends JsonObject {
  name?: string;
  findingType?: string;
  severity?: "SEVERITY_UNSPECIFIED" | "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  trackingId?: string;
  finalUrl?: string;
}

/** Constructor options for {@link WebSecurityScannerClient}. */
export interface ClientOptions {
  /** API root; defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  /** Query parameters appended to the request URL. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Caller cancellation signal. */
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

const DEFAULT_BASE_URL = "https://websecurityscanner.googleapis.com/";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
/** Characters allowed in one path segment of a resource name. */
const SAFE_SEGMENT = /^[A-Za-z0-9._~!$&'()*+,;=:@-]+$/;
const DOT_SEGMENT = /^\.{1,2}$/;
const CRLF = /[\r\n\u0000]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Sanitise a path parameter. Google resource names are slash-separated
 * (`projects/p/scanConfigs/c`), so each segment is validated against a strict
 * allowlist that rejects traversal, encoded separators and control characters.
 */
function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment.length === 0 || DOT_SEGMENT.test(segment) || !SAFE_SEGMENT.test(segment)) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  return segments.join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Web Security Scanner API.
 *
 * @example
 * const client = new WebSecurityScannerClient({ accessToken });
 * const configs = await client.listScanConfigs("projects/demo");
 */
export class WebSecurityScannerClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", sanitizeHeaderValue(this.apiKey));
    }
    return url;
  }

  /** Look up the manifest entry for an operation id. */
  endpoint(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Execute any operation of the API by id with path, query and body inputs. */
  async call<T = JsonObject>(
    operationId: string,
    params: {
      path?: Record<string, PathValue>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(endpoint.method, endpoint.path, params.path ?? {}, {
      query: params.query,
      body: params.body,
      signal: params.signal,
    });
  }

  /** `DELETE /v1/{name}` (`websecurityscanner.projects.scanConfigs.delete`). */
  deleteScanConfig(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1/{name}", { name }, options);
  }

  /** `GET /v1/{name}` (`websecurityscanner.projects.scanConfigs.scanRuns.findings.get`). */
  getFinding(name: string, options: RequestOptions = {}): Promise<Finding> {
    return this.request<Finding>("GET", "/v1/{name}", { name }, options);
  }

  /** `PATCH /v1/{name}` (`websecurityscanner.projects.scanConfigs.patch`). */
  patchScanConfig(name: string, options: RequestOptions = {}): Promise<ScanConfig> {
    return this.request<ScanConfig>("PATCH", "/v1/{name}", { name }, options);
  }

  /** `POST /v1/{name}:start` (`websecurityscanner.projects.scanConfigs.start`). */
  startScanRun(name: string, options: RequestOptions = {}): Promise<ScanRun> {
    return this.request<ScanRun>("POST", "/v1/{name}:start", { name }, options);
  }

  /** `POST /v1/{name}:stop` (`websecurityscanner.projects.scanConfigs.scanRuns.stop`). */
  stopScanRun(name: string, options: RequestOptions = {}): Promise<ScanRun> {
    return this.request<ScanRun>("POST", "/v1/{name}:stop", { name }, options);
  }

  /** `GET /v1/{parent}/crawledUrls` (`websecurityscanner.projects.scanConfigs.scanRuns.crawledUrls.list`). */
  listCrawledUrls(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/crawledUrls", { parent }, options);
  }

  /** `GET /v1/{parent}/findingTypeStats` (`websecurityscanner.projects.scanConfigs.scanRuns.findingTypeStats.list`). */
  listFindingTypeStats(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/findingTypeStats", { parent }, options);
  }

  /** `GET /v1/{parent}/findings` (`websecurityscanner.projects.scanConfigs.scanRuns.findings.list`). */
  listFindings(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/findings", { parent }, options);
  }

  /** `GET /v1/{parent}/scanConfigs` (`websecurityscanner.projects.scanConfigs.list`). */
  listScanConfigs(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/scanConfigs", { parent }, options);
  }

  /** `POST /v1/{parent}/scanConfigs` (`websecurityscanner.projects.scanConfigs.create`). */
  createScanConfig(parent: string, options: RequestOptions = {}): Promise<ScanConfig> {
    return this.request<ScanConfig>("POST", "/v1/{parent}/scanConfigs", { parent }, options);
  }

  /** `GET /v1/{parent}/scanRuns` (`websecurityscanner.projects.scanConfigs.scanRuns.list`). */
  listScanRuns(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/scanRuns", { parent }, options);
  }

  /** Low-level request helper used by {@link call} and the typed methods. */
  async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.status);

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

/** Convenience factory mirroring `new WebSecurityScannerClient(options)`. */
export function createClient(options: ClientOptions = {}): WebSecurityScannerClient {
  return new WebSecurityScannerClient(options);
}
