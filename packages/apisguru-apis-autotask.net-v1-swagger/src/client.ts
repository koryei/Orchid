/**
 * Zero-dependency TypeScript SDK for the Datto | Autotask PSA REST API
 * (`apisguru-apis-autotask.net-v1-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ENDPOINT_TABLE } from "./endpoint-data";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link AutotaskClient}. */
export interface ClientOptions {
  /** API root; defaults to the Autotask REST host. */
  baseUrl?: string;
  /** `ApiIntegrationCode` header value. */
  integrationCode?: string;
  /** `UserName` header value. */
  username?: string;
  /** `Secret` header value. */
  secret?: string;
  /** Optional `ImpersonationResourceId` header value. */
  impersonationResourceId?: string;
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
  /** Values substituted into `{placeholder}` path segments. */
  pathParams?: Record<string, string | number>;
  /** Query-string parameters; empty values are dropped. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Per-call headers. */
  headers?: Record<string, string>;
  /** Caller abort signal forwarded to the request. */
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

const DEFAULT_BASE_URL = "https://webservices5.autotask.net/ATServicesRest";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const FORBIDDEN_HEADERS = new Set<string>(["host", "content-length", "connection", "transfer-encoding"]);

function deriveOperationId(method: string, path: string): string {
  const slug = path
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  return `${method.toLowerCase()}_${slug}`;
}

function parseEndpointTable(table: string): EndpointSpec[] {
  const endpoints: EndpointSpec[] = [];
  for (const line of table.split("\n")) {
    const parts = line.split("\t");
    const path = parts[0];
    const methods = parts[1];
    if (path === undefined || path.length === 0 || methods === undefined) {
      continue;
    }
    for (const method of methods.split(",")) {
      const upper = method.toUpperCase();
      endpoints.push({ method: upper, path, operationId: deriveOperationId(upper, path) });
    }
  }
  return endpoints;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = parseEndpointTable(ENDPOINT_TABLE);

const ENDPOINT_KEYS: ReadonlySet<string> = new Set(
  SDK_ENDPOINTS.map((endpoint): string => `${endpoint.method} ${endpoint.path}`)
);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeader(name: string, value: string): string {
  if (/[\r\n]/.test(name) || /[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header");
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Forbidden header: ${name}`);
  }
  return value;
}

function fillPath(template: string, params?: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, rawKey: string): string => {
    const key = rawKey.trim();
    if (params === undefined || !Object.prototype.hasOwnProperty.call(params, key)) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const value = String(params[key]);
    if (/[/\\]/.test(value) || value === "." || value === "..") {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function parsePayload(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const header = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(header) && header > 0) {
    return Math.min(header * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Typed client for the Autotask PSA REST API.
 *
 * @example
 * const client = new AutotaskClient({ integrationCode, username, secret });
 * const version = await client.get("/VersionInformation");
 */
export class AutotaskClient {
  readonly baseUrl: string;
  readonly endpoints: readonly EndpointSpec[];
  private readonly integrationCode: string | undefined;
  private readonly username: string | undefined;
  private readonly secret: string | undefined;
  private readonly impersonationResourceId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.endpoints = SDK_ENDPOINTS;
    this.integrationCode = options.integrationCode;
    this.username = options.username;
    this.secret = options.secret;
    this.impersonationResourceId = options.impersonationResourceId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** True when `(method, path)` is defined by the OpenAPI document. */
  hasEndpoint(method: string, path: string): boolean {
    return ENDPOINT_KEYS.has(`${method.toUpperCase()} ${path}`);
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
      if (UNSAFE_KEYS.has(key)) {
        continue;
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Call an endpoint after verifying it exists in the OpenAPI document. */
  async callOperation<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const upper = method.toUpperCase();
    if (!ENDPOINT_KEYS.has(`${upper} ${path}`)) {
      throw new Error(`Unknown endpoint: ${upper} ${path}`);
    }
    return this.request<T>(upper, path, options);
  }

  /** Generic request; path placeholders are filled from `options.pathParams`. */
  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(fillPath(path, options.pathParams), options.query);
    const headers = this.buildHeaders(options.headers);
    const body = options.body === undefined ? undefined : JSON.stringify(options.body);
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => {
        controller.abort();
      };
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parsePayload(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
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

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${path}`);
  }

  /** `GET` helper. */
  get<T>(path: string, options: RequestOptions = {}): Promise<T> {
    return this.callOperation<T>("GET", path, options);
  }

  /** `POST` helper. */
  post<T>(path: string, options: RequestOptions = {}): Promise<T> {
    return this.callOperation<T>("POST", path, options);
  }

  /** `PUT` helper. */
  put<T>(path: string, options: RequestOptions = {}): Promise<T> {
    return this.callOperation<T>("PUT", path, options);
  }

  /** `PATCH` helper. */
  patch<T>(path: string, options: RequestOptions = {}): Promise<T> {
    return this.callOperation<T>("PATCH", path, options);
  }

  /** `DELETE` helper. */
  delete<T>(path: string, options: RequestOptions = {}): Promise<T> {
    return this.callOperation<T>("DELETE", path, options);
  }

  /** `GET {entity}/query?search=...` semantic helper. */
  queryEntity<T>(entityPath: string, search: string, options: RequestOptions = {}): Promise<T> {
    return this.get<T>(`${entityPath}/query`, { ...options, query: { ...options.query, search } });
  }

  private buildHeaders(extra?: Record<string, string>): Headers {
    const headers = new Headers();
    const put = (name: string, value: string | undefined): void => {
      if (value !== undefined && value !== "") {
        headers.set(name, sanitizeHeader(name, value));
      }
    };
    put("ApiIntegrationCode", this.integrationCode);
    put("UserName", this.username);
    put("Secret", this.secret);
    put("ImpersonationResourceId", this.impersonationResourceId);
    for (const [name, value] of Object.entries(this.headers)) {
      put(name, value);
    }
    for (const [name, value] of Object.entries(extra ?? {})) {
      put(name, value);
    }
    headers.set("Accept", "application/json");
    return headers;
  }
}

/** Convenience factory mirroring `new AutotaskClient(options)`. */
export function createClient(options: ClientOptions = {}): AutotaskClient {
  return new AutotaskClient(options);
}
