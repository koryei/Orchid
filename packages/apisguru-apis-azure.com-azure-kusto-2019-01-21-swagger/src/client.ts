/**
 * Zero-dependency TypeScript SDK for the Azure Kusto management API.
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one row of the table in `./table`, dispatched through a
 * single generic request function, which keeps the bundle far below 5 KB.
 */

import { ENDPOINTS, type EndpointSpec } from "./table";
import type { ClientOptions, FetchLike, QueryValue, RequestOptions, TokenProvider } from "./types";

export type * from "./types";
export type { EndpointSpec } from "./table";
export { ENDPOINTS as SDK_ENDPOINTS } from "./table";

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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-01-21";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const API_VERSION_PATTERN = /^[0-9A-Za-z][0-9A-Za-z.-]{0,31}$/;
const MAX_RETRY_DELAY_MS = 2_000;
const PARAM = /\{([^}]+)\}/g;

/** Raw result of one transport exchange. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

function abortError(message = "The operation was aborted"): Error {
  const error = new Error(message);
  error.name = "AbortError";
  return error;
}

/** Parse a `Retry-After` header (delta seconds or HTTP date) into milliseconds. */
function parseRetryAfter(value: string | null): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds)) {
    return Math.max(0, seconds * 1000);
  }
  const date = Date.parse(trimmed);
  return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
}

function encodeParam(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value.length > 512) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Control characters rejected in path parameter: ${key}`);
  }
  if (value.includes("/") || value.includes("\\")) {
    throw new Error(`Path separators rejected in path parameter: ${key}`);
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  if (value === "." || value === ".." || decoded === "." || decoded === ".." || /(?:^|[\\/])\.\.?(?:[\\/]|$)/.test(decoded)) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(PARAM, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeParam(key, value);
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

function headerName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

function redact(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length > 0) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

/** Typed client for the Azure Kusto management API. */
export class KustoClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private lastToken: string | undefined;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    if (!API_VERSION_PATTERN.test(this.apiVersion)) {
      throw new Error("Invalid api-version");
    }
    this.token = options.token;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Credentials in base URL are rejected");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username.length > 0 || url.password.length > 0) {
      throw new Error("URL origin override rejected (SSRF blocked)");
    }
    if (url.hash.length > 0) {
      throw new Error("URL fragment rejected");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Call one operation of the table by operationId.
   *
   * Path parameters are taken from `params`, the request body from
   * `params.body`, so a single implementation covers all 28 operations.
   */
  async call<T = unknown>(
    operationId: string,
    params: Readonly<Record<string, string | unknown>> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const spec: EndpointSpec | undefined = ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (spec === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const values: Record<string, string> = {};
    for (const key of Object.keys(params)) {
      const value = params[key];
      if (key !== "body" && typeof value === "string") {
        values[key] = value;
      }
    }
    const path = fillPath(spec.path, values);
    const result = await this.sendRaw(spec.method, path, {
      body: params.body,
      signal: options.signal,
    });
    return result.data as T;
  }

  /** Resolve the bearer token for one attempt, single-flighting refreshes. */
  private async acquireToken(forceRefresh: boolean): Promise<string | undefined> {
    const provider = this.tokenProvider;
    if (provider === undefined) {
      return this.token;
    }
    if (!forceRefresh) {
      const token = await provider.getToken();
      this.lastToken = token;
      return token;
    }
    if (this.refreshInFlight === null) {
      this.refreshInFlight = provider.getToken({ forceRefresh: true }).finally(() => {
        this.refreshInFlight = null;
      });
    }
    const refreshed = await this.refreshInFlight;
    this.lastToken = refreshed;
    return refreshed;
  }

  private redactError(error: unknown): unknown {
    if (!(error instanceof Error)) {
      return error;
    }
    const message = redact(error.message, [this.token, this.lastToken]);
    if (message === error.message) {
      return error;
    }
    if (error instanceof ApiError) {
      return new ApiError(message, error.status, error.body);
    }
    const replacement = new Error(message);
    replacement.name = error.name;
    return replacement;
  }

  private async buildHeaders(hasBody: boolean): Promise<Headers> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(headerName(key), headerValue(value));
    }
    headers.set("Accept", "application/json");
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    const token = await this.acquireToken(false);
    if (token !== undefined) {
      headers.set("Authorization", `Bearer ${headerValue(token)}`);
    }
    return headers;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let attempt = 0;
    let refreshed = false;

    for (;;) {
      if (options.signal?.aborted) {
        throw abortError();
      }
      let headers: Headers;
      try {
        headers = await this.buildHeaders(bodyText !== undefined);
      } catch (error) {
        throw this.redactError(error);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, { method, headers, body: bodyText, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (response.status === 401 && this.tokenProvider !== undefined && !refreshed) {
          refreshed = true;
          await this.acquireToken(true);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
          const delay = retryAfter !== null && retryAfter > 0
            ? Math.min(retryAfter, MAX_RETRY_DELAY_MS)
            : this.baseDelayMs * (attempt + 1);
          attempt += 1;
          await sleep(delay);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw this.redactError(abortError());
        }
        if (attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.baseDelayMs * attempt);
          continue;
        }
        throw this.redactError(error);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new KustoClient(options)`. */
export function createClient(options: ClientOptions = {}): KustoClient {
  return new KustoClient(options);
}
