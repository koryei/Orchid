/**
 * Zero-dependency TypeScript SDK for the Azure Kusto management API.
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one row of the table in `./table`, dispatched through a
 * single generic request function, which keeps the bundle small.
 */

import { ENDPOINTS, type EndpointSpec } from "./table";
import { encodePathValue, redactSecrets, sanitizeHeaderName, sanitizeHeaderValue } from "./security";
import type { ClientOptions, FetchLike, RequestOptions, TokenProvider } from "./types";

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
const RETRYABLE = [429, 502, 503, 504];
const API_VERSION_PATTERN = /^[0-9A-Za-z][0-9A-Za-z.-]{0,31}$/;
const MAX_RETRY_DELAY_MS = 2_000;
const PARAM = /\{([^}]+)\}/g;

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
function parseRetryAfter(value: string | null): number {
  const trimmed = value?.trim() ?? "";
  const seconds = Number(trimmed);
  if (trimmed.length > 0 && Number.isFinite(seconds)) {
    return Math.max(0, seconds * 1000);
  }
  const date = Date.parse(trimmed);
  return Number.isNaN(date) ? 0 : Math.max(0, date - Date.now());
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
  buildUrl(path: string): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const baseUrl = new URL(base);
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Credentials in base URL are rejected");
    }
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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
    return url;
  }

  /**
   * Call one operation of the table by operationId.
   *
   * Path parameters are taken from `params`, the request body from
   * `params.body`, so a single implementation covers every operation.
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
    const path = spec.path.replace(PARAM, (_match, key: string) => {
      const value = params[key];
      return encodePathValue(key, typeof value === "string" ? value : "");
    });
    return (await this.sendRaw(spec.method, path, params.body, options.signal)) as T;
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
    const message = redactSecrets(error.message, [this.token, this.lastToken]);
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

  private async sendRaw(
    method: string,
    path: string,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<unknown> {
    const url = this.buildUrl(path);
    url.searchParams.set("api-version", this.apiVersion);
    const bodyText = body === undefined ? undefined : JSON.stringify(body);
    let attempt = 0;
    let refreshed = false;

    for (;;) {
      if (signal?.aborted) {
        throw abortError();
      }
      let headers: Headers;
      try {
        headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.acquireToken(false);
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
      } catch (error) {
        throw this.redactError(error);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, { method, headers, body: bodyText, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown;
        try {
          parsed = text.length === 0 ? undefined : JSON.parse(text);
        } catch {
          if (response.ok) {
            throw new ApiError("Malformed JSON response", 200, text);
          }
          parsed = text;
        }
        if (response.ok) {
          return parsed;
        }
        if (response.status === 401 && this.tokenProvider !== undefined && !refreshed) {
          refreshed = true;
          await this.acquireToken(true);
          continue;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
          const delay = retryAfter > 0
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
        if (signal?.aborted) {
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new KustoClient(options)`. */
export function createClient(options: ClientOptions = {}): KustoClient {
  return new KustoClient(options);
}
