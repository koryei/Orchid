/**
 * Zero-dependency TypeScript SDK for the LaunchDarkly REST API
 * (`apisguru-apis-launchdarkly.com-5.3.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described once in the {@link ENDPOINTS} table and dispatched
 * through one generic {@link OrchidClient.call} function.
 */
import { ENDPOINTS, pathParams, type EndpointRow } from "./endpoints/index";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameter values keyed by the template name, e.g. `{ projectKey: "default" }`. */
export type PathParams = Record<string, string | number>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Access token sent in the `Authorization` header. */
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
  /** Query parameters appended to the URL. */
  query?: Record<string, QueryValue>;
  /** Path parameter values substituted into the path template. */
  params?: PathParams;
  /** JSON request body, serialized when present. */
  body?: unknown;
  /** Extra per-call headers. */
  headers?: Record<string, string>;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Parsed response of a generic call. */
export interface ApiResponse<T = unknown> {
  readonly status: number;
  readonly headers: Headers;
  readonly data: T;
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

const DEFAULT_BASE_URL = "https://app.launchdarkly.com/api/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const INDEX: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Look up an operation by its OpenAPI operationId. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return INDEX.get(operationId);
}

/** Fill `{name}` placeholders of a path template, rejecting traversal sequences. */
export function fillPath(template: string, params: PathParams = {}): string {
  const needed = pathParams(template);
  if (needed.length === 0) {
    return template;
  }
  let out = template;
  for (const name of needed) {
    const raw = params[name];
    if (raw === undefined || raw === null || `${raw}`.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const value = `${raw}`;
    if (/[/\\]|\.\./.test(value)) {
      throw new Error(`Invalid path parameter value for ${name}`);
    }
    out = out.split(`{${name}}`).join(encodeURIComponent(value));
  }
  return out;
}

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

/**
 * Typed, table-driven client for the LaunchDarkly REST API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.LD_TOKEN });
 * const projects = await client.get<Projects>("getProjects");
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
    const origin = new URL(base).origin;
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

  /** Perform one request against an arbitrary path/method pair. */
  async call<T = unknown>(
    method: string,
    path: string,
    options: RequestOptions = {}
  ): Promise<ApiResponse<T>> {
    const resolvedPath = fillPath(path, options.params);
    const url = this.buildUrl(resolvedPath, options.query);
    const upperMethod = method.toUpperCase();
    if (options.signal?.aborted === true) {
      throw new Error("The operation was aborted");
    }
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.apiKey));
        }

        const init: RequestInit = { method: upperMethod, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed as T };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${upperMethod} ${resolvedPath}`,
          response.status,
          parsed
        );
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
    throw new Error(`Request failed: ${upperMethod} ${resolvedPath}`);
  }

  /** Call an operation by its OpenAPI operationId, returning the parsed body. */
  async get<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const endpoint = INDEX.get(operationId);
    if (endpoint === undefined) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    const response = await this.call<T>(endpoint.method, endpoint.path, options);
    return response.data;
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

/** Operation table re-exported for tooling that inspects the SDK surface. */
export type { EndpointRow };
