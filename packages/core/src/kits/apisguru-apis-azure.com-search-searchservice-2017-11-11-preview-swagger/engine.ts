/**
 * Request engine of the Azure Search Service data-plane SDK.
 *
 * One generic retrying `fetch` pipeline (timeouts, abort forwarding,
 * `Retry-After` backoff, JSON decoding, origin locking, credential redaction)
 * plus one generic table-driven operation dispatcher. Uses only Web
 * Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { TokenRefreshCoordinator } from "./auth";
import { SDK_ENDPOINTS, pathParamNames, type EndpointSpec } from "./endpoints";
import {
  ApiError,
  assertHeaderName,
  assertSafePayload,
  encodePathValue,
  hasControlChars,
  hasTraversal,
  isUnsafeKey,
  parseBody,
  sanitizeHeaderValue,
  sleep,
} from "./guard";
import type {
  ClientOptions,
  FetchLike,
  QueryValue,
  RequestOptions,
} from "./types";

export { ApiError };
export type { ClientOptions, FetchLike, QueryValue, RequestOptions };

/** One parsed HTTP response. */
export interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Everything one call needs besides the operation and its path parameters. */
export interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
  readonly headers?: Record<string, string | undefined>;
}

const DEFAULT_API_VERSION = "2017-11-11-Preview";
const DEFAULT_DNS_SUFFIX = "search.windows.net";
const SPEC_DEFAULT_BASE_URL = "https://azure.local";
const DEFAULT_MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:/i;

/** `DataSources_CreateOrUpdate` -> `datasources_create_or_update`. */
export function operationKey(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** Index of every endpoint row by operation id. */
export const ENDPOINT_BY_OPERATION: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((entry) => [entry.operationId, entry])
);

const tokenCoordinators = new WeakMap<SearchServiceClient, TokenRefreshCoordinator>();

function requestHeaders(options: RequestOptions): Record<string, string | undefined> {
  return {
    "client-request-id": options.clientRequestId,
    "If-Match": options.ifMatch,
    "If-None-Match": options.ifNoneMatch,
    Prefer: options.prefer,
  };
}

/** Typed client for the Azure Search Service data-plane API. */
export class SearchServiceClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly apiKey: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const derived =
      options.baseUrl ??
      (options.serviceName
        ? `https://${options.serviceName}.${options.dnsSuffix ?? DEFAULT_DNS_SUFFIX}`
        : SPEC_DEFAULT_BASE_URL);
    const parsedBase = new URL(derived);
    if (parsedBase.protocol !== "https:" && parsedBase.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${parsedBase.protocol}`);
    }
    if (parsedBase.username || parsedBase.password) {
      throw new Error("Credentials in base URL are not allowed");
    }
    this.baseUrl = derived.endsWith("/") ? derived.slice(0, -1) : derived;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.apiKey = options.apiKey;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (ABSOLUTE_URL.test(relative) || relative.startsWith("//")) {
      throw new Error("Absolute URLs are not allowed in endpoint paths (SSRF blocked)");
    }
    if (hasControlChars(relative)) {
      throw new Error("Invalid control character in endpoint path");
    }
    if (hasTraversal(relative)) {
      throw new Error("Path traversal segment rejected");
    }
    const base = new URL(this.baseUrl);
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (isUnsafeKey(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (hasControlChars(text)) {
          throw new Error(`Invalid control character in query parameter: ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /**
   * Calls any operation of the table by its operation id, filling the path
   * template from `params` and sending `body`/`query` when given.
   */
  async callOperation<T = unknown>(
    operationId: string,
    params: Readonly<Record<string, string>> = {},
    options: SendOptions & RequestOptions = {}
  ): Promise<T> {
    const endpoint = ENDPOINT_BY_OPERATION.get(operationId);
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const filled = endpoint.path.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
      const key = rawKey.trim();
      return encodePathValue(key, params[key] ?? "");
    });
    const result = await this.send(endpoint.method, filled, {
      query: options.query,
      body: options.body,
      signal: options.signal,
      headers: requestHeaders(options),
    });
    return result.data as T;
  }

  /** Remove credentials from any text that may end up in an error or a log. */
  redact(text: string): string {
    let out = text;
    for (const secret of [this.apiKey, this.token]) {
      if (secret !== undefined && secret.length > 0) {
        out = out.split(secret).join("[REDACTED]");
      }
    }
    return out
      .replace(/(Bearer\s+)[^\s"',;]+/gi, "$1[REDACTED]")
      .replace(/(api-key["'\s:=]+)[^\s"',;]+/gi, "$1[REDACTED]");
  }

  /** Attach a single-flight bearer refresh coordinator to this client. */
  attachTokenProvider(provider: () => Promise<string>): TokenRefreshCoordinator {
    const coordinator = new TokenRefreshCoordinator(provider);
    tokenCoordinators.set(this, coordinator);
    return coordinator;
  }

  private async send(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    const coordinator = tokenCoordinators.get(this);
    const baseHeaders = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      baseHeaders.set(assertHeaderName(key), sanitizeHeaderValue(key, value));
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      if (value !== undefined) {
        baseHeaders.set(assertHeaderName(key), sanitizeHeaderValue(key, value));
      }
    }
    baseHeaders.set("Accept", "application/json");
    if (bodyText !== undefined) {
      baseHeaders.set("Content-Type", "application/json");
    }
    if (this.apiKey !== undefined) {
      baseHeaders.set("api-key", sanitizeHeaderValue("api-key", this.apiKey));
    }
    if (this.token !== undefined) {
      baseHeaders.set("Authorization", `Bearer ${sanitizeHeaderValue("Authorization", this.token)}`);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(baseHeaders);
        const bearer = coordinator === undefined ? this.token : await coordinator.current();
        if (bearer !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue("Authorization", bearer)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const declared = Number(response.headers.get("content-length") ?? "0");
        if (Number.isFinite(declared) && declared > this.maxResponseBytes) {
          throw new ApiError("Response body too large", response.status, null);
        }
        const text = await response.text();
        if (text.length > this.maxResponseBytes) {
          throw new ApiError("Response body too large", response.status, null);
        }
        const parsed = parseBody(text, response.ok);

        if (response.status === 401 && coordinator !== undefined && attempt < this.maxRetries) {
          await coordinator.refresh(bearer ?? null);
          continue;
        }
        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries && !controller.signal.aborted) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw this.scrub(error);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw this.scrub(lastError);
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private scrub(error: unknown): Error {
    const message = error instanceof Error ? error.message : "Request failed";
    return new Error(this.redact(message));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new SearchServiceClient(options)`. */
export function createClient(options: ClientOptions = {}): SearchServiceClient {
  return new SearchServiceClient(options);
}

/** Path parameter names of one operation, used by the MCP schema builder. */
export function pathParamsOf(operationId: string): readonly string[] {
  const endpoint = ENDPOINT_BY_OPERATION.get(operationId);
  return endpoint === undefined ? [] : pathParamNames(endpoint.path);
}

/** Re-exported so a caller can validate a body before sending it. */
export { assertSafePayload };

/** Attach a token provider to any client (module-level convenience). */
export function attachTokenProvider(
  client: SearchServiceClient,
  provider: () => Promise<string>
): TokenRefreshCoordinator {
  return client.attachTokenProvider(provider);
}
