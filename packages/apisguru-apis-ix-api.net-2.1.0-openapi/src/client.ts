/**
 * Zero-dependency TypeScript SDK for IX-API 2.1.0 (Internet Exchange API).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described once in `./endpoints`; the typed method for it
 * is installed on the prototype by a loop, so the bundle stays tiny.
 */
import {
  RefreshMutex,
  expandPath,
  resolveUrl,
  safeMessage,
  sanitizeBaseUrl,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePayload,
  scrubSecrets,
} from "./security";
import { SDK_ENDPOINTS, methodName, pathParams } from "./endpoints";
import type {
  ApiMethods,
  AuthToken,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  Json,
  OperationParams,
  PathValue,
  QueryParams,
} from "./api";

export { SDK_ENDPOINTS };
export type {
  ApiMethods,
  AuthToken,
  CancellationPolicy,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  Json,
  OperationParams,
  PathValue,
  ProblemResponse,
  QueryParams,
  QueryValue,
} from "./api";

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(scrubSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Error thrown when a request exceeds its per-attempt timeout. */
export class TimeoutError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "TimeoutError";
  }
}

const DEFAULT_BASE_URL = "https://api.ix-api.net/api/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const RETRYABLE_CODES = new Set<string>([
  "ECONNRESET",
  "ECONNREFUSED",
  "EPIPE",
  "ETIMEDOUT",
  "EAI_AGAIN",
  "ENOTFOUND",
  "UND_ERR_SOCKET",
  "UND_ERR_CONNECT_TIMEOUT",
  "ConnectionClosed",
]);
const TERMINAL_MESSAGE =
  /Unsafe path parameter|Empty path parameter|Path parameter too long|Missing required path parameter|Invalid endpoint path|Unsupported protocol|URL origin mismatch|Invalid CRLF sequence|Invalid header name|Reserved header|Invalid base URL|Credentials are not allowed|Prototype pollution|Payload |Unsupported payload type|Invalid control character|Unknown operationId/i;

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return null;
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

/** Abortable backoff: an aborted wait rejects immediately with `AbortError`. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new DOMException("The operation was aborted.", "AbortError"));
  }
  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new DOMException("The operation was aborted.", "AbortError"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function errorCode(error: unknown): string {
  if (typeof error !== "object" || error === null) {
    return "";
  }
  const record = error as Record<string, unknown>;
  const cause = record["cause"];
  const candidates = [record["code"], record["name"]];
  if (typeof cause === "object" && cause !== null) {
    const nested = cause as Record<string, unknown>;
    candidates.push(nested["code"], nested["name"]);
  }
  for (const candidate of candidates) {
    if (typeof candidate === "string" && RETRYABLE_CODES.has(candidate)) {
      return candidate;
    }
  }
  return "";
}

/** Network faults (reset, refused, closed socket) are safe to retry. */
function isTransientError(error: unknown): boolean {
  if (errorCode(error).length > 0 || error instanceof TypeError) {
    return true;
  }
  const message = error instanceof Error ? error.message : "";
  return /fetch failed|socket|network|terminated|connection/i.test(message);
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
}

/** Guard errors must never be retried: they are deterministic input rejections. */
function isTerminalError(error: unknown): boolean {
  return error instanceof Error && !isAbortError(error) && TERMINAL_MESSAGE.test(error.message);
}

/** Parse `Retry-After` as delta-seconds or as an HTTP-date. */
function parseRetryAfter(raw: string | null): number {
  const trimmed = (raw ?? "").trim();
  if (trimmed.length === 0) {
    return 0;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return seconds > 0 ? seconds * 1000 : 0;
  }
  const date = Date.parse(trimmed);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : 0;
}

/** Arguments a generated method received: path params, body, query, signal. */
interface CallArgs {
  readonly path: Record<string, PathValue>;
  readonly body: unknown;
  readonly query?: QueryParams;
  readonly signal?: AbortSignal;
}

/**
 * Build the argument parser for one operation from its route alone.
 *
 * Path parameters are taken positionally in route order. GET operations take
 * `(query, signal)`; every other operation takes `(…path, body, signal)`.
 */
function argParser(endpoint: EndpointSpec): (...args: unknown[]) => CallArgs {
  const names = pathParams(endpoint.path);
  const hasBody = endpoint.method !== "GET";
  return (...args: unknown[]) => {
    const path: Record<string, PathValue> = {};
    for (let index = 0; index < names.length; index += 1) {
      const name = names[index];
      if (name !== undefined) {
        path[name] = args[index] as PathValue;
      }
    }
    const offset = names.length;
    return {
      path,
      body: hasBody ? args[offset] : undefined,
      query: hasBody ? undefined : (args[offset] as QueryParams | undefined),
      signal: args[offset + 1] as AbortSignal | undefined,
    };
  };
}

