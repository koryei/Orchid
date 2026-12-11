/**
 * Zero-dependency TypeScript SDK for the NetBox API
 * (`apisguru-apis-netboxdemo.com-2.8-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ENDPOINTS, type EndpointSpec } from "./endpoints";

export type { EndpointSpec } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINTS.map((endpoint) => ({
  method: endpoint.method,
  path: endpoint.path,
  operationId: endpoint.operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loosely typed JSON object returned by NetBox. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 20). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Arguments accepted by {@link OrchidClient.call}. */
export interface CallArgs {
  /** Values for `{placeholders}` in the endpoint path. */
  pathParams?: Record<string, string | number>;
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Per-call signal. */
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

/** Paginated list envelope used by NetBox list endpoints. */
export interface Paginated<T> {
  readonly count: number;
  readonly next: string | null;
  readonly previous: string | null;
  readonly results: readonly T[];
}

export const DEFAULT_BASE_URL = "https://netboxdemo.com/api";

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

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
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, text);
    return text;
  }
}

function encodePathParam(value: string | number): string {
  const raw = String(value);
  if (/[/\\\u0000]/.test(raw) || raw.includes("..")) {
    throw new Error("Invalid path parameter value");
  }
  return encodeURIComponent(raw);
}

/** Reject request paths that could retarget the request to another host. */
function assertRelativePath(path: string): void {
  if (path.includes("://") || path.includes("\\") || path.startsWith("//")) {
    throw new Error("Absolute URLs are not allowed in request paths (SSRF blocked)");
  }
}

/**
 * Typed, table-driven client for the NetBox API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.NETBOX_TOKEN });
 * const sites = await client.call("dcim_sites_list", { query: { limit: 10 } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    assertRelativePath(relative);
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Resolve an endpoint template into a concrete request path. */
  resolvePath(path: string, pathParams?: Record<string, string | number>): string {
    return path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams?.[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodePathParam(value);
    });
  }

  /** Invoke an operation by its OpenAPI operation id. */
  async call<T = unknown>(operationId: string, args: CallArgs = {}): Promise<T> {
    const endpoint: EndpointSpec | undefined = ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    const path = this.resolvePath(endpoint.path, args.pathParams);
    return this.request<T>(endpoint.method, path, args.query ?? {}, args.body, args.signal);
  }

  /** Invoke an operation described by a method, path template and optional params. */
  async requestEndpoint<T = unknown>(
    method: string,
    pathTemplate: string,
    args: CallArgs = {}
  ): Promise<T> {
    const path = this.resolvePath(pathTemplate, args.pathParams);
    return this.request<T>(method, path, args.query ?? {}, args.body, args.signal);
  }

  /** Low-level JSON request with retries, timeouts and abort forwarding. */
  async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> = {},
    body?: unknown,
    signal?: AbortSignal
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token) headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) return parsed as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) throw lastError;
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
