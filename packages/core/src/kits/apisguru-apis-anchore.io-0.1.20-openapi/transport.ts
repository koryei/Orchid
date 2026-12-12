/**
 * Transport of the Anchore Engine SDK: URL building with an SSRF guard, header
 * and body hardening, retry with `Retry-After` support, and per-attempt
 * timeouts. Only Web Standards are used (`fetch`, `URL`, `Headers`,
 * `AbortController`).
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
import {
  ApiError,
  DEFAULT_BASE_URL,
  type ClientOptions,
  type FetchLike,
  type PathParams,
  type QueryValue,
  type RequestParams,
} from "./types";

/** Statuses worth retrying: throttling plus transient server failures. */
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
 * Base client of the Anchore Engine API: transport, hardening and retry.
 *
 * Untrusted values (path parameters, query keys/values, header names/values,
 * JSON bodies) are validated before they reach the network, and the final URL
 * origin is compared with the configured base origin.
 */
export class AnchoreTransport {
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

/** Minimal client shape the generated operation surface dispatches against. */
export interface RequestDispatcher {
  request<T>(method: string, pathTemplate: string, params?: RequestParams): Promise<T>;
}
