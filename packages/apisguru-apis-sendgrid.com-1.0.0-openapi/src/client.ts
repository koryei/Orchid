/**
 * Zero-dependency TypeScript SDK for the Twilio SendGrid v3 Web API
 * (`apisguru-apis-sendgrid.com-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Chaos-hardened: abortable backoff, Retry-After (seconds or HTTP-date),
 * single-flight OAuth token refresh, path-traversal and CRLF guards.
 *
 * Hot paths avoid per-call allocation: path templates are compiled once,
 * header records are prepared once, query strings are appended as text, and a
 * call without a caller signal reuses the native timeout signal.
 */
import endpointRows from "./endpoints.json";
import { parseBody } from "./body";
import { ApiError, TimeoutError } from "./errors";
import { appendQuery, fillPath, sanitizeHeaderValue } from "./paths";
import type {
  ApiResponse,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  OAuthOptions,
  ParamValue,
  QueryValue,
  RequestInput,
} from "./types";

export { ApiError, TimeoutError };
export { fillPath, sanitizeHeaderValue };
export type {
  ApiResponse,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  OAuthOptions,
  ParamValue,
  QueryValue,
  RequestInput,
};

/** 100% of the operations defined in the OpenAPI document (334 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = endpointRows.map((row) => ({
  method: row[0] ?? "",
  path: row[1] ?? "",
  operationId: row[2] ?? "",
}));

const ENDPOINT_BY_ID = new Map<string, EndpointSpec>(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));

const DEFAULT_BASE_URL = "http://api.sendgrid.com/v3";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const HTTP_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);

function abortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

const isTimeoutReason = (signal: AbortSignal): boolean =>
  signal.aborted && (signal.reason as { name?: string } | undefined)?.name === "TimeoutError";

/**
 * Typed client for the Twilio SendGrid v3 Web API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SENDGRID_API_KEY });
 * const { data } = await client.get("/api_keys");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly oauth: OAuthOptions | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly origin: string;
  private readonly basePath: string;
  private readonly protocol: string;
  private readonly protocolOk: boolean;
  private baseHeaders: Record<string, string> | null = null;
  private authHeaders: Record<string, string> | null = null;
  private tokenHeaders: Record<string, string> | null = null;
  private tokenHeaderValue: string | null = null;
  private token: string | null = null;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    const base = options.baseUrl ?? DEFAULT_BASE_URL;
    const trimmed = base.endsWith("/") ? base.slice(0, -1) : base;
    this.baseUrl = trimmed;
    this.apiKey = options.apiKey;
    this.oauth = options.oauth;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const originUrl: URL = new URL(trimmed);
    this.origin = originUrl.origin;
    this.basePath = originUrl.pathname.replace(/\/+$/, "");
    this.protocol = originUrl.protocol;
    this.protocolOk = originUrl.protocol === "https:" || originUrl.protocol === "http:";
  }

  /** Look up an OpenAPI operation by operationId. */
  endpoint(operationId: string): EndpointSpec | undefined {
    return ENDPOINT_BY_ID.get(operationId);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const relative = path.charCodeAt(0) === 47 ? path : `/${path}`;
    if (!this.protocolOk) {
      throw new Error(`Unsupported protocol: ${this.protocol}`);
    }
    const url: URL = new URL(`${this.baseUrl}${relative}`);
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const basePath = this.basePath;
    if (basePath !== "" && url.pathname !== basePath && !url.pathname.startsWith(`${basePath}/`)) {
      throw new Error("Path traversal outside API base path blocked");
    }
    if (query !== undefined) {
      for (const key in query) {
        const value = query[key];
        if (value !== undefined && value !== null && value !== "") {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url;
  }

  /** Execute any OpenAPI operation by HTTP method and templated path. */
  async request<T = unknown>(method: string, path: string, input: RequestInput = {}): Promise<ApiResponse<T>> {
    const upper = HTTP_METHODS.has(method) ? method : method.toUpperCase();
    if (!HTTP_METHODS.has(upper)) {
      throw new Error(`Unsupported HTTP method: ${method}`);
    }
    const filled = fillPath(path, input.path);
    const href =
      filled.indexOf("..") >= 0
        ? this.buildUrl(filled, input.query).toString()
        : appendQuery(
            filled.charCodeAt(0) === 47 ? `${this.baseUrl}${filled}` : `${this.baseUrl}/${filled}`,
            input.query
          );
    const signal = input.signal;
    if (signal !== undefined && signal.aborted) {
      throw abortError();
    }
    const body = input.body;
    const serializedBody = body === undefined ? undefined : JSON.stringify(body);

    let attempt = 0;
    let authRetries = this.oauth === undefined ? 0 : 1;
    let lastError: unknown = null;
    while (true) {
      if (signal !== undefined && signal.aborted) {
        throw abortError();
      }
      // Without a caller signal the native timeout signal is enough: no
      // AbortController, no listener bookkeeping, no timer handle to clear.
      const timeoutSignal = signal === undefined ? AbortSignal.timeout(this.timeoutMs) : undefined;
      const controller = timeoutSignal === undefined ? new AbortController() : undefined;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let forwardAbort: (() => void) | undefined;
      if (controller !== undefined) {
        timer = setTimeout(() => controller.abort(), this.timeoutMs);
        if (signal !== undefined) {
          forwardAbort = (): void => controller.abort();
          signal.addEventListener("abort", forwardAbort, { once: true });
        }
      }
      try {
        let headers = this.resolveHeaders(input.headers);
        if (this.oauth !== undefined && headers["Authorization"] === undefined) {
          headers = this.oauthHeaders(this.token ?? (await this.refreshToken()));
        }
        const init: RequestInit = {
          method: upper,
          headers,
          signal: timeoutSignal ?? controller?.signal,
        };
        if (serializedBody !== undefined) {
          init.headers = { ...headers, "Content-Type": "application/json" };
          init.body = serializedBody;
        }
        const response = await this.fetchFn(href, init);
        const text = await response.text();
        const data = parseBody(text, response);
        if (response.ok) {
          return { status: response.status, headers: response.headers, data: data as T };
        }
        if (response.status === 401 && authRetries > 0) {
          authRetries -= 1;
          this.invalidateToken();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const delay = this.retryDelay(response, attempt);
          attempt += 1;
          await this.sleep(delay, signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upper} ${href}`, response.status, data);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (signal !== undefined && signal.aborted) {
          throw abortError();
        }
        const timedOut =
          timeoutSignal !== undefined
            ? isTimeoutReason(timeoutSignal)
            : controller !== undefined && controller.signal.aborted;
        lastError = timedOut ? new TimeoutError(this.timeoutMs) : error;
        if (attempt < this.maxRetries) {
          attempt += 1;
          await this.sleep(this.backoff(attempt), signal);
          continue;
        }
        throw lastError;
      } finally {
        if (timer !== undefined) {
          clearTimeout(timer);
        }
        if (signal !== undefined && forwardAbort !== undefined) {
          signal.removeEventListener("abort", forwardAbort);
        }
      }
    }
  }

  /** Shorthand for a GET request. */
  get<T = unknown>(path: string, input: RequestInput = {}): Promise<ApiResponse<T>> {
    return this.request<T>("GET", path, input);
  }

  /** Shorthand for a POST request. */
  post<T = unknown>(path: string, input: RequestInput = {}): Promise<ApiResponse<T>> {
    return this.request<T>("POST", path, input);
  }

  /** Shorthand for a PUT request. */
  put<T = unknown>(path: string, input: RequestInput = {}): Promise<ApiResponse<T>> {
    return this.request<T>("PUT", path, input);
  }

  /** Shorthand for a PATCH request. */
  patch<T = unknown>(path: string, input: RequestInput = {}): Promise<ApiResponse<T>> {
    return this.request<T>("PATCH", path, input);
  }

  /** Shorthand for a DELETE request. */
  delete<T = unknown>(path: string, input: RequestInput = {}): Promise<ApiResponse<T>> {
    return this.request<T>("DELETE", path, input);
  }

  private ensureBaseHeaders(): Record<string, string> {
    const cached = this.baseHeaders;
    if (cached !== null) {
      return cached;
    }
    const merged: Record<string, string> = {};
    for (const key in this.headers) {
      const value = this.headers[key];
      if (value !== undefined) {
        merged[key] = sanitizeHeaderValue(value);
      }
    }
    merged["Accept"] = "application/json";
    const frozen: Record<string, string> = Object.freeze(merged);
    this.baseHeaders = frozen;
    const apiKey = this.apiKey;
    if (apiKey !== undefined) {
      this.authHeaders = Object.freeze({
        ...frozen,
        Authorization: `Bearer ${sanitizeHeaderValue(apiKey)}`,
      });
    }
    return frozen;
  }

  private resolveHeaders(extra: Record<string, string> | undefined): Record<string, string> {
    const base = this.ensureBaseHeaders();
    if (extra === undefined) {
      const auth = this.authHeaders;
      return auth !== null ? auth : base;
    }
    const merged: Record<string, string> = { ...base };
    for (const key in extra) {
      const value = extra[key];
      if (value !== undefined) {
        merged[key] = sanitizeHeaderValue(value);
      }
    }
    merged["Accept"] = "application/json";
    const auth = this.authHeaders;
    if (auth !== null) {
      merged["Authorization"] = auth["Authorization"] ?? "";
    }
    return merged;
  }

  /** Bearer headers for an OAuth token, memoised per token value. */
  private oauthHeaders(token: string): Record<string, string> {
    const cached = this.tokenHeaders;
    if (cached !== null && this.tokenHeaderValue === token) {
      return cached;
    }
    const merged: Record<string, string> = {
      ...this.ensureBaseHeaders(),
      Authorization: `Bearer ${sanitizeHeaderValue(token)}`,
    };
    const frozen: Record<string, string> = Object.freeze(merged);
    this.tokenHeaders = frozen;
    this.tokenHeaderValue = token;
    return frozen;
  }

  private refreshToken(): Promise<string> {
    const pending = this.pendingToken;
    if (pending !== null) {
      return pending;
    }
    const oauth = this.oauth;
    if (oauth === undefined) {
      return Promise.resolve("");
    }
    const promise = oauth.refresh().then(
      (token) => {
        this.token = token;
        this.pendingToken = null;
        return token;
      },
      (error: unknown) => {
        this.pendingToken = null;
        throw error;
      }
    );
    this.pendingToken = promise;
    return promise;
  }

  private invalidateToken(): void {
    this.token = null;
  }

  private backoff(attempt: number): number {
    return Math.min(this.baseDelayMs * attempt, this.maxDelayMs);
  }

  private retryDelay(response: Response, attempt: number): number {
    const raw = response.headers.get("Retry-After");
    if (raw !== null && raw.trim() !== "") {
      const seconds = Number(raw);
      if (Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(seconds * 1000, this.maxDelayMs);
      }
      const date = Date.parse(raw);
      if (Number.isFinite(date)) {
        return Math.min(Math.max(date - Date.now(), 0), this.maxDelayMs);
      }
    }
    return this.backoff(attempt + 1);
  }

  /** Backoff sleep that resolves early when the caller aborts. */
  private sleep(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise<void>((resolve) => {
      if (ms <= 0 || signal?.aborted) {
        resolve();
        return;
      }
      const onAbort = (): void => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        signal?.removeEventListener("abort", onAbort);
        resolve();
      }, ms);
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
