import type { TokenManager } from "./auth";
import { ENDPOINTS, type Endpoint } from "./endpoints";
import type { OperationMethods } from "./operations";
import {
  assertSafeBaseUrl,
  encodePathSegment,
  isUnsafeKey,
  redactSecrets,
  sanitizeHeader,
  sanitizeQueryEntry,
  serializeJsonBody,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** API version of the Amazon Macie 2 API. */
export const API_VERSION = "2020-01-01";

/** Service name used to derive the default endpoint host. */
export const SERVICE_NAME = "macie2";

/** 100% of the operations defined in the OpenAPI document, in document order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS;

/** Every operation identifier of the API. */
export const OPERATION_IDS: readonly string[] = ENDPOINTS.map((entry) => entry.operationId);

/** Operation identifier of an OpenAPI operation. */
export type OperationId = string;

/** Decoded JSON object returned by most operations. */
export type Json = Record<string, unknown>;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number | boolean)[];

/** Query parameters of a request. */
export type Query = Readonly<Record<string, QueryValue>>;

/** Path parameters of a request, keyed by template placeholder name. */
export type PathParams = Readonly<Record<string, string | number | boolean>>;

/** Constructor options for {@link MacieClient}. */
export interface ClientOptions {
  /** API base URL, defaults to the regional Macie 2 endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Upper bound applied to a `Retry-After` delay in milliseconds (default 2000). */
  readonly maxRetryDelayMs?: number;
  /** Overrides which HTTP statuses are retried (default 429/500/502/503/504). */
  readonly retryOn?: (status: number, attempt: number) => boolean;
  /** Single-flight OAuth token source; adds a bearer `Authorization` header. */
  readonly auth?: TokenManager;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Options accepted by {@link MacieClient.request}. */
export interface DispatchOptions extends RequestOptions {
  readonly pathParams?: PathParams;
  readonly query?: Query;
  readonly body?: unknown;
}

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);
const DEFAULT_RETRY_ON = (status: number): boolean => RETRYABLE_STATUS.has(status);

/** Positional arguments of a generated operation method. */
export type OperationArgs = readonly unknown[];

/** Generated method for one operation (see `./operations` for typed signatures). */
export type OperationMethod = (...args: OperationArgs) => Promise<Json>;

/** Generated operation methods, keyed by camelCase operation name. */
export type Operations = OperationMethods;

/**
 * Generated operation methods merged into the {@link MacieClient} instance
 * type (declaration merging: the interface is erased at runtime).
 */
export interface MacieClient extends OperationMethods {}

/**
 * Typed client for the Amazon Macie 2 API.
 *
 * Every operation of the OpenAPI document is available as a camelCase method
 * (`client.getMacieSession()`, `client.getMember({ id })`, ...) and through the
 * generic {@link MacieClient.request} dispatcher. Methods are built lazily on
 * first access, so construction stays cheap and the bundle stays small.
 */
