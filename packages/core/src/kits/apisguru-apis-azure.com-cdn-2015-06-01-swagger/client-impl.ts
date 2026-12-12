/**
 * Request engine of the Azure CDN SDK: origin-pinned URL building, path
 * expansion, bearer-token coalescing, bounded retries with `Retry-After`
 * backoff, and per-attempt timeouts with abort forwarding.
 */
import type {
  ApiVersionParams,
  ClientOptions,
  FetchLike,
  QueryValue,
  RequestOptions,
} from "./api-params";
import { ApiError } from "./api-params";
import { ROUTES } from "./endpoints";
import {
  CONTROL_CHARACTER,
  FORBIDDEN_KEYS,
  assertSafeJson,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./guards";

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2015-06-01";
const DEFAULT_MAX_BODY_BYTES = 4_194_304;
const MAX_RAW_BODY_ECHO = 512;
const RETRYABLE = [429, 502, 503, 504];

function decodeRepeatedly(value: string): string {
  let decoded = value;
  for (let pass = 0; pass < 3; pass += 1) {
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      return decoded;
    }
  }
  return decoded;
}

/** True when the value contains a `.` or `..` segment, encoded or not. */
export function hasDotSegment(value: string): boolean {
  return decodeRepeatedly(value)
    .replace(/\\/g, "/")
    .split("/")
    .some((segment) => segment === ".." || segment === ".");
}

/** Reject traversal segments and control characters in a path parameter. */
function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (CONTROL_CHARACTER.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${label}`);
  }
  if (hasDotSegment(value)) {
    throw new Error(`Path traversal detected in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Substitute every `{param}` placeholder of a path template. */
export function expandPath(template: string, params: object): string {
  const values = params as Record<string, unknown>;
  return template.replace(/\{([^{}]+)\}/g, (_match: string, name: string) =>
    encodeSegment(String(values[name] ?? ""), name)
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function abortReason(signal: AbortSignal): Error {
  const reason: unknown = signal.reason;
  if (reason instanceof Error) {
    return reason;
  }
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

/** Throw the caller's abort reason when the signal already fired. */
function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal !== undefined && signal.aborted) {
    throw abortReason(signal);
  }
}

/** Sleep that rejects as soon as the caller's signal aborts. */
function sleepOrAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal === undefined) {
    return sleep(ms);
  }
  if (signal.aborted) {
    return Promise.reject(abortReason(signal));
  }
  return new Promise<void>((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortReason(signal));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text.slice(0, MAX_RAW_BODY_ECHO));
    }
    return text.slice(0, MAX_RAW_BODY_ECHO);
  }
}

function redactError(error: unknown, secret?: string): unknown {
  if (!(error instanceof Error)) {
    return new Error("Request failed");
  }
  const message = redactSecrets(error.message, secret);
  if (message === error.message) {
    return error;
  }
  const wrapped = new Error(message);
  wrapped.name = error.name;
  return wrapped;
}

/**
 * Typed client for the Azure CDN Management API.
 *
 * Every path parameter is percent-encoded and screened for traversal, the
 * request origin can never be overridden by caller input, header values are
 * CRLF-checked, bodies are prototype-pollution checked and size limited, and
 * bearer credentials are never echoed back in errors.
 */
export class OrchidClientBase {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private refreshPromise: Promise<string> | null = null;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxBodyBytes: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.accessTokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxBodyBytes = options.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    let base: URL;
    try {
      base = new URL(this.baseUrl);
    } catch {
      throw new Error("Invalid base URL");
    }
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw new Error("Base URL must not contain credentials");
    }
    const basePath = base.pathname.endsWith("/") ? base.pathname.slice(0, -1) : base.pathname;
    const url = new URL(`${base.origin}${basePath}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch");
    }
    if (hasDotSegment(url.pathname)) {
      throw new Error("Path traversal detected in request URL");
    }
    for (const [key, value] of Object.entries(query)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Prototype pollution attempt detected: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (CONTROL_CHARACTER.test(text)) {
          throw new Error("Invalid control character in query parameter");
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /**
   * Execute one operation by method and path template, substituting
   * `{param}` placeholders from `pathParams`.
   */
  async execute<T = unknown>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const path = expandPath(pathTemplate, pathParams);
    const url = this.buildUrl(path, query);
    let payload: string | undefined;
    if (body !== undefined) {
      assertSafeJson(body);
      payload = JSON.stringify(body);
      if (new TextEncoder().encode(payload).length > this.maxBodyBytes) {
        throw new Error(`Request body exceeds limit of ${this.maxBodyBytes} bytes`);
      }
    }
    const signal = options.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      throwIfAborted(signal);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(new Error("Request timed out")), this.timeoutMs);
      const forwardAbort = (): void => {
        if (signal !== undefined) {
          controller.abort(abortReason(signal));
        }
      };
      signal?.addEventListener("abort", forwardAbort, { once: true });
      let token: string | undefined;
      try {
        token = await this.resolveToken();
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(token === undefined ? text : redactSecrets(text, token), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          clearTimeout(timer);
          await sleepOrAbort(this.retryDelay(response, attempt), signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        throwIfAborted(signal);
        lastError = error;
        if (attempt < this.maxRetries) {
          clearTimeout(timer);
          await sleepOrAbort(this.baseDelayMs * (attempt + 1), signal);
          continue;
        }
        if (controller.signal.aborted && !(error instanceof Error && error.name === "AbortError")) {
          const timeoutError = new Error(`Request timed out after ${this.timeoutMs}ms`);
          timeoutError.name = "TimeoutError";
          throw redactError(timeoutError, token);
        }
        throw redactError(error, token);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /**
   * Dispatch one operation: `params` carries the path fields, an optional
   * `apiVersion` override and an optional JSON `body`.
   */
  send<T>(
    method: string,
    path: string,
    params: ApiVersionParams & object = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const input = params as ApiVersionParams & { body?: unknown };
    return this.execute<T>(
      method,
      path,
      params as Record<string, string>,
      { "api-version": input.apiVersion ?? this.apiVersion },
      input.body,
      options
    );
  }

  private resolveToken(): Promise<string | undefined> | string | undefined {
    const provider = this.tokenProvider;
    if (provider === undefined) {
      return this.accessToken;
    }
    if (this.refreshPromise === null) {
      this.refreshPromise = (async (): Promise<string> => {
        try {
          return await provider();
        } finally {
          this.refreshPromise = null;
        }
      })();
    }
    return this.refreshPromise;
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    if (header !== null) {
      const seconds = Number(header);
      if (Number.isFinite(seconds) && seconds > 0) {
        return Math.min(seconds * 1000, 2_000);
      }
      const date = Date.parse(header);
      if (!Number.isNaN(date) && date > Date.now()) {
        return Math.min(date - Date.now(), 2_000);
      }
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Bind one dispatch method per route row onto a client prototype. */
export function bindRoutes(target: object, routes: readonly (readonly [string, string, string])[]): void {
  for (const [method, path, name] of routes) {
    Object.defineProperty(target, name, {
      configurable: true,
      writable: true,
      value: function dispatch(
        this: OrchidClientBase,
        params: ApiVersionParams & object = {},
        options: RequestOptions = {}
      ): Promise<unknown> {
        return this.send(method, path, params, options);
      },
    });
  }
}

/**
 * Typed client class: the runtime engine plus one method per OpenAPI
 * operation, generated from the route table.
 */
export const OrchidClient: new (options?: ClientOptions) => OrchidClientBase = OrchidClientBase;
bindRoutes(OrchidClientBase.prototype, ROUTES);

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClientBase {
  return new OrchidClient(options);
}
