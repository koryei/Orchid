/**
 * Zero-dependency TypeScript SDK for the Azure Compute Management API.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { OPERATIONS, OPERATION_INDEX } from "./endpoints";
import { redactError, redactSecrets } from "./redact";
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
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS;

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

const BASE = "https://management.azure.com";
const VER = "2016-04-30-preview";
const RETRY = [429, 502, 503, 504];
const MAX_SEGMENT = 1024;
const QUERY_KEY = /^(?:[A-Za-z0-9_$.-]|\[|\])+$/;

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown
  ) {
    super(message);
  }
}

/** Error raised when the per-attempt or caller deadline elapses. */
export class TimeoutError extends Error {
  constructor(readonly timeoutMs: number) {
    super(`Timeout after ${timeoutMs}ms`);
  }
}

/** Error raised when the caller aborted the request. */
export class AbortError extends Error {
  constructor() {
    super("Aborted");
  }
}

/** Build a non-retryable security error (injection attempts are never retried). */
function security(message: string): Error {
  const error = new Error(message);
  error.name = "SecurityError";
  return error;
}

/** Resolve after `ms`, rejecting as soon as `signal` aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((done, fail) => {
    const timer = setTimeout(done, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        fail(new AbortError());
      },
      { once: true }
    );
  });
}

/** Reject CRLF sequences so header values cannot be injected. */
function hdr(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw security("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
function hname(value: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(value)) {
    throw security("Invalid header name");
  }
  return value;
}

/** Decode percent-encoding a few layers deep so double encoding cannot hide `..`. */
function decodeLayers(value: string): string {
  let out = value;
  for (let i = 0; i < 3; i += 1) {
    let next: string;
    try {
      next = decodeURIComponent(out);
    } catch {
      break;
    }
    if (next === out) {
      break;
    }
    out = next;
  }
  return out;
}

/** Validate and encode one path parameter, blocking traversal and encoded slashes. */
function segment(key: string, raw: string | undefined): string {
  if (raw === undefined || raw.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  const value: string = raw;
  if (value.length > MAX_SEGMENT) {
    throw security(`Path parameter too long: ${key}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw security(`Control character in path parameter: ${key}`);
  }
  const decoded = decodeLayers(value);
  if (/[\u0000-\u001f\u007f\\/]/.test(decoded) || decoded === "." || decoded === "..") {
    throw security("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

/** Substitute `{placeholders}` with encoded path values. */
function fill(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => segment(key, params[key]));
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
  private readonly tok: string | undefined;
  private readonly tp: TokenProvider | undefined;
  private readonly hs: Readonly<Record<string, string>>;
  private readonly tm: number;
  private readonly mr: number;
  private readonly bd: number;
  private readonly mra: number;
  private readonly fx: FetchLike;

  constructor(o: ClientOptions = {}) {
    this.baseUrl = o.baseUrl ?? BASE;
    this.apiVersion = o.apiVersion ?? VER;
    this.tok = o.token;
    this.tp = o.tokenProvider;
    this.hs = o.headers ?? {};
    this.tm = o.timeoutMs ?? 1.5e4;
    this.mr = o.maxRetries ?? 2;
    this.bd = o.baseDelayMs ?? 50;
    this.mra = o.maxRetryAfterMs ?? 2e3;
    this.fx = o.fetch ?? globalThis.fetch;
  }

  /** Build a URL for a known endpoint path, rejecting foreign origins and pollution. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    if (/[\u0000-\u001f\u007f\\]/.test(path)) {
      throw security("Invalid character in request path");
    }
    const base = this.baseUrl.replace(/\/$/, "");
    const root = new URL(base);
    if (root.username !== "" || root.password !== "") {
      throw security("Credentials in base URL rejected");
    }
    const url = new URL(base + (path.startsWith("/") ? path : `/${path}`));
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw security(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== root.origin || url.hostname !== root.hostname) {
      throw security("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw security("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (!QUERY_KEY.test(key) || Object.prototype.hasOwnProperty.call(Object.prototype, key)) {
        throw security(`Forbidden query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute one operation by its OpenAPI `operationId`. */
  async request(operationId: OperationId, params: CallParams): Promise<ApiResponse> {
    const op = OPERATION_INDEX.get(operationId);
    if (!op) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const path = fill(op.path, params.path);
    const url = this.buildUrl(path, { ...params.query, "api-version": this.apiVersion });
    return this.send(op.method, path, url, params.body, params.signal);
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
    const text = body === undefined ? undefined : JSON.stringify(body);
    let last: unknown = new Error(`Request failed: ${method} ${path}`);

    for (let i = 0; i <= this.mr; i += 1) {
      if (signal?.aborted) {
        throw new AbortError();
      }
      const ctl = new AbortController();
      let late = false;
      let bearer: string | undefined;
      const timer = setTimeout(() => {
        late = true;
        ctl.abort();
      }, this.tm);
      const forward = (): void => ctl.abort();
      signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.hs)) {
          headers.set(hname(key), hdr(value));
        }
        headers.set("Accept", "application/json");
        if (text !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        bearer = this.tp !== undefined ? await this.tp() : this.tok;
        if (bearer !== undefined) {
          headers.set("Authorization", `Bearer ${hdr(bearer)}`);
        }

        const res = await this.fx(url, { method, headers, body: text, signal: ctl.signal });
        const raw = await res.text();
        let data: unknown;
        try {
          data = raw.length === 0 ? undefined : JSON.parse(raw);
        } catch {
          if (res.ok) {
            throw new ApiError("Malformed JSON response", 200, raw);
          }
          data = raw;
        }
        if (res.ok) {
          return { status: res.status, headers: res.headers, data, requestUrl: url.toString() };
        }
        if (RETRY.includes(res.status) && i < this.mr) {
          await sleep(this.delay(res, i), signal);
          continue;
        }
        throw new ApiError(`HTTP ${res.status} for ${method} ${path}`, res.status, data);
      } catch (error) {
        if (error instanceof ApiError || error instanceof AbortError) {
          throw error;
        }
        if (error instanceof Error && error.name === "SecurityError") {
          throw error;
        }
        if (signal?.aborted) {
          throw new AbortError();
        }
        last = late ? new TimeoutError(this.tm) : redactError(error, [bearer, this.tok]);
        if (i < this.mr) {
          await sleep(this.bd * (i + 1), signal);
          continue;
        }
        throw last;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
      }
    }

    throw last;
  }

  private delay(res: Response, attempt: number): number {
    const header = res.headers.get("Retry-After");
    const seconds = Number(header ?? "0");
    if (header !== null && Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, this.mra);
    }
    const dateMs = header === null ? Number.NaN : Date.parse(header);
    if (Number.isFinite(dateMs)) {
      return Math.max(0, Math.min(dateMs - Date.now(), this.mra));
    }
    return this.bd * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ComputeClient(options)`. */
export function createClient(options: ClientOptions = {}): ComputeClient {
  return new ComputeClient(options);
}

/** Redacted rendering of a failure, safe to log or return from a tool. */
export function describeError(error: unknown, token?: string): string {
  const redacted = redactError(error, [token]);
  return redacted instanceof Error ? redacted.message : "Unknown error";
}
