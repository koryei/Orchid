/**
 * Table-driven client for the Azure Virtual Network Gateway resource provider.
 *
 * One generic request engine serves every operation: the path template is
 * expanded with hardened, URL-encoded segments, the `api-version` query
 * parameter and bearer token are added, and throttled or transient responses
 * are retried with `Retry-After`-aware backoff.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { KIND_QUERY, NET, ROWS, methodName } from "./endpoints";
import {
  MAX_QUERY_VALUE_LENGTH,
  MAX_RETRY_DELAY_MS,
  DANGEROUS_KEYS,
  encodeSegment,
  headerName,
  parseBody,
  parseRetryAfter,
  redactText,
  redactValue,
  sanitizeHeaderValue,
  serializeBody,
  sleep,
} from "./guards";
import type { ClientOptions, FetchLike, OrchidOperations, QueryValue, RequestOptions, Row } from "./types";

export * from "./types";
export { SDK_ENDPOINTS, ROWS, TPL, NET, methodName, toolName, pathNames } from "./endpoints";

/** Default API root of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://management.azure.com";
/** Default `api-version` of the OpenAPI document. */
export const DEFAULT_API_VERSION = "2017-11-01";

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

function apiError(message: string, status: number, body: unknown): Error {
  return new ApiError(message, status, body);
}

/** Runtime operation dispatcher, bound per operation by the client constructor. */
type Dispatcher = (params: object, second?: unknown, third?: RequestOptions) => Promise<unknown>;

/** Typed client for the Azure Virtual Network Gateway resource provider. */
export class OrchidClient implements OrchidOperations {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refreshPromise: Promise<string> | null = null;

  /** Generated dispatcher per operation, typed through `OrchidOperations`. */
  [key: string]: unknown;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    for (const row of ROWS) {
      this[methodName(row[0])] = this.bind(row);
    }
  }

  /** Bind one table row into a `(params, body?, options?)` dispatcher. */
  private bind([, method, suffix, kind]: Row): Dispatcher {
    return (params: object, second?: unknown, third?: RequestOptions) => {
      const values = params as Record<string, unknown>;
      const takesBody = kind === 1;
      const body = takesBody ? second : undefined;
      const options = (takesBody ? third : (second as RequestOptions | undefined)) ?? {};
      return this.ex(method, suffix, kind, values, body, options);
    };
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Base URL must not contain credentials");
    }
    if (baseUrl.search.length > 0 || baseUrl.hash.length > 0) {
      throw new Error("Base URL must not contain a query or fragment");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("Protocol-relative path blocked (SSRF)");
    }
    if (/[\u0000-\u001f\u007f]/.test(relative)) {
      throw new Error("Invalid control character in request path");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL must not contain credentials");
    }
    for (const segment of url.pathname.split("/")) {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal blocked");
      }
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (DANGEROUS_KEYS.has(key) || value === undefined || value === null || value === "") {
        continue;
      }
      const text = String(value);
      if (text.length > MAX_QUERY_VALUE_LENGTH) {
        throw new Error(`Query parameter too long: ${key}`);
      }
      url.searchParams.set(key, text);
    }
    return url;
  }

  /** One generic operation: resolve the path template, query and body, then dispatch. */
  private async ex<T>(
    method: string,
    suffix: string,
    kind: number,
    values: Record<string, unknown>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const segment = (name: string): string => encodeSegment(values[name] as string, name);
    let path = `/subscriptions/${segment("subscriptionId")}/resourceGroups/${segment("resourceGroupName")}${NET}`;
    for (const part of suffix.split("/")) {
      if (part.length > 0) {
        path += part.charCodeAt(0) === 123 ? `/${segment(part.slice(1, -1))}` : `/${part}`;
      }
    }
    const query: Record<string, QueryValue> = {
      "api-version": (values.apiVersion as QueryValue) ?? this.apiVersion,
    };
    const extra = KIND_QUERY.get(kind);
    if (extra !== undefined) {
      query[extra] = values[extra] as QueryValue;
    }
    return this.request<T>(method, path, query, body, options);
  }

  /** Resolve the bearer token, coalescing concurrent refreshes into one call. */
  private resolveToken(): Promise<string | undefined> {
    const provider = this.tokenProvider;
    if (provider === undefined) {
      return Promise.resolve(this.accessToken);
    }
    if (this.refreshPromise === null) {
      this.refreshPromise = provider().finally(() => {
        this.refreshPromise = null;
      });
    }
    return this.refreshPromise;
  }

  private secrets(token: string | undefined): string[] {
    return [token, this.accessToken].filter((value): value is string => value !== undefined && value.length > 0);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : serializeBody(body);
    const signal = options.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (signal?.aborted) {
        throw new Error("Request aborted by caller");
      }
      const token = await this.resolveToken();
      const secrets = this.secrets(token);
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(headerName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined && token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok, secrets, apiError);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), signal);
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          redactValue(parsed, secrets)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (signal?.aborted && !timedOut) {
          throw new Error("Request aborted by caller");
        }
        lastError = timedOut ? new Error(`Request timed out after ${this.timeoutMs}ms`) : error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), signal);
          continue;
        }
        const message = lastError instanceof Error ? lastError.message : "Request failed";
        throw new Error(redactText(message, secrets));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(lastError.message);
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const hinted = parseRetryAfter(response.headers.get("Retry-After"));
    return hinted === null ? this.baseDelayMs * (attempt + 1) : Math.min(hinted, MAX_RETRY_DELAY_MS);
  }
}

/** Typed method surface merged into the runtime-generated client instance. */
export interface OrchidClient extends OrchidOperations {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
