/**
 * Zero-dependency TypeScript SDK for the Azure Compute Management API
 * (`apisguru-apis-azure.com-compute-2016-04-30-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { OPERATIONS, OPERATION_INDEX } from "./endpoints";
import type { OperationId } from "./types";

export { OPERATIONS, OPERATION_INDEX, pathParamNames, toolName } from "./endpoints";
export type { OperationMeta } from "./endpoints";
export type { ComputeOperation, OperationId, OperationOf, PathParams } from "./types";

/** HTTP verbs used by the Compute API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Compute OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((op) => ({
  method: op.method,
  path: op.path,
  operationId: op.operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options shared by every operation. */
export interface CallOptions {
  /** Extra query parameters (`$filter`, `$top`, `$expand`, ...). */
  readonly query?: Readonly<Record<string, QueryValue>>;
  /** JSON request body. */
  readonly body?: unknown;
  /** Caller cancellation signal. */
  readonly signal?: AbortSignal;
}

/** Parameters for one operation: path values plus shared options. */
export type CallParams = {
  readonly path: Readonly<Record<string, string>>;
} & CallOptions;

/** Normalised HTTP response returned by every SDK call. */
export interface ApiResponse<T = unknown> {
  readonly status: number;
  readonly headers: Headers;
  readonly data: T;
  readonly requestUrl: string;
}

/** Resolves a bearer token for every attempt (OAuth refresh, single-flight, ...). */
export type TokenProvider = () => string | Promise<string>;

/** Constructor options for {@link ComputeClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-04-30-preview`. */
  apiVersion?: string;
  /** Static OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Dynamic bearer token source, resolved before every attempt. */
  tokenProvider?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum `Retry-After` honour, in milliseconds (default 2000). */
  maxRetryAfterMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2016-04-30-preview";
const RETRYABLE = new Set([429, 502, 503, 504]);
const FORBIDDEN = new Set(["__proto__", "constructor", "prototype"]);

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

/** Error raised when the per-attempt or caller deadline elapses. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

/** Error raised when the caller aborted the request. */
export class AbortError extends Error {
  constructor() {
    super("Request aborted by caller");
    this.name = "AbortError";
  }
}

/** Resolve after `ms`, rejecting as soon as `signal` aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(new AbortError());
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new AbortError());
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function safeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const encoded = encodeURIComponent(value);
    if (encoded === "." || encoded === "..") {
      throw new Error("Path traversal segment rejected");
    }
    return encoded;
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
 * Typed client for the Azure Compute Management API.
 *
 * @example
 * const client = new ComputeClient({ token: process.env.AZURE_TOKEN });
 * const sets = await client.request("AvailabilitySets_List", {
 *   path: { subscriptionId: "sub", resourceGroupName: "rg" },
 * });
 */
export class ComputeClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryAfterMs = options.maxRetryAfterMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a URL for a known endpoint path, rejecting foreign origins. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (FORBIDDEN.has(key)) {
        throw new Error(`Forbidden query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one operation by its OpenAPI `operationId`. */
  async request(operationId: OperationId, params: CallParams): Promise<ApiResponse> {
    const operation = OPERATION_INDEX.get(operationId);
    if (!operation) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const path = fillPath(operation.path, params.path);
    const url = this.buildUrl(path, { ...params.query, "api-version": this.apiVersion });
    return this.send(operation.method, path, url, params.body, params.signal);
  }

  /** Execute one operation and return only its decoded payload. */
  async data<T = unknown>(operationId: OperationId, params: CallParams): Promise<T> {
    const response = await this.request(operationId, params);
    return response.data as T;
  }

  private async send(
    method: string,
    path: string,
    url: URL,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<ApiResponse> {
    const bodyText = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error(`Request failed: ${method} ${path}`);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (signal?.aborted) {
        throw new AbortError();
      }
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
          headers.set(key, safeHeader(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const bearer = this.tokenProvider !== undefined ? await this.tokenProvider() : this.token;
        if (bearer !== undefined) {
          headers.set("Authorization", `Bearer ${safeHeader(bearer)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return {
            status: response.status,
            headers: response.headers,
            data: parsed,
            requestUrl: url.toString(),
          };
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof AbortError) {
          throw error;
        }
        if (signal?.aborted) {
          throw new AbortError();
        }
        lastError = timedOut ? new TimeoutError(this.timeoutMs) : error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), signal);
          continue;
        }
        throw lastError;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw lastError;
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    const seconds = Number(header ?? "0");
    if (header !== null && Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, this.maxRetryAfterMs);
    }
    const dateMs = header === null ? Number.NaN : Date.parse(header);
    if (Number.isFinite(dateMs)) {
      return Math.max(0, Math.min(dateMs - Date.now(), this.maxRetryAfterMs));
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ComputeClient(options)`. */
export function createClient(options: ClientOptions = {}): ComputeClient {
  return new ComputeClient(options);
}
