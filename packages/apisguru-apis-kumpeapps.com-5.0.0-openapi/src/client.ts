/**
 * Zero-dependency TypeScript SDK for the KumpeApps API
 * (`apisguru-apis-kumpeapps.com-5.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every OpenAPI operation is described by one row of {@link ENDPOINT_TABLE}
 * and executed through a single generic request function.
 */
import { ENDPOINT_TABLE, parseParams, type EndpointRow } from "./endpoints/index";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.map((row) => ({
  method: row.m,
  path: row.p,
  operationId: row.o,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form query bag accepted by {@link OrchidClient.call}. */
export type QueryBag = Readonly<Record<string, QueryValue>>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the production server of the OpenAPI document. */
  baseUrl?: string;
  /** App key sent as the `X-Auth` header. */
  appKey?: string;
  /** Auth key sent as the `X-Auth` header (takes precedence over `appKey`). */
  authKey?: string;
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

/** Shape of the error payload documented by the KumpeApps API. */
export interface ApiErrorBody {
  readonly error?: string;
  readonly message?: string;
  readonly success?: boolean | number;
  readonly status?: number;
}

const DEFAULT_BASE_URL = "https://restapi.kumpeapps.com/v5";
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

function coerce(value: QueryValue): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  return String(value);
}

/**
 * Typed client for the KumpeApps API.
 *
 * @example
 * const client = new OrchidClient({ authKey: process.env.KUMPE_AUTH_KEY });
 * const users = await client.call("GET", "/kkid/userlist");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly appKey: string | undefined;
  private readonly authKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appKey = options.appKey;
    this.authKey = options.authKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Every operation known to this SDK. */
  get endpoints(): readonly EndpointSpec[] {
    return SDK_ENDPOINTS;
  }

  /** Look up one operation row by operationId. */
  findEndpoint(operationId: string): EndpointRow | undefined {
    return ENDPOINT_TABLE.find((row) => row.o === operationId);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: QueryBag = {}): URL {
    if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith("//")) {
      throw new Error("Absolute URLs are not allowed (SSRF blocked)");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      const text = coerce(value);
      if (text !== undefined) {
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /**
   * Execute any documented operation.
   *
   * Required query parameters declared by the OpenAPI document are validated
   * before the request is sent.
   */
  async call<T = unknown>(
    method: string,
    path: string,
    query: QueryBag = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const upper = method.toUpperCase();
    const row = ENDPOINT_TABLE.find((entry) => entry.p === path && entry.m === upper);
    if (row) {
      for (const param of parseParams(row.q)) {
        if (param.required && coerce(query[param.name]) === undefined) {
          throw new ApiError(`Missing required parameter "${param.name}"`, 400, { param: param.name });
        }
      }
    }
    return this.request<T>(upper, path, query, options);
  }

  /** Execute an operation by its `operationId`. */
  async callOperation<T = unknown>(
    operationId: string,
    query: QueryBag = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const row = this.findEndpoint(operationId);
    if (!row) {
      throw new ApiError(`Unknown operationId: ${operationId}`, 404, { operationId });
    }
    return this.call<T>(row.m, row.p, query, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: QueryBag,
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
        const credential = this.authKey ?? this.appKey;
        if (credential !== undefined) {
          headers.set("X-Auth", sanitizeHeaderValue(credential));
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
