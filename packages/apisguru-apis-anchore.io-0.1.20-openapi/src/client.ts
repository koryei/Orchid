/**
 * Zero-dependency TypeScript SDK for the Anchore Engine API
 * (`apisguru-apis-anchore.io-0.1.20-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * The whole API surface lives in one compact {@link ROUTES} table of
 * `"METHOD /path"` rows. The typed method surface is a TypeScript interface that
 * is erased at build time, and the runtime methods are generated from the table
 * by {@link install}, so each path string appears in the bundle exactly once and
 * no method body is written by hand.
 *
 * All untrusted values (path parameters, query keys/values, header names/values,
 * JSON bodies) are validated by `./security` before they reach the network.
 */
import {
  assertMaxDepth,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJsonValue,
  sanitizeQueryKey,
  sanitizeQueryValue,
  substitutePathParams,
} from "./security";
import { install, type OrchidApi } from "./sdk";
import { ROUTES } from "./endpoints";
import { parseRoute } from "./routes";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly (string | number | boolean)[] | null | undefined;

/** Arbitrary JSON object returned by most Anchore operations. */
export type JsonObject = Record<string, unknown>;

/** Path parameter values substituted into `{placeholder}` segments. */
export type PathParams = Record<string, string | number | boolean>;

/** Parameters shared by every operation. */
export interface RequestParams {
  /** Query string parameters; arrays are joined with commas (OpenAPI `form`/`explode=false`). */
  query?: Record<string, QueryValue>;
  /** Path parameters substituted into `{placeholder}` segments. */
  pathParams?: PathParams;
  /** JSON request body. */
  body?: unknown;
  /** Raw request body, used instead of `body` (e.g. text, form data or binary content). */
  rawBody?: BodyInit;
  /** Content type for `rawBody` or `body` (defaults to `application/json` for `body`). */
  contentType?: string;
  /** Extra headers for this call. */
  headers?: Record<string, string>;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Optional basic-auth username. */
  username?: string;
  /** Optional basic-auth password paired with {@link ClientOptions.username}. */
  password?: string;
  /** Default account scope sent as the `x-anchore-account` header. */
  account?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a single retry delay in milliseconds (default 2000). */
  maxDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

const DEFAULT_BASE_URL = "https://engine.anchore.io/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function abortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

/**
 * Parse a `Retry-After` header, which is either delta-seconds or an HTTP date.
 * Returns milliseconds, or `null` when the header is absent or unparseable.
 */
export function parseRetryAfter(value: string | null): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return seconds * 1000;
  }
  const timestamp = Date.parse(trimmed);
  if (Number.isNaN(timestamp)) {
    return null;
  }
  return Math.max(0, timestamp - Date.now());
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

/**
 * Typed client for the Anchore Engine API.
 *
 * The class body only implements transport, hardening and route dispatch; the
 * per-operation methods are declared by {@link OrchidApi} (type space) and
 * installed from {@link ROUTES} (runtime).
 *
 * @example
 * const client = new OrchidClient({ token: process.env.ANCHORE_TOKEN });
 * const status = await client.getStatus();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly basicAuth: string | undefined;
  private readonly account: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.account = options.account;
    this.basicAuth =
      options.username === undefined ? undefined : `Basic ${btoa(`${options.username}:${options.password ?? ""}`)}`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a path template, substituting path and query
   * params. Path segments and query keys/values are validated first, and the
   * final origin is compared with the configured base origin (SSRF guard).
   */
  buildUrl(pathTemplate: string, pathParams?: PathParams, query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username.length > 0 || base.password.length > 0) {
      throw new Error("Credentials in the base URL are rejected");
    }
    const resolved = substitutePathParams(pathTemplate, pathParams);
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.host !== base.host || url.protocol !== base.protocol) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null) continue;
      const safeKey = sanitizeQueryKey(key);
      if (Array.isArray(value)) {
        if (value.length === 0) continue;
        url.searchParams.set(safeKey, sanitizeQueryValue(value.map((entry) => String(entry)).join(",")));
        continue;
      }
      url.searchParams.set(safeKey, sanitizeQueryValue(String(value)));
    }
    return url;
  }

  /** Low-level request helper used by every generated method. */
  async request<T>(method: string, pathTemplate: string, params: RequestParams = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, params.pathParams, params.query);
    if (params.body !== undefined) {
      assertMaxDepth(params.body);
      sanitizeJsonValue(params.body);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (params.signal?.aborted) {
        throw abortError();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(params.headers ?? {})) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        if (this.token) headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        else if (this.basicAuth) headers.set("Authorization", this.basicAuth);
        if (this.account) headers.set("x-anchore-account", sanitizeHeaderValue(this.account));
        headers.set("Accept", "application/json");

        let body: BodyInit | undefined = params.rawBody;
        if (body === undefined && params.body !== undefined) {
          headers.set("Content-Type", params.contentType ?? "application/json");
          body = JSON.stringify(params.body);
        } else if (body !== undefined && params.contentType) {
          headers.set("Content-Type", sanitizeHeaderValue(params.contentType));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) init.body = body;

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${redactSecrets(pathTemplate)}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (params.signal?.aborted) {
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
    throw new Error(`Request failed: ${method} ${redactSecrets(pathTemplate)}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfterMs = parseRetryAfter(response.headers.get("Retry-After"));
    if (retryAfterMs !== null && retryAfterMs > 0) {
      return Math.min(retryAfterMs, this.maxDelayMs);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/**
 * The generated operation methods are declared in type space by
 * {@link OrchidApi} and installed on the prototype from the route table.
 */
export interface OrchidClient extends OrchidApi {}

install(OrchidClient.prototype);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(parseRoute);

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