export class MacieClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly retryOn: (status: number, attempt: number) => boolean;
  private readonly auth: TokenManager | undefined;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? `https://${SERVICE_NAME}.${this.region}.amazonaws.com`;
    assertSafeBaseUrl(this.baseUrl);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? 2_000;
    this.retryOn = options.retryOn ?? DEFAULT_RETRY_ON;
    this.auth = options.auth;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    return new Proxy(this, {
      get: (target, property, receiver) => {
        if (typeof property !== "string" || property in target) {
          return Reflect.get(target, property, receiver) as unknown;
        }
        const endpoint = ENDPOINTS.find((entry) => entry.name === property);
        if (!endpoint) {
          return undefined;
        }
        const method: OperationMethod = (...args) => {
          let index = 0;
          const hasPath = /[#{]/.test(endpoint.path.split("#")[0] ?? "");
          const pathParams = hasPath ? (args[index++] as PathParams | undefined) : undefined;
          const body = endpoint.body ? (args[index++] as Json | undefined) : undefined;
          const query = endpoint.query ? (args[index++] as Query | undefined) : undefined;
          const options = args[index] as RequestOptions | undefined;
          return target.send(endpoint, pathParams, body, query, options);
        };
        Object.defineProperty(target, property, { value: method });
        return method;
      },
    });
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Path templates are expanded with {@link encodePathSegment} and any
   * `#fragment` marker carried by the OpenAPI path is dropped from the request
   * target (its values travel as query parameters).
   */
  buildUrl(pathTemplate: string, pathParams?: PathParams, query?: Query): URL {
    const base = assertSafeBaseUrl(this.baseUrl);
    const rawPath = pathTemplate.split("#")[0] ?? pathTemplate;
    const resolved = rawPath.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathSegment(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${relative}`);
    if (url.origin !== base.origin || url.hostname !== base.hostname) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.pathname !== relative && decodeURIComponent(url.pathname) !== relative) {
      throw new Error("URL path escaped the endpoint template (traversal blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (isUnsafeKey(key)) {
        throw new Error(`Unsafe query parameter: ${key}`);
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          const [safeKey, safeValue] = sanitizeQueryEntry(key, String(item));
          url.searchParams.append(safeKey, safeValue);
        }
      } else {
        const [safeKey, safeValue] = sanitizeQueryEntry(key, String(value));
        url.searchParams.set(safeKey, safeValue);
      }
    }
    return url;
  }

  /** Low-level typed dispatch for any operation in {@link SDK_ENDPOINTS}. */
  async request(operationId: OperationId, options: DispatchOptions = {}): Promise<Json> {
    const endpoint = findEndpoint(operationId);
    const body = options.body === undefined ? undefined : (options.body as Json);
    return this.send(endpoint, options.pathParams, body, options.query, options);
  }

  /** Run one operation: build the URL, send it, retry, and parse the reply. */
  private async send(
    endpoint: Endpoint,
    pathParams?: PathParams,
    body?: Json,
    query?: Query,
    options?: RequestOptions
  ): Promise<Json> {
    const { operationId, method } = endpoint;
    const url = this.buildUrl(endpoint.path, pathParams, query);
    const payload = body === undefined ? undefined : serializeJsonBody(body);
    const headers = options?.headers ?? {};
    const callerSignal = options?.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (callerSignal?.aborted) {
        throw new Error("Request aborted");
      }
      const token = this.auth ? await this.auth.getToken() : undefined;
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers: buildHeaders(this.headers, headers, payload !== undefined, token),
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return toJson(parsed);
        }
        if (response.status === 401 && this.auth) {
          this.auth.invalidate(token);
        }
        if (this.retryOn(response.status, attempt) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response.headers.get("Retry-After"), attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        const aborted = callerSignal?.aborted === true;
        const reason = timedOut
          ? `Request timed out after ${this.timeoutMs}ms`
          : aborted
            ? "Request aborted"
            : redactSecrets(error instanceof Error ? error.message : "Request failed");
        if (attempt < this.maxRetries && !aborted) {
          await sleep(this.backoff(attempt));
          continue;
        }
        throw new Error(reason);
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }
    throw new Error(`Request failed: ${operationId}`);
  }

  /** Exponential backoff with a cap, used for transport failures. */
  private backoff(attempt: number): number {
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxRetryDelayMs);
  }

  /**
   * Delay before retrying a rejected response.
   *
   * `Retry-After` is honoured in both forms allowed by RFC 9110: a number of
   * seconds or an HTTP date. The result is capped by `maxRetryDelayMs` so a
   * hostile header cannot stall the client.
   */
  private retryDelay(retryAfter: string | null, attempt: number): number {
    const parsed = parseRetryAfter(retryAfter);
    if (parsed !== undefined) {
      return Math.min(parsed, this.maxRetryDelayMs);
    }
    return this.backoff(attempt);
  }
}

/**
 * Parse a `Retry-After` header into milliseconds.
 *
 * Returns `undefined` for a missing or unparseable value so the caller falls
 * back to exponential backoff.
 */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number | undefined {
  if (value === null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return undefined;
  }
  return Math.max(0, date - now);
}

/** Coerce a decoded reply into the object envelope every operation returns. */
function toJson(parsed: unknown): Json {
  if (Array.isArray(parsed)) {
    return { items: parsed };
  }
  return parsed !== null && typeof parsed === "object" ? (parsed as Json) : {};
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

/** Build the outgoing header list, validating every name and value. */
function buildHeaders(
  base: Readonly<Record<string, string>>,
  extra: Readonly<Record<string, string>>,
  hasPayload: boolean,
  token?: string
): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries({ ...base, ...extra })) {
    const [name, safeValue] = sanitizeHeader(key, value);
    headers.set(name, safeValue);
  }
  if (token !== undefined && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  headers.set("Accept", "application/json");
  if (hasPayload) {
    headers.set("Content-Type", "application/json");
  }
  return headers;
}

function findEndpoint(operationId: string): Endpoint {
  const endpoint = ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!endpoint) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return endpoint;
}

/** Convenience factory mirroring `new MacieClient(options)`. */
export function createClient(options: ClientOptions = {}): MacieClient {
  return new MacieClient(options);
}