/**
 * Typed client for IX-API.
 *
 * @example
 * const client = new IxApiClient({ accessToken: "..." });
 * const accounts = await client.accountsList({ state: "production" });
 */
export class IxApiClient {
  readonly baseUrl: string;
  private accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refreshMutex = new RefreshMutex();

  constructor(options: ClientOptions = {}) {
    this.baseUrl = sanitizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.accessToken = options.accessToken;
    this.headers = Object.freeze({ ...(options.headers ?? {}) });
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Set (or clear) the bearer token used for subsequent requests. */
  setAccessToken(token: string | undefined): void {
    this.accessToken = token;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, PathValue> = {}, query?: QueryParams): URL {
    return resolveUrl(this.baseUrl, expandPath(path, pathParams), query);
  }

  /** Dispatch any operation by its OpenAPI `operationId`. */
  async requestOperation<T = Json>(operationId: string, params: OperationParams = {}): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error("Unknown operationId");
    }
    return this.request<T>(
      endpoint.method,
      endpoint.path,
      params.path ?? {},
      params.body,
      params.query,
      params.signal
    );
  }

  /**
   * Refresh the bearer token exactly once for concurrent callers.
   *
   * The single-flight guard prevents a refresh stampede: N parallel callers
   * share one `/auth/refresh` request and one token rotation.
   */
  async refreshAccessToken(refreshToken: string, signal?: AbortSignal): Promise<AuthToken> {
    return this.refreshMutex.run(async () => {
      const token = await this.request<AuthToken>(
        "POST",
        "/auth/refresh",
        {},
        { refresh_token: refreshToken },
        undefined,
        signal
      );
      this.setAccessToken(token.access_token);
      return token;
    });
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    query: QueryParams | undefined,
    signal?: AbortSignal
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    const hasBody = body !== undefined;
    const payload = hasBody ? sanitizePayload(body) : undefined;

    for (let attempt = 0; ; attempt += 1) {
      const canRetry = attempt < this.maxRetries;
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        if (signal?.aborted) {
          throw new DOMException("The operation was aborted.", "AbortError");
        }
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (hasBody) {
          headers.set(
            "Content-Type",
            method === "PATCH" ? "application/merge-patch+json" : "application/json"
          );
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(payload) : undefined,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return (parsed ?? null) as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && canRetry) {
          await sleep(this.retryDelay(response, attempt), signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (isAbortError(error) && !timedOut) {
          throw new DOMException("The operation was aborted.", "AbortError");
        }
        if (canRetry && (timedOut || isTransientError(error))) {
          await sleep(this.backoffDelay(attempt), signal);
          continue;
        }
        if (timedOut) {
          throw new TimeoutError(`Request timed out after ${this.timeoutMs}ms: ${method} ${path}`, {
            cause: error,
          });
        }
        if (isAbortError(error)) {
          throw new DOMException("The operation was aborted.", "AbortError");
        }
        if (isTerminalError(error)) {
          throw error;
        }
        throw new Error(safeMessage(error, `Request failed: ${method} ${path}`));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    return retryAfter > 0 ? Math.min(retryAfter, this.maxRetryDelayMs) : this.backoffDelay(attempt);
  }

  private backoffDelay(attempt: number): number {
    return Math.min(this.baseDelayMs * 2 ** attempt, this.maxRetryDelayMs);
  }
}

/** Typed client with one convenience method per OpenAPI operation. */
export interface IxApiClient extends ApiMethods {}

/** Install one operation method per endpoint row on the client prototype. */
for (const endpoint of SDK_ENDPOINTS) {
  const parse = argParser(endpoint);
  Object.defineProperty(IxApiClient.prototype, methodName(endpoint.operationId), {
    value: function operation(this: IxApiClient, ...args: unknown[]): Promise<unknown> {
      const call = parse(...args);
      return this.requestOperation(endpoint.operationId, {
        path: call.path,
        query: call.query,
        body: call.body,
        signal: call.signal,
      });
    },
    writable: true,
    configurable: true,
  });
}

/** Convenience factory mirroring `new IxApiClient(options)`. */
export function createClient(options: ClientOptions = {}): IxApiClient {
  return new IxApiClient(options);
}
