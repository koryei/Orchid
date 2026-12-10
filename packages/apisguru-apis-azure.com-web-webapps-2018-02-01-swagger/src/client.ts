/**
 * Zero-dependency TypeScript SDK for the Azure WebApps API
 * (`apisguru-apis-azure.com-web-webapps-2018-02-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Every operation of the OpenAPI document is reachable
 * through {@link OrchidClient.call} and the typed {@link OrchidClient.operations}
 * map, and the full inventory is exported as {@link SDK_ENDPOINTS}.
 */
import { OPERATION_TABLE } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_TABLE.map(
  ([method, path, operationId]): EndpointSpec => ({ method, path, operationId })
);

/** Union of every operation id declared by the OpenAPI document. */
export type OperationId = (typeof OPERATION_TABLE)[number][2];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path or query parameter. */
export type ParamValue = string | number | boolean | null | undefined;

/** Parameters accepted by a single operation call. */
export interface OperationParams {
  /** Values substituted into `{placeholder}` path segments. */
  readonly path?: Readonly<Record<string, ParamValue>>;
  /** Values appended to the query string. */
  readonly query?: Readonly<Record<string, ParamValue>>;
  /** JSON request body for operations that accept one. */
  readonly body?: unknown;
  /** Extra per-call headers. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Caller cancellation signal. */
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Azure Resource Manager endpoint. */
  readonly baseUrl?: string;
  /** `api-version` query value injected into every ARM request. */
  readonly apiVersion?: string;
  /** Extra headers merged into every request (e.g. `Authorization`). */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** A typed operation function bound to an {@link OrchidClient}. */
export type OperationCall = <T = unknown>(params?: OperationParams) => Promise<T>;

/** Every operation of the API as a typed callable, keyed by operation id. */
export type OperationMap = { readonly [K in OperationId]: OperationCall };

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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-02-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set<string>(["__proto__", "constructor", "prototype"]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function assertSafeKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Rejected unsafe parameter name: ${key}`);
  }
}

function sanitizeValue(key: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Rejected CRLF in value for "${key}"`);
  }
  return value;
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
 * Typed client for the Azure WebApps API.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: `Bearer ${token}` } });
 * const apps = await client.call("WebApps_List", { path: { subscriptionId } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly operations: OperationMap;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.operations = this.buildOperationMap();
  }

  private buildOperationMap(): OperationMap {
    const entries: [string, OperationCall][] = [];
    for (const [, , operationId] of OPERATION_TABLE) {
      const call: OperationCall = <T>(params?: OperationParams): Promise<T> =>
        this.call<T>(operationId, params);
      entries.push([operationId, call]);
    }
    const map = Object.fromEntries(entries) as Record<string, OperationCall>;
    return map as unknown as OperationMap;
  }

  /** Look up the OpenAPI operation metadata for an operation id. */
  describe(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, ParamValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (!url.searchParams.has("api-version")) {
      url.searchParams.set("api-version", this.apiVersion);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeKey(key);
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, sanitizeValue(key, String(value)));
      }
    }
    return url;
  }

  /** Execute one operation by id with path/query/body parameters. */
  async call<T = unknown>(operationId: string, params: OperationParams = {}): Promise<T> {
    const { method, path } = this.describe(operationId);
    const resolved = this.resolvePath(path, params.path);
    const url = this.buildUrl(resolved, params.query);
    return this.request<T>(method, url, params);
  }

  private resolvePath(path: string, values: Readonly<Record<string, ParamValue>> = {}): string {
    const resolved = path.replace(/\{([^}]+)\}/g, (match: string, rawKey: string): string => {
      const key = rawKey;
      assertSafeKey(key);
      const value = values[key];
      if (value === undefined || value === null || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      const text = sanitizeValue(key, String(value));
      if (text.includes("..") || text.includes("/")) {
        throw new Error(`Rejected unsafe path parameter "${key}"`);
      }
      return encodeURIComponent(text);
    });
    if (resolved.includes("{")) {
      throw new Error(`Unresolved path parameter in ${path}`);
    }
    return resolved;
  }

  private async request<T>(method: string, url: URL, params: OperationParams): Promise<T> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...(params.headers ?? {}) })) {
          headers.set(key, sanitizeValue(key, value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (params.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(params.body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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
        params.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
