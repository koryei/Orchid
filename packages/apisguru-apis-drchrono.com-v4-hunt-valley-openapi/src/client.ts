/**
 * Zero-dependency TypeScript SDK for the drchrono v4 (Hunt Valley) API
 * (`apisguru-apis-drchrono.com-v4-hunt-valley-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ENDPOINTS, type EndpointSpec } from "./endpoints";

export type { EndpointSpec };

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  /** Values substituted into `{placeholder}` segments of the path. */
  readonly pathParams?: Readonly<Record<string, string | number>>;
  /** Query-string parameters; empty, `null` and `undefined` values are dropped. */
  readonly query?: Readonly<Record<string, QueryValue>>;
  /** JSON request body. */
  readonly body?: unknown;
  /** Extra headers merged into this call only. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Caller abort signal, forwarded to the in-flight request. */
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  readonly baseUrl?: string;
  /** OAuth 2.0 bearer token sent as `Authorization: Bearer <token>`. */
  readonly accessToken?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetcher?: FetchLike;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
}

/** Error thrown for non-2xx responses. */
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

const DEFAULT_BASE_URL = "https://app.drchrono.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PLACEHOLDER = /\{([^{}]+)\}/g;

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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function backoffDelay(retryAfter: number, baseDelayMs: number, attempt: number): number {
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 5_000);
  }
  return baseDelayMs * 2 ** (attempt - 1);
}

/** Names of the `{placeholder}` segments of an OpenAPI path template. */
export function pathParameterNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PLACEHOLDER)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/**
 * Typed client for the drchrono v4 (Hunt Valley) API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const patients = await client.call("patients_list", { query: { page_size: 10 } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly fetcher: FetchLike;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.fetcher = options.fetcher ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
  }

  /** All operations exposed by this SDK. */
  get operations(): readonly EndpointSpec[] {
    return ENDPOINTS;
  }

  /** Look up an operation by its OpenAPI `operationId`. */
  findOperation(operationId: string): EndpointSpec | undefined {
    return ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
  }

  /** Build a same-origin URL for an endpoint path template. */
  buildUrl(
    path: string,
    pathParams: Readonly<Record<string, string | number>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    if (!path.startsWith("/")) {
      throw new Error(`Endpoint path must be absolute: ${path}`);
    }
    const resolved = path.replace(PLACEHOLDER, (_match: string, name: string): string => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter "${name}" for ${path}`);
      }
      return encodeURIComponent(String(value));
    });
    if (resolved.includes("{")) {
      throw new Error(`Unresolved path parameter in ${path}`);
    }
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute an operation by its OpenAPI `operationId`. */
  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const endpoint = this.findOperation(operationId);
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, options);
  }

  /** Execute a raw `(method, path)` pair of the OpenAPI document. */
  async request<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.pathParams, options.query);
    const verb = method.toUpperCase();
    let attempt = 0;
    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        headers.set("Accept", "application/json");
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let body: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(options.body);
        }
        const response = await this.fetcher(url.toString(), {
          method: verb,
          headers,
          body,
          signal: controller.signal,
        });
        const payload = parseBody(await response.text());
        if (response.ok) {
          return payload as T;
        }
        const retryAfter = Number(response.headers.get("Retry-After") ?? "");
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(backoffDelay(retryAfter, this.baseDelayMs, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${verb} ${path}`, response.status, payload);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        attempt += 1;
        await sleep(this.baseDelayMs * attempt);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
