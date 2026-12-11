import { encodeBody } from "./body";
import {
  OPERATION_ID_INDEX,
  OPERATION_INDEX,
  SDK_ENDPOINTS,
  type EndpointSpec,
} from "./endpoints";
import {
  MAX_JSON_LENGTH,
  MAX_QUERY_ENTRIES,
  isPlainObject,
  parseJsonSafely,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
} from "./security";

export { SDK_ENDPOINTS };
export type { EndpointSpec };

/**
 * Zero-dependency TypeScript SDK for the Display & Video 360 API v2
 * (`apisguru-apis-googleapis.com-displayvideo-v2-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit
) => Promise<Response>;

/** A JSON value. */
export type JsonPrimitive = string | number | boolean | null;
export type Json = JsonPrimitive | Json[] | { [key: string]: Json };

/** Value accepted as a query-string parameter (arrays are exploded). */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number)[];

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Value accepted as a request body. */
export type BodyValue = Json | Blob | ArrayBuffer | Uint8Array | FormData;

/** Per-call options. */
export interface RequestOptions {
  readonly pathParams?: Readonly<Record<string, PathValue>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: BodyValue;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link DisplayVideoClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer`. */
  accessToken?: string;
  /** API key sent as `X-Goog-Api-Key`. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 20000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Refresh hook invoked once per 401 (single-flight, never concurrently). */
  refreshToken?: () => Promise<string>;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

/** Base URL of the Display & Video 360 API. */
export const DEFAULT_BASE_URL = "https://displayvideo.googleapis.com";

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): Json {
  if (text.length === 0) {
    return null;
  }
  const bounded = text.length > MAX_JSON_LENGTH ? text.slice(0, MAX_JSON_LENGTH) : text;
  try {
    return parseJsonSafely(bounded) as Json;
  } catch {
    return bounded;
  }
}

function assertSafeQuery(query: Readonly<Record<string, QueryValue>>): void {
  const keys = Object.keys(query);
  if (keys.length > MAX_QUERY_ENTRIES) {
    throw new Error("Too many query parameters");
  }
  for (const key of keys) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") {
      throw new Error("Illegal query parameter name");
    }
    if (/[\r\n]/.test(key)) {
      throw new Error("Illegal query parameter name");
    }
    const value = query[key];
    if (Array.isArray(value) && value.length > MAX_QUERY_ENTRIES) {
      throw new Error("Too many query parameter values");
    }
  }
}

/**
 * Typed client for the Display & Video 360 API.
 *
 * @example
 * const client = new DisplayVideoClient({ accessToken });
 * const advertisers = await client.call("displayvideo.advertisers.list", {
 *   query: { partnerId: "123" },
 * });
 */
export class DisplayVideoClient {
  readonly baseUrl: string;
  private accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly refreshToken: (() => Promise<string>) | undefined;
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken =
      options.accessToken === undefined ? undefined : sanitizeHeaderValue(options.accessToken);
    this.apiKey = options.apiKey === undefined ? undefined : sanitizeHeaderValue(options.apiKey);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 20_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.refreshToken = options.refreshToken;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** All operations this client can execute. */
  get endpoints(): readonly EndpointSpec[] {
    return SDK_ENDPOINTS;
  }

  /** Find an operation by its OpenAPI operationId. */
  operation(operationId: string): EndpointSpec | undefined {
    return OPERATION_ID_INDEX.get(operationId)?.spec;
  }

  /**
   * Remove credentials from a diagnostic message: both the well-known
   * `Bearer ...` / `api-key: ...` shapes and the exact secrets this client holds.
   */
  private scrub(message: string): string {
    let out = redactSecrets(message);
    for (const secret of [this.accessToken, this.apiKey]) {
      if (secret !== undefined && secret.length > 0) {
        out = out.split(secret).join("[redacted]");
      }
    }
    return out;
  }

  /**
   * Refresh the bearer token exactly once for concurrent callers.
   * A rejected refresh is reported without echoing the token.
   */
  async refreshAccessToken(refresher?: () => Promise<string>): Promise<string> {
    const run = refresher ?? this.refreshToken;
    if (!run) {
      throw new Error("No refresh hook configured");
    }
    if (this.refreshInFlight === null) {
      this.refreshInFlight = run().then(
        (token) => {
          const safe = sanitizeHeaderValue(token);
          this.accessToken = safe;
          this.refreshInFlight = null;
          return safe;
        },
        (error: unknown) => {
          this.refreshInFlight = null;
          throw new Error(`Token refresh failed: ${this.scrub(errorMessage(error))}`);
        }
      );
    }
    return this.refreshInFlight;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Readonly<Record<string, PathValue>> = {},
    query?: Readonly<Record<string, QueryValue>>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw new Error("Credentials in base URL are not allowed");
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      if (!Object.hasOwn(pathParams, key)) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const segment of url.pathname.split("/")) {
      if (segment === "." || segment === "..") {
        throw new Error("URL path mismatch (SSRF blocked)");
      }
    }
    const safeQuery = query ?? {};
    assertSafeQuery(safeQuery);
    for (const [key, value] of Object.entries(safeQuery)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute an operation by OpenAPI operationId. */
  async call(operationId: string, options: RequestOptions = {}): Promise<Json> {
    const entry = OPERATION_ID_INDEX.get(operationId);
    if (!entry) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request(entry.spec.method, entry.spec.path, options);
  }

  /** Execute an operation by HTTP method and OpenAPI path. */
  async request(method: string, path: string, options: RequestOptions = {}): Promise<Json> {
    const methodUpper = method.toUpperCase();
    const entry = OPERATION_INDEX.get(`${methodUpper} ${path}`);
    if (!entry) {
      throw new Error(`Unknown operation: ${methodUpper} ${path}`);
    }
    const url = this.buildUrl(path, options.pathParams ?? {}, options.query);
    if (options.body !== undefined && !entry.hasBody) {
      throw new Error(`Operation ${methodUpper} ${path} does not accept a body`);
    }
    if (options.body !== undefined && isPlainObject(options.body)) {
      const proto: unknown = Object.getPrototypeOf(options.body);
      if (proto !== Object.prototype && proto !== null) {
        throw new Error("Request body must be a plain object");
      }
    }
    const encoded = options.body === undefined ? undefined : encodeBody(options.body);
    const idempotent = methodUpper === "GET" || methodUpper === "HEAD" || options.body === undefined;
    const attempts = idempotent ? this.maxRetries : 0;
    let refreshed = false;
    let lastError: unknown = null;
    let attempt = 0;

    while (attempt <= attempts) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (this.apiKey !== undefined) {
          headers.set("X-Goog-Api-Key", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method: methodUpper, headers, signal: controller.signal };
        if (encoded !== undefined) {
          if (encoded.contentType !== undefined) {
            headers.set("Content-Type", encoded.contentType);
          }
          init.body = encoded.payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return parsed;
        }
        if (response.status === 401 && !refreshed && this.refreshToken !== undefined) {
          refreshed = true;
          await this.refreshAccessToken();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < attempts) {
          attempt += 1;
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${methodUpper} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < attempts) {
          attempt += 1;
          await sleep(this.baseDelayMs * attempt);
          continue;
        }
        if (error instanceof Error && error.name === "AbortError") {
          throw new Error(`Request timed out after ${this.timeoutMs}ms`);
        }
        throw new Error(this.scrub(errorMessage(error)));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.scrub(lastError.message));
    }
    throw new Error(`Request failed: ${methodUpper} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * attempt;
  }
}

/** Convenience factory mirroring `new DisplayVideoClient(options)`. */
export function createClient(options: ClientOptions = {}): DisplayVideoClient {
  return new DisplayVideoClient(options);
}
